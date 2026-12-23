import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { PlaceMap } from '../src/components/PlaceMap.web';
import { getReviewerCount, MOCK_PLACES, normalizeVietnamese, type Place, type SaveKind } from '../src/data/mockData';
import { loadSavedPlaces, persistSavedPlaces } from '../src/lib/savedPlaces';
import { theme } from '../src/theme';

type TabMode = 'list' | 'map' | 'saved';

const catPeekImg = require('../assets/chibi/cat-peek.png');
const catJumpImg = require('../assets/chibi/cat-jump.png');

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

  function cycleArea() {
    setArea((prev) => (prev === 'all' ? 'Quận 1' : prev === 'Quận 1' ? 'Bình Thạnh' : 'all'));
  }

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

  const sidebarPanel = (
    <View style={styles.sidebar}>
      <View style={styles.heroTitleRow}>
        <View>
          <Text style={styles.heroScript}>Nay đi đâu?</Text>
          <View style={styles.heroUnderline} />
        </View>
        <Image source={catPeekImg} style={styles.catPeek} resizeMode="contain" />
      </View>

      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm quán, món hoặc đường..."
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

      <View style={styles.quickSelectRow}>
        <Pressable style={[styles.selectPill, area !== 'all' && styles.selectPillActive]} onPress={cycleArea}>
          <Text style={[styles.selectPillText, area !== 'all' && styles.selectPillTextActive]}>
            {area === 'all' ? 'Khu vực: Tất cả ▾' : `Khu vực: ${area} ▾`}
          </Text>
        </Pressable>
        <Pressable style={[styles.selectPill, maxPrice80k && styles.selectPillActive]} onPress={() => setMaxPrice80k(!maxPrice80k)}>
          <Text style={[styles.selectPillText, maxPrice80k && styles.selectPillTextActive]}>
            {maxPrice80k ? 'Giá: ≤ 80k ✓' : 'Mức giá ▾'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{tab === 'saved' ? 'Quán bạn đã lưu' : 'Gợi ý cho bạn'}</Text>
        <Text style={styles.sectionCount}>{filteredPlaces.length} chi nhánh</Text>
      </View>

      {tab === 'saved' && (
        <Text style={styles.savedHint}>
          {isPersistent ? 'Lưu trực tiếp trên thiết bị này.' : 'Trình duyệt chặn lưu trữ, chỉ giữ tạm trong phiên.'}
        </Text>
      )}

      <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {filteredPlaces.length === 0 ? (
          <View style={styles.emptyBox}>
            <Image source={catJumpImg} style={styles.emptyCat} resizeMode="contain" />
            <Text style={styles.emptyTitle}>Chưa có quán phù hợp</Text>
            <Pressable style={styles.resetBtn} onPress={resetFilters}>
              <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
            </Pressable>
          </View>
        ) : (
          filteredPlaces.map((place) => {
            const isSelected = place.id === activePlace?.id;
            const saveKind = saved[place.id];
            const priceLabel = place.priceMinVnd !== null
              ? `${Math.round(place.priceMinVnd / 1000)}–${Math.round((place.priceMaxVnd ?? place.priceMinVnd) / 1000)}k`
              : 'Chưa rõ giá';

            return (
              <Pressable
                key={place.id}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => setSelectedId(place.id)}
              >
                <Image source={{ uri: place.coverImageUrl }} style={styles.thumb} />
                <View style={styles.cardBody}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.cardTitle} numberOfLines={1}>{place.name}</Text>
                    <Pressable
                      style={[styles.bookmarkBtn, saveKind && styles.bookmarkBtnActive]}
                      onPress={() => toggleSave(place.id, saveKind === 'liked' ? 'interested' : 'liked')}
                    >
                      <Text style={[styles.bookmarkIcon, saveKind && styles.bookmarkIconActive]}>
                        {saveKind === 'interested' ? '★' : '♥'}
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={styles.cardBranch} numberOfLines={1}>{place.address}</Text>
                  <Text style={styles.cardMeta}>
                    {priceLabel} · {place.videoCards.length} video · {getReviewerCount(place)} reviewer
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );

  const mapPanel = (
    <View style={styles.mapContainer}>
      <PlaceMap
        places={filteredPlaces}
        selectedId={activePlace?.id ?? null}
        onSelectPlace={setSelectedId}
        onFallbackList={() => setTab('list')}
      />

      <View style={styles.floatingCategoriesWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.floatingCategories}>
          <Pressable
            style={[styles.catPill, category === 'all' && !onlyOpen && !onlyAc && styles.catPillActive]}
            onPress={() => { setCategory('all'); setOnlyOpen(false); setOnlyAc(false); }}
          >
            <Text style={[styles.catPillText, category === 'all' && !onlyOpen && !onlyAc && styles.catPillTextActive]}>Tất cả</Text>
          </Pressable>
          <Pressable style={[styles.catPill, category === 'cafe' && styles.catPillActive]} onPress={() => setCategory(category === 'cafe' ? 'all' : 'cafe')}>
            <Text style={[styles.catPillText, category === 'cafe' && styles.catPillTextActive]}>Cà phê</Text>
          </Pressable>
          <Pressable style={[styles.catPill, category === 'restaurant' && styles.catPillActive]} onPress={() => setCategory(category === 'restaurant' ? 'all' : 'restaurant')}>
            <Text style={[styles.catPillText, category === 'restaurant' && styles.catPillTextActive]}>Ăn ngon</Text>
          </Pressable>
          <Pressable style={[styles.catPill, onlyOpen && styles.catPillActive]} onPress={() => setOnlyOpen(!onlyOpen)}>
            <Text style={[styles.catPillText, onlyOpen && styles.catPillTextActive]}>Đang mở</Text>
          </Pressable>
          <Pressable style={[styles.catPill, onlyAc && styles.catPillActive]} onPress={() => setOnlyAc(!onlyAc)}>
            <Text style={[styles.catPillText, onlyAc && styles.catPillTextActive]}>Điều hòa</Text>
          </Pressable>
        </ScrollView>
      </View>

      {activePlace && (
        <View style={styles.floatingCard}>
          <Image source={{ uri: activePlace.coverImageUrl }} style={styles.floatingThumb} />
          <View style={styles.floatingInfo}>
            <Text style={styles.floatingTitle} numberOfLines={1}>{activePlace.name}</Text>
            <Text style={styles.floatingMeta}>
              {getReviewerCount(activePlace)} người review · {activePlace.videoCards.length} video
            </Text>
            <Text style={styles.floatingSub} numberOfLines={1}>{activePlace.reasonHint}</Text>
          </View>
          {activePlace.directionsEnabled ? (
            <Pressable style={styles.mapsBtn} onPress={() => openMaps(activePlace)}>
              <Text style={styles.mapsBtnText}>Chỉ đường ›</Text>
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
      <View style={styles.header}>
        <View style={styles.brandWrap}>
          <Text style={styles.brand}>RMap</Text>
          <View style={styles.pinBadge}>
            <View style={styles.pinDot} />
          </View>
        </View>

        <View style={styles.navTabs}>
          {(!isDesktop ? (['list', 'map', 'saved'] as const) : (['list', 'saved'] as const)).map((m) => (
            <Pressable key={m} style={[styles.navTab, tab === m && styles.navTabActive]} onPress={() => setTab(m)}>
              <Text style={[styles.navTabText, tab === m && styles.navTabTextActive]}>
                {m === 'list' ? 'Khám phá' : m === 'map' ? 'Bản đồ' : `Đã lưu (${savedCount})`}
              </Text>
            </Pressable>
          ))}
        </View>

        {isDesktop && (
          <View style={styles.cityTag}>
            <Text style={styles.cityTagText}>TP.HCM</Text>
          </View>
        )}
      </View>

      <View style={[styles.body, isDesktop && styles.bodyDesktop]}>
        {isDesktop ? (
          <>
            <View style={styles.leftCol}>{sidebarPanel}</View>
            <View style={styles.rightCol}>{mapPanel}</View>
          </>
        ) : tab === 'map' ? (
          mapPanel
        ) : (
          sidebarPanel
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF9F2' },
  header: { height: 58, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: theme.border, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brand: { fontSize: 22, fontWeight: '900', color: '#3E2723', letterSpacing: -0.6 },
  pinBadge: { width: 18, height: 18, borderRadius: 9, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  pinDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  navTabs: { flexDirection: 'row', gap: 18, alignItems: 'center' },
  navTab: { paddingVertical: 16, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  navTabActive: { borderBottomColor: theme.accent },
  navTabText: { fontSize: 14, fontWeight: '600', color: theme.muted },
  navTabTextActive: { color: theme.accent, fontWeight: '800' },
  cityTag: { backgroundColor: theme.cream, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  cityTagText: { fontSize: 13, fontWeight: '700', color: theme.ink },
  body: { flex: 1 },
  bodyDesktop: { flexDirection: 'row' },
  leftCol: { width: 370, borderRightWidth: 1, borderRightColor: theme.border, backgroundColor: '#FFF8EE' },
  rightCol: { flex: 1 },
  sidebar: { flex: 1, padding: 18, gap: 12, backgroundColor: '#FFF8EE' },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroScript: { fontSize: 28, fontWeight: '900', color: '#3E2723', fontStyle: 'italic', letterSpacing: -0.5 },
  heroUnderline: { height: 4, width: 118, backgroundColor: '#F5C451', borderRadius: 99, marginTop: 2 },
  catPeek: { width: 68, height: 52 },
  emptyCat: { width: 72, height: 72 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 14, height: 42, borderWidth: 1, borderColor: theme.border, shadowColor: '#3E2723', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  searchIcon: { fontSize: 18, color: theme.muted, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: theme.ink },
  clearBtn: { paddingHorizontal: 4 },
  clearText: { fontSize: 12, color: theme.muted },
  quickSelectRow: { flexDirection: 'row', gap: 10 },
  selectPill: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 10, alignItems: 'center' },
  selectPillActive: { backgroundColor: theme.accentSoft, borderColor: theme.accent },
  selectPillText: { fontSize: 12, fontWeight: '700', color: theme.ink },
  selectPillTextActive: { color: theme.accent },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#3E2723' },
  sectionCount: { fontSize: 12, fontWeight: '600', color: theme.muted },
  savedHint: { fontSize: 12, color: theme.muted, backgroundColor: '#FFFFFF', padding: 8, borderRadius: 10, borderWidth: 1, borderColor: theme.border },
  listScroll: { flex: 1 },
  listContent: { gap: 10, paddingBottom: 24 },
  card: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 10, gap: 10, borderWidth: 1, borderColor: theme.border, shadowColor: '#3E2723', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  cardSelected: { backgroundColor: '#FDECE4', borderColor: theme.accent, borderWidth: 1.5 },
  thumb: { width: 72, height: 72, borderRadius: 12, backgroundColor: theme.surface },
  cardBody: { flex: 1, justifyContent: 'center', gap: 3 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: '#3E2723' },
  bookmarkBtn: { width: 26, height: 26, borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface },
  bookmarkBtnActive: { backgroundColor: theme.accent },
  bookmarkIcon: { fontSize: 13, color: theme.muted },
  bookmarkIconActive: { color: '#FFFFFF' },
  cardBranch: { fontSize: 12, color: theme.muted },
  cardMeta: { fontSize: 12, fontWeight: '700', color: theme.ink },
  mapContainer: { flex: 1, position: 'relative' },
  floatingCategoriesWrap: { position: 'absolute', top: 14, left: 16, right: 16, alignItems: 'center', pointerEvents: 'box-none' },
  floatingCategories: { flexDirection: 'row', gap: 8, backgroundColor: 'rgba(255,255,255,0.96)', padding: 6, borderRadius: 999, borderWidth: 1, borderColor: theme.border, shadowColor: '#3E2723', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } },
  catPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  catPillActive: { backgroundColor: theme.accent },
  catPillText: { fontSize: 13, fontWeight: '700', color: '#3E2723' },
  catPillTextActive: { color: '#FFFFFF' },
  floatingCard: { position: 'absolute', left: 18, right: 72, bottom: 18, maxWidth: 440, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 12, borderWidth: 1.5, borderColor: theme.border, shadowColor: '#3E2723', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  floatingThumb: { width: 66, height: 66, borderRadius: 14, backgroundColor: theme.surface },
  floatingInfo: { flex: 1, gap: 2 },
  floatingTitle: { fontSize: 15, fontWeight: '800', color: '#3E2723' },
  floatingMeta: { fontSize: 12, fontWeight: '700', color: theme.accent },
  floatingSub: { fontSize: 12, color: theme.muted },
  mapsBtn: { backgroundColor: theme.accent, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999 },
  mapsBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  lockedBadge: { backgroundColor: '#F4EFE9', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  lockedText: { color: theme.warn, fontWeight: '700', fontSize: 11 },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: theme.border },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: theme.ink },
  resetBtn: { backgroundColor: theme.accent, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  resetBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
