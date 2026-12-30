import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface TopNavProps {
  businessName: string;
  onOpenEditor: () => void;
  onScrollToBooking: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  businessName,
  onOpenEditor,
  onScrollToBooking,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur-xl transition-colors duration-500"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--canvas) 78%, transparent)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-element display wordmark */}
        <a
          href="#inicio"
          className="font-display text-xl font-medium tracking-tight whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
          style={{ color: 'var(--ink)' }}
        >
          {businessName}
        </a>

        {/* Zone 2: 4 concise single-line text links */}
        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-7 text-sm font-medium md:flex"
          style={{ color: 'var(--ink-muted)' }}
        >
          <a
            href="#inicio"
            className="whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Ofertas
          </a>
          <a
            href="#galeria"
            className="whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Galería
          </a>
          <a
            href="#reservas"
            className="whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Reservas
          </a>
          <button
            type="button"
            onClick={onOpenEditor}
            className="cursor-pointer whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Editar
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onScrollToBooking}
            className="cursor-pointer rounded-full px-5 py-2 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            Reservar
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full md:hidden"
            style={{ color: 'var(--ink)' }}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down nav */}
      {mobileOpen && (
        <nav
          aria-label="Navegación móvil"
          className="px-5 py-4 md:hidden"
          style={{
            backgroundColor: 'var(--surface)',
            borderTop: '1px solid var(--border)',
          }}
        >
          <div className="flex flex-col gap-3 text-sm font-medium" style={{ color: 'var(--ink)' }}>
            <a
              href="#inicio"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 whitespace-nowrap"
            >
              Ofertas
            </a>
            <a
              href="#galeria"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 whitespace-nowrap"
            >
              Galería
            </a>
            <a
              href="#reservas"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 whitespace-nowrap"
            >
              Reservas
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenEditor();
              }}
              className="cursor-pointer py-1.5 text-left whitespace-nowrap"
            >
              Editar plantilla
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};
