import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Crosshair, Minus, Plus } from 'lucide-react';
import type { Place, SaveKind } from '../data/mockData';
import { getReviewerCount } from '../data/mockData';
import { mountRMap, styleURL, type RMapController } from '../rmap';
import { theme } from '../theme';

export interface MapCameraTarget {
  lng: number;
  lat: number;
  zoom: number;
}

interface PlaceMapProps {
  places: Place[];
  selectedId: string | null;
  saved: Record<string, SaveKind>;
  isMobile: boolean;
  cameraTarget?: MapCameraTarget | null;
  onSelectPlace: (id: string | null) => void;
  onToggleSave: (id: string) => void;
  onOpenDetail: (place: Place) => void;
  onFallbackList: () => void;
}

function isValidCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function sanitizeImageUrl(url: string): string {
  if (url.startsWith('https://') || url.startsWith('./') || url.startsWith('/')) return url;
  return './rmap/assets/building.png';
}

function createBookmarkSvg(isSaved: boolean): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', isSaved ? '#FF6545' : 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'm19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z');
  svg.appendChild(path);
  return svg;
}

function createSparksSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'rmap-pin-sparks');
  svg.setAttribute('width', '32');
  svg.setAttribute('height', '24');
  svg.setAttribute('viewBox', '0 0 32 24');
  svg.setAttribute('fill', 'none');
  for (const d of ['M5 18L10 6', 'M15 16L22 9', 'M21 21L29 18']) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    p.setAttribute('stroke', '#FF6545');
    p.setAttribute('stroke-width', '3');
    p.setAttribute('stroke-linecap', 'round');
    svg.appendChild(p);
  }
  return svg;
}

function buildMarkerDom(place: Place, isSelected: boolean): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = `rmap-pin-container ${isSelected ? 'is-selected' : ''}`;

  if (isSelected) {
    wrap.appendChild(createSparksSvg());
  }

  const tooltip = document.createElement('div');
  tooltip.className = 'rmap-pin-tooltip';
  tooltip.textContent = place.name;
  wrap.appendChild(tooltip);

  const body = document.createElement('div');
  body.className = 'rmap-pin-body';
  const img = document.createElement('img');
  img.src = sanitizeImageUrl(place.coverImageUrl);
  img.alt = place.name;
  img.loading = 'lazy';
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
  body.appendChild(img);
  wrap.appendChild(body);

  const tail = document.createElement('div');
  tail.className = 'rmap-pin-tail';
  wrap.appendChild(tail);

  if (isSelected) {
    const label = document.createElement('div');
    label.className = 'rmap-pin-selected-name';
    label.textContent = place.name;
    wrap.appendChild(label);
  }

  return wrap;
}

function buildPopupDom(
  place: Place,
  isSaved: boolean,
  onSave: () => void,
  onDetail: () => void,
  onClose: () => void,
): HTMLDivElement {
  const card = document.createElement('div');
  card.className = 'rmap-popup-card';

  const img = document.createElement('img');
  img.src = sanitizeImageUrl(place.coverImageUrl);
  img.alt = place.name;
  img.style.cssText = 'width:124px;height:96px;border-radius:14px;object-fit:cover;flex-shrink:0;';
  card.appendChild(img);

  const right = document.createElement('div');
  right.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;';

  const top = document.createElement('div');
  top.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:6px;';

  const title = document.createElement('div');
  title.style.cssText = 'font-size:16px;font-weight:700;color:#472313;line-height:1.25;';
  title.textContent = place.name;
  top.appendChild(title);

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;align-items:center;gap:4px;flex-shrink:0;';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.setAttribute('aria-label', 'Lưu quán');
  saveBtn.style.cssText = `border:none;background:transparent;cursor:pointer;padding:2px;color:${isSaved ? '#FF6545' : '#846858'};`;
  saveBtn.appendChild(createBookmarkSvg(isSaved));
  saveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onSave();
  });
  actions.appendChild(saveBtn);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Đóng');
  closeBtn.style.cssText = 'border:none;background:transparent;cursor:pointer;padding:2px 4px;color:#846858;font-size:14px;font-weight:600;line-height:1;';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClose();
  });
  actions.appendChild(closeBtn);

  top.appendChild(actions);
  right.appendChild(top);

  const meta = document.createElement('div');
  meta.style.cssText = 'font-size:13px;color:#846858;font-weight:500;';
  meta.textContent = `${getReviewerCount(place)} người review · ${place.videoCards.length} video`;
  right.appendChild(meta);

  const btnWrap = document.createElement('div');
  btnWrap.style.marginTop = '2px';
  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.style.cssText =
    'border:none;background:#FF6545;color:#FFFFFF;font:600 13px/1 "Be Vietnam Pro",sans-serif;padding:9px 15px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;';
  detailBtn.textContent = 'Xem chi tiết ›';
  detailBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onDetail();
  });
  btnWrap.appendChild(detailBtn);
  right.appendChild(btnWrap);

  card.appendChild(right);
  return card;
}

function buildLandmarkPopupDom(
  name: string,
  description: string,
  onClose: () => void,
): HTMLDivElement {
  const card = document.createElement('div');
  card.className = 'rmap-popup-card';
  card.style.width = '300px';
  card.style.flexDirection = 'column';
  card.style.alignItems = 'stretch';
  card.style.gap = '6px';

  const top = document.createElement('div');
  top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

  const title = document.createElement('div');
  title.style.cssText = 'font-size:15px;font-weight:700;color:#472313;line-height:1.25;';
  title.textContent = name;
  top.appendChild(title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Đóng');
  closeBtn.style.cssText = 'border:none;background:transparent;cursor:pointer;padding:2px 4px;color:#846858;font-size:14px;font-weight:600;';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClose();
  });
  top.appendChild(closeBtn);
  card.appendChild(top);

  const desc = document.createElement('div');
  desc.style.cssText = 'font-size:13px;line-height:1.45;color:#846858;';
  desc.textContent = description;
  card.appendChild(desc);

  return card;
}

export function PlaceMap({
  places,
  selectedId,
  saved,
  isMobile,
  cameraTarget,
  onSelectPlace,
  onToggleSave,
  onOpenDetail,
  onFallbackList,
}: PlaceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mlRef = useRef<typeof import('maplibre-gl') | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const overlayRef = useRef<RMapController | null>(null);
  const markersMapRef = useRef<Map<string, import('maplibre-gl').Marker>>(new Map());
  const clusterMarkersRef = useRef<import('maplibre-gl').Marker[]>([]);
  const popupRef = useRef<import('maplibre-gl').Popup | null>(null);
  const landmarkPopupRef = useRef<import('maplibre-gl').Popup | null>(null);
  const lastCenteredIdRef = useRef<string | null>(null);

  const callbacksRef = useRef({ onSelectPlace, onToggleSave, onOpenDetail });
  callbacksRef.current = { onSelectPlace, onToggleSave, onOpenDetail };

  const [mapError, setMapError] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [zoomTier, setZoomTier] = useState<'near' | 'far'>('near');
  const mapLoadedRef = useRef(false);

  const validPlaces = useMemo(
    () => places.filter((p) => isValidCoord(p.lat, p.lng)),
    [places],
  );

  useEffect(() => {
    let active = true;
    const abortController = new AbortController();

    async function initMap() {
      try {
        const maplibregl = await import('maplibre-gl');
        if (!active || !containerRef.current || mapRef.current) return;

        mlRef.current = maplibregl;
        const map = new maplibregl.Map({
          container: containerRef.current,
          style: styleURL,
          center: [106.6996, 10.7775],
          zoom: 14.25,
          antialias: false,
          fadeDuration: 0,
          pixelRatio: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5),
          refreshExpiredTiles: false,
          dragRotate: false,
          pitchWithRotate: false,
          maxTileCacheSize: 20,
          attributionControl: { compact: true },
        });

        map.on('error', (e) => {
          if (e.error && !mapLoadedRef.current) setMapError(true);
        });

        map.on('zoomend', () => {
          setZoomTier(map.getZoom() < 11 ? 'far' : 'near');
        });

        mapRef.current = map;
        setMapReady(true);

        const attachOverlay = () => {
          if (!active) return;
          mapLoadedRef.current = true;
          const initialPlace = validPlaces[0];
          void mountRMap(map, {
            signal: abortController.signal,
            followClick: false,
            cat: initialPlace ? [initialPlace.lng, initialPlace.lat] : [106.6996, 10.776],
            placeCoords: validPlaces.map((p) => [p.lng, p.lat]),
            onPlace: ({ name, description, coordinates }) => {
              callbacksRef.current.onSelectPlace(null);
              popupRef.current?.remove();
              popupRef.current = null;
              landmarkPopupRef.current?.remove();
              const screenPt = map.project(coordinates);
              const preferRight = screenPt.x < map.getContainer().clientWidth * 0.56;
              const dom = buildLandmarkPopupDom(name, description, () => {
                landmarkPopupRef.current?.remove();
                landmarkPopupRef.current = null;
              });
              const lp = new maplibregl.Popup({
                className: 'rmap-popup',
                closeButton: false,
                closeOnClick: true,
                anchor: preferRight ? 'left' : 'right',
                offset: preferRight ? [34, -36] : [-34, -36],
                maxWidth: '320px',
              })
                .setLngLat(coordinates)
                .setDOMContent(dom)
                .addTo(map);
              lp.getElement().style.zIndex = '100';
              landmarkPopupRef.current = lp;
            },
          }).then((ctrl) => {
            if (active) overlayRef.current = ctrl ?? null;
          });
        };

        if (map.isStyleLoaded()) attachOverlay();
        else map.once('style.load', attachOverlay);
      } catch {
        if (active) setMapError(true);
      }
    }

    void initMap();
    return () => {
      active = false;
      abortController.abort();
      popupRef.current?.remove();
      landmarkPopupRef.current?.remove();
      markersMapRef.current.forEach((m) => m.remove());
      markersMapRef.current.clear();
      clusterMarkersRef.current.forEach((m) => m.remove());
      clusterMarkersRef.current = [];
      overlayRef.current?.destroy();
      overlayRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl || !mapReady) return;

    overlayRef.current?.setPlaceCoords(validPlaces.map((p) => [p.lng, p.lat]));

    clusterMarkersRef.current.forEach((m) => m.remove());
    clusterMarkersRef.current = [];

    if (zoomTier === 'far' && validPlaces.length > 1) {
      markersMapRef.current.forEach((m) => m.remove());
      markersMapRef.current.clear();

      const groups: Place[][] = [];
      for (const p of validPlaces) {
        const pt = map.project([p.lng, p.lat]);
        const bucket = groups.find((g) => {
          const gp = map.project([g[0].lng, g[0].lat]);
          return Math.hypot(gp.x - pt.x, gp.y - pt.y) < 64;
        });
        if (bucket) bucket.push(p);
        else groups.push([p]);
      }

      for (const group of groups) {
        const avgLng = group.reduce((s, p) => s + p.lng, 0) / group.length;
        const avgLat = group.reduce((s, p) => s + p.lat, 0) / group.length;
        const el = document.createElement('button');
        el.type = 'button';
        el.style.cssText =
          'width:44px;height:44px;border-radius:999px;border:3px solid #FFFCF7;background:#FF6545;color:#FFFFFF;font:700 14px/1 "Be Vietnam Pro",sans-serif;box-shadow:0 6px 16px rgba(91,48,20,0.22);cursor:pointer;';
        el.textContent = String(group.length);
        el.addEventListener('click', () => {
          map.easeTo({ center: [avgLng, avgLat], zoom: 14.2, duration: 360 });
        });
        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([avgLng, avgLat])
          .addTo(map);
        marker.getElement().style.zIndex = '45';
        clusterMarkersRef.current.push(marker);
      }
      return;
    }

    const currentIds = new Set(validPlaces.map((p) => p.id));
    for (const [id, marker] of markersMapRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        markersMapRef.current.delete(id);
      }
    }

    for (const place of validPlaces) {
      const isSelected = place.id === selectedId;
      let marker = markersMapRef.current.get(place.id);
      if (!marker) {
        const el = document.createElement('div');
        el.style.position = 'absolute';
        el.style.top = '0';
        el.style.left = '0';
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          callbacksRef.current.onSelectPlace(place.id);
        });
        marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([place.lng, place.lat])
          .addTo(map);
        markersMapRef.current.set(place.id, marker);
      }

      const el = marker.getElement();
      if (el.dataset.selected !== String(isSelected)) {
        el.dataset.selected = String(isSelected);
        el.style.zIndex = isSelected ? '65' : '45';
        el.replaceChildren(buildMarkerDom(place, isSelected));
      }
    }
  }, [validPlaces, selectedId, mapReady, zoomTier]);

  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl || !mapReady) return;

    popupRef.current?.remove();
    popupRef.current = null;

    const activePlace = validPlaces.find((p) => p.id === selectedId);
    if (!activePlace) return;

    landmarkPopupRef.current?.remove();
    landmarkPopupRef.current = null;

    overlayRef.current?.setCat([activePlace.lng, activePlace.lat]);

    if (lastCenteredIdRef.current !== activePlace.id) {
      lastCenteredIdRef.current = activePlace.id;
      const bounds = map.getBounds();
      if (!bounds.contains([activePlace.lng, activePlace.lat])) {
        map.easeTo({ center: [activePlace.lng, activePlace.lat], duration: 300 });
      }
    }

    if (isMobile || zoomTier === 'far') return;

    const popupEl = buildPopupDom(
      activePlace,
      Boolean(saved[activePlace.id]),
      () => callbacksRef.current.onToggleSave(activePlace.id),
      () => callbacksRef.current.onOpenDetail(activePlace),
      () => callbacksRef.current.onSelectPlace(null),
    );

    const screenPt = map.project([activePlace.lng, activePlace.lat]);
    const mapWidth = map.getContainer().clientWidth;
    const preferRightSide = screenPt.x < mapWidth * 0.56;

    const popup = new maplibregl.Popup({
      className: 'rmap-popup',
      closeButton: false,
      closeOnClick: false,
      anchor: preferRightSide ? 'left' : 'right',
      offset: preferRightSide ? [52, -48] : [-52, -48],
      maxWidth: '380px',
    })
      .setLngLat([activePlace.lng, activePlace.lat])
      .setDOMContent(popupEl)
      .addTo(map);
    popup.getElement().style.zIndex = '100';
    popupRef.current = popup;
  }, [validPlaces, selectedId, saved, isMobile, mapReady, zoomTier]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !cameraTarget) return;
    map.flyTo({
      center: [cameraTarget.lng, cameraTarget.lat],
      zoom: cameraTarget.zoom,
      duration: 650,
    });
  }, [cameraTarget, mapReady]);

  function handleZoom(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  }

  function handleLocate() {
    const map = mapRef.current;
    if (!map) return;
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          if (isValidCoord(latitude, longitude)) {
            map.easeTo({ center: [longitude, latitude], zoom: 15, duration: 420 });
          }
        },
        () => {
          map.easeTo({ center: [106.6996, 10.7775], zoom: 14.25, duration: 360 });
        },
        { timeout: 5000 },
      );
      return;
    }
    map.easeTo({ center: [106.6996, 10.7775], zoom: 14.25, duration: 360 });
  }

  if (mapError) {
    return (
      <View style={styles.errorBox}>
        <Text style={styles.errorTitle}>Không tải được bản đồ vector lúc này</Text>
        <Pressable style={styles.fallbackBtn} onPress={onFallbackList}>
          <Text style={styles.fallbackText}>Chuyển sang chế độ Danh sách</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      <View style={styles.controlsCol}>
        <Pressable style={styles.ctrlBtn} onPress={handleLocate} accessibilityLabel="Vị trí của tôi">
          <Crosshair size={18} color={theme.textPrimary} strokeWidth={2} />
        </Pressable>
        <View style={styles.zoomGroup}>
          <Pressable style={styles.zoomBtn} onPress={() => handleZoom(1)} accessibilityLabel="Phóng to">
            <Plus size={18} color={theme.textPrimary} strokeWidth={2} />
          </Pressable>
          <View style={styles.zoomDivider} />
          <Pressable style={styles.zoomBtn} onPress={() => handleZoom(-1)} accessibilityLabel="Thu nhỏ">
            <Minus size={18} color={theme.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, position: 'relative', overflow: 'hidden', backgroundColor: theme.mapLand },
  controlsCol: { position: 'absolute', right: 20, bottom: 38, gap: 10, zIndex: 70 },
  ctrlBtn: { width: 42, height: 42, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', shadowColor: '#5B3014', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  zoomGroup: { backgroundColor: theme.surface, borderRadius: 22, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', shadowColor: '#5B3014', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  zoomBtn: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: 1, backgroundColor: theme.border, marginHorizontal: 8 },
  errorBox: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background, padding: 24 },
  errorTitle: { fontSize: 15, fontWeight: '600', color: theme.textPrimary, marginBottom: 12 },
  fallbackBtn: { backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  fallbackText: { color: '#FFFFFF', fontWeight: '600' },
});
