import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';

export type LandmarkEntry = [number, number, string, string, string];

export const SAIGON_LANDMARKS: LandmarkEntry[] = [
  [106.698, 10.7725, 'ben-thanh', 'Chợ Bến Thành', 'Biểu tượng thương mại lâu đời ngay trung tâm Quận 1, nổi tiếng ẩm thực đường phố và quà lưu niệm.'],
  [106.699, 10.7798, 'notre-dame', 'Nhà thờ Đức Bà', 'Công trình kiến trúc gạch đỏ Pháp cổ từ năm 1880, điểm check-in quen thuộc giữa lòng Sài Gòn.'],
  [106.695274, 10.776944, 'palace', 'Dinh Độc Lập', 'Di tích lịch sử quốc gia với khuôn viên cây xanh rộng lớn ngay trung tâm Quận 1.'],
  [106.70444, 10.77167, 'bitexco', 'Bitexco', 'Tòa tháp hình búp sen 68 tầng nổi bật ở đường Hải Triều, có đài quan sát Saigon Skydeck.'],
  [106.7233, 10.7949, 'landmark81', 'Landmark 81', 'Tòa nhà cao nhất Việt Nam bên công viên Vinhomes Central Park ven sông Sài Gòn.'],
  [106.6907, 10.7884, 'tan-dinh', 'Nhà thờ Tân Định', 'Nhà thờ màu hồng pastel nổi bật trên đường Hai Bà Trưng, xung quanh có nhiều quán ăn ngon.'],
  [106.703219, 10.7767, 'opera', 'Nhà hát Thành phố', 'Nhà hát kiến trúc cổ điển Pháp tại quảng trường Lam Sơn, trung tâm giao lộ Đồng Khởi – Lê Lợi.'],
  [106.70096, 10.77662, 'city-hall', 'Trụ sở UBND TP.HCM', 'Công trình kiến trúc lịch sử đầu phố đi bộ Nguyễn Huệ, rực rỡ ánh đèn về đêm.'],
  [106.700057, 10.7801355, 'post', 'Bưu điện Thành phố', 'Bưu điện cổ mái vòm vàng đặc trưng nằm ngay cạnh Nhà thờ Đức Bà.'],
  [106.7065, 10.7689, 'wharf', 'Bến Nhà Rồng', 'Di tích lịch sử ven sông Sài Gòn, hiện là Bảo tàng Hồ Chí Minh chi nhánh TP.HCM.'],
];

export interface RMapOverlayOptions {
  trees?: boolean;
  land?: boolean;
  kitty?: boolean;
  followClick?: boolean;
  cat?: [number, number];
  landmarks?: LandmarkEntry[];
  placeCoords?: [number, number][];
  onPlace?: (info: { name: string; description: string; coordinates: [number, number] }) => void;
}

export interface RMapOverlayController {
  setCat: (coords: [number, number]) => void;
  setPlaceCoords: (coords: [number, number][]) => void;
  setVisible: (key: 'trees' | 'land' | 'kitty', value: boolean) => void;
  destroy: () => void;
}

type FeaturePoint = {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: Record<string, string | number>;
};

const SRC_TREES = 'rmap-trees-src';
const SRC_LANDMARKS = 'rmap-landmarks-src';
const SRC_KITTY = 'rmap-kitty-src';
const LAYER_TREES = 'rmap-trees-layer';
const LAYER_LANDMARKS = 'rmap-landmarks-layer';
const LAYER_KITTY = 'rmap-kitty-layer';

function hashGrid(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function getAssetUrl(key: string): string {
  const safeKey = /^[a-z0-9_-]+$/i.test(key) ? key : 'building';
  return `./rmap/assets/${safeKey}.png`;
}

function buildKittyCollection(coords: [number, number]): { type: 'FeatureCollection'; features: FeaturePoint[] } {
  const [lng, lat] = coords;
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lng - 0.00055, lat - 0.00018] },
        properties: { icon: 'rmap-run' },
      },
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lng - 0.00018, lat - 0.00028] },
        properties: { icon: 'rmap-paws' },
      },
    ],
  };
}

export function mountRMapOverlay(
  map: MapLibreMap,
  options: RMapOverlayOptions = {},
): RMapOverlayController {
  const flags = {
    trees: options.trees ?? true,
    land: options.land ?? true,
    kitty: options.kitty ?? true,
  };
  const landmarks = options.landmarks ?? SAIGON_LANDMARKS;
  let cat: [number, number] = options.cat ?? [map.getCenter().lng, map.getCenter().lat];
  let placeCoords: [number, number][] = options.placeCoords ?? [];
  let disposed = false;
  let ready = false;

  const verifiedCells = new Map<string, FeaturePoint | null>();
  const allTreeFeatures: FeaturePoint[] = [];
  const addedPoiKeys = new Set<string>();
  const genericPoiFeatures: FeaturePoint[] = [];

  const keysToLoad = Array.from(
    new Set(['tree', 'blossom', 'building', 'run', 'paws', ...landmarks.map(([, , k]) => k)]),
  );

  function buildLandmarkFeatures(): FeaturePoint[] {
    const fixed: FeaturePoint[] = landmarks.map(([lng, lat, key, name, description]) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lng, lat] },
      properties: { icon: `rmap-${key}`, name, description, priority: 1 },
    }));
    return [...fixed, ...genericPoiFeatures];
  }

  function syncTreesAndPois() {
    if (disposed || !ready) return;
    const zoom = map.getZoom();

    if (flags.land && zoom >= 13.8 && map.getLayer('rmap-local-poi') && genericPoiFeatures.length < 120) {
      let addedInView = 0;
      for (const f of map.queryRenderedFeatures({ layers: ['rmap-local-poi'] })) {
        if (f.geometry.type !== 'Point') continue;
        const coords = f.geometry.coordinates as [number, number];
        const props = f.properties as Record<string, unknown> | undefined;
        const label = String(props?.['name:vi'] ?? props?.name ?? '').trim();
        if (!label) continue;
        if (landmarks.some(([a, b]) => Math.hypot(a - coords[0], b - coords[1]) < 0.0025)) continue;
        const key = `${label}:${coords[0].toFixed(3)}:${coords[1].toFixed(3)}`;
        if (addedPoiKeys.has(key)) continue;
        addedPoiKeys.add(key);
        genericPoiFeatures.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: coords },
          properties: { icon: 'rmap-building', name: label, priority: 0 },
        });
        addedInView++;
        if (addedInView >= 6 || genericPoiFeatures.length >= 120) break;
      }
      if (addedInView > 0) {
        const src = map.getSource(SRC_LANDMARKS) as GeoJSONSource | undefined;
        src?.setData({ type: 'FeatureCollection', features: buildLandmarkFeatures() });
      }
    }

    if (flags.trees && zoom >= 13.8 && allTreeFeatures.length < 800) {
      const greenLayers = ['green', 'trees', 'garden'].filter((id) => Boolean(map.getLayer(id)));
      const blockerLayers = ['river', 'canal', 'lane-rim', 'street-rim', 'avenue-rim'].filter((id) =>
        Boolean(map.getLayer(id)),
      );
      if (greenLayers.length === 0) return;

      const bounds = map.getBounds();
      const stepDeg = 0.0022;
      const startX = Math.floor(bounds.getWest() / stepDeg);
      const endX = Math.ceil(bounds.getEast() / stepDeg);
      const startY = Math.floor(bounds.getSouth() / stepDeg);
      const endY = Math.ceil(bounds.getNorth() / stepDeg);

      let checked = 0;
      let addedTree = false;

      for (let ix = startX; ix <= endX && checked < 140; ix++) {
        for (let iy = startY; iy <= endY && checked < 140; iy++) {
          const cellKey = `${ix}:${iy}`;
          if (verifiedCells.has(cellKey)) continue;
          checked++;

          const h1 = hashGrid(ix, iy);
          const h2 = hashGrid(ix + 19, iy + 37);
          const lng = (ix + 0.2 + h1 * 0.6) * stepDeg;
          const lat = (iy + 0.2 + h2 * 0.6) * stepDeg;

          if (placeCoords.some(([px, py]) => Math.hypot(px - lng, py - lat) < 0.0008)) {
            verifiedCells.set(cellKey, null);
            continue;
          }

          const pt = map.project([lng, lat]);
          const inGreen = map.queryRenderedFeatures([pt.x, pt.y], { layers: greenLayers }).length > 0;
          if (!inGreen) {
            verifiedCells.set(cellKey, null);
            continue;
          }

          if (blockerLayers.length > 0) {
            const hitBlocker =
              map.queryRenderedFeatures(
                [
                  [pt.x - 9, pt.y - 9],
                  [pt.x + 9, pt.y + 9],
                ],
                { layers: blockerLayers },
              ).length > 0;
            if (hitBlocker) {
              verifiedCells.set(cellKey, null);
              continue;
            }
          }

          const feat: FeaturePoint = {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [lng, lat] },
            properties: { icon: h1 > 0.84 ? 'rmap-blossom' : 'rmap-tree' },
          };
          verifiedCells.set(cellKey, feat);
          allTreeFeatures.push(feat);
          addedTree = true;
        }
      }

      if (addedTree) {
        const src = map.getSource(SRC_TREES) as GeoJSONSource | undefined;
        src?.setData({ type: 'FeatureCollection', features: allTreeFeatures });
      }
    }
  }

  function handleLandmarkClick(e: MapLayerMouseEvent) {
    const feat = e.features?.[0];
    if (!feat || feat.geometry.type !== 'Point') return;
    const coords = feat.geometry.coordinates as [number, number];
    const props = feat.properties as Record<string, unknown> | undefined;
    const name = String(props?.name ?? '');
    const description = String(props?.description ?? 'Địa điểm nổi bật trong khu vực.');
    if (name) {
      options.onPlace?.({ name, description, coordinates: coords });
    }
  }

  async function initLayers() {
    await Promise.all(
      keysToLoad.map(async (key) => {
        const imageId = `rmap-${key}`;
        if (map.hasImage(imageId)) return;
        try {
          const res = await map.loadImage(getAssetUrl(key));
          if (!disposed && !map.hasImage(imageId)) {
            map.addImage(imageId, res.data);
          }
        } catch {
          return;
        }
      }),
    );

    if (disposed || !map.getStyle()) return;

    if (!map.getSource(SRC_TREES)) {
      map.addSource(SRC_TREES, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer(LAYER_TREES)) {
      map.addLayer({
        id: LAYER_TREES,
        type: 'symbol',
        source: SRC_TREES,
        minzoom: 12.8,
        layout: {
          visibility: flags.trees ? 'visible' : 'none',
          'icon-image': ['get', 'icon'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 13, 0.18, 15, 0.26, 17, 0.34],
          'icon-anchor': 'bottom',
          'icon-allow-overlap': false,
          'icon-padding': 4,
        },
      });
    }

    if (!map.getSource(SRC_LANDMARKS)) {
      map.addSource(SRC_LANDMARKS, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: buildLandmarkFeatures() },
      });
    }
    if (!map.getLayer(LAYER_LANDMARKS)) {
      map.addLayer({
        id: LAYER_LANDMARKS,
        type: 'symbol',
        source: SRC_LANDMARKS,
        minzoom: 10.5,
        layout: {
          visibility: flags.land ? 'visible' : 'none',
          'icon-image': ['get', 'icon'],
          'icon-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            11,
            ['case', ['==', ['get', 'priority'], 1], 0.16, 0.1],
            14,
            ['case', ['==', ['get', 'priority'], 1], 0.28, 0.16],
            16.5,
            ['case', ['==', ['get', 'priority'], 1], 0.38, 0.22],
          ],
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-padding': 4,
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 14, 12],
          'text-anchor': 'top',
          'text-offset': [0, 0.25],
          'text-optional': true,
          'symbol-sort-key': ['-', 10, ['get', 'priority']],
        },
        paint: {
          'text-color': '#472313',
          'text-halo-color': '#FFFCF7',
          'text-halo-width': 2.2,
        },
      });
    }

    if (!map.getSource(SRC_KITTY)) {
      map.addSource(SRC_KITTY, {
        type: 'geojson',
        data: buildKittyCollection(cat),
      });
    }
    if (!map.getLayer(LAYER_KITTY)) {
      map.addLayer({
        id: LAYER_KITTY,
        type: 'symbol',
        source: SRC_KITTY,
        layout: {
          visibility: flags.kitty ? 'visible' : 'none',
          'icon-image': ['get', 'icon'],
          'icon-size': ['match', ['get', 'icon'], 'rmap-run', 0.22, 0.16],
          'icon-anchor': 'center',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
    }

    map.on('click', LAYER_LANDMARKS, handleLandmarkClick);
    map.on('idle', syncTreesAndPois);
    ready = true;
    syncTreesAndPois();
  }

  void initLayers();

  return {
    setCat(p: [number, number]) {
      cat = p;
      if (!ready || disposed) return;
      const src = map.getSource(SRC_KITTY) as GeoJSONSource | undefined;
      src?.setData(buildKittyCollection(cat));
    },
    setPlaceCoords(coords: [number, number][]) {
      placeCoords = coords;
    },
    setVisible(key, value) {
      flags[key] = value;
      if (!ready || disposed) return;
      const layerId = key === 'trees' ? LAYER_TREES : key === 'land' ? LAYER_LANDMARKS : LAYER_KITTY;
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', value ? 'visible' : 'none');
      }
    },
    destroy() {
      disposed = true;
      map.off('click', LAYER_LANDMARKS, handleLandmarkClick);
      map.off('idle', syncTreesAndPois);
      for (const layerId of [LAYER_KITTY, LAYER_LANDMARKS, LAYER_TREES]) {
        if (map.getStyle() && map.getLayer(layerId)) map.removeLayer(layerId);
      }
      for (const srcId of [SRC_KITTY, SRC_LANDMARKS, SRC_TREES]) {
        if (map.getStyle() && map.getSource(srcId)) map.removeSource(srcId);
      }
    },
  };
}
