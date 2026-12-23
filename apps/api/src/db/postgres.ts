import { Pool } from 'pg';
import { env } from '../config/env.js';

export const pgPool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 3_000,
});

pgPool.on('error', (err) => {
  console.error('[postgres] Unexpected idle client error:', err.message);
});

export async function checkPostgresHealth(): Promise<{
  ok: boolean;
  postgisVersion?: string;
  error?: string;
}> {
  try {
    const result = await pgPool.query<{ version: string }>(
      'SELECT PostGIS_Version() AS version',
    );
    return { ok: true, postgisVersion: result.rows[0]?.version };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unknown database error',
    };
  }
}
