import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  Send,
} from 'lucide-react';
import {
  BusinessProfile,
  CustomFormField,
  FormMode,
  OfferingItem,
} from '../types/template';
import {
  buildMailtoUrl,
  buildSubmissionSummaryText,
  buildWhatsAppUrl,
  formatCurrency,
  formatDateSpanish,
  getTomorrowDateISO,
  isSafeExternalUrl,
} from '../utils/formatters';

interface BookingFormSectionProps {
  profile: BusinessProfile;
  offerings: OfferingItem[];
  customFields: CustomFormField[];
  cardRadiusPx: number;
  preselectedOffering: OfferingItem | null;
}

export const BookingFormSection: React.FC<BookingFormSectionProps> = ({
  profile,
  offerings,
  customFields,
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

  const [formError, setFormError] = useState<string | null>(null);
  const [externalSending, setExternalSending] = useState(false);
  const [externalResult, setExternalResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (preselectedOffering) {
      setMode(preselectedOffering.bookingMode);
      setOfferingId(preselectedOffering.id);
      setExternalResult(null);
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

  const buildCurrentSummary = () =>
    buildSubmissionSummaryText(profile.name, {
      mode,
      offeringTitle: selectedOffering?.title ?? 'Consulta personalizada',
      date,
      time,
      quantity,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      notes: notes.trim(),
      customValues: activeCustomFields.reduce<Record<string, string>>((acc, field) => {
        const val = customValues[field.label];
        if (val && val.trim()) acc[field.label] = val.trim();
        return acc;
      }, {}),
    });

  const validateRequired = (): boolean => {
    setFormError(null);
    if (!customerName.trim()) {
      setFormError('Indica tu nombre antes de continuar.');
      return false;
    }
    if (!date) {
      setFormError('Selecciona una fecha.');
      return false;
    }
    for (const field of activeCustomFields) {
      if (field.required && !customValues[field.label]?.trim()) {
        setFormError(`Completa el campo obligatorio: ${field.label}.`);
        return false;
      }
    }
    return true;
  };

  const whatsappUrl = useMemo(() => {
    return buildWhatsAppUrl(profile.whatsappPhone, buildCurrentSummary());
  }, [
    profile.name,
    profile.whatsappPhone,
    mode,
    selectedOffering,
    date,
    time,
    quantity,
    customerName,
    customerPhone,
    customerEmail,
    notes,
    customValues,
    activeCustomFields,
  ]);

  const mailtoUrl = useMemo(() => {
    const subject = `${mode === 'reservation' ? 'Reserva' : 'Pedido'} — ${profile.name}`;
    return buildMailtoUrl(profile.contactEmail, subject, buildCurrentSummary());
  }, [
    profile.name,
    profile.contactEmail,
    mode,
    selectedOffering,
    date,
    time,
    quantity,
    customerName,
    customerPhone,
    customerEmail,
    notes,
    customValues,
    activeCustomFields,
  ]);

  const hasExternalBookingLink = isSafeExternalUrl(profile.externalChannels.externalBookingUrl);
  const hasExternalFormEndpoint = isSafeExternalUrl(profile.externalChannels.externalFormEndpoint);
  const canUseWhatsApp = profile.externalChannels.enableWhatsApp && profile.whatsappPhone.trim().length > 0;
  const canUseEmail = profile.externalChannels.enableEmail && profile.contactEmail.trim().length > 0;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildCurrentSummary());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleExternalFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasExternalFormEndpoint) return;
    if (!validateRequired()) return;

    const provider = profile.externalChannels.externalFormProviderName || 'proveedor externo';
    setExternalSending(true);
    setExternalResult(null);

    try {
      const res = await fetch(profile.externalChannels.externalFormEndpoint.trim(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          negocio: profile.name,
          tipo: mode === 'reservation' ? 'Reserva' : 'Pedido',
          servicio: selectedOffering?.title ?? 'Consulta',
          fecha: date,
          hora: time,
          cantidad: quantity,
          nombre: customerName.trim(),
          telefono: customerPhone.trim(),
          correo: customerEmail.trim(),
          resumen: buildCurrentSummary(),
        }),
      });
      if (res.ok) {
        setExternalResult({
          ok: true,
          text: `Solicitud entregada al servicio externo (${provider}). La confirmación final depende del negocio.`,
        });
      } else {
        setExternalResult({
          ok: false,
          text: `El servicio externo (${provider}) respondió con error HTTP ${res.status}. Usa WhatsApp o correo.`,
        });
      }
    } catch {
      setExternalResult({
        ok: false,
        text: `No se pudo conectar con ${provider}. Puedes enviar tu mensaje directamente por WhatsApp o correo.`,
      });
    } finally {
      setExternalSending(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--canvas)',
    border: '1px solid var(--border)',
    color: 'var(--ink)',
  };

  return (
    <section
      id="reservas"
      className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-16 sm:px-8 sm:py-24"
    >
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
        {/* Left info column */}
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
            Prepara tu{' '}
            <span className="italic font-light">
              {mode === 'reservation' ? 'solicitud.' : 'encargo.'}
            </span>
          </h2>
          <p
            className="mt-4 max-w-[46ch] text-sm leading-relaxed sm:text-base"
            style={{ color: 'var(--ink-muted)' }}
          >
            {mode === 'reservation' ? profile.reservationLeadText : profile.orderLeadText}
          </p>

          {/* Segmented mode switch */}
          <div
            className="mt-7 inline-flex items-center gap-1 rounded-full p-1"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
            }}
          >
            <button
              type="button"
              onClick={() => setMode('reservation')}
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
              onClick={() => setMode('order')}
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

          {/* Transparent static site disclosure */}
          <div
            className="mt-8 space-y-4 p-6"
            style={{
              borderRadius: `${cardRadiusPx}px`,
              backgroundColor: 'color-mix(in srgb, var(--surface) 78%, transparent)',
              border: '1px solid var(--border)',
            }}
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
              Resumen orientativo
            </p>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt style={{ color: 'var(--ink-muted)' }}>Selección</dt>
                <dd className="text-right font-medium" style={{ color: 'var(--ink)' }}>
                  {selectedOffering?.title ?? '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt style={{ color: 'var(--ink-muted)' }}>Fecha</dt>
                <dd className="text-right capitalize" style={{ color: 'var(--ink)' }}>
                  {formatDateSpanish(date)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt style={{ color: 'var(--ink-muted)' }}>Hora</dt>
                <dd className="font-mono-tabular" style={{ color: 'var(--ink)' }}>
                  {time}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                <dt className="font-medium" style={{ color: 'var(--ink)' }}>
                  Estimado
                </dt>
                <dd className="font-mono-tabular text-xl font-medium" style={{ color: 'var(--ink)' }}>
                  {formatCurrency(estimatedTotal, profile.currencySymbol)}
                </dd>
              </div>
            </dl>

            <p className="border-t pt-3 text-xs leading-relaxed" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
              Esta web es estática y no guarda tus datos en ningún servidor propio. El envío se realiza únicamente a través de un servicio externo (WhatsApp, tu correo electrónico o el proveedor enlazado).
            </p>

            {hasExternalBookingLink && (
              <a
                href={profile.externalChannels.externalBookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border)',
                }}
              >
                {profile.externalChannels.externalBookingLabel || 'Abrir plataforma externa de reservas'}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Right composer form */}
        <div
          className="p-6 sm:p-9 lg:col-span-7"
          style={{
            borderRadius: `${cardRadiusPx + 4}px`,
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <form onSubmit={handleExternalFormSubmit} className="space-y-6" noValidate>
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
                  Nombre completo
                </label>
                <input
                  id="booking-name"
                  type="text"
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
                  Teléfono o WhatsApp
                </label>
                <input
                  id="booking-phone"
                  type="tel"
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
                placeholder="Alergias, indicaciones de entrega o cualquier detalle relevante..."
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

            {externalResult && (
              <p
                className="rounded-2xl px-4 py-3 text-xs font-medium"
                style={{
                  backgroundColor: externalResult.ok
                    ? 'var(--surface-subtle)'
                    : 'rgba(180, 60, 50, 0.1)',
                  color: externalResult.ok ? 'var(--accent)' : '#a33329',
                  border: '1px solid var(--border)',
                }}
              >
                {externalResult.text}
              </p>
            )}

            {/* Honest external dispatch actions */}
            <div className="space-y-3 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Elige cómo deseas enviar tu mensaje (gestionado por el proveedor seleccionado):
              </p>

              <div className="flex flex-wrap items-center gap-3">
                {canUseWhatsApp && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-transform duration-150 hover:scale-[1.015] active:scale-[0.985]"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    <MessageCircle className="h-4 w-4" />
                    Enviar por WhatsApp
                  </a>
                )}

                {canUseEmail && (
                  <a
                    href={mailtoUrl}
                    className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Enviar por correo
                  </a>
                )}

                {hasExternalFormEndpoint && (
                  <button
                    type="submit"
                    disabled={externalSending}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {externalSending
                      ? 'Enviando...'
                      : `Enviar vía ${profile.externalChannels.externalFormProviderName || 'servicio externo'}`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-3 text-xs font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copiado' : 'Copiar texto'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
