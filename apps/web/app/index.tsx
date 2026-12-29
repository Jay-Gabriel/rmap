import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import {
  ArrowSquareOut,
  BookmarkSimple,
  CaretDown,
  CaretRight,
  Coins,
  List,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  ShareNetwork,
  User,
  X,
} from '@phosphor-icons/react';
import { AccountSwitcher } from '../src/components/AccountSwitcher';
import { DitherAvatar } from '../src/components/DitherAvatar';
import { OnekoCat } from '../src/components/OnekoCat.web';
import { PlaceDetailModal } from '../src/components/PlaceDetailModal';
import { PlaceMap, type MapCameraTarget } from '../src/components/PlaceMap.web';
import {
  formatDistance,
  normalizeVietnamese,
  type CollectionIconKey,
  type Place,
  type SaveKind,
} from '../src/data/mockData';
import { VIETNAM_REGIONS } from '../src/data/vietnamProvinces';
import { describeUnverifiedReason, partitionPlacesByCondition } from '../src/lib/placeFilter';
import { formatPlacePriceCompact, getPlaceHoursBadge, getPlaceMenuAction } from '../src/lib/placeMeta';
import {
  buildShareSummary,
  findMeetingPointCandidates,
  haversineMeters,
  matchesPlaceQuery,
  parseCompoundQuery,
  type MeetingPoint,
} from '../src/lib/placeSearch';
import { api, useRMapStore } from '../src/lib/rmapStore';
import { openSafeHttpsUrl } from '../src/lib/safeUrl';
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

let previous: {url:string;query:string;meetingPoint:MeetingPoint|null;area:string;priceFilter:PriceFilter;onlyAc:boolean;onlyOpen:boolean;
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
  const manualOrigin = useRef<[number, number] | null>(null);
  const routeRef = useRef<((place: Place) => void) | null>(null);
  const camera=useRef<MapCameraTarget|null>(null);
  const [unavailable,setUnavailable]=useState(0);
  function visit(path:string){
    previous={url:location.href,query,meetingPoint,area,priceFilter,onlyAc,onlyOpen,selectedId,camera:camera.current,mobileTab,navTab,reviewer:activeReviewerSlug,collection:activeCollectionId};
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
  const [meetingPoint, setMeetingPoint] = useState<MeetingPoint | null>(null);
  const [meetingInput, setMeetingInput] = useState('');
  const [meetingFocused, setMeetingFocused] = useState(false);
  const [copiedPlaceId, setCopiedPlaceId] = useState<string | null>(null);
  const [area, setArea] = useState<string>('all');
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyAc, setOnlyAc] = useState(false);
  const [showUnverified, setShowUnverified] = useState(false);
  const [unverifiedLimit, setUnverifiedLimit] = useState(20);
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
      setQuery(restore.query);setMeetingPoint(restore.meetingPoint);setMeetingInput(restore.meetingPoint?.label??'');
      setArea(restore.area);setPriceFilter(restore.priceFilter);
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
    setMeetingPoint(null);
    setMeetingInput('');
    setArea('all');
    setPriceFilter('all');
    setOnlyOpen(false);
    setOnlyAc(false);
    clearReviewerFilter();
  }

  function applyMeetingPoint(mp: MeetingPoint | null) {
    setMeetingPoint(mp);
    setMeetingInput(mp?.label ?? '');
    setMeetingFocused(false);
    if (mp) setCameraTarget({ lat: mp.lat, lng: mp.lng, zoom: 15 });
  }

  useEffect(() => {
    if (searchInputRef.current && !searchComposingRef.current && searchInputRef.current.value !== query) {
      searchInputRef.current.value = query;
    }
  }, [query, mobileTab]);

  const parsedSearch = useMemo(() => parseCompoundQuery(query, places), [query, places]);
  const effectiveAnchor = meetingPoint ?? parsedSearch.inferredPoint;
  const meetingCandidates = useMemo(() => (meetingFocused ? findMeetingPointCandidates(meetingInput, places, 5) : []), [meetingFocused, meetingInput, places]);
  const distanceFromAnchor = (place: Place) => (effectiveAnchor ? haversineMeters(effectiveAnchor.lat, effectiveAnchor.lng, place.lat, place.lng) : null);

  function clearMeetingPoint() {
    applyMeetingPoint(null);
    if (!meetingPoint && parsedSearch.inferredPoint) setQuery(parsedSearch.foodQuery);
  }

  async function sharePlace(place: Place) {
    const text = buildShareSummary(place, typeof location !== 'undefined' ? location.origin : '', distanceFromAnchor(place));
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedPlaceId(place.id);
        setTimeout(() => setCopiedPlaceId((cur) => (cur === place.id ? null : cur)), 2200);
        return;
      }
    } catch {}
    if (typeof window !== 'undefined') window.prompt('Sao chép thông tin gửi nhóm:', text);
  }

  const showingSaved = isMobile ? mobileTab === 'saved' : navTab === 'saved';
  const showingCollections = !isMobile && navTab === 'collections';

  useEffect(()=>{
    if(!showingSaved)return;
    const ids=Object.keys(saved);
    api('/places/resolve',{ids}).then(rows=>setUnavailable(rows.filter((r:{place:Place|null})=>!r.place).length)).catch(()=>setUnavailable(-1));
  },[showingSaved,saved]);
  useEffect(() => {
    setShowUnverified(false);
    setUnverifiedLimit(20);
  }, [priceFilter, onlyOpen, onlyAc, area, query, activeReviewerSlug, activeCollectionId, showingSaved]);

  const { filteredPlaces, unverifiedPlaces } = useMemo(() => {
    const base = places.filter((p) => {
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
      if (!parsedSearch.foodQuery) return true;
      return matchesPlaceQuery(p, parsedSearch.foodQuery);
    });
    const { matched, unverified } = partitionPlacesByCondition(base, { priceFilter, onlyOpen, onlyAc });
    if (!effectiveAnchor) return { filteredPlaces: matched, unverifiedPlaces: unverified };
    const byDist = (a: Place, b: Place) =>
      haversineMeters(effectiveAnchor.lat, effectiveAnchor.lng, a.lat, a.lng) -
      haversineMeters(effectiveAnchor.lat, effectiveAnchor.lng, b.lat, b.lng);
    return {
      filteredPlaces: [...matched].sort(byDist),
      unverifiedPlaces: [...unverified].sort((a, b) => byDist(a.place, b.place)),
    };
  }, [places, parsedSearch, effectiveAnchor, area, onlyOpen, onlyAc, priceFilter, showingSaved, saved, activeReviewer, activeCollection, activeReviewerSlug, activeCollectionId]);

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
                <DitherAvatar seed={rev.slug} src={rev.avatarUrl || null} size={36} alt={rev.name} />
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
                <ArrowSquareOut size={13} color={theme.primary} weight="bold" />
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
                      <CaretRight size={15} color={isSelected ? theme.primary : theme.textMuted} weight="bold" />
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
    <View style={[styles.sidebar, isTablet && styles.sidebarTablet, isMobile && styles.sidebarMobile]}>
      {!showingCollections && (
        <>
          <div style={{ position: 'relative', zIndex: 42 }}>
            <div className="rmap-search-wrap" style={webSearchWrapStyle}>
              <MapPin size={16} color={effectiveAnchor ? theme.primary : theme.textMuted} weight={effectiveAnchor ? 'fill' : 'regular'} />
              <input
                className="rmap-search-input"
                value={meetingInput}
                onFocus={() => setMeetingFocused(true)}
                onBlur={() => setTimeout(() => setMeetingFocused(false), 160)}
                onChange={(e) => { const v = e.currentTarget.value; setMeetingInput(v); if (!v.trim()) setMeetingPoint(null); }}
                placeholder={parsedSearch.inferredPoint ? `Điểm hẹn: ${parsedSearch.inferredPoint.label}` : 'Điểm hẹn (vd: 525 Quang Trung)'}
                style={webSearchInputStyle}
              />
              {(effectiveAnchor || meetingInput.length > 0) && (
                <Pressable onPress={clearMeetingPoint} style={styles.clearBtn} accessibilityLabel="Xóa điểm hẹn">
                  <X size={15} color={theme.textSecondary} />
                </Pressable>
              )}
            </div>
            {meetingCandidates.length > 0 && (
              <View style={styles.dropdownMenu}>
                {meetingCandidates.map((cand) => (
                  <Pressable key={cand.label} style={styles.dropdownOption} onPress={() => applyMeetingPoint(cand)}>
                    <Text style={styles.dropdownOptionText} numberOfLines={1}>{cand.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </div>

          <div className="rmap-search-wrap" style={webSearchWrapStyle}>
            <MagnifyingGlass size={17} color={theme.textMuted} weight="regular" />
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
              placeholder="Tìm món, quán hoặc gần điểm hẹn"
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
                  <MapPin size={14} color={area !== 'all' ? theme.primary : theme.textSecondary} weight={area !== 'all' ? 'fill' : 'regular'} />
                  <Text style={[styles.dropdownLabel, area !== 'all' && styles.advPillTextActive]} numberOfLines={1}>
                    {area === 'all' ? 'Khu vực' : area}
                  </Text>
                </View>
                <CaretDown size={13} color={area !== 'all' ? theme.primary : theme.textMuted} weight="bold" />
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
                  <Coins size={14} color={priceFilter !== 'all' ? theme.primary : theme.textSecondary} weight={priceFilter !== 'all' ? 'fill' : 'regular'} />
                  <Text style={[styles.dropdownLabel, priceFilter !== 'all' && styles.advPillTextActive]} numberOfLines={1}>
                    {priceFilter === 'all' ? 'Mức giá' : priceFilter === 'under60' ? '≤ 60k' : '≤ 100k'}
                  </Text>
                </View>
                <CaretDown size={13} color={priceFilter !== 'all' ? theme.primary : theme.textMuted} weight="bold" />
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
            <X size={13} color={theme.primary} weight="bold" />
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
            filteredPlaces.map((place) => {
              const isSelected = place.id === selectedId;
              const isSaved = Boolean(saved[place.id]);
              const dist = distanceFromAnchor(place);
              const priceInfo = formatPlacePriceCompact(place);
              const hoursInfo = getPlaceHoursBadge(place);
              const menuAction = getPlaceMenuAction(place);
              const hoursColor = hoursInfo.tone === 'open' ? theme.success : hoursInfo.tone === 'closed' ? theme.warn : theme.textMuted;
              const isCopied = copiedPlaceId === place.id;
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
                    gap: 10,
                    padding: 8,
                    borderRadius: 16,
                    cursor: 'pointer',
                    marginBottom: 4,
                  }}
                >
                  <img
                    src={place.coverImageUrl||'./rmap/assets/building.png'}
                    alt={place.name}
                    loading="lazy"
                    style={{
                      width: 96,
                      height: 76,
                      borderRadius: 8,
                      objectFit: 'cover',
                      flexShrink: 0,
                      background: theme.surfaceMuted,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 600, color: theme.textPrimary, lineHeight: 1.25, letterSpacing: '-0.01em' }}>
                        {place.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                      {dist != null && <span className="rmap-num" style={{ fontSize: 12, fontWeight: 600, color: theme.primary }}>{formatDistance(dist)}</span>}
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          toggleSave(place.id);
                        }}
                        accessibilityLabel="Lưu quán"
                        style={styles.bookmarkBtn}
                      >
                        <span key={isSaved ? 'saved' : 'unsaved'} className={isSaved ? 'rmap-save-burst' : undefined} style={{ display: 'grid' }}>
                          <BookmarkSimple
                            size={17}
                            color={isSaved ? theme.primary : theme.textMuted}
                            weight={isSaved ? 'fill' : 'regular'}
                          />
                        </span>
                      </Pressable>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12.5, color: theme.textSecondary }}>
                      <MapPin size={12} color={theme.textMuted} weight="regular" />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {place.shortStreet}
                      </span>
                    </div>
                    <div className="rmap-num" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontSize: 12.5 }}>
                      <span style={{ color: priceInfo.known ? theme.textPrimary : theme.textMuted, fontWeight: priceInfo.known ? 600 : 400 }}>
                        {priceInfo.text}
                      </span>
                      <span style={{ color: theme.textMuted }}>·</span>
                      <span style={{ color: hoursColor, fontWeight: hoursInfo.tone === 'unknown' ? 400 : 600 }}>
                        {hoursInfo.shortLabel}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 1 }}>
                      <button type="button" onClick={(e) => { e.stopPropagation(); openSafeHttpsUrl(menuAction.url); }} style={webInlineActionStyle}>
                        Maps &amp; ảnh <ArrowSquareOut size={11} weight="bold" />
                      </button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); void sharePlace(place); }} style={{ ...webInlineActionStyle, color: isCopied ? theme.success : theme.textSecondary }}>
                        <ShareNetwork size={12} weight={isCopied ? 'fill' : 'regular'} />{isCopied ? 'Đã chép' : 'Gửi nhóm'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {unverifiedPlaces.length > 0 && (
            <div style={webUnverifiedBoxStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="rmap-num" style={{ fontSize: 13, fontWeight: 600, color: theme.textPrimary, lineHeight: 1.35 }}>
                    Đã tách riêng {unverifiedPlaces.length} quán {describeUnverifiedReason(unverifiedPlaces)}
                  </div>
                  <div style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                    Chưa tính vào kết quả đạt điều kiện lọc.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUnverified((v) => !v)}
                  style={webUnverifiedToggleStyle}
                >
                  {showUnverified ? 'Thu gọn' : 'Xem danh sách'}
                  {showUnverified ? <CaretDown size={12} weight="bold" /> : <CaretRight size={12} weight="bold" />}
                </button>
              </div>
              {showUnverified && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                  {unverifiedPlaces.slice(0, unverifiedLimit).map(({ place, missing }) => {
                    const dist = distanceFromAnchor(place);
                    const menuAction = getPlaceMenuAction(place);
                    return (
                      <div
                        key={place.id}
                        onClick={() => visitPlace(place)}
                        style={webUnverifiedRowStyle}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: theme.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {place.name}
                          </div>
                          <div className="rmap-num" style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
                            {place.shortStreet}{dist != null ? ` · ${formatDistance(dist)}` : ''} · {missing.join(', ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); openSafeHttpsUrl(menuAction.url); }}
                          style={{ ...webInlineActionStyle, flexShrink: 0, color: theme.textPrimary }}
                        >
                          Maps <ArrowSquareOut size={11} weight="bold" />
                        </button>
                      </div>
                    );
                  })}
                  {unverifiedPlaces.length > unverifiedLimit && (
                    <button
                      type="button"
                      onClick={() => setUnverifiedLimit((n) => n + 30)}
                      style={{ ...webUnverifiedToggleStyle, alignSelf: 'center', marginTop: 4 }}
                    >
                      Xem thêm ({unverifiedPlaces.length - unverifiedLimit} quán)
                    </button>
                  )}
                </div>
              )}
            </div>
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
                <MapPin size={15} color={theme.primary} weight="fill" />
                <Text style={styles.cityText}>{activeRegion.label}</Text>
                <CaretDown size={13} color={theme.textMuted} weight="bold" />
              </Pressable>
              {openDropdown === 'city' && (
                <View style={styles.cityMenu}>
                  <View style={styles.citySearchBox}>
                    <MagnifyingGlass size={14} color={theme.textMuted} />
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
            <AccountSwitcher />
          </View>
        </View>
      )}

      <View style={[styles.main, !isMobile && styles.mainDesktop]}>
        {!isMobile && sidebarContent}

        {(!isMobile || mobileTab === 'map') && (
          <View style={styles.mapStage}>
            <PlaceMap
              routeRef={routeRef}
              manualOrigin={manualOrigin}
              places={filteredPlaces}
              selectedId={selectedId}
              saved={saved}
              isMobile={isMobile}
              onCamera={value=>{camera.current=value}}
              cameraTarget={cameraTarget}
              anchor={effectiveAnchor}
              onSharePlace={(place) => { void sharePlace(place); }}
              onSelectPlace={setSelectedId}
              onToggleSave={toggleSave}
              onOpenDetail={(place) => visitPlace(place)}
              onFallbackList={() => setMobileTab('list')}
            />

            {isMobile && (activeReviewer || effectiveAnchor) && (
              <View style={styles.mobileReviewerChip}>
                <Text style={styles.activeFilterChipText} numberOfLines={1}>
                  {activeReviewer
                    ? (activeCollectionId && !activeCollection?.placeIds.length ? 'Bộ không còn quán khả dụng' : activeCollection ? `${activeReviewer.name} · ${activeCollection.title}` : activeReviewer.name)
                    : `Điểm hẹn: ${effectiveAnchor?.label}`}
                </Text>
                <Pressable onPress={activeReviewer ? clearReviewerFilter : clearMeetingPoint} style={styles.chipCloseBtn} accessibilityLabel="Bỏ lọc">
                  <X size={13} color={theme.primary} weight="bold" />
                </Pressable>
              </View>
            )}

            {isMobile && (
              <View style={styles.mobileSearchFloat}>
                <MagnifyingGlass size={17} color={theme.textMuted} />
                <TextInput
                  style={styles.mobileSearchInput}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Tìm món, quán hoặc gần điểm hẹn"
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

            {isMobile && activePlace && (() => {
              const priceInfo = formatPlacePriceCompact(activePlace);
              const hoursInfo = getPlaceHoursBadge(activePlace);
              const menuAction = getPlaceMenuAction(activePlace);
              const dist = distanceFromAnchor(activePlace);
              const hoursColor = hoursInfo.tone === 'open' ? theme.success : hoursInfo.tone === 'closed' ? theme.warn : theme.textMuted;
              return (
                <View style={styles.mobilePopupCard}>
                  <Image source={{ uri: activePlace.coverImageUrl || "./rmap/assets/building.png" }} style={styles.mobilePopupImg} />
                  <View style={styles.mobilePopupInfo}>
                    <View style={styles.mobilePopupTop}>
                      <Text style={styles.mobilePopupTitle} numberOfLines={1}>{activePlace.name}</Text>
                      <Pressable onPress={() => setSelectedId(null)} style={styles.clearBtn} accessibilityLabel="Đóng">
                        <X size={16} color={theme.textSecondary} />
                      </Pressable>
                    </View>
                    <Text style={styles.mobilePopupMeta} numberOfLines={1}>
                      <Text style={{ color: priceInfo.known ? theme.textPrimary : theme.textMuted, fontWeight: priceInfo.known ? '600' : '400' }}>{priceInfo.text}</Text>
                      {' · '}
                      <Text style={{ color: hoursColor, fontWeight: hoursInfo.tone === 'unknown' ? '400' : '600' }}>{hoursInfo.shortLabel}</Text>
                      {dist != null ? ` · ${formatDistance(dist)}` : ''}
                    </Text>
                    <View style={{flexDirection:'row', gap:6, flexWrap:'wrap'}}>
                      <Pressable style={[styles.mobileDetailBtn, {backgroundColor: theme.surfaceMuted}]} onPress={() => openSafeHttpsUrl(menuAction.url)}>
                        <Text style={[styles.mobileDetailBtnText, {color: theme.textPrimary}]}>Maps ↗</Text>
                      </Pressable>
                      <Pressable style={[styles.mobileDetailBtn, {backgroundColor: theme.surfaceMuted}]} onPress={() => { void sharePlace(activePlace); }}>
                        <Text style={[styles.mobileDetailBtnText, {color: copiedPlaceId === activePlace.id ? theme.success : theme.textPrimary}]}>{copiedPlaceId === activePlace.id ? 'Đã chép' : 'Gửi nhóm'}</Text>
                      </Pressable>
                      {activePlace.directionsEnabled && (
                        <Pressable style={[styles.mobileDetailBtn, {backgroundColor: theme.surfaceSelected}]} onPress={() => routeRef.current?.(activePlace)}>
                          <Text style={[styles.mobileDetailBtnText, {color: theme.textPrimary}]}>Chỉ đường</Text>
                        </Pressable>
                      )}
                      <Pressable style={styles.mobileDetailBtn} onPress={() => visitPlace(activePlace)}>
                        <Text style={styles.mobileDetailBtnText}>Chi tiết ›</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })()}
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
            { id: 'map', label: 'Bản đồ', Icon: MapTrifold },
            { id: 'list', label: 'Danh sách', Icon: List },
            { id: 'saved', label: 'Đã lưu', Icon: BookmarkSimple },
            { id: 'profile', label: 'Đối tác', Icon: User },
          ] as const).map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <Pressable key={id} style={styles.bottomNavBtn} onPress={() => setMobileTab(id)}>
                <Icon size={20} color={active ? theme.primary : theme.textSecondary} weight={active ? 'fill' : 'regular'} />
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
  gap: 8,
  height: 40,
  background: theme.surfaceMuted,
  border: '1px solid transparent',
  borderRadius: 12,
  padding: '0 12px',
};

const webSearchInputStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  border: 'none',
  background: 'transparent',
  fontSize: 13.5,
  color: theme.textPrimary,
  fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
};

const webCityInputStyle: React.CSSProperties = {
  flex: 1,
  width: '100%',
  minWidth: 0,
  border: 'none',
  background: 'transparent',
  fontSize: 13,
  color: theme.textPrimary,
  fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
};

const webInlineActionStyle: React.CSSProperties = {
  border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', display: 'inline-flex',
  alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 500, color: theme.textSecondary, fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
};

const webUnverifiedBoxStyle: React.CSSProperties = {
  marginTop: 10, padding: 8, borderRadius: 16, background: theme.surfaceMuted,
  fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
};

const webUnverifiedToggleStyle: React.CSSProperties = {
  border: 'none', background: theme.surface, color: theme.textPrimary, borderRadius: 999,
  padding: '6px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
  fontSize: 12, fontWeight: 600, flexShrink: 0, fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
};

const webUnverifiedRowStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  padding: '8px 10px', borderRadius: 8, background: theme.surface, cursor: 'pointer',
};

const styles = StyleSheet.create({
  page: { flex: 1, height: '100dvh' as never, width: '100%', backgroundColor: theme.background, overflow: 'hidden' },
  header: { height: 56, backgroundColor: theme.surface, borderBottomWidth: 1, borderBottomColor: theme.border, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 60 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 28 },
  logoWrap: { width: 108, height: 36, justifyContent: 'center' },
  logoImg: { width: 102, height: 34 },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  navItem: { height: 56, justifyContent: 'center', position: 'relative' },
  navText: { fontSize: 14, fontWeight: '500', color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  navTextActive: { color: theme.textPrimary, fontWeight: '600' },
  navUnderline: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 2, borderRadius: 99, backgroundColor: theme.primary },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 16, zIndex: 50 },
  cityDropdownWrap: { position: 'relative' },
  cityWrap: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: theme.surfaceMuted },
  cityMenu: { position: 'absolute', top: 40, right: 0, width: 240, backgroundColor: theme.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.border, padding: 8, gap: 6, shadowColor: '#161615', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, zIndex: 80 },
  citySearchBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.surfaceMuted, borderRadius: 10, paddingHorizontal: 10, height: 34 },
  cityList: { maxHeight: 280 },
  cityEmpty: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', paddingVertical: 14 },
  cityText: { fontSize: 13, fontWeight: '500', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  main: { flex: 1 },
  mainDesktop: { flexDirection: 'row', height: 'calc(100dvh - 56px)' as never },
  sidebar: { width: 'clamp(356px, 26vw, 416px)' as never, height: '100%', backgroundColor: theme.background, borderRightWidth: 1, borderRightColor: theme.border, paddingHorizontal: 16, paddingTop: 14, gap: 10, zIndex: 30 },
  sidebarTablet: { width: 332 },
  sidebarMobile: { width: '100%', borderRightWidth: 0 },
  clearBtn: { padding: 4 },
  dropdownRow: { flexDirection: 'row', gap: 6, zIndex: 35 },
  dropdownWrap: { flex: 1, position: 'relative' },
  dropdownBtn: { height: 34, backgroundColor: theme.surfaceMuted, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dropdownBtnActive: { backgroundColor: theme.surfaceSelected },
  dropdownLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  dropdownLabel: { fontSize: 13, fontWeight: '500', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  dropdownMenu: { position: 'absolute', top: 40, left: 0, right: 0, backgroundColor: theme.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.border, padding: 6, shadowColor: '#161615', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, zIndex: 50 },
  dropdownOption: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  dropdownOptionActive: { backgroundColor: theme.surfaceSelected },
  dropdownOptionText: { fontSize: 13, color: theme.textPrimary, fontWeight: '500', fontFamily: 'Be Vietnam Pro' },
  advFilterRow: { flexDirection: 'row', gap: 6 },
  advPill: { height: 30, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 999, backgroundColor: theme.surfaceMuted },
  advPillActive: { backgroundColor: theme.surfaceSelected },
  advPillText: { fontSize: 12.5, fontWeight: '500', color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  advPillTextActive: { color: theme.primary, fontWeight: '600' },
  activeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: theme.surfaceSelected,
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
  chipLinkText: { fontSize: 11, fontWeight: '600', color: theme.primary, fontFamily: 'Be Vietnam Pro' },
  chipCloseBtn: { padding: 2 },
  collectionsListWrap: { gap: 12, paddingTop: 2 },
  reviewerGroupCard: {
    backgroundColor: theme.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 12,
    gap: 8,
  },
  reviewerGroupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  reviewerGroupIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  reviewerGroupMeta: { flex: 1, minWidth: 0, gap: 1 },
  reviewerGroupName: { fontSize: 14, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  reviewerGroupHandle: { fontSize: 12, color: theme.textMuted, fontFamily: 'Be Vietnam Pro' },
  openReviewerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: theme.surfaceMuted,
  },
  openReviewerBtnText: { fontSize: 12, fontWeight: '600', color: theme.primary, fontFamily: 'Be Vietnam Pro' },
  reviewerColList: { gap: 2 },
  colFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  colFilterRowActive: { backgroundColor: theme.surfaceSelected },
  colFoodIcon: { width: 38, height: 34 },
  colFilterText: { flex: 1, minWidth: 0, gap: 1 },
  colFilterTitle: { fontSize: 13, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  colFilterSub: { fontSize: 12, color: theme.textMuted, fontFamily: 'Be Vietnam Pro' },
  colDivider: { height: 1, backgroundColor: theme.border },
  mobileReviewerChip: {
    position: 'absolute',
    top: 66,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.surfaceSelected,
    borderRadius: 999,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 6,
    maxWidth: '88%',
    zIndex: 28,
  },
  mobileProfileBtn: {
    backgroundColor: theme.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: 6,
  },
  listHeadingRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4 },
  listHeading: { fontSize: 15, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro', letterSpacing: -0.2 },
  listCount: { fontSize: 12, color: theme.textMuted, fontWeight: '500', fontVariant: ['tabular-nums'] },
  savedNote: { fontSize: 12, color: theme.textMuted },
  bookmarkBtn: { padding: 4, borderRadius: 8 },
  emptyBox: { alignItems: 'center', paddingVertical: 28, gap: 10 },
  emptyCat: { width: 76, height: 76 },
  emptyTitle: { fontSize: 14, fontWeight: '500', color: theme.textSecondary, textAlign: 'center', fontFamily: 'Be Vietnam Pro' },
  resetBtn: { backgroundColor: theme.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  resetBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13.5 },
  mapStage: { flex: 1, position: 'relative' },
  mobileSearchFloat: { position: 'absolute', top: 12, left: 12, right: 12, height: 44, borderRadius: 12, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.borderStrong, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 30 },
  mobileSearchInput: { flex: 1, fontSize: 14, color: theme.textPrimary },
  mobilePopupCard: { position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 18, padding: 10, borderWidth: 1, borderColor: theme.border, zIndex: 30, shadowColor: '#161615', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
  mobilePopupImg: { width: 88, height: 74, borderRadius: 8, backgroundColor: theme.surfaceMuted },
  mobilePopupInfo: { flex: 1, gap: 3 },
  mobilePopupTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  mobilePopupTitle: { flex: 1, fontSize: 15, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  mobilePopupMeta: { fontSize: 12.5, color: theme.textSecondary, fontVariant: ['tabular-nums'] },
  mobileDetailBtn: { alignSelf: 'flex-start', backgroundColor: theme.primary, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, marginTop: 2 },
  mobileDetailBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  mobileSheet: { flex: 1, backgroundColor: theme.background },
  mobileProfile: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8, backgroundColor: theme.background },
  mobileProfileCat: { width: 200, height: 74 },
  mobileProfileName: { fontSize: 19, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  mobileProfileSub: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', fontFamily: 'Be Vietnam Pro' },
  mobileProfileHint: { fontSize: 12, color: theme.textMuted, textAlign: 'center', marginTop: 8, fontFamily: 'Be Vietnam Pro' },
  bottomNav: { height: 56, backgroundColor: theme.surface, borderTopWidth: 1, borderTopColor: theme.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  bottomNavBtn: { alignItems: 'center', justifyContent: 'center', gap: 2, flex: 1, height: '100%' },
  bottomNavText: { fontSize: 11, fontWeight: '500', color: theme.textSecondary },
  bottomNavTextActive: { color: theme.primary, fontWeight: '600' },
});
