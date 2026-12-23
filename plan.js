// Area della planimetria: disegno della tavola, zoom, posa e orientamento dei coni.
import {
  geometriaCono, tracciatoCono, disponiTarghe, puntoTarga, larghezzaTarga,
  ALTEZZA_TARGA, CORPO_NUMERO, RAGGIO_PUNTO, LUNGHEZZA,
} from "./cono.js";
import { normalizzaGradi } from "./util.js";

const SVG = "http://www.w3.org/2000/svg";
const MASSIMO_BASE = 6e6; // pixel del disegno d'insieme
const MASSIMO_LATO = 4096;
const MASSIMO_DETTAGLIO = 10e6; // pixel del ridisegno nitido (limite iOS: 16 Mpx)
const SOGLIA_TOCCO = 8;
const RAGGIO_TOCCO = 22; // aree sensibili invisibili di 44 px
const SOGLIA_ORIENTA = 14;
const MARGINE = 12;

function svg(nome, attributi = {}, padre) {
  const e = document.createElementNS(SVG, nome);
  for (const [k, v] of Object.entries(attributi)) e.setAttribute(k, v);
  padre?.append(e);
  return e;
}

export class Planimetria {
  /**
   * eventi: alTocco(numeri[]), allaPosa({x, y, direzione, orientato}), avviso(testo), caricamento(bool)
   */
  constructor(contenitore, eventi) {
    this.el = contenitore;
    this.eventi = eventi;
    this.strato = document.createElement("div");
    this.strato.className = "strato-tavola";
    this.svg = svg("svg", { class: "strato-coni", "aria-label": "Punti di ripresa" });
    this.gruppoFoto = svg("g", {}, this.svg);
    this.gruppoPosa = svg("g", {}, this.svg);
    this.el.append(this.strato, this.svg);

    this.pagina = null;
    this.vista = { s: 1, x: 0, y: 0 }; // px CSS per punto PDF e posizione dell'angolo in alto a sinistra
    this.adattata = true;
    this.base = null;
    this.dettaglio = null;
    this.foto = [];
    this.marcatori = [];
    this.posa = null; // { numero, punto: {x, y, direzione, orientato} | null }
    this.puntatori = new Map();
    this.gesto = null;
    this.turno = 0;

    this.el.addEventListener("pointerdown", (e) => this.giu(e));
    this.el.addEventListener("pointermove", (e) => this.muovi(e));
    this.el.addEventListener("pointerup", (e) => this.su(e, false));
    this.el.addEventListener("pointercancel", (e) => this.su(e, true));
    this.el.addEventListener("wheel", (e) => this.rotella(e), { passive: false });
    this.el.addEventListener("contextmenu", (e) => e.preventDefault());
    this.el.addEventListener("keydown", (e) => {
      const m = e.target.closest?.("[data-numero]");
      if (m && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        if (!this.posa) this.eventi.alTocco([Number(m.dataset.numero)]);
      }
    });
    // Safari: il pizzico non deve ingrandire la pagina intera.
    for (const t of ["gesturestart", "gesturechange"]) this.el.addEventListener(t, (e) => e.preventDefault());
    new ResizeObserver(() => this.ridimensiona()).observe(this.el);
  }

  // ---------- tavola ----------

  async mostra(pagina) {
    this.svuota();
    const turno = this.turno;
    this.pagina = pagina;
    const v = pagina.getViewport({ scale: 1 });
    this.L = v.width;
    this.A = v.height;
    this.adatta();
    this.eventi.caricamento(true);
    const tela = document.createElement("canvas");
    try {
      const dpr = window.devicePixelRatio || 1;
      const densita = Math.min(
        this.vista.s * dpr * 1.25,
        Math.sqrt(MASSIMO_BASE / (this.L * this.A)),
        MASSIMO_LATO / Math.max(this.L, this.A),
      );
      tela.width = Math.max(1, Math.round(this.L * densita));
      tela.height = Math.max(1, Math.round(this.A * densita));
      this.compitoBase = pagina.render({ canvas: tela, viewport: pagina.getViewport({ scale: densita }) });
      await this.compitoBase.promise;
      if (turno !== this.turno) { tela.width = tela.height = 0; return; }
      this.base = { tela, densita, ox: 0, oy: 0 };
      this.strato.prepend(tela);
      this.aggiorna();
    } catch (e) {
      tela.width = tela.height = 0; // disegno annullato o fallito: su iOS la memoria va restituita subito
      if (turno !== this.turno || e?.name === "RenderingCancelledException") return;
      throw e;
    } finally {
      if (turno === this.turno) this.eventi.caricamento(false);
    }
  }

  svuota() {
    this.turno++;
    clearTimeout(this.attesaDettaglio);
    this.compitoBase?.cancel();
    this.compitoDettaglio?.cancel();
    this.compitoBase = this.compitoDettaglio = null;
    for (const d of [this.base, this.dettaglio]) this.libera(d);
    this.base = this.dettaglio = null;
    this.pagina = null;
    this.gesto = null;
    this.puntatori.clear();
    this.impostaFoto([]);
    this.impostaPosa(null);
  }

  libera(disegno) {
    if (!disegno) return;
    disegno.tela.remove();
    disegno.tela.width = disegno.tela.height = 0; // iOS rilascia la memoria solo così
  }

  programmaDettaglio() {
    clearTimeout(this.attesaDettaglio);
    this.attesaDettaglio = setTimeout(() => {
      if (this.scalaDisposta !== this.vista.s) this.disponi();
      this.disegnaDettaglio();
    }, 220);
  }

  async disegnaDettaglio() {
    if (!this.base || !this.pagina) return;
    this.compitoDettaglio?.cancel();
    this.compitoDettaglio = null;
    const { s, x, y } = this.vista;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (s * dpr <= this.base.densita * 1.05) {
      this.libera(this.dettaglio);
      this.dettaglio = null;
      return;
    }
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const l = Math.min(this.el.clientWidth, x + this.L * s) - x0;
    const a = Math.min(this.el.clientHeight, y + this.A * s) - y0;
    if (l < 1 || a < 1) return;
    const r = Math.min(dpr, Math.sqrt(MASSIMO_DETTAGLIO / (l * a)));
    const tela = document.createElement("canvas");
    tela.width = Math.ceil(l * r);
    tela.height = Math.ceil(a * r);
    const turno = this.turno;
    const compito = this.pagina.render({
      canvas: tela,
      viewport: this.pagina.getViewport({ scale: s * r, offsetX: (x - x0) * r, offsetY: (y - y0) * r }),
    });
    this.compitoDettaglio = compito;
    try {
      await compito.promise;
    } catch {
      tela.width = tela.height = 0; // annullato, o memoria insufficiente: resta il disegno d'insieme
      return;
    }
    if (turno !== this.turno || compito !== this.compitoDettaglio) { tela.width = tela.height = 0; return; }
    this.libera(this.dettaglio);
    this.dettaglio = { tela, densita: s * r, ox: (x0 - x) / s, oy: (y0 - y) / s };
    this.strato.append(tela);
    this.aggiorna(false);
  }

  // ---------- vista ----------

  scalaAdatta() {
    const l = Math.max(50, this.el.clientWidth - 2 * MARGINE);
    const a = Math.max(50, this.el.clientHeight - 2 * MARGINE);
    return Math.min(l / this.L, a / this.A);
  }

  adatta() {
    if (!this.pagina) return;
    const s = this.scalaAdatta();
    this.vista = { s, x: (this.el.clientWidth - this.L * s) / 2, y: (this.el.clientHeight - this.A * s) / 2 };
    this.adattata = true;
    this.aggiorna();
  }

  ridimensiona() {
    if (!this.pagina || !this.el.clientWidth) return;
    // Durante la posa il disegno non si sposta: il punto deve restare sotto il dito.
    if (this.adattata && !this.posa) this.adatta();
    else { this.limita(); this.aggiorna(); }
  }

  zoom(fattore, cx = this.el.clientWidth / 2, cy = this.el.clientHeight / 2) {
    if (!this.pagina) return;
    const minimo = this.scalaAdatta() * 0.8;
    const massimo = Math.max(8, minimo * 10);
    const s = Math.min(massimo, Math.max(minimo, this.vista.s * fattore));
    const k = s / this.vista.s;
    this.vista = { s, x: cx - (cx - this.vista.x) * k, y: cy - (cy - this.vista.y) * k };
    this.adattata = false;
    this.limita();
    this.aggiorna();
  }

  sposta(dx, dy) {
    this.vista.x += dx;
    this.vista.y += dy;
    this.adattata = false;
    this.limita();
    this.aggiorna();
  }

  limita() {
    const v = this.vista;
    const visibile = 80; // una parte della tavola resta sempre raggiungibile
    v.x = Math.min(this.el.clientWidth - visibile, Math.max(visibile - this.L * v.s, v.x));
    v.y = Math.min(this.el.clientHeight - visibile, Math.max(visibile - this.A * v.s, v.y));
  }

  /** Porta un punto normalizzato dentro l'area visibile, se ne è fuori. */
  mostraPunto(p) {
    if (!this.pagina) return;
    const [x, y] = this.aSchermo(p);
    const m = 70;
    const dentro = (n, max) => Math.min(Math.max(n, Math.min(m, max / 2)), Math.max(max - m, max / 2));
    const dx = dentro(x, this.el.clientWidth) - x;
    const dy = dentro(y, this.el.clientHeight) - y;
    if (dx || dy) this.sposta(dx, dy);
  }

  aSchermo(p) {
    return [this.vista.x + p.x * this.L * this.vista.s, this.vista.y + p.y * this.A * this.vista.s];
  }

  aTavola(x, y) {
    return { x: (x - this.vista.x) / (this.L * this.vista.s), y: (y - this.vista.y) / (this.A * this.vista.s) };
  }

  aggiorna(nitido = true) {
    if (!this.pagina) return;
    if (!this.inAttesa) {
      this.inAttesa = true;
      requestAnimationFrame(() => { this.inAttesa = false; this.applica(); });
    }
    if (nitido) this.programmaDettaglio();
  }

  applica() {
    if (!this.pagina) return;
    const { s, x, y } = this.vista;
    this.strato.style.setProperty("--foglio", `translate(${x}px, ${y}px)`);
    this.strato.style.setProperty("--foglio-l", `${this.L * s}px`);
    this.strato.style.setProperty("--foglio-a", `${this.A * s}px`);
    for (const d of [this.base, this.dettaglio]) {
      if (d) d.tela.style.transform = `translate(${x + d.ox * s}px, ${y + d.oy * s}px) scale(${s / d.densita})`;
    }
    for (const m of this.marcatori) {
      const [px, py] = this.aSchermo(m.foto);
      m.el.setAttribute("transform", `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
    }
    const punto = this.posa?.punto;
    if (punto && this.elPosa) {
      const [px, py] = this.aSchermo(punto);
      this.elPosa.setAttribute("transform", `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
    }
  }

  // ---------- coni ----------

  disegnaCono(padre, numero, direzione) {
    svg("path", { d: tracciatoCono(direzione), class: "cono" }, padre);
    svg("circle", { r: RAGGIO_PUNTO, class: "punto" }, padre);
    const richiamo = svg("line", { class: "richiamo", visibility: "hidden" }, padre);
    const [nx, ny] = puntoTarga(numero, direzione);
    const gruppo = svg("g", { transform: `translate(${nx} ${ny})` }, padre);
    const l = larghezzaTarga(numero);
    svg("rect", { x: -l / 2, y: -ALTEZZA_TARGA / 2, width: l, height: ALTEZZA_TARGA, class: "targa" }, gruppo);
    const t = svg("text", { x: 0, y: CORPO_NUMERO * 0.36, "font-size": CORPO_NUMERO, class: "numero" }, gruppo);
    t.textContent = String(numero);
    return { gruppo, richiamo };
  }

  /** foto: quelle della tavola mostrata. nascosta: numero da non disegnare (foto in spostamento). */
  impostaFoto(foto, nascosta = null) {
    this.foto = foto;
    this.gruppoFoto.replaceChildren();
    this.marcatori = foto.filter((f) => f.numero !== nascosta).map((f) => {
      const el = svg("g", {
        "data-testid": "marker", "data-numero": f.numero, "data-x": f.x, "data-y": f.y, "data-dir": f.direzione,
        class: "marcatore", role: "button", tabindex: "0",
        "aria-label": `Foto ${f.numero}${f.locale ? ", " + f.locale : ""}`,
      }, this.gruppoFoto);
      svg("circle", { r: RAGGIO_TOCCO, class: "area-tocco" }, el);
      const parti = this.disegnaCono(el, f.numero, f.direzione);
      const r = (f.direzione * Math.PI) / 180;
      const centro = [Math.sin(r) * LUNGHEZZA / 2, -Math.cos(r) * LUNGHEZZA / 2];
      return { el, foto: f, centro, targa: puntoTarga(f.numero, f.direzione), ...parti };
    });
    this.disponi();
    this.applica();
  }

  /** Sposta le targhe che si coprirebbero: dipende dall'ingrandimento, quindi si rifà a zoom fermo. */
  disponi() {
    if (!this.pagina || !this.marcatori.length) return;
    this.scalaDisposta = this.vista.s;
    const targhe = disponiTarghe(this.marcatori.map(({ foto: f }) => ({
      numero: f.numero, direzione: f.direzione, px: f.x * this.L * this.vista.s, py: f.y * this.A * this.vista.s,
    })));
    for (const m of this.marcatori) {
      const { x, y, richiamo } = targhe.get(m.foto.numero);
      m.targa = [x, y];
      m.gruppo.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      m.richiamo.setAttribute("visibility", richiamo ? "inherit" : "hidden");
      if (richiamo) for (const [k, v] of Object.entries({ x1: richiamo[0], y1: richiamo[1], x2: x, y2: y })) m.richiamo.setAttribute(k, v);
    }
  }

  /** posa: null = navigazione; { numero, punto } = posa attiva (punto null finché non si tocca). */
  impostaPosa(posa) {
    this.posa = posa;
    if (this.gesto && this.gesto.tipo !== "pan" && this.gesto.tipo !== "pizzico") this.gesto = null;
    this.svg.classList.toggle("in-posa", Boolean(posa));
    this.disegnaPosa();
  }

  disegnaPosa() {
    this.gruppoPosa.replaceChildren();
    this.elPosa = null;
    const punto = this.posa?.punto;
    if (!punto) return;
    const g = svg("g", { class: "anteprima" }, this.gruppoPosa);
    const [mx, my] = geometriaCono(punto.direzione).maniglia;
    svg("line", { x1: 0, y1: 0, x2: mx, y2: my, class: "asse" }, g);
    this.disegnaCono(g, this.posa.numero, punto.direzione);
    svg("rect", { x: mx - 9, y: my - 9, width: 18, height: 18, class: "maniglia", transform: `rotate(${punto.direzione} ${mx} ${my})` }, g);
    this.elPosa = g;
    this.applica();
  }

  // ---------- gesti ----------

  posizione(e) {
    const r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left - this.el.clientLeft, y: e.clientY - r.top - this.el.clientTop };
  }

  giu(e) {
    if (!this.pagina || this.puntatori.size >= 2) return;
    const p = this.posizione(e);
    try { this.el.setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ }
    this.puntatori.set(e.pointerId, p);
    if (this.puntatori.size === 2) {
      this.annullaGestoPosa();
      this.gesto = { tipo: "pizzico", ...this.pizzico() };
      return;
    }
    const sposta = e.pointerType === "mouse" && e.button !== 0;
    if (sposta) e.preventDefault();
    if (this.posa && !sposta) this.iniziaPosa(p);
    else this.gesto = { tipo: "pan", inizio: p, ultimo: p, mosso: sposta };
  }

  pizzico() {
    const [a, b] = [...this.puntatori.values()];
    return { distanza: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  muovi(e) {
    if (!this.puntatori.has(e.pointerId)) return;
    const p = this.posizione(e);
    this.puntatori.set(e.pointerId, p);
    const g = this.gesto;
    if (!g) return;
    if (g.tipo === "pizzico") {
      const n = this.pizzico();
      this.sposta(n.cx - g.cx, n.cy - g.cy);
      this.zoom(n.distanza / g.distanza, n.cx, n.cy);
      Object.assign(g, n);
    } else if (g.tipo === "pan") {
      if (!g.mosso && Math.hypot(p.x - g.inizio.x, p.y - g.inizio.y) < SOGLIA_TOCCO) return;
      g.mosso = true;
      this.sposta(p.x - g.ultimo.x, p.y - g.ultimo.y);
      g.ultimo = p;
    } else {
      this.orienta(p);
    }
  }

  su(e, annullato) {
    if (!this.puntatori.delete(e.pointerId)) return;
    const g = this.gesto;
    if (!g) return;
    if (g.tipo === "pizzico") {
      const [resta] = this.puntatori.values();
      this.gesto = resta ? { tipo: "pan", inizio: resta, ultimo: resta, mosso: true } : null;
      return;
    }
    if (g.tipo === "pan") {
      this.gesto = null;
      if (!g.mosso && !annullato) this.tocco(g);
      return;
    }
    if (annullato) { this.annullaGestoPosa(); return; }
    this.gesto = null;
    this.eventi.allaPosa({ ...this.posa.punto });
  }

  tocco({ inizio }) {
    // Vince il punto di ripresa più prossimo al dito; tra foto dello stesso punto, la targa più vicina.
    const vicini = this.marcatori.map((m) => {
      const [px, py] = this.aSchermo(m.foto);
      const dx = inizio.x - px;
      const dy = inizio.y - py;
      return {
        numero: m.foto.numero,
        punto: Math.hypot(dx, dy),
        targa: Math.hypot(dx - m.targa[0], dy - m.targa[1]),
        cono: Math.hypot(dx - m.centro[0], dy - m.centro[1]),
      };
    }).filter((v) => Math.min(v.punto, v.targa, v.cono) <= RAGGIO_TOCCO).sort((a, b) => a.punto - b.punto);
    if (!vicini.length) return;
    const stessoPunto = vicini.filter((v) => v.punto - vicini[0].punto < 1).sort((a, b) => a.targa - b.targa);
    // Dito a metà strada tra due targhe: sceglie l'utente.
    this.eventi.alTocco(stessoPunto.filter((v) => v.targa - stessoPunto[0].targa < 4).map((v) => v.numero));
  }

  iniziaPosa(p) {
    const precedente = this.posa.punto;
    if (precedente) {
      const [ax, ay] = this.aSchermo(precedente);
      const [mx, my] = geometriaCono(precedente.direzione).maniglia;
      const dalPunto = Math.hypot(p.x - ax, p.y - ay);
      const dallaManiglia = Math.hypot(p.x - ax - mx, p.y - ay - my);
      if (dallaManiglia <= RAGGIO_TOCCO + 2) {
        this.gesto = { tipo: "ruota", precedente };
        return;
      }
      if (dalPunto <= RAGGIO_TOCCO) {
        this.gesto = { tipo: "posa", precedente, inizio: p }; // stesso punto: il trascinamento lo orienta
        return;
      }
    }
    const t = this.aTavola(p.x, p.y);
    if (t.x < 0 || t.x > 1 || t.y < 0 || t.y > 1) {
      this.gesto = null;
      this.eventi.avviso("Toccare un punto dentro la tavola.");
      return;
    }
    this.gesto = { tipo: "posa", precedente, inizio: p };
    this.posa.punto = {
      x: Math.round(t.x * 1e6) / 1e6, y: Math.round(t.y * 1e6) / 1e6,
      direzione: precedente?.direzione ?? 0, orientato: precedente?.orientato ?? false,
    };
    this.disegnaPosa();
  }

  orienta(p) {
    const g = this.gesto;
    if (g.tipo === "posa" && !g.orienta) {
      if (Math.hypot(p.x - g.inizio.x, p.y - g.inizio.y) < SOGLIA_ORIENTA) return;
      g.orienta = true;
    }
    const [ax, ay] = this.aSchermo(this.posa.punto);
    if (Math.hypot(p.x - ax, p.y - ay) < 6) return;
    const direzione = normalizzaGradi((Math.atan2(p.x - ax, ay - p.y) * 180) / Math.PI);
    this.posa.punto = { ...this.posa.punto, direzione, orientato: true };
    this.disegnaPosa();
  }

  annullaGestoPosa() {
    if (this.gesto?.tipo === "posa" || this.gesto?.tipo === "ruota") {
      this.posa.punto = this.gesto.precedente || null;
      this.disegnaPosa();
    }
    this.gesto = null;
  }

  rotella(e) {
    if (!this.pagina) return;
    e.preventDefault();
    const p = this.posizione(e);
    const passo = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    this.zoom(Math.exp(-passo * (e.ctrlKey ? 0.01 : 0.0015)), p.x, p.y);
  }
}
