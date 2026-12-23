import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { PlaceMap } from '../src/components/PlaceMap.web';
import { getReviewerCount, MOCK_PLACES, normalizeVietnamese, type SaveKind } from '../src/data/mockData';
import { loadSavedPlaces, persistSavedPlaces } from '../src/lib/savedPlaces';
import { theme } from '../src/theme';

type TabMode = 'list' | 'map' | 'saved';

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [query, setQuery] = useState('');
  const [area, setArea] = useState<'all' | 'Quận 1' | 'Bình Thạnh'>('all');
  const [category, setCategory] = useState<'all' | 'cafe' | 'restaurant'>('all');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyAc, setOnlyAc] = useState(false);
  const [maxPrice80k, setMaxPrice80k] = useState(false);
  const [tab, setTab] = useState<TabMode>('list');
  const [selectedId, setSelectedId] = useState<string | null>(MOCK_PLACES[0].id);
  const [saved, setSaved] = useState<Record<string, SaveKind>>({});
  const [isPersistent, setIsPersistent] = useState(true);

  useEffect(() => {
    const loaded = loadSavedPlaces();
    setSaved(loaded.data);
    setIsPersistent(loaded.persistent);
  }, []);

  function toggleSave(placeId: string, kind: SaveKind) {
    setSaved((prev) => {
      const next = { ...prev };
      if (next[placeId] === kind) delete next[placeId];
      else next[placeId] = kind;
      setIsPersistent(persistSavedPlaces(next));
      return next;
    });
  }

  const filteredPlaces = useMemo(() => {
    const normQ = normalizeVietnamese(query);
    return MOCK_PLACES.filter((p) => {
      if (tab === 'saved' && !saved[p.id]) return false;
      if (area !== 'all' && p.area !== area) return false;
      if (category !== 'all' && p.category !== category) return false;
      if (onlyOpen && p.isOpenNow !== true) return false;
      if (onlyAc && p.amenities.airConditioning !== 'yes') return false;
      if (maxPrice80k && (p.priceMinVnd === null || p.priceMinVnd > 80000)) return false;
      if (!normQ) return true;
      const hay = normalizeVietnamese(`${p.name} ${p.address} ${p.summaryText} ${p.purposeTags.join(' ')}`);
      return hay.includes(normQ);
    });
  }, [query, area, category, onlyOpen, onlyAc, maxPrice80k, tab, saved]);

  function resetFilters() {
    setQuery('');
    setArea('all');
    setCategory('all');
    setOnlyOpen(false);
    setOnlyAc(false);
    setMaxPrice80k(false);
  }

  const savedCount = Object.keys(saved).length;

  const listPanel = (
    <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent}>
      {tab === 'saved' && (
        <Text style={styles.savedHint}>
          {isPersistent ? 'Danh sách được lưu trên thiết bị này.' : 'Trình duyệt đang chặn lưu trữ, chỉ giữ tạm trong phiên này.'}
        </Text>
      )}
      {filteredPlaces.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Chưa có quán phù hợp trong khu vực này</Text>
          <Pressable style={styles.resetBtn} onPress={resetFilters}>
            <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
          </Pressable>
        </View>
      ) : (
        filteredPlaces.map((place) => {
          const isSelected = place.id === selectedId;
          const saveKind = saved[place.id];
          const priceLabel = place.priceMinVnd !== null
            ? `${Math.round(place.priceMinVnd / 1000)}k–${Math.round((place.priceMaxVnd ?? place.priceMinVnd) / 1000)}k`
            : 'Chưa rõ giá';
          const openLabel = place.isOpenNow === true ? 'Đang mở' : place.isOpenNow === false ? 'Đang đóng' : 'Chưa rõ giờ';

          return (
            <Pressable key={place.id} style={[styles.card, isSelected && styles.cardSelected]} onPress={() => setSelectedId(place.id)}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleWrap}>
                  <Text style={styles.cardTitle}>{place.name}</Text>
                  <Text style={styles.cardAddress}>{place.address}</Text>
                </View>
                <View style={styles.saveRow}>
                  <Pressable style={[styles.saveBtn, saveKind === 'liked' && styles.saveBtnActive]} onPress={() => toggleSave(place.id, 'liked')}>
                    <Text style={[styles.saveBtnText, saveKind === 'liked' && styles.saveBtnTextActive]}>Thích</Text>
                  </Pressable>
                  <Pressable style={[styles.saveBtn, saveKind === 'interested' && styles.saveBtnActive]} onPress={() => toggleSave(place.id, 'interested')}>
                    <Text style={[styles.saveBtnText, saveKind === 'interested' && styles.saveBtnTextActive]}>Quan tâm</Text>
                  </Pressable>
                </View>
              </View>
              <Text style={styles.cardMeta}>
                {priceLabel} · {openLabel} · {place.videoCards.length} video · {getReviewerCount(place)} reviewer
              </Text>
              <Text style={styles.cardHint}>{place.reasonHint}</Text>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );

  return (
    <View style={styles.page}>
      <View style={styles.topBar}>
        <Text style={styles.brand}>RMap</Text>
        <View style={styles.areaRow}>
          {(['all', 'Quận 1', 'Bình Thạnh'] as const).map((a) => (
            <Pressable key={a} style={[styles.chip, area === a && styles.chipActive]} onPress={() => setArea(a)}>
              <Text style={[styles.chipText, area === a && styles.chipTextActive]}>{a === 'all' ? 'Tất cả khu' : a}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.filterSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm món, tên quán, đường (VD: ca phe, Hien Nang)..."
          placeholderTextColor={theme.muted}
          value={query}
          onChangeText={setQuery}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <Pressable style={[styles.chip, category === 'cafe' && styles.chipActive]} onPress={() => setCategory(category === 'cafe' ? 'all' : 'cafe')}>
            <Text style={[styles.chipText, category === 'cafe' && styles.chipTextActive]}>Cà phê</Text>
          </Pressable>
          <Pressable style={[styles.chip, category === 'restaurant' && styles.chipActive]} onPress={() => setCategory(category === 'restaurant' ? 'all' : 'restaurant')}>
            <Text style={[styles.chipText, category === 'restaurant' && styles.chipTextActive]}>Quán ăn</Text>
          </Pressable>
          <Pressable style={[styles.chip, onlyOpen && styles.chipActive]} onPress={() => setOnlyOpen(!onlyOpen)}>
            <Text style={[styles.chipText, onlyOpen && styles.chipTextActive]}>Đang mở</Text>
          </Pressable>
          <Pressable style={[styles.chip, maxPrice80k && styles.chipActive]} onPress={() => setMaxPrice80k(!maxPrice80k)}>
            <Text style={[styles.chipText, maxPrice80k && styles.chipTextActive]}>≤ 80k</Text>
          </Pressable>
          <Pressable style={[styles.chip, onlyAc && styles.chipActive]} onPress={() => setOnlyAc(!onlyAc)}>
            <Text style={[styles.chipText, onlyAc && styles.chipTextActive]}>Điều hòa</Text>
          </Pressable>
        </ScrollView>

        <View style={styles.modeRow}>
          <Text style={styles.countText}>{filteredPlaces.length} chi nhánh</Text>
          <View style={styles.tabGroup}>
            {(!isDesktop ? (['list', 'map', 'saved'] as const) : (['list', 'saved'] as const)).map((m) => (
              <Pressable key={m} style={[styles.tabBtn, tab === m && styles.tabBtnActive]} onPress={() => setTab(m)}>
                <Text style={[styles.tabText, tab === m && styles.tabTextActive]}>
                  {m === 'list' ? 'Danh sách' : m === 'map' ? 'Bản đồ' : `Đã lưu (${savedCount})`}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <View style={[styles.body, isDesktop && styles.bodyDesktop]}>
        {isDesktop ? (
          <>
            <View style={styles.leftCol}>{listPanel}</View>
            <View style={styles.rightCol}>
              <PlaceMap places={filteredPlaces} selectedId={selectedId} onSelectPlace={setSelectedId} onFallbackList={() => setTab('list')} />
            </View>
          </>
        ) : tab === 'map' ? (
          <PlaceMap places={filteredPlaces} selectedId={selectedId} onSelectPlace={setSelectedId} onFallbackList={() => setTab('list')} />
        ) : (
          listPanel
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.bg, paddingHorizontal: 16, paddingTop: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  brand: { fontSize: 22, fontWeight: '800', color: theme.accent },
  areaRow: { flexDirection: 'row', gap: 6 },
  filterSection: { gap: 8, marginBottom: 10 },
  searchInput: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: theme.ink },
  filterRow: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
  chipActive: { backgroundColor: theme.accentSoft, borderColor: theme.accent },
  chipText: { fontSize: 13, color: theme.ink, fontWeight: '500' },
  chipTextActive: { color: theme.accent, fontWeight: '700' },
  modeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  countText: { fontSize: 13, color: theme.muted, fontWeight: '600' },
  tabGroup: { flexDirection: 'row', gap: 6 },
  tabBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.surface },
  tabBtnActive: { backgroundColor: theme.ink },
  tabText: { fontSize: 13, color: theme.ink, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF' },
  body: { flex: 1, paddingBottom: 12 },
  bodyDesktop: { flexDirection: 'row', gap: 14 },
  leftCol: { flex: 1, maxWidth: 460 },
  rightCol: { flex: 1.3 },
  listScroll: { flex: 1 },
  listContent: { gap: 10, paddingBottom: 24 },
  savedHint: { fontSize: 12, color: theme.muted, backgroundColor: theme.cream, padding: 10, borderRadius: 10 },
  card: { backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 14, gap: 6 },
  cardSelected: { borderColor: theme.accent, backgroundColor: theme.cream },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardTitleWrap: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: theme.ink },
  cardAddress: { fontSize: 12, color: theme.muted },
  saveRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  saveBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg },
  saveBtnActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  saveBtnText: { fontSize: 12, color: theme.ink, fontWeight: '600' },
  saveBtnTextActive: { color: '#FFFFFF' },
  cardMeta: { fontSize: 13, color: theme.ink, fontWeight: '500' },
  cardHint: { fontSize: 12, color: theme.accent },
  emptyBox: { backgroundColor: theme.cream, borderRadius: 16, padding: 24, alignItems: 'center', gap: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: theme.ink },
  resetBtn: { backgroundColor: theme.accent, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  resetBtnText: { color: '#FFFFFF', fontWeight: '600' },
});
