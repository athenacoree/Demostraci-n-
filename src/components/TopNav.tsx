import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface TopNavProps {
  businessName: string;
  logoUrl?: string;
  onScrollToBooking: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  businessName,
  logoUrl,
  onScrollToBooking,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur-xl transition-colors duration-500"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--canvas) 82%, transparent)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-line business wordmark (with optional small logo) */}
        <a
          href="#inicio"
          className="inline-flex items-center gap-2.5 font-display text-xl font-medium tracking-tight whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
          style={{ color: 'var(--ink)' }}
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={businessName}
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-lg object-cover"
            />
          ) : null}
          <span>{businessName}</span>
        </a>

        {/* Zone 2: 4 clean public navigation links (zero admin/editor leaks) */}
        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-7 text-sm font-medium md:flex"
          style={{ color: 'var(--ink-muted)' }}
        >
          <a
            href="#servicios"
            className="whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Servicios
          </a>
          <a
            href="#catalogo"
            className="whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Catálogo
          </a>
          <a
            href="#nosotros"
            className="whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Nosotros
          </a>
          <a
            href="#contacto"
            className="whitespace-nowrap shrink-0 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
          >
            Contacto
          </a>
        </nav>

        {/* Zone 3: 1 primary CTA */}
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
            <a href="#servicios" onClick={() => setMobileOpen(false)} className="py-1.5 whitespace-nowrap">
              Servicios
            </a>
            <a href="#catalogo" onClick={() => setMobileOpen(false)} className="py-1.5 whitespace-nowrap">
              Catálogo
            </a>
            <a href="#nosotros" onClick={() => setMobileOpen(false)} className="py-1.5 whitespace-nowrap">
              Nosotros
            </a>
            <a href="#contacto" onClick={() => setMobileOpen(false)} className="py-1.5 whitespace-nowrap">
              Contacto
            </a>
          </div>
        </nav>
      )}
    </header>
  );
};
