import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  Coins,
  ExternalLink,
  List,
  Map,
  MapPin,
  Search,
  User,
  X,
} from 'lucide-react';
import { AccountSwitcher } from '../src/components/AccountSwitcher';
import { OnekoCat } from '../src/components/OnekoCat.web';
import { PlaceDetailModal } from '../src/components/PlaceDetailModal';
import { PlaceMap, type MapCameraTarget } from '../src/components/PlaceMap.web';
import {

  formatPriceRange,
  getReviewerCount,
  normalizeVietnamese,
  type CollectionIconKey,
  type Place,
  type SaveKind,
} from '../src/data/mockData';
import { VIETNAM_REGIONS } from '../src/data/vietnamProvinces';
import { api, useRMapStore } from '../src/lib/rmapStore';
import { loadSavedPlaces, persistSavedPlaces } from '../src/lib/savedPlaces';
import { injectRmapGlobalStyles } from '../src/styles/rmapWebCss';
import { theme } from '../src/theme';

type NavTab = 'explore' | 'collections' | 'saved';
type MobileTab = 'map' | 'list' | 'saved' | 'profile';
type PriceFilter = 'all' | 'under60' | 'under100';

const rmapLogoImg = require('../assets/chibi/rmap-logo.png');
const titleCatImg = require('../assets/chibi/title-cat.png');
const catJumpImg = require('../assets/chibi/cat-jump.png');

const COLLECTION_ICONS: Record<CollectionIconKey, number> = {
  coffee: require('../assets/food/coffee.png'),
  'iced-coffee': require('../assets/food/iced-coffee.png'),
  noodles: require('../assets/food/noodles.png'),
  cake: require('../assets/food/cake.png'),
  pho: require('../assets/food/pho.png'),
};

let previous: {url:string;query:string;area:string;priceFilter:PriceFilter;onlyAc:boolean;onlyOpen:boolean;
  selectedId:string|null;camera:MapCameraTarget|null;mobileTab:MobileTab;navTab:NavTab;reviewer:string|null;collection:string|null}|undefined;
export default function HomeScreen() {
  const params = useLocalSearchParams<{
    reviewer?: string | string[];
    collection?: string | string[];
    place?: string | string[];
    tab?: string | string[];
  }>();
  const reviewerParam = Array.isArray(params.reviewer) ? params.reviewer[0] : params.reviewer;
  const collectionParam = Array.isArray(params.collection) ? params.collection[0] : params.collection;
  const placeParam = Array.isArray(params.place) ? params.place[0] : params.place;
  const tabParam = Array.isArray(params.tab) ? params.tab[0] : params.tab;

  const { places, error, loading, reviewers, getPlaceById, getReviewerBySlug } = useRMapStore();
  const { width } = useWindowDimensions();
  const isMobile = width < 860;
  const isTablet = width >= 860 && width < 1180;

  const [restore]=useState(()=>previous?.url===location.href?previous:undefined);
  const camera=useRef<MapCameraTarget|null>(null);
  const [unavailable,setUnavailable]=useState(0);
  function visit(path:string){
    previous={url:location.href,query,area,priceFilter,onlyAc,onlyOpen,selectedId,camera:camera.current,mobileTab,navTab,reviewer:activeReviewerSlug,collection:activeCollectionId};
    router.push(path);
  }
  function visitPlace(place:Place){
    const params=new URLSearchParams();
    if(activeReviewerSlug)params.set('reviewer',activeReviewerSlug);
    if(activeCollectionId)params.set('collection',activeCollectionId);
    visit('/places/'+place.id+'?'+params);
  }
  const [navTab, setNavTab] = useState<NavTab>('explore');
  const [mobileTab, setMobileTab] = useState<MobileTab>('map');
  const [query, setQuery] = useState('');
  const [area, setArea] = useState<string>('all');
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyAc, setOnlyAc] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'area' | 'price' | 'city' | null>(null);
  const [activeRegion, setActiveRegion] = useState(VIETNAM_REGIONS[1]);
  const [cityQuery, setCityQuery] = useState('');
  const [cameraTarget, setCameraTarget] = useState<MapCameraTarget | null>(null);
  const [activeReviewerSlug, setActiveReviewerSlug] = useState<string | null>(null);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const cityInputRef = useRef<HTMLInputElement | null>(null);
  const searchComposingRef = useRef(false);
  const cityComposingRef = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(places[0]?.id ?? null);
  const [detailPlace, setDetailPlace] = useState<Place | null>(null);
  const [saved, setSaved] = useState<Record<string, SaveKind>>({});
  const [isPersistent, setIsPersistent] = useState(true);

  useEffect(() => {
    previous=undefined;
    injectRmapGlobalStyles();
    if(restore){
      setQuery(restore.query);setArea(restore.area);setPriceFilter(restore.priceFilter);
      setOnlyOpen(restore.onlyOpen);setOnlyAc(restore.onlyAc);setCameraTarget(restore.camera);
      setSelectedId(restore.selectedId);
    }
    const loaded = loadSavedPlaces();
    setSaved(loaded.data);
    setIsPersistent(loaded.persistent);
  }, []);

  useEffect(() => {
    if(restore && restore.url===location.href){
      setNavTab(restore.navTab);setMobileTab(restore.mobileTab);
      setActiveReviewerSlug(restore.reviewer);setActiveCollectionId(restore.collection);return;
    }
    if (tabParam === 'saved') {
      setNavTab('saved');
      setMobileTab('saved');
      return;
    }
    if (tabParam === 'collections') {
      setNavTab('collections');
      setMobileTab('list');
      return;
    }
    if (reviewerParam) {
      setActiveReviewerSlug(reviewerParam);
      setActiveCollectionId(collectionParam ?? null);
      setNavTab('explore');
    } else {
      setActiveReviewerSlug(null);
      setActiveCollectionId(null);
      setNavTab('explore');
    }
  }, [reviewerParam, collectionParam, tabParam]);

  useEffect(() => {
    if (!placeParam || restore) return;
    const target = getPlaceById(placeParam);
    if (!target) return;
    setSelectedId(target.id);
    setCameraTarget({ lat: target.lat, lng: target.lng, zoom: 16 });
    if (isMobile) setMobileTab('map');
  }, [placeParam, isMobile, getPlaceById]);

  const activeReviewer = useMemo(
    () => getReviewerBySlug(activeReviewerSlug),
    [activeReviewerSlug, getReviewerBySlug],
  );
  const activeCollection = useMemo(() => {
    if (!activeReviewer || !activeCollectionId) return undefined;
    return activeReviewer.collections.find((c) => c.id === activeCollectionId || c.slug === activeCollectionId)
      ?? activeReviewer.legacyLinks?.find(c=>c.slug===activeCollectionId);
  }, [activeReviewer, activeCollectionId]);

  const areaOptions = useMemo(() => {
    const unique = new Set<string>();
    places.forEach((p) => {
      if (p.area) unique.add(p.area);
    });
    return ['all', ...Array.from(unique)];
  }, [places]);

  function clearReviewerFilter() {
    setActiveReviewerSlug(null);
    setActiveCollectionId(null);
    if (reviewerParam || collectionParam) {
      router.replace('/');
    }
  }

  function handleSelectCollection(rSlug: string, colId: string) {
    setActiveReviewerSlug(rSlug);
    setActiveCollectionId(colId);
    setNavTab('explore');
    if (isMobile) setMobileTab('map');
  }

  function toggleSave(placeId: string) {
    setSaved((prev) => {
      const next = { ...prev };
      if (next[placeId]) delete next[placeId];
      else next[placeId] = 'liked';
      setIsPersistent(persistSavedPlaces(next));
      return next;
    });
  }

  function resetFilters() {
    setQuery('');
    if (searchInputRef.current) searchInputRef.current.value = '';
    setArea('all');
    setPriceFilter('all');
    setOnlyOpen(false);
    setOnlyAc(false);
    clearReviewerFilter();
  }

  const showingSaved = isMobile ? mobileTab === 'saved' : navTab === 'saved';
  const showingCollections = !isMobile && navTab === 'collections';

  useEffect(()=>{
    if(!showingSaved)return;
    const ids=Object.keys(saved);
    api('/places/resolve',{ids}).then(rows=>setUnavailable(rows.filter((r:{place:Place|null})=>!r.place).length)).catch(()=>setUnavailable(-1));
  },[showingSaved,saved]);
  const filteredPlaces = useMemo(() => {
    const normQ = normalizeVietnamese(query);
    return places.filter((p) => {
      if (showingSaved && !saved[p.id]) return false;
      if ((activeReviewerSlug && !activeReviewer) || (activeCollectionId && !activeCollection)) return false;
      if (activeCollection) {
        if (!activeCollection.placeIds.includes(p.id)) return false;
      } else if (
        activeReviewer &&
        !p.videoCards.some((v) => v.reviewerSlug === activeReviewer.slug)
      ) {
        return false;
      }
      if (area !== 'all' && p.area !== area) return false;
      if (onlyOpen && p.isOpenNow !== true) return false;
      if (onlyAc && p.amenities.airConditioning !== 'yes') return false;
      if (priceFilter === 'under60' && (p.priceMinVnd === null || p.priceMinVnd > 60000)) return false;
      if (priceFilter === 'under100' && (p.priceMinVnd === null || p.priceMinVnd > 100000)) return false;
      if (!normQ) return true;
      const hay = normalizeVietnamese(
        `${p.name} ${p.shortStreet} ${p.address} ${p.summaryText} ${p.videoCards.map((v) => v.reviewerName).join(' ')}`,
      );
      return hay.includes(normQ);
    });
  }, [places, query, area, onlyOpen, onlyAc, priceFilter, showingSaved, saved, activeReviewer, activeCollection,activeReviewerSlug,activeCollectionId]);

  const activePlace = filteredPlaces.find((p) => p.id === selectedId) ?? null;
  const savedCount = Object.keys(saved).length;

  const filteredRegions = useMemo(() => {
    const q = normalizeVietnamese(cityQuery);
    if (!q) return VIETNAM_REGIONS;
    return VIETNAM_REGIONS.filter((r) => normalizeVietnamese(r.label).includes(q));
  }, [cityQuery]);

  if(error || loading)return <div style={{margin:'auto'}}>{error||'Đang tải bản đồ…'}{error&&<button onClick={()=>location.reload()}>Thử lại</button>}</div>;
  const sidebarCollectionsView = (
    <div className="rmap-scroll" style={{ flex: 1, overflowY: 'auto', paddingBottom: 24 }}>
      <View style={styles.collectionsListWrap}>
        {reviewers.map((rev) => (
          <View key={rev.slug} style={styles.reviewerGroupCard}>
            <View style={styles.reviewerGroupHeader}>
              <View style={styles.reviewerGroupIdentity}>
                <Image source={{ uri: rev.avatarUrl || "./rmap/assets/building.png" }} style={styles.reviewerGroupAvatar} />
                <View style={styles.reviewerGroupMeta}>
                  <Text style={styles.reviewerGroupName} numberOfLines={1}>{rev.name}</Text>
                  <Text style={styles.reviewerGroupHandle} numberOfLines={1}>
                    {rev.handle} · {rev.collections.length} bộ sưu tập
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.openReviewerBtn}
                onPress={() => visit(`/reviewers/${rev.slug}`)}
              >
                <Text style={styles.openReviewerBtnText}>Xem trang</Text>
                <ExternalLink size={12} color={theme.primary} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View style={styles.reviewerColList}>
              {rev.collections.map((col, idx) => {
                const isSelected = activeReviewerSlug === rev.slug && activeCollectionId === col.id;
                const validCount = col.placeIds.filter((pid) => places.some((p) => p.id === pid)).length;
                return (
                  <View key={col.id}>
                    <Pressable
                      style={[styles.colFilterRow, isSelected && styles.colFilterRowActive]}
                      onPress={() => handleSelectCollection(rev.slug, col.id)}
                    >
                      <Image
                        source={COLLECTION_ICONS[col.iconKey]}
                        style={styles.colFoodIcon}
                        resizeMode="contain"
                      />
                      <View style={styles.colFilterText}>
                        <Text style={styles.colFilterTitle} numberOfLines={1}>{col.title}</Text>
                        <Text style={styles.colFilterSub}>{validCount} quán · lọc trên bản đồ</Text>
                      </View>
                      <ChevronRight size={17} color={isSelected ? theme.primary : theme.textSecondary} />
                    </Pressable>
                    {idx < rev.collections.length - 1 && <View style={styles.colDivider} />}
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    </div>
  );

  const sidebarContent = (
    <View style={[styles.sidebar, isTablet && styles.sidebarTablet]}>
      <View style={styles.heroHeading}>
        <Image source={titleCatImg} style={styles.titleCatImg} resizeMode="contain" />
      </View>

      {!showingCollections && (
        <>
          <div className="rmap-search-wrap" style={webSearchWrapStyle}>
            <Search size={19} color={theme.textSecondary} strokeWidth={1.8} />
            <input
              ref={searchInputRef}
              className="rmap-search-input"
              defaultValue={restore?.query??""}
              onCompositionStart={() => { searchComposingRef.current = true; }}
              onCompositionEnd={(e) => {
                searchComposingRef.current = false;
                setQuery(e.currentTarget.value);
              }}
              onChange={(e) => {
                if (!searchComposingRef.current) setQuery(e.currentTarget.value);
              }}
              placeholder="Tìm quán, món hoặc người review"
              style={webSearchInputStyle}
            />
            {query.length > 0 && (
              <Pressable
                onPress={() => {
                  setQuery('');
                  if (searchInputRef.current) searchInputRef.current.value = '';
                }}
                style={styles.clearBtn}
              >
                <X size={16} color={theme.textSecondary} />
              </Pressable>
            )}
          </div>

          <View style={styles.dropdownRow}>
            <View style={styles.dropdownWrap}>
              <Pressable
                style={[styles.dropdownBtn, area !== 'all' && styles.dropdownBtnActive]}
                onPress={() => setOpenDropdown(openDropdown === 'area' ? null : 'area')}
              >
                <View style={styles.dropdownLeft}>
                  <MapPin size={16} color={theme.textPrimary} strokeWidth={1.8} />
                  <Text style={styles.dropdownLabel} numberOfLines={1}>
                    {area === 'all' ? 'Khu vực' : area}
                  </Text>
                </View>
                <ChevronDown size={16} color={theme.textSecondary} />
              </Pressable>
              {openDropdown === 'area' && (
                <View style={styles.dropdownMenu}>
                  {areaOptions.map((opt) => (
                    <Pressable
                      key={opt}
                      style={[styles.dropdownOption, area === opt && styles.dropdownOptionActive]}
                      onPress={() => { setArea(opt); setOpenDropdown(null); }}
                    >
                      <Text style={styles.dropdownOptionText}>{opt === 'all' ? 'Tất cả khu vực' : opt}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.dropdownWrap}>
              <Pressable
                style={[styles.dropdownBtn, priceFilter !== 'all' && styles.dropdownBtnActive]}
                onPress={() => setOpenDropdown(openDropdown === 'price' ? null : 'price')}
              >
                <View style={styles.dropdownLeft}>
                  <Coins size={16} color={theme.textPrimary} strokeWidth={1.8} />
                  <Text style={styles.dropdownLabel} numberOfLines={1}>
                    {priceFilter === 'all' ? 'Mức giá' : priceFilter === 'under60' ? '≤ 60k' : '≤ 100k'}
                  </Text>
                </View>
                <ChevronDown size={16} color={theme.textSecondary} />
              </Pressable>
              {openDropdown === 'price' && (
                <View style={styles.dropdownMenu}>
                  {([
                    { id: 'all', label: 'Mọi mức giá' },
                    { id: 'under60', label: 'Dưới 60k' },
                    { id: 'under100', label: 'Dưới 100k' },
                  ] as const).map((opt) => (
                    <Pressable
                      key={opt.id}
                      style={[styles.dropdownOption, priceFilter === opt.id && styles.dropdownOptionActive]}
                      onPress={() => { setPriceFilter(opt.id); setOpenDropdown(null); }}
                    >
                      <Text style={styles.dropdownOptionText}>{opt.label}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          <View style={styles.advFilterRow}>
            <Pressable style={[styles.advPill, onlyOpen && styles.advPillActive]} onPress={() => setOnlyOpen(!onlyOpen)}>
              <Text style={[styles.advPillText, onlyOpen && styles.advPillTextActive]}>Đang mở</Text>
            </Pressable>
            <Pressable style={[styles.advPill, onlyAc && styles.advPillActive]} onPress={() => setOnlyAc(!onlyAc)}>
              <Text style={[styles.advPillText, onlyAc && styles.advPillTextActive]}>Có điều hòa</Text>
            </Pressable>
          </View>
        </>
      )}

      {activeReviewer && (
        <View style={styles.activeFilterChip}>
          <Text style={styles.activeFilterChipText} numberOfLines={1}>
            {activeCollectionId && !activeCollection?.placeIds.length?'Bộ không còn quán khả dụng':activeCollection ? `${activeReviewer.name} · ${activeCollection.title}` : activeReviewer.name}
          </Text>
          <Pressable
            onPress={() => visit(`/reviewers/${activeReviewer.slug}`)}
            style={styles.chipLinkBtn}
          >
            <Text style={styles.chipLinkText}>Xem trang</Text>
          </Pressable>
          <Pressable onPress={clearReviewerFilter} style={styles.chipCloseBtn} accessibilityLabel="Bỏ lọc">
            <X size={14} color={theme.primary} strokeWidth={2.4} />
          </Pressable>
        </View>
      )}

      <View style={styles.listHeadingRow}>
        <Text style={styles.listHeading}>
          {showingSaved
            ? 'Quán bạn đã lưu'
            : showingCollections
              ? 'Bộ sưu tập trên bản đồ'
              : 'Gợi ý cho bạn'}
        </Text>
        <Text style={styles.listCount}>
          {showingCollections
            ? `${reviewers.reduce((sum, r) => sum + r.collections.length, 0)} bộ`
            : `${filteredPlaces.length} chi nhánh`}
        </Text>
      </View>

      {showingSaved && unavailable!==0&&<Text>{unavailable<0?'Chưa cập nhật được danh sách':unavailable+' quán không còn khả dụng'}</Text>}
      {showingSaved && (
        <Text style={styles.savedNote}>
          {isPersistent ? 'Danh sách được lưu trên thiết bị này.' : 'Trình duyệt đang chặn lưu trữ, giữ tạm trong phiên.'}
        </Text>
      )}

      {showingCollections ? (
        sidebarCollectionsView
      ) : (
        <div className="rmap-scroll" style={{ flex: 1, overflowY: 'auto', paddingBottom: 24 }}>
          {filteredPlaces.length === 0 ? (
            <View style={styles.emptyBox}>
              <Image source={catJumpImg} style={styles.emptyCat} resizeMode="contain" />
              <Text style={styles.emptyTitle}>{activeCollectionId && !activeCollection?.placeIds.length?'Bộ này không còn quán khả dụng. Vui lòng chọn bộ khác.':'Chưa có quán phù hợp trong khu vực này'}</Text>
              <Pressable style={styles.resetBtn} onPress={resetFilters}>
                <Text style={styles.resetBtnText}>Xóa bộ lọc</Text>
              </Pressable>
            </View>
          ) : (
            filteredPlaces.map((place, index) => {
              const isSelected = place.id === selectedId;
              const isSaved = Boolean(saved[place.id]);
              return (
                <div
                  key={place.id}
                  className={`rmap-place-row ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    setSelectedId(place.id);
                    if (isMobile) setMobileTab('map');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '12px 12px',
                    borderRadius: isSelected ? 18 : 14,
                    cursor: 'pointer',
                    borderBottom: !isSelected && index < filteredPlaces.length - 1 ? '1px solid #EDDFD2' : '1px solid transparent',
                  }}
                >
                  <img
                    src={place.coverImageUrl||'./rmap/assets/building.png'}
                    alt={place.name}
                    loading="lazy"
                    style={{
                      width: 124,
                      height: 92,
                      borderRadius: 14,
                      objectFit: 'cover',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.25 }}>
                        {place.name}
                      </div>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          toggleSave(place.id);
                        }}
                        style={styles.bookmarkBtn}
                      >
                        <Bookmark
                          size={18}
                          color={isSaved ? theme.primary : theme.textSecondary}
                          fill={isSaved ? theme.primary : 'none'}
                          strokeWidth={1.8}
                        />
                      </Pressable>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: theme.textSecondary }}>
                      <MapPin size={13} color={theme.textSecondary} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {place.shortStreet}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: theme.textSecondary, fontWeight: 500 }}>
                      {formatPriceRange(place)}
                    </div>
                    <div style={{ fontSize: 12, color: theme.textSecondary }}>
                      {getReviewerCount(place)} reviewer · {place.videoCards.length} video
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </View>
  );

  return (
    <View style={styles.page}>
      {!isMobile && (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable style={styles.logoWrap} onPress={() => { setNavTab('explore'); clearReviewerFilter(); }}>
              <Image source={rmapLogoImg} style={styles.logoImg} resizeMode="contain" />
            </Pressable>

            <View style={styles.navRow}>
              {([
                { id: 'explore', label: 'Khám phá' },
                { id: 'collections', label: 'Bộ sưu tập' },
                { id: 'saved', label: savedCount > 0 ? `Đã lưu (${savedCount})` : 'Đã lưu' },
              ] as const).map((item) => {
                const active = navTab === item.id;
                return (
                  <Pressable
                    key={item.id}
                    style={styles.navItem}
                    onPress={() => setNavTab(item.id)}
                  >
                    <Text style={[styles.navText, active && styles.navTextActive]}>{item.label}</Text>
                    {active && <View style={styles.navUnderline} />}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.headerRight}>
            <View style={styles.cityDropdownWrap}>
              <Pressable
                style={styles.cityWrap}
                onPress={() => setOpenDropdown(openDropdown === 'city' ? null : 'city')}
              >
                <MapPin size={16} color={theme.primary} strokeWidth={2} />
                <Text style={styles.cityText}>{activeRegion.label}</Text>
                <ChevronDown size={14} color={theme.textSecondary} />
              </Pressable>
              {openDropdown === 'city' && (
                <View style={styles.cityMenu}>
                  <View style={styles.citySearchBox}>
                    <Search size={14} color={theme.textSecondary} />
                    <input
                      ref={cityInputRef}
                      autoFocus
                      className="rmap-search-input"
                      defaultValue=""
                      onCompositionStart={() => { cityComposingRef.current = true; }}
                      onCompositionEnd={(e) => {
                        cityComposingRef.current = false;
                        setCityQuery(e.currentTarget.value);
                      }}
                      onChange={(e) => {
                        if (!cityComposingRef.current) setCityQuery(e.currentTarget.value);
                      }}
                      placeholder="Tìm tỉnh, thành phố..."
                      style={webCityInputStyle}
                    />
                    {cityQuery.length > 0 && (
                      <Pressable
                        onPress={() => {
                          setCityQuery('');
                          if (cityInputRef.current) cityInputRef.current.value = '';
                        }}
                      >
                        <X size={13} color={theme.textSecondary} />
                      </Pressable>
                    )}
                  </View>
                  <ScrollView style={styles.cityList} showsVerticalScrollIndicator={false}>
                    {filteredRegions.length === 0 ? (
                      <Text style={styles.cityEmpty}>Không tìm thấy tỉnh/thành</Text>
                    ) : (
                      filteredRegions.map((region) => (
                        <Pressable
                          key={region.id}
                          style={[styles.dropdownOption, activeRegion.id === region.id && styles.dropdownOptionActive]}
                          onPress={() => {
                            setActiveRegion(region);
                            setCameraTarget({ ...region.target });
                            setSelectedId(null);
                            setCityQuery('');
                            setOpenDropdown(null);
                          }}
                        >
                          <Text style={styles.dropdownOptionText}>{region.label}</Text>
                        </Pressable>
                      ))
                    )}
                  </ScrollView>
                </View>
              )}
            </View>
            <View style={styles.headerDivider} />
            <AccountSwitcher />
          </View>
        </View>
      )}

      <View style={[styles.main, !isMobile && styles.mainDesktop]}>
        {!isMobile && sidebarContent}

        {(!isMobile || mobileTab === 'map') && (
          <View style={styles.mapStage}>
            <PlaceMap
              places={filteredPlaces}
              selectedId={selectedId}
              saved={saved}
              isMobile={isMobile}
              onCamera={value=>{camera.current=value}}
              cameraTarget={cameraTarget}
              onSelectPlace={setSelectedId}
              onToggleSave={toggleSave}
              onOpenDetail={(place) => visitPlace(place)}
              onFallbackList={() => setMobileTab('list')}
            />

            {isMobile && activeReviewer && (
              <View style={styles.mobileReviewerChip}>
                <Text style={styles.activeFilterChipText} numberOfLines={1}>
                  {activeCollectionId && !activeCollection?.placeIds.length?'Bộ không còn quán khả dụng':activeCollection ? `${activeReviewer.name} · ${activeCollection.title}` : activeReviewer.name}
                </Text>
                <Pressable onPress={clearReviewerFilter} style={styles.chipCloseBtn} accessibilityLabel="Bỏ lọc">
                  <X size={14} color={theme.primary} strokeWidth={2.4} />
                </Pressable>
              </View>
            )}

            {isMobile && (
              <View style={styles.mobileSearchFloat}>
                <Search size={17} color={theme.textSecondary} />
                <TextInput
                  style={styles.mobileSearchInput}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Tìm quán, món hoặc người review"
                  placeholderTextColor={theme.textSecondary}
                />
                {query.length > 0 && (
                  <Pressable onPress={() => setQuery('')}>
                    <X size={16} color={theme.textSecondary} />
                  </Pressable>
                )}
              </View>
            )}

            {!isMobile && <OnekoCat />}

            {isMobile && activePlace && (
              <View style={styles.mobilePopupCard}>
                <Image source={{ uri: activePlace.coverImageUrl || "./rmap/assets/building.png" }} style={styles.mobilePopupImg} />
                <View style={styles.mobilePopupInfo}>
                  <View style={styles.mobilePopupTop}>
                    <Text style={styles.mobilePopupTitle} numberOfLines={1}>{activePlace.name}</Text>
                    <Pressable onPress={() => setSelectedId(null)} style={styles.clearBtn} accessibilityLabel="Đóng">
                      <X size={16} color={theme.textSecondary} />
                    </Pressable>
                  </View>
                  <Text style={styles.mobilePopupMeta}>
                    {getReviewerCount(activePlace)} người review · {activePlace.videoCards.length} video
                  </Text>
                  <Pressable
                    style={styles.mobileDetailBtn}
                    onPress={() => visitPlace(activePlace)}
                  >
                    <Text style={styles.mobileDetailBtnText}>Xem chi tiết ›</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        )}

        {isMobile && (mobileTab === 'list' || mobileTab === 'saved') && (
          <View style={styles.mobileSheet}>{sidebarContent}</View>
        )}

        {isMobile && mobileTab === 'profile' && (
          <ScrollView contentContainerStyle={styles.mobileProfile}>
            <Image source={titleCatImg} style={styles.mobileProfileCat} resizeMode="contain" />
            <Text style={styles.mobileProfileName}>Khám phá cùng RMap</Text>
            <Text style={styles.mobileProfileSub}>Không cần đăng nhập để xem và lưu quán</Text>
            {reviewers.map(rev=>(
              <Pressable
                key={rev.slug} style={styles.mobileProfileBtn}
                onPress={() => visit(`/reviewers/${rev.slug}`)}
              >
                <Text style={styles.mobileDetailBtnText}>Xem bộ sưu tập {rev.name} ›</Text>
              </Pressable>
            ))}
            <AccountSwitcher variant="inline" />
            <Text style={styles.mobileProfileHint}>Danh sách quán đã lưu được lưu trên trình duyệt này.</Text>
          </ScrollView>
        )}
      </View>

      {isMobile && (
        <View style={styles.bottomNav}>
          {([
            { id: 'map', label: 'Bản đồ', Icon: Map },
            { id: 'list', label: 'Danh sách', Icon: List },
            { id: 'saved', label: 'Đã lưu', Icon: Bookmark },
            { id: 'profile', label: 'Đối tác', Icon: User },
          ] as const).map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <Pressable key={id} style={styles.bottomNavBtn} onPress={() => setMobileTab(id)}>
                <Icon size={20} color={active ? theme.primary : theme.textSecondary} strokeWidth={2} />
                <Text style={[styles.bottomNavText, active && styles.bottomNavTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <PlaceDetailModal
        place={detailPlace}
        isSaved={detailPlace ? Boolean(saved[detailPlace.id]) : false}
        onClose={() => setDetailPlace(null)}
        onToggleSave={toggleSave}
        onOpenFullPage={(place) => {
          setDetailPlace(null);
          visitPlace(place);
        }}
      />
    </View>
  );
}

const webSearchWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  height: 50,
  background: '#FFFCF7',
  border: '1px solid #EDDFD2',
  borderRadius: 26,
  padding: '0 16px',
  boxShadow: '0 4px 14px rgba(91, 48, 20, 0.06)',
};

const webSearchInputStyle: React.CSSProperties = {
  flex: 1,
  border: 'none',
  background: 'transparent',
  fontSize: 14,
  color: '#472313',
  fontFamily: "'Be Vietnam Pro', 'Nunito Sans', sans-serif",
};

const webCityInputStyle: React.CSSProperties = {
  flex: 1,
  width: '100%',
  minWidth: 0,
  border: 'none',
  background: 'transparent',
  fontSize: 13,
  color: '#472313',
  fontFamily: "'Be Vietnam Pro', 'Nunito Sans', sans-serif",
};

const styles = StyleSheet.create({
  page: { flex: 1, height: '100dvh' as never, width: '100%', backgroundColor: '#FFFDF9', overflow: 'hidden' },
  header: { height: 72, backgroundColor: '#FFFDF9', borderBottomWidth: 1, borderBottomColor: theme.border, paddingHorizontal: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 60 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 32 },
  logoWrap: { width: 146, height: 48, justifyContent: 'center' },
  logoImg: { width: 132, height: 44 },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 30 },
  navItem: { height: 72, justifyContent: 'center', position: 'relative' },
  navText: { fontSize: 15, fontWeight: '500', color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  navTextActive: { color: theme.primary, fontWeight: '700' },
  navUnderline: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3.5, borderRadius: 99, backgroundColor: theme.primary },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 14, zIndex: 50 },
  cityDropdownWrap: { position: 'relative' },
  cityWrap: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12 },
  cityMenu: { position: 'absolute', top: 42, right: 0, width: 240, backgroundColor: theme.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.border, padding: 8, gap: 6, shadowColor: '#5B3014', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, zIndex: 80 },
  citySearchBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 10, height: 36 },
  cityList: { maxHeight: 280 },
  cityEmpty: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', paddingVertical: 14 },
  cityText: { fontSize: 14, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  headerDivider: { width: 1, height: 22, backgroundColor: theme.border },
  main: { flex: 1 },
  mainDesktop: { flexDirection: 'row', height: 'calc(100dvh - 72px)' as never },
  sidebar: { width: 'clamp(360px, 28vw, 450px)' as never, height: '100%', backgroundColor: theme.background, borderRightWidth: 1, borderRightColor: theme.border, paddingHorizontal: 20, paddingTop: 12, gap: 12, zIndex: 30 },
  sidebarTablet: { width: 340 },
  heroHeading: { width: '100%', height: 92, justifyContent: 'center', alignItems: 'center' },
  titleCatImg: { width: '100%', height: 90 },
  clearBtn: { padding: 4 },
  dropdownRow: { flexDirection: 'row', gap: 10, zIndex: 35 },
  dropdownWrap: { flex: 1, position: 'relative' },
  dropdownBtn: { height: 44, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dropdownBtnActive: { borderColor: theme.primary, backgroundColor: theme.surfaceHover },
  dropdownLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  dropdownLabel: { fontSize: 13, fontWeight: '500', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  dropdownMenu: { position: 'absolute', top: 50, left: 0, right: 0, backgroundColor: theme.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.border, padding: 6, shadowColor: '#5B3014', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, zIndex: 50 },
  dropdownOption: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10 },
  dropdownOptionActive: { backgroundColor: theme.surfaceSelected },
  dropdownOptionText: { fontSize: 13, color: theme.textPrimary, fontWeight: '500', fontFamily: 'Be Vietnam Pro' },
  advFilterRow: { flexDirection: 'row', gap: 8 },
  advPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
  advPillActive: { backgroundColor: theme.surfaceSelected, borderColor: theme.primary },
  advPillText: { fontSize: 12, fontWeight: '500', color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  advPillTextActive: { color: theme.primary, fontWeight: '600' },
  activeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: theme.surfaceSelected,
    borderWidth: 1,
    borderColor: theme.primary,
    borderRadius: 999,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  activeFilterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textPrimary,
    fontFamily: 'Be Vietnam Pro',
    flexShrink: 1,
  },
  chipLinkBtn: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: theme.surface,
  },
  chipLinkText: { fontSize: 11, fontWeight: '700', color: theme.primary, fontFamily: 'Be Vietnam Pro' },
  chipCloseBtn: { padding: 2 },
  collectionsListWrap: { gap: 14, paddingTop: 2 },
  reviewerGroupCard: {
    backgroundColor: '#FDF4E7',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EEDFCF',
    padding: 14,
    gap: 10,
  },
  reviewerGroupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  reviewerGroupIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  reviewerGroupAvatar: { width: 36, height: 36, borderRadius: 999, borderWidth: 1.5, borderColor: '#FFFFFF' },
  reviewerGroupMeta: { flex: 1, minWidth: 0, gap: 1 },
  reviewerGroupName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  reviewerGroupHandle: { fontSize: 11, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  openReviewerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  openReviewerBtnText: { fontSize: 11, fontWeight: '700', color: theme.primary, fontFamily: 'Be Vietnam Pro' },
  reviewerColList: { gap: 2 },
  colFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  colFilterRowActive: { backgroundColor: theme.surfaceSelected },
  colFoodIcon: { width: 42, height: 36 },
  colFilterText: { flex: 1, minWidth: 0, gap: 1 },
  colFilterTitle: { fontSize: 13, fontWeight: '700', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  colFilterSub: { fontSize: 11, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  colDivider: { height: 1, backgroundColor: '#E8D8C8' },
  mobileReviewerChip: {
    position: 'absolute',
    top: 70,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.surfaceSelected,
    borderWidth: 1,
    borderColor: theme.primary,
    borderRadius: 999,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 6,
    maxWidth: '88%',
    zIndex: 28,
    shadowColor: '#5B3014',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  mobileProfileBtn: {
    backgroundColor: theme.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: 6,
  },
  listHeadingRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 2 },
  listHeading: { fontSize: 19, fontWeight: '700', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  listCount: { fontSize: 12, color: theme.textSecondary, fontWeight: '500' },
  savedNote: { fontSize: 12, color: theme.textSecondary, backgroundColor: theme.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: theme.border },
  bookmarkBtn: { padding: 4 },
  emptyBox: { alignItems: 'center', paddingVertical: 28, gap: 10 },
  emptyCat: { width: 84, height: 84 },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: theme.textPrimary, textAlign: 'center', fontFamily: 'Be Vietnam Pro' },
  resetBtn: { backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  resetBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  mapStage: { flex: 1, position: 'relative' },
  mobileSearchFloat: { position: 'absolute', top: 14, left: 12, right: 12, height: 48, borderRadius: 24, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 30, shadowColor: '#5B3014', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  mobileSearchInput: { flex: 1, fontSize: 14, color: theme.textPrimary },
  mobilePopupCard: { position: 'absolute', left: 12, right: 12, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 20, padding: 12, borderWidth: 1, borderColor: theme.border, zIndex: 30, shadowColor: '#5B3014', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  mobilePopupImg: { width: 88, height: 76, borderRadius: 14 },
  mobilePopupInfo: { flex: 1, gap: 4 },
  mobilePopupTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  mobilePopupTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  mobilePopupMeta: { fontSize: 13, color: theme.textSecondary },
  mobileDetailBtn: { alignSelf: 'flex-start', backgroundColor: theme.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, marginTop: 2 },
  mobileDetailBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  mobileSheet: { flex: 1, backgroundColor: theme.background },
  mobileProfile: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8, backgroundColor: theme.background },
  mobileProfileCat: { width: 220, height: 80 },
  mobileProfileName: { fontSize: 20, fontWeight: '700', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  mobileProfileSub: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', fontFamily: 'Be Vietnam Pro' },
  mobileProfileHint: { fontSize: 12, color: theme.textSecondary, textAlign: 'center', marginTop: 8, fontFamily: 'Be Vietnam Pro' },
  bottomNav: { height: 62, backgroundColor: theme.surface, borderTopWidth: 1, borderTopColor: theme.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  bottomNavBtn: { alignItems: 'center', justifyContent: 'center', gap: 3, flex: 1, height: '100%' },
  bottomNavText: { fontSize: 11, fontWeight: '500', color: theme.textSecondary },
  bottomNavTextActive: { color: theme.primary, fontWeight: '600' },
});
