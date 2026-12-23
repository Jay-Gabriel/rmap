import type { Map as MapLibreMap } from 'maplibre-gl';

export type LandmarkEntry = [number, number, string, string];

export const SAIGON_LANDMARKS: LandmarkEntry[] = [
  [106.698, 10.7725, 'ben-thanh', 'Chợ Bến Thành'],
  [106.699, 10.7798, 'notre-dame', 'Nhà thờ Đức Bà'],
  [106.695274, 10.776944, 'palace', 'Dinh Độc Lập'],
  [106.70444, 10.77167, 'bitexco', 'Bitexco'],
  [106.7233, 10.7949, 'landmark81', 'Landmark 81'],
  [106.6907, 10.7884, 'tan-dinh', 'Nhà thờ Tân Định'],
  [106.703219, 10.7767, 'opera', 'Nhà hát Thành phố'],
  [106.70096, 10.77662, 'city-hall', 'Trụ sở UBND TP.HCM'],
  [106.700057, 10.7801355, 'post', 'Bưu điện Thành phố'],
  [106.7065, 10.7689, 'wharf', 'Bến Nhà Rồng'],
];

export interface RMapOverlayOptions {
  trees?: boolean;
  land?: boolean;
  kitty?: boolean;
  followClick?: boolean;
  cat?: [number, number];
  landmarks?: LandmarkEntry[];
  placeCoords?: [number, number][];
  onPlace?: (info: { name: string; coordinates: [number, number] }) => void;
}

export interface RMapOverlayController {
  setCat: (coords: [number, number]) => void;
  setPlaceCoords: (coords: [number, number][]) => void;
  setVisible: (key: 'trees' | 'land' | 'kitty', value: boolean) => void;
  destroy: () => void;
}

const IMAGE_CACHE = new Map<string, HTMLImageElement>();

function getAssetUrl(key: string): string {
  const safeKey = /^[a-z0-9_-]+$/i.test(key) ? key : 'building';
  return `./rmap/assets/${safeKey}.png`;
}

function getCachedImageSrc(key: string): string {
  const url = getAssetUrl(key);
  if (!IMAGE_CACHE.has(key)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    IMAGE_CACHE.set(key, img);
  }
  return url;
}

function hashGrid(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function mountRMapOverlay(
  map: MapLibreMap,
  options: RMapOverlayOptions = {},
): RMapOverlayController {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2';
  map.getCanvas().after(host);

  const root = host.attachShadow({ mode: 'open' });
  const sheet = document.createElement('style');
  sheet.textContent = `
    #art{position:absolute;inset:0;pointer-events:none;overflow:hidden}
    .pic{position:absolute;transform:translate(-50%,-80%);filter:drop-shadow(0 3px 2px rgba(100,54,24,0.14));will-change:left,top}
    .pic img{width:100%;display:block;user-select:none}
    .spot{border:0;padding:0;background:none;cursor:pointer;pointer-events:auto}
    .spot span{position:absolute;top:92%;left:50%;transform:translateX(-50%);white-space:nowrap;max-width:185px;text-overflow:ellipsis;overflow:hidden;background:#FFFCF7;border:1px solid #EDDFD2;border-radius:16px;padding:3px 9px;font:600 11.5px "Be Vietnam Pro",system-ui,sans-serif;color:#472313;box-shadow:0 2px 8px rgba(91,48,20,0.08)}
    .spot:hover span{background:#FFE3D5}
    .cat{transform:translate(-50%,-60%);transition:left .38s cubic-bezier(0.22,1,0.36,1),top .38s cubic-bezier(0.22,1,0.36,1)}
    .paws{transform:translate(-50%,-50%);opacity:.78;transition:left .38s cubic-bezier(0.22,1,0.36,1),top .38s cubic-bezier(0.22,1,0.36,1)}
  `;

  const art = document.createElement('div');
  art.id = 'art';
  root.append(sheet, art);

  const flags = {
    trees: options.trees ?? true,
    land: options.land ?? true,
    kitty: options.kitty ?? true,
  };
  const landmarks = options.landmarks ?? SAIGON_LANDMARKS;

  for (const baseKey of ['tree', 'blossom', 'building', 'run', 'peek', 'paws']) {
    getCachedImageSrc(baseKey);
  }
  for (const [, , key] of landmarks) {
    getCachedImageSrc(key);
  }

  let cat: [number, number] = options.cat ?? [map.getCenter().lng, map.getCenter().lat];
  let placeCoords: [number, number][] = options.placeCoords ?? [];
  let points: [HTMLElement, [number, number]][] = [];
  let disposed = false;
  let moveRaf = 0;

  const project = (p: [number, number]) => map.project(p);

  function updatePositions() {
    moveRaf = 0;
    if (disposed) return;
    for (const [el, p] of points) {
      const a = project(p);
      el.style.left = `${a.x}px`;
      el.style.top = `${a.y}px`;
    }
  }

  function scheduleMove() {
    if (moveRaf || disposed) return;
    moveRaf = window.requestAnimationFrame(updatePositions);
  }

  function getExistingLayers(candidates: string[]): string[] {
    return candidates.filter((id) => Boolean(map.getLayer(id)));
  }

  function paint() {
    if (disposed || !map.getStyle()) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width === 0 || height === 0) return;

    art.replaceChildren();
    points = [];
    const used: { x: number; y: number; size: number; label: boolean }[] = [];
    const zoom = map.getZoom();

    for (const coord of placeCoords) {
      const pt = project(coord);
      if (pt.x >= -60 && pt.x <= width + 60 && pt.y >= -60 && pt.y <= height + 60) {
        used.push({ x: pt.x, y: pt.y, size: 78, label: true });
      }
    }

    function place(
      p: [number, number],
      key: string,
      size: number,
      name: string | null,
      force = false,
      extraClass = '',
    ) {
      const a = project(p);
      if (a.x < -60 || a.x > width + 60 || a.y < -20 || a.y > height + 60) return;
      if (name && used.some((b) => b.label && Math.abs(a.x - b.x) < 155 && Math.abs(a.y - b.y) < 92)) {
        return;
      }
      if (!force && used.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < (size + b.size) * 0.48 + 10)) {
        return;
      }

      used.push({ x: a.x, y: a.y, size, label: Boolean(name) });
      const el = document.createElement(name ? 'button' : 'div');
      if (el instanceof HTMLButtonElement) el.type = 'button';
      el.className = `pic${name ? ' spot' : ''}${extraClass ? ` ${extraClass}` : ''}`;
      el.style.width = `${Math.round(size)}px`;

      const img = document.createElement('img');
      img.src = getCachedImageSrc(key);
      img.alt = name ?? '';
      el.append(img);

      if (name) {
        const span = document.createElement('span');
        span.textContent = name;
        el.append(span);
        el.onclick = () => {
          options.onPlace?.({ name, coordinates: p });
          cat = p;
          paint();
        };
      }

      art.append(el);
      points.push([el, p]);
    }

    if (flags.kitty) {
      const c = project(cat);
      const catAnchor = map.unproject([c.x - 56, c.y + 18]);
      const pawsAnchor = map.unproject([c.x - 16, c.y + 30]);
      place([catAnchor.lng, catAnchor.lat], 'run', 56, null, true, 'cat');
      place([pawsAnchor.lng, pawsAnchor.lat], 'paws', 38, null, true, 'paws');
    }

    if (flags.land && zoom >= 12) {
      const landmarkScale = Math.min(132, Math.max(82, width * 0.095)) * Math.min(1, zoom / 14);
      for (const [lng, lat, key, name] of landmarks) {
        place([lng, lat], key, landmarkScale, name, false);
      }

      if (map.getLayer('rmap-local-poi')) {
        let count = 0;
        const maxGeneric = Math.max(2, Math.floor(width / 320));
        for (const f of map.queryRenderedFeatures({ layers: ['rmap-local-poi'] })) {
          if (f.geometry.type !== 'Point') continue;
          const coords = f.geometry.coordinates as [number, number];
          const props = f.properties as Record<string, unknown> | undefined;
          const label = String(props?.['name:vi'] ?? props?.name ?? '').trim();
          if (!label) continue;
          if (landmarks.some(([a, b]) => Math.hypot(a - coords[0], b - coords[1]) < 0.0017)) continue;
          const proj = project(coords);
          if (used.some((u) => Math.hypot(u.x - proj.x, u.y - proj.y) < 185)) continue;
          place(coords, 'building', 62, label, false);
          if (++count >= maxGeneric) break;
        }
      }
    }

    if (flags.trees && zoom >= 11.5) {
      const greenLayers = getExistingLayers(['green', 'trees', 'garden']);
      const blockerLayers = getExistingLayers([
        'river',
        'canal',
        'lane-rim',
        'street-rim',
        'avenue-rim',
      ]);

      if (greenLayers.length > 0) {
        const bounds = map.getBounds();
        const stepDeg = zoom >= 15.5 ? 0.00075 : zoom >= 14 ? 0.0011 : 0.0018;
        const startX = Math.floor(bounds.getWest() / stepDeg);
        const endX = Math.ceil(bounds.getEast() / stepDeg);
        const startY = Math.floor(bounds.getSouth() / stepDeg);
        const endY = Math.ceil(bounds.getNorth() / stepDeg);

        let treeCount = 0;
        const maxTrees = 90;

        for (let ix = startX; ix <= endX && treeCount < maxTrees; ix++) {
          for (let iy = startY; iy <= endY && treeCount < maxTrees; iy++) {
            const h1 = hashGrid(ix, iy);
            const h2 = hashGrid(ix + 19, iy + 37);
            const lng = (ix + 0.18 + h1 * 0.64) * stepDeg;
            const lat = (iy + 0.18 + h2 * 0.64) * stepDeg;
            const pt = project([lng, lat]);
            if (pt.x < 16 || pt.x > width - 16 || pt.y < 24 || pt.y > height - 16) continue;

            const inGreen = map.queryRenderedFeatures([pt.x, pt.y], { layers: greenLayers }).length > 0;
            if (!inGreen) continue;

            if (blockerLayers.length > 0) {
              const hitBlocker =
                map.queryRenderedFeatures(
                  [
                    [pt.x - 10, pt.y - 10],
                    [pt.x + 10, pt.y + 10],
                  ],
                  { layers: blockerLayers },
                ).length > 0;
              if (hitBlocker) continue;
            }

            const isBlossom = h1 > 0.84;
            const treeSize = (zoom >= 15 ? 42 : 34) + Math.round(h2 * 10);
            place([lng, lat], isBlossom ? 'blossom' : 'tree', treeSize, null, false);
            treeCount++;
          }
        }
      }
    }

    updatePositions();
  }

  function handleClick(e: { lngLat: { toArray: () => number[] }; originalEvent?: Event }) {
    const target = e.originalEvent?.target as HTMLElement | null;
    if (options.followClick !== false && !target?.closest?.('button,.maplibregl-marker,.maplibregl-popup')) {
      const [lng, lat] = e.lngLat.toArray();
      cat = [lng, lat];
      paint();
    }
  }

  map.on('idle', paint);
  map.on('move', scheduleMove);
  map.on('resize', paint);
  map.on('click', handleClick);
  paint();

  return {
    setCat(p: [number, number]) {
      cat = p;
      paint();
    },
    setPlaceCoords(coords: [number, number][]) {
      placeCoords = coords;
      paint();
    },
    setVisible(key, value) {
      flags[key] = value;
      paint();
    },
    destroy() {
      disposed = true;
      if (moveRaf) window.cancelAnimationFrame(moveRaf);
      map.off('idle', paint);
      map.off('move', scheduleMove);
      map.off('resize', paint);
      map.off('click', handleClick);
      host.remove();
      points = [];
    },
  };
}
