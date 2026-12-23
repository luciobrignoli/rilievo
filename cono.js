// Geometria del cono di ripresa, comune allo schermo (SVG) e al PDF esportato.
// Unità proprie (1 = 1 px a schermo); origine nel punto di ripresa, y verso il basso,
// 0 gradi = alto, senso orario. Il numero sta in una targa oltre la punta larga del cono:
// così non copre né il punto né il cono.

export const LUNGHEZZA = 29;
const SEMIANGOLO = 27;
const DISTACCO = 3;
export const DISTANZA_MANIGLIA = 76;
export const RAGGIO_PUNTO = 3;
export const CORPO_NUMERO = 13;
export const ALTEZZA_TARGA = 17;
export const larghezzaTarga = (numero) => 8 + 7.5 * String(numero).length;

function polare(gradi, raggio) {
  const r = (gradi * Math.PI) / 180;
  return [Math.sin(r) * raggio, -Math.cos(r) * raggio];
}

export function geometriaCono(direzione) {
  const a = polare(direzione - SEMIANGOLO, LUNGHEZZA);
  const b = polare(direzione + SEMIANGOLO, LUNGHEZZA);
  // Arco reso con una curva di Bézier cubica, identica in SVG e in PDF.
  const k = (4 / 3) * Math.tan((2 * SEMIANGOLO * Math.PI) / 180 / 4) * LUNGHEZZA;
  const ta = polare(direzione - SEMIANGOLO + 90, k);
  const tb = polare(direzione + SEMIANGOLO - 90, k);
  return {
    a, b,
    c1: [a[0] + ta[0], a[1] + ta[1]],
    c2: [b[0] + tb[0], b[1] + tb[1]],
    maniglia: polare(direzione, DISTANZA_MANIGLIA),
  };
}

export function tracciatoCono(direzione) {
  const g = geometriaCono(direzione);
  const t = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
  return `M0 0L${t(g.a)}C${t(g.c1)} ${t(g.c2)} ${t(g.b)}Z`;
}

const CORONA = 24; // passo tra una fila di posizioni e la successiva
const RAGGIO_VICINI = 170;
// Posizioni provate per la targa: scarto in gradi dalla direzione del cono e distanza minima dal punto.
const POSIZIONI = [];
for (const fila of [0, CORONA]) {
  for (const [scarto, da] of [[0, LUNGHEZZA + DISTACCO], [40, LUNGHEZZA], [-40, LUNGHEZZA], [80, 14], [-80, 14], [125, 10], [-125, 10], [180, 8]]) {
    POSIZIONI.push({ scarto, da: da + fila, spostata: scarto !== 0 || fila > 0 });
  }
}

/** Posto normale della targa: subito oltre il cono. fattore ingrandisce la sola targa (serve in stampa). */
export function puntoTarga(numero, direzione, fattore = 1, { scarto, da } = POSIZIONI[0]) {
  const [sx, sy] = polare(direzione + scarto, 1);
  // Mezzo ingombro della targa nella direzione in cui si allontana dal punto.
  const mezzo = ((Math.abs(sx) * larghezzaTarga(numero) + Math.abs(sy) * ALTEZZA_TARGA) / 2) * fattore;
  return polare(direzione + scarto, da + mezzo);
}

/** Punti campione del cono, per sapere se una targa lo copre. */
function campioni(direzione) {
  return [LUNGHEZZA * 0.35, LUNGHEZZA * 0.7, LUNGHEZZA].flatMap((r) =>
    [-SEMIANGOLO * 0.9, 0, SEMIANGOLO * 0.9].map((g) => polare(direzione + g, r)));
}

/**
 * Dispone le targhe delle foto di una tavola evitando, quando si può, che si coprano tra loro
 * o che coprano punti e coni vicini.
 * punti: [{ numero, direzione, px, py }], con px e py nella stessa unità dei coni.
 * Restituisce Map numero -> { x, y, richiamo }: x, y dal punto di ripresa; richiamo = [x, y] da cui
 * parte la linea che lega al suo cono una targa spostata, altrimenti null.
 */
export function disponiTarghe(punti, fattore = 1) {
  const messe = [];
  const esito = new Map();
  const forme = punti.map((p) => ({ ...p, campioni: campioni(p.direzione).map(([x, y]) => [p.px + x, p.py + y]) }));
  for (const p of forme) {
    const vicini = forme.filter((q) => Math.hypot(q.px - p.px, q.py - p.py) < RAGGIO_VICINI * fattore);
    const vicine = messe.filter((q) => Math.hypot(q.x - p.px, q.y - p.py) < RAGGIO_VICINI * fattore);
    const l = larghezzaTarga(p.numero) * fattore;
    const a = ALTEZZA_TARGA * fattore;
    let migliore = null;
    POSIZIONI.forEach((posizione, ordine) => {
      const [x, y] = puntoTarga(p.numero, p.direzione, fattore, posizione);
      const cx = p.px + x;
      const cy = p.py + y;
      const copre = (px, py, margine) => Math.abs(px - cx) < l / 2 + margine && Math.abs(py - cy) < a / 2 + margine;
      let costo = ordine;
      for (const q of vicine) {
        const sx = (l + q.l) / 2 + 2 - Math.abs(q.x - cx);
        const sy = (a + q.a) / 2 + 2 - Math.abs(q.y - cy);
        if (sx > 0 && sy > 0) costo += 400 + sx * sy;
      }
      for (const q of vicini) {
        if (copre(q.px, q.py, RAGGIO_PUNTO)) costo += 300;
        for (const [qx, qy] of q.campioni) if (copre(qx, qy, 0)) costo += q === p ? 40 : 12;
      }
      if (!migliore || costo < migliore.costo) migliore = { costo, x, y, cx, cy, spostata: posizione.spostata };
    });
    messe.push({ x: migliore.cx, y: migliore.cy, l, a });
    esito.set(p.numero, {
      x: migliore.x, y: migliore.y,
      richiamo: migliore.spostata ? polare(p.direzione, LUNGHEZZA * 0.7) : null,
    });
  }
  return esito;
}
