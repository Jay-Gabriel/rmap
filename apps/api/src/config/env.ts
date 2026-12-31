import 'dotenv/config';

const DEFAULT_ORIGIN = 'http://localhost:8081';
const DEV_SECRETS = ['rmap_dev_password', 's3rver', 'changeme', 'change_me'];

function hasDevSecret(value: string | undefined): boolean {
  if (!value) return false;
  const lower = value.toLowerCase();
  return DEV_SECRETS.some((secret) => lower.includes(secret));
}

export function parseCorsOrigins(raw: string | undefined): string[] {
  const origins = (raw ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return origins.length ? origins : [DEFAULT_ORIGIN];
}

export function parseTrustProxy(raw: string | undefined, isProd: boolean): boolean {
  const normalized = raw?.trim().toLowerCase();
  if (!normalized) return isProd;
  if (normalized === '1' || normalized === 'true') return true;
  if (normalized === '0' || normalized === 'false') return false;
  throw new Error('TRUST_PROXY must be 0, 1, true, or false');
}

export function validateProductionEnv(source: Record<string, string | undefined>): void {
  if (source.NODE_ENV !== 'production') return;
  if (!source.DATABASE_URL?.trim()) {
    throw new Error('DATABASE_URL is required in production');
  }
  if (hasDevSecret(source.DATABASE_URL)) {
    throw new Error('DATABASE_URL must not use a default dev password in production');
  }
  if (hasDevSecret(source.S3_SECRET_KEY) || hasDevSecret(source.GOOGLE_CLIENT_SECRET)) {
    throw new Error('Default dev secrets must not be used in production');
  }
  parseTrustProxy(source.TRUST_PROXY, true);
  const rawCors = source.CORS_ORIGIN?.trim() ?? '';
  if (!rawCors) {
    throw new Error('CORS_ORIGIN is required in production');
  }
  const origins = parseCorsOrigins(rawCors);
  if (origins.some((origin) => /(?:^|\/\/)(?:localhost|127\.0\.0\.1)(?::|\/|$)/i.test(origin))) {
    throw new Error('CORS_ORIGIN must not contain localhost or 127.0.0.1 in production');
  }
  if (source.COOKIE_SAMESITE === 'none' && origins.some((origin) => !origin.startsWith('https://'))) {
    throw new Error('CORS_ORIGIN entries must use https:// when COOKIE_SAMESITE=none');
  }
}

validateProductionEnv(process.env);

const isProd = process.env.NODE_ENV === 'production';
const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGIN);

export const env = {
  isProd,
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: corsOrigins[0],
  corsOrigins,
  webBaseUrl: (process.env.WEB_BASE_URL?.trim() || corsOrigins[0]).replace(/\/$/, ''),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, isProd),
  cookieSameSite: (isProd && process.env.COOKIE_SAMESITE === 'none' ? 'none' : 'lax') as 'none' | 'lax',
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgresql://rmap:rmap_dev_password@localhost:5432/rmap',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
};
