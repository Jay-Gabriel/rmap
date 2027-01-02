import { normalizeVietnamese, type Place } from '../data/mockData';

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

const isValidCoord = (lat: number, lng: number): boolean =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

export function rankPlacesByPoint<T extends { lat?: number; lng?: number }>(
  places: T[],
  point: { lat: number; lng: number } | null | undefined,
): T[] {
  if (!point || !isValidCoord(point.lat, point.lng)) return places.slice();
  return places
    .map((place, index) => {
      const lat = place.lat;
      const lng = place.lng;
      const meters =
        typeof lat === 'number' && typeof lng === 'number' && isValidCoord(lat, lng)
          ? haversineMeters(point.lat, point.lng, lat, lng)
          : Number.POSITIVE_INFINITY;
      return { place, index, meters };
    })
    .sort((a, b) => (a.meters === b.meters ? a.index - b.index : a.meters - b.meters))
    .map((entry) => entry.place);
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const tokenInSet = (tok: string, hay: string[]): boolean =>
  hay.includes(tok) || (tok.length >= 5 && hay.some((h) => h.startsWith(tok)));

export interface Landmark {
  label: string;
  aliases: string[];
  lat: number;
  lng: number;
}

export const GOVAP_LANDMARKS: readonly Landmark[] = [
  { label: 'Emart Phan Văn Trị', aliases: ['emart', 'phan van tri'], lat: 10.8229, lng: 106.6939 },
  { label: 'Vincom Plaza Quang Trung', aliases: ['vincom', 'quang trung'], lat: 10.8287, lng: 106.6731 },
  { label: 'Chợ Hạnh Thông Tây', aliases: ['cho hanh thong tay', 'hanh thong tay'], lat: 10.8384, lng: 106.6626 },
  { label: 'Đại học Công Nghiệp TP.HCM (IUH)', aliases: ['iuh', 'dai hoc cong nghiep', 'nguyen van bao'], lat: 10.8222, lng: 106.6875 },
  { label: 'Ngã 6 Gò Vấp', aliases: ['nga 6', 'nga sau go vap', 'nguyen oanh'], lat: 10.8273, lng: 106.6797 },
  { label: 'Lotte Mart Gò Vấp', aliases: ['lotte', 'lotte mart', 'nguyen van luong'], lat: 10.8364, lng: 106.6716 },
  { label: 'Cityland Park Hills', aliases: ['cityland', 'park hills'], lat: 10.8360, lng: 106.6690 },
  { label: 'Công viên Làng Hoa Gò Vấp', aliases: ['lang hoa', 'cong vien lang hoa', 'cay tram'], lat: 10.8442, lng: 106.6579 },
  { label: 'Ngã 5 Chuồng Chó', aliases: ['nga 5 chuong cho', 'nga nam'], lat: 10.8271, lng: 106.6793 },
  { label: 'Chợ Gò Vấp', aliases: ['cho go vap', 'nguyen van nghi'], lat: 10.8240, lng: 106.6828 },
  { label: 'Bệnh viện Quân y 175', aliases: ['benh vien 175', '175', 'nguyen kiem'], lat: 10.8172, lng: 106.6788 },
  { label: 'Công viên Gia Định', aliases: ['cong vien gia dinh', 'hoang minh giam'], lat: 10.8139, lng: 106.6775 },
  { label: 'Co.opmart Quang Trung', aliases: ['coopmart', 'coop mart quang trung'], lat: 10.8359, lng: 106.6656 },
  { label: 'ĐH Văn Lang Cơ sở 3', aliases: ['van lang', 'vlu', 'duong quang ham'], lat: 10.8276, lng: 106.6997 },
  { label: 'Chợ An Nhơn', aliases: ['cho an nhon', 'le duc tho'], lat: 10.8427, lng: 106.6754 },
];

export function findMeetingPointCandidates(input: string, places: Place[], limit = 5): MeetingPoint[] {
  const raw = tokenize(input);
  if (!raw.length) return [];
  const normInput = normalizeVietnamese(input).trim();
  const core = raw.filter((t) => !ADMIN_WORDS.has(t));
  const check = core.length ? core : raw;
  const scored: { score: number; mp: MeetingPoint }[] = [];
  for (const lm of GOVAP_LANDMARKS) {
    const hay = tokenize(`${lm.label} ${lm.aliases.join(' ')}`);
    if (!check.every((t) => tokenInSet(t, hay))) continue;
    const rawBonus = raw.every((t) => tokenInSet(t, hay)) ? 2 : 0;
    const phraseBonus =
      normalizeVietnamese(lm.label).includes(normInput) || lm.aliases.some((a) => a === normInput) ? 2 : 0;
    scored.push({
      score: check.length * 2 + 3 + rawBonus + phraseBonus,
      mp: { label: lm.label, lat: lm.lat, lng: lm.lng },
    });
  }
  for (const p of places) {
    const addr = tokenize(`${p.shortStreet} ${p.address} ${p.name} ${p.area}`);
    if (!check.every((t) => tokenInSet(t, addr))) continue;
    const label = p.shortStreet || p.name;
    const exact = tokenize(`${p.shortStreet} ${p.address}`).includes(check[0]) ? 1 : 0;
    scored.push({ score: check.length * 2 + exact, mp: { label, lat: p.lat, lng: p.lng, sourceId: p.id } });
  }
  const seen = new Set<string>();
  const out: MeetingPoint[] = [];
  for (const item of scored.sort((a, b) => b.score - a.score)) {
    if (seen.has(item.mp.label)) continue;
    seen.add(item.mp.label);
    out.push(item.mp);
    if (out.length >= limit) break;
  }
  return out;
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
