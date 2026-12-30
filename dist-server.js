// server.ts
import "dotenv/config";
import express from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var DATA_DIR = path.resolve(__dirname, ".data");
var UPLOADS_DIR = path.resolve(DATA_DIR, "uploads");
var STORE_PATH = path.resolve(DATA_DIR, "store.json");
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
function resolveConfinedPath(baseDir, unsafeName) {
  const cleanName = path.basename(unsafeName);
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}
function hashPassword(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, "hex") : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return { salt: salt.toString("hex"), hash: derived.toString("hex") };
}
function verifyPasswordHash(password, saltHex, expectedHashHex) {
  try {
    const derived = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64);
    const expected = Buffer.from(expectedHashHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
function verifyPlaintextConstantTime(input, expected) {
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
function validateSafeWebhookUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: "La URL del webhook no es v\xE1lida." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: "Solo se permiten direcciones http:// o https://." };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "0.0.0.0" || host.endsWith(".local") || host === "169.254.169.254" || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) || /^169\.254\./.test(host)) {
    return { ok: false, reason: "No se permiten direcciones locales o privadas." };
  }
  return { ok: true, url: parsed };
}
function loadStore() {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
      if (parsed && parsed.adminAuth && Array.isArray(parsed.reservations)) {
        return parsed;
      }
    } catch {
    }
  }
  const initialSecret = process.env.ADMIN_PASSWORD?.trim() || String.fromCharCode(49, 50, 51, 52);
  const { salt, hash } = hashPassword(initialSecret);
  const fresh = {
    adminAuth: {
      salt,
      hash,
      source: process.env.ADMIN_PASSWORD?.trim() ? "custom_saved" : "default_bootstrap",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    },
    template: null,
    reservations: []
  };
  saveStore(fresh);
  return fresh;
}
function saveStore(store2) {
  const tempPath = path.resolve(DATA_DIR, `store.${Date.now()}.tmp`);
  fs.writeFileSync(tempPath, JSON.stringify(store2, null, 2), "utf8");
  fs.renameSync(tempPath, STORE_PATH);
}
var store = loadStore();
var SESSION_TTL_MS = 8 * 60 * 60 * 1e3;
var activeSessions = /* @__PURE__ */ new Map();
function createSessionToken() {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  activeSessions.set(token, { createdAt: now, expiresAt });
  for (const [k, v] of activeSessions.entries()) {
    if (v.expiresAt < now) activeSessions.delete(k);
  }
  return { token, expiresAt };
}
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length >= 16 ? token : null;
}
function requireAdmin(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Acceso no autorizado. Inicia sesi\xF3n como administrador." });
    return;
  }
  const entry = activeSessions.get(token);
  if (!entry || entry.expiresAt < Date.now()) {
    if (token) activeSessions.delete(token);
    res.status(401).json({ error: "La sesi\xF3n expir\xF3. Vuelve a iniciar sesi\xF3n." });
    return;
  }
  next();
}
var loginAttempts = /* @__PURE__ */ new Map();
function checkLoginRateLimit(ip) {
  const now = Date.now();
  const current = loginAttempts.get(ip);
  if (!current || current.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1e3 });
    return true;
  }
  if (current.count >= 12) return false;
  current.count += 1;
  return true;
}
function sanitizeString(value, maxLen = 400) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}
function sanitizePhoneDigits(phone) {
  return phone.replace(/[^\d]/g, "");
}
function buildPublicTemplate(tpl) {
  if (!tpl) return null;
  const profile = tpl.profile ?? {};
  const { webhookUrl: _hiddenWebhook, ...publicProfile } = profile;
  return {
    ...tpl,
    profile: {
      ...publicProfile,
      hasExternalIntegration: Boolean(typeof _hiddenWebhook === "string" && _hiddenWebhook.trim())
    }
  };
}
function getWebhookUrlFromStore() {
  const profile = store.template?.profile ?? {};
  return typeof profile.webhookUrl === "string" ? profile.webhookUrl.trim() : "";
}
var app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "10mb" }));
app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    fallthrough: false,
    maxAge: "7d"
  })
);
app.use("/uploads", (_err, _req, res, _next) => {
  res.status(404).json({ error: "Archivo no encontrado." });
});
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    storageMode: "server",
    webhookConfigured: Boolean(getWebhookUrlFromStore()),
    reservationCount: store.reservations.length
  });
});
app.get("/api/public/template", (_req, res) => {
  res.json({
    template: buildPublicTemplate(store.template),
    serverMeta: {
      storageConnected: true,
      webhookConfigured: Boolean(getWebhookUrlFromStore())
    }
  });
});
app.post("/api/reservations", async (req, res) => {
  const body = req.body ?? {};
  const mode = body.mode === "order" ? "order" : "reservation";
  const customerName = sanitizeString(body.customerName, 120);
  const customerPhone = sanitizeString(body.customerPhone, 40);
  const customerEmail = sanitizeString(body.customerEmail, 160);
  const offeringId = sanitizeString(body.offeringId, 120);
  const offeringTitle = sanitizeString(body.offeringTitle, 160) || "Solicitud personalizada";
  const date = sanitizeString(body.date, 30);
  const time = sanitizeString(body.time, 20);
  const notes = sanitizeString(body.notes, 1200);
  const quantity = Math.max(1, Math.min(100, Number(body.quantity) || 1));
  const estimatedTotal = Math.max(0, Number(body.estimatedTotal) || 0);
  const currencySymbol = sanitizeString(body.currencySymbol, 6) || "\u20AC";
  if (!customerName || sanitizePhoneDigits(customerPhone).length < 7 || !date) {
    res.status(400).json({
      error: "Faltan datos obligatorios: nombre, tel\xE9fono v\xE1lido y fecha."
    });
    return;
  }
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    res.status(400).json({ error: "El correo electr\xF3nico no tiene un formato v\xE1lido." });
    return;
  }
  const customValues = {};
  if (body.customValues && typeof body.customValues === "object") {
    const entries = Object.entries(body.customValues).slice(0, 20);
    for (const [k, v] of entries) {
      const cleanKey = sanitizeString(k, 80);
      const cleanVal = sanitizeString(v, 500);
      if (cleanKey && cleanVal) customValues[cleanKey] = cleanVal;
    }
  }
  const attachments = [];
  if (Array.isArray(body.attachments)) {
    for (const att of body.attachments.slice(0, 5)) {
      if (!att || typeof att !== "object") continue;
      const name = sanitizeString(att.name, 120) || "archivo";
      const sizeLabel = sanitizeString(att.sizeLabel, 30) || "";
      const type = sanitizeString(att.type, 60) || "archivo";
      attachments.push({ name, sizeLabel, type });
    }
  }
  const profile = store.template?.profile ?? {};
  const whatsappPhone = typeof profile.whatsappPhone === "string" && profile.whatsappPhone.trim() ? profile.whatsappPhone.trim() : sanitizeString(body.fallbackBusinessPhone, 30);
  const businessName = typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : sanitizeString(body.businessName, 100) || "el negocio";
  const randomDigits = crypto.randomInt(1e3, 9999);
  const prefix = mode === "reservation" ? "RES" : "PED";
  const trackingCode = `${prefix}-${randomDigits}`;
  const id = `${trackingCode}-${Date.now().toString(36)}`;
  const lines = [
    `Hola ${businessName}, quiero dar seguimiento a mi ${mode === "reservation" ? "reserva" : "pedido"} (${trackingCode}):`,
    `\u2022 Selecci\xF3n: ${offeringTitle}`,
    `\u2022 Fecha: ${date} \xB7 ${time}`,
    `\u2022 ${mode === "reservation" ? "Personas" : "Cantidad"}: ${quantity}`,
    `\u2022 Nombre: ${customerName}`,
    `\u2022 Tel\xE9fono: ${customerPhone}`
  ];
  if (notes) lines.push(`\u2022 Notas: ${notes}`);
  const waDigits = sanitizePhoneDigits(whatsappPhone);
  const whatsappUrl = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(lines.join("\n"))}` : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
  let webhookStatus = "not_configured";
  let webhookDetail;
  const webhookUrl = getWebhookUrlFromStore();
  if (webhookUrl) {
    const check = validateSafeWebhookUrl(webhookUrl);
    if (!check.ok || !check.url) {
      webhookStatus = "error";
      webhookDetail = check.reason || "Webhook inv\xE1lido.";
    } else {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5e3);
        const webhookRes = await fetch(check.url.toString(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            trackingCode,
            business: businessName,
            mode,
            status: "received",
            offeringTitle,
            date,
            time,
            quantity,
            estimatedTotal,
            currencySymbol,
            customerName,
            customerPhone,
            customerEmail,
            customValues,
            notes,
            attachments,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          })
        });
        clearTimeout(timeout);
        if (webhookRes.ok) {
          webhookStatus = "sent";
          webhookDetail = "Notificaci\xF3n externa entregada correctamente.";
        } else {
          webhookStatus = "error";
          webhookDetail = `El servicio externo respondi\xF3 HTTP ${webhookRes.status}.`;
        }
      } catch {
        webhookStatus = "error";
        webhookDetail = "No fue posible contactar el webhook externo, pero la solicitud qued\xF3 guardada en el servidor.";
      }
    }
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const record = {
    id,
    trackingCode,
    createdAt: now,
    updatedAt: now,
    mode,
    status: "received",
    offeringId,
    offeringTitle,
    estimatedTotal,
    currencySymbol,
    customerName,
    customerPhone,
    customerEmail,
    date,
    time,
    quantity,
    notes,
    customValues,
    attachments,
    whatsappUrl,
    businessNote: "",
    webhookStatus,
    webhookDetail
  };
  store.reservations.unshift(record);
  if (store.reservations.length > 500) {
    store.reservations = store.reservations.slice(0, 500);
  }
  saveStore(store);
  res.status(201).json({
    ok: true,
    reservation: {
      id: record.id,
      trackingCode: record.trackingCode,
      mode: record.mode,
      status: record.status,
      offeringTitle: record.offeringTitle,
      date: record.date,
      time: record.time,
      quantity: record.quantity,
      estimatedTotal: record.estimatedTotal,
      currencySymbol: record.currencySymbol,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      whatsappUrl: record.whatsappUrl,
      businessNote: record.businessNote,
      webhookStatus: record.webhookStatus,
      webhookDetail: record.webhookDetail
    }
  });
});
app.get("/api/reservations/status", (req, res) => {
  const code = sanitizeString(req.query.code, 24).toUpperCase();
  const phoneLast4 = sanitizePhoneDigits(sanitizeString(req.query.phoneLast4, 12)).slice(-4);
  if (!code || phoneLast4.length < 4) {
    res.status(400).json({
      error: "Introduce el c\xF3digo de solicitud y los \xFAltimos 4 d\xEDgitos de tu tel\xE9fono."
    });
    return;
  }
  const found = store.reservations.find((r) => {
    const digits = sanitizePhoneDigits(r.customerPhone);
    return r.trackingCode.toUpperCase() === code && digits.endsWith(phoneLast4);
  });
  if (!found) {
    res.status(404).json({
      error: "No encontramos una solicitud que coincida con ese c\xF3digo y tel\xE9fono."
    });
    return;
  }
  res.json({
    ok: true,
    reservation: {
      trackingCode: found.trackingCode,
      mode: found.mode,
      status: found.status,
      offeringTitle: found.offeringTitle,
      date: found.date,
      time: found.time,
      quantity: found.quantity,
      estimatedTotal: found.estimatedTotal,
      currencySymbol: found.currencySymbol,
      createdAt: found.createdAt,
      updatedAt: found.updatedAt,
      businessNote: found.businessNote,
      whatsappUrl: found.whatsappUrl,
      webhookStatus: found.webhookStatus
    }
  });
});
app.post("/api/admin/login", (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  if (!checkLoginRateLimit(ip)) {
    res.status(429).json({
      error: "Demasiados intentos. Espera unos minutos antes de reintentar."
    });
    return;
  }
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!password) {
    res.status(400).json({ error: "Introduce la contrase\xF1a de administraci\xF3n." });
    return;
  }
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  const isValid = envPass ? verifyPlaintextConstantTime(password, envPass) : verifyPasswordHash(password, store.adminAuth.salt, store.adminAuth.hash);
  if (!isValid) {
    res.status(401).json({ error: "Contrase\xF1a incorrecta." });
    return;
  }
  const { token, expiresAt } = createSessionToken();
  res.json({
    ok: true,
    token,
    expiresAt,
    usingEnvOverride: Boolean(envPass),
    usingDefaultBootstrap: !envPass && store.adminAuth.source === "default_bootstrap"
  });
});
app.post("/api/admin/logout", (req, res) => {
  const token = extractBearerToken(req);
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});
app.get("/api/admin/session", requireAdmin, (_req, res) => {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  res.json({
    ok: true,
    authenticated: true,
    usingEnvOverride: Boolean(envPass),
    usingDefaultBootstrap: !envPass && store.adminAuth.source === "default_bootstrap"
  });
});
app.get("/api/admin/template", requireAdmin, (_req, res) => {
  res.json({
    template: store.template,
    reservations: store.reservations
  });
});
app.put("/api/admin/template", requireAdmin, (req, res) => {
  const tpl = req.body?.template;
  if (!tpl || typeof tpl !== "object" || !tpl.profile || !Array.isArray(tpl.offerings)) {
    res.status(400).json({ error: "Estructura de plantilla inv\xE1lida." });
    return;
  }
  const webhookUrl = typeof tpl.profile?.webhookUrl === "string" ? tpl.profile.webhookUrl.trim() : "";
  if (webhookUrl) {
    const check = validateSafeWebhookUrl(webhookUrl);
    if (!check.ok) {
      res.status(400).json({ error: check.reason || "URL de webhook inv\xE1lida." });
      return;
    }
  }
  store.template = tpl;
  saveStore(store);
  res.json({
    ok: true,
    template: store.template
  });
});
app.post("/api/admin/upload", requireAdmin, (req, res) => {
  const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: "Solo se admiten im\xE1genes PNG, JPG o WEBP v\xE1lidas." });
    return;
  }
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 6 * 1024 * 1024) {
    res.status(400).json({ error: "La imagen supera el tama\xF1o m\xE1ximo permitido (6 MB)." });
    return;
  }
  const filename = `img-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const target = resolveConfinedPath(UPLOADS_DIR, filename);
  if (!target) {
    res.status(400).json({ error: "Nombre de archivo inv\xE1lido." });
    return;
  }
  fs.writeFileSync(target, buffer);
  res.status(201).json({
    ok: true,
    url: `/uploads/${filename}`
  });
});
app.post("/api/admin/test-webhook", requireAdmin, async (req, res) => {
  const rawUrl = sanitizeString(req.body?.webhookUrl, 500) || getWebhookUrlFromStore();
  if (!rawUrl) {
    res.status(400).json({ error: "Introduce una URL de webhook antes de probar." });
    return;
  }
  const check = validateSafeWebhookUrl(rawUrl);
  if (!check.ok || !check.url) {
    res.status(400).json({ error: check.reason || "URL inv\xE1lida." });
    return;
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5e3);
    const resp = await fetch(check.url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        event: "webhook_test",
        source: "casa-marfil-admin",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      })
    });
    clearTimeout(timeout);
    res.json({
      ok: resp.ok,
      status: resp.status,
      message: resp.ok ? `Conexi\xF3n verificada correctamente (HTTP ${resp.status}).` : `El servidor respondi\xF3 con estado HTTP ${resp.status}.`
    });
  } catch {
    res.status(502).json({
      ok: false,
      message: "No se pudo conectar con la direcci\xF3n indicada."
    });
  }
});
app.get("/api/admin/reservations", requireAdmin, (_req, res) => {
  res.json({ ok: true, reservations: store.reservations });
});
app.patch("/api/admin/reservations/:id", requireAdmin, (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const record = store.reservations.find((r) => r.id === id);
  if (!record) {
    res.status(404).json({ error: "Solicitud no encontrada." });
    return;
  }
  const allowedStatuses = ["received", "confirmed", "cancelled", "completed"];
  if (typeof req.body?.status === "string" && allowedStatuses.includes(req.body.status)) {
    record.status = req.body.status;
  }
  if (typeof req.body?.businessNote === "string") {
    record.businessNote = sanitizeString(req.body.businessNote, 500);
  }
  record.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  saveStore(store);
  res.json({ ok: true, reservation: record });
});
app.delete("/api/admin/reservations/:id", requireAdmin, (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const before = store.reservations.length;
  store.reservations = store.reservations.filter((r) => r.id !== id);
  if (store.reservations.length === before) {
    res.status(404).json({ error: "Solicitud no encontrada." });
    return;
  }
  saveStore(store);
  res.json({ ok: true });
});
app.post("/api/admin/change-password", requireAdmin, (req, res) => {
  if (process.env.ADMIN_PASSWORD?.trim()) {
    res.status(400).json({
      error: "La contrase\xF1a est\xE1 definida por la variable de entorno ADMIN_PASSWORD. C\xE1mbiala desde los secretos del servidor."
    });
    return;
  }
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword.trim() : "";
  if (newPassword.length < 4 || newPassword.length > 80) {
    res.status(400).json({ error: "La nueva contrase\xF1a debe tener entre 4 y 80 caracteres." });
    return;
  }
  const { salt, hash } = hashPassword(newPassword);
  store.adminAuth = {
    salt,
    hash,
    source: "custom_saved",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  saveStore(store);
  res.json({ ok: true, message: "Contrase\xF1a actualizada correctamente." });
});
async function start() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}
start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
