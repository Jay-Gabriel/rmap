import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { PlaceMap } from '../src/components/PlaceMap.web';
import { getReviewerCount, MOCK_PLACES, normalizeVietnamese, type Place, type SaveKind } from '../src/data/mockData';
import { loadSavedPlaces, persistSavedPlaces } from '../src/lib/savedPlaces';
import { theme } from '../src/theme';

type TabMode = 'list' | 'map' | 'saved';

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 820;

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

  const activePlace: Place | undefined = filteredPlaces.find((p) => p.id === selectedId) ?? filteredPlaces[0];
  const savedCount = Object.keys(saved).length;

  function resetFilters() {
    setQuery('');
    setArea('all');
    setCategory('all');
    setOnlyOpen(false);
    setOnlyAc(false);
    setMaxPrice80k(false);
  }

  function openMaps(place: Place) {
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.mapsQuery)}`;
    void Linking.openURL(url);
  }

  const listPanel = (
    <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
      {tab === 'saved' && (
        <View style={styles.bannerBox}>
          <Text style={styles.bannerText}>
            {isPersistent ? 'Danh sách được lưu trên thiết bị này.' : 'Trình duyệt đang chặn lưu trữ, chỉ giữ tạm trong phiên này.'}
          </Text>
        </View>
      )}
      {filteredPlaces.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Chưa có quán phù hợp trong khu vực này</Text>
          <Text style={styles.emptySub}>Thử bỏ bớt điều kiện lọc hoặc đổi sang khu vực khác.</Text>
          <Pressable style={styles.resetBtn} onPress={resetFilters}>
            <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
          </Pressable>
        </View>
      ) : (
        filteredPlaces.map((place) => {
          const isSelected = place.id === activePlace?.id;
          const saveKind = saved[place.id];
          const priceLabel = place.priceMinVnd !== null
            ? `${Math.round(place.priceMinVnd / 1000)}k–${Math.round((place.priceMaxVnd ?? place.priceMinVnd) / 1000)}k`
            : 'Chưa rõ giá';
          const openColor = place.isOpenNow === true ? theme.success : place.isOpenNow === false ? theme.muted : theme.warn;
          const openLabel = place.isOpenNow === true ? 'Đang mở' : place.isOpenNow === false ? 'Đang đóng' : 'Chưa rõ giờ';

          return (
            <Pressable
              key={place.id}
              style={[styles.card, isSelected && styles.cardSelected]}
              onPress={() => setSelectedId(place.id)}
            >
              <Image source={{ uri: place.coverImageUrl }} style={styles.thumb} />
              <View style={styles.cardBody}>
                <View style={styles.cardTopRow}>
                  <View style={styles.titleBlock}>
                    <Text style={styles.cardBrand} numberOfLines={1}>{place.brandName}</Text>
                    <Text style={styles.cardBranch} numberOfLines={1}>{place.branchLabel} · {place.area}</Text>
                  </View>
                  <View style={styles.iconActions}>
                    <Pressable
                      style={[styles.iconBtn, saveKind === 'liked' && styles.iconBtnLiked]}
                      onPress={() => toggleSave(place.id, 'liked')}
                    >
                      <Text style={[styles.iconBtnText, saveKind === 'liked' && styles.iconBtnTextActive]}>♥</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.iconBtn, saveKind === 'interested' && styles.iconBtnSaved]}
                      onPress={() => toggleSave(place.id, 'interested')}
                    >
                      <Text style={[styles.iconBtnText, saveKind === 'interested' && styles.iconBtnTextActive]}>★</Text>
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.cardAddress} numberOfLines={1}>{place.address}</Text>

                <View style={styles.metaRow}>
                  <View style={[styles.statusBadge, { backgroundColor: place.isOpenNow === true ? '#E8F6EE' : '#F4EFE9' }]}>
                    <Text style={[styles.statusText, { color: openColor }]}>{openLabel}</Text>
                  </View>
                  <Text style={styles.priceText}>{priceLabel}</Text>
                  <Text style={styles.dot}>·</Text>
                  <Text style={styles.videoMeta}>{place.videoCards.length} video · {getReviewerCount(place)} reviewer</Text>
                </View>

                <Text style={styles.cardHint} numberOfLines={1}>{place.reasonHint}</Text>
              </View>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );

  const mapWithOverlay = (
    <View style={styles.mapContainer}>
      <PlaceMap
        places={filteredPlaces}
        selectedId={activePlace?.id ?? null}
        onSelectPlace={setSelectedId}
        onFallbackList={() => setTab('list')}
      />
      {activePlace && (
        <View style={styles.floatingCard}>
          <Image source={{ uri: activePlace.coverImageUrl }} style={styles.floatingThumb} />
          <View style={styles.floatingInfo}>
            <Text style={styles.floatingTitle} numberOfLines={1}>{activePlace.name}</Text>
            <Text style={styles.floatingSub} numberOfLines={1}>{activePlace.summaryText}</Text>
            <Text style={styles.floatingMeta}>
              {activePlace.videoCards.length} video · {getReviewerCount(activePlace)} reviewer · Kiểm tra {activePlace.verifiedAt}
            </Text>
          </View>
          {activePlace.directionsEnabled ? (
            <Pressable style={styles.mapsBtn} onPress={() => openMaps(activePlace)}>
              <Text style={styles.mapsBtnText}>Chỉ đường</Text>
            </Pressable>
          ) : (
            <View style={styles.lockedBadge}>
              <Text style={styles.lockedText}>Đang xác minh</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.page}>
      <View style={styles.headerWrap}>
        <View style={[styles.topBar, isDesktop && styles.topBarDesktop]}>
          <View style={styles.brandWrap}>
            <View style={styles.brandDot} />
            <Text style={styles.brand}>RMap</Text>
          </View>

          <View style={[styles.searchBox, isDesktop && styles.searchBoxDesktop]}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Tìm món, tên quán, đường (VD: ca phe, Hien Nang)..."
              placeholderTextColor={theme.muted}
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} style={styles.clearBtn}>
                <Text style={styles.clearText}>✕</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.tabGroup}>
            {(!isDesktop ? (['list', 'map', 'saved'] as const) : (['list', 'saved'] as const)).map((m) => (
              <Pressable key={m} style={[styles.tabBtn, tab === m && styles.tabBtnActive]} onPress={() => setTab(m)}>
                <Text style={[styles.tabText, tab === m && styles.tabTextActive]}>
                  {m === 'list' ? 'Khám phá' : m === 'map' ? 'Bản đồ' : `Đã lưu (${savedCount})`}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.filterBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(['all', 'Quận 1', 'Bình Thạnh'] as const).map((a) => (
              <Pressable key={a} style={[styles.chip, area === a && styles.chipDark]} onPress={() => setArea(a)}>
                <Text style={[styles.chipText, area === a && styles.chipTextDark]}>{a === 'all' ? 'TP.HCM' : a}</Text>
              </Pressable>
            ))}
            <View style={styles.divider} />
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
          <Text style={styles.countText}>{filteredPlaces.length} chi nhánh</Text>
        </View>
      </View>

      <View style={[styles.body, isDesktop && styles.bodyDesktop]}>
        {isDesktop ? (
          <>
            <View style={styles.leftCol}>{listPanel}</View>
            <View style={styles.rightCol}>{mapWithOverlay}</View>
          </>
        ) : tab === 'map' ? (
          mapWithOverlay
        ) : (
          listPanel
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FAF7F2' },
  headerWrap: { backgroundColor: theme.bg, borderBottomWidth: 1, borderBottomColor: theme.border, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 10, gap: 10 },
  topBar: { gap: 10 },
  topBarDesktop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  brandWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandDot: { width: 12, height: 12, borderRadius: 99, backgroundColor: theme.accent },
  brand: { fontSize: 21, fontWeight: '800', color: theme.ink, letterSpacing: -0.5 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 14, height: 42 },
  searchBoxDesktop: { flex: 1, maxWidth: 520 },
  searchIcon: { fontSize: 18, color: theme.muted, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: theme.ink },
  clearBtn: { paddingHorizontal: 6 },
  clearText: { fontSize: 13, color: theme.muted },
  filterBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  filterRow: { alignItems: 'center', gap: 8, paddingVertical: 2 },
  divider: { width: 1, height: 18, backgroundColor: theme.border, marginHorizontal: 2 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border },
  chipDark: { backgroundColor: theme.ink, borderColor: theme.ink },
  chipActive: { backgroundColor: theme.accentSoft, borderColor: theme.accent },
  chipText: { fontSize: 13, color: theme.ink, fontWeight: '600' },
  chipTextDark: { color: '#FFFFFF' },
  chipTextActive: { color: theme.accent },
  countText: { fontSize: 13, color: theme.muted, fontWeight: '600' },
  tabGroup: { flexDirection: 'row', gap: 6 },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: theme.surface },
  tabBtnActive: { backgroundColor: theme.ink },
  tabText: { fontSize: 13, color: theme.ink, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF' },
  body: { flex: 1, padding: 16 },
  bodyDesktop: { flexDirection: 'row', gap: 16 },
  leftCol: { width: 430 },
  rightCol: { flex: 1 },
  listScroll: { flex: 1 },
  listContent: { gap: 12, paddingBottom: 28 },
  bannerBox: { backgroundColor: theme.cream, borderWidth: 1, borderColor: theme.border, padding: 12, borderRadius: 12 },
  bannerText: { fontSize: 12, color: theme.muted },
  card: { flexDirection: 'row', backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border, borderRadius: 18, padding: 12, gap: 12, shadowColor: '#1F1A17', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  cardSelected: { borderColor: theme.accent, borderWidth: 1.5, backgroundColor: theme.cream },
  thumb: { width: 96, height: 96, borderRadius: 14, backgroundColor: theme.surface },
  cardBody: { flex: 1, justifyContent: 'space-between', gap: 4 },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  titleBlock: { flex: 1 },
  cardBrand: { fontSize: 15, fontWeight: '800', color: theme.ink },
  cardBranch: { fontSize: 12, fontWeight: '600', color: theme.accent, marginTop: 1 },
  iconActions: { flexDirection: 'row', gap: 5 },
  iconBtn: { width: 28, height: 28, borderRadius: 99, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg },
  iconBtnLiked: { backgroundColor: theme.accent, borderColor: theme.accent },
  iconBtnSaved: { backgroundColor: theme.ink, borderColor: theme.ink },
  iconBtnText: { fontSize: 13, color: theme.muted },
  iconBtnTextActive: { color: '#FFFFFF' },
  cardAddress: { fontSize: 12, color: theme.muted },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  statusText: { fontSize: 11, fontWeight: '700' },
  priceText: { fontSize: 12, fontWeight: '700', color: theme.ink },
  dot: { fontSize: 12, color: theme.muted },
  videoMeta: { fontSize: 12, color: theme.muted, fontWeight: '500' },
  cardHint: { fontSize: 11, color: theme.muted },
  mapContainer: { flex: 1, position: 'relative' },
  floatingCard: { position: 'absolute', left: 16, right: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 18, padding: 12, borderWidth: 1, borderColor: theme.border, shadowColor: '#1F1A17', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  floatingThumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: theme.surface },
  floatingInfo: { flex: 1, gap: 2 },
  floatingTitle: { fontSize: 15, fontWeight: '800', color: theme.ink },
  floatingSub: { fontSize: 12, color: theme.muted },
  floatingMeta: { fontSize: 11, fontWeight: '600', color: theme.accent, marginTop: 2 },
  mapsBtn: { backgroundColor: theme.accent, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  mapsBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  lockedBadge: { backgroundColor: '#F4EFE9', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  lockedText: { color: theme.warn, fontWeight: '700', fontSize: 11 },
  emptyBox: { backgroundColor: theme.bg, borderRadius: 18, padding: 28, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: theme.border },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: theme.ink },
  emptySub: { fontSize: 13, color: theme.muted },
  resetBtn: { backgroundColor: theme.accent, paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999, marginTop: 6 },
  resetBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
