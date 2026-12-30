/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight } from 'lucide-react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BookingFormSection } from './components/BookingFormSection';
import { BubbleStage } from './components/BubbleStage';
import { OfferingModal } from './components/OfferingModal';
import { PaletteToolbar } from './components/PaletteToolbar';
import { SiteFooter } from './components/SiteFooter';
import { SmartGallery } from './components/SmartGallery';
import { EditorTab, TemplateEditorDrawer } from './components/TemplateEditorDrawer';
import { TopNav } from './components/TopNav';
import {
  DEFAULT_TEMPLATE,
  FONT_PAIRINGS,
  PALETTE_DEFINITIONS,
  STORAGE_KEY_SUBMISSIONS,
  STORAGE_KEY_TEMPLATE,
} from './data/defaultTemplate';
import {
  BubblePhysicsMode,
  BusinessTemplate,
  ExtractedColors,
  FontPairingId,
  OfferingItem,
  PaletteId,
  SubmissionRecord,
} from './types/template';
import { extractColorsFromImage } from './utils/colorExtractor';

function loadSavedTemplate(): BusinessTemplate {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TEMPLATE);
    if (!raw) return DEFAULT_TEMPLATE;
    const parsed = JSON.parse(raw);
    if (!parsed?.profile || !Array.isArray(parsed?.offerings)) {
      return DEFAULT_TEMPLATE;
    }
    return parsed as BusinessTemplate;
  } catch {
    return DEFAULT_TEMPLATE;
  }
}

function loadSavedSubmissions(): SubmissionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SUBMISSIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [template, setTemplate] = useState<BusinessTemplate>(loadSavedTemplate);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>(loadSavedSubmissions);
  const [activeOffering, setActiveOffering] = useState<OfferingItem | null>(
    () => template.offerings[0] ?? null
  );
  const [modalOffering, setModalOffering] = useState<OfferingItem | null>(null);
  const [preselectedForBooking, setPreselectedForBooking] = useState<OfferingItem | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('business');
  const [adaptiveColors, setAdaptiveColors] = useState<ExtractedColors | null>(null);
  const [adaptiveSourceName, setAdaptiveSourceName] = useState<string | null>(
    template.offerings[0]?.title ?? null
  );

  // Persist template & submissions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TEMPLATE, JSON.stringify(template));
    } catch {
      // Ignore quota errors on large embedded dataURL images
    }
  }, [template]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBMISSIONS, JSON.stringify(submissions));
    } catch {
      // Ignore storage errors
    }
  }, [submissions]);

  const activePalette = useMemo(
    () =>
      PALETTE_DEFINITIONS.find((p) => p.id === template.paletteId) ??
      PALETTE_DEFINITIONS[0],
    [template.paletteId]
  );

  const activeFont = useMemo(
    () =>
      FONT_PAIRINGS.find((f) => f.id === template.fontPairingId) ?? FONT_PAIRINGS[0],
    [template.fontPairingId]
  );

  // Extract dominant color from the active photo when adaptive palette is selected
  useEffect(() => {
    if (!activeOffering) return;
    let cancelled = false;
    extractColorsFromImage(
      activeOffering.imageUrl,
      activeOffering.fallbackColor,
      activePalette.isDark
    ).then((colors) => {
      if (!cancelled) {
        setAdaptiveColors(colors);
        setAdaptiveSourceName(activeOffering.title);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeOffering, activePalette.isDark]);

  // Apply palette & typography CSS variables to document root
  const resolvedColors = useMemo(() => {
    if (template.paletteId === 'adaptive' && adaptiveColors) {
      return {
        ...activePalette,
        accent: adaptiveColors.accent,
        accentInk: adaptiveColors.accentInk,
        ambientA: adaptiveColors.ambientA,
        ambientB: adaptiveColors.ambientB,
        ambientC: adaptiveColors.ambientC,
      };
    }
    return activePalette;
  }, [template.paletteId, activePalette, adaptiveColors]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedColors.isDark);
    root.style.setProperty('--canvas', resolvedColors.canvas);
    root.style.setProperty('--surface', resolvedColors.surface);
    root.style.setProperty('--surface-subtle', resolvedColors.surfaceSubtle);
    root.style.setProperty('--ink', resolvedColors.ink);
    root.style.setProperty('--ink-muted', resolvedColors.inkMuted);
    root.style.setProperty('--border', resolvedColors.border);
    root.style.setProperty('--accent', resolvedColors.accent);
    root.style.setProperty('--accent-ink', resolvedColors.accentInk);
    root.style.setProperty('--ambient-a', resolvedColors.ambientA);
    root.style.setProperty('--ambient-b', resolvedColors.ambientB);
    root.style.setProperty('--ambient-c', resolvedColors.ambientC);
    root.style.setProperty('--bubble-rim', resolvedColors.bubbleRim);
    root.style.setProperty('--font-display', activeFont.display);
    root.style.setProperty('--font-body', activeFont.body);
    root.style.setProperty('--font-mono', activeFont.mono);
  }, [resolvedColors, activeFont]);

  const handleOpenEditor = (tab: EditorTab = 'business') => {
    setEditorTab(tab);
    setEditorOpen(true);
  };

  const handleScrollToBooking = () => {
    const el = document.getElementById('reservas');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBookOffering = (offering: OfferingItem) => {
    setActiveOffering(offering);
    setPreselectedForBooking(offering);
    handleScrollToBooking();
  };

  const handleExtractFromDataUrl = (dataUrl: string, name: string) => {
    extractColorsFromImage(dataUrl, '#6d786b', resolvedColors.isDark).then((colors) => {
      setAdaptiveColors(colors);
      setAdaptiveSourceName(name);
    });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <AmbientBackdrop
        ambientA={resolvedColors.ambientA}
        ambientB={resolvedColors.ambientB}
        ambientC={resolvedColors.ambientC}
        isDark={resolvedColors.isDark}
      />

      <TopNav
        businessName={template.profile.name}
        onOpenEditor={() => handleOpenEditor('business')}
        onScrollToBooking={handleScrollToBooking}
      />

      <main>
        {/* Hero Split with Anti-AI Editorial Typography + Interactive iOS Photo Bubbles */}
        <section
          id="inicio"
          className="mx-auto max-w-[1280px] px-5 pt-10 pb-12 sm:px-8 sm:pt-14 sm:pb-16"
        >
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Editorial Headline Column */}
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
                  fontSize: 'clamp(2.65rem, 5vw, 4.65rem)',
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
                className="subtitle-animate mt-6 max-w-[44ch] text-[15px] leading-relaxed sm:text-base"
                style={{
                  color: 'var(--ink-muted)',
                  animationDelay: '120ms',
                }}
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
                  Reservar o pedir
                  <ArrowDownRight className="h-4 w-4" />
                </button>
                <a
                  href="#galeria"
                  className="text-sm font-medium underline-offset-4 transition-colors hover:underline whitespace-nowrap"
                  style={{ color: 'var(--ink)' }}
                >
                  Ver galería
                </a>
              </div>

              {/* Clean unboxed location/hours metadata */}
              <div
                className="mt-10 flex flex-wrap items-center gap-2 border-t pt-5 text-xs"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--ink-muted)',
                }}
              >
                <span>{template.profile.location}</span>
                <span aria-hidden="true">·</span>
                <span>{template.profile.hours}</span>
              </div>
            </div>

            {/* Interactive iOS Gravity Photo Bubble Stage */}
            <div className="lg:col-span-7">
              <BubbleStage
                offerings={template.offerings}
                physicsMode={template.bubbleMode}
                activeOfferingId={activeOffering?.id ?? null}
                onModeChange={(mode: BubblePhysicsMode) =>
                  setTemplate((prev) => ({ ...prev, bubbleMode: mode }))
                }
                onHoverOffering={(item) => setActiveOffering(item)}
                onSelectOffering={(item) => {
                  setActiveOffering(item);
                  setModalOffering(item);
                }}
              />
            </div>
          </div>
        </section>

        {/* Adaptive Palette & Typography Toolbar */}
        <PaletteToolbar
          paletteId={template.paletteId}
          fontPairingId={template.fontPairingId}
          activePhotoName={adaptiveSourceName}
          onPaletteChange={(paletteId: PaletteId) =>
            setTemplate((prev) => ({ ...prev, paletteId }))
          }
          onFontChange={(fontPairingId: FontPairingId) =>
            setTemplate((prev) => ({ ...prev, fontPairingId }))
          }
          onOpenEditor={() => handleOpenEditor('style')}
        />

        {/* Smart Gallery with Floating Cards */}
        <SmartGallery
          offerings={template.offerings}
          onHoverOffering={(item) => setActiveOffering(item)}
          onSelectOffering={(item) => {
            setActiveOffering(item);
            setModalOffering(item);
          }}
          onBookOffering={handleBookOffering}
        />

        {/* Customizable Reservations & Orders Form */}
        <BookingFormSection
          profile={template.profile}
          offerings={template.offerings}
          customFields={template.customFields}
          preselectedOffering={preselectedForBooking}
          onRecordSubmission={(record) =>
            setSubmissions((prev) => [record, ...prev].slice(0, 50))
          }
          onPreviewUploadedImageColor={handleExtractFromDataUrl}
          onOpenFormEditor={() => handleOpenEditor('form')}
        />
      </main>

      <SiteFooter
        profile={template.profile}
        onOpenEditor={() => handleOpenEditor('business')}
      />

      {/* Floating Offering Lightbox Modal */}
      <OfferingModal
        offering={modalOffering}
        allOfferings={template.offerings}
        onClose={() => setModalOffering(null)}
        onNavigate={(next) => {
          setActiveOffering(next);
          setModalOffering(next);
        }}
        onBookOffering={handleBookOffering}
      />

      {/* Live Template Editor Slide-Over Drawer */}
      <TemplateEditorDrawer
        open={editorOpen}
        initialTab={editorTab}
        template={template}
        submissions={submissions}
        onClose={() => setEditorOpen(false)}
        onChangeTemplate={setTemplate}
        onResetTemplate={() => {
          setTemplate(DEFAULT_TEMPLATE);
          setActiveOffering(DEFAULT_TEMPLATE.offerings[0] ?? null);
          localStorage.removeItem(STORAGE_KEY_TEMPLATE);
        }}
        onClearSubmissions={() => {
          setSubmissions([]);
          localStorage.removeItem(STORAGE_KEY_SUBMISSIONS);
        }}
        onImageUploaded={handleExtractFromDataUrl}
      />
    </div>
  );
}
