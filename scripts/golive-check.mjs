import { execSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = resolve(fileURLToPath(new URL('..', import.meta.url)));
const FORBIDDEN_PROD_SECRETS = ['rmap_dev_password', 'local-images-only'];
const PROD_ENV = 'infra/.env.prod.example';
const PROD_CONFIG_FILES = [
  'apps/api/Dockerfile',
  'infra/nginx.prod.conf',
  'infra/docker-compose.prod.yml',
  'infra/Caddyfile.prod',
  PROD_ENV,
];

export function checkExportedHtml(html, hasFavicon) {
  const source = String(html ?? '');
  const issues = [];
  if (!/<html\b[^>]*\blang=["']vi["']/i.test(source)) issues.push('missing_lang_vi');
  if (!/<title>\s*RMap/i.test(source)) issues.push('missing_title_rmap');
  if (!/property=["']og:title["']/i.test(source)) issues.push('missing_og_title');
  if (!/property=["']og:description["']/i.test(source)) issues.push('missing_og_description');
  if (hasFavicon !== true) issues.push('missing_favicon');
  if (source.includes('%LANG_ISO_CODE%')) issues.push('unresolved_lang_placeholder');
  if (source.includes('%WEB_TITLE%')) issues.push('unresolved_title_placeholder');
  return { ok: issues.length === 0, issues };
}

export function checkProdConfigSafety(contents) {
  const source = String(contents ?? '');
  const found = FORBIDDEN_PROD_SECRETS.filter((token) => source.includes(token));
  return { ok: found.length === 0, found };
}

export function checkProdEnvExample(contents) {
  const { DOMAIN, CORS_ORIGIN, WEB_BASE_URL, GOOGLE_CALLBACK } = parseEnv(contents);
  const origin = `https://${DOMAIN}`;
  const issues = [];
  const labels = DOMAIN?.split('.') ?? [];
  const validLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (!DOMAIN || DOMAIN.length > 253 || labels.length < 2 || !labels.every((label) => validLabel.test(label))) {
    issues.push('invalid_domain');
  }
  if (CORS_ORIGIN !== origin || WEB_BASE_URL !== origin) issues.push('origin_mismatch');
  if (GOOGLE_CALLBACK !== `${origin}/v1/auth/callback`) issues.push('invalid_google_callback');
  return issues;
}

export function summarizeGates(gates) {
  const list = Array.isArray(gates) ? gates : [];
  const count = (status) => list.filter((g) => g.status === status).length;
  const [passed, failed] = [count('PASS'), count('FAIL')];
  const skipped = list.length - passed - failed;
  const verdict = failed || !list.length ? 'BLOCKED' : skipped ? 'OFFLINE_ONLY' : 'GO_LIVE_READY';
  return { verdict, passed, failed, skipped, gates: list };
}

function dirSizeBytes(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    total += entry.isDirectory() ? dirSizeBytes(full) : statSync(full).size;
  }
  return total;
}

const tail = (err) => String(err.stderr || err.stdout || err.message || '').trim().slice(-400);

function runShell(name, cmd, cwd) {
  const start = Date.now();
  try {
    execSync(cmd, { cwd, stdio: 'pipe', encoding: 'utf8' });
    return { name, status: 'PASS', durationMs: Date.now() - start };
  } catch (err) {
    return { name, status: 'FAIL', durationMs: Date.now() - start, detail: tail(err) };
  }
}

function runWebExportSeoGate() {
  const start = Date.now();
  const tmpDist = mkdtempSync(join(tmpdir(), 'rmap-golive-dist-'));
  try {
    execSync(`npx expo export --platform web --output-dir "${tmpDist}"`, { cwd: join(ROOT_DIR, 'apps/web'), stdio: 'pipe', encoding: 'utf8' });
    const htmlPath = join(tmpDist, 'index.html');
    if (!existsSync(htmlPath)) {
      return { name: 'web_export_seo', status: 'FAIL', durationMs: Date.now() - start, detail: 'missing index.html' };
    }
    const hasFavicon = ['favicon.ico', 'favicon.png', 'favicon.svg'].some((f) => existsSync(join(tmpDist, f)));
    const check = checkExportedHtml(readFileSync(htmlPath, 'utf8'), hasFavicon);
    const bundleMb = Number((dirSizeBytes(tmpDist) / (1024 * 1024)).toFixed(2));
    return { name: 'web_export_seo', status: check.ok ? 'PASS' : 'FAIL', durationMs: Date.now() - start, bundleMb, issues: check.issues };
  } catch (err) {
    return { name: 'web_export_seo', status: 'FAIL', durationMs: Date.now() - start, detail: tail(err) };
  } finally {
    rmSync(tmpDist, { recursive: true, force: true });
  }
}

export function runDeployConfigsGate() {
  const start = Date.now();
  const missing = PROD_CONFIG_FILES.filter((rel) => !existsSync(join(ROOT_DIR, rel)));
  if (missing.length > 0) return { name: 'deploy_configs', status: 'FAIL', durationMs: Date.now() - start, missing };
  const configs = Object.fromEntries(PROD_CONFIG_FILES.map((rel) => [rel, readFileSync(join(ROOT_DIR, rel), 'utf8')]));
  const safety = checkProdConfigSafety(Object.values(configs).join('\n'));
  const issues = checkProdEnvExample(configs[PROD_ENV]);
  return {
    name: 'deploy_configs', status: safety.ok && !issues.length ? 'PASS' : 'FAIL',
    durationMs: Date.now() - start, filesChecked: PROD_CONFIG_FILES.length, forbiddenFound: safety.found, issues,
  };
}

export async function runLiveCatalogProbe(apiUrl, request = fetch) {
  const start = Date.now();
  try {
    const target = new URL('/v1/catalog', apiUrl).href;
    const res = await request(target, { signal: AbortSignal.timeout(5000) });
    const latencyMs = Date.now() - start;
    if (!res.ok) return { name: 'live_catalog_probe', status: 'FAIL', latencyMs, detail: `HTTP ${res.status} at ${target}` };
    const data = await res.json();
    const places = Array.isArray(data?.places) ? data.places : [];
    const nonblank = (value) => typeof value === 'string' && value.trim().length > 0;
    if (!places.length || places.some((p) => !nonblank(p?.id) || !nonblank(p?.name))) {
      return { name: 'live_catalog_probe', status: 'FAIL', latencyMs, detail: 'empty or invalid places' };
    }
    const goVap = places.filter((p) => /g[òo]\s*v[ấa]p/i.test(`${p?.area ?? ''} ${p?.address ?? ''}`));
    const withPrice = goVap.filter((p) => p?.priceMinVnd > 0 || p?.priceMaxVnd > 0);
    const goVapPriceRatio = goVap.length ? Number((withPrice.length / goVap.length).toFixed(3)) : 0;
    return { name: 'live_catalog_probe', status: 'PASS', latencyMs, totalPlaces: places.length, goVapPlaces: goVap.length, goVapPriceRatio };
  } catch (err) {
    return { name: 'live_catalog_probe', status: 'FAIL', durationMs: Date.now() - start, detail: err?.cause?.code || err?.name };
  }
}

async function main() {
  const args = process.argv.slice(2);
  const skipLive = args.includes('--skip-live');
  const apiUrlIdx = args.indexOf('--api-url');
  const apiUrl = apiUrlIdx >= 0 ? args[apiUrlIdx + 1] : 'http://127.0.0.1:4000';

  const gates = [
    runShell('api_build_and_typecheck', 'npm run typecheck && npm run build', join(ROOT_DIR, 'apps/api')),
    runShell('web_typecheck', 'npm run typecheck', join(ROOT_DIR, 'apps/web')),
    runShell('golive_check_tests', 'node scripts/tests/golive-check.test.cjs', ROOT_DIR),
    runWebExportSeoGate(),
    runDeployConfigsGate(),
    skipLive
      ? { name: 'live_catalog_probe', status: 'SKIPPED', detail: '--skip-live' }
      : await runLiveCatalogProbe(apiUrl),
  ];

  const report = summarizeGates(gates);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.verdict === 'BLOCKED' ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await main();
}
