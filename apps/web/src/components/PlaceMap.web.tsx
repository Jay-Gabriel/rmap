import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Crosshair, ExternalLink, Minus, Navigation, Plus, X } from 'lucide-react';
import type { Place, SaveKind } from '../data/mockData';
import { getReviewerCount } from '../data/mockData';
import {
  buildGoogleMapsDirectionsUrl,
  fetchDrivingRoute,
  formatRouteDistance,
  formatRouteDuration,
} from '../lib/routing';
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
  onRoute: () => void,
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
  btnWrap.style.cssText = 'margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.style.cssText =
    'border:none;background:#FF6545;color:#FFFFFF;font:600 12.5px/1 "Be Vietnam Pro",sans-serif;padding:9px 13px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;';
  detailBtn.textContent = 'Xem chi tiết ›';
  detailBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onDetail();
  });
  btnWrap.appendChild(detailBtn);

  if (place.directionsEnabled) {
    const routeBtn = document.createElement('button');
    routeBtn.type = 'button';
    routeBtn.style.cssText =
      'border:1px solid #EDDFD2;background:#FFF9F1;color:#472313;font:600 12.5px/1 "Be Vietnam Pro",sans-serif;padding:8px 12px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;';
    routeBtn.textContent = 'Chỉ đường';
    routeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onRoute();
    });
    btnWrap.appendChild(routeBtn);
  }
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
  const userMarkerRef = useRef<import('maplibre-gl').Marker | null>(null);
  const routeAbortRef = useRef<AbortController | null>(null);
  const lastCenteredIdRef = useRef<string | null>(null);

  const callbacksRef = useRef({ onSelectPlace, onToggleSave, onOpenDetail });
  callbacksRef.current = { onSelectPlace, onToggleSave, onOpenDetail };

  const [mapError, setMapError] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [zoomTier, setZoomTier] = useState<'near' | 'far'>('near');
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [activeRoute, setActiveRoute] = useState<{
    place: Place;
    distanceMeters: number;
    durationSeconds: number;
    coordinates: [number, number][];
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [pendingRoutePlace, setPendingRoutePlace] = useState<Place | null>(null);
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
      routeAbortRef.current?.abort();
      popupRef.current?.remove();
      landmarkPopupRef.current?.remove();
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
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
      () => {
        void handleRouteToPlace(activePlace);
      },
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
    const maplibregl = mlRef.current;
    if (!map || !maplibregl || !mapReady) return;
    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }
    if (!userMarkerRef.current) {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.top = '0';
      el.style.left = '0';
      const dot = document.createElement('div');
      dot.className = 'rmap-user-dot';
      el.appendChild(dot);
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(userLocation)
        .addTo(map);
      marker.getElement().style.zIndex = '55';
      userMarkerRef.current = marker;
    } else {
      userMarkerRef.current.setLngLat(userLocation);
    }
  }, [userLocation, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const applyRouteLayer = () => {
      if (!map.isStyleLoaded()) return;
      const sourceId = 'rmap-route';
      const data = activeRoute
        ? {
            type: 'FeatureCollection' as const,
            features: [
              {
                type: 'Feature' as const,
                geometry: { type: 'LineString' as const, coordinates: activeRoute.coordinates },
                properties: {},
              },
            ],
          }
        : { type: 'FeatureCollection' as const, features: [] };

      const existing = map.getSource(sourceId) as import('maplibre-gl').GeoJSONSource | undefined;
      if (existing) {
        existing.setData(data);
        return;
      }
      if (!activeRoute) return;

      map.addSource(sourceId, { type: 'geojson', data });
      const beforeId = map.getLayer('rmap-vn-places') ? 'rmap-vn-places' : undefined;
      map.addLayer(
        {
          id: 'rmap-route-casing',
          type: 'line',
          source: sourceId,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFCF7', 'line-width': 10, 'line-opacity': 0.95 },
        },
        beforeId,
      );
      map.addLayer(
        {
          id: 'rmap-route-line',
          type: 'line',
          source: sourceId,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FF6545', 'line-width': 6, 'line-opacity': 0.96 },
        },
        beforeId,
      );
    };

    if (map.isStyleLoaded()) applyRouteLayer();
    else map.once('style.load', applyRouteLayer);
  }, [activeRoute, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !cameraTarget) return;
    map.flyTo({
      center: [cameraTarget.lng, cameraTarget.lat],
      zoom: cameraTarget.zoom,
      duration: 650,
    });
  }, [cameraTarget, mapReady]);

  function requestUserLocation(): Promise<[number, number]> {
    return new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        reject(new Error('Trình duyệt không hỗ trợ định vị GPS.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          if (!isValidCoord(latitude, longitude)) {
            reject(new Error('Không đọc được tọa độ vị trí của bạn.'));
            return;
          }
          const coords: [number, number] = [longitude, latitude];
          setUserLocation(coords);
          resolve(coords);
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(new Error('Bạn chưa cấp quyền vị trí. Hãy bật GPS hoặc mở Google Maps.'));
          } else {
            reject(new Error('Không lấy được vị trí GPS lúc này.'));
          }
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
      );
    });
  }

  async function drawRouteFromOrigin(origin: [number, number], place: Place) {
    routeAbortRef.current?.abort();
    const controller = new AbortController();
    routeAbortRef.current = controller;
    setRouteError(null);
    setPendingRoutePlace(place);
    setRouteLoading(true);
    try {
      const result = await fetchDrivingRoute(origin, [place.lng, place.lat], controller.signal);
      if (controller.signal.aborted) return;
      setActiveRoute({ place, ...result });
      const map = mapRef.current;
      const maplibregl = mlRef.current;
      if (map && maplibregl) {
        const bounds = new maplibregl.LngLatBounds();
        bounds.extend(origin);
        bounds.extend([place.lng, place.lat]);
        for (const pt of result.coordinates) bounds.extend(pt);
        map.fitBounds(bounds, { padding: { top: 100, bottom: 80, left: 60, right: 60 }, maxZoom: 16, duration: 500 });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setRouteError(err instanceof Error ? err.message : 'Không thể vẽ đường đi lúc này.');
    } finally {
      if (!controller.signal.aborted) setRouteLoading(false);
    }
  }

  async function handleRouteToPlace(place: Place) {
    routeAbortRef.current?.abort();
    setRouteError(null);
    setPendingRoutePlace(place);
    setRouteLoading(true);
    try {
      const origin = userLocation ?? (await requestUserLocation());
      await drawRouteFromOrigin(origin, place);
    } catch (err) {
      setRouteLoading(false);
      setRouteError(err instanceof Error ? err.message : 'Không lấy được vị trí GPS lúc này.');
    }
  }

  function clearRoute() {
    routeAbortRef.current?.abort();
    setActiveRoute(null);
    setRouteError(null);
    setPendingRoutePlace(null);
    setRouteLoading(false);
  }

  function handleZoom(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  }

  async function handleLocate() {
    const map = mapRef.current;
    if (!map) return;
    setRouteError(null);
    try {
      const coords = await requestUserLocation();
      map.easeTo({ center: coords, zoom: 15.2, duration: 420 });
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : 'Không lấy được vị trí của bạn.');
    }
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

      {(routeLoading || routeError || activeRoute) && (
        <View style={styles.routeBannerWrap} pointerEvents="box-none">
          <View style={[styles.routeBanner, Boolean(routeError) && styles.routeBannerError]}>
            <View style={styles.routeInfo}>
              <Navigation size={16} color={routeError ? '#D97706' : theme.primary} strokeWidth={2.2} />
              {routeLoading ? (
                <Text style={styles.routeTitle}>Đang tìm vị trí & vẽ đường đi...</Text>
              ) : routeError ? (
                <Text style={styles.routeErrorText} numberOfLines={2}>{routeError}</Text>
              ) : activeRoute ? (
                <View style={styles.routeTextWrap}>
                  <Text style={styles.routeTitle} numberOfLines={1}>
                    Đến {activeRoute.place.name}
                  </Text>
                  <Text style={styles.routeMeta}>
                    {formatRouteDistance(activeRoute.distanceMeters)} · {formatRouteDuration(activeRoute.durationSeconds)}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.routeActions}>
              {routeError && pendingRoutePlace && (
                <Pressable
                  style={styles.fallbackOriginBtn}
                  onPress={() => {
                    const benThanh: [number, number] = [106.698, 10.7725];
                    setUserLocation(benThanh);
                    void drawRouteFromOrigin(benThanh, pendingRoutePlace);
                  }}
                >
                  <Text style={styles.fallbackOriginText}>Dùng mốc Q.1</Text>
                </Pressable>
              )}
              {(activeRoute || (routeError && pendingRoutePlace)) && (
                <Pressable
                  style={styles.gmapsBtn}
                  onPress={() => {
                    const target = activeRoute?.place ?? pendingRoutePlace;
                    if (target) void Linking.openURL(buildGoogleMapsDirectionsUrl(target.lat, target.lng));
                  }}
                >
                  <Text style={styles.gmapsBtnText}>Google Maps</Text>
                  <ExternalLink size={13} color="#FFFFFF" strokeWidth={2.2} />
                </Pressable>
              )}
              <Pressable style={styles.routeCloseBtn} onPress={clearRoute} accessibilityLabel="Đóng chỉ đường">
                <X size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <View style={styles.controlsCol}>
        <Pressable
          style={[styles.ctrlBtn, userLocation && styles.ctrlBtnActive]}
          onPress={() => {
            void handleLocate();
          }}
          accessibilityLabel="Vị trí của tôi"
        >
          <Crosshair size={18} color={userLocation ? '#2563EB' : theme.textPrimary} strokeWidth={2} />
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
  ctrlBtnActive: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  routeBannerWrap: {
    position: 'absolute',
    top: 18,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 90,
  },
  routeBanner: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: theme.surface,
    borderWidth: 1.5,
    borderColor: theme.border,
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    shadowColor: '#5B3014',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  routeBannerError: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  routeInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  routeTextWrap: { flex: 1, minWidth: 0 },
  routeTitle: { fontSize: 13.5, fontWeight: '700', color: theme.textPrimary },
  routeMeta: { fontSize: 12.5, fontWeight: '500', color: theme.textSecondary, marginTop: 2 },
  routeErrorText: { flex: 1, fontSize: 13.5, fontWeight: '600', color: '#92400E' },
  routeActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fallbackOriginBtn: {
    backgroundColor: '#FFF9F1',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  fallbackOriginText: { fontSize: 12.5, fontWeight: '600', color: '#92400E' },
  gmapsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.primary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  gmapsBtnText: { fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' },
  routeCloseBtn: { padding: 6, borderRadius: 999 },
  zoomGroup: { backgroundColor: theme.surface, borderRadius: 22, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', shadowColor: '#5B3014', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  zoomBtn: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: 1, backgroundColor: theme.border, marginHorizontal: 8 },
  errorBox: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background, padding: 24 },
  errorTitle: { fontSize: 15, fontWeight: '600', color: theme.textPrimary, marginBottom: 12 },
  fallbackBtn: { backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  fallbackText: { color: '#FFFFFF', fontWeight: '600' },
});
