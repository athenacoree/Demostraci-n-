import React, { useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FONT_PAIRINGS, PALETTE_DEFINITIONS } from '../data/defaultTemplate';
import {
  BusinessTemplate,
  CustomFieldType,
  CustomFormField,
  FormMode,
  OfferingCategory,
  OfferingItem,
  SubmissionRecord,
} from '../types/template';
import { exportTemplateJson, formatCurrency, formatDateSpanish } from '../utils/formatters';

export type EditorTab = 'business' | 'offerings' | 'style' | 'form' | 'inbox';

interface TemplateEditorDrawerProps {
  open: boolean;
  initialTab: EditorTab;
  template: BusinessTemplate;
  submissions: SubmissionRecord[];
  onClose: () => void;
  onChangeTemplate: (next: BusinessTemplate) => void;
  onResetTemplate: () => void;
  onClearSubmissions: () => void;
  onImageUploaded?: (dataUrl: string, name: string) => void;
}

export const TemplateEditorDrawer: React.FC<TemplateEditorDrawerProps> = ({
  open,
  initialTab,
  template,
  submissions,
  onClose,
  onChangeTemplate,
  onResetTemplate,
  onClearSubmissions,
  onImageUploaded,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>(initialTab);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setImportError(null);
      setImportSuccess(false);
    }
  }, [open, initialTab]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const updateProfile = <K extends keyof BusinessTemplate['profile']>(
    key: K,
    value: BusinessTemplate['profile'][K]
  ) => {
    onChangeTemplate({
      ...template,
      profile: {
        ...template.profile,
        [key]: value,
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

  const addOffering = () => {
    const newId = `oferta-${Date.now()}`;
    const newItem: OfferingItem = {
      id: newId,
      title: 'Nueva oferta',
      category: 'Experiencias',
      shortNote: 'Breve descripción de lo que incluye',
      description: 'Describe los detalles, materiales, horario o beneficios de esta experiencia o producto.',
      price: 45,
      priceLabel: formatCurrency(45, template.profile.currencySymbol),
      durationOrUnit: 'Por unidad',
      imageUrl: template.offerings[0]?.imageUrl ?? '',
      imageAlt: 'Nueva fotografía de servicio o producto',
      bubbleSize: 'md',
      bookingMode: 'reservation',
      featured: true,
      fallbackColor: '#8d9689',
    };
    onChangeTemplate({
      ...template,
      offerings: [...template.offerings, newItem],
    });
  };

  const removeOffering = (id: string) => {
    onChangeTemplate({
      ...template,
      offerings: template.offerings.filter((item) => item.id !== id),
    });
  };

  const handleUploadOfferingPhoto = (id: string, title: string, file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateOffering(id, { imageUrl: reader.result, imageAlt: title });
        if (onImageUploaded) {
          onImageUploaded(reader.result, title);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const addCustomField = () => {
    const field: CustomFormField = {
      id: `campo-${Date.now()}`,
      label: 'Nuevo campo',
      type: 'text',
      placeholder: 'Escribe aquí...',
      required: false,
      appliesTo: 'both',
      options: ['Opción 1', 'Opción 2'],
    };
    onChangeTemplate({
      ...template,
      customFields: [...template.customFields, field],
    });
  };

  const updateCustomField = (id: string, patch: Partial<CustomFormField>) => {
    onChangeTemplate({
      ...template,
      customFields: template.customFields.map((f) =>
        f.id === id ? { ...f, ...patch } : f
      ),
    });
  };

  const removeCustomField = (id: string) => {
    onChangeTemplate({
      ...template,
      customFields: template.customFields.filter((f) => f.id !== id),
    });
  };

  const handleImportJson = (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    setImportSuccess(false);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed?.profile || !Array.isArray(parsed?.offerings)) {
          setImportError('El archivo no tiene el formato válido de esta plantilla.');
          return;
        }
        onChangeTemplate(parsed);
        setImportSuccess(true);
      } catch {
        setImportError('No se pudo leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
  };

  const tabs: { id: EditorTab; label: string }[] = [
    { id: 'business', label: 'Negocio' },
    { id: 'offerings', label: 'Ofertas' },
    { id: 'style', label: 'Estilo' },
    { id: 'form', label: 'Formulario' },
    { id: 'inbox', label: `Solicitudes (${submissions.length})` },
  ];

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--canvas)',
    border: '1px solid var(--border)',
    color: 'var(--ink)',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Editor de plantilla"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/42 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-reveal flex h-full w-full max-w-xl flex-col shadow-2xl"
        style={{
          backgroundColor: 'var(--surface)',
          borderLeft: '1px solid var(--border)',
          color: 'var(--ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-4 border-b px-6 py-5"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 className="font-display text-2xl font-normal tracking-tight">
              Editar plantilla
            </h2>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Todos los cambios se guardan automáticamente en este navegador.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-black/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex gap-1.5 overflow-x-auto border-b px-5 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all"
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

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {activeTab === 'business' && (
            <div className="space-y-5">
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Titular (línea 1)</label>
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
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Subtítulo</label>
                <input
                  type="text"
                  value={template.profile.subtitle}
                  onChange={(e) => updateProfile('subtitle', e.target.value)}
                  className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">Descripción principal</label>
                <textarea
                  rows={3}
                  value={template.profile.description}
                  onChange={(e) => updateProfile('description', e.target.value)}
                  className="w-full resize-none rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Ubicación</label>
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
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold">
                    Número de WhatsApp (con código país)
                  </label>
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
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  URL de integración externa / Webhook (opcional)
                </label>
                <input
                  type="url"
                  value={template.profile.webhookUrl}
                  onChange={(e) => updateProfile('webhookUrl', e.target.value)}
                  placeholder="https://hook.eu1.make.com/..."
                  className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
                <p className="mt-1.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Compatible con Make, Zapier, n8n o tu propio endpoint JSON.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'offerings' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Edita nombres, precios y sube tus propias fotos para cada burbuja.
                </p>
                <button
                  type="button"
                  onClick={addOffering}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar
                </button>
              </div>

              {template.offerings.map((item) => (
                <div
                  key={item.id}
                  className="space-y-3 rounded-3xl p-4"
                  style={{
                    backgroundColor: 'var(--canvas)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl" style={{ backgroundColor: item.fallbackColor }}>
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.imageAlt}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}
                      <label className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/38 text-white opacity-0 transition-opacity hover:opacity-100">
                        <ImagePlus className="h-4 w-4" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadOfferingPhoto(item.id, item.title, e.target.files?.[0])
                          }
                        />
                      </label>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateOffering(item.id, { title: e.target.value })}
                        className="w-full rounded-xl px-3 py-1.5 text-sm font-medium outline-none"
                        style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={0}
                          value={item.price}
                          onChange={(e) =>
                            updateOffering(item.id, { price: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="font-mono-tabular w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                        />
                        <select
                          value={item.category}
                          onChange={(e) =>
                            updateOffering(item.id, { category: e.target.value as OfferingCategory })
                          }
                          className="w-full rounded-xl px-2 py-1.5 text-xs outline-none"
                          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                        >
                          <option value="Experiencias">Experiencias</option>
                          <option value="Pedidos">Pedidos</option>
                          <option value="Espacios">Espacios</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Eliminar ${item.title}`}
                      onClick={() => removeOffering(item.id)}
                      className="cursor-pointer p-2 opacity-60 hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={item.shortNote}
                    onChange={(e) => updateOffering(item.id, { shortNote: e.target.value })}
                    placeholder="Nota corta"
                    className="w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={item.bookingMode}
                      onChange={(e) =>
                        updateOffering(item.id, { bookingMode: e.target.value as FormMode })
                      }
                      className="rounded-xl px-2 py-1.5 text-xs outline-none"
                      style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                    >
                      <option value="reservation">Reserva</option>
                      <option value="order">Pedido</option>
                    </select>
                    <select
                      value={item.bubbleSize}
                      onChange={(e) =>
                        updateOffering(item.id, {
                          bubbleSize: e.target.value as OfferingItem['bubbleSize'],
                        })
                      }
                      className="rounded-xl px-2 py-1.5 text-xs outline-none"
                      style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                    >
                      <option value="sm">Burbuja S</option>
                      <option value="md">Burbuja M</option>
                      <option value="lg">Burbuja L</option>
                    </select>
                    <label
                      className="flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-medium"
                      style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink)' }}
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      Foto
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadOfferingPhoto(item.id, item.title, e.target.files?.[0])
                        }
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'style' && (
            <div className="space-y-7">
              <div>
                <h3 className="text-sm font-semibold">Paletas de colores</h3>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  El modo Adaptativa toma los matices directamente de cada fotografía que tocas o subes.
                </p>
                <div className="mt-3 space-y-2.5">
                  {PALETTE_DEFINITIONS.map((palette) => {
                    const active = template.paletteId === palette.id;
                    return (
                      <button
                        key={palette.id}
                        type="button"
                        onClick={() => onChangeTemplate({ ...template, paletteId: palette.id })}
                        className="flex w-full cursor-pointer items-center justify-between rounded-2xl p-3.5 text-left transition-all"
                        style={{
                          backgroundColor: active ? 'var(--surface-subtle)' : 'var(--canvas)',
                          border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                        }}
                      >
                        <div>
                          <p className="text-sm font-medium">{palette.name}</p>
                          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            {palette.description}
                          </p>
                        </div>
                        <div className="flex shrink-0 -space-x-1">
                          {palette.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="h-5 w-5 rounded-full border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold">Combinaciones tipográficas</h3>
                <div className="mt-3 space-y-2.5">
                  {FONT_PAIRINGS.map((font) => {
                    const active = template.fontPairingId === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => onChangeTemplate({ ...template, fontPairingId: font.id })}
                        className="block w-full cursor-pointer rounded-2xl p-4 text-left transition-all"
                        style={{
                          backgroundColor: active ? 'var(--surface-subtle)' : 'var(--canvas)',
                          border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                        }}
                      >
                        <p className="text-2xl font-normal" style={{ fontFamily: font.display }}>
                          {font.name}
                        </p>
                        <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {font.displayLabel} + {font.bodyLabel} · {font.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 border-t pt-6" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-sm font-semibold">Exportar o importar plantilla</h3>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => exportTemplateJson(template)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar JSON
                  </button>

                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      color: 'var(--ink)',
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Importar JSON
                  </button>
                  <input
                    ref={jsonInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => handleImportJson(e.target.files?.[0])}
                  />

                  <button
                    type="button"
                    onClick={onResetTemplate}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: 'transparent',
                      color: 'var(--ink-muted)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar ejemplo
                  </button>
                </div>
                {importError && (
                  <p className="text-xs text-red-600">{importError}</p>
                )}
                {importSuccess && (
                  <p className="text-xs" style={{ color: 'var(--accent)' }}>
                    Plantilla importada correctamente.
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'form' && (
            <div className="space-y-6">
              <div>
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

              <label className="flex cursor-pointer items-center justify-between rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)', border: '1px solid var(--border)' }}>
                <div>
                  <p className="text-sm font-medium">Permitir adjuntar archivos</p>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    Habilita la selección de imágenes o PDF en reservas y pedidos.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={template.profile.allowFileAttachments}
                  onChange={(e) => updateProfile('allowFileAttachments', e.target.checked)}
                  className="h-4 w-4"
                />
              </label>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Campos personalizados</h3>
                  <button
                    type="button"
                    onClick={addCustomField}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Añadir campo
                  </button>
                </div>

                {template.customFields.map((field) => (
                  <div
                    key={field.id}
                    className="space-y-3 rounded-2xl p-4"
                    style={{
                      backgroundColor: 'var(--canvas)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => updateCustomField(field.id, { label: e.target.value })}
                        className="flex-1 rounded-xl px-3 py-1.5 text-sm font-medium outline-none"
                        style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <button
                        type="button"
                        aria-label={`Eliminar campo ${field.label}`}
                        onClick={() => removeCustomField(field.id)}
                        className="cursor-pointer p-1.5 opacity-60 hover:opacity-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={field.type}
                        onChange={(e) =>
                          updateCustomField(field.id, { type: e.target.value as CustomFieldType })
                        }
                        className="rounded-xl px-2 py-1.5 text-xs outline-none"
                        style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      >
                        <option value="text">Texto corto</option>
                        <option value="textarea">Párrafo</option>
                        <option value="select">Lista desplegable</option>
                      </select>

                      <select
                        value={field.appliesTo}
                        onChange={(e) =>
                          updateCustomField(field.id, {
                            appliesTo: e.target.value as CustomFormField['appliesTo'],
                          })
                        }
                        className="rounded-xl px-2 py-1.5 text-xs outline-none"
                        style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      >
                        <option value="both">Ambos</option>
                        <option value="reservation">Solo reserva</option>
                        <option value="order">Solo pedido</option>
                      </select>

                      <label className="flex cursor-pointer items-center justify-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) =>
                            updateCustomField(field.id, { required: e.target.checked })
                          }
                        />
                        Obligatorio
                      </label>
                    </div>

                    {field.type === 'select' && (
                      <input
                        type="text"
                        value={(field.options ?? []).join(', ')}
                        onChange={(e) =>
                          updateCustomField(field.id, {
                            options: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Opciones separadas por coma"
                        className="w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                        style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'inbox' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Historial local de solicitudes generadas en este dispositivo.
                </p>
                {submissions.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearSubmissions}
                    className="cursor-pointer text-xs font-medium underline underline-offset-4"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Vaciar lista
                  </button>
                )}
              </div>

              {submissions.length === 0 ? (
                <div
                  className="rounded-3xl p-8 text-center text-sm"
                  style={{
                    backgroundColor: 'var(--canvas)',
                    border: '1px solid var(--border)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  Aún no hay reservas ni pedidos registrados.
                </div>
              ) : (
                submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="space-y-2 rounded-3xl p-4"
                    style={{
                      backgroundColor: 'var(--canvas)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ink-muted)' }}>
                      <span>
                        {sub.mode === 'reservation' ? 'Reserva' : 'Pedido'} · {sub.id}
                      </span>
                      <span className="font-mono-tabular">{sub.time}</span>
                    </div>
                    <p className="font-display text-lg" style={{ color: 'var(--ink)' }}>
                      {sub.offeringTitle}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {sub.customerName} · {sub.customerPhone} · {formatDateSpanish(sub.date)}
                    </p>
                    <div className="pt-2">
                      <a
                        href={sub.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold underline-offset-4 hover:underline"
                        style={{ color: 'var(--accent)' }}
                      >
                        Abrir en WhatsApp
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
