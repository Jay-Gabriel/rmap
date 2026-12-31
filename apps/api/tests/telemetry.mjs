import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { trace } from '@opentelemetry/api';
import { initTelemetry } from '../dist/telemetry.js';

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
