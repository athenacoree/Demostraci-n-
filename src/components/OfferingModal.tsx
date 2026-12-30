import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { OfferingItem } from '../types/template';

interface OfferingModalProps {
  offering: OfferingItem | null;
  allOfferings: OfferingItem[];
  onClose: () => void;
  onNavigate: (offering: OfferingItem) => void;
  onBookOffering: (offering: OfferingItem) => void;
}

export const OfferingModal: React.FC<OfferingModalProps> = ({
  offering,
  allOfferings,
  onClose,
  onNavigate,
  onBookOffering,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [offering?.id]);

  useEffect(() => {
    if (!offering) return;
    const idx = allOfferings.findIndex((o) => o.id === offering.id);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && allOfferings.length > 1) {
        onNavigate(allOfferings[(idx + 1) % allOfferings.length]);
      }
      if (e.key === 'ArrowLeft' && allOfferings.length > 1) {
        onNavigate(allOfferings[(idx - 1 + allOfferings.length) % allOfferings.length]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [offering, allOfferings, onClose, onNavigate]);

  if (!offering) return null;

  const idx = allOfferings.findIndex((o) => o.id === offering.id);
  const handlePrev = () => {
    if (allOfferings.length <= 1) return;
    onNavigate(allOfferings[(idx - 1 + allOfferings.length) % allOfferings.length]);
  };
  const handleNext = () => {
    if (allOfferings.length <= 1) return;
    onNavigate(allOfferings[(idx + 1) % allOfferings.length]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={offering.title}
      onClick={onClose}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (deltaX > 55) handlePrev();
        if (deltaX < -55) handleNext();
        touchStartX.current = null;
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/48 p-4 backdrop-blur-md sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-reveal relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-[32px] md:grid-cols-12"
        style={{
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="absolute top-4 right-4 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full backdrop-blur-md transition-transform hover:scale-105"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--surface) 82%, transparent)',
            color: 'var(--ink)',
            border: '1px solid var(--border)',
          }}
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image frame */}
        <div
          className="relative aspect-[4/3] w-full overflow-hidden md:col-span-7 md:aspect-auto md:min-h-[440px]"
          style={{ backgroundColor: offering.fallbackColor }}
        >
          {!imgFailed ? (
            <img
              src={offering.imageUrl}
              alt={offering.imageAlt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-8 text-center text-white">
              <span className="font-display text-3xl">{offering.title}</span>
            </div>
          )}

          {allOfferings.length > 1 && (
            <div className="absolute right-4 bottom-4 flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Anterior"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/65"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Siguiente"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/65"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Details panel */}
        <div className="flex flex-col justify-between p-7 sm:p-9 md:col-span-5">
          <div>
            <div
              className="flex flex-wrap items-center gap-2 text-xs"
              style={{ color: 'var(--ink-muted)' }}
            >
              <span>{offering.category}</span>
              <span aria-hidden="true">·</span>
              <span>{offering.durationOrUnit}</span>
              {allOfferings.length > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {idx + 1} / {allOfferings.length}
                  </span>
                </>
              )}
            </div>

            <h3
              className="font-display mt-3 text-3xl font-normal tracking-tight sm:text-4xl"
              style={{ color: 'var(--ink)', lineHeight: 1.08 }}
            >
              {offering.title}
            </h3>

            <p
              className="mt-4 text-sm leading-relaxed sm:text-[15px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              {offering.description}
            </p>
          </div>

          <div
            className="mt-8 flex flex-col gap-4 border-t pt-6"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-baseline justify-between">
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Tarifa de referencia
              </span>
              <span
                className="font-mono-tabular text-2xl font-medium"
                style={{ color: 'var(--ink)' }}
              >
                {offering.priceLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onBookOffering(offering);
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              {offering.bookingMode === 'reservation'
                ? 'Reservar esta experiencia'
                : 'Solicitar este pedido'}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
