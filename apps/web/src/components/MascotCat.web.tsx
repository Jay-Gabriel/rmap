import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';

const TIPS = [
  'Bấm ghim để xem video review đúng chi nhánh!',
  'Gõ món không dấu như "ca phe" vẫn tìm ra nhé.',
  'Lưu quán vào Đã lưu để cuối tuần đi ăn!',
];

interface MascotCatProps {
  selectedPlaceName?: string | null;
}

export function MascotCat({ selectedPlaceName }: MascotCatProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const riveRef = useRef<{ cleanup: () => void; play: () => void; stateMachineInputs: (name: string) => unknown[] } | null>(null);
  const [tipIndex, setTipIndex] = useState(0);
  const [showTip, setShowTip] = useState(false);

  useEffect(() => {
    let active = true;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    async function loadRive() {
      try {
        const { Rive } = await import('@rive-app/canvas');
        if (!active || !canvasRef.current) return;

        const instance = new Rive({
          src: '/riv/blinking-cat.riv',
          canvas: canvasRef.current,
          autoplay: !prefersReduced,
          onLoad: () => {
            if (!active) return;
            instance.resizeDrawingSurfaceToCanvas();
            const smNames = instance.stateMachineNames;
            if (smNames && smNames.length > 0 && !prefersReduced) {
              instance.play(smNames[0]);
            }
          },
        });
        riveRef.current = instance as unknown as typeof riveRef.current;
      } catch {
        riveRef.current = null;
      }
    }

    void loadRive();
    return () => {
      active = false;
      riveRef.current?.cleanup();
      riveRef.current = null;
    };
  }, []);

  function handlePoke() {
    setTipIndex((i) => (i + 1) % TIPS.length);
    setShowTip((v) => !v);
    riveRef.current?.play();
  }

  const bubbleText = selectedPlaceName
    ? `Đang xem ${selectedPlaceName}`
    : TIPS[tipIndex];

  return (
    <View style={styles.wrap}>
      {showTip && (
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{bubbleText}</Text>
        </View>
      )}
      <Pressable style={styles.catCircle} onPress={handlePoke} accessibilityLabel="Linh vật RMap">
        <canvas ref={canvasRef} width={84} height={84} style={{ width: 72, height: 72, display: 'block' }} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 18, bottom: 20, flexDirection: 'row', alignItems: 'flex-end', gap: 10, zIndex: 25, pointerEvents: 'box-none' },
  catCircle: { width: 76, height: 76, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 2, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowColor: '#5B3014', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  bubble: { maxWidth: 220, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, shadowColor: '#5B3014', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  bubbleText: { fontSize: 12, fontWeight: '500', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
});
