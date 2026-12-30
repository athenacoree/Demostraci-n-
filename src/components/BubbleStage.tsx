import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BubblePhysicsMode, OfferingItem } from '../types/template';

interface BubbleNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

interface BubbleStageProps {
  offerings: OfferingItem[];
  physicsMode: BubblePhysicsMode;
  photoFilter: string;
  onSelectOffering: (offering: OfferingItem) => void;
}

function getBaseRadius(size: OfferingItem['bubbleSize'], stageWidth: number): number {
  const scale = stageWidth < 400 ? 0.62 : stageWidth < 560 ? 0.72 : stageWidth < 760 ? 0.84 : 1;
  if (size === 'lg') return 84 * scale;
  if (size === 'md') return 68 * scale;
  return 55 * scale;
}

export const BubbleStage: React.FC<BubbleStageProps> = ({
  offerings,
  physicsMode,
  photoFilter,
  onSelectOffering,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const bubbleElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const nodesRef = useRef<BubbleNode[]>([]);
  const rafRef = useRef<number | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const pointerRef = useRef<{
    active: boolean;
    x: number;
    y: number;
  }>({ active: false, x: 0, y: 0 });

  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [stageReady, setStageReady] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Show fewer, calmer bubbles on narrow phones so they stay elegant and spacious
  const visibleOfferings = useMemo(() => {
    const cap = isMobile ? 4 : 6;
    return offerings.slice(0, cap);
  }, [offerings, isMobile]);

  const initLayout = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const width = el.clientWidth || 600;
    const height = el.clientHeight || 420;
    const cx = width / 2;
    const cy = height / 2;

    const count = visibleOfferings.length;
    const existingMap = new Map(nodesRef.current.map((n) => [n.id, n]));

    nodesRef.current = visibleOfferings.map((item, idx) => {
      const r = getBaseRadius(item.bubbleSize, width);
      const existing = existingMap.get(item.id);
      if (existing) {
        return {
          ...existing,
          r,
          x: Math.max(r + 14, Math.min(width - r - 14, existing.x)),
          y: Math.max(r + 14, Math.min(height - r - 14, existing.y)),
        };
      }
      const angle = (idx / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 3;
      const spreadX = Math.min(width * 0.3, 185);
      const spreadY = Math.min(height * 0.27, 130);
      return {
        id: item.id,
        x: cx + Math.cos(angle) * spreadX * (idx % 2 === 0 ? 0.96 : 0.72),
        y: cy + Math.sin(angle) * spreadY * (idx % 2 === 0 ? 0.86 : 1.02),
        vx: (idx % 2 === 0 ? 0.3 : -0.3),
        vy: (idx % 3 === 0 ? -0.25 : 0.25),
        r,
        phase: idx * 1.25,
      };
    });

    nodesRef.current.forEach((node) => {
      const dom = bubbleElsRef.current[node.id];
      if (dom) {
        dom.style.width = `${node.r * 2}px`;
        dom.style.height = `${node.r * 2}px`;
        dom.style.transform = `translate3d(${node.x - node.r}px, ${node.y - node.r}px, 0)`;
      }
    });
    setStageReady(true);
  }, [visibleOfferings]);

  useEffect(() => {
    initLayout();
    window.addEventListener('resize', initLayout);
    return () => window.removeEventListener('resize', initLayout);
  }, [initLayout]);

  // Pause animation loop when hero is scrolled out of view for better performance & battery
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let t = 0;

    const tick = () => {
      const stage = stageRef.current;
      if (!stage || !isVisibleRef.current) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const width = stage.clientWidth || 600;
      const height = stage.clientHeight || 420;
      const cx = width / 2;
      const cy = height / 2;
      const nodes = nodesRef.current;
      const ptr = pointerRef.current;
      t += 0.011;

      if (!prefersReduced) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];

          if (physicsMode === 'gravity') {
            n.vy += 0.14;
            n.vx += (cx - n.x) * 0.00025;
            n.vx *= 0.99;
            n.vy *= 0.992;
          } else if (physicsMode === 'orbit') {
            const angle = t * 0.28 + (i / Math.max(nodes.length, 1)) * Math.PI * 2;
            const ringX = Math.min(width * 0.31, 192) * (i % 2 === 0 ? 1 : 0.72);
            const ringY = Math.min(height * 0.28, 134) * (i % 2 === 0 ? 0.9 : 1.05);
            n.vx += (cx + Math.cos(angle) * ringX - n.x) * 0.009;
            n.vy += (cy + Math.sin(angle) * ringY - n.y) * 0.009;
            n.vx *= 0.9;
            n.vy *= 0.9;
          } else {
            // Natural buoyant calm float
            const swayX = Math.sin(t * 0.65 + n.phase) * 0.018;
            const swayY = Math.cos(t * 0.78 + n.phase * 1.15) * 0.022;
            n.vx += (cx - n.x) * 0.0012 + swayX;
            n.vy += (cy - n.y) * 0.0014 + swayY;
            n.vx *= 0.972;
            n.vy *= 0.972;
          }

          // Gentle hover repulsion (non-blocking, smooth tactile response)
          if (ptr.active) {
            const dx = n.x - ptr.x;
            const dy = n.y - ptr.y;
            const dist = Math.hypot(dx, dy);
            const repulseRadius = n.r + 64;
            if (dist > 0 && dist < repulseRadius) {
              const force = ((repulseRadius - dist) / repulseRadius) * 0.26;
              n.vx += (dx / dist) * force;
              n.vy += (dy / dist) * force;
            }
          }

          n.x += n.vx;
          n.y += n.vy;

          const pad = 16;
          if (n.x - n.r < pad) {
            n.x = pad + n.r;
            n.vx = Math.abs(n.vx) * 0.62;
          } else if (n.x + n.r > width - pad) {
            n.x = width - pad - n.r;
            n.vx = -Math.abs(n.vx) * 0.62;
          }

          if (n.y - n.r < pad) {
            n.y = pad + n.r;
            n.vy = Math.abs(n.vy) * 0.62;
          } else if (n.y + n.r > height - pad) {
            n.y = height - pad - n.r;
            n.vy = -Math.abs(n.vy) * 0.54;
          }
        }

        // Smooth non-overlapping collision separation
        const gap = isMobile ? 12 : 16;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
              const a = nodes[i];
              const b = nodes[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy) || 0.001;
              const minDist = a.r + b.r + gap;
              if (dist < minDist) {
                const overlap = (minDist - dist) * 0.5;
                const nx = dx / dist;
                const ny = dy / dist;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  const impulse = -vn * 0.48;
                  a.vx -= impulse * nx;
                  a.vy -= impulse * ny;
                  b.vx += impulse * nx;
                  b.vy += impulse * ny;
                }
              }
            }
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const dom = bubbleElsRef.current[n.id];
        if (dom) {
          dom.style.width = `${n.r * 2}px`;
          dom.style.height = `${n.r * 2}px`;
          dom.style.transform = `translate3d(${(n.x - n.r).toFixed(2)}px, ${(n.y - n.r).toFixed(2)}px, 0)`;
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [physicsMode, isMobile]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // Never fight vertical touch scrolling
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerRef.current = {
      active: true,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
      aria-label="Muestra fotográfica interactiva"
      className="relative h-[320px] w-full overflow-hidden rounded-[32px] sm:h-[440px] lg:h-[500px]"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface) 40%, transparent)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-soft)',
        backdropFilter: 'blur(22px)',
        WebkitBackdropFilter: 'blur(22px)',
        touchAction: 'pan-y',
      }}
    >
      {visibleOfferings.map((item) => {
        const isHovered = hoveredId === item.id;
        const imgFailed = failedImages[item.id];
        return (
          <button
            key={item.id}
            type="button"
            ref={(el) => {
              bubbleElsRef.current[item.id] = el;
            }}
            aria-label={`${item.title} · ${item.priceLabel}`}
            onClick={() => onSelectOffering(item)}
            onMouseEnter={() => setHoveredId(item.id)}
            onMouseLeave={() => setHoveredId(null)}
            onFocus={() => setHoveredId(item.id)}
            onBlur={() => setHoveredId(null)}
            className={`group absolute top-0 left-0 cursor-pointer overflow-hidden rounded-full transition-opacity duration-500 ${
              stageReady ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              border: `2px solid ${isHovered ? 'var(--accent)' : 'var(--bubble-rim)'}`,
              boxShadow: isHovered
                ? '0 22px 46px -12px rgba(0, 0, 0, 0.25), inset 0 1px 1px rgba(255,255,255,0.65)'
                : '0 14px 32px -12px rgba(0, 0, 0, 0.16), inset 0 1px 1px rgba(255,255,255,0.5)',
              backgroundColor: item.fallbackColor,
              zIndex: isHovered ? 20 : 10,
              willChange: 'transform',
            }}
          >
            {!imgFailed ? (
              <img
                src={item.imageUrl}
                alt={item.imageAlt}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                }
                className="pointer-events-none h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                style={{ filter: photoFilter }}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-3 text-center text-white">
                <span className="font-display text-xs font-medium">{item.title}</span>
              </div>
            )}

            {/* Gentle glass rim specular sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  'radial-gradient(circle at 28% 22%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 36%, rgba(0,0,0,0.06) 100%)',
              }}
            />

            {/* Measured caption on hover/focus */}
            <div
              className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-end bg-gradient-to-t from-black/78 via-black/24 to-transparent px-3 pb-3.5 text-center transition-opacity duration-200 ${
                isHovered ? 'opacity-100' : 'opacity-0 group-focus-visible:opacity-100'
              }`}
            >
              <span className="max-w-[90%] truncate text-[11px] font-semibold text-white">
                {item.title}
              </span>
              <span className="font-mono-tabular text-[11px] text-white/85">
                {item.priceLabel}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};
