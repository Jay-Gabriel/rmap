import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Place } from '../data/mockData';
import { getReviewerCount } from '../data/mockData';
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

        const map = L.map(containerRef.current).setView([10.78, 106.7], 14);
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors',
        });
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
        const marker = L.circleMarker([place.lat, place.lng], {
          radius: isSelected ? 10 : 8,
          color: '#FFFFFF',
          weight: 2,
          fillColor: isSelected ? theme.ink : theme.accent,
          fillOpacity: 0.95,
        });
        marker.bindTooltip(
          `${place.name} · ${place.videoCards.length} video · ${getReviewerCount(place)} reviewer`,
        );
        marker.on('click', () => onSelectPlace(place.id));
        marker.addTo(markersRef.current);
      }
    }
    void renderMarkers();
  }, [places, selectedId, onSelectPlace]);

  if (mapError) {
    return (
      <View style={styles.errorBox}>
        <Text style={styles.errorTitle}>Không tải được nền bản đồ OpenStreetMap</Text>
        <Pressable style={styles.fallbackBtn} onPress={onFallbackList}>
          <Text style={styles.fallbackText}>Chuyển sang chế độ Danh sách</Text>
        </Pressable>
      </View>
    );
  }

  return <View style={styles.wrapper}><div ref={containerRef} style={{ width: '100%', height: '100%' }} /></View>;
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, minHeight: 360, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: theme.border },
  errorBox: { flex: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.cream, borderRadius: 16, padding: 20 },
  errorTitle: { fontSize: 15, fontWeight: '600', color: theme.ink, marginBottom: 12 },
  fallbackBtn: { backgroundColor: theme.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  fallbackText: { color: '#FFFFFF', fontWeight: '600' },
});
