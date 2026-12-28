import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArrowSquareOut, BookmarkSimple, CaretRight, Check, Clock, Copy, MapPin, NavigationArrow, Play, X } from '@phosphor-icons/react';
import { formatPriceRange, getReviewerCount, type Place } from '../data/mockData';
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
              <Pressable style={styles.iconCircle} onPress={() => onToggleSave(place.id)} accessibilityLabel="Lưu quán">
                <BookmarkSimple
                  size={18}
                  color={isSaved ? theme.primary : theme.textSecondary}
                  weight={isSaved ? 'fill' : 'regular'}
                />
              </Pressable>
              <Pressable style={styles.iconCircle} onPress={onClose} accessibilityLabel="Đóng">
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
                {formatPriceRange(place)}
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
                  <Play size={13} color="#FFFFFF" weight="fill" />
                </View>
                <View style={styles.videoInfo}>
                  <Text style={styles.videoAuthor}>
                    {card.reviewerName} · Đăng {card.postedAt}
                  </Text>
                  <Text style={styles.videoNote}>{card.note}</Text>
                </View>
                <Pressable style={styles.tiktokBtn} onPress={() => openSafeHttpsUrl(card.tiktokUrl)}>
                  <Text style={styles.tiktokBtnText}>Xem TikTok</Text>
                  <ArrowSquareOut size={13} color={theme.primary} weight="bold" />
                </Pressable>
              </View>
            ))}

            <View style={styles.actionsRow}>
              {place.directionsEnabled ? (
                <Pressable style={styles.primaryBtn} onPress={openMaps}>
                  <NavigationArrow size={16} color="#FFFFFF" weight="fill" />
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
                {copied ? <Check size={14} color={theme.success} weight="bold" /> : <Copy size={14} color={theme.textPrimary} />}
                <Text style={styles.secondaryBtnText}>{copied ? 'Đã chép địa chỉ' : 'Chép địa chỉ'}</Text>
              </Pressable>
              {onOpenFullPage && (
                <Pressable style={styles.secondaryBtn} onPress={() => onOpenFullPage(place)}>
                  <Text style={styles.secondaryBtnText}>Xem trang đầy đủ</Text>
                  <CaretRight size={14} color={theme.textPrimary} weight="bold" />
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
  backdrop: { flex: 1, backgroundColor: 'rgba(22, 22, 21, 0.36)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '88%', backgroundColor: theme.surface, borderRadius: 20, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', shadowColor: '#161615', shadowOpacity: 0.16, shadowRadius: 28, shadowOffset: { width: 0, height: 10 } },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
  sheetHeading: { fontSize: 14, fontWeight: '600', color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  topActions: { flexDirection: 'row', gap: 6 },
  iconCircle: { width: 32, height: 32, borderRadius: 999, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  scrollBody: { padding: 16, gap: 10 },
  heroImg: { width: '100%', height: 200, borderRadius: 12, backgroundColor: theme.surfaceMuted },
  title: { fontSize: 20, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro', letterSpacing: -0.3 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  address: { flex: 1, fontSize: 13.5, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statText: { fontSize: 13.5, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro', fontVariant: ['tabular-nums'] },
  hoursRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hoursText: { fontSize: 13.5, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro', fontVariant: ['tabular-nums'] },
  priceWarn: { fontSize: 12.5, color: theme.textMuted, fontFamily: 'Be Vietnam Pro' },
  summary: { fontSize: 14, lineHeight: 20, color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  sectionHeader: { marginTop: 4 },
  sectionTitle: { fontSize: 14.5, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  videoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surfaceMuted, borderRadius: 12, padding: 10 },
  videoPlayBadge: { width: 30, height: 30, borderRadius: 999, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
  videoInfo: { flex: 1, gap: 2 },
  videoAuthor: { fontSize: 13, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
  videoNote: { fontSize: 12, color: theme.textSecondary, fontFamily: 'Be Vietnam Pro' },
  tiktokBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.surface },
  tiktokBtnText: { fontSize: 12, fontWeight: '600', color: theme.primary },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: theme.primary, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 999 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13.5, fontFamily: 'Be Vietnam Pro' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.surfaceMuted, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 999 },
  secondaryBtnText: { color: theme.textPrimary, fontWeight: '600', fontSize: 13, fontFamily: 'Be Vietnam Pro' },
  lockedBox: { backgroundColor: theme.surfaceMuted, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 999 },
  lockedText: { color: theme.warn, fontWeight: '600', fontSize: 13 },
});
