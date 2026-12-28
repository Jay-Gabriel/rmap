import { useEffect, useMemo, useState, type CSSProperties } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const PALETTES: [string, string, string, string][] = [
  ['#C8372D', '#F25433', '#F99D5B', '#FDE28A'],
  ['#B84A39', '#E67148', '#F6AE72', '#FCE8C8'],
  ['#3B6E52', '#649D66', '#A8CC86', '#E5F0B8'],
  ['#A63C49', '#E06458', '#F59F7E', '#FFE0B5'],
  ['#8F4F24', '#D97B38', '#F2B263', '#FCE6A4'],
];

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface DitherAvatarProps {
  seed: string;
  src?: string | null;
  size?: number;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

export function DitherAvatar({ seed, src, size = 40, alt = '', className, style }: DitherAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cells = useMemo(() => {
    const h = hashSeed(seed || 'rmap');
    const palette = PALETTES[h % PALETTES.length];
    const grid = 12;
    const angle = ((h >>> 4) % 4) * (Math.PI / 2) + ((h >>> 8) % 2 ? 0.35 : -0.2);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const items: { x: number; y: number; fill: string }[] = [];
    for (let y = 0; y < grid; y += 1) {
      for (let x = 0; x < grid; x += 1) {
        const nx = (x + 0.5) / grid - 0.5;
        const ny = (y + 0.5) / grid - 0.5;
        const grad = Math.min(1, Math.max(0, 0.5 + (nx * cos + ny * sin) * 1.15));
        const scaled = grad * (palette.length - 1);
        const idx = Math.floor(scaled);
        const frac = scaled - idx;
        const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
        const pick = Math.min(palette.length - 1, idx + (frac > threshold ? 1 : 0));
        items.push({ x, y, fill: palette[pick] });
      }
    }
    return items;
  }, [seed]);

  const wrapStyle: CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    overflow: 'hidden',
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3EEE7',
    ...style,
  };

  if (src && !failed) {
    return (
      <span className={className} style={wrapStyle}>
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </span>
    );
  }

  return (
    <span className={className} style={wrapStyle} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
      <svg viewBox="0 0 12 12" width={size} height={size} shapeRendering="crispEdges" style={{ display: 'block', width: '100%', height: '100%' }}>
        {cells.map((c) => (
          <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width="1.04" height="1.04" fill={c.fill} />
        ))}
      </svg>
    </span>
  );
}
