import {useMemo, type CSSProperties} from 'react';
import {Stack} from '@astryxdesign/core/Stack';

const colors = ['#351ECA', '#7560F0', '#B7AAF8', '#FFC94D', '#1ABA8C', '#FF8FB1'];

/** A short burst of confetti for big moments. Purely decorative. */
export function Confetti({count = 60}: {count?: number}) {
  const pieces = useMemo(
    () =>
      Array.from({length: count}, (_, i) => ({
        left: Math.random() * 100,
        size: 6 + Math.random() * 8,
        color: colors[i % colors.length],
        isRound: i % 3 === 0,
        drift: (Math.random() - 0.5) * 160,
        spin: (Math.random() - 0.5) * 1080,
        dur: 1.6 + Math.random() * 1.4,
        delay: Math.random() * 0.5,
      })),
    [count],
  );
  return (
    <Stack className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <svg
          key={i}
          className="confetti-piece"
          width={p.size}
          height={p.isRound ? p.size : p.size * 0.5}
          style={{left: `${p.left}%`, '--drift': `${p.drift}px`, '--spin': `${p.spin}deg`, '--dur': `${p.dur}s`, '--delay': `${p.delay}s`} as CSSProperties}
        >
          {p.isRound ? <circle cx="50%" cy="50%" r="50%" fill={p.color} /> : <rect width="100%" height="100%" rx="2" fill={p.color} />}
        </svg>
      ))}
    </Stack>
  );
}
