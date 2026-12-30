import React, { useMemo, useState } from 'react';
import { ArrowUpRight, LayoutGrid, LayoutPanelTop, List } from 'lucide-react';
import {
  GalleryLayoutMode,
  OfferingCategory,
  OfferingItem,
} from '../types/template';

interface SmartGalleryProps {
  offerings: OfferingItem[];
  onHoverOffering: (offering: OfferingItem) => void;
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
  onHoverOffering,
  onSelectOffering,
  onBookOffering,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'Todo' | OfferingCategory>('Todo');
  const [layout, setLayout] = useState<GalleryLayoutMode>('grid');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    if (selectedCategory === 'Todo') return offerings;
    return offerings.filter((item) => item.category === selectedCategory);
  }, [offerings, selectedCategory]);

  const layouts: { id: GalleryLayoutMode; label: string; icon: React.ReactNode }[] = [
    { id: 'grid', label: 'Cuadrícula', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: 'mosaic', label: 'Mosaico', icon: <LayoutPanelTop className="h-3.5 w-3.5" /> },
    { id: 'list', label: 'Lista', icon: <List className="h-3.5 w-3.5" /> },
  ];

  return (
    <section
      id="galeria"
      className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-20 sm:px-8 sm:py-28"
    >
      {/* Editorial section header */}
      <div className="flex flex-col gap-6 border-b pb-8 lg:flex-row lg:items-end lg:justify-between" style={{ borderColor: 'var(--border)' }}>
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--ink-muted)' }}>
            01. Galería inteligente
          </p>
          <h2
            className="font-display text-balance mt-2 font-normal tracking-tight"
            style={{
              fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
              lineHeight: 1.08,
              color: 'var(--ink)',
            }}
          >
            Cada oferta,{' '}
            <span className="italic font-light">en su propia atmósfera.</span>
          </h2>
          <p className="mt-3 max-w-[58ch] text-base leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            Filtra por tipo de servicio o alterna la vista entre tarjetas flotantes, mosaico editorial y listado compacto.
          </p>
        </div>

        {/* Interactive Filter Tabs + View Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1 rounded-full p-1"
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

          <div
            className="inline-flex items-center gap-1 rounded-full p-1"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
            }}
          >
            {layouts.map((mode) => {
              const active = layout === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setLayout(mode.id)}
                  aria-label={`Vista ${mode.label}`}
                  title={`Vista ${mode.label}`}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all duration-200"
                  style={{
                    backgroundColor: active ? 'var(--surface)' : 'transparent',
                    color: active ? 'var(--ink)' : 'var(--ink-muted)',
                    boxShadow: active ? '0 2px 6px rgba(0,0,0,0.07)' : 'none',
                  }}
                >
                  {mode.icon}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div
          className="mt-10 rounded-3xl px-6 py-16 text-center"
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
          }}
        >
          <p className="font-display text-xl" style={{ color: 'var(--ink)' }}>
            No hay elementos en esta categoría
          </p>
          <button
            type="button"
            onClick={() => setSelectedCategory('Todo')}
            className="mt-4 cursor-pointer rounded-full px-5 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            Ver todo el catálogo
          </button>
        </div>
      ) : layout === 'list' ? (
        <div className="mt-8 divide-y" style={{ borderColor: 'var(--border)' }}>
          {filtered.map((item) => (
            <div
              key={item.id}
              onMouseEnter={() => onHoverOffering(item)}
              className="group flex flex-col gap-5 py-6 transition-colors sm:flex-row sm:items-center sm:justify-between"
              style={{ borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                onClick={() => onSelectOffering(item)}
                className="flex flex-1 cursor-pointer items-center gap-5 text-left"
              >
                <div
                  className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl"
                  style={{ backgroundColor: item.fallbackColor }}
                >
                  {!failedImages[item.id] ? (
                    <img
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-white">
                      {item.title}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.durationOrUnit}</span>
                  </div>
                  <h3 className="font-display mt-1 text-2xl font-normal tracking-tight" style={{ color: 'var(--ink)' }}>
                    {item.title}
                  </h3>
                  <p className="mt-1 truncate text-sm" style={{ color: 'var(--ink-muted)' }}>
                    {item.shortNote}
                  </p>
                </div>
              </button>

              <div className="flex items-center justify-between gap-5 sm:justify-end">
                <span className="font-mono-tabular text-base font-medium" style={{ color: 'var(--ink)' }}>
                  {item.priceLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onBookOffering(item)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  {item.bookingMode === 'reservation' ? 'Reservar' : 'Pedir'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`mt-10 grid gap-7 ${
            layout === 'mosaic'
              ? 'grid-cols-1 md:grid-cols-6'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {filtered.map((item, idx) => {
            const isMosaicWide = layout === 'mosaic' && (idx % 4 === 0 || idx % 4 === 3);
            const colSpanClass = layout === 'mosaic' ? (isMosaicWide ? 'md:col-span-4' : 'md:col-span-2') : '';
            const aspectClass =
              layout === 'mosaic'
                ? isMosaicWide
                  ? 'aspect-[16/10]'
                  : 'aspect-[4/4.2]'
                : 'aspect-[4/3]';

            return (
              <article
                key={item.id}
                onMouseEnter={() => onHoverOffering(item)}
                className={`group flex flex-col overflow-hidden rounded-[28px] p-3.5 transition-all duration-300 ease-out hover:-translate-y-1.5 ${colSpanClass}`}
                style={{
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-soft)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectOffering(item)}
                  className={`relative w-full cursor-pointer overflow-hidden rounded-[18px] text-left ${aspectClass}`}
                  style={{ backgroundColor: item.fallbackColor }}
                >
                  {!failedImages[item.id] ? (
                    <img
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white"
                      style={{ backgroundColor: item.fallbackColor }}
                    >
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
                      className="mt-2 line-clamp-2 text-sm leading-relaxed"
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
                      {item.bookingMode === 'reservation' ? 'Reservar ahora' : 'Hacer pedido'}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
