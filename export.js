// Preparazione del pacchetto ZIP: dati, planimetrie originali e con i coni, foto, elenco.
import { creaZip } from "./zip.js";
import { apriPdf, misurePagina } from "./documenti.js";
import {
  geometriaCono, disponiTarghe, larghezzaTarga, ALTEZZA_TARGA, CORPO_NUMERO, RAGGIO_PUNTO, LUNGHEZZA,
} from "./cono.js";
import { nomeSicuro, senzaEstensione, isoConOffset, tipoImmagine, leggiByte } from "./util.js";
import * as db from "./db.js";

const INK = [0x23 / 255, 0x1f / 255, 0x20 / 255];
const VERDE = [0x54 / 255, 0xbe / 255, 0x8c / 255];
const MASSIMO_RASTER = 14e6;
const SOGLIA_PARTE = 150 * 1024 * 1024; // oltre questa misura il pacchetto si divide

const cifre = (n, quante) => String(n).padStart(quante, "0");

export function nomePacchetto(r) {
  return `Rilievo_${nomeSicuro(r.commessa) || "senza_commessa"}_${nomeSicuro(r.edificio) || "edificio"}_${r.data}.zip`;
}

/**
 * Trasformazione dallo spazio «come visualizzato» (origine nel punto, y in basso) allo spazio PDF.
 * Restituisce [a, b, c, d, e, f] per l'operatore cm, con fattore di scala s.
 */
export function matriceCono({ vista, rotazione }, x, y, s) {
  const [x0, y0, x1, y1] = vista;
  const l = x1 - x0;
  const a = y1 - y0;
  switch (rotazione) {
    case 90: return [0, s, s, 0, x0 + y * l, y0 + x * a];
    case 180: return [-s, 0, 0, s, x1 - x * l, y0 + y * a];
    case 270: return [0, -s, -s, 0, x1 - y * l, y1 - x * a];
    default: return [s, 0, 0, -s, x0 + x * l, y1 - y * a];
  }
}

/** Punti PDF per unità: il cono è lungo da 14 pt (A4) a 30 pt (A0). */
const scalaCono = (m) => Math.min(30, Math.max(14, Math.max(m.larghezza, m.altezza) * 0.015)) / LUNGHEZZA;
const CORPO_MINIMO_PT = 7; // sotto questa misura il numero stampato non si legge

function disegnaConi(lib, pagina, carattere, foto, misure) {
  if (!foto.length) return;
  const { PDFName } = lib;
  const contesto = pagina.doc.context;
  const chiaveFont = pagina.node.newFontDictionary("RilievoB", carattere.ref);
  const chiaveVelo = pagina.node.newExtGState("RilievoV", contesto.obj({ Type: "ExtGState", ca: 0.6, CA: 1, BM: PDFName.of("Normal") }));
  const chiavePieno = pagina.node.newExtGState("RilievoP", contesto.obj({ Type: "ExtGState", ca: 1, CA: 1, BM: PDFName.of("Normal") }));
  const s = scalaCono(misure);
  const ft = Math.max(1, CORPO_MINIMO_PT / (CORPO_NUMERO * s)); // ingrandimento della sola targa
  const corpo = CORPO_NUMERO * ft;
  const at = ALTEZZA_TARGA * ft;
  const targhe = disponiTarghe(foto.map((f) => ({
    numero: f.numero, direzione: f.direzione, px: (f.x * misure.larghezza) / s, py: (f.y * misure.altezza) / s,
  })), ft);
  const k = RAGGIO_PUNTO * 0.5523;
  const R = RAGGIO_PUNTO;

  for (const f of foto) {
    const g = geometriaCono(f.direzione);
    const { x: nx, y: ny, richiamo } = targhe.get(f.numero);
    const testo = String(f.numero);
    const lt = larghezzaTarga(f.numero) * ft;
    const x = nx - lt / 2;
    const y = ny - at / 2;
    pagina.pushOperators(
      lib.pushGraphicsState(),
      lib.concatTransformationMatrix(...matriceCono(misure, f.x, f.y, s)),
      lib.setLineWidth(1.4),
      lib.setLineJoin(lib.LineJoinStyle.Miter),
      lib.setDashPattern([], 0),
      lib.setStrokingRgbColor(...INK),
      lib.setFillingRgbColor(...VERDE),
      lib.setGraphicsState(chiaveVelo),
      lib.moveTo(0, 0),
      lib.lineTo(...g.a),
      lib.appendBezierCurve(...g.c1, ...g.c2, ...g.b),
      lib.closePath(),
      lib.fillAndStroke(),
      lib.setGraphicsState(chiavePieno),
      lib.setFillingRgbColor(...INK),
      lib.moveTo(R, 0),
      lib.appendBezierCurve(R, k, k, R, 0, R),
      lib.appendBezierCurve(-k, R, -R, k, -R, 0),
      lib.appendBezierCurve(-R, -k, -k, -R, 0, -R),
      lib.appendBezierCurve(k, -R, R, -k, R, 0),
      lib.fill(),
      // Linea che lega al cono una targa spostata.
      ...(richiamo ? [lib.moveTo(...richiamo), lib.lineTo(nx, ny), lib.stroke()] : []),
      lib.setFillingRgbColor(1, 1, 1),
      lib.moveTo(x, y),
      lib.lineTo(x + lt, y),
      lib.lineTo(x + lt, y + at),
      lib.lineTo(x, y + at),
      lib.closePath(),
      lib.fillAndStroke(),
      lib.beginText(),
      lib.setFillingRgbColor(...INK),
      lib.setTextRenderingMode(lib.TextRenderingMode.Fill),
      lib.setFontAndSize(chiaveFont, corpo),
      // L'asse y qui punta in basso: il testo si ribalta per restare diritto.
      lib.setTextMatrix(1, 0, 0, -1, nx - carattere.widthOfTextAtSize(testo, corpo) / 2, ny + corpo * 0.36),
      lib.showText(carattere.encodeText(testo)),
      lib.endText(),
      lib.popGraphicsState(),
    );
  }
}

const inPdf = (byte) => new Blob([byte], { type: "application/pdf" });

async function coniVettoriali(lib, byte, tavole, foto) {
  const doc = await lib.PDFDocument.load(byte, { updateMetadata: false });
  const pagine = doc.getPages();
  const carattere = await doc.embedFont(lib.StandardFonts.HelveticaBold);
  for (const t of tavole) {
    disegnaConi(lib, pagine[t.pagina - 1], carattere, foto.filter((f) => f.tavolaId === t.id), t);
  }
  const esito = inPdf(await doc.save({ updateFieldAppearances: false }));
  // Controllo: il file prodotto deve riaprirsi con le stesse pagine, altrimenti si ripiega sull'immagine.
  const prova = await apriPdf(esito);
  try {
    if (prova.doc.numPages !== tavole.length) throw new Error("Numero di pagine diverso dall'originale.");
    for (const t of tavole.filter((q) => foto.some((f) => f.tavolaId === q.id))) {
      const m = misurePagina(await prova.doc.getPage(t.pagina));
      if (m.rotazione !== t.rotazione || Math.abs(m.larghezza - t.larghezza) > 0.5) throw new Error("Pagina alterata.");
    }
  } finally {
    prova.chiudi();
  }
  return esito;
}

/** Ripiego per i PDF che pdf-lib non sa modificare (es. cifrati): fondo in immagine, coni vettoriali. */
async function coniSuImmagine(lib, blob, tavole, foto) {
  const doc = await lib.PDFDocument.create();
  const carattere = await doc.embedFont(lib.StandardFonts.HelveticaBold);
  const sorgente = await apriPdf(blob);
  try {
    for (const t of tavole) {
      const pagina = await sorgente.doc.getPage(t.pagina);
      const v = pagina.getViewport({ scale: 1 });
      const scala = Math.min(200 / 72, Math.sqrt(MASSIMO_RASTER / (v.width * v.height)));
      const tela = document.createElement("canvas");
      tela.width = Math.max(1, Math.round(v.width * scala));
      tela.height = Math.max(1, Math.round(v.height * scala));
      await pagina.render({ canvas: tela, viewport: pagina.getViewport({ scale: scala }), intent: "print" }).promise;
      const jpeg = await new Promise((ok) => tela.toBlob(ok, "image/jpeg", 0.88));
      tela.width = tela.height = 0;
      pagina.cleanup();
      if (!jpeg) throw new Error("Memoria insufficiente per preparare la planimetria.");
      const immagine = await doc.embedJpg(await jpeg.arrayBuffer());
      const nuova = doc.addPage([t.larghezza, t.altezza]);
      nuova.drawImage(immagine, { x: 0, y: 0, width: t.larghezza, height: t.altezza });
      const misure = { vista: [0, 0, t.larghezza, t.altezza], rotazione: 0, larghezza: t.larghezza, altezza: t.altezza };
      disegnaConi(lib, nuova, carattere, foto.filter((f) => f.tavolaId === t.id), misure);
    }
    return inPdf(await doc.save());
  } finally {
    sorgente.chiudi();
  }
}

function cellaCsv(valore) {
  let t = String(valore ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; // un foglio di calcolo la leggerebbe come formula
  return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function elencoCsv(foto, tavole) {
  const nomi = new Map(tavole.map((t) => [t.id, t.nome]));
  const decimale = (n) => String(n).replace(".", ","); // virgola: così lo legge un foglio di calcolo in italiano
  const righe = [["numero", "file", "tavola", "x", "y", "direzione", "locale", "categoria", "nota", "scattata_il"]];
  for (const f of foto) {
    righe.push([f.numero, f.file, nomi.get(f.tavola), decimale(f.x), decimale(f.y), decimale(f.direzione),
      f.locale, f.categoria, f.nota, f.scattata_il]);
  }
  return "\ufeff" + righe.map((r) => r.map(cellaCsv).join(";")).join("\r\n") + "\r\n";
}

/**
 * Divide le foto tra le parti nell'ordine dei numeri, senza mai spezzarne una.
 * dimensioni: byte di ogni foto; fisso: byte che stanno solo nella parte 1. Restituisce la parte (da 1) di ogni foto.
 */
export function dividiInParti(dimensioni, fisso, soglia) {
  let parte = 1;
  let peso = fisso;
  return dimensioni.map((d) => {
    if (peso > 0 && peso + d > soglia) {
      parte++;
      peso = 0;
    }
    peso += d;
    return parte;
  });
}

/**
 * avanzamento(frazione 0..1, testo).
 * Restituisce { parti: [{ nome, blob }], revisione, ripieghi, senzaConi }: gli ultimi due sono i nomi
 * dei PDF con i coni resi come immagine e di quelli per cui non è stato possibile disegnarli.
 */
export async function preparaPacchetto(rilievoId, avanzamento) {
  avanzamento(0, "Lettura del rilievo…");
  const dati = await db.leggiRilievo(rilievoId);
  if (!dati) throw new Error("Rilievo non trovato.");
  const { rilievo, documenti, tavole, foto } = dati;
  // Senza pdf-lib mancherebbero solo i coni: foto e dati si consegnano comunque.
  const lib = await import("./vendor/pdf-lib/pdf-lib.esm.min.js").catch((e) => { console.warn("pdf-lib", e); return null; });
  const vociPdf = [];
  const ripieghi = [];
  const senzaConi = [];
  const passi = 3 * documenti.length + 2 * foto.length + 2;
  let fatti = 0;
  const avanza = (testo) => avanzamento(Math.min(1, ++fatti / passi), testo);

  const percorsi = new Map();
  for (const [i, d] of documenti.entries()) {
    const base = `${cifre(i + 1, 2)}_${nomeSicuro(senzaEstensione(d.nome), 60) || "planimetria"}`;
    const percorso = { file: `planimetrie/${base}.pdf`, coni: `planimetrie_con_coni/${base}_coni.pdf` };
    percorsi.set(d.id, percorso);
    const sue = tavole.filter((t) => t.pdfId === d.id);
    const rileggi = () => db.leggiDocumento(d.id);
    const originale = await leggiByte(d.blob, rileggi);
    let conConi = null;
    try {
      conConi = await coniVettoriali(lib, originale, sue, foto);
    } catch (e) {
      console.warn("Coni su immagine", e);
      try {
        conConi = await coniSuImmagine(lib, inPdf(originale), sue, foto);
        ripieghi.push(d.nome);
      } catch (e2) {
        console.warn("Coni non disegnati", e2);
        percorso.coni = null;
        senzaConi.push(d.nome);
      }
    }
    vociPdf.push({ nome: percorso.file, blob: d.blob, rileggi });
    if (conConi) vociPdf.push({ nome: percorso.coni, blob: conConi });
    avanza(`Planimetria ${i + 1} di ${documenti.length}`);
  }

  const vociFoto = [];
  for (const [i, f] of foto.entries()) {
    const rileggi = () => db.leggiOriginale(f.id);
    const blob = await rileggi();
    if (!blob?.size) throw new Error(`Il file della foto ${f.numero} non è leggibile: rifare la foto oppure eliminarla.`);
    const tipo = await tipoImmagine(blob);
    const nome = `foto/${cifre(f.numero, 3)}_${nomeSicuro(f.locale) || "foto"}.${tipo?.estensione || "jpg"}`;
    vociFoto.push({ nome, blob, rileggi, data: f.scattataIl ? new Date(f.scattataIl) : undefined });
    avanza(`Foto ${i + 1} di ${foto.length}`);
  }

  const peso = vociPdf.reduce((s, v) => s + v.blob.size, 0);
  const parteFoto = dividiInParti(vociFoto.map((v) => v.blob.size), peso, SOGLIA_PARTE);
  const quante = Math.max(1, ...parteFoto);
  const fotoJson = foto.map((f, i) => ({
    numero: f.numero, file: vociFoto[i].nome, parte: parteFoto[i], tavola: f.tavolaId, x: f.x, y: f.y, direzione: f.direzione,
    locale: f.locale, categoria: f.categoria, nota: f.nota, scattata_il: f.scattataIl,
  }));
  const json = {
    schema: "briane-rilievo",
    versione: 1,
    id: rilievo.id,
    commessa: rilievo.commessa,
    edificio: rilievo.edificio,
    data: rilievo.data,
    tecnico: rilievo.tecnico,
    esportato_il: isoConOffset(),
    parti: quante,
    tavole: tavole.map((t) => ({
      id: t.id, nome: t.nome, file: percorsi.get(t.pdfId).file, file_coni: percorsi.get(t.pdfId).coni,
      pagina: t.pagina, larghezza_pt: t.larghezza, altezza_pt: t.altezza,
    })),
    foto: fotoJson,
  };
  const voceJson = { nome: "rilievo.json", blob: new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }) };
  const voceCsv = { nome: "elenco_foto.csv", blob: new Blob([elencoCsv(fotoJson, tavole)], { type: "text/csv" }) };

  const intero = nomePacchetto(rilievo);
  const parti = [];
  for (let n = 1; n <= quante; n++) {
    const voci = [voceJson, ...(n === 1 ? [voceCsv, ...vociPdf] : []), ...vociFoto.filter((_, i) => parteFoto[i] === n)];
    const quale = quante > 1 ? `Parte ${n} di ${quante}` : "Pacchetto";
    const blob = await creaZip(voci, (k, totale) => avanza(`${quale}: file ${k} di ${totale}`));
    parti.push({ nome: quante > 1 ? intero.replace(/\.zip$/, `_parte${n}di${quante}.zip`) : intero, blob });
  }
  avanzamento(1, "Pacchetto pronto");
  return { parti, revisione: rilievo.revisione, ripieghi, senzaConi };
}
