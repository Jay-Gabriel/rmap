import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Crosshair, Minus, Plus } from 'lucide-react';
import type { Place, SaveKind } from '../data/mockData';
import { getReviewerCount } from '../data/mockData';
import { buildWatercolorMapStyle } from '../lib/watercolorMapStyle';
import { theme } from '../theme';

interface PlaceMapProps {
  places: Place[];
  selectedId: string | null;
  saved: Record<string, SaveKind>;
  isMobile: boolean;
  onSelectPlace: (id: string | null) => void;
  onToggleSave: (id: string) => void;
  onOpenDetail: (place: Place) => void;
  onFallbackList: () => void;
}

const catJumpAsset = require('../../assets/chibi/cat-jump.png');
const catPawsAsset = require('../../assets/chibi/cat-paws.png');

function resolveAssetUri(asset: number | { uri?: string; default?: string } | string): string {
  if (typeof asset === 'string') return asset;
  if (typeof asset === 'object' && asset) {
    if (typeof asset.uri === 'string') return asset.uri;
    if (typeof asset.default === 'string') return asset.default;
  }
  const resolved = Image.resolveAssetSource(asset as number);
  return resolved?.uri ?? '';
}

const LANDMARKS = [
  { name: 'Chợ Bến Thành', lng: 106.6980, lat: 10.7725 },
  { name: 'Nhà thờ Đức Bà', lng: 106.6990, lat: 10.7798 },
];

export function PlaceMap({
  places,
  selectedId,
  saved,
  isMobile,
  onSelectPlace,
  onToggleSave,
  onOpenDetail,
  onFallbackList,
}: PlaceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mlRef = useRef<typeof import('maplibre-gl') | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const markersMapRef = useRef<Map<string, import('maplibre-gl').Marker>>(new Map());
  const landmarkMarkersRef = useRef<import('maplibre-gl').Marker[]>([]);
  const popupRef = useRef<import('maplibre-gl').Popup | null>(null);
  const lastCenteredIdRef = useRef<string | null>(null);

  const callbacksRef = useRef({ onSelectPlace, onToggleSave, onOpenDetail });
  callbacksRef.current = { onSelectPlace, onToggleSave, onOpenDetail };

  const [mapError, setMapError] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function initMap() {
      try {
        const maplibregl = await import('maplibre-gl');
        const customStyle = await buildWatercolorMapStyle();
        if (!active || !containerRef.current || mapRef.current) return;

        mlRef.current = maplibregl;
        const map = new maplibregl.Map({
          container: containerRef.current,
          style: customStyle,
          center: [106.6995, 10.7815],
          zoom: 14.2,
          antialias: false,
          maxTileCacheSize: 20,
          attributionControl: { compact: true },
        });

        map.on('error', (e) => {
          if (e.error && !mapReady) setMapError(true);
        });

        map.on('load', () => {
          if (!active) return;
          setMapReady(true);

          for (const lm of LANDMARKS) {
            const el = document.createElement('div');
            el.style.cssText =
              'padding:4px 10px;border-radius:999px;background:rgba(255,249,241,0.92);border:1px solid #EDDFD2;color:#472313;font:600 11px/1.2 "Be Vietnam Pro",sans-serif;pointer-events:none;white-space:nowrap;';
            el.textContent = lm.name;
            const m = new maplibregl.Marker({ element: el, anchor: 'center' })
              .setLngLat([lm.lng, lm.lat])
              .addTo(map);
            landmarkMarkersRef.current.push(m);
          }
        });

        mapRef.current = map;
      } catch {
        if (active) setMapError(true);
      }
    }

    void initMap();
    return () => {
      active = false;
      popupRef.current?.remove();
      markersMapRef.current.forEach((m) => m.remove());
      markersMapRef.current.clear();
      landmarkMarkersRef.current.forEach((m) => m.remove());
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl || !mapReady) return;

    const currentIds = new Set(places.map((p) => p.id));
    for (const [id, marker] of markersMapRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        markersMapRef.current.delete(id);
      }
    }

    const catJumpUri = resolveAssetUri(catJumpAsset);
    const catPawsUri = resolveAssetUri(catPawsAsset);

    for (const place of places) {
      const isSelected = place.id === selectedId;
      let marker = markersMapRef.current.get(place.id);
      if (!marker) {
        const el = document.createElement('div');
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
        el.style.zIndex = isSelected ? '30' : '10';
        el.innerHTML = `
          <div class="rmap-pin-container ${isSelected ? 'is-selected' : ''}">
            ${
              isSelected
                ? `<svg class="rmap-pin-sparks" width="32" height="24" viewBox="0 0 32 24" fill="none">
                    <path d="M5 18L10 6" stroke="#FF6545" stroke-width="3" stroke-linecap="round"/>
                    <path d="M15 16L22 9" stroke="#FF6545" stroke-width="3" stroke-linecap="round"/>
                    <path d="M21 21L29 18" stroke="#FF6545" stroke-width="3" stroke-linecap="round"/>
                  </svg>`
                : ''
            }
            <div class="rmap-pin-tooltip">${place.name}</div>
            <div class="rmap-pin-body">
              <img src="${place.coverImageUrl}" alt="${place.name}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;" />
            </div>
            <div class="rmap-pin-tail"></div>
            ${isSelected ? `<div class="rmap-pin-selected-name">${place.name}</div>` : ''}
            ${isSelected && catJumpUri ? `<img class="rmap-pin-cat" src="${catJumpUri}" alt="" />` : ''}
            ${isSelected && catPawsUri ? `<img class="rmap-pin-paws" src="${catPawsUri}" alt="" />` : ''}
          </div>
        `;
      }
    }
  }, [places, selectedId, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl || !mapReady) return;

    popupRef.current?.remove();
    popupRef.current = null;

    const activePlace = places.find((p) => p.id === selectedId);
    if (!activePlace) return;

    if (lastCenteredIdRef.current !== activePlace.id) {
      lastCenteredIdRef.current = activePlace.id;
      const bounds = map.getBounds();
      if (!bounds.contains([activePlace.lng, activePlace.lat])) {
        map.easeTo({ center: [activePlace.lng, activePlace.lat], duration: 300 });
      }
    }

    if (isMobile) return;

    const isSaved = Boolean(saved[activePlace.id]);
    const popupEl = document.createElement('div');
    popupEl.className = 'rmap-popup-card';
    popupEl.innerHTML = `
      <img src="${activePlace.coverImageUrl}" alt="${activePlace.name}" style="width:124px;height:96px;border-radius:14px;object-fit:cover;flex-shrink:0;" />
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;">
          <div style="font-size:16px;font-weight:700;color:#472313;line-height:1.25;">${activePlace.name}</div>
          <button data-action="save" aria-label="Lưu quán" style="border:none;background:transparent;cursor:pointer;padding:2px;color:${isSaved ? '#FF6545' : '#846858'};">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="${isSaved ? '#FF6545' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
          </button>
        </div>
        <div style="font-size:13px;color:#846858;font-weight:500;">${getReviewerCount(activePlace)} người review · ${activePlace.videoCards.length} video</div>
        <div style="margin-top:2px;">
          <button data-action="detail" style="border:none;background:#FF6545;color:#FFFFFF;font:600 13px/1 'Be Vietnam Pro',sans-serif;padding:9px 15px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">Xem chi tiết ›</button>
        </div>
      </div>
    `;

    popupEl.querySelector('[data-action="save"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacksRef.current.onToggleSave(activePlace.id);
    });
    popupEl.querySelector('[data-action="detail"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacksRef.current.onOpenDetail(activePlace);
    });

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
  }, [places, selectedId, saved, isMobile, mapReady]);

  function handleZoom(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  }

  function handleRecenter() {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center: [106.6995, 10.7815], zoom: 14.2, duration: 350 });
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
      <div className="rmap-paper-grain" />
      <View style={styles.controlsCol}>
        <Pressable style={styles.ctrlBtn} onPress={handleRecenter}>
          <Crosshair size={18} color={theme.textPrimary} strokeWidth={2} />
        </Pressable>
        <View style={styles.zoomGroup}>
          <Pressable style={styles.zoomBtn} onPress={() => handleZoom(1)}>
            <Plus size={18} color={theme.textPrimary} strokeWidth={2} />
          </Pressable>
          <View style={styles.zoomDivider} />
          <Pressable style={styles.zoomBtn} onPress={() => handleZoom(-1)}>
            <Minus size={18} color={theme.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, position: 'relative', overflow: 'hidden', backgroundColor: theme.mapLand },
  controlsCol: { position: 'absolute', right: 20, bottom: 38, gap: 10, zIndex: 20 },
  ctrlBtn: { width: 42, height: 42, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', shadowColor: '#5B3014', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  zoomGroup: { backgroundColor: theme.surface, borderRadius: 22, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', shadowColor: '#5B3014', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  zoomBtn: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: 1, backgroundColor: theme.border, marginHorizontal: 8 },
  errorBox: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background, padding: 24 },
  errorTitle: { fontSize: 15, fontWeight: '600', color: theme.textPrimary, marginBottom: 12 },
  fallbackBtn: { backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  fallbackText: { color: '#FFFFFF', fontWeight: '600' },
});
