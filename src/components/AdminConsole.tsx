import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Save,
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
  ReservationRecord,
  ReservationStatus,
} from '../types/template';
import {
  RESERVATION_STATUS_LABELS,
  exportTemplateJson,
  formatCurrency,
  formatDateSpanish,
} from '../utils/formatters';

type AdminTab = 'reservations' | 'business' | 'offerings' | 'design' | 'form';

interface AdminConsoleProps {
  template: BusinessTemplate;
  designReport: AdaptiveDesignReport;
  onExitToPublic: () => void;
  onTemplateSaved: (next: BusinessTemplate) => void;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  template,
  designReport,
  onExitToPublic,
  onTemplateSaved,
}) => {
  // Opaque Bearer token kept strictly in React memory (never persisted to localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [usingEnvOverride, setUsingEnvOverride] = useState(false);
  const [usingDefaultBootstrap, setUsingDefaultBootstrap] = useState(false);

  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('reservations');
  const [draft, setDraft] = useState<BusinessTemplate>(template);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Webhook probe
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookTestMsg, setWebhookTestMsg] = useState<string | null>(null);

  // Password change
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(template);
  }, [template]);

  const loadAdminData = async (token: string) => {
    const res = await fetch('/api/admin/template', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      setAuthToken(null);
      setLoginError('Tu sesión expiró. Inicia sesión de nuevo.');
      return;
    }
    const data = await res.json();
    if (data?.template) {
      setDraft(data.template as BusinessTemplate);
      onTemplateSaved(data.template as BusinessTemplate);
    }
    if (Array.isArray(data?.reservations)) {
      setReservations(data.reservations as ReservationRecord[]);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        setLoginError(data?.error || 'Contraseña incorrecta.');
        return;
      }
      setAuthToken(data.token);
      setUsingEnvOverride(Boolean(data.usingEnvOverride));
      setUsingDefaultBootstrap(Boolean(data.usingDefaultBootstrap));
      setPasswordInput('');
      await loadAdminData(data.token);
    } catch {
      setLoginError('No se pudo conectar con el servidor de autenticación.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
    setReservations([]);
    onExitToPublic();
  };

  const handleSaveTemplate = async () => {
    if (!authToken) return;
    setSaving(true);
    setSaveMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/admin/template', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ template: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data?.error || 'No se pudieron guardar los cambios.');
        return;
      }
      onTemplateSaved(draft);
      setSaveMessage('Cambios publicados correctamente en el servidor.');
    } catch {
      setErrorMessage('Error de red al guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  const uploadImageToServer = async (file: File): Promise<string | null> => {
    if (!authToken || !file.type.startsWith('image/')) return null;
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
    if (!dataUrl) return null;

    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ dataUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.url) {
      setErrorMessage(data?.error || 'No se pudo subir la imagen.');
      return null;
    }
    return data.url as string;
  };

  const handleUpdateReservation = async (
    id: string,
    patch: { status?: ReservationStatus; businessNote?: string }
  ) => {
    if (!authToken) return;
    const res = await fetch(`/api/admin/reservations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.reservation) {
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? (data.reservation as ReservationRecord) : r))
      );
    }
  };

  const handleDeleteReservation = async (id: string) => {
    if (!authToken) return;
    const res = await fetch(`/api/admin/reservations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setReservations((prev) => prev.filter((r) => r.id !== id));
    }
  };

  const handleTestWebhook = async () => {
    if (!authToken) return;
    setTestingWebhook(true);
    setWebhookTestMsg(null);
    try {
      const res = await fetch('/api/admin/test-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ webhookUrl: draft.profile.webhookUrl }),
      });
      const data = await res.json().catch(() => ({}));
      setWebhookTestMsg(data?.message || data?.error || 'No se pudo probar el webhook.');
    } catch {
      setWebhookTestMsg('Error de conexión al probar el webhook.');
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setPasswordMsg(null);
    const res = await fetch('/api/admin/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setPasswordMsg('Contraseña actualizada correctamente.');
      setUsingDefaultBootstrap(false);
      setNewPassword('');
    } else {
      setPasswordMsg(data?.error || 'No se pudo cambiar la contraseña.');
    }
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--canvas)',
    border: '1px solid var(--border)',
    color: 'var(--ink)',
  };

  // --- Password Login Gate ---
  if (!authToken) {
    return (
      <div
        className="flex min-h-screen items-center justify-center px-5 py-12"
        style={{ backgroundColor: 'var(--canvas)', color: 'var(--ink)' }}
      >
        <div
          className="modal-reveal w-full max-w-md rounded-[32px] p-8 sm:p-10"
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex items-center justify-between">
            <Lock className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            <button
              type="button"
              onClick={onExitToPublic}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium hover:underline"
              style={{ color: 'var(--ink-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al sitio
            </button>
          </div>

          <h1 className="font-display mt-6 text-3xl font-normal tracking-tight">
            Acceso privado
          </h1>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            Panel de administración de {template.profile.name}. La verificación se realiza directamente en el servidor.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-pass" className="mb-1.5 block text-xs font-semibold">
                Contraseña
              </label>
              <input
                id="admin-pass"
                type="password"
                autoComplete="current-password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Introduce tu contraseña"
                className="w-full rounded-2xl px-4 py-3 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            {loginError && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full cursor-pointer rounded-full px-6 py-3 text-sm font-semibold transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              {loggingIn ? 'Verificando...' : 'Entrar al panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- Authenticated Private Admin Console ---
  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'reservations', label: `Solicitudes (${reservations.length})` },
    { id: 'business', label: 'Negocio' },
    { id: 'offerings', label: 'Servicios y fotos' },
    { id: 'design', label: 'Diseño adaptativo' },
    { id: 'form', label: 'Formulario y acceso' },
  ];

  const updateProfile = <K extends keyof BusinessTemplate['profile']>(
    key: K,
    val: BusinessTemplate['profile'][K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      profile: { ...prev.profile, [key]: val },
    }));
  };

  const updateOffering = (id: string, patch: Partial<OfferingItem>) => {
    setDraft((prev) => ({
      ...prev,
      offerings: prev.offerings.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        if (patch.price !== undefined) {
          merged.priceLabel = formatCurrency(patch.price, prev.profile.currencySymbol);
        }
        return merged;
      }),
    }));
  };

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: 'var(--canvas)', color: 'var(--ink)' }}
    >
      {/* Admin Top Header */}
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
              Ver sitio público
            </button>
            <span aria-hidden="true" style={{ color: 'var(--border)' }}>|</span>
            <h1 className="font-display text-lg font-medium">
              Administración · {draft.profile.name}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {activeTab !== 'reservations' && (
              <button
                type="button"
                onClick={handleSaveTemplate}
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold transition-transform hover:scale-[1.02] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Guardando...' : 'Guardar y publicar'}
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                color: 'var(--ink)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        {/* Admin Tabs */}
        <div className="mx-auto flex max-w-[1200px] gap-1.5 overflow-x-auto px-5 pb-3 sm:px-8">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSaveMessage(null);
                  setErrorMessage(null);
                }}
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
        {usingDefaultBootstrap && (
          <div
            className="mb-6 rounded-2xl px-4 py-3 text-xs"
            style={{
              backgroundColor: 'rgba(180, 110, 30, 0.1)',
              border: '1px solid rgba(180, 110, 30, 0.25)',
            }}
          >
            Estás usando la contraseña inicial temporal. Te recomendamos cambiarla en la pestaña{' '}
            <strong>Formulario y acceso</strong> o definir <code>ADMIN_PASSWORD</code> antes de compartir el sitio.
          </div>
        )}

        {saveMessage && (
          <div
            className="mb-6 flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              color: 'var(--accent)',
              border: '1px solid var(--border)',
            }}
          >
            <Check className="h-4 w-4" />
            {saveMessage}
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

        {/* TAB 1: REAL RESERVATIONS */}
        {activeTab === 'reservations' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-normal">
                  Solicitudes reales recibidas
                </h2>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Al cambiar el estado o añadir una nota, el cliente podrá verlo al instante usando su código de seguimiento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadAdminData(authToken)}
                className="cursor-pointer rounded-full px-4 py-2 text-xs font-medium"
                style={{ backgroundColor: 'var(--surface-subtle)' }}
              >
                Actualizar lista
              </button>
            </div>

            {reservations.length === 0 ? (
              <div
                className="rounded-3xl p-12 text-center text-sm"
                style={{
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                  color: 'var(--ink-muted)',
                }}
              >
                Todavía no se han recibido reservas ni pedidos desde la página pública.
              </div>
            ) : (
              <div className="space-y-4">
                {reservations.map((rec) => (
                  <div
                    key={rec.id}
                    className="space-y-4 rounded-3xl p-6"
                    style={{
                      backgroundColor: 'var(--surface)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                          <span className="font-mono-tabular font-semibold" style={{ color: 'var(--ink)' }}>
                            {rec.trackingCode}
                          </span>
                          <span>·</span>
                          <span>{rec.mode === 'reservation' ? 'Reserva' : 'Pedido'}</span>
                          <span>·</span>
                          <span>{RESERVATION_STATUS_LABELS[rec.status]}</span>
                        </div>
                        <h3 className="font-display mt-1 text-2xl font-normal">
                          {rec.offeringTitle}
                        </h3>
                        <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {rec.customerName} · {rec.customerPhone}
                          {rec.customerEmail ? ` · ${rec.customerEmail}` : ''}
                        </p>
                        <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {formatDateSpanish(rec.date)} · {rec.time} · Cantidad: {rec.quantity} ·{' '}
                          {formatCurrency(rec.estimatedTotal, rec.currencySymbol)}
                        </p>
                        {rec.notes && (
                          <p className="mt-2 text-xs" style={{ color: 'var(--ink)' }}>
                            Notas del cliente: {rec.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Estado de la reserva"
                          value={rec.status}
                          onChange={(e) =>
                            handleUpdateReservation(rec.id, {
                              status: e.target.value as ReservationStatus,
                            })
                          }
                          className="rounded-xl px-3 py-2 text-xs font-medium outline-none"
                          style={inputStyle}
                        >
                          <option value="received">Solicitud recibida</option>
                          <option value="confirmed">Confirmada por el negocio</option>
                          <option value="completed">Completada</option>
                          <option value="cancelled">Cancelada / no disponible</option>
                        </select>

                        <a
                          href={rec.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--surface-subtle)',
                            color: 'var(--ink)',
                          }}
                        >
                          WhatsApp
                          <ExternalLink className="h-3 w-3" />
                        </a>

                        <button
                          type="button"
                          aria-label={`Eliminar ${rec.trackingCode}`}
                          onClick={() => handleDeleteReservation(rec.id)}
                          className="cursor-pointer rounded-xl p-2 opacity-65 hover:opacity-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        defaultValue={rec.businessNote}
                        placeholder="Escribe una respuesta o confirmación visible para el cliente..."
                        onBlur={(e) =>
                          handleUpdateReservation(rec.id, { businessNote: e.target.value })
                        }
                        className="flex-1 rounded-xl px-3.5 py-2 text-xs outline-none"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BUSINESS IDENTITY & INTEGRATIONS */}
        {activeTab === 'business' && (
          <div
            className="grid grid-cols-1 gap-5 rounded-3xl p-6 sm:grid-cols-2 sm:p-8"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Nombre del negocio</label>
              <input
                type="text"
                value={draft.profile.name}
                onChange={(e) => updateProfile('name', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Tipo de establecimiento (guía el diseño automático)
              </label>
              <select
                value={draft.profile.businessType}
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
                value={draft.profile.headlinePrimary}
                onChange={(e) => updateProfile('headlinePrimary', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Titular en cursiva</label>
              <input
                type="text"
                value={draft.profile.headlineAccent}
                onChange={(e) => updateProfile('headlineAccent', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold">Subtítulo / especialidad</label>
              <input
                type="text"
                value={draft.profile.subtitle}
                onChange={(e) => updateProfile('subtitle', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold">Descripción breve (portada)</label>
              <textarea
                rows={2}
                value={draft.profile.description}
                onChange={(e) => updateProfile('description', e.target.value)}
                className="w-full resize-none rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold">Historia del establecimiento</label>
              <textarea
                rows={3}
                value={draft.profile.aboutStory}
                onChange={(e) => updateProfile('aboutStory', e.target.value)}
                className="w-full resize-none rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Dirección</label>
              <input
                type="text"
                value={draft.profile.location}
                onChange={(e) => updateProfile('location', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Horario</label>
              <input
                type="text"
                value={draft.profile.hours}
                onChange={(e) => updateProfile('hours', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">WhatsApp del negocio</label>
              <input
                type="text"
                value={draft.profile.whatsappPhone}
                onChange={(e) => updateProfile('whatsappPhone', e.target.value)}
                className="font-mono-tabular w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Correo de contacto</label>
              <input
                type="email"
                value={draft.profile.contactEmail}
                onChange={(e) => updateProfile('contactEmail', e.target.value)}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Moneda</label>
              <input
                type="text"
                value={draft.profile.currencySymbol}
                onChange={(e) => {
                  const sym = e.target.value || '€';
                  setDraft((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, currencySymbol: sym },
                    offerings: prev.offerings.map((o) => ({
                      ...o,
                      priceLabel: formatCurrency(o.price, sym),
                    })),
                  }));
                }}
                className="w-full rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold">Logotipo (opcional)</span>
              <label
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-medium"
                style={{ backgroundColor: 'var(--surface-subtle)' }}
              >
                <ImagePlus className="h-4 w-4" />
                {draft.profile.logoUrl ? 'Cambiar logotipo' : 'Subir logotipo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await uploadImageToServer(file);
                    if (url) updateProfile('logoUrl', url);
                  }}
                />
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold">
                Webhook externo para recibir solicitudes (Make / Zapier / n8n)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  value={draft.profile.webhookUrl}
                  onChange={(e) => updateProfile('webhookUrl', e.target.value)}
                  placeholder="https://hook.eu1.make.com/..."
                  className="flex-1 rounded-2xl px-4 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
                <button
                  type="button"
                  disabled={testingWebhook}
                  onClick={handleTestWebhook}
                  className="cursor-pointer rounded-2xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
                  style={{ backgroundColor: 'var(--surface-subtle)' }}
                >
                  {testingWebhook ? 'Probando...' : 'Probar conexión'}
                </button>
              </div>
              {webhookTestMsg && (
                <p className="mt-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {webhookTestMsg}
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: OFFERINGS & PHOTOS */}
        {activeTab === 'offerings' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Las fotografías subidas aquí se almacenan en el servidor y el sistema adaptativo actualiza la paleta automáticamente.
              </p>
              <button
                type="button"
                onClick={() => {
                  const id = `oferta-${Date.now()}`;
                  setDraft((prev) => ({
                    ...prev,
                    offerings: [
                      ...prev.offerings,
                      {
                        id,
                        title: 'Nuevo servicio',
                        category: 'Experiencias',
                        shortNote: 'Descripción breve visible en la tarjeta',
                        description: 'Detalle completo del servicio o producto.',
                        price: 45,
                        priceLabel: formatCurrency(45, prev.profile.currencySymbol),
                        durationOrUnit: 'Por sesión',
                        imageUrl: prev.offerings[0]?.imageUrl ?? '',
                        imageAlt: 'Fotografía de servicio',
                        bubbleSize: 'md',
                        bookingMode: 'reservation',
                        featured: false,
                        fallbackColor: '#8d9689',
                      },
                    ],
                  }));
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir servicio
              </button>
            </div>

            {draft.offerings.map((item) => (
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
                    <label className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/40 text-xs font-medium text-white opacity-0 transition-opacity hover:opacity-100">
                      Cambiar foto
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadImageToServer(file);
                          if (url) updateOffering(item.id, { imageUrl: url, imageAlt: item.title });
                        }}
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
                        setDraft((prev) => ({
                          ...prev,
                          offerings: prev.offerings.filter((o) => o.id !== item.id),
                        }))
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

        {/* TAB 4: PRIVATE ADAPTIVE DESIGN ENGINE */}
        {activeTab === 'design' && (
          <div className="space-y-6">
            <div
              className="rounded-3xl p-6 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <h2 className="font-display text-2xl font-normal">
                Diagnóstico automático del sistema visual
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
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Imágenes analizadas</p>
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
                    Genera paleta, iluminación ambiental, tipografía y movimiento automáticamente. Los visitantes nunca ven estos selectores.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.design.autoAdapt}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      design: { ...prev.design, autoAdapt: e.target.checked },
                    }))
                  }
                  className="h-4 w-4"
                />
              </label>

              {!draft.design.autoAdapt && (
                <div className="grid grid-cols-1 gap-4 border-t pt-5 sm:grid-cols-3" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Paleta manual</label>
                    <select
                      value={draft.design.overridePaletteId ?? 'linen-olive'}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          design: {
                            ...prev.design,
                            overridePaletteId: e.target.value as PaletteId,
                          },
                        }))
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
                    <label className="mb-1.5 block text-xs font-semibold">Tipografía manual</label>
                    <select
                      value={draft.design.overrideFontPairingId ?? 'editorial'}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          design: {
                            ...prev.design,
                            overrideFontPairingId: e.target.value as FontPairingId,
                          },
                        }))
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
                    <label className="mb-1.5 block text-xs font-semibold">Movimiento de burbujas</label>
                    <select
                      value={draft.design.overrideBubbleMode ?? 'float'}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          design: {
                            ...prev.design,
                            overrideBubbleMode: e.target.value as BubblePhysicsMode,
                          },
                        }))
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

        {/* TAB 5: FORM & SECURITY */}
        {activeTab === 'form' && (
          <div className="space-y-6">
            <div
              className="space-y-4 rounded-3xl p-6 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <h2 className="font-display text-2xl font-normal">
                Configuración de reservas
              </h2>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  Horarios disponibles (separados por coma)
                </label>
                <input
                  type="text"
                  value={draft.profile.availableTimeSlots.join(', ')}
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

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl p-4" style={{ backgroundColor: 'var(--canvas)' }}>
                <span className="text-xs font-medium">Permitir adjuntar archivos en solicitudes</span>
                <input
                  type="checkbox"
                  checked={draft.profile.allowFileAttachments}
                  onChange={(e) => updateProfile('allowFileAttachments', e.target.checked)}
                />
              </label>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Campos personalizados</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        customFields: [
                          ...prev.customFields,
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
                      }))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    <Plus className="h-3 w-3" />
                    Añadir
                  </button>
                </div>

                {draft.customFields.map((field: CustomFormField) => (
                  <div
                    key={field.id}
                    className="grid grid-cols-1 gap-2 rounded-2xl p-3 sm:grid-cols-4"
                    style={{ backgroundColor: 'var(--canvas)', border: '1px solid var(--border)' }}
                  >
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          customFields: prev.customFields.map((f) =>
                            f.id === field.id ? { ...f, label: e.target.value } : f
                          ),
                        }))
                      }
                      className="rounded-xl px-3 py-1.5 text-xs font-medium outline-none sm:col-span-2"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--ink)' }}
                    />
                    <select
                      value={field.type}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          customFields: prev.customFields.map((f) =>
                            f.id === field.id
                              ? { ...f, type: e.target.value as CustomFieldType }
                              : f
                          ),
                        }))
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
                        setDraft((prev) => ({
                          ...prev,
                          customFields: prev.customFields.filter((f) => f.id !== field.id),
                        }))
                      }
                      className="cursor-pointer justify-self-end px-2 text-xs opacity-70 hover:opacity-100"
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Password & JSON Backup */}
            <div
              className="grid grid-cols-1 gap-6 rounded-3xl p-6 sm:grid-cols-2 sm:p-8"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <KeyRound className="h-4 w-4" />
                  Cambiar contraseña
                </div>
                {usingEnvOverride ? (
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    La contraseña está controlada por la variable de entorno del servidor <code>ADMIN_PASSWORD</code>.
                  </p>
                ) : (
                  <>
                    <input
                      type="password"
                      minLength={4}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nueva contraseña (mín. 4 caracteres)"
                      className="w-full rounded-xl px-3.5 py-2.5 text-xs outline-none"
                      style={inputStyle}
                    />
                    <button
                      type="submit"
                      className="cursor-pointer rounded-full px-4 py-2 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--surface-subtle)' }}
                    >
                      Actualizar contraseña
                    </button>
                    {passwordMsg && (
                      <p className="text-xs" style={{ color: 'var(--accent)' }}>
                        {passwordMsg}
                      </p>
                    )}
                  </>
                )}
              </form>

              <div className="space-y-3">
                <p className="text-sm font-semibold">Respaldo de configuración</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => exportTemplateJson(draft)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--surface-subtle)' }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--surface-subtle)' }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Importar JSON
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
                            setDraft(parsed as BusinessTemplate);
                            setSaveMessage('Archivo cargado. Pulsa Guardar y publicar para aplicarlo.');
                          }
                        } catch {
                          setErrorMessage('Archivo JSON inválido.');
                        }
                      };
                      reader.readAsText(file);
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
