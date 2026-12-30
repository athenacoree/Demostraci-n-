import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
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
  activeOfferingId: string | null;
  onModeChange: (mode: BubblePhysicsMode) => void;
  onHoverOffering: (offering: OfferingItem) => void;
  onSelectOffering: (offering: OfferingItem) => void;
}

function getBaseRadius(size: OfferingItem['bubbleSize'], stageWidth: number): number {
  const scale = stageWidth < 460 ? 0.68 : stageWidth < 680 ? 0.84 : 1;
  if (size === 'lg') return 86 * scale;
  if (size === 'md') return 71 * scale;
  return 58 * scale;
}

export const BubbleStage: React.FC<BubbleStageProps> = ({
  offerings,
  physicsMode,
  activeOfferingId,
  onModeChange,
  onHoverOffering,
  onSelectOffering,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const bubbleElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const nodesRef = useRef<BubbleNode[]>([]);
  const rafRef = useRef<number | null>(null);
  const modeRef = useRef<BubblePhysicsMode>(physicsMode);
  const pointerRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    dragId: string | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    moved: boolean;
  }>({
    active: false,
    x: 0,
    y: 0,
    dragId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    moved: false,
  });

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [stageReady, setStageReady] = useState(false);

  useEffect(() => {
    modeRef.current = physicsMode;
    // Give gentle vertical impulse when switching to gravity mode
    if (physicsMode === 'gravity') {
      nodesRef.current.forEach((n, idx) => {
        n.vy -= 1.2 + (idx % 3) * 0.6;
        n.vx += (idx % 2 === 0 ? 1 : -1) * 0.9;
      });
    } else if (physicsMode === 'float') {
      nodesRef.current.forEach((n, idx) => {
        n.vy -= 2.4 + (idx % 2) * 0.8;
      });
    }
  }, [physicsMode]);

  const initLayout = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const width = el.clientWidth || 640;
    const height = el.clientHeight || 500;
    const cx = width / 2;
    const cy = height / 2;

    const count = offerings.length;
    const existingMap = new Map(nodesRef.current.map((n) => [n.id, n]));

    nodesRef.current = offerings.map((item, idx) => {
      const r = getBaseRadius(item.bubbleSize, width);
      const existing = existingMap.get(item.id);
      if (existing) {
        return {
          ...existing,
          r,
          x: Math.max(r + 12, Math.min(width - r - 12, existing.x)),
          y: Math.max(r + 12, Math.min(height - r - 12, existing.y)),
        };
      }
      const angle = (idx / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 3;
      const spreadX = Math.min(width * 0.31, 195);
      const spreadY = Math.min(height * 0.28, 138);
      return {
        id: item.id,
        x: cx + Math.cos(angle) * spreadX * (idx % 2 === 0 ? 0.95 : 0.72),
        y: cy + Math.sin(angle) * spreadY * (idx % 2 === 0 ? 0.86 : 1.0),
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        r,
        phase: idx * 1.15,
      };
    });

    // Apply initial node transforms synchronously so nothing stacks at (0,0)
    nodesRef.current.forEach((node) => {
      const dom = bubbleElsRef.current[node.id];
      if (dom) {
        dom.style.width = `${node.r * 2}px`;
        dom.style.height = `${node.r * 2}px`;
        dom.style.transform = `translate3d(${node.x - node.r}px, ${node.y - node.r}px, 0)`;
      }
    });
    setStageReady(true);
  }, [offerings]);

  useEffect(() => {
    initLayout();
    const onResize = () => initLayout();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [initLayout]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let t = 0;

    const tick = () => {
      const stage = stageRef.current;
      if (!stage) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const width = stage.clientWidth || 640;
      const height = stage.clientHeight || 500;
      const cx = width / 2;
      const cy = height / 2;
      const nodes = nodesRef.current;
      const mode = modeRef.current;
      const ptr = pointerRef.current;
      t += 0.014;

      if (!prefersReduced) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (ptr.dragId === n.id) continue;

          if (mode === 'gravity') {
            n.vy += 0.28;
            // Gentle horizontal centering drift
            n.vx += (cx - n.x) * 0.00028;
            n.vx *= 0.992;
            n.vy *= 0.994;
          } else if (mode === 'orbit') {
            const angle = t * 0.36 + (i / Math.max(nodes.length, 1)) * Math.PI * 2;
            const ringX = Math.min(width * 0.33, 210) * (i % 2 === 0 ? 1 : 0.72);
            const ringY = Math.min(height * 0.3, 148) * (i % 2 === 0 ? 0.9 : 1.05);
            const targetX = cx + Math.cos(angle) * ringX;
            const targetY = cy + Math.sin(angle) * ringY;
            n.vx += (targetX - n.x) * 0.012;
            n.vy += (targetY - n.y) * 0.012;
            n.vx *= 0.88;
            n.vy *= 0.88;
          } else {
            // Fluid iOS buoyant float
            const swayX = Math.sin(t * 0.7 + n.phase) * 0.024;
            const swayY = Math.cos(t * 0.85 + n.phase * 1.2) * 0.028;
            n.vx += (cx - n.x) * 0.0014 + swayX;
            n.vy += (cy - n.y) * 0.0016 + swayY;
            n.vx *= 0.968;
            n.vy *= 0.968;
          }

          // Subtle pointer repulsion on hover
          if (ptr.active && !ptr.dragId) {
            const dx = n.x - ptr.x;
            const dy = n.y - ptr.y;
            const dist = Math.hypot(dx, dy);
            const repulseRadius = n.r + 74;
            if (dist > 0 && dist < repulseRadius) {
              const force = ((repulseRadius - dist) / repulseRadius) * 0.42;
              n.vx += (dx / dist) * force;
              n.vy += (dy / dist) * force;
            }
          }

          n.x += n.vx;
          n.y += n.vy;

          // Wall bounce with comfortable margin
          const pad = 12;
          if (n.x - n.r < pad) {
            n.x = pad + n.r;
            n.vx = Math.abs(n.vx) * 0.68;
          } else if (n.x + n.r > width - pad) {
            n.x = width - pad - n.r;
            n.vx = -Math.abs(n.vx) * 0.68;
          }

          if (n.y - n.r < pad) {
            n.y = pad + n.r;
            n.vy = Math.abs(n.vy) * 0.66;
          } else if (n.y + n.r > height - pad) {
            n.y = height - pad - n.r;
            n.vy = -Math.abs(n.vy) * (mode === 'gravity' ? 0.56 : 0.68);
            if (mode === 'gravity' && Math.abs(n.vy) < 0.45) {
              n.vy = 0;
              n.vx *= 0.95;
            }
          }
        }

        // Elastic bubble-to-bubble separation (2 solver passes for crisp non-overlap)
        const gap = 14;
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

                if (ptr.dragId === a.id) {
                  b.x += nx * overlap * 2;
                  b.y += ny * overlap * 2;
                } else if (ptr.dragId === b.id) {
                  a.x -= nx * overlap * 2;
                  a.y -= ny * overlap * 2;
                } else {
                  a.x -= nx * overlap;
                  a.y -= ny * overlap;
                  b.x += nx * overlap;
                  b.y += ny * overlap;
                }

                // Velocity exchange
                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  const impulse = -vn * 0.58;
                  if (ptr.dragId !== a.id) {
                    a.vx -= impulse * nx;
                    a.vy -= impulse * ny;
                  }
                  if (ptr.dragId !== b.id) {
                    b.vx += impulse * nx;
                    b.vy += impulse * ny;
                  }
                }
              }
            }
          }
        }
      }

      // Apply GPU-composited transforms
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
  }, []);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ptr = pointerRef.current;
    const now = performance.now();

    ptr.active = true;
    ptr.x = x;
    ptr.y = y;

    if (ptr.dragId) {
      const node = nodesRef.current.find((n) => n.id === ptr.dragId);
      if (node) {
        const dt = Math.max(8, now - ptr.lastTime);
        const dx = x - ptr.lastX;
        const dy = y - ptr.lastY;
        if (Math.hypot(x - ptr.startX, y - ptr.startY) > 6) {
          ptr.moved = true;
        }
        node.vx = (dx / dt) * 14;
        node.vy = (dy / dt) * 14;
        node.x = Math.max(node.r + 12, Math.min(rect.width - node.r - 12, x));
        node.y = Math.max(node.r + 12, Math.min(rect.height - node.r - 12, y));
      }
      ptr.lastX = x;
      ptr.lastY = y;
      ptr.lastTime = now;
    }
  };

  const handleStagePointerLeave = () => {
    pointerRef.current.active = false;
    pointerRef.current.dragId = null;
  };

  const handleBubblePointerDown = (e: React.PointerEvent<HTMLButtonElement>, offering: OfferingItem) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerRef.current = {
      active: true,
      x,
      y,
      dragId: offering.id,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      lastTime: performance.now(),
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    onHoverOffering(offering);
  };

  const handleBubblePointerUp = (e: React.PointerEvent<HTMLButtonElement>, offering: OfferingItem) => {
    const wasMoved = pointerRef.current.moved;
    pointerRef.current.dragId = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!wasMoved) {
      onSelectOffering(offering);
    }
  };

  const handleImpulse = () => {
    nodesRef.current.forEach((n, idx) => {
      n.vy = -(7.5 + (idx % 3) * 2.2 + Math.random() * 2.5);
      n.vx = (Math.random() - 0.5) * 9.5;
    });
  };

  const modes: { id: BubblePhysicsMode; label: string }[] = [
    { id: 'float', label: 'Flotación' },
    { id: 'gravity', label: 'Gravedad' },
    { id: 'orbit', label: 'Órbita' },
  ];

  return (
    <div className="relative flex w-full flex-col gap-3">
      {/* Interactive iOS-style Photo Bubble Physics Stage */}
      <div
        ref={stageRef}
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
        className="relative h-[430px] w-full select-none overflow-hidden rounded-[32px] sm:h-[510px] lg:h-[540px]"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 44%, transparent)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-soft)',
          backdropFilter: 'blur(26px)',
          WebkitBackdropFilter: 'blur(26px)',
          touchAction: 'none',
        }}
      >
        {offerings.map((item) => {
          const isActive = activeOfferingId === item.id || hoveredId === item.id;
          const imgFailed = failedImages[item.id];
          return (
            <button
              key={item.id}
              type="button"
              ref={(el) => {
                bubbleElsRef.current[item.id] = el;
              }}
              aria-label={`Ver ${item.title} — ${item.priceLabel}`}
              onPointerDown={(e) => handleBubblePointerDown(e, item)}
              onPointerUp={(e) => handleBubblePointerUp(e, item)}
              onPointerCancel={() => {
                pointerRef.current.dragId = null;
              }}
              onMouseEnter={() => {
                setHoveredId(item.id);
                onHoverOffering(item);
              }}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => {
                setHoveredId(item.id);
                onHoverOffering(item);
              }}
              onBlur={() => setHoveredId(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectOffering(item);
                }
              }}
              className={`group absolute top-0 left-0 cursor-grab overflow-hidden rounded-full transition-opacity duration-500 active:cursor-grabbing ${
                stageReady ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                border: `2px solid ${isActive ? 'var(--accent)' : 'var(--bubble-rim)'}`,
                boxShadow: isActive
                  ? '0 24px 52px -12px rgba(0, 0, 0, 0.28), inset 0 1px 1px rgba(255,255,255,0.65)'
                  : '0 18px 38px -14px rgba(0, 0, 0, 0.20), inset 0 1px 1px rgba(255,255,255,0.5)',
                backgroundColor: item.fallbackColor,
                zIndex: isActive ? 20 : 10,
                willChange: 'transform',
              }}
            >
              {!imgFailed ? (
                <img
                  src={item.imageUrl}
                  alt={item.imageAlt}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                  }
                  className="pointer-events-none h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              ) : (
                <div
                  className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-white"
                  style={{ backgroundColor: item.fallbackColor }}
                >
                  <span className="font-display text-sm font-medium leading-tight">
                    {item.title}
                  </span>
                </div>
              )}

              {/* Subtle iOS glass specular highlight rim */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.06) 36%, rgba(0,0,0,0.08) 100%)',
                }}
              />

              {/* Hover / active measured scrim caption */}
              <div
                className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-end bg-gradient-to-t from-black/78 via-black/28 to-transparent px-3 pb-4 text-center transition-opacity duration-200 ${
                  isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                }`}
              >
                <span className="max-w-[90%] truncate text-xs font-semibold text-white">
                  {item.title}
                </span>
                <span className="font-mono-tabular text-[11px] text-white/85">
                  {item.priceLabel}
                </span>
              </div>
            </button>
          );
        })}

        {offerings.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <p className="font-display text-xl" style={{ color: 'var(--ink)' }}>
              Aún no hay fotografías en la galería
            </p>
            <p className="mt-2 max-w-sm text-sm" style={{ color: 'var(--ink-muted)' }}>
              Abre el panel de edición para agregar tus productos, servicios o fotos.
            </p>
          </div>
        )}
      </div>

      {/* Clean interactive physics controls under the stage */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div
          className="inline-flex items-center gap-1 rounded-full p-1"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            border: '1px solid var(--border)',
          }}
        >
          {modes.map((m) => {
            const active = physicsMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onModeChange(m.id)}
                className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200"
                style={{
                  backgroundColor: active ? 'var(--surface)' : 'transparent',
                  color: active ? 'var(--ink)' : 'var(--ink-muted)',
                  boxShadow: active ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleImpulse}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors hover:opacity-80"
          style={{
            color: 'var(--ink-muted)',
            backgroundColor: 'color-mix(in srgb, var(--surface) 60%, transparent)',
            border: '1px solid var(--border)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Impulsar burbujas
        </button>
      </div>
    </div>
  );
};
