import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Place } from '../data/mockData';
import { theme } from '../theme';

interface PlaceMapProps {
  places: Place[];
  selectedId: string | null;
  onSelectPlace: (id: string) => void;
  onFallbackList: () => void;
}

export function PlaceMap({ places, selectedId, onSelectPlace, onFallbackList }: PlaceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const markersRef = useRef<import('leaflet').LayerGroup | null>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    let active = true;

    async function initMap() {
      try {
        if (!document.getElementById('leaflet-css')) {
          const link = document.createElement('link');
          link.id = 'leaflet-css';
          link.rel = 'stylesheet';
          link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
          document.head.appendChild(link);
        }
        if (!document.getElementById('rmap-map-theme')) {
          const style = document.createElement('style');
          style.id = 'rmap-map-theme';
          style.textContent = `
            .rmap-watercolor-tiles { filter: sepia(28%) saturate(138%) hue-rotate(-10deg) brightness(102%) contrast(95%); }
            .rmap-pin-wrap { position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: transform .18s ease; }
            .rmap-pin-wrap:hover { transform: scale(1.1); }
            .rmap-pin-circle { width: 48px; height: 48px; border-radius: 999px; border: 3px solid #FFFFFF; background: #FFF8EE; overflow: hidden; box-shadow: 0 6px 14px rgba(31,26,23,0.22); }
            .rmap-pin-selected .rmap-pin-circle { width: 58px; height: 58px; border: 3.5px solid #E05A2B; box-shadow: 0 8px 20px rgba(224,90,43,0.38); }
            .rmap-pin-tail { width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-top: 9px solid #FFFFFF; margin-top: -2px; }
            .rmap-pin-selected .rmap-pin-tail { border-top-color: #E05A2B; }
            .rmap-pin-label { margin-top: 3px; padding: 3px 8px; border-radius: 999px; background: rgba(255,255,255,0.95); color: #1F1A17; font: 700 11px/1.1 system-ui,sans-serif; white-space: nowrap; box-shadow: 0 2px 8px rgba(31,26,23,0.14); border: 1px solid #ECE3D8; }
            .rmap-pin-selected .rmap-pin-label { background: #1F1A17; color: #FFFFFF; border-color: #1F1A17; }
          `;
          document.head.appendChild(style);
        }

        const L = await import('leaflet');
        if (!active || !containerRef.current || mapRef.current) return;

        const map = L.map(containerRef.current, { zoomControl: false }).setView([10.781, 106.7], 14);
        L.control.zoom({ position: 'bottomright' }).addTo(map);
        const tiles = L.tileLayer(
          'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
          {
            maxZoom: 19,
            className: 'rmap-watercolor-tiles',
            attribution: '&copy; OpenStreetMap &copy; CARTO',
          },
        );
        tiles.on('tileerror', () => setMapError(true));
        tiles.addTo(map);
        mapRef.current = map;
        markersRef.current = L.layerGroup().addTo(map);
      } catch {
        if (active) setMapError(true);
      }
    }

    void initMap();
    return () => {
      active = false;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    async function renderMarkers() {
      if (!mapRef.current || !markersRef.current) return;
      const L = await import('leaflet');
      markersRef.current.clearLayers();

      for (const place of places) {
        const isSelected = place.id === selectedId;
        const icon = L.divIcon({
          className: '',
          html: `
            <div class="rmap-pin-wrap ${isSelected ? 'rmap-pin-selected' : ''}">
              <div class="rmap-pin-circle">
                <img src="${place.coverImageUrl}" alt="${place.brandName}" style="width:100%;height:100%;object-fit:cover;display:block;" />
              </div>
              <div class="rmap-pin-tail"></div>
              <div class="rmap-pin-label">${place.brandName}</div>
            </div>
          `,
          iconSize: [0, 0],
          iconAnchor: [0, isSelected ? 64 : 54],
        });

        const marker = L.marker([place.lat, place.lng], {
          icon,
          zIndexOffset: isSelected ? 600 : 100,
        });
        marker.on('click', () => onSelectPlace(place.id));
        marker.addTo(markersRef.current);
      }

      const activePlace = places.find((p) => p.id === selectedId);
      if (activePlace) {
        mapRef.current.flyTo([activePlace.lat, activePlace.lng], Math.max(mapRef.current.getZoom(), 14), {
          duration: 0.45,
        });
      }
    }
    void renderMarkers();
  }, [places, selectedId, onSelectPlace]);

  if (mapError) {
    return (
      <View style={styles.errorBox}>
        <Text style={styles.errorTitle}>Không tải được nền bản đồ</Text>
        <Pressable style={styles.fallbackBtn} onPress={onFallbackList}>
          <Text style={styles.fallbackText}>Chuyển sang chế độ Danh sách</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, minHeight: 420, overflow: 'hidden' },
  errorBox: { flex: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.cream, padding: 20 },
  errorTitle: { fontSize: 15, fontWeight: '600', color: theme.ink, marginBottom: 12 },
  fallbackBtn: { backgroundColor: theme.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  fallbackText: { color: '#FFFFFF', fontWeight: '600' },
});
