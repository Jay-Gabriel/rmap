import {events} from './events.js';
import {media} from './media.js';
import {aiSuggest} from './aiSuggest.js';
import {revisions} from './revisions.js';
import {auth} from './auth.js';
import {publicApi} from './catalog.js';
import {ZodError} from 'zod';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { checkPostgresHealth } from './db/postgres.js';
import { checkRedisHealth } from './db/redis.js';
import { createRateLimiter } from './rateLimit.js';

export interface CreateAppOptions {
  // Let an embedding host (e.g. the local SPA server) handle unmatched paths instead of 404 JSON.
  defer404?: boolean;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.disable('x-powered-by');
  if (env.trustProxy) app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  const origins = [...env.corsOrigins];
  if (
    process.env.NODE_ENV === 'development' &&
    env.corsOrigin === 'http://localhost:8081' &&
    !origins.includes('http://localhost:8082')
  ) {
    origins.push('http://localhost:8082');
  }
  app.use(cors({ origin: origins, credentials:true }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    const [postgres, redis] = await Promise.all([
      checkPostgresHealth(),
      checkRedisHealth(),
    ]);

    const status = !postgres.ok ? 'error' : redis.ok ? 'ok' : 'degraded';
    const httpStatus = postgres.ok ? 200 : 503;

    res.status(httpStatus).json({
      status,
      services: {
        postgres: { ok: postgres.ok, ...(env.isProd ? {} : { postgisVersion: postgres.postgisVersion }) },
        redis: { ok: redis.ok },
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/v1/reports', createRateLimiter({ windowMs: 5 * 60_000, max: 10, keyPrefix: 'reports' }));
  app.post('/v1/media', createRateLimiter({ windowMs: 5 * 60_000, max: 20, keyPrefix: 'media' }));
  app.post('/v1/events', createRateLimiter({ windowMs: 60_000, max: 60, keyPrefix: 'events' }));
  app.use('/v1', createRateLimiter({ windowMs: 60_000, max: 240, keyPrefix: 'v1' }));
  app.use('/v1',publicApi);
  app.use('/v1',(req,res,next)=>{
    if(req.method!=='GET' && !origins.includes(req.headers.origin ?? '')) return void res.sendStatus(403);
    next();
  },auth,revisions,media,aiSuggest,events);
  if (!options.defer404) {
    app.use((_req, res) => {
      res.status(404).json({ error: 'Không tìm thấy đường dẫn' });
    });
  }
  const errors: express.ErrorRequestHandler=(err,_req,res,_next)=>{
    if(err instanceof ZodError) return void res.status(400).json({error:'Kiểm tra lại '+err.issues[0].path.join('.')});
    const status=err.code==='23505'?409:err.status??500;
    if(status>=500) console.error('API error',err.code??err.name);
    res.status(status).json({error:status===413?'Dữ liệu quá lớn':err.public?err.message:status===409?'Nội dung trùng hoặc đã được gửi':'Không thể xử lý yêu cầu'});
  };
  app.use(errors);
  return app;
}
