import React from 'react';
import { BusinessProfile } from '../types/template';

interface SiteFooterProps {
  profile: BusinessProfile;
  onOpenEditor: () => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ profile, onOpenEditor }) => {
  return (
    <footer
      className="border-t py-14"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'color-mix(in srgb, var(--surface) 45%, transparent)',
      }}
    >
      <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-5 sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div className="space-y-2">
          <p className="font-display text-2xl font-medium tracking-tight" style={{ color: 'var(--ink)' }}>
            {profile.name}
          </p>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            {profile.location} · {profile.hours}
          </p>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            {profile.contactEmail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
          <a href="#inicio" className="transition-colors hover:text-[var(--ink)]">
            Inicio
          </a>
          <a href="#galeria" className="transition-colors hover:text-[var(--ink)]">
            Galería
          </a>
          <a href="#reservas" className="transition-colors hover:text-[var(--ink)]">
            Reservas
          </a>
          <button
            type="button"
            onClick={onOpenEditor}
            className="cursor-pointer transition-colors hover:text-[var(--ink)]"
          >
            Editar plantilla
          </button>
        </div>
      </div>

      <div
        className="mx-auto mt-10 flex max-w-[1280px] flex-col gap-2 border-t px-5 pt-6 text-[11px] sm:flex-row sm:items-center sm:justify-between sm:px-8"
        style={{
          borderColor: 'var(--border)',
          color: 'var(--ink-muted)',
        }}
      >
        <span>© {new Date().getFullYear()} {profile.name}. Todos los derechos reservados.</span>
        <span>Plantilla web estática editable con guardado local y exportación JSON.</span>
      </div>
    </footer>
  );
};
