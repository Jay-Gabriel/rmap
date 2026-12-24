import type { GeoJSONSource, Map as MapLibreMap, MapGeoJSONFeature, MapMouseEvent } from 'maplibre-gl';
import landmarksData from './landmarks.json';

export const styleURL = './rmap/style.json';

export interface LandmarkRecord {
  lng: number;
  lat: number;
  asset: string;
  name: string;
  region: string;
  description: string;
}

export interface RMapOptions {
  trees?: boolean;
  land?: boolean;
  kitty?: boolean;
  followClick?: boolean;
  beforeId?: string;
  cat?: [number, number];
  landmarks?: LandmarkRecord[];
  placeCoords?: [number, number][];
  signal?: AbortSignal;
  onPlace?: (info: { name: string; description: string; coordinates: [number, number] }) => void;
}

export interface RMapController {
  setCat: (coords: [number, number]) => void;
  setPlaceCoords: (coords: [number, number][]) => void;
  setVisible: (key: 'trees' | 'land' | 'kitty', value: boolean) => void;
  refresh: () => void;
  destroy: () => void;
}

type FeaturePoint = {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: { img: string; priority: number; title: string; description: string };
};

const BASE_ASSETS = [
  'tree',
  'blossom',
  'building',
  'market',
  'run',
  'paws',
  'fields',
  'rice',
  'orchard',
  'garden',
  'forest',
  'pine',
  'bush',
  'palm',
  'home',
  'town',
  'factory',
  'school',
  'boat',
  'lotus',
  'beach',
  'pagoda',
];

const PREFIX = 'rmap-vn-';
const IMAGE_CACHE = new Map<string, HTMLImageElement>();

const POI_ICONS: Record<string, string> = {
  school: 'school',
  college: 'school',
  university: 'school',
  marketplace: 'market',
  market: 'market',
  museum: 'building',
  theatre: 'building',
  library: 'building',
  town_hall: 'building',
  art_gallery: 'building',
};

function hashCoords(x: number, y: number): number {
  return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
}

function toCollection(features: FeaturePoint[]) {
  return { type: 'FeatureCollection' as const, features };
}

function makePoint(
  coordinates: [number, number],
  img: string,
  priority = 10,
  title = '',
  description = '',
): FeaturePoint {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates },
    properties: { img: PREFIX + img, priority, title, description },
  };
}

function pickTerrainAsset(features: MapGeoJSONFeature[], seed: number, zoom: number): string | null {
  const tags: string[] = [];
  for (const f of features) {
    const props = f.properties as Record<string, unknown> | undefined;
    if (typeof props?.class === 'string') tags.push(props.class);
    if (typeof props?.subclass === 'string') tags.push(props.subclass);
  }
  const anyTag = (...list: string[]) => list.some((t) => tags.includes(t));
  const hasLayer = (name: string) => features.some((f) => f.sourceLayer === name);

  if (hasLayer('transportation') || hasLayer('waterway')) return null;
  if (hasLayer('water')) {
    return seed % 13 === 0 ? (anyTag('lake', 'pond') ? 'lotus' : 'boat') : null;
  }
  if (anyTag('beach', 'sand')) {
    return seed % 3 === 0 ? 'palm' : 'beach';
  }
  if (anyTag('orchard', 'vineyard')) return 'orchard';
  if (anyTag('farmland', 'farm', 'farmyard', 'agriculture', 'crop', 'allotments')) {
    return ['fields', 'rice', 'garden'][seed % 3];
  }
  if (anyTag('wood', 'forest')) {
    return ['forest', 'pine', 'tree', 'forest'][seed % 4];
  }
  if (anyTag('scrub', 'heath', 'grass', 'grassland', 'meadow', 'park', 'recreation_ground', 'garden') || hasLayer('park')) {
    return ['tree', 'bush', 'blossom', 'tree', 'pine'][seed % 5];
  }
  if (zoom < 10.5 || zoom >= 18) return null;
  const urbanMod = zoom < 12 ? 5 : 3;
  if (anyTag('industrial')) return seed % urbanMod === 0 ? 'factory' : null;
  if (hasLayer('building') || anyTag('residential', 'commercial', 'retail')) {
    return seed % urbanMod === 0 ? (anyTag('commercial', 'retail') ? 'town' : 'home') : null;
  }
  return null;
}

async function loadAssetImage(key: string): Promise<HTMLImageElement | null> {
  if (!/^[a-z0-9_-]+$/i.test(key)) return null;
  const cached = IMAGE_CACHE.get(key);
  if (cached) return cached;
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = `./rmap/assets/${key}.png`;
    await img.decode();
    IMAGE_CACHE.set(key, img);
    return img;
  } catch {
    return null;
  }
}

export async function mountRMap(map: MapLibreMap, options: RMapOptions = {}): Promise<RMapController | undefined> {
  if (!map.getSource('osm')) return undefined;
  if (map.getSource(PREFIX + 'art')) return undefined;

  const marks = options.landmarks ?? (landmarksData as LandmarkRecord[]);
  const keys = Array.from(new Set([...BASE_ASSETS, ...marks.map((m) => m.asset)]));
  const loadedImages = await Promise.all(keys.map((k) => loadAssetImage(k)));

  if (options.signal?.aborted || !map.getSource('osm')) return undefined;

  const addedLayers: string[] = [];
  const addedSources: string[] = [];
  const addedImages: string[] = [];

  for (let i = 0; i < keys.length; i++) {
    const img = loadedImages[i];
    const imgId = PREFIX + keys[i];
    if (img && !map.hasImage(imgId)) {
      map.addImage(imgId, img, { pixelRatio: 2 });
      addedImages.push(imgId);
    }
  }

  const probeSourceLayers = ['landuse', 'landcover', 'park', 'water', 'building', 'transportation', 'waterway'];
  const probes: string[] = [];
  for (const srcLayer of probeSourceLayers) {
    const isLine = srcLayer === 'transportation' || srcLayer === 'waterway';
    const layerId = PREFIX + 'check-' + srcLayer;
    map.addLayer(
      isLine
        ? {
            id: layerId,
            type: 'line',
            source: 'osm',
            'source-layer': srcLayer,
            paint: { 'line-opacity': 0, 'line-width': 10 },
          }
        : {
            id: layerId,
            type: 'fill',
            source: 'osm',
            'source-layer': srcLayer,
            paint: { 'fill-opacity': 0 },
          },
    );
    addedLayers.push(layerId);
    probes.push(layerId);
  }

  const beforeArt = options.beforeId || map.getStyle().layers.find((l) => l.type === 'symbol')?.id;

  for (const name of ['art', 'places', 'poi', 'cat']) {
    const srcId = PREFIX + name;
    map.addSource(srcId, { type: 'geojson', data: toCollection([]) });
    addedSources.push(srcId);
  }

  const enabled = {
    trees: options.trees ?? true,
    land: options.land ?? true,
    kitty: options.kitty ?? true,
  };

  map.addLayer(
    {
      id: PREFIX + 'art',
      type: 'symbol',
      source: PREFIX + 'art',
      minzoom: 9,
      layout: {
        'icon-image': ['get', 'img'],
        'icon-anchor': 'bottom',
        'icon-padding': 6,
        'symbol-sort-key': ['get', 'priority'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.34, 14, 0.56, 17, 0.68, 18.5, 0.38],
      },
      paint: {
        'icon-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.85, 17, 1, 18.5, 0.45],
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'art');

  map.addLayer(
    {
      id: PREFIX + 'poi',
      type: 'symbol',
      source: PREFIX + 'poi',
      minzoom: 12,
      layout: {
        'icon-image': ['get', 'img'],
        'icon-anchor': 'bottom',
        'icon-padding': 18,
        'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.28, 14.5, 0.36, 17, 0.44],
        'text-field': ['get', 'title'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
        'text-anchor': 'top',
        'text-max-width': 10,
        'text-padding': 8,
        'text-optional': true,
      },
      paint: {
        'icon-opacity': 0.82,
        'text-color': '#6E5040',
        'text-halo-color': '#FFF9F1',
        'text-halo-width': 2,
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'poi');

  map.addLayer(
    {
      id: PREFIX + 'places',
      type: 'symbol',
      source: PREFIX + 'places',
      minzoom: 10.5,
      layout: {
        'icon-image': ['get', 'img'],
        'icon-anchor': 'bottom',
        'icon-padding': 6,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'symbol-sort-key': ['get', 'priority'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.3, 14.5, 0.42, 17, 0.52],
        'text-field': ['get', 'title'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11.5,
        'text-anchor': 'top',
        'text-max-width': 12,
        'text-padding': 5,
        'text-optional': true,
      },
      paint: {
        'icon-opacity': 0.92,
        'text-color': '#4A2D22',
        'text-halo-color': '#FFF9F1',
        'text-halo-width': 2.2,
      },
    },
    options.beforeId,
  );
  addedLayers.push(PREFIX + 'places');

  map.addLayer(
    {
      id: PREFIX + 'cat',
      type: 'symbol',
      source: PREFIX + 'cat',
      layout: {
        'icon-image': ['get', 'img'],
        'icon-anchor': 'center',
        'icon-size': ['match', ['get', 'img'], PREFIX + 'run', 0.36, 0.26],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    },
    options.beforeId,
  );
  addedLayers.push(PREFIX + 'cat');

  let placeCoords: [number, number][] = options.placeCoords ?? [];
  let cat: [number, number] = options.cat ?? [map.getCenter().lng, map.getCenter().lat];
  let lastZoomBand = -1;
  let disposed = false;
  const cachedArt = new Map<string, FeaturePoint>();
  const cachedLandmarks = new Map<string, FeaturePoint>();
  const cachedPois = new Map<string, FeaturePoint>();

  function setCat(coords: [number, number]) {
    cat = coords;
    if (disposed) return;
    const src = map.getSource(PREFIX + 'cat') as GeoJSONSource | undefined;
    if (!src) return;
    if (!enabled.kitty) {
      src.setData(toCollection([]));
      return;
    }
    const [lng, lat] = coords;
    src.setData(
      toCollection([
        makePoint([lng - 0.0005, lat - 0.00018], 'run', 1),
        makePoint([lng - 0.00016, lat - 0.00028], 'paws', 2),
      ]),
    );
  }

  function refresh() {
    if (disposed || map.isMoving() || !map.getSource(PREFIX + 'art')) return;
    const zoom = map.getZoom();
    const zoomBand = Math.floor(zoom);
    const width = map.getContainer().clientWidth;
    const height = map.getContainer().clientHeight;
    const bounds = map.getBounds();

    if (zoomBand !== lastZoomBand) {
      lastZoomBand = zoomBand;
      cachedArt.clear();
    }

    let landmarksChanged = false;
    let poisChanged = false;
    let artChanged = false;

    if (enabled.land && zoom >= 10.5) {
      for (const m of marks) {
        const key = `lm:${m.asset}`;
        if (!cachedLandmarks.has(key)) {
          cachedLandmarks.set(key, makePoint([m.lng, m.lat], m.asset, 0, m.name, m.description));
          landmarksChanged = true;
        }
      }

      if (zoom >= 12) {
        let addedNow = 0;
        for (const f of map.querySourceFeatures('osm', { sourceLayer: 'poi' })) {
          if (f.geometry.type !== 'Point') continue;
          const p = f.geometry.coordinates as [number, number];
          const props = f.properties as Record<string, unknown> | undefined;
          const name = String(props?.['name:vi'] ?? props?.name ?? '').trim();
          const cls = String(props?.class ?? '');
          const sub = String(props?.subclass ?? '');
          const assetKey =
            sub === 'buddhist' || cls === 'place_of_worship'
              ? 'pagoda'
              : POI_ICONS[cls] || POI_ICONS[sub];
          if (!assetKey || !name) continue;
          const dedup = `poi:${name}:${p[0].toFixed(3)}:${p[1].toFixed(3)}`;
          if (cachedPois.has(dedup)) continue;
          if (marks.some((m) => Math.hypot(m.lng - p[0], m.lat - p[1]) < 0.0022)) continue;
          if (placeCoords.some(([px, py]) => Math.hypot(px - p[0], py - p[1]) < 0.0014)) continue;
          if (cachedPois.size >= 80) {
            const oldest = cachedPois.keys().next().value;
            if (oldest) cachedPois.delete(oldest);
          }
          cachedPois.set(
            dedup,
            makePoint(p, assetKey, 5, name, 'Địa điểm nổi bật trong khu vực.'),
          );
          poisChanged = true;
          if (++addedNow >= 6) break;
        }
      }
    }

    if (enabled.trees && zoom >= 9) {
      const padLng = (bounds.getEast() - bounds.getWest()) * 0.25;
      const padLat = (bounds.getNorth() - bounds.getSouth()) * 0.25;
      const n = 2 ** (zoomBand + 3);
      const first = Math.floor(((bounds.getWest() - padLng + 180) / 360) * n);
      const end = Math.ceil(((bounds.getEast() + padLng + 180) / 360) * n);
      const toRow = (lat: number) =>
        Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * n) / 2);
      const top = toRow(Math.min(85, bounds.getNorth() + padLat));
      const bottom = toRow(Math.max(-85, bounds.getSouth() - padLat));
      const budget = zoom >= 18 ? 140 : 580;
      const step = Math.max(1, Math.ceil(Math.sqrt(((end - first + 1) * (bottom - top + 1)) / budget)));

      for (let i = Math.floor(first / step) * step; i <= end; i += step) {
        for (let j = Math.floor(top / step) * step; j <= bottom; j += step) {
          const cellKey = `${zoomBand}:${i}:${j}`;
          if (cachedArt.has(cellKey)) continue;
          const seed = hashCoords(i, j);
          const lng = ((i + 0.2 + (0.6 * (seed % 97)) / 97) * 360) / n - 180;
          const lat =
            (Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + 0.2 + (0.6 * (seed % 71)) / 71)) / n))) * 180) /
            Math.PI;

          if (placeCoords.some(([px, py]) => Math.hypot(px - lng, py - lat) < 0.00075)) continue;

          const pt = map.project([lng, lat]);
          if (pt.x < -width * 0.2 || pt.y < -height * 0.2 || pt.x > width * 1.2 || pt.y > height * 1.2) continue;

          const assetKey = pickTerrainAsset(map.queryRenderedFeatures(pt, { layers: probes }), seed, zoom);
          if (assetKey) {
            if (cachedArt.size >= 1400) {
              const oldest = cachedArt.keys().next().value;
              if (oldest) cachedArt.delete(oldest);
            }
            cachedArt.set(cellKey, makePoint([lng, lat], assetKey));
            artChanged = true;
          }
        }
      }
    }

    if (artChanged || !enabled.trees) {
      (map.getSource(PREFIX + 'art') as GeoJSONSource | undefined)?.setData(
        toCollection(enabled.trees ? Array.from(cachedArt.values()) : []),
      );
    }

    if (landmarksChanged || !enabled.land) {
      (map.getSource(PREFIX + 'places') as GeoJSONSource | undefined)?.setData(
        toCollection(enabled.land ? Array.from(cachedLandmarks.values()) : []),
      );
    }

    if (poisChanged || !enabled.land) {
      (map.getSource(PREFIX + 'poi') as GeoJSONSource | undefined)?.setData(
        toCollection(enabled.land ? Array.from(cachedPois.values()) : []),
      );
    }
  }

  function handleClick(e: MapMouseEvent) {
    const feat = map.queryRenderedFeatures(e.point, { layers: [PREFIX + 'places', PREFIX + 'poi'] })[0];
    if (feat && feat.geometry.type === 'Point') {
      const props = feat.properties as Record<string, unknown> | undefined;
      options.onPlace?.({
        name: String(props?.title ?? ''),
        description: String(props?.description ?? 'Địa điểm nổi bật trong khu vực.'),
        coordinates: feat.geometry.coordinates as [number, number],
      });
      return;
    }
    if (options.followClick !== false) {
      const [lng, lat] = e.lngLat.toArray();
      setCat([lng, lat]);
    }
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    map.off('idle', refresh);
    map.off('moveend', refresh);
    map.off('click', handleClick);
    options.signal?.removeEventListener('abort', destroy);
    cachedArt.clear();
    cachedLandmarks.clear();
    cachedPois.clear();
    if (map.getStyle()) {
      for (const layerId of [...addedLayers].reverse()) {
        if (map.getLayer(layerId)) map.removeLayer(layerId);
      }
      for (const srcId of addedSources) {
        if (map.getSource(srcId)) map.removeSource(srcId);
      }
      for (const imgId of addedImages) {
        if (map.hasImage(imgId)) map.removeImage(imgId);
      }
    }
  }

  map.on('idle', refresh);
  map.on('moveend', refresh);
  map.on('click', handleClick);
  options.signal?.addEventListener('abort', destroy, { once: true });
  setCat(cat);
  refresh();

  return {
    setCat,
    setPlaceCoords(coords: [number, number][]) {
      placeCoords = coords;
    },
    setVisible(key, value) {
      enabled[key] = value;
      if (key === 'kitty') setCat(cat);
      else refresh();
    },
    refresh,
    destroy,
  };
}
