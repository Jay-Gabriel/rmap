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
        const L = await import('leaflet');
        if (!active || !containerRef.current || mapRef.current) return;

        const map = L.map(containerRef.current, { zoomControl: false }).setView([10.781, 106.7], 14);
        L.control.zoom({ position: 'topright' }).addTo(map);
        const tiles = L.tileLayer(
          'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
          {
            maxZoom: 19,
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
        const label = place.priceMinVnd ? `${Math.round(place.priceMinVnd / 1000)}k` : 'Xem';
        const bg = isSelected ? theme.ink : '#FFFFFF';
        const color = isSelected ? '#FFFFFF' : theme.ink;
        const border = isSelected ? theme.ink : theme.accent;
        const scale = isSelected ? 'scale(1.12)' : 'scale(1)';

        const icon = L.divIcon({
          className: '',
          html: `<div style="display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border-radius:999px;background:${bg};color:${color};border:2px solid ${border};font:700 12px/1 system-ui,sans-serif;box-shadow:0 4px 12px rgba(31,26,23,0.18);white-space:nowrap;transform:${scale};transition:transform .15s ease;cursor:pointer;"><span style="width:6px;height:6px;border-radius:99px;background:${isSelected ? '#FF9F6E' : theme.accent};"></span>${place.brandName} · ${label}</div>`,
          iconSize: [0, 0],
          iconAnchor: [52, 16],
        });

        const marker = L.marker([place.lat, place.lng], { icon, zIndexOffset: isSelected ? 500 : 0 });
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
  wrapper: { flex: 1, minHeight: 380, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: theme.border },
  errorBox: { flex: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.cream, borderRadius: 20, padding: 20 },
  errorTitle: { fontSize: 15, fontWeight: '600', color: theme.ink, marginBottom: 12 },
  fallbackBtn: { backgroundColor: theme.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  fallbackText: { color: '#FFFFFF', fontWeight: '600' },
});
