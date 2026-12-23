import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:8081',
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgresql://rmap:rmap_dev_password@localhost:5432/rmap',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
};
