#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_API = process.env.RMAP_API_URL || 'http://127.0.0.1:4000/v1';
const DEFAULT_SERP = 'https://serpapi.com/search.json';
const DAY_MAP = {
  monday: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu', friday: 'fri', saturday: 'sat', sunday: 'sun',
  thu_hai: 'mon', thu_ba: 'tue', thu_tu: 'wed', thu_nam: 'thu', thu_sau: 'fri', thu_bay: 'sat', chu_nhat: 'sun',
  thu_2: 'mon', thu_3: 'tue', thu_4: 'wed', thu_5: 'thu', thu_6: 'fri', thu_7: 'sat',
};
const STOP_WORDS = new Set([
  'quan', 'tiem', 'nha', 'hang', 'duong', 'phuong', 'go', 'vap', 'tp', 'hcm', 'vietnam',
  'food', 'tea', 'coffee', 'cafe', 'drink', 'ngon', 'sach', 're', 'moi', 'plus', 'chi', 'nhanh',
  'pho', 'bun', 'com', 'banh', 'lau', 'nuong', 'tra', 'sua', 'oc', 'bo', 'ga', 'mi',
]);
const PHONE_RE = /(?:\+84|0)\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g;
const YEAR_RE = /\b20[1-3]\d\b/g;
const PRICE_RE = /(\d{1,3}(?:[.,]\d{3})+|\d{1,3})\s*(?:k|ngh[ìi]n|[đd](?:\b|$)|vn[đd])?/gi;

export const normVi = (s) =>
  String(s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLng = (lng2 - lng1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function parseOperatingStatus(rec) {
  const state = normVi(`${rec?.open_state || ''} ${rec?.business_status || ''}`);
  if (/permanently|vinh vien/.test(state)) return 'permanently_closed';
  if (/temporarily|tam thoi dong|tam dong/.test(state)) return 'temporarily_closed';
  return 'open';
}

function to24h(hStr, mStr, ampm) {
  let h = Number(hStr);
  const m = Number(mStr || 0);
  if (!Number.isFinite(h) || !Number.isFinite(m) || m > 59) return null;
  if (ampm) {
    const ap = ampm.toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
  }
  if (h < 0 || h > 23) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseOperatingHours(rawHours) {
  if (!rawHours || typeof rawHours !== 'object') return null;
  const weekly = {};
  for (const [k, val] of Object.entries(rawHours)) {
    const day = DAY_MAP[normVi(k).replace(/\s+/g, '_')];
    if (!day || typeof val !== 'string') continue;
    const v = normVi(val);
    if (/closed|dong cua/.test(v)) { weekly[day] = []; continue; }
    if (/24\s*hours|mo cua ca ngay|24\s*gio/.test(v)) { weekly[day] = [['00:00', '23:59']]; continue; }
    const ranges = [];
    for (const seg of val.split(/[,;]/)) {
      const m = seg.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*[-–—]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
      if (!m) continue;
      const a = to24h(m[1], m[2], m[3] || (m[6] && Number(m[1]) <= Number(m[4]) ? m[6] : ''));
      const b = to24h(m[4], m[5], m[6]);
      if (a && b) ranges.push([a, b]);
    }
    if (ranges.length) weekly[day] = ranges.slice(0, 5);
  }
  return Object.keys(weekly).length ? { tz: 'Asia/Ho_Chi_Minh', weekly } : null;
}

export function parsePriceText(text) {
  if (!text) return { priceMinVnd: null, priceMaxVnd: null };
  const nums = [];
  for (const m of String(text).replace(/₫/g, 'đ').matchAll(/(\d{1,3}(?:[.,]\d{3})+|\d{1,3}\s*k)/gi)) {
    const raw = m[1];
    const vnd = /k/i.test(raw) ? Number(raw.replace(/[^0-9]/g, '')) * 1000 : Number(raw.replace(/[.,]/g, ''));
    if (vnd >= 5000 && vnd <= 5000000) nums.push(vnd);
  }
  return nums.length ? { priceMinVnd: Math.min(...nums), priceMaxVnd: Math.max(...nums) } : { priceMinVnd: null, priceMaxVnd: null };
}

export function parseMenuText(rawText) {
  const prices = [];
  for (const rawLine of String(rawText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.length > 200) continue;
    const stripped = line.replace(PHONE_RE, ' ').replace(YEAR_RE, ' ');
    if (/(?:hotline|sdt|sđt|điện thoại|zalo|địa chỉ)/i.test(stripped)) continue;
    for (const m of stripped.matchAll(PRICE_RE)) {
      const full = m[0].trim();
      const numStr = m[1];
      let vnd = null;
      if (/k|ngh[ìi]n/i.test(full)) vnd = Math.round(Number(numStr.replace(/[.,]/g, '')) * 1000);
      else if (/[.,]\d{3}/.test(numStr)) vnd = Number(numStr.replace(/[.,]/g, ''));
      else if (/[đd]|vn[đd]/i.test(full) && Number(numStr) >= 5000) vnd = Number(numStr);
      if (vnd != null && vnd >= 5000 && vnd <= 5000000) prices.push(vnd);
    }
  }
  if (!prices.length) return { priceMinVnd: null, priceMaxVnd: null };
  const main = prices.filter((v) => v >= 12000);
  const pool = main.length >= 2 ? main : prices;
  return { priceMinVnd: Math.min(...pool), priceMaxVnd: Math.max(...pool) };
}

export function nameMatches(placeName, candidateTitle) {
  const a = normVi(placeName).replace(/[^a-z0-9]+/g, ' ').trim();
  const b = normVi(candidateTitle).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!a || !b) return false;
  if (a.includes(b) || b.includes(a)) return true;
  const tok = (s, drop) => s.split(' ').filter((w) => w.length >= 2 && (!drop || !STOP_WORDS.has(w)));
  const ta = tok(a, true);
  const tb = new Set(tok(b, true));
  return ta.length && tb.size ? ta.some((w) => tb.has(w)) : tok(a, false).some((w) => new Set(tok(b, false)).has(w));
}

export function pickBestMatch(place, serpJson) {
  const list = serpJson?.place_results ? [serpJson.place_results] : (Array.isArray(serpJson?.local_results) ? serpJson.local_results : []);
  const scored = list.filter((item) => nameMatches(place.name, item?.title)).map((item) => {
    const g = item.gps_coordinates;
    const dist = g && Number.isFinite(g.latitude) && Number.isFinite(g.longitude) ? haversineMeters(place.lat, place.lng, g.latitude, g.longitude) : 0;
    return { item, dist };
  }).filter((x) => x.dist <= 1500).sort((a, b) => a.dist - b.dist);
  return scored.length ? scored[0].item : null;
}

const sqlStr = (v) => (v == null ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const toPosInt = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);

export function buildPlaceUpdateSql(rec) {
  const pMin = toPosInt(rec.priceMinVnd);
  const pMaxRaw = toPosInt(rec.priceMaxVnd);
  const pMax = pMin != null ? Math.max(pMin, pMaxRaw ?? pMin) : null;
  const sets = [
    `operating_status = ${sqlStr(rec.operatingStatus || 'open')}`,
    ...(rec.openingHoursJson ? [`opening_hours_json = ${sqlStr(JSON.stringify(rec.openingHoursJson))}::jsonb`] : []),
    ...(pMin != null ? [`price_min_vnd = ${pMin}`, `price_max_vnd = ${pMax}`, `price_unit = ${sqlStr(rec.priceUnit || 'dish')}`, `price_type = 'dine_in'`] : []),
    ...(rec.googlePlaceId ? [`google_place_id = ${sqlStr(rec.googlePlaceId)}`] : []),
    ...(rec.googlePhotosUrl ? [`google_photos_url = ${sqlStr(rec.googlePhotosUrl)}`] : []),
    `verified_at = now()`, `updated_at = now()`,
  ];
  return `UPDATE places SET ${sets.join(', ')} WHERE id = ${sqlStr(rec.placeId)};`;
}

async function serpFetch(baseUrl, params, apiKey) {
  const qs = new URLSearchParams({ ...params, api_key: apiKey });
  const res = await fetch(`${baseUrl}?${qs}`, { signal: AbortSignal.timeout(20000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data.error || `SerpApi HTTP ${res.status}`);
  return data;
}

async function ocrUrlImages(urls) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rmap-serp-ocr-'));
  const tess = fs.existsSync(path.join(os.homedir(), '.local/bin/tesseract')) ? path.join(os.homedir(), '.local/bin/tesseract') : 'tesseract';
  try {
    const texts = [];
    for (let i = 0; i < urls.length; i += 1) {
      const res = await fetch(urls[i], { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const imgPath = path.join(tmpDir, `m${i}.img`);
      fs.writeFileSync(imgPath, Buffer.from(await res.arrayBuffer()));
      try { texts.push(execFileSync(tess, [imgPath, 'stdout', '-l', 'vie+eng', '--psm', '6'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 25000 })); } catch {}
    }
    return texts.join('\n');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith('--')) continue;
    const k = argv[i].slice(2);
    flags[k] = ['key-stdin', 'include-priced'].includes(k) ? true : (argv[++i] ?? '');
  }
  return flags;
}

const readKey = (flags) => (flags['key-stdin'] ? fs.readFileSync(0, 'utf8') : (process.env.SERPAPI_API_KEY || '')).trim();

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  const apiKey = readKey(flags);
  if (!apiKey) throw new Error('Thiếu SERPAPI_API_KEY (truyền qua env hoặc --key-stdin)');
  const apiUrl = (flags.api || DEFAULT_API).replace(/\/$/, '');
  const serpBase = flags['serp-base'] || DEFAULT_SERP;
  const limit = Math.max(1, Math.min(200, Number(flags.limit || 5) || 5));
  const maxMenuCalls = Math.max(0, Number(flags['max-menu-calls'] ?? limit));
  const maxCalls = Math.max(1, Number(flags['max-calls'] || 200) || 200);
  const cachePath = flags.cache ? path.resolve(flags.cache) : null;
  const cache = cachePath && fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {};
  const catRes = await fetch(`${apiUrl}/catalog`, { signal: AbortSignal.timeout(15000) });
  if (!catRes.ok) throw new Error(`Không tải được /catalog (HTTP ${catRes.status})`);
  const { places = [] } = await catRes.json();
  const normArea = normVi(flags.area || 'Gò Vấp');
  const targets = places.filter((p) => (!normArea || normVi(p.area) === normArea) && (flags['include-priced'] || p.priceMinVnd == null)).slice(0, limit);
  let serpCalls = 0; let menuCalls = 0; const results = [];
  for (const p of targets) {
    if (cache[p.id]) { results.push({ ...cache[p.id], fromCache: true }); continue; }
    if (serpCalls >= maxCalls) break;
    try {
      serpCalls += 1;
      const sJson = await serpFetch(serpBase, { engine: 'google_maps', type: 'search', q: `${p.name} ${p.address}`, ll: `@${p.lat},${p.lng},16z`, hl: 'vi', gl: 'vn' }, apiKey);
      const match = pickBestMatch(p, sJson);
      const operatingStatus = match ? parseOperatingStatus(match) : null;
      const openingHoursJson = match ? parseOperatingHours(match.operating_hours) : null;
      let { priceMinVnd, priceMaxVnd } = parsePriceText(match?.price);
      let priceSource = priceMinVnd != null ? 'google_maps_range' : null;
      let menuPhotoUrls = [];
      if (match && operatingStatus === 'open' && priceMinVnd == null && match.data_id && menuCalls < maxMenuCalls && serpCalls < maxCalls) {
        menuCalls += 1; serpCalls += 1;
        try {
          const pJson = await serpFetch(serpBase, { engine: 'google_maps_photos', data_id: match.data_id, category_id: 'CgIYIQ', hl: 'vi' }, apiKey);
          menuPhotoUrls = (pJson?.photos || []).map((x) => x.image || x.thumbnail).filter(Boolean).slice(0, 2);
          if (menuPhotoUrls.length) {
            const ocr = parseMenuText(await ocrUrlImages(menuPhotoUrls));
            if (ocr.priceMinVnd != null) { priceMinVnd = ocr.priceMinVnd; priceMaxVnd = ocr.priceMaxVnd; priceSource = 'google_maps_menu_ocr'; }
          }
        } catch {}
      }
      const rec = {
        placeId: p.id, name: p.name, address: p.address, matchedTitle: match?.title || null,
        operatingStatus, rating: match?.rating ?? null, reviews: match?.reviews ?? null,
        openingHoursJson, priceMinVnd, priceMaxVnd, priceUnit: p.category === 'cafe' ? 'drink' : 'dish',
        priceSource, googlePlaceId: match?.place_id || null,
        googlePhotosUrl: match?.link || (match?.place_id ? `https://www.google.com/maps/place/?q=place_id:${match.place_id}` : null),
        menuPhotoCount: menuPhotoUrls.length, error: null,
      };
      cache[p.id] = rec;
      if (cachePath) fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
      results.push({ ...rec, fromCache: false });
    } catch (err) { results.push({ placeId: p.id, name: p.name, error: err.message }); }
  }
  const sqlLines = results.filter((r) => !r.error && r.matchedTitle).map(buildPlaceUpdateSql);
  if (flags['sql-out']) fs.writeFileSync(path.resolve(flags['sql-out']), sqlLines.join('\n') + (sqlLines.length ? '\n' : ''), 'utf8');
  const summary = {
    processed: results.length, matched: results.filter((r) => r.matchedTitle).length, serpCalls, menuCalls,
    withPrice: results.filter((r) => r.priceMinVnd != null).length,
    closedDetected: results.filter((r) => r.operatingStatus && r.operatingStatus !== 'open').length,
    withRating: results.filter((r) => r.rating != null).length, errors: results.filter((r) => r.error).length, results,
  };
  if (flags.out) fs.writeFileSync(path.resolve(flags.out), JSON.stringify(summary, null, 2), 'utf8');
  console.log(JSON.stringify(summary, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(`Lỗi: ${err.message}`); process.exit(1); });
}
