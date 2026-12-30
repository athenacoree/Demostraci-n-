import { FONT_PAIRINGS } from '../data/defaultTemplate';
import { AdaptiveDesignReport, BusinessTemplate } from '../types/template';
import { compressImageUrlToDataUrl } from './imageOptimizer';
import { downloadTextFile, sanitizePhoneForWhatsApp } from './formatters';

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return '';
}

function serializeForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export async function generateStandaloneStaticHtml(
  template: BusinessTemplate,
  designReport: AdaptiveDesignReport
): Promise<string> {
  const font =
    FONT_PAIRINGS.find((f) => f.id === designReport.selectedFontId) ?? FONT_PAIRINGS[0];
  const t = designReport.tokens;
  const p = template.profile;

  // Embed optimized local images directly as compressed JPEG data URIs so the exported site runs standalone & offline
  const logoEmbedded = p.logoUrl
    ? await compressImageUrlToDataUrl(p.logoUrl, 256, 0.85)
    : '';

  const offeringsEmbedded = await Promise.all(
    template.offerings.map(async (item) => ({
      ...item,
      imageUrl: await compressImageUrlToDataUrl(item.imageUrl, 960, 0.78),
    }))
  );

  const featured = offeringsEmbedded.filter((o) => o.featured);
  const primaryServices = (featured.length > 0 ? featured : offeringsEmbedded).slice(0, 4);
  const waDigits = sanitizePhoneForWhatsApp(p.whatsappPhone);
  const safeExternalBooking = safeHref(p.externalChannels.externalBookingUrl);
  const safeExternalForm = safeHref(p.externalChannels.externalFormEndpoint);
  const innerRadius = Math.max(12, designReport.cardRadiusPx - 10);

  const exportedData = {
    name: p.name,
    currencySymbol: p.currencySymbol,
    whatsappDigits: waDigits,
    contactEmail: p.contactEmail,
    enableWhatsApp: p.externalChannels.enableWhatsApp,
    enableEmail: p.externalChannels.enableEmail,
    externalBookingUrl: safeExternalBooking,
    externalBookingLabel: p.externalChannels.externalBookingLabel,
    externalFormEndpoint: safeExternalForm,
    externalFormProviderName: p.externalChannels.externalFormProviderName,
    bubbleMode: designReport.selectedBubbleMode,
    offerings: offeringsEmbedded.map((o) => ({
      id: o.id,
      title: o.title,
      category: o.category,
      shortNote: o.shortNote,
      description: o.description,
      price: o.price,
      priceLabel: o.priceLabel,
      durationOrUnit: o.durationOrUnit,
      imageUrl: o.imageUrl,
      imageAlt: o.imageAlt,
      bookingMode: o.bookingMode,
      bubbleSize: o.bubbleSize,
      fallbackColor: o.fallbackColor,
    })),
  };

  const servicesHtml = primaryServices
    .map(
      (item) => `
      <div class="service-row">
        <div class="service-left">
          <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.imageAlt)}" loading="lazy" />
          <div>
            <h3>${escapeHtml(item.title)}</h3>
            <p class="muted">${escapeHtml(item.shortNote)} · ${escapeHtml(item.durationOrUnit)}</p>
          </div>
        </div>
        <div class="service-right">
          <span class="mono price">${escapeHtml(item.priceLabel)}</span>
          <a href="#reservas" class="btn-soft" data-book-id="${escapeHtml(item.id)}">${
            item.bookingMode === 'reservation' ? 'Reservar' : 'Pedir'
          }</a>
        </div>
      </div>`
    )
    .join('');

  const catalogHtml = offeringsEmbedded
    .map(
      (item) => `
      <article class="card" data-category="${escapeHtml(item.category)}">
        <button type="button" class="card-img-btn" data-open-id="${escapeHtml(item.id)}" aria-label="Ver ${escapeHtml(item.title)}">
          <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.imageAlt)}" loading="lazy" />
        </button>
        <div class="card-body">
          <div class="meta">${escapeHtml(item.category)} · ${escapeHtml(item.durationOrUnit)}</div>
          <h3>${escapeHtml(item.title)}</h3>
          <p class="muted">${escapeHtml(item.shortNote)}</p>
          <div class="card-foot">
            <span class="mono price">${escapeHtml(item.priceLabel)}</span>
            <a href="#reservas" class="link-accent" data-book-id="${escapeHtml(item.id)}">${
              item.bookingMode === 'reservation' ? 'Reservar' : 'Solicitar pedido'
            } →</a>
          </div>
        </div>
      </article>`
    )
    .join('');

  const optionsHtml = offeringsEmbedded
    .map(
      (item) =>
        `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} — ${escapeHtml(item.priceLabel)}</option>`
    )
    .join('');

  const timeButtonsHtml = p.availableTimeSlots
    .map(
      (slot, idx) =>
        `<button type="button" class="slot${idx === 0 ? ' active' : ''}" data-slot="${escapeHtml(slot)}">${escapeHtml(slot)}</button>`
    )
    .join('');

  const customFieldsHtml = template.customFields
    .map((field) => {
      if (field.type === 'select') {
        const opts = (field.options ?? [])
          .map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`)
          .join('');
        return `<label class="field"><span>${escapeHtml(field.label)}</span><select data-custom-label="${escapeHtml(field.label)}"><option value="">${escapeHtml(field.placeholder || 'Selecciona...')}</option>${opts}</select></label>`;
      }
      if (field.type === 'textarea') {
        return `<label class="field full"><span>${escapeHtml(field.label)}</span><textarea rows="2" data-custom-label="${escapeHtml(field.label)}" placeholder="${escapeHtml(field.placeholder)}"></textarea></label>`;
      }
      return `<label class="field"><span>${escapeHtml(field.label)}</span><input type="text" data-custom-label="${escapeHtml(field.label)}" placeholder="${escapeHtml(field.placeholder)}" /></label>`;
    })
    .join('');

  const configComment = JSON.stringify({
    exportedAt: new Date().toISOString(),
    business: p.name,
    generator: 'static-export',
  });

  return `<!doctype html>
<html lang="es">
<!-- ${configComment} -->
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(p.name)} — ${escapeHtml(p.subtitle)}</title>
  <meta name="description" content="${escapeHtml(p.description)}" />
  <meta name="theme-color" content="${escapeHtml(t.canvas)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=DM+Sans:wght@400;500;600&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,300;1,9..144,400&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --canvas: ${t.canvas};
      --surface: ${t.surface};
      --surface-subtle: ${t.surfaceSubtle};
      --ink: ${t.ink};
      --ink-muted: ${t.inkMuted};
      --border: ${t.border};
      --accent: ${t.accent};
      --accent-ink: ${t.accentInk};
      --ambient-a: ${t.ambientA};
      --ambient-b: ${t.ambientB};
      --bubble-rim: ${t.bubbleRim};
      --font-display: ${font.display};
      --font-body: ${font.body};
      --font-mono: ${font.mono};
      --radius: ${designReport.cardRadiusPx}px;
      --radius-inner: ${innerRadius}px;
      --photo-filter: ${designReport.photoFilter};
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; background: var(--canvas); color: var(--ink); font-family: var(--font-body); }
    body { margin: 0; background: var(--canvas); color: var(--ink); -webkit-font-smoothing: antialiased; overflow-x: clip; }
    .ambient { position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
    .blob { position: absolute; border-radius: 999px; filter: blur(115px); opacity: ${designReport.isDark ? '0.45' : '0.68'}; }
    .blob-a { width: 580px; height: 580px; background: var(--ambient-a); top: -150px; left: -120px; }
    .blob-b { width: 560px; height: 560px; background: var(--ambient-b); top: 18%; right: -150px; }
    header { position: sticky; top: 0; z-index: 40; backdrop-filter: blur(18px); background: color-mix(in srgb, var(--canvas) 82%, transparent); border-bottom: 1px solid var(--border); }
    .nav-wrap { max-width: 1240px; margin: 0 auto; height: 64px; padding: 0 24px; display: flex; align-items: center; justify-content: space-between; gap: 24px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; font-family: var(--font-display); font-size: 20px; font-weight: 500; text-decoration: none; color: var(--ink); white-space: nowrap; }
    .brand img { width: 28px; height: 28px; border-radius: 8px; object-fit: cover; }
    nav { display: flex; gap: 26px; font-size: 14px; }
    nav a { color: var(--ink-muted); text-decoration: none; white-space: nowrap; }
    nav a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 4px; }
    .btn-primary { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 22px; border-radius: 999px; border: none; background: var(--accent); color: var(--accent-ink); font-family: var(--font-body); font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; transition: transform .15s ease; }
    .btn-primary:hover { transform: scale(1.02); }
    .btn-soft { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 9px 18px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface-subtle); color: var(--ink); font-size: 12px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; }
    .container { max-width: 1240px; margin: 0 auto; padding: 0 24px; }
    .hero { display: grid; grid-template-columns: 5fr 7fr; gap: 48px; align-items: center; padding: 56px 24px 64px; max-width: 1240px; margin: 0 auto; }
    .kicker { font-size: 12px; letter-spacing: .02em; color: var(--ink-muted); margin: 0; }
    h1 { font-family: var(--font-display); font-size: clamp(2.5rem, 4.8vw, 4.4rem); font-weight: 400; line-height: 1; margin: 14px 0 0; letter-spacing: -0.02em; text-wrap: balance; }
    h1 .italic { display: block; font-style: italic; font-weight: 300; margin-top: 4px; }
    h2 { font-family: var(--font-display); font-size: clamp(1.9rem, 3.2vw, 2.9rem); font-weight: 400; line-height: 1.08; margin: 8px 0 0; letter-spacing: -0.015em; }
    h2 .italic { font-style: italic; font-weight: 300; }
    h3 { font-family: var(--font-display); font-weight: 400; margin: 4px 0; font-size: 22px; }
    .lead { color: var(--ink-muted); line-height: 1.6; max-width: 46ch; margin: 18px 0 0; font-size: 15px; }
    .muted { color: var(--ink-muted); font-size: 13px; line-height: 1.5; margin: 0; }
    .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    .hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 18px; margin-top: 28px; }
    .hero-meta { margin-top: 32px; padding-top: 18px; border-top: 1px solid var(--border); font-size: 12px; color: var(--ink-muted); }
    .stage { position: relative; height: 470px; width: 100%; border-radius: 32px; background: color-mix(in srgb, var(--surface) 44%, transparent); border: 1px solid var(--border); backdrop-filter: blur(20px); overflow: hidden; touch-action: pan-y; box-shadow: 0 24px 60px -24px rgba(0,0,0,0.16); }
    .bubble { position: absolute; top: 0; left: 0; border-radius: 999px; overflow: hidden; border: 2px solid var(--bubble-rim); padding: 0; cursor: pointer; background: var(--surface-subtle); will-change: transform; box-shadow: 0 16px 34px -12px rgba(0,0,0,0.2); }
    .bubble img { width: 100%; height: 100%; object-fit: cover; filter: var(--photo-filter); display: block; pointer-events: none; }
    section { padding: 72px 0; }
    .section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; flex-wrap: wrap; padding-bottom: 24px; border-bottom: 1px solid var(--border); }
    .service-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px 0; border-bottom: 1px solid var(--border); }
    .service-left { display: flex; align-items: center; gap: 16px; }
    .service-left img { width: 80px; height: 64px; object-fit: cover; border-radius: 14px; filter: var(--photo-filter); }
    .service-right { display: flex; align-items: center; gap: 18px; }
    .price { font-size: 16px; font-weight: 500; }
    .filters { display: inline-flex; gap: 4px; padding: 4px; border-radius: 999px; background: var(--surface-subtle); border: 1px solid var(--border); }
    .filters button { border: none; background: transparent; color: var(--ink-muted); padding: 7px 14px; border-radius: 999px; font-size: 12px; font-weight: 500; cursor: pointer; }
    .filters button.active { background: var(--surface); color: var(--ink); box-shadow: 0 2px 6px rgba(0,0,0,0.08); }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 32px; }
    .card { display: flex; flex-direction: column; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--border); padding: 12px; box-shadow: 0 20px 48px -24px rgba(0,0,0,0.14); }
    .card-img-btn { border: none; padding: 0; background: none; width: 100%; aspect-ratio: 4 / 3; overflow: hidden; border-radius: var(--radius-inner); cursor: pointer; }
    .card-img-btn img { width: 100%; height: 100%; object-fit: cover; display: block; filter: var(--photo-filter); transition: transform .5s ease; }
    .card-img-btn:hover img { transform: scale(1.04); }
    .card-body { padding: 18px 8px 8px; display: flex; flex-direction: column; flex: 1; }
    .meta { font-size: 12px; color: var(--ink-muted); }
    .card-foot { margin-top: auto; padding-top: 16px; border-top: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
    .link-accent { font-size: 12px; font-weight: 600; color: var(--accent); text-decoration: none; }
    .link-accent:hover { text-decoration: underline; text-underline-offset: 4px; }
    .booking-grid { display: grid; grid-template-columns: 5fr 7fr; gap: 40px; align-items: start; }
    .panel { background: var(--surface); border: 1px solid var(--border); border-radius: calc(var(--radius) + 4px); padding: 28px; box-shadow: 0 20px 50px -24px rgba(0,0,0,0.14); }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; }
    .field.full { grid-column: 1 / -1; }
    .field input, .field select, .field textarea { width: 100%; padding: 11px 14px; border-radius: 14px; border: 1px solid var(--border); background: var(--canvas); color: var(--ink); font-family: var(--font-body); font-size: 14px; }
    .slots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .slot { padding: 9px; border-radius: 10px; border: 1px solid var(--border); background: var(--canvas); color: var(--ink); font-family: var(--font-mono); font-size: 12px; cursor: pointer; }
    .slot.active { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
    .channel-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
    .notice { margin-top: 14px; font-size: 12px; color: var(--ink-muted); line-height: 1.5; }
    .about-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; border-top: 1px solid var(--border); padding-top: 48px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .info-card { padding: 20px; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--border); text-decoration: none; color: inherit; }
    footer { border-top: 1px solid var(--border); padding: 48px 24px; margin-top: 40px; }
    .foot-inner { max-width: 1240px; margin: 0 auto; display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; }
    .modal-bg { position: fixed; inset: 0; background: rgba(0,0,0,0.52); backdrop-filter: blur(8px); display: none; align-items: center; justify-content: center; padding: 20px; z-index: 60; }
    .modal-bg.open { display: flex; }
    .modal-card { max-width: 820px; width: 100%; background: var(--surface); border-radius: 28px; overflow: hidden; display: grid; grid-template-columns: 1.2fr 1fr; border: 1px solid var(--border); }
    .modal-card img { width: 100%; height: 100%; min-height: 300px; object-fit: cover; display: block; }
    .modal-body { padding: 28px; display: flex; flex-direction: column; justify-content: space-between; gap: 18px; }
    @media (max-width: 900px) {
      .hero, .booking-grid, .about-grid, .modal-card { grid-template-columns: 1fr; }
      .grid { grid-template-columns: 1fr 1fr; }
      .stage { height: 340px; }
      nav { display: none; }
    }
    @media (max-width: 600px) {
      .grid, .form-grid, .info-grid { grid-template-columns: 1fr; }
      .service-row { flex-direction: column; align-items: flex-start; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
    }
  </style>
</head>
<body>
  <div class="ambient" aria-hidden="true"><div class="blob blob-a"></div><div class="blob blob-b"></div></div>
  <header>
    <div class="nav-wrap">
      <a href="#inicio" class="brand">${logoEmbedded ? `<img src="${escapeHtml(logoEmbedded)}" alt="${escapeHtml(p.name)}" />` : ''}${escapeHtml(p.name)}</a>
      <nav>
        <a href="#servicios">Servicios</a>
        <a href="#catalogo">Catálogo</a>
        <a href="#nosotros">Nosotros</a>
        <a href="#contacto">Contacto</a>
      </nav>
      <a href="#reservas" class="btn-primary">Reservar</a>
    </div>
  </header>

  <main>
    <div class="hero" id="inicio">
      <div>
        <p class="kicker">${escapeHtml(p.subtitle)}</p>
        <h1>${escapeHtml(p.headlinePrimary)}<span class="italic">${escapeHtml(p.headlineAccent)}</span></h1>
        <p class="lead">${escapeHtml(p.description)}</p>
        <div class="hero-actions">
          <a href="#reservas" class="btn-primary">Reservar o solicitar servicio</a>
          <a href="#catalogo" class="link-accent">Ver catálogo</a>
        </div>
        <div class="hero-meta">${escapeHtml(p.location)} · ${escapeHtml(p.hours)}</div>
      </div>
      <div class="stage" id="bubble-stage" aria-label="Galería interactiva"></div>
    </div>

    <section id="servicios" class="container">
      <div class="section-head">
        <div>
          <p class="kicker">Servicios principales</p>
          <h2>Lo más solicitado</h2>
        </div>
        <a href="#catalogo" class="link-accent">Ver catálogo completo</a>
      </div>
      <div>${servicesHtml}</div>
    </section>

    <section id="catalogo" class="container">
      <div class="section-head">
        <div>
          <p class="kicker">Catálogo completo</p>
          <h2>Propuestas, precios <span class="italic">y encargos.</span></h2>
        </div>
        <div class="filters" id="catalog-filters">
          <button type="button" class="active" data-filter="Todo">Todo</button>
          <button type="button" data-filter="Experiencias">Experiencias</button>
          <button type="button" data-filter="Pedidos">Pedidos</button>
          <button type="button" data-filter="Espacios">Espacios</button>
        </div>
      </div>
      <div class="grid" id="catalog-grid">${catalogHtml}</div>
    </section>

    <section id="reservas" class="container">
      <div class="booking-grid">
        <div>
          <p class="kicker">Reservas y pedidos</p>
          <h2>Contacta <span class="italic">directamente.</span></h2>
          <p class="lead">${escapeHtml(p.reservationLeadText)}</p>
          <p class="notice">Esta página es 100% estática. Las solicitudes no se almacenan en ningún servidor propio: se preparan en tu navegador y se envían únicamente mediante el proveedor externo que elijas.</p>
          ${safeExternalBooking ? `<div style="margin-top:20px"><a href="${escapeHtml(safeExternalBooking)}" target="_blank" rel="noopener noreferrer" class="btn-soft">${escapeHtml(p.externalChannels.externalBookingLabel || 'Abrir agenda externa')} ↗</a></div>` : ''}
        </div>
        <div class="panel">
          <form id="booking-form">
            <div class="form-grid">
              <label class="field full"><span>Servicio o producto</span><select id="b-item">${optionsHtml}</select></label>
              <label class="field"><span>Fecha</span><input id="b-date" type="date" required /></label>
              <label class="field"><span>Personas / cantidad</span><input id="b-qty" type="number" min="1" max="50" value="2" /></label>
              <div class="field full"><span>Horario preferido</span><div class="slots" id="b-slots">${timeButtonsHtml}</div></div>
              <label class="field"><span>Nombre</span><input id="b-name" type="text" placeholder="Nombre y apellidos" required /></label>
              <label class="field"><span>Teléfono</span><input id="b-phone" type="tel" placeholder="+34 600 000 000" required /></label>
              ${customFieldsHtml}
              <label class="field full"><span>Notas</span><textarea id="b-notes" rows="2" placeholder="Detalles adicionales..."></textarea></label>
            </div>
            <div class="channel-actions">
              ${p.externalChannels.enableWhatsApp ? `<button type="button" id="send-wa" class="btn-primary">Enviar por WhatsApp ↗</button>` : ''}
              ${p.externalChannels.enableEmail && p.contactEmail ? `<button type="button" id="send-mail" class="btn-soft">Enviar por correo ↗</button>` : ''}
              ${safeExternalForm ? `<button type="submit" class="btn-soft">Enviar vía ${escapeHtml(p.externalChannels.externalFormProviderName || 'servicio externo')} ↗</button>` : ''}
            </div>
            <p class="notice" id="form-feedback"></p>
          </form>
        </div>
      </div>
    </section>

    <section id="nosotros" class="container">
      <div class="about-grid">
        <div>
          <p class="kicker">Sobre ${escapeHtml(p.name)}</p>
          <h2>Un espacio pensado para <span class="italic">compartir con calma.</span></h2>
          <p class="lead">${escapeHtml(p.aboutStory)}</p>
        </div>
        <div id="contacto" class="info-grid">
          <div class="info-card"><strong>Ubicación</strong><p class="muted">${escapeHtml(p.location)}</p></div>
          <div class="info-card"><strong>Horarios</strong><p class="muted">${escapeHtml(p.hours)}</p></div>
          ${waDigits ? `<a class="info-card" href="https://wa.me/${escapeHtml(waDigits)}" target="_blank" rel="noopener noreferrer"><strong>WhatsApp</strong><p class="muted mono">+${escapeHtml(waDigits)}</p></a>` : ''}
          ${p.contactEmail ? `<a class="info-card" href="mailto:${escapeHtml(p.contactEmail)}"><strong>Correo</strong><p class="muted">${escapeHtml(p.contactEmail)}</p></a>` : ''}
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="foot-inner">
      <div>
        <div class="brand">${escapeHtml(p.name)}</div>
        <p class="muted" style="margin-top:6px">${escapeHtml(p.location)} · ${escapeHtml(p.hours)}</p>
      </div>
      <div class="muted">© ${new Date().getFullYear()} ${escapeHtml(p.name)}.</div>
    </div>
  </footer>

  <div class="modal-bg" id="modal" role="dialog" aria-modal="true">
    <div class="modal-card">
      <img id="m-img" src="" alt="" />
      <div class="modal-body">
        <div>
          <div class="meta" id="m-meta"></div>
          <h3 id="m-title" style="font-size:28px;margin-top:8px"></h3>
          <p class="muted" id="m-desc" style="margin-top:10px"></p>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border);padding-top:16px">
          <span class="mono price" id="m-price"></span>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn-soft" id="m-close">Cerrar</button>
            <a href="#reservas" class="btn-primary" id="m-book">Reservar</a>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function(){
      var DATA = ${serializeForScript(exportedData)};
      var stage = document.getElementById('bubble-stage');
      var list = DATA.offerings.slice(0, window.innerWidth < 600 ? 4 : 6);
      var nodes = [];
      var activeTime = ${serializeForScript(p.availableTimeSlots[0] || '11:30')};
      var dateEl = document.getElementById('b-date');
      if (dateEl) { var d = new Date(Date.now()+86400000); dateEl.value = d.toISOString().slice(0,10); }

      function layoutBubbles() {
        if (!stage) return;
        var w = stage.clientWidth || 500, h = stage.clientHeight || 400;
        var cx = w/2, cy = h/2, scale = w < 460 ? 0.65 : w < 680 ? 0.8 : 1;
        nodes.forEach(function(n, idx){
          n.r = (n.size === 'lg' ? 80 : n.size === 'md' ? 66 : 54) * scale;
          if (!n.ready) {
            var a = (idx / Math.max(list.length,1)) * Math.PI * 2;
            n.x = cx + Math.cos(a) * Math.min(w*0.28, 175);
            n.y = cy + Math.sin(a) * Math.min(h*0.25, 115);
            n.ready = true;
          }
          n.el.style.width = (n.r*2)+'px';
          n.el.style.height = (n.r*2)+'px';
        });
      }

      list.forEach(function(item, i){
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bubble';
        btn.setAttribute('aria-label', item.title);
        var img = document.createElement('img');
        img.src = item.imageUrl; img.alt = item.imageAlt;
        btn.appendChild(img);
        btn.addEventListener('click', function(){ openModal(item.id); });
        stage.appendChild(btn);
        nodes.push({ el: btn, size: item.bubbleSize, x: 0, y: 0, vx: (i%2?0.3:-0.3), vy: 0.2, r: 60, phase: i*1.3, ready: false });
      });
      layoutBubbles();
      window.addEventListener('resize', layoutBubbles);

      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var t = 0;
      function tick(){
        if (!stage) return;
        t += 0.012;
        var w = stage.clientWidth || 500, h = stage.clientHeight || 400;
        var cx = w/2, cy = h/2;
        if (!reduced) {
          for (var i=0;i<nodes.length;i++){
            var n = nodes[i];
            if (DATA.bubbleMode === 'orbit') {
              var ang = t*0.28 + (i/Math.max(nodes.length,1))*Math.PI*2;
              n.vx += (cx + Math.cos(ang)*Math.min(w*0.3,180) - n.x)*0.008;
              n.vy += (cy + Math.sin(ang)*Math.min(h*0.26,125) - n.y)*0.008;
              n.vx *= 0.9; n.vy *= 0.9;
            } else {
              n.vx += (cx - n.x)*0.0012 + Math.sin(t*0.7+n.phase)*0.018;
              n.vy += (cy - n.y)*0.0014 + Math.cos(t*0.8+n.phase)*0.022;
              n.vx *= 0.97; n.vy *= 0.97;
            }
            n.x += n.vx; n.y += n.vy;
            if (n.x-n.r < 14) { n.x = 14+n.r; n.vx = Math.abs(n.vx)*0.6; }
            if (n.x+n.r > w-14) { n.x = w-14-n.r; n.vx = -Math.abs(n.vx)*0.6; }
            if (n.y-n.r < 14) { n.y = 14+n.r; n.vy = Math.abs(n.vy)*0.6; }
            if (n.y+n.r > h-14) { n.y = h-14-n.r; n.vy = -Math.abs(n.vy)*0.6; }
          }
          for (var i=0;i<nodes.length;i++){
            for (var j=i+1;j<nodes.length;j++){
              var a=nodes[i], b=nodes[j], dx=b.x-a.x, dy=b.y-a.y;
              var dist = Math.hypot(dx,dy)||0.001, min = a.r+b.r+14;
              if (dist < min) {
                var ov=(min-dist)*0.5, nx=dx/dist, ny=dy/dist;
                a.x-=nx*ov; a.y-=ny*ov; b.x+=nx*ov; b.y+=ny*ov;
              }
            }
          }
        }
        nodes.forEach(function(n){ n.el.style.transform = 'translate3d('+(n.x-n.r).toFixed(1)+'px,'+(n.y-n.r).toFixed(1)+'px,0)'; });
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);

      var filterWrap = document.getElementById('catalog-filters');
      if (filterWrap) {
        filterWrap.addEventListener('click', function(e){
          var btn = e.target.closest('button[data-filter]');
          if (!btn) return;
          var cat = btn.getAttribute('data-filter');
          filterWrap.querySelectorAll('button').forEach(function(b){ b.classList.toggle('active', b === btn); });
          document.querySelectorAll('#catalog-grid .card').forEach(function(card){
            card.style.display = (cat === 'Todo' || card.getAttribute('data-category') === cat) ? '' : 'none';
          });
        });
      }

      var modal = document.getElementById('modal');
      function openModal(id) {
        var item = DATA.offerings.find(function(o){ return o.id === id; });
        if (!item) return;
        document.getElementById('m-img').src = item.imageUrl;
        document.getElementById('m-img').alt = item.imageAlt;
        document.getElementById('m-meta').textContent = item.category + ' · ' + item.durationOrUnit;
        document.getElementById('m-title').textContent = item.title;
        document.getElementById('m-desc').textContent = item.description;
        document.getElementById('m-price').textContent = item.priceLabel;
        document.getElementById('m-book').onclick = function(){
          document.getElementById('b-item').value = item.id;
          modal.classList.remove('open');
        };
        modal.classList.add('open');
      }
      document.getElementById('m-close').onclick = function(){ modal.classList.remove('open'); };
      modal.addEventListener('click', function(e){ if (e.target === modal) modal.classList.remove('open'); });
      document.addEventListener('keydown', function(e){ if (e.key === 'Escape') modal.classList.remove('open'); });
      document.querySelectorAll('[data-open-id]').forEach(function(el){
        el.addEventListener('click', function(){ openModal(el.getAttribute('data-open-id')); });
      });
      document.querySelectorAll('[data-book-id]').forEach(function(el){
        el.addEventListener('click', function(){ document.getElementById('b-item').value = el.getAttribute('data-book-id'); });
      });

      document.querySelectorAll('#b-slots .slot').forEach(function(btn){
        btn.addEventListener('click', function(){
          activeTime = btn.getAttribute('data-slot');
          document.querySelectorAll('#b-slots .slot').forEach(function(b){ b.classList.toggle('active', b === btn); });
        });
      });

      function buildMessage() {
        var selId = document.getElementById('b-item').value;
        var item = DATA.offerings.find(function(o){ return o.id === selId; });
        var lines = [
          'Hola ' + DATA.name + ', quiero realizar una solicitud:',
          '• Servicio: ' + (item ? item.title : 'Consulta'),
          '• Fecha: ' + document.getElementById('b-date').value,
          '• Hora: ' + activeTime,
          '• Cantidad / personas: ' + document.getElementById('b-qty').value,
          '• Nombre: ' + (document.getElementById('b-name').value || ''),
          '• Teléfono: ' + (document.getElementById('b-phone').value || ''),
        ];
        document.querySelectorAll('[data-custom-label]').forEach(function(el){
          if (el.value) lines.push('• ' + el.getAttribute('data-custom-label') + ': ' + el.value);
        });
        var notes = document.getElementById('b-notes').value;
        if (notes) lines.push('• Notas: ' + notes);
        return lines.join('\\n');
      }

      var waBtn = document.getElementById('send-wa');
      if (waBtn) waBtn.onclick = function(){
        var msg = buildMessage();
        var url = DATA.whatsappDigits ? 'https://wa.me/' + DATA.whatsappDigits + '?text=' + encodeURIComponent(msg) : 'https://wa.me/?text=' + encodeURIComponent(msg);
        window.open(url, '_blank', 'noopener,noreferrer');
      };

      var mailBtn = document.getElementById('send-mail');
      if (mailBtn) mailBtn.onclick = function(){
        var msg = buildMessage();
        window.location.href = 'mailto:' + DATA.contactEmail + '?subject=' + encodeURIComponent('Solicitud — ' + DATA.name) + '&body=' + encodeURIComponent(msg);
      };

      var form = document.getElementById('booking-form');
      if (form && DATA.externalFormEndpoint) {
        form.addEventListener('submit', function(e){
          e.preventDefault();
          var fb = document.getElementById('form-feedback');
          fb.textContent = 'Enviando mediante ' + (DATA.externalFormProviderName || 'servicio externo') + '...';
          fetch(DATA.externalFormEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
              servicio: document.getElementById('b-item').value,
              fecha: document.getElementById('b-date').value,
              hora: activeTime,
              cantidad: document.getElementById('b-qty').value,
              nombre: document.getElementById('b-name').value,
              telefono: document.getElementById('b-phone').value,
              mensaje: buildMessage()
            })
          }).then(function(r){
            fb.textContent = r.ok ? 'Solicitud enviada correctamente al proveedor externo.' : 'El proveedor externo no confirmó la recepción (HTTP ' + r.status + '). Prueba WhatsApp o correo.';
          }).catch(function(){
            fb.textContent = 'No se pudo conectar con el servicio externo. Puedes enviar la solicitud por WhatsApp o correo.';
          });
        });
      }
    })();
  </script>
</body>
</html>`;
}

export async function downloadStandaloneStaticSite(
  template: BusinessTemplate,
  designReport: AdaptiveDesignReport
) {
  const html = await generateStandaloneStaticHtml(template, designReport);
  downloadTextFile('index.html', html, 'text/html;charset=utf-8');
  return html;
}
