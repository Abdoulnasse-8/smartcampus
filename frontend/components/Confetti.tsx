'use client';

import { useMemo } from 'react';

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#38bdf8'];

/** Explosion de confettis 100 % CSS. Changer `burst` (nombre) relance l'animation. */
export default function Confetti({ burst }: { burst: number }) {
  const pieces = useMemo(
    () =>
      burst === 0
        ? []
        : Array.from({ length: 42 }, (_, i) => {
            const angle = (Math.PI * 2 * i) / 42 + Math.random() * 0.4;
            const dist = 120 + Math.random() * 220;
            return {
              i,
              dx: Math.cos(angle) * dist,
              dy: Math.sin(angle) * dist - 80,
              rot: Math.random() * 720 - 360,
              color: COLORS[i % COLORS.length],
              w: 6 + Math.random() * 6,
              delay: Math.random() * 0.08,
            };
          }),
    [burst]
  );
  if (!pieces.length) return null;
  return (
    <div key={burst} className="pointer-events-none fixed left-1/2 top-1/3 z-[90]" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.i}
          className="absolute block rounded-[2px]"
          style={{
            width: p.w, height: p.w * 0.45, background: p.color,
            ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px`, ['--rot' as string]: `${p.rot}deg`,
            animation: `confetti 1.2s cubic-bezier(0.15, 0.7, 0.3, 1) ${p.delay}s both`,
          }}
        />
      ))}
    </div>
  );
}
