import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { FONT_PAIRINGS, PALETTE_DEFINITIONS } from '../data/defaultTemplate';
import { FontPairingId, PaletteId } from '../types/template';

interface PaletteToolbarProps {
  paletteId: PaletteId;
  fontPairingId: FontPairingId;
  activePhotoName: string | null;
  onPaletteChange: (id: PaletteId) => void;
  onFontChange: (id: FontPairingId) => void;
  onOpenEditor: () => void;
}

export const PaletteToolbar: React.FC<PaletteToolbarProps> = ({
  paletteId,
  fontPairingId,
  activePhotoName,
  onPaletteChange,
  onFontChange,
  onOpenEditor,
}) => {
  return (
    <section
      aria-label="Selector de paletas y tipografía"
      className="mx-auto max-w-[1280px] px-5 sm:px-8"
    >
      <div
        className="flex flex-col gap-5 rounded-3xl p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 76%, transparent)',
          border: '1px solid var(--border)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        {/* Adaptive & curated palettes */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
            <span className="font-semibold" style={{ color: 'var(--ink)' }}>
              Paleta cromática
            </span>
            {paletteId === 'adaptive' && activePhotoName && (
              <>
                <span aria-hidden="true">·</span>
                <span>Luz tomada de «{activePhotoName}»</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {PALETTE_DEFINITIONS.map((palette) => {
              const active = palette.id === paletteId;
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => onPaletteChange(palette.id)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface-subtle)',
                    color: active ? 'var(--accent-ink)' : 'var(--ink)',
                  }}
                >
                  <span className="flex -space-x-1" aria-hidden="true">
                    {palette.swatches.map((color, idx) => (
                      <span
                        key={`${palette.id}-${idx}`}
                        className="h-3 w-3 rounded-full border border-black/15"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </span>
                  {palette.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Font pairings + Customize CTA */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end lg:items-center">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
              Tipografía
            </span>
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-full p-1"
              style={{
                backgroundColor: 'var(--surface-subtle)',
              }}
            >
              {FONT_PAIRINGS.map((font) => {
                const active = font.id === fontPairingId;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => onFontChange(font.id)}
                    className="cursor-pointer rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200"
                    style={{
                      backgroundColor: active ? 'var(--surface)' : 'transparent',
                      color: active ? 'var(--ink)' : 'var(--ink-muted)',
                      boxShadow: active ? '0 2px 6px rgba(0,0,0,0.07)' : 'none',
                    }}
                  >
                    {font.displayLabel.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenEditor}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--surface)',
              color: 'var(--ink)',
              border: '1px solid var(--border)',
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Personalizar plantilla
          </button>
        </div>
      </div>
    </section>
  );
};
