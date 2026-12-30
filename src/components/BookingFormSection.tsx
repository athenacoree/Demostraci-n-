import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Minus,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BusinessProfile,
  CustomFormField,
  FormMode,
  OfferingItem,
  SubmissionRecord,
} from '../types/template';
import {
  buildSubmissionSummaryText,
  buildWhatsAppUrl,
  downloadTextFile,
  formatCurrency,
  formatDateSpanish,
  formatFileSize,
  getTomorrowDateISO,
} from '../utils/formatters';

interface SelectedAttachment {
  id: string;
  name: string;
  sizeLabel: string;
  type: string;
  previewUrl?: string;
}

interface BookingFormSectionProps {
  profile: BusinessProfile;
  offerings: OfferingItem[];
  customFields: CustomFormField[];
  preselectedOffering: OfferingItem | null;
  onRecordSubmission: (record: SubmissionRecord) => void;
  onPreviewUploadedImageColor?: (dataUrl: string, name: string) => void;
  onOpenFormEditor: () => void;
}

export const BookingFormSection: React.FC<BookingFormSectionProps> = ({
  profile,
  offerings,
  customFields,
  preselectedOffering,
  onRecordSubmission,
  onPreviewUploadedImageColor,
  onOpenFormEditor,
}) => {
  const [mode, setMode] = useState<FormMode>('reservation');
  const [offeringId, setOfferingId] = useState<string>(offerings[0]?.id ?? '');
  const [date, setDate] = useState<string>(getTomorrowDateISO());
  const [time, setTime] = useState<string>(profile.availableTimeSlots[1] ?? profile.availableTimeSlots[0] ?? '11:30');
  const [quantity, setQuantity] = useState<number>(2);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<SelectedAttachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSendingWebhook, setIsSendingWebhook] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmedRecord, setConfirmedRecord] = useState<SubmissionRecord | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (preselectedOffering) {
      setMode(preselectedOffering.bookingMode);
      setOfferingId(preselectedOffering.id);
      setConfirmedRecord(null);
    }
  }, [preselectedOffering]);

  useEffect(() => {
    if (!offerings.some((o) => o.id === offeringId) && offerings[0]) {
      setOfferingId(offerings[0].id);
    }
  }, [offerings, offeringId]);

  const activeCustomFields = useMemo(
    () =>
      customFields.filter(
        (field) => field.appliesTo === 'both' || field.appliesTo === mode
      ),
    [customFields, mode]
  );

  const selectedOffering = useMemo(
    () => offerings.find((o) => o.id === offeringId) ?? offerings[0] ?? null,
    [offerings, offeringId]
  );

  const estimatedTotal = selectedOffering
    ? selectedOffering.price * quantity
    : 0;

  const processFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    Array.from(fileList).forEach((file) => {
      const id = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isImage = file.type.startsWith('image/');
      if (isImage) {
        const reader = new FileReader();
        reader.onload = () => {
          const previewUrl = typeof reader.result === 'string' ? reader.result : undefined;
          setAttachments((prev) => [
            ...prev,
            {
              id,
              name: file.name,
              sizeLabel: formatFileSize(file.size),
              type: file.type,
              previewUrl,
            },
          ]);
          if (previewUrl && onPreviewUploadedImageColor) {
            onPreviewUploadedImageColor(previewUrl, file.name);
          }
        };
        reader.readAsDataURL(file);
      } else {
        setAttachments((prev) => [
          ...prev,
          {
            id,
            name: file.name,
            sizeLabel: formatFileSize(file.size),
            type: file.type || 'documento',
          },
        ]);
      }
    });
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerName.trim()) {
      setFormError('Por favor indica tu nombre completo.');
      return;
    }
    if (customerPhone.replace(/[^\d]/g, '').length < 7) {
      setFormError('Por favor introduce un número de teléfono o WhatsApp válido.');
      return;
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setFormError('El correo electrónico no parece tener un formato válido.');
      return;
    }
    if (!date) {
      setFormError('Selecciona una fecha para tu solicitud.');
      return;
    }

    for (const field of activeCustomFields) {
      if (field.required && !customValues[field.label]?.trim()) {
        setFormError(`Completa el campo requerido: ${field.label}.`);
        return;
      }
    }

    const basePayload = {
      mode,
      offeringTitle: selectedOffering?.title ?? 'Solicitud personalizada',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      date,
      time,
      quantity,
      notes: notes.trim(),
      customValues: activeCustomFields.reduce<Record<string, string>>((acc, field) => {
        const val = customValues[field.label];
        if (val) acc[field.label] = val;
        return acc;
      }, {}),
      attachments: attachments.map((a) => ({
        name: a.name,
        sizeLabel: a.sizeLabel,
        type: a.type,
      })),
    };

    const summaryText = buildSubmissionSummaryText(profile.name, basePayload);
    const whatsappUrl = buildWhatsAppUrl(profile.whatsappPhone, summaryText);

    let webhookStatus: SubmissionRecord['webhookStatus'] = 'none';
    let webhookMessage: string | undefined;

    if (profile.webhookUrl.trim()) {
      setIsSendingWebhook(true);
      try {
        const res = await fetch(profile.webhookUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            business: profile.name,
            createdAt: new Date().toISOString(),
            estimatedTotal,
            currency: profile.currencySymbol,
            ...basePayload,
          }),
        });
        if (res.ok) {
          webhookStatus = 'sent';
          webhookMessage = 'Enviado también a la integración externa configurada.';
        } else {
          webhookStatus = 'error';
          webhookMessage = `La integración externa devolvió estado ${res.status}. Puedes confirmar por WhatsApp sin problema.`;
        }
      } catch {
        webhookStatus = 'error';
        webhookMessage =
          'No se pudo conectar con la URL externa (revisa CORS o red). Puedes confirmar directamente por WhatsApp.';
      } finally {
        setIsSendingWebhook(false);
      }
    }

    const record: SubmissionRecord = {
      id: `SOL-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      ...basePayload,
      whatsappUrl,
      webhookStatus,
      webhookMessage,
    };

    setConfirmedRecord(record);
    onRecordSubmission(record);
  };

  const handleCopySummary = async () => {
    if (!confirmedRecord) return;
    const text = buildSubmissionSummaryText(profile.name, confirmedRecord);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadReceipt = () => {
    if (!confirmedRecord) return;
    const text = [
      `Comprobante ${confirmedRecord.id} — ${profile.name}`,
      '--------------------------------------------------',
      buildSubmissionSummaryText(profile.name, confirmedRecord),
      '',
      `Estimado de referencia: ${formatCurrency(estimatedTotal, profile.currencySymbol)}`,
    ].join('\n');
    downloadTextFile(`${confirmedRecord.id.toLowerCase()}-solicitud.txt`, text);
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--canvas)',
    border: '1px solid var(--border)',
    color: 'var(--ink)',
  };

  return (
    <section
      id="reservas"
      className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
        {/* Left editorial column */}
        <div className="lg:col-span-5">
          <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--ink-muted)' }}>
            02. Reservas y pedidos
          </p>
          <h2
            className="font-display text-balance mt-2 font-normal tracking-tight"
            style={{
              fontSize: 'clamp(2rem, 3.5vw, 3.15rem)',
              lineHeight: 1.08,
              color: 'var(--ink)',
            }}
          >
            Personaliza tu{' '}
            <span className="italic font-light">
              {mode === 'reservation' ? 'visita.' : 'encargo.'}
            </span>
          </h2>
          <p
            className="mt-4 max-w-[46ch] text-base leading-relaxed"
            style={{ color: 'var(--ink-muted)' }}
          >
            {mode === 'reservation' ? profile.reservationLeadText : profile.orderLeadText}
          </p>

          {/* Segmented control: Reserva vs Pedido */}
          <div
            className="mt-7 inline-flex items-center gap-1 rounded-full p-1"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('reservation');
                setConfirmedRecord(null);
              }}
              className="cursor-pointer rounded-full px-5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200"
              style={{
                backgroundColor: mode === 'reservation' ? 'var(--surface)' : 'transparent',
                color: mode === 'reservation' ? 'var(--ink)' : 'var(--ink-muted)',
                boxShadow: mode === 'reservation' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              Reserva
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('order');
                setConfirmedRecord(null);
              }}
              className="cursor-pointer rounded-full px-5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200"
              style={{
                backgroundColor: mode === 'order' ? 'var(--surface)' : 'transparent',
                color: mode === 'order' ? 'var(--ink)' : 'var(--ink-muted)',
                boxShadow: mode === 'order' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              Pedido
            </button>
          </div>

          {/* Live summary preview card */}
          <div
            className="mt-9 rounded-[28px] p-6"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--surface) 78%, transparent)',
              border: '1px solid var(--border)',
              backdropFilter: 'blur(18px)',
              WebkitBackdropFilter: 'blur(18px)',
            }}
          >
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ink-muted)' }}>
              <span>Resumen de solicitud</span>
              <span>Confirmación directa</span>
            </div>

            {selectedOffering && (
              <div className="mt-4 flex items-center gap-4">
                <img
                  src={selectedOffering.imageUrl}
                  alt={selectedOffering.imageAlt}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-2xl object-cover"
                  style={{ backgroundColor: selectedOffering.fallbackColor }}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display truncate text-xl font-normal" style={{ color: 'var(--ink)' }}>
                    {selectedOffering.title}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {selectedOffering.durationOrUnit}
                  </p>
                </div>
              </div>
            )}

            <dl className="mt-5 space-y-2.5 border-t pt-4 text-sm" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between gap-4">
                <dt style={{ color: 'var(--ink-muted)' }}>Fecha</dt>
                <dd className="text-right font-medium capitalize" style={{ color: 'var(--ink)' }}>
                  {formatDateSpanish(date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt style={{ color: 'var(--ink-muted)' }}>Hora</dt>
                <dd className="font-mono-tabular font-medium" style={{ color: 'var(--ink)' }}>
                  {time}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt style={{ color: 'var(--ink-muted)' }}>
                  {mode === 'reservation' ? 'Personas' : 'Cantidad'}
                </dt>
                <dd className="font-mono-tabular font-medium" style={{ color: 'var(--ink)' }}>
                  {quantity}
                </dd>
              </div>
              {attachments.length > 0 && (
                <div className="flex items-center justify-between gap-4">
                  <dt style={{ color: 'var(--ink-muted)' }}>Archivos</dt>
                  <dd className="font-mono-tabular font-medium" style={{ color: 'var(--ink)' }}>
                    {attachments.length}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                <dt className="font-medium" style={{ color: 'var(--ink)' }}>
                  Estimado orientativo
                </dt>
                <dd className="font-mono-tabular text-xl font-medium" style={{ color: 'var(--ink)' }}>
                  {formatCurrency(estimatedTotal, profile.currencySymbol)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
              <span>{profile.location}</span>
              <button
                type="button"
                onClick={onOpenFormEditor}
                className="cursor-pointer font-semibold underline-offset-4 hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Editar campos
              </button>
            </div>
          </div>
        </div>

        {/* Right interactive form card */}
        <div
          className="rounded-[32px] p-6 sm:p-9 lg:col-span-7"
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          {confirmedRecord ? (
            <div className="modal-reveal flex flex-col gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
                  <Check className="h-4 w-4" />
                  <span>Solicitud preparada · {confirmedRecord.id}</span>
                </div>
                <h3
                  className="font-display mt-2 text-3xl font-normal tracking-tight"
                  style={{ color: 'var(--ink)' }}
                >
                  Todo listo para confirmar
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Hemos redactado el mensaje con todos tus datos para enviarlo por WhatsApp en un toque.
                  {confirmedRecord.webhookMessage ? ` ${confirmedRecord.webhookMessage}` : ''}
                </p>
              </div>

              <pre
                className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-2xl p-4 font-sans text-sm leading-relaxed"
                style={{
                  backgroundColor: 'var(--canvas)',
                  border: '1px solid var(--border)',
                  color: 'var(--ink)',
                }}
              >
                {buildSubmissionSummaryText(profile.name, confirmedRecord)}
              </pre>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={confirmedRecord.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  Confirmar por WhatsApp
                  <ExternalLink className="h-4 w-4" />
                </a>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-3 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    color: 'var(--ink)',
                  }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copiado' : 'Copiar mensaje'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-3 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    color: 'var(--ink)',
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Descargar resumen
                </button>
              </div>

              <button
                type="button"
                onClick={() => setConfirmedRecord(null)}
                className="w-fit cursor-pointer text-xs font-medium underline underline-offset-4"
                style={{ color: 'var(--ink-muted)' }}
              >
                Hacer otra solicitud o modificar datos
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {/* Offering & Quantity */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="booking-offering"
                    className="mb-2 block text-xs font-semibold"
                    style={{ color: 'var(--ink)' }}
                  >
                    {mode === 'reservation' ? 'Experiencia o espacio' : 'Producto o encargo'}
                  </label>
                  <select
                    id="booking-offering"
                    value={offeringId}
                    onChange={(e) => setOfferingId(e.target.value)}
                    className="w-full rounded-2xl px-4 py-3 text-sm outline-none transition-colors"
                    style={inputStyle}
                  >
                    {offerings.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} — {item.priceLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                    {mode === 'reservation' ? 'Personas' : 'Cantidad'}
                  </span>
                  <div
                    className="flex h-[46px] items-center justify-between rounded-2xl px-2"
                    style={inputStyle}
                  >
                    <button
                      type="button"
                      aria-label="Disminuir"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-black/5"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tabular text-sm font-medium">{quantity}</span>
                    <button
                      type="button"
                      aria-label="Aumentar"
                      onClick={() => setQuantity((q) => Math.min(30, q + 1))}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-black/5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Date + Time Slots */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="booking-date"
                    className="mb-2 block text-xs font-semibold"
                    style={{ color: 'var(--ink)' }}
                  >
                    Fecha deseada
                  </label>
                  <input
                    id="booking-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="font-mono-tabular w-full rounded-2xl px-4 py-3 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <span className="mb-2 block text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                    Horario disponible
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {profile.availableTimeSlots.map((slot) => {
                      const active = time === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setTime(slot)}
                          className="font-mono-tabular cursor-pointer rounded-xl py-2.5 text-xs font-medium whitespace-nowrap transition-all duration-150"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--canvas)',
                            color: active ? 'var(--accent-ink)' : 'var(--ink)',
                            border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                          }}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Customer info */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="booking-name"
                    className="mb-2 block text-xs font-semibold"
                    style={{ color: 'var(--ink)' }}
                  >
                    Nombre completo *
                  </label>
                  <input
                    id="booking-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej. Sofía Morales"
                    className="w-full rounded-2xl px-4 py-3 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="booking-phone"
                    className="mb-2 block text-xs font-semibold"
                    style={{ color: 'var(--ink)' }}
                  >
                    WhatsApp o teléfono *
                  </label>
                  <input
                    id="booking-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+34 600 000 000"
                    className="font-mono-tabular w-full rounded-2xl px-4 py-3 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-email"
                  className="mb-2 block text-xs font-semibold"
                  style={{ color: 'var(--ink)' }}
                >
                  Correo electrónico (opcional)
                </label>
                <input
                  id="booking-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="w-full rounded-2xl px-4 py-3 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              {/* Dynamic Customizable Fields */}
              {activeCustomFields.length > 0 && (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {activeCustomFields.map((field) => (
                    <div
                      key={field.id}
                      className={field.type === 'textarea' ? 'sm:col-span-2' : ''}
                    >
                      <label
                        htmlFor={`custom-${field.id}`}
                        className="mb-2 block text-xs font-semibold"
                        style={{ color: 'var(--ink)' }}
                      >
                        {field.label} {field.required ? '*' : ''}
                      </label>

                      {field.type === 'select' ? (
                        <select
                          id={`custom-${field.id}`}
                          value={customValues[field.label] ?? ''}
                          onChange={(e) =>
                            setCustomValues((prev) => ({
                              ...prev,
                              [field.label]: e.target.value,
                            }))
                          }
                          className="w-full rounded-2xl px-4 py-3 text-sm outline-none"
                          style={inputStyle}
                        >
                          <option value="">{field.placeholder || 'Selecciona...'}</option>
                          {(field.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'textarea' ? (
                        <textarea
                          id={`custom-${field.id}`}
                          rows={2}
                          value={customValues[field.label] ?? ''}
                          onChange={(e) =>
                            setCustomValues((prev) => ({
                              ...prev,
                              [field.label]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className="w-full resize-none rounded-2xl px-4 py-3 text-sm outline-none"
                          style={inputStyle}
                        />
                      ) : (
                        <input
                          id={`custom-${field.id}`}
                          type="text"
                          value={customValues[field.label] ?? ''}
                          onChange={(e) =>
                            setCustomValues((prev) => ({
                              ...prev,
                              [field.label]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className="w-full rounded-2xl px-4 py-3 text-sm outline-none"
                          style={inputStyle}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* File selection & preview */}
              {profile.allowFileAttachments && (
                <div>
                  <span className="mb-2 block text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                    Archivos o referencias visuales (opcional)
                  </span>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      processFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-6 text-center transition-colors"
                    style={{
                      backgroundColor: isDragging
                        ? 'var(--surface-subtle)'
                        : 'var(--canvas)',
                      borderColor: isDragging ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <Upload className="h-5 w-5" style={{ color: 'var(--ink-muted)' }} />
                    <p className="mt-2 text-xs font-medium" style={{ color: 'var(--ink)' }}>
                      Pulsa o arrastra tus archivos aquí
                    </p>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {profile.fileAttachmentHint}
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx"
                      onChange={(e) => processFiles(e.target.files)}
                      className="hidden"
                    />
                  </div>

                  {attachments.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {attachments.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center gap-2.5 rounded-2xl p-2 pr-3"
                          style={{
                            backgroundColor: 'var(--canvas)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          {file.previewUrl ? (
                            <img
                              src={file.previewUrl}
                              alt={file.name}
                              className="h-9 w-9 rounded-xl object-cover"
                            />
                          ) : (
                            <div
                              className="flex h-9 w-9 items-center justify-center rounded-xl"
                              style={{ backgroundColor: 'var(--surface-subtle)' }}
                            >
                              <FileText className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
                            </div>
                          )}
                          <div className="max-w-[140px]">
                            <p className="truncate text-xs font-medium" style={{ color: 'var(--ink)' }}>
                              {file.name}
                            </p>
                            <p className="font-mono-tabular text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              {file.sizeLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Quitar ${file.name}`}
                            onClick={() => removeAttachment(file.id)}
                            className="cursor-pointer p-1 opacity-70 hover:opacity-100"
                            style={{ color: 'var(--ink)' }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Extra notes */}
              <div>
                <label
                  htmlFor="booking-notes"
                  className="mb-2 block text-xs font-semibold"
                  style={{ color: 'var(--ink)' }}
                >
                  Comentarios adicionales
                </label>
                <textarea
                  id="booking-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Cuéntanos cualquier detalle útil para atenderte mejor..."
                  className="w-full resize-none rounded-2xl px-4 py-3 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-2xl px-4 py-3 text-xs font-medium"
                  style={{
                    backgroundColor: 'rgba(180, 60, 50, 0.1)',
                    color: '#a33329',
                    border: '1px solid rgba(180, 60, 50, 0.22)',
                  }}
                >
                  {formError}
                </p>
              )}

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  disabled={isSendingWebhook}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold transition-transform duration-150 hover:scale-[1.015] active:scale-[0.985] disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  <Send className="h-4 w-4" />
                  {isSendingWebhook
                    ? 'Preparando solicitud...'
                    : mode === 'reservation'
                      ? 'Confirmar reserva por WhatsApp'
                      : 'Confirmar pedido por WhatsApp'}
                </button>
                <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {profile.webhookUrl.trim()
                    ? 'WhatsApp + integración externa activa'
                    : 'Sin cargo previo · confirmación directa'}
                </span>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
