import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ArrowLeft, ArrowUpRight, CaretDown, CaretUp, Cube } from '@phosphor-icons/react';
import { ResearchStage3D } from '../src/components/ResearchStage3D.web';
import { CHANNEL_GAP, HIGHLIGHT_FACTS, RESEARCH_TABS, type ResearchTabId } from '../src/data/mentorResearch';
import { openSafeHttpsUrl } from '../src/lib/safeUrl';
import { injectRmapGlobalStyles } from '../src/styles/rmapWebCss';
import { theme } from '../src/theme';

const rmapLogo = require('../assets/chibi/rmap-logo.png');

export default function ResearchScreen() {
  const isCompact = useWindowDimensions().width < 960;
  const [tabId, setTabId] = useState<ResearchTabId>('gap');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  useEffect(() => {
    injectRmapGlobalStyles();
    if (typeof document !== 'undefined') document.title = 'RMap — Số liệu hành vi chọn quán';
  }, []);

  const tab = RESEARCH_TABS.find((t) => t.id === tabId) ?? RESEARCH_TABS[0];
  const active = tab.metrics[selectedIdx] ?? tab.metrics[0];

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.container, isCompact && s.compactPad]}>
      <View style={s.header}>
        <View style={s.rowGap12}>
          <Image source={rmapLogo} resizeMode="contain" style={s.logo} accessibilityLabel="RMap" />
          <Text style={[s.title, isCompact && { fontSize: 16 }]}>Bằng chứng hành vi chọn quán</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/')} style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.88 }]}
          // @ts-expect-error web className supported by react-native-web
          className="rmap-btn-surface">
          <ArrowLeft size={15} weight="bold" color={theme.textPrimary} />
          <Text style={s.txt13Bold}>Về bản đồ</Text>
        </Pressable>
      </View>

      <View style={s.thesisBar}>
        <Text style={s.body13}><Text style={s.txt13Bold}>Trả lời trực diện: </Text>Người dùng ưu tiên đúng tiêu chí trước, tối ưu thời gian chỉ có nghĩa khi cắt vòng lặp TikTok ↔ Google Maps cho bữa đi nhóm đã có khu vực hẹn.</Text>
      </View>

      <View style={[s.tabsTrack, isCompact && { width: '100%' }]}>
        {RESEARCH_TABS.map((item) => {
          const on = item.id === tab.id;
          return (
            <Pressable key={item.id} onPress={() => { setTabId(item.id); setSelectedIdx(0); }} style={[s.tabPill, isCompact && s.tabPillSm, on && s.tabPillOn]}>
              <Text style={[s.tabTxt, isCompact && { fontSize: 12.5 }, on && s.tabTxtOn]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[s.mainGrid, isCompact && s.col]}>
        <View style={[s.stageCard, !isCompact && { flex: 1.15 }]}>
          <ResearchStage3D metrics={tab.metrics} selectedIndex={selectedIdx} onSelect={setSelectedIdx} sameSamplePair={tab.sameSamplePair} height={isCompact ? 300 : 450} compact={isCompact} />
          <View style={s.stageBar}>
            <View style={s.stageSel}>
              <View style={s.dot} />
              <Text style={s.num15}>{active.displayValue}</Text>
              <Text style={s.stageLbl} numberOfLines={1}>{isCompact ? active.shortLabel : active.label}</Text>
            </View>
            <View style={s.hintRow}><Cube size={14} color={theme.textMuted} /><Text style={s.muted12}>{isCompact ? 'Kéo xoay' : 'Kéo xoay · Chạm cột'}</Text></View>
          </View>
        </View>

        <View style={[s.card, { gap: 12 }, !isCompact ? { flex: 1 } : { padding: 18 }]}>
          <Text style={[s.headline, isCompact && { fontSize: 19, lineHeight: 26 }]}>{tab.headline}</Text>
          <Text style={s.body14}>{tab.summary}</Text>
          <View style={s.axisRow}><Text style={s.axisTxt}>0%</Text><Text style={s.axisTxt}>50%</Text><Text style={s.axisTxt}>100%</Text></View>
          <View style={{ gap: 8 }}>
            {tab.metrics.map((m, idx) => {
              const on = idx === selectedIdx;
              return (
                <Pressable key={m.id} onPress={() => setSelectedIdx(idx)} style={[s.barRow, on && s.barRowOn]}>
                  <View style={s.between}>
                    <Text style={[s.txt13Bold, { flex: 1 }]}>{m.label} <Text style={s.muted12}>({m.tag})</Text></Text>
                    <Text style={[s.num15, { color: on ? theme.primary : theme.textPrimary }]}>{m.displayValue}</Text>
                  </View>
                  <View style={s.barTrack}><View style={s.midTick} /><View style={[s.barFill, { width: `${Math.min(100, m.value)}%`, backgroundColor: on ? theme.primary : '#B8B0A3' }]} /></View>
                  <Text style={s.note12}>{m.explanation}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable onPress={() => setSourcesOpen((v) => !v)} style={[s.between, { paddingTop: 6 }]}>
            <Text style={s.toggleTxt}>Nguồn nghiên cứu & giới hạn suy diễn</Text>
            {sourcesOpen ? <CaretUp size={15} color={theme.textSecondary} /> : <CaretDown size={15} color={theme.textSecondary} />}
          </Pressable>
          {sourcesOpen && (
            <View style={{ gap: 8, paddingTop: 4 }}>
              {tab.metrics.map((m) => (
                <Pressable key={m.id} onPress={() => openSafeHttpsUrl(m.url)} style={s.srcRow}>
                  <View style={{ flex: 1, gap: 2 }}><Text style={s.srcName}>{m.source} · {m.scope}</Text><Text style={s.muted12}>{m.caveat}</Text></View>
                  <ArrowUpRight size={15} color={theme.textMuted} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>

      <View style={[s.rowGap16, isCompact && s.col]}>
        {HIGHLIGHT_FACTS.map((f) => (
          <Pressable key={f.title} onPress={() => openSafeHttpsUrl(f.url)} style={[s.factCard, !isCompact && { flex: 1 }]}>
            <Text style={s.factVal}>{f.value}</Text><Text style={s.factTitle}>{f.title}</Text><Text style={[s.body13, !isCompact && { flex: 1 }]}>{f.note}</Text>
            <View style={[s.between, { paddingTop: 6 }]}><Text style={s.muted12}>{f.source}</Text><ArrowUpRight size={14} color={theme.textMuted} /></View>
          </Pressable>
        ))}
      </View>

      <View style={[s.card, { flexDirection: 'row', gap: 20, padding: 22 }, isCompact && s.col]}>
        {CHANNEL_GAP.map((item) => (<View key={item.title} style={[!isCompact && { flex: 1 }, { gap: 6 }]}><Text style={s.icpTitle}>{item.title}</Text><Text style={s.body13}>{item.body}</Text></View>))}
      </View>
    </ScrollView>
  );
}

const F = 'Be Vietnam Pro', row = { flexDirection: 'row' as const, alignItems: 'center' as const };
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.background },
  container: { width: '100%', maxWidth: 1320, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40, gap: 16 },
  compactPad: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 36 },
  header: { ...row, justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  thesisBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8, backgroundColor: theme.surface, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 },
  rowGap12: { ...row, gap: 12 }, rowGap16: { flexDirection: 'row', gap: 16 }, between: { ...row, justifyContent: 'space-between', gap: 10 },
  logo: { width: 74, height: 26 }, title: { fontFamily: F, fontSize: 18, fontWeight: '600', color: theme.textPrimary, letterSpacing: -0.2 },
  backBtn: { ...row, gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 10 },
  tabsTrack: { alignSelf: 'flex-start', flexDirection: 'row', flexWrap: 'wrap', backgroundColor: theme.surfaceMuted, padding: 4, borderRadius: 14, gap: 4 },
  tabPill: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10 }, tabPillSm: { paddingHorizontal: 11, paddingVertical: 8 }, tabPillOn: { backgroundColor: theme.surface },
  tabTxt: { fontFamily: F, fontSize: 13.5, fontWeight: '500', color: theme.textSecondary }, tabTxtOn: { color: theme.textPrimary, fontWeight: '600' },
  mainGrid: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' }, col: { flexDirection: 'column', alignItems: 'stretch' },
  stageCard: { backgroundColor: '#F6F2EA', borderRadius: 20, padding: 4 },
  stageBar: { ...row, justifyContent: 'space-between', gap: 10, backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, marginTop: 4 },
  stageSel: { ...row, flex: 1, gap: 8, minWidth: 0 }, dot: { width: 9, height: 9, borderRadius: 999, backgroundColor: theme.primary },
  stageLbl: { flex: 1, fontFamily: F, fontSize: 13.5, color: theme.textSecondary }, hintRow: { ...row, gap: 5 },
  card: { backgroundColor: theme.surface, borderRadius: 20, padding: 24 },
  headline: { fontFamily: F, fontSize: 21, lineHeight: 28, fontWeight: '700', color: theme.textPrimary, letterSpacing: -0.3 },
  body14: { fontFamily: F, fontSize: 14, lineHeight: 21, color: theme.textSecondary }, body13: { fontFamily: F, fontSize: 13.5, lineHeight: 20, color: theme.textSecondary },
  txt13Bold: { fontFamily: F, fontSize: 13.5, fontWeight: '600', color: theme.textPrimary },
  num15: { fontFamily: F, fontSize: 15, fontWeight: '700', color: theme.textPrimary, fontVariant: ['tabular-nums'] },
  note12: { fontFamily: F, fontSize: 12.5, lineHeight: 18, color: theme.textSecondary }, muted12: { fontFamily: F, fontSize: 12, lineHeight: 17, color: theme.textMuted },
  axisRow: { ...row, justifyContent: 'space-between', paddingHorizontal: 12, marginTop: 2 }, axisTxt: { fontFamily: F, fontSize: 11, color: theme.textMuted, fontVariant: ['tabular-nums'] },
  barRow: { padding: 12, borderRadius: 12, gap: 6, backgroundColor: theme.background }, barRowOn: { backgroundColor: theme.surfaceSelected },
  barTrack: { position: 'relative', height: 8, borderRadius: 999, backgroundColor: '#EAE3D8', overflow: 'hidden' },
  midTick: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(22,22,21,0.12)' }, barFill: { height: '100%', borderRadius: 999 },
  toggleTxt: { fontFamily: F, fontSize: 13, fontWeight: '600', color: theme.textSecondary },
  srcRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, padding: 10, borderRadius: 10, backgroundColor: theme.background },
  srcName: { fontFamily: F, fontSize: 12.5, fontWeight: '600', color: theme.textPrimary },
  factCard: { backgroundColor: theme.surface, borderRadius: 18, padding: 20, gap: 8 },
  factVal: { fontFamily: F, fontSize: 28, fontWeight: '700', color: theme.textPrimary, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  factTitle: { fontFamily: F, fontSize: 14.5, fontWeight: '600', color: theme.textPrimary }, icpTitle: { fontFamily: F, fontSize: 14, fontWeight: '700', color: theme.textPrimary },
});
