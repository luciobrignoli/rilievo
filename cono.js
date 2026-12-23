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

/**
 * Centro della targa col numero. posto: 0 = subito oltre il cono, 1 = dopo la prima targa, ecc.
 * fattore ingrandisce la sola targa (serve in stampa, per non scendere sotto un corpo leggibile).
 */
export function puntoTarga(numero, direzione, posto = 0, fattore = 1) {
  const [sx, sy] = polare(direzione, 1);
  // Mezzo ingombro della targa lungo la direzione del cono.
  const mezzo = ((Math.abs(sx) * larghezzaTarga(numero) + Math.abs(sy) * ALTEZZA_TARGA) / 2) * fattore;
  return polare(direzione, LUNGHEZZA + DISTACCO + mezzo + posto * (2 * mezzo + DISTACCO));
}

/**
 * Posto della targa di ogni foto della stessa tavola: quelle scattate dallo stesso punto
 * in direzioni quasi uguali si mettono in fila, per restare tutte leggibili.
 */
export function postiTarghe(foto) {
  const posti = new Map();
  foto.forEach((f, i) => {
    posti.set(f.numero, foto.slice(0, i).filter((p) => {
      const scarto = Math.abs(((p.direzione - f.direzione + 540) % 360) - 180);
      return Math.abs(p.x - f.x) < 1e-4 && Math.abs(p.y - f.y) < 1e-4 && scarto < 30;
    }).length);
  });
  return posti;
}
