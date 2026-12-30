import React, { useRef } from 'react';
import { BusinessProfile } from '../types/template';

interface SiteFooterProps {
  profile: BusinessProfile;
  onSecretAdminTrigger: () => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  profile,
  onSecretAdminTrigger,
}) => {
  const tapCountRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const handleCopyrightTap = () => {
    tapCountRef.current += 1;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      onSecretAdminTrigger();
      return;
    }
    timerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 1800);
  };

  return (
    <footer
      className="border-t py-14"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'color-mix(in srgb, var(--surface) 48%, transparent)',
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
          <a href="#servicios" className="transition-colors hover:text-[var(--ink)]">
            Servicios
          </a>
          <a href="#catalogo" className="transition-colors hover:text-[var(--ink)]">
            Catálogo
          </a>
          <a href="#nosotros" className="transition-colors hover:text-[var(--ink)]">
            Nosotros
          </a>
          <a href="#reservas" className="transition-colors hover:text-[var(--ink)]">
            Reservar
          </a>
        </div>
      </div>

      <div
        className="mx-auto mt-10 flex max-w-[1280px] flex-col gap-2 border-t px-5 pt-6 text-[11px] sm:flex-row sm:items-center sm:justify-between sm:px-8"
        style={{
          borderColor: 'var(--border)',
          color: 'var(--ink-muted)',
        }}
      >
        <span>
          <span
            onClick={handleCopyrightTap}
            className="select-none"
          >
            ©
          </span>{' '}
          {new Date().getFullYear()} {profile.name}. Todos los derechos reservados.
        </span>
        <span>{profile.subtitle}</span>
      </div>
    </footer>
  );
};
