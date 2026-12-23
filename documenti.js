// Apertura dei PDF con pdf.js (tutto locale, anche font, cmap e wasm).
import { leggiByte } from "./util.js";

const CARTELLA = new URL("vendor/pdfjs/", import.meta.url).href;
let libreria = null;

export function caricaPdfjs() {
  libreria ??= import("./vendor/pdfjs/pdf.min.js").then((m) => {
    m.GlobalWorkerOptions.workerSrc = CARTELLA + "pdf.worker.min.js";
    return m;
  }).catch((e) => { libreria = null; throw e; });
  return libreria;
}

/** Apre un PDF. rileggi() lo riprende dall'archivio se il Blob non è più leggibile. Chi chiama deve poi invocare chiudi(). */
export async function apriPdf(blob, rileggi) {
  const pdfjs = await caricaPdfjs();
  const compito = pdfjs.getDocument({
    data: new Uint8Array(await leggiByte(blob, rileggi)),
    cMapUrl: CARTELLA + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: CARTELLA + "standard_fonts/",
    wasmUrl: CARTELLA + "wasm/",
    iccUrl: CARTELLA + "iccs/",
    disableWorkerRendering: true,
    enableXfa: false,
    verbosity: 0,
  });
  const doc = await compito.promise;
  return { doc, chiudi: () => compito.destroy().catch(() => {}) };
}

export function messaggioErrorePdf(e) {
  if (e?.name === "PasswordException") return "PDF danneggiato o protetto: serve una password";
  if (e?.name === "InvalidPDFException") return "PDF danneggiato o protetto, oppure il file non è un PDF";
  return "PDF danneggiato o protetto: non si riesce ad aprirlo";
}

/** Riquadro visibile (CropBox) e rotazione di una pagina, con le misure come visualizzata. */
export function misurePagina(pagina) {
  const [x0, y0, x1, y1] = pagina.view;
  const rotazione = ((pagina.rotate % 360) + 360) % 360;
  const girata = rotazione === 90 || rotazione === 270;
  const l = x1 - x0;
  const a = y1 - y0;
  return { vista: [x0, y0, x1, y1], rotazione, larghezza: girata ? a : l, altezza: girata ? l : a };
}

export async function leggiPagine(blob) {
  const { doc, chiudi } = await apriPdf(blob);
  try {
    const pagine = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pagina = await doc.getPage(n);
      pagine.push({ pagina: n, ...misurePagina(pagina) });
      pagina.cleanup();
    }
    return pagine;
  } finally {
    chiudi();
  }
}
