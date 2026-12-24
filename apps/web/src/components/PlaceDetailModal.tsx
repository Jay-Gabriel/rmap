import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bookmark, Check, ChevronRight, Clock, Copy, ExternalLink, MapPin, Navigation, Play, X } from 'lucide-react';
import { formatDistance, formatPriceRange, getReviewerCount, type Place } from '../data/mockData';
import { isSafeHttpsUrl, openSafeHttpsUrl } from '../lib/safeUrl';
import { theme } from '../theme';

interface PlaceDetailModalProps {
  place: Place | null;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (id: string) => void;
  onOpenFullPage?: (place: Place) => void;
}

export function PlaceDetailModal({
  place,
  isSaved,
  onClose,
  onToggleSave,
  onOpenFullPage,
}: PlaceDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [place?.id]);

  if (!place) return null;

  function openMaps() {
    if (!place) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.mapsQuery)}`;
    openSafeHttpsUrl(url);
  }

  async function copyAddress() {
    if (!place || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(place.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      return;
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.topRow}>
            <Text style={styles.sheetHeading}>Hồ sơ chi nhánh</Text>
            <View style={styles.topActions}>
              <Pressable style={styles.iconCircle} onPress={() => onToggleSave(place.id)}>
                <Bookmark
                  size={18}
                  color={isSaved ? theme.primary : theme.textSecondary}
                  fill={isSaved ? theme.primary : 'none'}
                />
              </Pressable>
              <Pressable style={styles.iconCircle} onPress={onClose}>
                <X size={18} color={theme.textPrimary} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Image source={{ uri: place.coverImageUrl }} style={styles.heroImg} />

            <Text style={styles.title}>{place.name}</Text>
            <View style={styles.metaLine}>
              <MapPin size={15} color={theme.textSecondary} />
              <Text style={styles.address}>{place.address}</Text>
            </View>

            <View style={styles.statsRow}>
              <Text style={styles.statText}>
                {formatPriceRange(place)} · {formatDistance(place.distanceMeters)}
              </Text>
              <Text style={styles.statText}>Kiểm tra {place.verifiedAt}</Text>
            </View>

            <View style={styles.hoursRow}>
              <Clock size={14} color={theme.textSecondary} />
              <Text style={styles.hoursText}>
                {place.openingHoursText ?? 'Chưa rõ giờ mở cửa'}
              </Text>
            </View>

            <Text style={styles.priceWarn}>Giá trong clip có thể đã thay đổi theo thời điểm.</Text>
            <Text style={styles.summary}>{place.summaryText}</Text>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Video review TikTok ({place.videoCards.length} video · {getReviewerCount(place)} reviewer)
              </Text>
            </View>

            {place.videoCards.map((card) => (
              <View key={card.id} style={styles.videoRow}>
                <View style={styles.videoPlayBadge}>
                  <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
                </View>
                <View style={styles.videoInfo}>
                  <Text style={styles.videoAuthor}>
                    {card.reviewerName} · Đăng {card.postedAt} · {card.duration}
                  </Text>
                  <Text style={styles.videoNote}>{card.note}</Text>
                </View>
                <Pressable style={styles.tiktokBtn} onPress={() => openSafeHttpsUrl(card.tiktokUrl)}>
                  <Text style={styles.tiktokBtnText}>Xem TikTok</Text>
                  <ExternalLink size={13} color={theme.primary} />
                </Pressable>
              </View>
            ))}

            <View style={styles.actionsRow}>
              {place.directionsEnabled ? (
                <Pressable style={styles.primaryBtn} onPress={openMaps}>
                  <Navigation size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Chỉ đường Google Maps</Text>
                </Pressable>
              ) : (
                <View style={styles.lockedBox}>
                  <Text style={styles.lockedText}>Đang xác minh lại địa chỉ</Text>
                </View>
              )}
              {isSafeHttpsUrl(place.shopeefoodUrl) && (
                <Pressable style={styles.secondaryBtn} onPress={() => openSafeHttpsUrl(place.shopeefoodUrl)}>
                  <Text style={styles.secondaryBtnText}>ShopeeFood</Text>
                </Pressable>
              )}
              <Pressable style={styles.secondaryBtn} onPress={() => void copyAddress()}>
                {copied ? <Check size={14} color="#15803D" /> : <Copy size={14} color={theme.textPrimary} />}
                <Text style={styles.secondaryBtnText}>{copied ? 'Đã chép địa chỉ' : 'Chép địa chỉ'}</Text>
              </Pressable>
              {onOpenFullPage && (
                <Pressable style={styles.secondaryBtn} onPress={() => onOpenFullPage(place)}>
                  <Text style={styles.secondaryBtnText}>Xem trang đầy đủ</Text>
                  <ChevronRight size={14} color={theme.textPrimary} />
                </Pressable>
              )}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(71, 35, 19, 0.36)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 540, maxHeight: '88%', backgroundColor: theme.surface, borderRadius: 24, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', shadowColor: '#5B3014', shadowOpacity: 0.2, shadowRadius: 28, shadowOffset: { width: 0, height: 10 } },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border },
  sheetHeading: { fontSize: 15, fontWeight: '600', color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  topActions: { flexDirection: 'row', gap: 8 },
  iconCircle: { width: 34, height: 34, borderRadius: 999, backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' },
  scrollBody: { padding: 20, gap: 12 },
  heroImg: { width: '100%', height: 210, borderRadius: 16, backgroundColor: theme.background },
  title: { fontSize: 22, fontWeight: '700', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  address: { flex: 1, fontSize: 14, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statText: { fontSize: 14, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  hoursRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hoursText: { fontSize: 14, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  priceWarn: { fontSize: 12, color: theme.warn, backgroundColor: '#FFF4E2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  summary: { fontSize: 14, lineHeight: 21, color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  sectionHeader: { marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  videoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.background, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: theme.border },
  videoPlayBadge: { width: 32, height: 32, borderRadius: 999, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
  videoInfo: { flex: 1, gap: 2 },
  videoAuthor: { fontSize: 13, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  videoNote: { fontSize: 12, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  tiktokBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
  tiktokBtnText: { fontSize: 12, fontWeight: '600', color: theme.primary },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 16 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14, fontFamily: 'Be Vietnam Pro' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16 },
  secondaryBtnText: { color: theme.textPrimary, fontWeight: '600', fontSize: 13, fontFamily: 'Be Vietnam Pro' },
  lockedBox: { backgroundColor: '#FFF4E2', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14 },
  lockedText: { color: theme.warn, fontWeight: '600', fontSize: 13 },
});
