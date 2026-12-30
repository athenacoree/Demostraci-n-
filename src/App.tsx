/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { AdminConsole } from './components/AdminConsole';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BookingFormSection } from './components/BookingFormSection';
import { BubbleStage } from './components/BubbleStage';
import { OfferingModal } from './components/OfferingModal';
import { SiteFooter } from './components/SiteFooter';
import { SmartGallery } from './components/SmartGallery';
import { TopNav } from './components/TopNav';
import {
  DEFAULT_TEMPLATE,
  FONT_PAIRINGS,
  LOCAL_STORAGE_KEY_PROJECT,
} from './data/defaultTemplate';
import {
  AdaptiveDesignReport,
  BusinessTemplate,
  OfferingItem,
} from './types/template';
import { analyzeBusinessDesign } from './utils/adaptiveDesign';
import { sanitizePhoneForWhatsApp } from './utils/formatters';

function checkIsEditorHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#editor';
}

function loadLocalProject(): BusinessTemplate {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_PROJECT);
    if (!raw) return DEFAULT_TEMPLATE;
    const parsed = JSON.parse(raw);
    if (!parsed?.profile || !Array.isArray(parsed?.offerings)) return DEFAULT_TEMPLATE;
    return {
      ...DEFAULT_TEMPLATE,
      ...parsed,
      profile: {
        ...DEFAULT_TEMPLATE.profile,
        ...parsed.profile,
        externalChannels: {
          ...DEFAULT_TEMPLATE.profile.externalChannels,
          ...(parsed.profile.externalChannels ?? {}),
        },
      },
      design: {
        ...DEFAULT_TEMPLATE.design,
        ...(parsed.design ?? {}),
      },
    };
  } catch {
    return DEFAULT_TEMPLATE;
  }
}

const FALLBACK_REPORT: AdaptiveDesignReport = {
  isDark: false,
  dominantHex: '#3d5245',
  secondaryHex: '#d6dfd0',
  contrastRatioAccent: 7.4,
  contrastRatioText: 15.8,
  analyzedImagesCount: 0,
  selectedFontId: 'editorial',
  selectedBubbleMode: 'float',
  cardRadiusPx: 26,
  photoFilter: 'saturate(1.02)',
  reasoningSummary: 'Aplicando análisis visual del establecimiento.',
  tokens: {
    canvas: '#f7f6f2',
    surface: '#ffffff',
    surfaceSubtle: '#efede6',
    ink: '#1b1a17',
    inkMuted: '#5b584f',
    border: 'rgba(27, 26, 23, 0.11)',
    accent: '#3d5245',
    accentInk: '#f7f6f2',
    ambientA: '#d6dfd0',
    ambientB: '#e8decb',
    ambientC: '#d2dcd8',
    bubbleRim: 'rgba(255, 255, 255, 0.82)',
  },
};

export default function App() {
  const [template, setTemplate] = useState<BusinessTemplate>(loadLocalProject);
  const [designReport, setDesignReport] = useState<AdaptiveDesignReport>(FALLBACK_REPORT);
  const [isEditorRoute, setIsEditorRoute] = useState<boolean>(checkIsEditorHash);

  const [modalOffering, setModalOffering] = useState<OfferingItem | null>(null);
  const [preselectedForBooking, setPreselectedForBooking] = useState<OfferingItem | null>(null);

  // Save editable project locally in the owner's browser (zero backend calls)
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_PROJECT, JSON.stringify(template));
    } catch {
      // Ignore storage quota warnings on large embedded images
    }
  }, [template]);

  // Sync hash-based local editor route (#editor) for universal static hosting compatibility
  useEffect(() => {
    const onHash = () => setIsEditorRoute(checkIsEditorHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openEditor = () => {
    window.location.hash = '#editor';
    setIsEditorRoute(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const exitEditor = () => {
    if (window.location.hash === '#editor') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setIsEditorRoute(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Run automatic adaptive design analysis whenever business info or photos change
  useEffect(() => {
    let cancelled = false;
    analyzeBusinessDesign(template).then((report) => {
      if (!cancelled) setDesignReport(report);
    });
    return () => {
      cancelled = true;
    };
  }, [template]);

  const activeFont = useMemo(
    () =>
      FONT_PAIRINGS.find((f) => f.id === designReport.selectedFontId) ?? FONT_PAIRINGS[0],
    [designReport.selectedFontId]
  );

  // Apply computed design tokens globally
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', designReport.isDark);
    root.style.setProperty('--canvas', designReport.tokens.canvas);
    root.style.setProperty('--surface', designReport.tokens.surface);
    root.style.setProperty('--surface-subtle', designReport.tokens.surfaceSubtle);
    root.style.setProperty('--ink', designReport.tokens.ink);
    root.style.setProperty('--ink-muted', designReport.tokens.inkMuted);
    root.style.setProperty('--border', designReport.tokens.border);
    root.style.setProperty('--accent', designReport.tokens.accent);
    root.style.setProperty('--accent-ink', designReport.tokens.accentInk);
    root.style.setProperty('--ambient-a', designReport.tokens.ambientA);
    root.style.setProperty('--ambient-b', designReport.tokens.ambientB);
    root.style.setProperty('--ambient-c', designReport.tokens.ambientC);
    root.style.setProperty('--bubble-rim', designReport.tokens.bubbleRim);
    root.style.setProperty('--font-display', activeFont.display);
    root.style.setProperty('--font-body', activeFont.body);
    root.style.setProperty('--font-mono', activeFont.mono);
  }, [designReport, activeFont]);

  const featuredOfferings = useMemo(() => {
    const list = template.offerings.filter((o) => o.featured);
    return (list.length > 0 ? list : template.offerings).slice(0, 4);
  }, [template.offerings]);

  const handleScrollToBooking = () => {
    document.getElementById('reservas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBookOffering = (offering: OfferingItem) => {
    setPreselectedForBooking(offering);
    handleScrollToBooking();
  };

  if (isEditorRoute) {
    return (
      <AdminConsole
        template={template}
        designReport={designReport}
        onExitToPublic={exitEditor}
        onChangeTemplate={setTemplate}
        onResetTemplate={() => {
          localStorage.removeItem(LOCAL_STORAGE_KEY_PROJECT);
          setTemplate(DEFAULT_TEMPLATE);
        }}
      />
    );
  }

  const waDirectUrl = `https://wa.me/${sanitizePhoneForWhatsApp(template.profile.whatsappPhone)}`;

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <AmbientBackdrop
        ambientA={designReport.tokens.ambientA}
        ambientB={designReport.tokens.ambientB}
        ambientC={designReport.tokens.ambientC}
        isDark={designReport.isDark}
      />

      <TopNav
        businessName={template.profile.name}
        logoUrl={template.profile.logoUrl}
        onScrollToBooking={handleScrollToBooking}
      />

      <main>
        {/* 1. HERO: Business identity, clear proposition, CTA + fluid photo bubbles */}
        <section
          id="inicio"
          className="mx-auto max-w-[1280px] px-5 pt-10 pb-14 sm:px-8 sm:pt-14 sm:pb-20"
        >
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col items-start lg:col-span-5">
              <p
                className="subtitle-animate text-xs font-medium tracking-wide"
                style={{ color: 'var(--ink-muted)' }}
              >
                {template.profile.subtitle}
              </p>

              <h1
                className="font-display text-balance mt-4 font-normal tracking-tight"
                style={{
                  fontSize: 'clamp(2.55rem, 4.8vw, 4.5rem)',
                  lineHeight: 0.99,
                  color: 'var(--ink)',
                }}
              >
                <span className="block">{template.profile.headlinePrimary}</span>
                <span className="mt-1 block italic font-light">
                  {template.profile.headlineAccent}
                </span>
              </h1>

              <p
                className="subtitle-animate mt-5 max-w-[44ch] text-[15px] leading-relaxed sm:text-base"
                style={{ color: 'var(--ink-muted)', animationDelay: '100ms' }}
              >
                {template.profile.description}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={handleScrollToBooking}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold whitespace-nowrap transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  Reservar o solicitar servicio
                  <ArrowDownRight className="h-4 w-4" />
                </button>
                <a
                  href="#catalogo"
                  className="text-sm font-medium underline-offset-4 transition-colors hover:underline whitespace-nowrap"
                  style={{ color: 'var(--ink)' }}
                >
                  Ver catálogo
                </a>
              </div>

              <div
                className="mt-9 flex flex-wrap items-center gap-2 border-t pt-5 text-xs"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                <span>{template.profile.location}</span>
                <span aria-hidden="true">·</span>
                <span>{template.profile.hours}</span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <BubbleStage
                offerings={template.offerings}
                physicsMode={designReport.selectedBubbleMode}
                photoFilter={designReport.photoFilter}
                onSelectOffering={(item) => setModalOffering(item)}
              />
            </div>
          </div>
        </section>

        {/* 2. SERVICIOS PRINCIPALES */}
        <section
          id="servicios"
          className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-12 sm:px-8 sm:py-16"
        >
          <div
            className="flex flex-col gap-3 border-b pb-6 sm:flex-row sm:items-end sm:justify-between"
            style={{ borderColor: 'var(--border)' }}
          >
            <div>
              <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--ink-muted)' }}>
                Servicios principales
              </p>
              <h2
                className="font-display mt-1.5 text-3xl font-normal tracking-tight sm:text-4xl"
                style={{ color: 'var(--ink)' }}
              >
                Lo más solicitado
              </h2>
            </div>
            <a
              href="#catalogo"
              className="text-xs font-semibold underline-offset-4 hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              Explorar catálogo completo
            </a>
          </div>

          <div className="mt-6 divide-y" style={{ borderColor: 'var(--border)' }}>
            {featuredOfferings.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.imageUrl}
                    alt={item.imageAlt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-16 w-20 shrink-0 rounded-2xl object-cover"
                    style={{
                      backgroundColor: item.fallbackColor,
                      filter: designReport.photoFilter,
                    }}
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-normal" style={{ color: 'var(--ink)' }}>
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {item.shortNote} · {item.durationOrUnit}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-5 sm:justify-end">
                  <span className="font-mono-tabular text-base font-medium" style={{ color: 'var(--ink)' }}>
                    {item.priceLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleBookOffering(item)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-transform hover:scale-[1.02]"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      color: 'var(--ink)',
                    }}
                  >
                    {item.bookingMode === 'reservation' ? 'Reservar' : 'Pedir'}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. CATÁLOGO COMPLETO */}
        <SmartGallery
          offerings={template.offerings}
          cardRadiusPx={designReport.cardRadiusPx}
          photoFilter={designReport.photoFilter}
          onSelectOffering={(item) => setModalOffering(item)}
          onBookOffering={handleBookOffering}
        />

        {/* 4. RESERVAS Y PEDIDOS POR CANALES EXTERNOS */}
        <BookingFormSection
          profile={template.profile}
          offerings={template.offerings}
          customFields={template.customFields}
          cardRadiusPx={designReport.cardRadiusPx}
          preselectedOffering={preselectedForBooking}
        />

        {/* 5. INFORMACIÓN, HORARIOS, UBICACIÓN Y CONTACTO */}
        <section
          id="nosotros"
          className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-16 sm:px-8 sm:py-24"
        >
          <div
            className="grid grid-cols-1 gap-10 border-t pt-14 lg:grid-cols-12"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="lg:col-span-6">
              <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--ink-muted)' }}>
                Sobre {template.profile.name}
              </p>
              <h2
                className="font-display text-balance mt-2 font-normal tracking-tight"
                style={{
                  fontSize: 'clamp(1.85rem, 3vw, 2.75rem)',
                  lineHeight: 1.1,
                  color: 'var(--ink)',
                }}
              >
                Un espacio pensado para{' '}
                <span className="italic font-light">compartir con calma.</span>
              </h2>
              <p
                className="mt-4 max-w-[54ch] text-sm leading-relaxed sm:text-base"
                style={{ color: 'var(--ink-muted)' }}
              >
                {template.profile.aboutStory}
              </p>
            </div>

            <div
              id="contacto"
              className="scroll-mt-24 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-6"
            >
              <div
                className="p-6"
                style={{
                  borderRadius: `${designReport.cardRadiusPx}px`,
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
              >
                <MapPin className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <p className="mt-3 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  Ubicación
                </p>
                <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
                  {template.profile.location}
                </p>
              </div>

              <div
                className="p-6"
                style={{
                  borderRadius: `${designReport.cardRadiusPx}px`,
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
              >
                <Clock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <p className="mt-3 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  Horarios
                </p>
                <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
                  {template.profile.hours}
                </p>
              </div>

              <a
                href={waDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-6 transition-transform hover:-translate-y-0.5"
                style={{
                  borderRadius: `${designReport.cardRadiusPx}px`,
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
              >
                <Phone className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <p className="mt-3 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  WhatsApp directo
                </p>
                <p className="font-mono-tabular mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
                  +{sanitizePhoneForWhatsApp(template.profile.whatsappPhone)}
                </p>
              </a>

              <a
                href={`mailto:${template.profile.contactEmail}`}
                className="block p-6 transition-transform hover:-translate-y-0.5"
                style={{
                  borderRadius: `${designReport.cardRadiusPx}px`,
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
              >
                <Mail className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <p className="mt-3 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  Correo electrónico
                </p>
                <p className="mt-1 truncate text-sm" style={{ color: 'var(--ink-muted)' }}>
                  {template.profile.contactEmail}
                </p>
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter
        profile={template.profile}
        onSecretAdminTrigger={openEditor}
      />

      <OfferingModal
        offering={modalOffering}
        allOfferings={template.offerings}
        onClose={() => setModalOffering(null)}
        onNavigate={(next) => setModalOffering(next)}
        onBookOffering={handleBookOffering}
      />
    </div>
  );
}
