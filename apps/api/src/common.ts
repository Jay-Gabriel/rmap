import {pgPool} from './db/postgres.js';
import type {PoolClient} from 'pg';
import {z} from 'zod';

export function check(value: unknown, message='Dữ liệu không hợp lệ', status=400): asserts value {
  if (!value) throw Object.assign(new Error(message),{status,public:true});
}
export const uuid = z.uuid();
export function legacy(id:string) {
  return /^bbbbbbb[1-6]$/.test(id) ? id+'-bbbb-bbbb-bbbb-bbbbbbbbbbb'+id[7] : id;
}
export async function transaction<T>(fn:(db:PoolClient)=>Promise<T>){
  const db=await pgPool.connect();
  try {
    await db.query('BEGIN');
    const result=await fn(db);
    await db.query('COMMIT');
    return result;
  } catch(error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}
