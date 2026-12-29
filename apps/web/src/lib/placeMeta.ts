import type { Place } from '../data/mockData';

export type HoursStatusTone = 'open' | 'closed' | 'unknown';

export interface PlaceHoursBadge {
  shortLabel: string;
  detailLabel: string;
  tone: HoursStatusTone;
}

export interface PlaceMenuAction {
  url: string;
  label: string;
  hasVerifiedSource: boolean;
}

const UNIT_LABELS: Record<string, string> = {
  dish: 'món',
  drink: 'đồ uống',
  person: 'người',
};

function isHttpsUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function getPriceUnitLabel(unit: string | null | undefined): string {
  if (!unit) return '';
  return UNIT_LABELS[unit] ?? '';
}

export function formatPlacePriceCompact(
  place: Pick<Place, 'priceMinVnd' | 'priceMaxVnd' | 'priceUnit'>,
): { text: string; known: boolean } {
  if (place.priceMinVnd == null || !Number.isFinite(place.priceMinVnd) || place.priceMinVnd <= 0) {
    return { text: 'Chưa rõ giá', known: false };
  }
  const minVal = Math.round(place.priceMinVnd);
  const maxVal = place.priceMaxVnd != null && Number.isFinite(place.priceMaxVnd) && place.priceMaxVnd > 0
    ? Math.max(minVal, Math.round(place.priceMaxVnd))
    : minVal;
  const fmt = (v: number) => (v < 1000 ? `${v}đ` : `${Math.round(v / 1000)}k`);
  const range = fmt(minVal) === fmt(maxVal) ? fmt(minVal) : `${fmt(minVal).replace(/k$/, '')}–${fmt(maxVal)}`;
  const unitLabel = getPriceUnitLabel(place.priceUnit);
  return { text: unitLabel ? `${range} / ${unitLabel}` : range, known: true };
}

export function formatPlacePriceFull(
  place: Pick<Place, 'priceMinVnd' | 'priceMaxVnd' | 'priceUnit'>,
): { text: string; known: boolean } {
  if (place.priceMinVnd == null || !Number.isFinite(place.priceMinVnd) || place.priceMinVnd <= 0) {
    return { text: 'Chưa rõ giá', known: false };
  }
  const minVal = Math.round(place.priceMinVnd);
  const maxVal = place.priceMaxVnd != null && Number.isFinite(place.priceMaxVnd) && place.priceMaxVnd > 0
    ? Math.max(minVal, Math.round(place.priceMaxVnd))
    : minVal;
  const range = minVal === maxVal
    ? `${minVal.toLocaleString('vi-VN')}đ`
    : `${minVal.toLocaleString('vi-VN')}đ – ${maxVal.toLocaleString('vi-VN')}đ`;
  const unitLabel = getPriceUnitLabel(place.priceUnit);
  return { text: unitLabel ? `${range} / ${unitLabel}` : range, known: true };
}

export function getPlaceHoursBadge(
  place: Pick<Place, 'openingHoursText' | 'isOpenNow'>,
): PlaceHoursBadge {
  const text = place.openingHoursText?.trim() || null;
  if (place.isOpenNow === true) {
    const isOpenLabel = text === 'Đang mở' || text === 'Đang mở cửa';
    return {
      shortLabel: 'Đang mở',
      detailLabel: !text || isOpenLabel ? 'Đang mở' : `Đang mở · ${text}`,
      tone: 'open',
    };
  }
  if (place.isOpenNow === false) {
    const isStatusLabel = text === 'Đã đóng cửa' || text === 'Tạm đóng';
    return {
      shortLabel: text === 'Tạm đóng' ? 'Tạm đóng' : 'Đã đóng',
      detailLabel: !text ? 'Ngoài giờ mở cửa' : isStatusLabel ? text : `Đã đóng · ${text}`,
      tone: 'closed',
    };
  }
  if (text) {
    return { shortLabel: text, detailLabel: text, tone: 'unknown' };
  }
  return { shortLabel: 'Chưa rõ giờ', detailLabel: 'Chưa rõ giờ mở cửa', tone: 'unknown' };
}

export function getPlaceMenuAction(
  place: Pick<Place, 'menuUrl' | 'googlePhotosUrl' | 'mapsQuery'>,
): PlaceMenuAction {
  if (isHttpsUrl(place.menuUrl)) {
    return { url: place.menuUrl.trim(), label: 'Xem thực đơn', hasVerifiedSource: true };
  }
  if (isHttpsUrl(place.googlePhotosUrl)) {
    return { url: place.googlePhotosUrl.trim(), label: 'Ảnh & menu Maps', hasVerifiedSource: true };
  }
  const query = encodeURIComponent(place.mapsQuery || '');
  return {
    url: `https://www.google.com/maps/search/?api=1&query=${query}`,
    label: 'Ảnh trên Maps',
    hasVerifiedSource: false,
  };
}

export function getPriceSourceNote(
  place: Pick<Place, 'priceMinVnd' | 'verifiedAt' | 'menuUrl' | 'googlePhotosUrl'>,
): string {
  const raw = (place.verifiedAt || '').trim();
  const hasDate = Boolean(raw) && !/^chưa/i.test(raw);
  const prefix = hasDate ? `Đối chiếu ${raw} · ` : '';
  if (place.priceMinVnd != null && Number.isFinite(place.priceMinVnd) && place.priceMinVnd > 0) {
    return `${prefix}Giá thực tế có thể thay đổi tại quán.`;
  }
  if (isHttpsUrl(place.menuUrl) || isHttpsUrl(place.googlePhotosUrl)) {
    return `${prefix}Chưa có bảng giá — xem ảnh thực đơn trên Google Maps.`;
  }
  return `${prefix}Chưa có bảng giá xác minh.`;
}
