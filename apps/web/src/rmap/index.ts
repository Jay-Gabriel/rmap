import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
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
  'forest',
  'pine',
  'palm',
  'home',
  'town',
  'factory',
  'school',
  'boat',
  'lotus',
  'pagoda',
];

const PREFIX = 'rmap-vn-';
const IMAGE_CACHE = new Map<string, HTMLImageElement>();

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
  if (map.getSource(PREFIX + 'places')) return undefined;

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

  const beforeArt = options.beforeId || map.getStyle().layers.find((l) => l.type === 'symbol')?.id;

  const enabled = {
    trees: options.trees ?? true,
    land: options.land ?? true,
    kitty: options.kitty ?? true,
  };

  const treeLayers = [
    PREFIX + 'nature-landcover',
    PREFIX + 'nature-park',
    PREFIX + 'nature-landuse',
    PREFIX + 'water-art',
    PREFIX + 'buildings-art',
  ];

  const landLayers = [PREFIX + 'poi', PREFIX + 'places'];

  const treeVisibility = enabled.trees ? 'visible' : 'none';
  const landVisibility = enabled.land ? 'visible' : 'none';

  map.addLayer(
    {
      id: PREFIX + 'nature-landcover',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'landcover',
      minzoom: 8,
      filter: ['in', ['get', 'class'], ['literal', ['wood', 'forest', 'grass', 'grassland', 'farmland', 'sand']]],
      layout: {
        visibility: treeVisibility,
        'icon-image': [
          'match',
          ['get', 'class'],
          ['wood', 'forest'],
          PREFIX + 'forest',
          'farmland',
          PREFIX + 'rice',
          'sand',
          PREFIX + 'palm',
          PREFIX + 'tree',
        ],
        'icon-anchor': 'bottom',
        'icon-padding': 16,
        'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.28, 12, 0.44, 15, 0.56, 18.5, 0.36],
      },
      paint: {
        'icon-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.78, 13, 0.94, 18.5, 0.45],
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'nature-landcover');

  map.addLayer(
    {
      id: PREFIX + 'nature-park',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'park',
      minzoom: 9,
      layout: {
        visibility: treeVisibility,
        'icon-image': [
          'case',
          ['==', ['%', ['length', ['coalesce', ['get', 'name'], '']], 2], 0],
          PREFIX + 'tree',
          PREFIX + 'blossom',
        ],
        'icon-anchor': 'bottom',
        'icon-padding': 14,
        'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.3, 13, 0.48, 16, 0.6, 18.5, 0.38],
      },
      paint: {
        'icon-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.82, 14, 0.96, 18.5, 0.45],
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'nature-park');

  map.addLayer(
    {
      id: PREFIX + 'nature-landuse',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'landuse',
      minzoom: 9,
      filter: [
        'in',
        ['get', 'class'],
        [
          'literal',
          [
            'orchard',
            'vineyard',
            'farmland',
            'farm',
            'agriculture',
            'allotments',
            'park',
            'garden',
            'recreation_ground',
            'village_green',
            'forest',
            'wood',
            'residential',
            'commercial',
            'retail',
            'industrial',
          ],
        ],
      ],
      layout: {
        visibility: treeVisibility,
        'icon-image': [
          'match',
          ['get', 'class'],
          ['orchard', 'vineyard'],
          PREFIX + 'orchard',
          ['farmland', 'farm', 'agriculture', 'allotments'],
          PREFIX + 'fields',
          ['park', 'garden', 'recreation_ground', 'village_green'],
          PREFIX + 'blossom',
          ['forest', 'wood'],
          PREFIX + 'pine',
          'industrial',
          PREFIX + 'factory',
          ['commercial', 'retail'],
          PREFIX + 'town',
          PREFIX + 'home',
        ],
        'icon-anchor': 'bottom',
        'icon-padding': 20,
        'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.28, 13, 0.46, 16, 0.56, 18.5, 0.36],
      },
      paint: {
        'icon-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 14, 0.92, 18.5, 0.45],
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'nature-landuse');

  map.addLayer(
    {
      id: PREFIX + 'water-art',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'water',
      minzoom: 11,
      filter: ['in', ['get', 'class'], ['literal', ['river', 'lake', 'pond']]],
      layout: {
        visibility: treeVisibility,
        'icon-image': ['match', ['get', 'class'], ['lake', 'pond'], PREFIX + 'lotus', PREFIX + 'boat'],
        'icon-anchor': 'center',
        'icon-padding': 60,
        'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.28, 14, 0.42, 17, 0.52],
      },
      paint: {
        'icon-opacity': 0.88,
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'water-art');

  map.addLayer(
    {
      id: PREFIX + 'buildings-art',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'building',
      minzoom: 13.5,
      maxzoom: 18.5,
      layout: {
        visibility: treeVisibility,
        'icon-image': PREFIX + 'home',
        'icon-anchor': 'bottom',
        'icon-padding': 44,
        'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 13.5, 0.34, 16, 0.46, 18.5, 0.3],
      },
      paint: {
        'icon-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0.72, 15.5, 0.84, 18.5, 0.35],
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'buildings-art');

  map.addLayer(
    {
      id: PREFIX + 'poi',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'poi',
      minzoom: 12,
      filter: [
        'all',
        ['any', ['has', 'name:vi'], ['has', 'name']],
        [
          'any',
          [
            'in',
            ['get', 'class'],
            [
              'literal',
              [
                'school',
                'college',
                'university',
                'marketplace',
                'market',
                'museum',
                'theatre',
                'library',
                'town_hall',
                'art_gallery',
                'place_of_worship',
              ],
            ],
          ],
          [
            'in',
            ['get', 'subclass'],
            [
              'literal',
              [
                'buddhist',
                'school',
                'college',
                'university',
                'marketplace',
                'market',
                'museum',
                'theatre',
                'library',
                'town_hall',
                'art_gallery',
              ],
            ],
          ],
        ],
      ],
      layout: {
        visibility: landVisibility,
        'icon-image': [
          'case',
          ['any', ['==', ['get', 'subclass'], 'buddhist'], ['==', ['get', 'class'], 'place_of_worship']],
          PREFIX + 'pagoda',
          [
            'any',
            ['in', ['get', 'class'], ['literal', ['marketplace', 'market']]],
            ['in', ['get', 'subclass'], ['literal', ['marketplace', 'market']]],
          ],
          PREFIX + 'market',
          [
            'any',
            ['in', ['get', 'class'], ['literal', ['school', 'college', 'university']]],
            ['in', ['get', 'subclass'], ['literal', ['school', 'college', 'university']]],
          ],
          PREFIX + 'school',
          PREFIX + 'building',
        ],
        'icon-anchor': 'bottom',
        'icon-padding': 36,
        'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.26, 14.5, 0.34, 17, 0.42],
        'text-field': ['coalesce', ['get', 'name:vi'], ['get', 'name'], ''],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
        'text-anchor': 'top',
        'text-max-width': 10,
        'text-padding': 10,
        'text-optional': true,
      },
      paint: {
        'icon-opacity': 0.8,
        'text-color': '#6E5040',
        'text-halo-color': '#FFF9F1',
        'text-halo-width': 2,
      },
    },
    beforeArt,
  );
  addedLayers.push(PREFIX + 'poi');

  const landmarkFeatures = marks.map((m) => makePoint([m.lng, m.lat], m.asset, 0, m.name, m.description));
  map.addSource(PREFIX + 'places', { type: 'geojson', data: toCollection(landmarkFeatures) });
  addedSources.push(PREFIX + 'places');

  map.addLayer(
    {
      id: PREFIX + 'places',
      type: 'symbol',
      source: PREFIX + 'places',
      minzoom: 10.5,
      layout: {
        visibility: landVisibility,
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

  map.addSource(PREFIX + 'cat', { type: 'geojson', data: toCollection([]) });
  addedSources.push(PREFIX + 'cat');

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

  let cat: [number, number] = options.cat ?? [map.getCenter().lng, map.getCenter().lat];
  let disposed = false;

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

  function handleClick(e: MapMouseEvent) {
    const feat = map.queryRenderedFeatures(e.point, { layers: [PREFIX + 'places', PREFIX + 'poi'] })[0];
    if (feat && feat.geometry.type === 'Point') {
      const props = feat.properties as Record<string, unknown> | undefined;
      const title = String(props?.title ?? props?.['name:vi'] ?? props?.name ?? '').trim();
      const description = String(props?.description ?? 'Địa điểm nổi bật trong khu vực.');
      if (title) {
        options.onPlace?.({
          name: title,
          description,
          coordinates: feat.geometry.coordinates as [number, number],
        });
        return;
      }
    }
    if (options.followClick !== false) {
      const [lng, lat] = e.lngLat.toArray();
      setCat([lng, lat]);
    }
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    map.off('click', handleClick);
    options.signal?.removeEventListener('abort', destroy);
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

  map.on('click', handleClick);
  options.signal?.addEventListener('abort', destroy, { once: true });
  setCat(cat);

  return {
    setCat,
    setPlaceCoords() {},
    setVisible(key, value) {
      enabled[key] = value;
      if (key === 'kitty') {
        setCat(cat);
        return;
      }
      const vis = value ? 'visible' : 'none';
      const targets = key === 'trees' ? treeLayers : landLayers;
      for (const id of targets) {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
      }
    },
    refresh() {},
    destroy,
  };
}
