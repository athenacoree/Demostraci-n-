import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  FileCode2,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BUSINESS_TYPE_LABELS,
  FONT_PAIRINGS,
  PALETTE_DEFINITIONS,
} from '../data/defaultTemplate';
import {
  AdaptiveDesignReport,
  BubblePhysicsMode,
  BusinessTemplate,
  BusinessType,
  CustomFieldType,
  CustomFormField,
  FontPairingId,
  FormMode,
  OfferingCategory,
  OfferingItem,
  PaletteId,
} from '../types/template';
import {
  exportProjectConfigJson,
  formatCurrency,
  formatFileSize,
} from '../utils/formatters';
import { compressFileToDataUrl } from '../utils/imageOptimizer';
import { downloadStandaloneStaticSite } from '../utils/staticExporter';

type EditorTab = 'business' | 'offerings' | 'design' | 'channels' | 'export';

interface AdminConsoleProps {
  template: BusinessTemplate;
  designReport: AdaptiveDesignReport;
  onExitToPublic: () => void;
  onChangeTemplate: (next: BusinessTemplate) => void;
  onResetTemplate: () => void;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  template,
  designReport,
  onExitToPublic,
  onChangeTemplate,
  onResetTemplate,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('business');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [lastExportSize, setLastExportSize] = useState<string | null>(null);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStatusMessage(null);
    setErrorMessage(null);
  }, [activeTab]);

  const updateProfile = <K extends keyof BusinessTemplate['profile']>(
    key: K,
    val: BusinessTemplate['profile'][K]
  ) => {
    onChangeTemplate({
      ...template,
      profile: { ...template.profile, [key]: val },
    });
  };

  const updateChannel = <
    K extends keyof BusinessTemplate['profile']['externalChannels']
  >(
    key: K,
    val: BusinessTemplate['profile']['externalChannels'][K]
  ) => {
    onChangeTemplate({
      ...template,
      profile: {
        ...template.profile,
        externalChannels: {
          ...template.profile.externalChannels,
          [key]: val,
        },
      },
    });
  };

  const updateOffering = (id: string, patch: Partial<OfferingItem>) => {
    onChangeTemplate({
      ...template,
      offerings: template.offerings.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        if (patch.price !== undefined) {
          merged.priceLabel = formatCurrency(patch.price, template.profile.currencySymbol);
        }
        return merged;
      }),
    });
  };

  const handleCompressUpload = async (
    file: File | undefined,
    onDone: (dataUrl: string) => void
  ) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const compressed = await compressFileToDataUrl(file, 1100, 0.8);
      onDone(compressed);
      setStatusMessage('Imagen optimizada e incrustada en el proyecto local.');
    } catch {
      setErrorMessage('No se pudo procesar la imagen seleccionada.');
    }
  };

  const handleExportStandalone = async () => {
    setExporting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const html = await downloadStandaloneStaticSite(template, designReport);
      const sizeBytes = new Blob([html]).size;
      setLastExportSize(formatFileSize(sizeBytes));
      setStatusMessage(
        `Sitio estático exportado como index.html (${formatFileSize(sizeBytes)}). No incluye el editor ni requiere servidor.`
      );
    } catch {
      setErrorMessage('No se pudo generar el archivo estático.');
    } finally {
      setExporting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--canvas)',
    border: '1px solid var(--border)',
    color: 'var(--ink)',
  };

  const tabs: { id: EditorTab; label: string }[] = [
    { id: 'business', label: 'Negocio' },
    { id: 'offerings', label: 'Servicios y fotos' },
    { id: 'design', label: 'Diseño adaptativo' },
    { id: 'channels', label: 'Canales y formulario' },
    { id: 'export', label: 'Exportar sitio' },
  ];

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: 'var(--canvas)', color: 'var(--ink)' }}
    >
      {/* Editor Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-xl"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 88%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onExitToPublic}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium hover:underline"
              style={{ color: 'var(--ink-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Vista previa pública
            </button>
            <span aria-hidden="true" style={{ color: 'var(--border)' }}>|</span>
            <h1 className="font-display text-lg font-medium">
              Editor local · {template.profile.name}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => exportProjectConfigJson(template)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium"
              style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink)' }}
            >
              <Download className="h-3.5 w-3.5" />
              Guardar JSON
            </button>
            <button
              type="button"
              onClick={handleExportStandalone}
              disabled={exporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold transition-transform hover:scale-[1.02] disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              {exporting ? 'Exportando...' : 'Exportar sitio estático'}
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-[1200px] gap-1.5 overflow-x-auto px-5 pb-3 sm:px-8">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--surface-subtle)',
                  color: active ? 'var(--accent-ink)' : 'var(--ink)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-5 py-8 sm:px-8 sm:py-10">
        <div
          className="mb-6 rounded-2xl px-4 py-3 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            color: 'var(--ink-muted)',
          }}
        >
          Modo editor local (sin servidor): los cambios se guardan en este navegador y en archivos JSON que puedes descargar. Al pulsar{' '}
          <strong style={{ color: 'var(--ink)' }}>Exportar sitio estático</strong> se descarga un{' '}
          <code>index.html</code> completamente independiente y sin el editor.
        </div>

        {statusMessage && (
          <div
            className="mb-6 flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              color: 'var(--accent)',
              border: '1px solid var(--border)',
            }}
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-2xl px-4 py-3 text-xs font-medium text-red-700"
            style={{
              backgroundColor: 'rgba(180, 60, 50, 0.1)',
              border: '1px solid rgba(180, 60, 50, 0.22)',
            }}
          >
            {errorMessage}
          </div>
        )}

        {/* TAB 1: BUSINESS IDENTITY */}
        {activeTab === 'business' && (
          <div
            className="grid grid-cols-1 gap-5 rounded-3xl p-6 sm:grid-cols-2 sm:p-8"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Nombre del negocio</label>
              <input
                type="text"
                value={template.profile.name}
                onChange={(e) => updateProfile('name', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Tipo de establecimiento (guía el diseño adaptativo)
              </label>
              <select
                value={template.profile.businessType}
                onChange={(e) => updateProfile('businessType', e.target.value as BusinessType)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              >
                {(Object.keys(BUSINESS_TYPE_LABELS) as BusinessType[]).map((key) => (
                  <option key={key} value={key}>
                    {BUSINESS_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Titular principal</label>
              <input
                type="text"
                value={template.profile.headlinePrimary}
                onChange={(e) => updateProfile('headlinePrimary', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Titular en cursiva</label>
              <input
                type="text"
                value={template.profile.headlineAccent}
                onChange={(e) => updateProfile('headlineAccent', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold">Subtítulo / especialidad</label>
              <input
                type="text"
                value={template.profile.subtitle}
                onChange={(e) => updateProfile('subtitle', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold">Descripción breve (portada)</label>
              <textarea
                rows={2}
                value={template.profile.description}
                onChange={(e) => updateProfile('description', e.target.value)}
                className="w-full resize-none rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold">Historia del establecimiento</label>
              <textarea
                rows={3}
                value={template.profile.aboutStory}
                onChange={(e) => updateProfile('aboutStory', e.target.value)}
                className="w-full resize-none rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Dirección</label>
              <input
                type="text"
                value={template.profile.location}
                onChange={(e) => updateProfile('location', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Horario</label>
              <input
                type="text"
                value={template.profile.hours}
                onChange={(e) => updateProfile('hours', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Moneda</label>
              <input
                type="text"
                value={template.profile.currencySymbol}
                onChange={(e) => {
                  const sym = e.target.value || '€';
                  onChangeTemplate({
                    ...template,
                    profile: { ...template.profile, currencySymbol: sym },
                    offerings: template.offerings.map((o) => ({
                      ...o,
                      priceLabel: formatCurrency(o.price, sym),
                    })),
                  });
                }}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold">Logotipo (opcional)</span>
              <div className="flex items-center gap-2">
                <label
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-medium"
                  style={{ backgroundColor: 'var(--surface-subtle)' }}
                >
                  <ImagePlus className="h-4 w-4" />
                  {template.profile.logoUrl ? 'Cambiar' : 'Subir logo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleCompressUpload(e.target.files?.[0], (url) =>
                        updateProfile('logoUrl', url)
                      )
                    }
                  />
                </label>
                {template.profile.logoUrl && (
                  <button
                    type="button"
                    onClick={() => updateProfile('logoUrl', '')}
                    className="cursor-pointer text-xs underline"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: OFFERINGS & LOCAL OPTIMIZED PHOTOS */}
        {activeTab === 'offerings' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Las imágenes se redimensionan y optimizan localmente para mantener la exportación ligera y rápida en Android.
              </p>
              <button
                type="button"
                onClick={() =>
                  onChangeTemplate({
                    ...template,
                    offerings: [
                      ...template.offerings,
                      {
                        id: `oferta-${Date.now()}`,
                        title: 'Nuevo servicio',
                        category: 'Experiencias',
                        shortNote: 'Descripción breve visible en la tarjeta',
                        description: 'Detalle completo del servicio o producto.',
                        price: 45,
                        priceLabel: formatCurrency(45, template.profile.currencySymbol),
                        durationOrUnit: 'Por sesión',
                        imageUrl: template.offerings[0]?.imageUrl ?? '',
                        imageAlt: 'Fotografía de servicio',
                        bubbleSize: 'md',
                        bookingMode: 'reservation',
                        featured: false,
                        fallbackColor: '#8d9689',
                      },
                    ],
                  })
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir servicio
              </button>
            </div>

            {template.offerings.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-1 gap-4 rounded-3xl p-5 sm:grid-cols-12"
                style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                <div className="sm:col-span-3">
                  <div
                    className="relative aspect-[4/3] overflow-hidden rounded-2xl"
                    style={{ backgroundColor: item.fallbackColor }}
                  >
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.imageAlt}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                    <label className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/45 text-xs font-medium text-white opacity-0 transition-opacity hover:opacity-100">
                      Cambiar foto
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleCompressUpload(e.target.files?.[0], (url) =>
                            updateOffering(item.id, { imageUrl: url, imageAlt: item.title })
                          )
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-3 sm:col-span-9">
                  <div className="flex items-start gap-2">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updateOffering(item.id, { title: e.target.value })}
                      className="flex-1 rounded-xl px-3 py-2 text-sm font-medium outline-none"
                      style={inputStyle}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChangeTemplate({
                          ...template,
                          offerings: template.offerings.filter((o) => o.id !== item.id),
                        })
                      }
                      className="cursor-pointer p-2 opacity-60 hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <input
                      type="number"
                      min={0}
                      value={item.price}
                      onChange={(e) =>
                        updateOffering(item.id, { price: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="font-mono-tabular rounded-xl px-3 py-2 text-xs outline-none"
                      style={inputStyle}
                    />
                    <select
                      value={item.category}
                      onChange={(e) =>
                        updateOffering(item.id, { category: e.target.value as OfferingCategory })
                      }
                      className="rounded-xl px-2 py-2 text-xs outline-none"
                      style={inputStyle}
                    >
                      <option value="Experiencias">Experiencias</option>
                      <option value="Pedidos">Pedidos</option>
                      <option value="Espacios">Espacios</option>
                    </select>
                    <select
                      value={item.bookingMode}
                      onChange={(e) =>
                        updateOffering(item.id, { bookingMode: e.target.value as FormMode })
                      }
                      className="rounded-xl px-2 py-2 text-xs outline-none"
                      style={inputStyle}
                    >
                      <option value="reservation">Reserva</option>
                      <option value="order">Pedido</option>
                    </select>
                    <label className="flex cursor-pointer items-center justify-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={item.featured}
                        onChange={(e) => updateOffering(item.id, { featured: e.target.checked })}
                      />
                      Destacado
                    </label>
                  </div>

                  <input
                    type="text"
                    value={item.shortNote}
                    onChange={(e) => updateOffering(item.id, { shortNote: e.target.value })}
                    placeholder="Resumen corto"
                    className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: ADAPTIVE DESIGN DIAGNOSTICS */}
        {activeTab === 'design' && (
          <div className="space-y-6">
            <div
              className="rounded-3xl p-6 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <h2 className="font-display text-2xl font-normal">
                Diagnóstico del diseño automático
              </h2>
              <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>
                {designReport.reasoningSummary}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Tono dominante</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className="h-5 w-5 rounded-full border border-black/15"
                      style={{ backgroundColor: designReport.dominantHex }}
                    />
                    <span className="font-mono-tabular text-xs font-medium">
                      {designReport.dominantHex}
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Contraste texto</p>
                  <p className="font-mono-tabular mt-2 text-base font-medium">
                    {designReport.contrastRatioText}:1
                  </p>
                </div>
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Contraste botón</p>
                  <p className="font-mono-tabular mt-2 text-base font-medium">
                    {designReport.contrastRatioAccent}:1
                  </p>
                </div>
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Fotos analizadas</p>
                  <p className="font-mono-tabular mt-2 text-base font-medium">
                    {designReport.analyzedImagesCount}
                  </p>
                </div>
              </div>
            </div>

            <div
              className="space-y-5 rounded-3xl p-6 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">Adaptación automática activa</p>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    Genera paleta, iluminación ambiental, tipografía y movimiento de burbujas automáticamente.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={template.design.autoAdapt}
                  onChange={(e) =>
                    onChangeTemplate({
                      ...template,
                      design: { ...template.design, autoAdapt: e.target.checked },
                    })
                  }
                  className="h-4 w-4"
                />
              </label>

              {!template.design.autoAdapt && (
                <div className="grid grid-cols-1 gap-4 border-t pt-5 sm:grid-cols-3" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Paleta</label>
                    <select
                      value={template.design.overridePaletteId ?? 'linen-olive'}
                      onChange={(e) =>
                        onChangeTemplate({
                          ...template,
                          design: {
                            ...template.design,
                            overridePaletteId: e.target.value as PaletteId,
                          },
                        })
                      }
                      className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                      style={inputStyle}
                    >
                      {PALETTE_DEFINITIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Tipografía</label>
                    <select
                      value={template.design.overrideFontPairingId ?? 'editorial'}
                      onChange={(e) =>
                        onChangeTemplate({
                          ...template,
                          design: {
                            ...template.design,
                            overrideFontPairingId: e.target.value as FontPairingId,
                          },
                        })
                      }
                      className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                      style={inputStyle}
                    >
                      {FONT_PAIRINGS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Burbujas</label>
                    <select
                      value={template.design.overrideBubbleMode ?? 'float'}
                      onChange={(e) =>
                        onChangeTemplate({
                          ...template,
                          design: {
                            ...template.design,
                            overrideBubbleMode: e.target.value as BubblePhysicsMode,
                          },
                        })
                      }
                      className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                      style={inputStyle}
                    >
                      <option value="float">Flotación pausada</option>
                      <option value="orbit">Órbita suave</option>
                      <option value="gravity">Gravedad asentada</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: EXTERNAL BOOKING CHANNELS & FORM */}
        {activeTab === 'channels' && (
          <div className="space-y-6">
            <div
              className="grid grid-cols-1 gap-5 rounded-3xl p-6 sm:grid-cols-2 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <div className="sm:col-span-2">
                <h2 className="font-display text-2xl font-normal">
                  Canales externos de reservas y contacto
                </h2>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Ninguna solicitud pasa por un servidor propio. Activa solo los proveedores reales que utilice tu negocio.
                </p>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)' }}>
                <span className="text-xs font-medium">Activar enlace directo de WhatsApp</span>
                <input
                  type="checkbox"
                  checked={template.profile.externalChannels.enableWhatsApp}
                  onChange={(e) => updateChannel('enableWhatsApp', e.target.checked)}
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)' }}>
                <span className="text-xs font-medium">Activar enlace de correo electrónico</span>
                <input
                  type="checkbox"
                  checked={template.profile.externalChannels.enableEmail}
                  onChange={(e) => updateChannel('enableEmail', e.target.checked)}
                />
              </label>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Número de WhatsApp</label>
                <input
                  type="text"
                  value={template.profile.whatsappPhone}
                  onChange={(e) => updateProfile('whatsappPhone', e.target.value)}
                  placeholder="34600123456"
                  className="font-mono-tabular w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Correo electrónico</label>
                <input
                  type="email"
                  value={template.profile.contactEmail}
                  onChange={(e) => updateProfile('contactEmail', e.target.value)}
                  className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  Enlace a plataforma externa (Calendly, TheFork, Fresha...)
                </label>
                <input
                  type="url"
                  value={template.profile.externalChannels.externalBookingUrl}
                  onChange={(e) => updateChannel('externalBookingUrl', e.target.value)}
                  placeholder="https://calendly.com/tu-negocio"
                  className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Texto del botón externo</label>
                <input
                  type="text"
                  value={template.profile.externalChannels.externalBookingLabel}
                  onChange={(e) => updateChannel('externalBookingLabel', e.target.value)}
                  placeholder="Reservar en agenda externa"
                  className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  Endpoint de formulario externo (Formspree / Tally)
                </label>
                <input
                  type="url"
                  value={template.profile.externalChannels.externalFormEndpoint}
                  onChange={(e) => updateChannel('externalFormEndpoint', e.target.value)}
                  placeholder="https://formspree.io/f/..."
                  className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Nombre del proveedor</label>
                <input
                  type="text"
                  value={template.profile.externalChannels.externalFormProviderName}
                  onChange={(e) => updateChannel('externalFormProviderName', e.target.value)}
                  placeholder="Formspree"
                  className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold">
                  Horarios disponibles (separados por coma)
                </label>
                <input
                  type="text"
                  value={template.profile.availableTimeSlots.join(', ')}
                  onChange={(e) =>
                    updateProfile(
                      'availableTimeSlots',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  className="font-mono-tabular w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>
            </div>

            <div
              className="space-y-3 rounded-3xl p-6 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Campos adicionales del formulario</span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeTemplate({
                      ...template,
                      customFields: [
                        ...template.customFields,
                        {
                          id: `campo-${Date.now()}`,
                          label: 'Nuevo campo',
                          type: 'text',
                          placeholder: 'Escribe aquí...',
                          required: false,
                          appliesTo: 'both',
                          options: ['Opción 1', 'Opción 2'],
                        },
                      ],
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <Plus className="h-3 w-3" />
                  Añadir
                </button>
              </div>

              {template.customFields.map((field: CustomFormField) => (
                <div
                  key={field.id}
                  className="grid grid-cols-1 gap-2 rounded-2xl p-3 sm:grid-cols-4"
                  style={{ backgroundColor: 'var(--canvas)', border: '1px solid var(--border)' }}
                >
                  <input
                    type="text"
                    value={field.label}
                    onChange={(e) =>
                      onChangeTemplate({
                        ...template,
                        customFields: template.customFields.map((f) =>
                          f.id === field.id ? { ...f, label: e.target.value } : f
                        ),
                      })
                    }
                    className="rounded-xl px-3 py-1.5 text-xs font-medium outline-none sm:col-span-2"
                    style={{ backgroundColor: 'var(--surface)', color: 'var(--ink)' }}
                  />
                  <select
                    value={field.type}
                    onChange={(e) =>
                      onChangeTemplate({
                        ...template,
                        customFields: template.customFields.map((f) =>
                          f.id === field.id
                            ? { ...f, type: e.target.value as CustomFieldType }
                            : f
                        ),
                      })
                    }
                    className="rounded-xl px-2 py-1.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--surface)', color: 'var(--ink)' }}
                  >
                    <option value="text">Texto</option>
                    <option value="textarea">Párrafo</option>
                    <option value="select">Lista</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeTemplate({
                        ...template,
                        customFields: template.customFields.filter((f) => f.id !== field.id),
                      })
                    }
                    className="cursor-pointer justify-self-end px-2 text-xs opacity-70 hover:opacity-100"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: STATIC SITE EXPORT & PROJECT BACKUP */}
        {activeTab === 'export' && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div
              className="flex flex-col justify-between gap-5 rounded-3xl p-6 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <div>
                <h2 className="font-display text-2xl font-normal">
                  Exportar sitio estático independiente
                </h2>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Genera un archivo <code>index.html</code> completo con todo el CSS, JavaScript e imágenes optimizadas incrustadas. No incluye el editor ni depende de Node.js o bases de datos.
                </p>
                <p className="mt-3 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Compatible directamente con GitHub Pages, Netlify, Cloudflare Pages o cualquier hosting tradicional.
                  {lastExportSize ? ` Última exportación: ${lastExportSize}.` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportStandalone}
                disabled={exporting}
                className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <FileCode2 className="h-4 w-4" />
                {exporting ? 'Generando archivo...' : 'Descargar index.html independiente'}
              </button>
            </div>

            <div
              className="flex flex-col justify-between gap-5 rounded-3xl p-6 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <div>
                <h2 className="font-display text-2xl font-normal">
                  Guardar o recuperar proyecto
                </h2>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Descarga un respaldo en JSON para continuar editando este negocio más adelante o reutilizar la estructura con otro cliente.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => exportProjectConfigJson(template)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink)' }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Guardar configuración JSON
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink)' }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Cargar JSON
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      try {
                        const parsed = JSON.parse(String(reader.result));
                        if (parsed?.profile && Array.isArray(parsed?.offerings)) {
                          onChangeTemplate(parsed as BusinessTemplate);
                          setStatusMessage('Proyecto cargado correctamente.');
                        } else {
                          setErrorMessage('El archivo no tiene el formato de esta plantilla.');
                        }
                      } catch {
                        setErrorMessage('No se pudo leer el archivo JSON.');
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    onResetTemplate();
                    setStatusMessage('Plantilla restaurada a los valores base.');
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium"
                  style={{
                    color: 'var(--ink-muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurar base
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
