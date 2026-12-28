import { initialRegion } from '../data/vietnamProvinces';
import { useImperativeHandle, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowSquareOut, Crosshair, Minus, NavigationArrow, Plus, X } from '@phosphor-icons/react';
import type { Place, SaveKind } from '../data/mockData';
import { getReviewerCount } from '../data/mockData';
import {
  buildGoogleMapsDirectionsUrl,
  consumeMapDirections,
  distanceMeters,
  fetchDrivingRoute,
  formatRouteDistance,
  formatRouteDuration,
} from '../lib/routing';
import { publicAsset } from '../lib/rmapStore';
import { getStyleURL, mountRMap, type RMapController } from '../rmap';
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
  directionsId?: string;
  isMobile: boolean;
  manualOrigin: React.MutableRefObject<[number, number] | null>;
  routeRef: React.Ref<(place: Place) => void>;
  locateSignal?: number;
  onOriginChange?: (coords: [number, number] | null) => void;
  onCamera?:(value:MapCameraTarget)=>void;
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
  if (url.startsWith('https://') || url.startsWith('./')) return url;
  if (url.startsWith('/')) return publicAsset(url);
  return './rmap/assets/building.png';
}

function createBookmarkSvg(isSaved: boolean): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '17');
  svg.setAttribute('height', '17');
  svg.setAttribute('viewBox', '0 0 256 256');
  svg.setAttribute('fill', isSaved ? '#F25433' : 'none');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M184,32H72A16,16,0,0,0,56,48V224a8,8,0,0,0,12.24,6.78L128,193.43l59.77,37.35A8,8,0,0,0,200,224V48A16,16,0,0,0,184,32Z');
  if (!isSaved) {
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '18');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
  }
  svg.appendChild(path);
  return svg;
}

function buildMarkerDom(place: Place, isSelected: boolean): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = `rmap-pin-container ${isSelected ? 'is-selected' : ''}`;

  const tooltip = document.createElement('div');
  tooltip.className = 'rmap-pin-tooltip';
  tooltip.textContent = place.name;
  wrap.appendChild(tooltip);

  const body = document.createElement('div');
  body.className = 'rmap-pin-body';
  const img = document.createElement('img');
  img.src = publicAsset(place.category === 'cafe' ? '/pins/drink.svg' : '/pins/meal.svg');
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
  distanceLabel?: string,
): HTMLDivElement {
  const card = document.createElement('div');
  card.className = 'rmap-popup-card';

  const img = document.createElement('img');
  img.src = sanitizeImageUrl(place.coverImageUrl);
  img.alt = place.name;
  img.style.cssText = 'width:108px;height:86px;border-radius:8px;object-fit:cover;flex-shrink:0;background:#F3EEE7;';
  card.appendChild(img);

  const right = document.createElement('div');
  right.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;';

  const top = document.createElement('div');
  top.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:6px;';

  const title = document.createElement('div');
  title.style.cssText = 'font-size:15px;font-weight:600;color:#161615;line-height:1.25;letter-spacing:-0.01em;';
  title.textContent = place.name;
  top.appendChild(title);

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;align-items:center;gap:2px;flex-shrink:0;';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.setAttribute('aria-label', 'Lưu quán');
  saveBtn.style.cssText = `border:none;background:transparent;cursor:pointer;padding:4px;border-radius:8px;display:grid;place-items:center;color:${isSaved ? '#F25433' : '#575550'};`;
  saveBtn.appendChild(createBookmarkSvg(isSaved));
  saveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onSave();
  });
  actions.appendChild(saveBtn);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Đóng');
  closeBtn.style.cssText = 'border:none;background:transparent;cursor:pointer;padding:4px 5px;border-radius:8px;color:#575550;font-size:13px;font-weight:600;line-height:1;';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClose();
  });
  actions.appendChild(closeBtn);

  top.appendChild(actions);
  right.appendChild(top);

  const meta = document.createElement('div');
  meta.style.cssText = 'font-size:12.5px;color:#575550;font-weight:500;font-variant-numeric:tabular-nums;';
  meta.textContent = `${getReviewerCount(place)} người review · ${place.videoCards.length} video${distanceLabel ? ' · ' + distanceLabel : ''}`;
  right.appendChild(meta);

  const btnWrap = document.createElement('div');
  btnWrap.style.cssText = 'margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.className = 'rmap-btn-primary';
  detailBtn.style.cssText =
    'font:600 12.5px/1 "Be Vietnam Pro",system-ui,sans-serif;padding:8px 12px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;';
  detailBtn.textContent = 'Xem chi tiết ›';
  detailBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onDetail();
  });
  btnWrap.appendChild(detailBtn);

  if (place.directionsEnabled) {
    const routeBtn = document.createElement('button');
    routeBtn.type = 'button';
    routeBtn.className = 'rmap-btn-surface';
    routeBtn.style.cssText =
      'font:600 12.5px/1 "Be Vietnam Pro",system-ui,sans-serif;padding:8px 11px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;';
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
  title.style.cssText = 'font-size:15px;font-weight:600;color:#161615;line-height:1.25;';
  title.textContent = name;
  top.appendChild(title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Đóng');
  closeBtn.style.cssText = 'border:none;background:transparent;cursor:pointer;padding:2px 4px;color:#575550;font-size:13px;font-weight:600;';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClose();
  });
  top.appendChild(closeBtn);
  card.appendChild(top);

  const desc = document.createElement('div');
  desc.style.cssText = 'font-size:13px;line-height:1.45;color:#575550;';
  desc.textContent = description;
  card.appendChild(desc);

  return card;
}

export function PlaceMap({
  places,
  directionsId,
  selectedId,
  saved,
  isMobile,
  onCamera,
  cameraTarget,
  manualOrigin, routeRef, locateSignal = 0, onOriginChange, onSelectPlace,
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
  const [viewportTick, setViewportTick] = useState(0);
  const [origin, setOrigin] = useState<{coords: [number, number]; accuracy: number | null} | null>(() =>
    manualOrigin.current ? {coords: manualOrigin.current, accuracy: null} : null);
  const userLocation = origin?.coords;
  const [phase, setPhase] = useState<'idle' | 'locating' | 'confirm' | 'pick' | 'ready'>('idle');
  const picking = phase === 'pick';
  useImperativeHandle(routeRef, () => handleRouteToPlace);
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
          style: getStyleURL(),
          center: [initialRegion.target.lng, initialRegion.target.lat],
          zoom: initialRegion.id === 'govap' && isMobile ? 12.35 : initialRegion.target.zoom,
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
          if (!active || mapLoadedRef.current) return;
          const err = e.error as { name?: string; status?: number } | undefined;
          if (!err || err.name === 'AbortError') return;
          if (typeof err.status === 'number' && err.status >= 400) {
            setMapError(true);
          }
        });

        map.on('moveend', () => {
          onCamera?.({ ...map.getCenter(), zoom: map.getZoom() });
          setViewportTick((t) => t + 1);
        });
        map.on('zoomend', () => {
          setZoomTier(map.getZoom() < 11 ? 'far' : 'near');
        });

        mapRef.current = map;
        setMapReady(true);
        requestAnimationFrame(() => {
          if (active) map.resize();
        });

        const attachOverlay = () => {
          if (!active) return;
          mapLoadedRef.current = true;
          setMapError(false);
          map.resize();
          const initialPlace = validPlaces[0];
          void mountRMap(map, {
            signal: abortController.signal,
            followClick: false,
            cat: initialPlace ? [initialPlace.lng, initialPlace.lat] : [106.6996, 10.776],
            placeCoords: validPlaces.map((p) => [p.lng, p.lat]),
            onPlace: ({ name, description, coordinates }) => {
              if (map.getContainer().classList.contains('picking-origin')) return;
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
                focusAfterOpen: false,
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
      mapLoadedRef.current = false;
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

    // Viewport culling with 15% padding keeps DOM marker count tiny even with hundreds of places.
    const bounds = map.getBounds();
    const dLng = (bounds.getEast() - bounds.getWest()) * 0.15;
    const dLat = (bounds.getNorth() - bounds.getSouth()) * 0.15;
    const minLng = bounds.getWest() - dLng;
    const maxLng = bounds.getEast() + dLng;
    const minLat = bounds.getSouth() - dLat;
    const maxLat = bounds.getNorth() + dLat;

    const visiblePlaces = validPlaces.filter(
      (p) =>
        p.id === selectedId ||
        (p.lng >= minLng && p.lng <= maxLng && p.lat >= minLat && p.lat <= maxLat),
    );

    const zoom = map.getZoom();
    const shouldCluster =
      (zoomTier === 'far' && visiblePlaces.length > 1) ||
      visiblePlaces.length > 36 ||
      (zoom < 13.8 && visiblePlaces.length > 20);

    let individualPlaces = visiblePlaces;
    if (shouldCluster) {
      const selectedPlace = visiblePlaces.find((p) => p.id === selectedId) ?? null;
      const toCluster = selectedPlace
        ? visiblePlaces.filter((p) => p.id !== selectedPlace.id)
        : visiblePlaces;
      const radius = zoom < 12 ? 64 : 54;
      const groups: { places: Place[]; x: number; y: number }[] = [];
      for (const p of toCluster) {
        const pt = map.project([p.lng, p.lat]);
        const bucket = groups.find((g) => Math.hypot(g.x - pt.x, g.y - pt.y) < radius);
        if (bucket) bucket.places.push(p);
        else groups.push({ places: [p], x: pt.x, y: pt.y });
      }

      const singles: Place[] = selectedPlace ? [selectedPlace] : [];
      for (const { places: group } of groups) {
        if (group.length === 1) {
          singles.push(group[0]);
          continue;
        }
        const avgLng = group.reduce((s, p) => s + p.lng, 0) / group.length;
        const avgLat = group.reduce((s, p) => s + p.lat, 0) / group.length;
        const el = document.createElement('button');
        el.type = 'button';
        el.style.cssText =
          'width:40px;height:40px;border-radius:999px;border:2.5px solid #FFFFFF;background:#F25433;color:#FFFFFF;font:600 13.5px/1 "Be Vietnam Pro",system-ui,sans-serif;box-shadow:0 4px 12px rgba(22,22,21,0.18);cursor:pointer;font-variant-numeric:tabular-nums;';
        el.textContent = String(group.length);
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          map.easeTo({ center: [avgLng, avgLat], zoom: Math.min(Math.max(zoom + 2, 14.5), 16), duration: 340 });
        });
        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([avgLng, avgLat])
          .addTo(map);
        marker.getElement().style.zIndex = '45';
        clusterMarkersRef.current.push(marker);
      }
      individualPlaces = singles;
    }

    const currentIds = new Set(individualPlaces.map((p) => p.id));
    for (const [id, marker] of markersMapRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        markersMapRef.current.delete(id);
      }
    }

    for (const place of individualPlaces) {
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
  }, [validPlaces, selectedId, mapReady, zoomTier, viewportTick]);

  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl || !mapReady) return;

    popupRef.current?.remove();
    popupRef.current = null;

    const activePlace = validPlaces.find((p) => p.id === selectedId);
    if (!activePlace || picking) return;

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

    const popupDistance =
      userLocation && (phase === 'ready' || origin?.accuracy === null)
        ? formatRouteDistance(distanceMeters(userLocation, [activePlace.lng, activePlace.lat]))
        : '';

    const popupEl = buildPopupDom(
      activePlace,
      Boolean(saved[activePlace.id]),
      () => callbacksRef.current.onToggleSave(activePlace.id),
      () => callbacksRef.current.onOpenDetail(activePlace),
      () => {
        void handleRouteToPlace(activePlace);
      },
      () => callbacksRef.current.onSelectPlace(null),
      popupDistance,
    );

    const screenPt = map.project([activePlace.lng, activePlace.lat]);
    const mapWidth = map.getContainer().clientWidth;
    const preferRightSide = screenPt.x < mapWidth * 0.56;

    const popup = new maplibregl.Popup({
      className: 'rmap-popup',
      closeButton: false,
      closeOnClick: false,
      anchor: preferRightSide ? 'left' : 'right',
      offset: preferRightSide ? [50, -48] : [-50, -48],
      maxWidth: '380px',
      focusAfterOpen: false,
    })
      .setLngLat([activePlace.lng, activePlace.lat])
      .setDOMContent(popupEl)
      .addTo(map);
    popup.getElement().style.zIndex = '100';
    popupRef.current = popup;
  }, [validPlaces, selectedId, saved, isMobile, mapReady, zoomTier, picking, origin, phase, userLocation]);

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
          paint: { 'line-color': '#FFFFFF', 'line-width': 10, 'line-opacity': 0.96 },
        },
        beforeId,
      );
      map.addLayer(
        {
          id: 'rmap-route-line',
          type: 'line',
          source: sourceId,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#F25433', 'line-width': 6, 'line-opacity': 0.96 },
        },
        beforeId,
      );
    };

    if (mapLoadedRef.current || map.isStyleLoaded()) applyRouteLayer();
    else map.once('style.load', applyRouteLayer);
    return () => { map.off("style.load", applyRouteLayer); };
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

  useEffect(() => {
    if (!mapReady || !directionsId || selectedId !== directionsId) return;
    const target = validPlaces.find(place => place.id === directionsId);
    if (target?.directionsEnabled && consumeMapDirections(target.id)) {
      void handleRouteToPlace(target);
    }
  }, [mapReady, directionsId, selectedId, validPlaces]);

  useEffect(() => {
    if (origin && (phase === 'ready' || origin.accuracy === null)) {
      onOriginChange?.(origin.coords);
    }
  }, [origin, phase, onOriginChange]);

  const lastLocateSignalRef = useRef(0);
  useEffect(() => {
    if (!mapReady || locateSignal <= 0 || locateSignal === lastLocateSignalRef.current) return;
    lastLocateSignalRef.current = locateSignal;
    locate(null);
  }, [locateSignal, mapReady]);

  useEffect(() => {
    if (pendingRoutePlace && pendingRoutePlace.id !== selectedId) clearRoute();
  }, [selectedId, pendingRoutePlace]);

  function resetRequest(place: Place | null) {
    routeAbortRef.current?.abort();
    const controller = new AbortController();
    routeAbortRef.current = controller;
    setPendingRoutePlace(place);
    setActiveRoute(null);
    setRouteError(null);
    setRouteLoading(false);
    setPhase('idle');
    return controller.signal;
  }

  function locate(place: Place | null) {
    const signal = resetRequest(place);
    manualOrigin.current = null;
    setOrigin(null);
    setPhase('locating');
    function fail(message: string) {
      if (signal.aborted) return;
      setPhase('idle');
      setRouteError(message);
    }
    if (!navigator.geolocation) return fail('Trình duyệt không hỗ trợ định vị.');

    let settled = false;
    let watchId: number | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let best: { coords: [number, number]; accuracy: number } | null = null;

    function cleanup() {
      if (watchId != null && typeof navigator.geolocation.clearWatch === 'function') {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (settleTimer != null) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
    }

    signal.addEventListener('abort', () => {
      settled = true;
      cleanup();
    }, { once: true });

    function finalize(candidate: { coords: [number, number]; accuracy: number }) {
      if (settled || signal.aborted) return;
      settled = true;
      cleanup();
      setOrigin(candidate);
      if (candidate.accuracy > 100) {
        // Avoid yanking the camera across the city on coarse IP/cell-tower fixes (> 500 m).
        if (candidate.accuracy <= 500) {
          mapRef.current?.easeTo({ center: candidate.coords, zoom: 14, duration: 300 });
        }
        setPhase('confirm');
        return;
      }
      acceptOrigin(candidate.coords, place);
    }

    function onSample({ coords }: GeolocationPosition) {
      if (settled || signal.aborted) return;
      const { latitude, longitude, accuracy } = coords;
      if (!isValidCoord(latitude, longitude) || !Number.isFinite(accuracy) || accuracy < 0) {
        if (!best) fail('Không đọc được vị trí của bạn.');
        return;
      }
      const sample = { coords: [longitude, latitude] as [number, number], accuracy };
      if (!best || sample.accuracy < best.accuracy) {
        best = sample;
      }
      if (sample.accuracy <= 50 || watchId == null) {
        finalize(best);
        return;
      }
      if (settleTimer == null) {
        settleTimer = setTimeout(() => {
          if (best) finalize(best);
        }, 3500);
      }
    }

    function onError(err: GeolocationPositionError) {
      if (settled || signal.aborted) return;
      if (best) {
        finalize(best);
        return;
      }
      settled = true;
      cleanup();
      fail(err.code === 1 ? 'Bạn chưa cấp quyền vị trí.' :
        err.code === 3 ? 'Đã hết thời gian định vị.' : 'Không lấy được vị trí lúc này.');
    }

    const opts: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 };
    if (typeof navigator.geolocation.watchPosition === 'function') {
      watchId = navigator.geolocation.watchPosition(onSample, onError, opts);
    } else {
      navigator.geolocation.getCurrentPosition(onSample, onError, opts);
    }
  }

  function acceptOrigin(point: [number, number], place: Place | null) {
    setPhase('ready');
    if (place) void drawRouteFromOrigin(point, place);
    else mapRef.current?.easeTo({center: point, zoom: 15.2, duration: 420});
  }

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !picking) return;
    map.getContainer().classList.add('picking-origin');
    const pick = (event: import('maplibre-gl').MapMouseEvent) => {
      const point = event.lngLat.wrap().toArray();
      manualOrigin.current = point;
      setOrigin({coords: point, accuracy: null});
      acceptOrigin(point, pendingRoutePlace);
    };
    map.on('click', pick);
    return () => {
      map.getContainer().classList.remove('picking-origin');
      map.off('click', pick);
    };
  }, [picking, pendingRoutePlace]);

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
        map.fitBounds(bounds, { padding: { top: isMobile ? 230 : 130, bottom: isMobile ? 125 : 80, left: 60, right: 60 }, maxZoom: 16, duration: 500 });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setRouteError(err instanceof Error ? err.message : 'Không thể vẽ đường đi lúc này.');
    } finally {
      if (!controller.signal.aborted) setRouteLoading(false);
    }
  }

  function handleRouteToPlace(place: Place) {
    if (origin?.accuracy === null) {
      resetRequest(place);
      acceptOrigin(origin.coords, place);
    } else locate(place);
  }

  function clearRoute() {
    resetRequest(null);
    if (phase === 'confirm') setOrigin(null);
  }

  function handleZoom(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  }

  const accuracyText = origin?.accuracy == null ? 'Điểm xuất phát đã chọn' :
    'Sai số khoảng ' + Math.ceil(origin.accuracy) + ' m';
  const warning = phase === 'confirm';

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

      {(phase !== 'idle' || routeError || activeRoute) && (
        <View style={[styles.routeBannerWrap, isMobile && {top: 104}]} pointerEvents="box-none">
          <View style={[styles.routeBanner, (warning || !!routeError) && styles.routeBannerError]}>
            <View style={styles.routeInfo}>
              <NavigationArrow size={16} color={routeError ? '#A15C07' : theme.primary} weight="fill" />
              {phase === 'locating' || picking || routeLoading ? (
                <Text style={styles.routeTitle}>{picking ? 'Chạm bản đồ để chọn điểm xuất phát' :
                  routeLoading ? 'Đang vẽ đường đi…' : 'Đang tìm vị trí…'}</Text>
              ) : routeError ? (
                <Text style={styles.routeErrorText} numberOfLines={2}>{routeError}</Text>
              ) : activeRoute ? (
                <View style={styles.routeTextWrap}>
                  <Text style={styles.routeTitle} numberOfLines={1}>
                    Đến {activeRoute.place.name}
                  </Text>
                  <Text style={styles.routeMeta}>
                    {formatRouteDistance(activeRoute.distanceMeters)} · {formatRouteDuration(activeRoute.durationSeconds)} · {accuracyText}
                  </Text>
                </View>
              ) : (
                <View style={styles.routeTextWrap}>
                  <Text style={styles.routeTitle}>{origin?.accuracy == null ? accuracyText : 'Vị trí của bạn · ' + accuracyText}</Text>
                  {warning && <Text style={styles.routeErrorText}>Vị trí có thể chưa chính xác.</Text>}
                </View>
              )}
            </View>
            <View style={styles.routeActions}>
              {(activeRoute || (routeError && pendingRoutePlace)) && (
                <Pressable
                  style={styles.gmapsBtn}
                  onPress={() => {
                    const target = activeRoute?.place ?? pendingRoutePlace;
                    if (target) void Linking.openURL(buildGoogleMapsDirectionsUrl(target.lat, target.lng));
                  }}
                >
                  <Text style={styles.gmapsBtnText}>Google Maps</Text>
                  <ArrowSquareOut size={13} color="#FFFFFF" weight="bold" />
                </Pressable>
              )}
              <Pressable style={styles.routeCloseBtn} onPress={clearRoute} accessibilityLabel="Đóng chỉ đường">
                <X size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
            {!picking && !routeLoading && <View style={styles.locationActions}>
              <Pressable onPress={() => locate(pendingRoutePlace)} style={styles.secondaryAction}>
                <Text style={styles.routeTitle}>Định vị lại</Text>
              </Pressable>
              <Pressable style={styles.secondaryAction} onPress={() => {
                resetRequest(pendingRoutePlace);
                manualOrigin.current = null;
                setOrigin(null);
                setPhase('pick');
                landmarkPopupRef.current?.remove();
              }}>
                <Text style={styles.routeTitle}>Chọn trên bản đồ</Text>
              </Pressable>
              {warning && origin && <Pressable style={styles.gmapsBtn} onPress={() => acceptOrigin(origin.coords, pendingRoutePlace)}>
                <Text style={styles.gmapsBtnText}>Dùng vị trí này</Text>
              </Pressable>}
            </View>}
          </View>
        </View>
      )}

      <View style={[styles.controlsCol, isMobile && selectedId ? styles.controlsColRaised : null]}>
        <Pressable
          style={[styles.ctrlBtn, userLocation && styles.ctrlBtnActive]}
          onPress={() => locate(pendingRoutePlace)}
          accessibilityLabel="Vị trí của tôi"
        >
          <Crosshair size={18} color={userLocation ? '#2563EB' : theme.textPrimary} weight="regular" />
        </Pressable>
        <View style={styles.zoomGroup}>
          <Pressable style={styles.zoomBtn} onPress={() => handleZoom(1)} accessibilityLabel="Phóng to">
            <Plus size={17} color={theme.textPrimary} weight="bold" />
          </Pressable>
          <View style={styles.zoomDivider} />
          <Pressable style={styles.zoomBtn} onPress={() => handleZoom(-1)} accessibilityLabel="Thu nhỏ">
            <Minus size={17} color={theme.textPrimary} weight="bold" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, position: 'relative', overflow: 'hidden', backgroundColor: theme.mapLand },
  controlsCol: { position: 'absolute', right: 16, bottom: 36, gap: 10, zIndex: 70 },
  controlsColRaised: { bottom: 128 },
  ctrlBtn: { width: 40, height: 40, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', shadowColor: '#161615', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } },
  ctrlBtnActive: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  routeBannerWrap: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 110,
  },
  routeBanner: {
    width: '100%',
    maxWidth: 540,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 18,
    flexWrap: 'wrap',
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    shadowColor: '#161615',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  locationActions: { width: '100%', flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  secondaryAction: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 16, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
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
  zoomGroup: { backgroundColor: theme.surface, borderRadius: 20, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', shadowColor: '#161615', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } },
  zoomBtn: { width: 40, height: 38, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: 1, backgroundColor: theme.border, marginHorizontal: 8 },
  errorBox: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background, padding: 24 },
  errorTitle: { fontSize: 15, fontWeight: '600', color: theme.textPrimary, marginBottom: 12 },
  fallbackBtn: { backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  fallbackText: { color: '#FFFFFF', fontWeight: '600' },
});
