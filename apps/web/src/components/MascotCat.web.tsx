import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';

const TIPS = [
  'Meo~ Bấm ghim để xem video review đúng chi nhánh!',
  'Gõ món không dấu như "ca phe" vẫn tìm ra nhé.',
  'Lưu quán vào Đã lưu để cuối tuần đi ăn!',
  'Đói bụng chưa? Để mình dẫn đường cho!',
];

const WAYPOINTS = [24, 150, 290, 420, 210, 80];
const catPawsImg = require('../../assets/chibi/cat-paws.png');

interface MascotCatProps {
  selectedPlaceName?: string | null;
}

export function MascotCat({ selectedPlaceName }: MascotCatProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const riveRef = useRef<{ cleanup: () => void; play: () => void } | null>(null);

  const [posX, setPosX] = useState(24);
  const [facingLeft, setFacingLeft] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [walking, setWalking] = useState(false);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const stepRef = useRef(0);
  const tipRef = useRef(0);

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

    if (prefersReduced) {
      return () => {
        active = false;
        riveRef.current?.cleanup();
      };
    }

    const wanderTimer = window.setInterval(() => {
      stepRef.current = (stepRef.current + 1) % WAYPOINTS.length;
      const nextX = WAYPOINTS[stepRef.current];
      setPosX((prevX) => {
        setFacingLeft(nextX < prevX);
        return nextX;
      });
      setWalking(true);
      window.setTimeout(() => setWalking(false), 1600);
    }, 6200);

    return () => {
      active = false;
      window.clearInterval(wanderTimer);
      riveRef.current?.cleanup();
      riveRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!selectedPlaceName) return;
    stepRef.current = (stepRef.current + 1) % WAYPOINTS.length;
    const targetX = WAYPOINTS[stepRef.current];
    setPosX((prevX) => {
      setFacingLeft(targetX < prevX);
      return targetX;
    });
    setWalking(true);
    setBubbleText(`Đi thử ${selectedPlaceName} nha?`);
    const t1 = window.setTimeout(() => setWalking(false), 1500);
    const t2 = window.setTimeout(() => setBubbleText(null), 3600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [selectedPlaceName]);

  function handlePoke() {
    setJumping(true);
    tipRef.current = (tipRef.current + 1) % TIPS.length;
    setBubbleText(TIPS[tipRef.current]);
    riveRef.current?.play();
    window.setTimeout(() => setJumping(false), 420);
    window.setTimeout(() => setBubbleText(null), 3800);
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        bottom: 18,
        zIndex: 25,
        pointerEvents: 'none',
        transform: `translateX(${posX}px)`,
        transition: 'transform 1.6s cubic-bezier(0.37, 0, 0.63, 1)',
      }}
    >
      <View style={styles.anchor}>
        {bubbleText && (
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>{bubbleText}</Text>
          </View>
        )}
        <View style={[styles.petRow, facingLeft && styles.petRowReverse]}>
          {walking && (
            <Image
              source={catPawsImg}
              style={styles.paws}
              resizeMode="contain"
            />
          )}
          <div
            style={{
              pointerEvents: 'auto',
              transform: `translateY(${jumping ? -16 : walking ? -4 : 0}px) scaleX(${facingLeft ? -1 : 1})`,
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <Pressable style={styles.catCircle} onPress={handlePoke} accessibilityLabel="Linh vật RMap">
              <canvas ref={canvasRef} width={84} height={84} style={{ width: 72, height: 72, display: 'block' }} />
            </Pressable>
          </div>
        </View>
      </View>
    </div>
  );
}

const styles = StyleSheet.create({
  anchor: { alignItems: 'flex-start', gap: 8 },
  petRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  petRowReverse: { flexDirection: 'row-reverse' },
  catCircle: { width: 76, height: 76, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 2, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowColor: '#5B3014', shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  paws: { width: 32, height: 32, opacity: 0.72, marginBottom: 4 },
  bubble: { maxWidth: 230, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, shadowColor: '#5B3014', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  bubbleText: { fontSize: 12, fontWeight: '600', color: theme.textPrimary, fontFamily: 'Be Vietnam Pro' },
});
