import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  ExternalLink,
  FileText,
  Minus,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BusinessProfile,
  CustomFormField,
  FormMode,
  OfferingItem,
  ReservationRecord,
} from '../types/template';
import {
  RESERVATION_STATUS_LABELS,
  buildReceiptContent,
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

type SubmissionStage = 'prepared' | 'sending' | 'received' | 'error';

interface BookingFormSectionProps {
  profile: BusinessProfile;
  offerings: OfferingItem[];
  customFields: CustomFormField[];
  serverConnected: boolean;
  cardRadiusPx: number;
  preselectedOffering: OfferingItem | null;
}

export const BookingFormSection: React.FC<BookingFormSectionProps> = ({
  profile,
  offerings,
  customFields,
  serverConnected,
  cardRadiusPx,
  preselectedOffering,
}) => {
  const [mode, setMode] = useState<FormMode>('reservation');
  const [offeringId, setOfferingId] = useState<string>(offerings[0]?.id ?? '');
  const [date, setDate] = useState<string>(getTomorrowDateISO());
  const [time, setTime] = useState<string>(
    profile.availableTimeSlots[1] ?? profile.availableTimeSlots[0] ?? '11:30'
  );
  const [quantity, setQuantity] = useState<number>(2);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<SelectedAttachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [stage, setStage] = useState<SubmissionStage>('prepared');
  const [formError, setFormError] = useState<string | null>(null);
  const [serverRecord, setServerRecord] = useState<ReservationRecord | null>(null);
  const [fallbackWhatsAppUrl, setFallbackWhatsAppUrl] = useState<string | null>(null);

  // Live reservation status lookup
  const [lookupCode, setLookupCode] = useState('');
  const [lookupPhoneLast4, setLookupPhoneLast4] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<ReservationRecord | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (preselectedOffering) {
      setMode(preselectedOffering.bookingMode);
      setOfferingId(preselectedOffering.id);
      setStage('prepared');
      setServerRecord(null);
      setFormError(null);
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

  const estimatedTotal = selectedOffering ? selectedOffering.price * quantity : 0;

  const processFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    Array.from(fileList)
      .slice(0, 5)
      .forEach((file) => {
        const id = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = () => {
            setAttachments((prev) => [
              ...prev.slice(0, 4),
              {
                id,
                name: file.name,
                sizeLabel: formatFileSize(file.size),
                type: file.type,
                previewUrl: typeof reader.result === 'string' ? reader.result : undefined,
              },
            ]);
          };
          reader.readAsDataURL(file);
        } else {
          setAttachments((prev) => [
            ...prev.slice(0, 4),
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFallbackWhatsAppUrl(null);

    if (!customerName.trim()) {
      setFormError('Indica tu nombre completo.');
      return;
    }
    if (customerPhone.replace(/[^\d]/g, '').length < 7) {
      setFormError('Introduce un número de teléfono o WhatsApp válido.');
      return;
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setFormError('El correo electrónico no tiene un formato válido.');
      return;
    }
    if (!date) {
      setFormError('Selecciona una fecha.');
      return;
    }

    for (const field of activeCustomFields) {
      if (field.required && !customValues[field.label]?.trim()) {
        setFormError(`Completa el campo obligatorio: ${field.label}.`);
        return;
      }
    }

    const cleanCustomValues = activeCustomFields.reduce<Record<string, string>>((acc, field) => {
      const val = customValues[field.label];
      if (val && val.trim()) acc[field.label] = val.trim();
      return acc;
    }, {});

    const payload = {
      mode,
      offeringId: selectedOffering?.id ?? '',
      offeringTitle: selectedOffering?.title ?? 'Solicitud personalizada',
      estimatedTotal,
      currencySymbol: profile.currencySymbol,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      date,
      time,
      quantity,
      notes: notes.trim(),
      customValues: cleanCustomValues,
      attachments: attachments.map((a) => ({
        name: a.name,
        sizeLabel: a.sizeLabel,
        type: a.type,
      })),
      businessName: profile.name,
      fallbackBusinessPhone: profile.whatsappPhone,
    };

    const backupText = buildSubmissionSummaryText(profile.name, payload);
    const backupWaUrl = buildWhatsAppUrl(profile.whatsappPhone, backupText);

    setStage('sending');
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.reservation) {
        setStage('error');
        setFallbackWhatsAppUrl(backupWaUrl);
        setFormError(
          data?.error ||
            'El servidor no pudo registrar la solicitud en este momento. No se ha confirmado ninguna reserva; puedes enviarla directamente por WhatsApp.'
        );
        return;
      }

      setServerRecord(data.reservation as ReservationRecord);
      setStage('received');
    } catch {
      setStage('error');
      setFallbackWhatsAppUrl(backupWaUrl);
      setFormError(
        'No hay conexión con el servidor de reservas. Tu solicitud solo está preparada localmente y NO ha sido recibida aún por el negocio.'
      );
    }
  };

  const handleLookupStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);

    const code = lookupCode.trim().toUpperCase();
    const last4 = lookupPhoneLast4.replace(/[^\d]/g, '').slice(-4);
    if (!code || last4.length < 4) {
      setLookupError('Ingresa el código de seguimiento y los últimos 4 dígitos del teléfono.');
      return;
    }

    setLookupLoading(true);
    try {
      const res = await fetch(
        `/api/reservations/status?code=${encodeURIComponent(code)}&phoneLast4=${encodeURIComponent(last4)}`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.reservation) {
        setLookupError(data?.error || 'No se encontró ninguna solicitud con esos datos.');
        return;
      }
      setLookupResult(data.reservation as ReservationRecord);
    } catch {
      setLookupError('No fue posible consultar el servidor en este momento.');
    } finally {
      setLookupLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--canvas)',
    border: '1px solid var(--border)',
    color: 'var(--ink)',
  };

  const currentStageIndex = (() => {
    if (serverRecord?.status === 'confirmed' || serverRecord?.status === 'completed') return 4;
    if (stage === 'received') return 3;
    if (stage === 'sending') return 2;
    return 1;
  })();

  const stages = [
    { step: 1, label: 'Solicitud preparada' },
    { step: 2, label: 'Solicitud enviada' },
    { step: 3, label: 'Solicitud recibida' },
    { step: 4, label: 'Confirmada por el negocio' },
  ];

  return (
    <section
      id="reservas"
      className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-16 sm:px-8 sm:py-24"
    >
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
        {/* Left context & honest status tracker */}
        <div className="lg:col-span-5">
          <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--ink-muted)' }}>
            Reservas y pedidos
          </p>
          <h2
            className="font-display text-balance mt-2 font-normal tracking-tight"
            style={{
              fontSize: 'clamp(1.95rem, 3.4vw, 3.1rem)',
              lineHeight: 1.08,
              color: 'var(--ink)',
            }}
          >
            Solicita tu{' '}
            <span className="italic font-light">
              {mode === 'reservation' ? 'reserva.' : 'pedido.'}
            </span>
          </h2>
          <p
            className="mt-4 max-w-[46ch] text-sm leading-relaxed sm:text-base"
            style={{ color: 'var(--ink-muted)' }}
          >
            {mode === 'reservation' ? profile.reservationLeadText : profile.orderLeadText}
          </p>

          {/* Segmented switcher: Reserva vs Pedido */}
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
                setStage('prepared');
                setServerRecord(null);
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
                setStage('prepared');
                setServerRecord(null);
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

          {/* Transparent 4-stage lifecycle progress */}
          <div
            className="mt-8 p-6"
            style={{
              borderRadius: `${cardRadiusPx}px`,
              backgroundColor: 'color-mix(in srgb, var(--surface) 80%, transparent)',
              border: '1px solid var(--border)',
            }}
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
              Estado del proceso
            </p>
            <ol className="mt-4 space-y-3">
              {stages.map((item) => {
                const done = currentStageIndex >= item.step;
                const isCurrent = currentStageIndex === item.step;
                return (
                  <li key={item.step} className="flex items-center gap-3 text-xs">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono-tabular text-[11px] font-medium"
                      style={{
                        backgroundColor: done ? 'var(--accent)' : 'var(--surface-subtle)',
                        color: done ? 'var(--accent-ink)' : 'var(--ink-muted)',
                      }}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : item.step}
                    </span>
                    <span
                      className={isCurrent ? 'font-semibold' : ''}
                      style={{ color: done ? 'var(--ink)' : 'var(--ink-muted)' }}
                    >
                      {item.label}
                    </span>
                  </li>
                );
              })}
            </ol>

            {!serverConnected && (
              <div
                className="mt-4 flex items-start gap-2 rounded-2xl p-3 text-xs"
                style={{
                  backgroundColor: 'rgba(180, 110, 30, 0.1)',
                  color: 'var(--ink)',
                  border: '1px solid rgba(180, 110, 30, 0.25)',
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  El servidor de reservas no responde ahora mismo. El formulario solo preparará el mensaje para que lo envíes por WhatsApp.
                </span>
              </div>
            )}

            <div
              className="mt-5 flex items-baseline justify-between border-t pt-4"
              style={{ borderColor: 'var(--border)' }}
            >
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Importe orientativo
              </span>
              <span
                className="font-mono-tabular text-xl font-medium"
                style={{ color: 'var(--ink)' }}
              >
                {formatCurrency(estimatedTotal, profile.currencySymbol)}
              </span>
            </div>
          </div>

          {/* Live status lookup by tracking code */}
          <form
            onSubmit={handleLookupStatus}
            className="mt-6 space-y-3 p-6"
            style={{
              borderRadius: `${cardRadiusPx}px`,
              backgroundColor: 'color-mix(in srgb, var(--surface) 64%, transparent)',
              border: '1px solid var(--border)',
            }}
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
              Consultar estado de mi solicitud
            </p>
            <div className="grid grid-cols-5 gap-2">
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="RES-1234"
                className="font-mono-tabular col-span-3 rounded-xl px-3 py-2 text-xs uppercase outline-none"
                style={inputStyle}
              />
              <input
                type="text"
                maxLength={4}
                value={lookupPhoneLast4}
                onChange={(e) => setLookupPhoneLast4(e.target.value)}
                placeholder="Últ. 4 tel."
                className="font-mono-tabular col-span-2 rounded-xl px-3 py-2 text-xs outline-none"
                style={inputStyle}
              />
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                color: 'var(--ink)',
              }}
            >
              <Search className="h-3.5 w-3.5" />
              {lookupLoading ? 'Consultando...' : 'Verificar estado'}
            </button>

            {lookupError && (
              <p className="text-xs text-red-700 dark:text-red-400">{lookupError}</p>
            )}

            {lookupResult && (
              <div
                className="mt-2 space-y-1.5 rounded-2xl p-3.5 text-xs"
                style={{
                  backgroundColor: 'var(--canvas)',
                  border: '1px solid var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-semibold" style={{ color: 'var(--ink)' }}>
                    {lookupResult.trackingCode}
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                    {RESERVATION_STATUS_LABELS[lookupResult.status]}
                  </span>
                </div>
                <p style={{ color: 'var(--ink-muted)' }}>
                  {lookupResult.offeringTitle} · {formatDateSpanish(lookupResult.date)} · {lookupResult.time}
                </p>
                {lookupResult.businessNote && (
                  <p className="pt-1 font-medium" style={{ color: 'var(--ink)' }}>
                    Respuesta: {lookupResult.businessNote}
                  </p>
                )}
              </div>
            )}
          </form>
        </div>

        {/* Right form container */}
        <div
          className="p-6 sm:p-9 lg:col-span-7"
          style={{
            borderRadius: `${cardRadiusPx + 4}px`,
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          {stage === 'received' && serverRecord ? (
            <div className="modal-reveal space-y-6">
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  {RESERVATION_STATUS_LABELS[serverRecord.status]} · {serverRecord.trackingCode}
                </p>
                <h3
                  className="font-display mt-2 text-3xl font-normal tracking-tight"
                  style={{ color: 'var(--ink)' }}
                >
                  Hemos recibido tu solicitud
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Tu solicitud quedó registrada en el sistema del establecimiento. Todavía está{' '}
                  <strong>pendiente de confirmación final por parte del negocio</strong>. Guarda tu
                  código <strong className="font-mono-tabular">{serverRecord.trackingCode}</strong>{' '}
                  para consultar el estado cuando quieras.
                </p>
              </div>

              <div
                className="space-y-2 rounded-2xl p-4 text-sm"
                style={{
                  backgroundColor: 'var(--canvas)',
                  border: '1px solid var(--border)',
                }}
              >
                <div className="flex justify-between gap-4">
                  <span style={{ color: 'var(--ink-muted)' }}>Servicio</span>
                  <span className="font-medium" style={{ color: 'var(--ink)' }}>
                    {serverRecord.offeringTitle}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span style={{ color: 'var(--ink-muted)' }}>Fecha y hora</span>
                  <span className="font-mono-tabular font-medium" style={{ color: 'var(--ink)' }}>
                    {formatDateSpanish(serverRecord.date)} · {serverRecord.time}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {serverRecord.mode === 'reservation' ? 'Personas' : 'Cantidad'}
                  </span>
                  <span className="font-mono-tabular font-medium" style={{ color: 'var(--ink)' }}>
                    {serverRecord.quantity}
                  </span>
                </div>
                <div className="flex justify-between gap-4 border-t pt-2" style={{ borderColor: 'var(--border)' }}>
                  <span style={{ color: 'var(--ink-muted)' }}>Notificación externa</span>
                  <span className="text-right text-xs font-medium" style={{ color: 'var(--ink)' }}>
                    {serverRecord.webhookStatus === 'sent'
                      ? 'Enviada al webhook configurado'
                      : serverRecord.webhookStatus === 'error'
                        ? serverRecord.webhookDetail || 'No entregada al webhook'
                        : 'Solo registro interno (sin webhook)'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={serverRecord.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  Acelerar por WhatsApp
                  <ExternalLink className="h-4 w-4" />
                </a>

                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `${serverRecord.trackingCode.toLowerCase()}.txt`,
                      buildReceiptContent(profile.name, serverRecord)
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-3 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    color: 'var(--ink)',
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Descargar comprobante
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStage('prepared');
                  setServerRecord(null);
                  setNotes('');
                  setAttachments([]);
                }}
                className="cursor-pointer text-xs font-medium underline underline-offset-4"
                style={{ color: 'var(--ink-muted)' }}
              >
                Realizar una nueva solicitud
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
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
                    className="w-full rounded-2xl px-4 py-3 text-sm outline-none"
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
                    Horario preferido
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
                    placeholder="Nombre y apellidos"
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
                    Teléfono o WhatsApp *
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

              {profile.allowFileAttachments && (
                <div>
                  <span className="mb-2 block text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                    Archivos de referencia (opcional)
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
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-5 text-center transition-colors"
                    style={{
                      backgroundColor: isDragging ? 'var(--surface-subtle)' : 'var(--canvas)',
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
                            onClick={() =>
                              setAttachments((prev) => prev.filter((a) => a.id !== file.id))
                            }
                            className="cursor-pointer p-1 opacity-70 hover:opacity-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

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
                  placeholder="Cuéntanos cualquier detalle importante para atenderte mejor..."
                  className="w-full resize-none rounded-2xl px-4 py-3 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="space-y-3 rounded-2xl px-4 py-3 text-xs font-medium"
                  style={{
                    backgroundColor: 'rgba(180, 60, 50, 0.1)',
                    color: '#a33329',
                    border: '1px solid rgba(180, 60, 50, 0.22)',
                  }}
                >
                  <p>{formError}</p>
                  {fallbackWhatsAppUrl && (
                    <a
                      href={fallbackWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4"
                    >
                      Enviar manualmente por WhatsApp
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  disabled={stage === 'sending'}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold transition-transform duration-150 hover:scale-[1.015] active:scale-[0.985] disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  <Send className="h-4 w-4" />
                  {stage === 'sending'
                    ? 'Enviando solicitud...'
                    : mode === 'reservation'
                      ? 'Enviar solicitud de reserva'
                      : 'Enviar solicitud de pedido'}
                </button>
                <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Pendiente de confirmación del negocio
                </span>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
