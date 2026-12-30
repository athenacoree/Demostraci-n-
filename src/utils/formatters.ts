import { BusinessTemplate } from '../types/template';

export function formatCurrency(amount: number, symbol: string): string {
  const formatted = Number.isInteger(amount) ? amount.toString() : amount.toFixed(2);
  return `${formatted} ${symbol}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateSpanish(dateStr: string): string {
  if (!dateStr) return 'Sin fecha';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getTomorrowDateISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function isSafeExternalUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  return /^(https?:|mailto:|tel:)/i.test(trimmed);
}

export function buildSubmissionSummaryText(
  businessName: string,
  submission: {
    mode: 'reservation' | 'order';
    offeringTitle: string;
    date: string;
    time: string;
    quantity: number;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    notes?: string;
    customValues?: Record<string, string>;
  }
): string {
  const kind = submission.mode === 'reservation' ? 'Reserva' : 'Pedido';
  const lines = [
    `Hola ${businessName}, quiero solicitar una ${kind}:`,
    '',
    `• Selección: ${submission.offeringTitle}`,
    `• Fecha: ${formatDateSpanish(submission.date)}`,
    `• Hora: ${submission.time}`,
    `• ${submission.mode === 'reservation' ? 'Personas' : 'Cantidad'}: ${submission.quantity}`,
  ];

  if (submission.customerName) lines.push(`• Nombre: ${submission.customerName}`);
  if (submission.customerPhone) lines.push(`• Teléfono: ${submission.customerPhone}`);
  if (submission.customerEmail) lines.push(`• Correo: ${submission.customerEmail}`);

  if (submission.customValues) {
    Object.entries(submission.customValues).forEach(([key, value]) => {
      if (value && value.trim()) {
        lines.push(`• ${key}: ${value.trim()}`);
      }
    });
  }

  if (submission.notes?.trim()) {
    lines.push(`• Notas: ${submission.notes.trim()}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(text);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${email.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8'
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportProjectConfigJson(template: BusinessTemplate) {
  const safeName =
    template.profile.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'proyecto-negocio';
  downloadTextFile(
    `${safeName}-config.json`,
    JSON.stringify(template, null, 2),
    'application/json;charset=utf-8'
  );
}
