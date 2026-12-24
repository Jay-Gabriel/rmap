import 'dotenv/config';

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required in production');
}

export const env = {
  isProd,
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:8081',
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgresql://rmap:rmap_dev_password@localhost:5432/rmap',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
};
