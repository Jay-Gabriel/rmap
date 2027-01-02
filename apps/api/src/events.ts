import {Router,type RequestHandler} from 'express';
import {z} from 'zod';
import {pgPool} from './db/postgres.js';
import {admin,guard} from './auth.js';
import {uuid} from './common.js';

export const EVENT_NAMES = [
  'page_view', 'filter_change', 'search_query', 'place_view', 'save_place',
  'directions_click', 'external_link_click', 'video_click', 'report_submit',
] as const;

const BLOCKED_KEYS = /^(lat|lng|lon|latitude|longitude|coords?|gps|email|phone|sdt|sđt|name|address|ip|token|cookie)$/i;
// Drop values that look like an email or a Vietnamese phone number, whatever the key or field.
const PII_VALUE = /(?:^|[\s@])[^\s@]+@[^\s@]+\.[^\s@]+|(?:^|[^0-9])(?:\+?84|0)[ \t-]*\d(?:[ \t-]*\d){8,9}\b/;

export function redactValue(value: string | null | undefined): string | null {
  if (value == null) return null;
  return PII_VALUE.test(value) ? null : value;
}

export function sanitizeMetadata(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string | number | boolean> = {};
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= 10) break;
    if (!key || key.length > 64 || BLOCKED_KEYS.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key)) continue;
    const clean = typeof value === 'string'
      ? (redactValue(value) === null ? undefined : (redactValue(value.slice(0, 120)) ?? undefined))
      : (typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean' ? value : undefined;
    if (clean === undefined) continue;
    if (Buffer.byteLength(JSON.stringify({...out, [key]: clean}), 'utf8') > 1024) break;
    out[key] = clean;
    count++;
  }
  return out;
}

const eventItemSchema = z.object({
  // Consent is per event. Old clients and malformed flags must fail closed.
  consent: z.boolean().catch(false),
  sessionId: uuid,
  testGroup: z.enum(['guided', 'organic']).default('organic'),
  utmSource: z.string().max(80).nullish(),
  entryType: z.string().max(40).nullish(),
  eventName: z.enum(EVENT_NAMES),
  placeId: uuid.nullish(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const eventBatchSchema = z.union([
  z.object({events: z.array(eventItemSchema).min(1).max(20)}).transform(v => v.events),
  eventItemSchema.transform(v => [v]),
]);

const daysSchema = z.coerce.number().int().min(1).max(90).default(14);
type Queryable = {query: (text: string, values?: unknown[]) => Promise<{rows: any[]}>};

export function createEventsRouter(
  db: Queryable = pgPool,
  authGuard: RequestHandler = guard,
  adminGuard: RequestHandler = admin,
) {
  const router = Router();
  router.post('/events', async (req, res) => {
    const batch = eventBatchSchema.parse(req.body).filter(event => event.consent === true);
    for (const ev of batch) {
      await db.query(
        `INSERT INTO events (session_id, test_group, utm_source, entry_type, event_name, place_id, metadata_json)
         VALUES ($1, $2, $3, $4, $5,
           CASE WHEN $6::uuid IS NOT NULL AND EXISTS (SELECT 1 FROM places WHERE id = $6::uuid) THEN $6::uuid ELSE NULL END,
           $7::jsonb)`,
        [ev.sessionId, ev.testGroup, redactValue(ev.utmSource), redactValue(ev.entryType), ev.eventName, ev.placeId ?? null, JSON.stringify(sanitizeMetadata(ev.metadata))],
      );
    }
    res.status(202).json({accepted: batch.length});
  });

  router.get('/admin/events/summary', authGuard, adminGuard, async (req, res) => {
    const days = daysSchema.parse(req.query.days);
    const [totalsRes, groupsRes, eventsRes, placesRes] = await Promise.all([
      db.query(`SELECT count(*)::int AS total_events, count(DISTINCT session_id)::int AS unique_sessions FROM events WHERE created_at >= now() - make_interval(days => $1::int)`, [days]),
      db.query(`SELECT test_group, count(*)::int AS events, count(DISTINCT session_id)::int AS sessions FROM events WHERE created_at >= now() - make_interval(days => $1::int) GROUP BY test_group`, [days]),
      db.query(`SELECT event_name, count(*)::int AS count FROM events WHERE created_at >= now() - make_interval(days => $1::int) GROUP BY event_name ORDER BY count DESC`, [days]),
      db.query(`SELECT e.place_id AS "placeId", COALESCE(p.name, '') AS name,
        count(*) FILTER (WHERE e.event_name = 'place_view')::int AS views,
        count(*) FILTER (WHERE e.event_name IN ('save_place','directions_click','external_link_click','video_click','report_submit'))::int AS actions
        FROM events e LEFT JOIN places p ON p.id = e.place_id
        WHERE e.place_id IS NOT NULL AND e.created_at >= now() - make_interval(days => $1::int)
        GROUP BY e.place_id, p.name ORDER BY views DESC, actions DESC LIMIT 20`, [days]),
    ]);
    const totals = totalsRes.rows[0] ?? {};
    const byGroup: Record<string, {events: number; sessions: number}> = {};
    for (const r of groupsRes.rows) byGroup[r.test_group] = {events: Number(r.events), sessions: Number(r.sessions)};
    const byEvent: Record<string, number> = {};
    for (const r of eventsRes.rows) byEvent[r.event_name] = Number(r.count);
    const topPlaces = placesRes.rows.map(r => ({placeId: r.placeId, name: r.name, views: Number(r.views), actions: Number(r.actions)}));
    res.json({days, totalEvents: Number(totals.total_events ?? 0), uniqueSessions: Number(totals.unique_sessions ?? 0), byGroup, byEvent, topPlaces});
  });
  return router;
}

export const events = createEventsRouter();
