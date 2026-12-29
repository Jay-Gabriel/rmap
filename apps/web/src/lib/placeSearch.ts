import { formatDistance, formatPriceRange, normalizeVietnamese, type Place } from '../data/mockData';

export interface MeetingPoint {
  label: string;
  lat: number;
  lng: number;
  sourceId?: string;
}

const COMPOUND_SPLIT = /\s+(?:gan|quanh|o|tai|khu\s+vuc)\s+/i;
const ADMIN_WORDS = new Set(['phuong', 'quan', 'tp', 'tphcm', 'hcm', 'ho', 'chi', 'minh', 'go', 'vap', 'vn', 'viet', 'nam', 'duong']);
const KEEP_BANH_NEXT = new Set(['can', 'canh', 'mi', 'trang', 'xeo', 'cuon', 'beo', 'duc', 'bao', 'gio', 'chung', 'tet', 'uot', 'hoi', 'flan', 'kem', 'ngot', 'man', 'khot', 'da', 'tieu']);

export const tokenize = (input: string): string[] =>
  normalizeVietnamese(input).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const tokenInSet = (tok: string, hay: string[]): boolean =>
  hay.includes(tok) || (tok.length >= 5 && hay.some((h) => h.startsWith(tok)));

export function findMeetingPointCandidates(input: string, places: Place[], limit = 5): MeetingPoint[] {
  const raw = tokenize(input);
  if (!raw.length) return [];
  const core = raw.filter((t) => !ADMIN_WORDS.has(t));
  const check = core.length ? core : raw;
  const scored: { score: number; mp: MeetingPoint }[] = [];
  const seen = new Set<string>();
  for (const p of places) {
    const addr = tokenize(`${p.shortStreet} ${p.address} ${p.name} ${p.area}`);
    if (!check.every((t) => tokenInSet(t, addr))) continue;
    const label = p.shortStreet || p.name;
    if (seen.has(label)) continue;
    seen.add(label);
    const exact = tokenize(`${p.shortStreet} ${p.address}`).includes(check[0]) ? 1 : 0;
    scored.push({ score: check.length * 2 + exact, mp: { label, lat: p.lat, lng: p.lng, sourceId: p.id } });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.mp);
}

export function parseCompoundQuery(rawQuery: string, places: Place[]): { foodQuery: string; inferredPoint: MeetingPoint | null } {
  const trimmed = rawQuery.trim();
  if (!trimmed) return { foodQuery: '', inferredPoint: null };
  const norm = normalizeVietnamese(trimmed);
  const match = COMPOUND_SPLIT.exec(norm);
  if (!match || match.index <= 0) return { foodQuery: trimmed, inferredPoint: null };
  const locPart = norm.slice(match.index + match[0].length).trim();
  const cand = locPart ? (findMeetingPointCandidates(locPart, places, 1)[0] ?? null) : null;
  return cand ? { foodQuery: norm.slice(0, match.index).trim(), inferredPoint: cand } : { foodQuery: trimmed, inferredPoint: null };
}

export function matchesPlaceQuery(place: Place, rawQuery: string): boolean {
  const tokens = tokenize(rawQuery);
  if (!tokens.length) return true;
  const hay = tokenize(`${place.name} ${place.brandName} ${place.branchLabel} ${place.shortStreet} ${place.address} ${place.area} ${place.summaryText} ${place.reasonHint} ${place.videoCards.map((v) => `${v.reviewerName} ${v.note}`).join(' ')}`);
  if (tokens.every((t) => tokenInSet(t, hay))) return true;
  return tokens[0] === 'banh' && tokens.length >= 2 && !KEEP_BANH_NEXT.has(tokens[1]) && tokens.slice(1).every((t) => tokenInSet(t, hay));
}

export const buildGoogleMapsUrl = (place: Place): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.mapsQuery)}`;

export function buildShareSummary(place: Place, origin: string, distanceMeters: number | null): string {
  const dist = distanceMeters != null ? ` · ${formatDistance(distanceMeters)} từ điểm hẹn` : '';
  const hours = place.openingHoursText ? ` · ${place.openingHoursText}` : '';
  return [
    `${place.name} (${formatPriceRange(place)}${dist})`,
    `${place.address}${hours} · Kiểm tra ${place.verifiedAt}`,
    `${origin.replace(/\/$/, '')}/places/${place.id}`,
  ].join('\n');
}
