// Funzioni di servizio senza stato.

export function nuovoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // randomUUID manca fuori da HTTPS: stessa struttura (UUID v4) costruita a mano.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const due = (n) => String(n).padStart(2, "0");

export function dataLocale(d = new Date()) {
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}

/** Data e ora locali in ISO 8601 con lo scarto dall'ora universale, es. 2026-12-23T10:15:00+01:00 */
export function isoConOffset(d = new Date()) {
  const scarto = -d.getTimezoneOffset();
  const m = Math.abs(scarto);
  return `${dataLocale(d)}T${due(d.getHours())}:${due(d.getMinutes())}:${due(d.getSeconds())}` +
    `${scarto < 0 ? "-" : "+"}${due(Math.floor(m / 60))}:${due(m % 60)}`;
}

/** «2026-12-23» -> «23/12/2026» */
export function dataLeggibile(iso) {
  const [a, m, g] = String(iso || "").split("-");
  return g ? `${g}/${m}/${a}` : "";
}

/** Solo lettere senza accenti, cifre, _ e - */
export function nomeSicuro(testo, massimo = 40) {
  return String(testo || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, massimo)
    .replace(/^[_-]+|[_-]+$/g, "");
}

export const senzaEstensione = (nome) => String(nome || "").replace(/\.pdf$/i, "");

export function dimensioneLeggibile(byte) {
  const mb = (byte || 0) / 1048576;
  if (mb >= 1024) return `${(mb / 1024).toLocaleString("it-IT", { maximumFractionDigits: 1 })} GB`;
  return `${mb.toLocaleString("it-IT", { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

/** Gradi in 0..360 (360 escluso) con un decimale. */
export function normalizzaGradi(g) {
  const n = Math.round((((g % 360) + 360) % 360) * 10) / 10;
  return n >= 360 ? 0 : n;
}

/** Riconosce il formato dai primi byte: il nome e il tipo dichiarato possono essere sbagliati. */
export async function tipoImmagine(blob) {
  const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const testo = (da, a) => String.fromCharCode(...b.slice(da, a));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { estensione: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && testo(1, 4) === "PNG") return { estensione: "png", mime: "image/png" };
  if (testo(0, 3) === "GIF") return { estensione: "gif", mime: "image/gif" };
  if (testo(0, 4) === "RIFF" && testo(8, 12) === "WEBP") return { estensione: "webp", mime: "image/webp" };
  if (testo(4, 8) === "ftyp") {
    if (/^avi/.test(testo(8, 12))) return { estensione: "avif", mime: "image/avif" };
    if (/^(hei|hev|mif|msf)/.test(testo(8, 12))) return { estensione: "heic", mime: "image/heic" };
  }
  return null;
}

/** Miniatura JPEG; null se il telefono non sa leggere quel formato (es. HEIC su Android). */
export async function creaMiniatura(blob, lato = 640) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
    const tela = document.createElement("canvas");
    tela.width = Math.max(1, Math.round(img.naturalWidth * k));
    tela.height = Math.max(1, Math.round(img.naturalHeight * k));
    tela.getContext("2d").drawImage(img, 0, 0, tela.width, tela.height);
    const esito = await new Promise((ok) => tela.toBlob(ok, "image/jpeg", 0.8));
    tela.width = tela.height = 0;
    return esito;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const erroreDiSpazio = (e) =>
  e?.name === "QuotaExceededError" || /quota|disk is full|not enough space/i.test(e?.message || "");
