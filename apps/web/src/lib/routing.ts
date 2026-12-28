export interface RouteResult {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
}

function isValidPair(pair: [number, number]): boolean {
  const [lng, lat] = pair;
  return Number.isFinite(lng) && Number.isFinite(lat) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export async function fetchDrivingRoute(
  from: [number, number],
  to: [number, number],
  externalSignal?: AbortSignal,
): Promise<RouteResult> {
  if (!isValidPair(from) || !isValidPair(to)) {
    throw new Error('Tọa độ không hợp lệ.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6500);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error('Máy chủ chỉ đường đang bận, bạn có thể mở Google Maps.');
    }
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { type: string; coordinates: [number, number][] };
      }>;
    };
    const best = data.routes?.[0];
    const coords = best?.geometry?.coordinates;
    if (!best || !Array.isArray(coords) || coords.length < 2) {
      throw new Error('Không tìm thấy tuyến đường phù hợp.');
    }
    return {
      coordinates: coords,
      distanceMeters: best.distance,
      durationSeconds: best.duration,
    };
  } catch (err) {
    if (controller.signal.aborted && !externalSignal?.aborted) {
      throw new Error('Tải đường đi quá lâu, hãy thử lại hoặc mở Google Maps.');
    }
    throw err instanceof Error ? err : new Error('Không thể tải tuyến đường lúc này.');
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export function distanceMeters(from: [number, number], to: [number, number]): number {
  if (!isValidPair(from) || !isValidPair(to)) return Infinity;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function formatRouteDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatRouteDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `~${mins} phút`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `~${hours} giờ ${rem} phút` : `~${hours} giờ`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

// Only a click in this tab can start GPS. Reloading or sharing a URL cannot.
let requestedPlace: string | undefined;
export function requestMapDirections(id: string) {
  requestedPlace = id;
}
export function consumeMapDirections(id: string) {
  if (requestedPlace !== id) return false;
  requestedPlace = undefined;
  return true;
}
