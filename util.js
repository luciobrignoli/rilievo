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

/** Legge i byte di un Blob; se il telefono lo ha reso illeggibile dopo una sospensione, lo rilegge dall'archivio. */
export async function leggiByte(blob, rileggi) {
  try {
    return await blob.arrayBuffer();
  } catch (e) {
    const nuovo = rileggi && await rileggi();
    if (!nuovo) throw e;
    return nuovo.arrayBuffer();
  }
}

// ---------- data di scatto (EXIF) ----------

/** Posizione dell'intestazione TIFF dei dati EXIF, o -1. */
function trovaTiff(v) {
  const eExif = (p) => p + 14 <= v.byteLength && v.getUint32(p) === 0x45786966 && v.getUint16(p + 4) === 0
    && [0x49492a00, 0x4d4d002a].includes(v.getUint32(p + 6));
  if (v.byteLength > 4 && v.getUint16(0) === 0xffd8) {
    for (let p = 2; p + 4 <= v.byteLength && v.getUint8(p) === 0xff;) {
      const segno = v.getUint8(p + 1);
      if (segno === 0xda) break; // da qui cominciano i dati dell'immagine
      if (segno === 0xe1 && eExif(p + 4)) return p + 10;
      p += 2 + v.getUint16(p + 2);
    }
    return -1;
  }
  for (let p = 0; p + 14 <= v.byteLength; p++) { // HEIC: il blocco EXIF può stare in più posizioni
    if (v.getUint8(p) === 0x45 && eExif(p)) return p + 6;
  }
  return -1;
}

/**
 * DateTimeOriginal in ISO 8601, con OffsetTimeOriginal se c'è (altrimenti senza scarto orario).
 * null se la foto non la riporta: la data non si presume mai.
 */
export async function dataScattoExif(blob) {
  try {
    const v = new DataView(await blob.slice(0, 4 * 1024 * 1024).arrayBuffer());
    const base = trovaTiff(v);
    if (base < 0) return null;
    const le = v.getUint16(base) === 0x4949;
    const cerca = (ifd, etichetta) => {
      const n = v.getUint16(base + ifd, le);
      for (let i = 0; i < n; i++) {
        const p = base + ifd + 2 + i * 12;
        if (v.getUint16(p, le) === etichetta) return p;
      }
      return -1;
    };
    const p = cerca(v.getUint32(base + 4, le), 0x8769);
    if (p < 0) return null;
    const exif = v.getUint32(p + 8, le);
    const testo = (etichetta) => {
      const q = cerca(exif, etichetta);
      if (q < 0) return "";
      const n = v.getUint32(q + 4, le);
      const da = n > 4 ? base + v.getUint32(q + 8, le) : q + 8;
      let t = "";
      for (let i = 0; i < Math.min(n, 40); i++) t += String.fromCharCode(v.getUint8(da + i));
      return t.replace(/\0.*$/s, "").trim();
    };
    const m = testo(0x9003).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
    if (!m) return null;
    const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
    if (m[1] < "1900" || Number.isNaN(Date.parse(iso)) || dataLocale(new Date(iso)) !== iso.slice(0, 10)) return null;
    const scarto = testo(0x9011);
    return iso + (/^[+-]\d\d:\d\d$/.test(scarto) ? scarto : "");
  } catch {
    return null; // EXIF troncato o malformato
  }
}

/** «2026-12-23T10:15:00+01:00» -> «23/12/2026, 10:15» */
export const momentoLeggibile = (iso) => (iso ? `${dataLeggibile(iso.slice(0, 10))}, ${iso.slice(11, 16)}` : "data non disponibile");
