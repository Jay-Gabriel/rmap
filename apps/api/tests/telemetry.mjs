import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { trace } from '@opentelemetry/api';
import { initTelemetry } from '../dist/telemetry.js';

const SERVER_ENTRY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/server.js');
function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on('error', reject);
  });
}

test('returns no-op when OTEL_EXPORTER_OTLP_ENDPOINT is unset', async () => {
  const prev = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  try {
    const handle = initTelemetry();
    assert.equal(handle.enabled, false);
    await handle.shutdown();
  } finally {
    if (prev !== undefined) process.env.OTEL_EXPORTER_OTLP_ENDPOINT = prev;
  }
});

test('falls back to no-op for invalid endpoint URLs without throwing', async () => {
  for (const bad of ['not-a-url', 'ftp://bad', '   ']) {
    const handle = initTelemetry({ endpoint: bad });
    assert.equal(handle.enabled, false);
    await handle.shutdown();
  }
});

test('exports a real span to a local OTLP HTTP collector and shuts down cleanly', async () => {
  const received = [];
  const collector = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      received.push({
        method: req.method,
        url: req.url,
        body: Buffer.concat(chunks),
      });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{}');
    });
  });

  await new Promise((resolve) => collector.listen(0, '127.0.0.1', resolve));
  const addr = collector.address();
  assert.ok(addr && typeof addr === 'object');
  const mockUrl = `http://127.0.0.1:${addr.port}/v1/traces`;

  try {
    const handle = initTelemetry({ endpoint: mockUrl, serviceName: 'rmap-test' });
    assert.equal(handle.enabled, true);

    const tracer = trace.getTracer('rmap-test');
    tracer.startActiveSpan('rmap-smoke-span', (span) => {
      span.setAttribute('rmap.check', 'ok');
      span.end();
    });

    await handle.shutdown();
  } finally {
    await new Promise((resolve) => collector.close(resolve));
  }

  assert.ok(received.length >= 1, 'expected at least one POST to OTLP collector');
  assert.equal(received[0].method, 'POST');
  assert.equal(received[0].url, '/v1/traces');
  assert.ok(
    received.some((r) => r.body.toString('utf8').includes('rmap-smoke-span')),
    'expected exported payload to contain span name rmap-smoke-span',
  );
});

test('server.js auto-instruments real HTTP /health requests after telemetry bootstrap', async (t) => {
  const received = [];
  const paths = [];
  const collector = http.createServer((req, res) => {
    paths.push(req.url);
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      received.push(Buffer.concat(chunks).toString('utf8'));
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{}');
    });
  });
  await new Promise((r) => collector.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => collector.close(r)));
  const port = await freePort();
  const child = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URL: 'postgresql://rmap:test@127.0.0.1:1/rmap',
      REDIS_URL: 'redis://127.0.0.1:1',
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${collector.address().port}/v1/traces`,
      OTEL_SERVICE_NAME: 'rmap-api-test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => { if (child.exitCode === null) child.kill('SIGKILL'); });
  await new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error('server did not start')), 8000);
    child.stdout.on('data', (d) => { out += d.toString(); if (out.includes('listening')) { clearTimeout(timer); resolve(); } });
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`server exited ${code}`)); });
  });
  const res = await fetch(`http://127.0.0.1:${port}/health`, { headers: { connection: 'close' } });
  assert.ok([200, 503].includes(res.status));
  const exited = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
  child.kill('SIGTERM');
  assert.equal(await exited, 0);
  assert.ok(received.some((b) => b.includes('/health') && b.includes('rmap-api-test')), 'expected auto-instrumented /health span');
  assert.ok(paths.every((p) => p === '/v1/traces'), `unexpected OTLP paths: ${paths.join(', ')}`);
});
