import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { OfferingCategory, OfferingItem } from '../types/template';

interface SmartGalleryProps {
  offerings: OfferingItem[];
  cardRadiusPx: number;
  photoFilter: string;
  onSelectOffering: (offering: OfferingItem) => void;
  onBookOffering: (offering: OfferingItem) => void;
}

const CATEGORIES: ('Todo' | OfferingCategory)[] = [
  'Todo',
  'Experiencias',
  'Pedidos',
  'Espacios',
];

export const SmartGallery: React.FC<SmartGalleryProps> = ({
  offerings,
  cardRadiusPx,
  photoFilter,
  onSelectOffering,
  onBookOffering,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'Todo' | OfferingCategory>('Todo');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    if (selectedCategory === 'Todo') return offerings;
    return offerings.filter((item) => item.category === selectedCategory);
  }, [offerings, selectedCategory]);

  const innerRadiusPx = Math.max(12, cardRadiusPx - 10);

  return (
    <section
      id="catalogo"
      className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-16 sm:px-8 sm:py-24"
    >
      <div
        className="flex flex-col gap-6 border-b pb-8 lg:flex-row lg:items-end lg:justify-between"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--ink-muted)' }}>
            Catálogo completo
          </p>
          <h2
            className="font-display text-balance mt-2 font-normal tracking-tight"
            style={{
              fontSize: 'clamp(1.95rem, 3.4vw, 3.1rem)',
              lineHeight: 1.08,
              color: 'var(--ink)',
            }}
          >
            Propuestas, precios{' '}
            <span className="italic font-light">y encargos.</span>
          </h2>
          <p
            className="mt-3 max-w-[56ch] text-sm leading-relaxed sm:text-base"
            style={{ color: 'var(--ink-muted)' }}
          >
            Todas las opciones disponibles con su tarifa y duración. Selecciona cualquiera para ver el detalle fotográfico o iniciar tu solicitud.
          </p>
        </div>

        {/* Business content filters only (no visual/layout experiment toggles) */}
        <div
          className="inline-flex w-fit items-center gap-1 overflow-x-auto rounded-full p-1"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            border: '1px solid var(--border)',
          }}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200"
                style={{
                  backgroundColor: active ? 'var(--surface)' : 'transparent',
                  color: active ? 'var(--ink)' : 'var(--ink-muted)',
                  boxShadow: active ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div
          className="mt-10 px-6 py-16 text-center"
          style={{
            borderRadius: `${cardRadiusPx}px`,
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
          }}
        >
          <p className="font-display text-xl" style={{ color: 'var(--ink)' }}>
            Sin resultados en esta categoría
          </p>
          <button
            type="button"
            onClick={() => setSelectedCategory('Todo')}
            className="mt-4 cursor-pointer rounded-full px-5 py-2 text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Ver todo el catálogo
          </button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden p-3.5 transition-all duration-300 ease-out hover:-translate-y-1"
              style={{
                borderRadius: `${cardRadiusPx}px`,
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <button
                type="button"
                onClick={() => onSelectOffering(item)}
                className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden text-left"
                style={{
                  borderRadius: `${innerRadiusPx}px`,
                  backgroundColor: item.fallbackColor,
                }}
              >
                {!failedImages[item.id] ? (
                  <img
                    src={item.imageUrl}
                    alt={item.imageAlt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    style={{ filter: photoFilter }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-6 text-center text-white">
                    <span className="font-display text-2xl">{item.title}</span>
                  </div>
                )}
              </button>

              <div className="flex flex-1 flex-col justify-between px-2 pt-5 pb-2">
                <div>
                  <div
                    className="flex flex-wrap items-center gap-2 text-xs"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.durationOrUnit}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectOffering(item)}
                    className="mt-1.5 block cursor-pointer text-left"
                  >
                    <h3
                      className="font-display text-2xl font-normal tracking-tight transition-opacity group-hover:opacity-80"
                      style={{ color: 'var(--ink)' }}
                    >
                      {item.title}
                    </h3>
                  </button>

                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {item.shortNote}
                  </p>
                </div>

                <div
                  className="mt-6 flex items-center justify-between border-t pt-4"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span
                    className="font-mono-tabular text-base font-medium"
                    style={{ color: 'var(--ink)' }}
                  >
                    {item.priceLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onBookOffering(item)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold underline-offset-4 transition-colors hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {item.bookingMode === 'reservation' ? 'Reservar' : 'Solicitar pedido'}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
