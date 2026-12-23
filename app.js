// Regia dell'app: schermate, navigazione, posa, foto, esportazione, stato offline.
import * as db from "./db.js";
import { Planimetria } from "./plan.js";
import { apriPdf, leggiPagine, messaggioErrorePdf } from "./documenti.js";
import { preparaPacchetto } from "./export.js";
import { dialogo, chiudiDialogo, conferma, chiediTesto, avviso } from "./ui.js";
import {
  nuovoId, dataLocale, dataLeggibile, isoConOffset, senzaEstensione, dimensioneLeggibile,
  tipoImmagine, creaMiniatura, erroreDiSpazio,
} from "./util.js";

const $ = (id) => document.getElementById(id);
const el = (nome, classe, testo) => {
  const e = document.createElement(nome);
  if (classe) e.className = classe;
  if (testo !== undefined) e.textContent = testo;
  return e;
};
const pulsante = (testo, classe, azione) => {
  const b = el("button", classe, testo);
  b.type = "button";
  b.addEventListener("click", azione);
  return b;
};

// Rilievo aperto: { rilievo, documenti, tavole, foto }
let aperto = null;
let tavola = null;
// Posa in corso: { tipo: "nuova" | "rifai" | "sposta", fotoId, punto, ripresa }
let posa = null;
let fotoInScheda = null;
let salvataggioInCorso = false;

function segnalaErrore(e, contesto) {
  console.warn(contesto, e);
  if (erroreDiSpazio(e)) {
    dialogo({
      titolo: "Spazio esaurito",
      testo: `${contesto} Il telefono non ha più spazio per l’app. Esportare i rilievi, eliminare quelli già consegnati e riprovare.`,
      pulsanti: [{ testo: "Ho capito", valore: true, classe: "primario" }],
    });
  } else {
    avviso(`${contesto} ${e?.message || ""}`.trim(), 7000);
  }
}

// ---------- navigazione ----------
// #nuovo | #r/<id> | #r/<id>/foto | #r/<id>/scheda/<idFoto> | #r/<id>/esporta

const VISTE = ["elenco", "nuovo", "plan", "foto", "scheda", "esporta"];
let turnoRotta = 0;

function mostraVista(nome) {
  for (const v of VISTE) $(`vista-${v}`).hidden = v !== nome;
}

const paginaBase = () => location.href.split("#")[0];

/** Apre una rotta; history.state.da ricorda la schermata di provenienza. */
function vai(rotta, sostituisci = false) {
  if (location.hash !== rotta) {
    if (sostituisci) history.replaceState(history.state, "", paginaBase() + rotta);
    else history.pushState({ da: location.hash }, "", paginaBase() + rotta);
  }
  return instrada();
}

/** Torna alla schermata precedente se è una di quelle previste, altrimenti apre la prima. */
function indietro(...previste) {
  if (previste.includes(history.state?.da)) history.back();
  else vai(previste[0], true);
}

const rottaRilievo = () => `#r/${aperto.rilievo.id}`;

async function instrada() {
  const turno = ++turnoRotta;
  chiudiDialogo();
  const [sezione, id, parte, idFoto] = location.hash.slice(1).split("/");
  const arrivo = sezione === "r" && id ? parte || "plan" : sezione;
  if (arrivo !== "plan") await abbandonaPosa();
  if (arrivo !== "esporta") esportazione.lascia();
  if (arrivo !== "scheda") lasciaScheda();
  try {
    if (sezione === "r" && id) {
      if (aperto?.rilievo.id !== id && !await apriRilievo(id)) {
        avviso("Rilievo non trovato su questo telefono.");
        return vai("", true);
      }
      if (turno !== turnoRotta) return;
      if (parte === "foto") return mostraFoto();
      if (parte === "scheda") {
        const f = aperto.foto.find((x) => x.id === idFoto);
        return f ? mostraScheda(f) : vai(rottaRilievo(), true);
      }
      if (parte === "esporta") return esportazione.mostra();
      return mostraPlan();
    }
    chiudiRilievo();
    if (sezione === "nuovo") return mostraNuovo();
    await mostraElenco();
  } catch (e) {
    segnalaErrore(e, "Apertura non riuscita.");
    if (sezione) vai("", true);
    else mostraVista("elenco");
  }
}

window.addEventListener("popstate", () => {
  // Dalla planimetria il tasto indietro del telefono porta sempre all'elenco, anche se la cronologia
  // contiene schermate intermedie dello stesso rilievo.
  if (!$("vista-plan").hidden && location.hash.startsWith("#r/")) vai("", true);
  else instrada();
});
for (const b of document.querySelectorAll("[data-indietro]")) {
  b.addEventListener("click", () => indietro(aperto ? rottaRilievo() : ""));
}

// ---------- elenco dei rilievi ----------

async function mostraElenco() {
  mostraVista("elenco");
  if (ricaricaInAttesa) return location.reload();
  let rilievi;
  let sospesi;
  try {
    [rilievi, sospesi] = await Promise.all([db.elencoRilievi(), db.elencoSospesi()]);
  } catch (e) {
    console.warn("Archivio non disponibile", e);
    $("elenco-vuoto").textContent = "L’archivio del browser non è disponibile: qui i rilievi non si possono salvare. Aprire l’app in una finestra normale, non privata.";
    $("elenco-vuoto").hidden = false;
    $("btn-nuovo").disabled = true;
    return;
  }
  $("elenco").replaceChildren(...rilievi.map((r) => {
    const li = el("li");
    const apri = pulsante(undefined, "apri-rilievo", () => vai(`#r/${r.id}`));
    const stato = el("span", r.esportato ? "stato fatto" : "stato", r.esportato ? "Esportato" : "Da esportare");
    stato.dataset.testid = "stato-rilievo";
    apri.append(
      el("strong", "", r.edificio),
      el("span", "", [r.commessa && `Commessa ${r.commessa}`, dataLeggibile(r.data)].filter(Boolean).join(" · ")),
      el("span", "", r.numeroFoto === 1 ? "1 foto" : `${r.numeroFoto} foto`),
      stato,
    );
    const elimina = pulsante("Elimina", "elimina-rilievo", () => eliminaRilievo(r));
    elimina.dataset.testid = "elimina-rilievo";
    elimina.setAttribute("aria-label", `Elimina il rilievo ${r.edificio}`);
    li.append(apri, elimina);
    return li;
  }));
  $("elenco-vuoto").hidden = rilievi.length > 0;
  $("righe-sospesi").replaceChildren(...sospesi.flatMap((s) => {
    const r = rilievi.find((x) => x.id === s.rilievoId);
    if (!r) return [];
    const riga = el("div", "fascia");
    riga.append(el("span", "", `${r.edificio}: uno scatto è rimasto in sospeso.`),
      pulsante("Riprendi scatto", "secondario", () => vai(`#r/${r.id}`)));
    return [riga];
  }));
  aggiornaSpazio();
}

async function eliminaRilievo(r) {
  const avvertenza = r.numeroFoto && !r.esportato ? "ATTENZIONE: contiene foto non esportate. " : "";
  const quante = r.numeroFoto === 1 ? "1 foto" : `${r.numeroFoto} foto`;
  if (!await conferma(`Eliminare «${r.edificio}»?`,
    `${avvertenza}Planimetrie e ${quante} verranno tolte da questo telefono. L’operazione non si può annullare.`, "Elimina")) return;
  try {
    await db.eliminaRilievo(r.id);
    await mostraElenco();
  } catch (e) {
    segnalaErrore(e, "Eliminazione non riuscita.");
  }
}

async function aggiornaSpazio() {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    const protetta = await navigator.storage.persisted?.();
    $("spazio").textContent = `Spazio occupato: ${dimensioneLeggibile(usage)} su ${dimensioneLeggibile(quota)} disponibili.` +
      (protetta ? " Memoria protetta." : "");
  } catch {
    $("spazio").textContent = "Spazio occupato: dato non fornito dal browser.";
  }
}

async function chiediPersistenza() {
  try {
    if (!await navigator.storage.persisted()) await navigator.storage.persist();
  } catch { /* funzione assente o negata: l'app funziona comunque */ }
}

// ---------- nuovo rilievo ----------

const CHIAVE_TECNICO = "rilievo-briane-tecnico";
let pdfScelti = []; // { id, nome, blob, tavole: [{ id, pdfId, nome, pagina, ... }] }
let letturaPdf = Promise.resolve();
let turnoNuovo = 0;

function mostraNuovo() {
  turnoNuovo++;
  $("modulo-nuovo").reset();
  $("n-data").value = dataLocale();
  try { $("n-tecnico").value = localStorage.getItem(CHIAVE_TECNICO) || ""; } catch { /* memoria negata */ }
  pdfScelti = [];
  letturaPdf = Promise.resolve();
  erroreNuovo("");
  $("n-lettura").hidden = true;
  disegnaPdfScelti();
  mostraVista("nuovo");
}

function erroreNuovo(testo) {
  $("n-errore").textContent = testo;
  $("n-errore").hidden = !testo;
}

function disegnaPdfScelti() {
  $("n-tavole").replaceChildren(...pdfScelti.map((p) => {
    const blocco = el("div", "pdf-scelto");
    blocco.append(el("p", "", p.nome));
    p.tavole.forEach((t, i) => {
      const campo = el("label", "campo");
      const input = el("input");
      input.type = "text";
      input.maxLength = 120;
      input.value = t.nome;
      input.addEventListener("input", () => { t.nome = input.value; });
      campo.append(el("span", "", p.tavole.length > 1 ? `Nome della tavola, pagina ${i + 1}` : "Nome della tavola"), input);
      blocco.append(campo);
    });
    blocco.append(pulsante("Togli questo PDF", "secondario", () => {
      pdfScelti = pdfScelti.filter((x) => x !== p);
      disegnaPdfScelti();
    }));
    return blocco;
  }));
}

$("n-pdf").addEventListener("change", (e) => {
  const file = [...e.target.files];
  e.target.value = "";
  if (!file.length) return;
  const turno = turnoNuovo;
  erroreNuovo("");
  $("n-lettura").hidden = false;
  letturaPdf = letturaPdf.then(async () => {
    const errori = [];
    for (const f of file) {
      try {
        const pagine = await leggiPagine(f);
        if (turno !== turnoNuovo) return;
        const id = nuovoId();
        const nome = senzaEstensione(f.name) || "Planimetria";
        pdfScelti.push({
          id, nome: f.name, blob: f,
          tavole: pagine.map((p) => ({
            id: nuovoId(), pdfId: id, nome: pagine.length > 1 ? `${nome} – p. ${p.pagina}` : nome, ...p,
          })),
        });
      } catch (err) {
        console.warn("PDF non letto", err);
        errori.push(`«${f.name}» ${messaggioErrorePdf(err)}.`);
      }
    }
    if (turno !== turnoNuovo) return;
    $("n-lettura").hidden = true;
    disegnaPdfScelti();
    if (errori.length) erroreNuovo(errori.join(" "));
  });
});

$("modulo-nuovo").addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("btn-crea").disabled) return;
  $("btn-crea").disabled = true;
  try {
    await letturaPdf;
    const dati = {
      commessa: $("n-commessa").value.trim(),
      edificio: $("n-edificio").value.trim(),
      data: $("n-data").value || dataLocale(),
      tecnico: $("n-tecnico").value.trim(),
    };
    const mancano = [];
    if (!dati.edificio) mancano.push("il nome dell’edificio");
    if (!pdfScelti.length) mancano.push("almeno un PDF della planimetria");
    if (mancano.length) {
      // Se un PDF è stato rifiutato, il motivo resta leggibile.
      const motivo = !pdfScelti.length && $("n-errore").textContent.startsWith("«") ? $("n-errore").textContent + " " : "";
      erroreNuovo(`${motivo}Manca ${mancano.join(" e ")}.`);
      if (!dati.edificio) $("n-edificio").focus();
      return;
    }
    try { localStorage.setItem(CHIAVE_TECNICO, dati.tecnico); } catch { /* memoria negata */ }
    const id = nuovoId();
    await db.creaRilievo(id, dati,
      pdfScelti.map(({ id: pdfId, nome, blob }) => ({ id: pdfId, nome, blob })),
      pdfScelti.flatMap((p) => p.tavole.map((t) => ({ ...t, nome: t.nome.trim() || `${senzaEstensione(p.nome)} – p. ${t.pagina}` }))));
    chiediPersistenza();
    vai(`#r/${id}`, true);
  } catch (err) {
    segnalaErrore(err, "Il rilievo non è stato creato.");
  } finally {
    $("btn-crea").disabled = false;
  }
});

$("btn-nuovo").addEventListener("click", () => vai("#nuovo"));

// ---------- rilievo aperto ----------

async function apriRilievo(id) {
  chiudiRilievo();
  const dati = await db.leggiRilievo(id);
  if (!dati) return false;
  aperto = dati;
  chiediPersistenza();
  const s = dati.sospeso;
  const fotoSospesa = s?.fotoId ? dati.foto.find((f) => f.id === s.fotoId) : null;
  if (s && dati.tavole.some((t) => t.id === s.tavolaId) && (s.tipo !== "rifai" || fotoSospesa)) {
    tavola = dati.tavole.find((t) => t.id === s.tavolaId);
    posa = {
      tipo: s.tipo, fotoId: s.fotoId || null, ripresa: true,
      punto: { x: s.x, y: s.y, direzione: s.direzione, orientato: true },
    };
  } else {
    let ultima = null;
    try { ultima = sessionStorage.getItem(`tavola-${id}`); } catch { /* memoria negata */ }
    tavola = dati.tavole.find((t) => t.id === ultima) || dati.tavole[0];
  }
  return true;
}

function chiudiRilievo() {
  plan.svuota();
  documentoAperto?.chiudi();
  documentoAperto = null;
  tavolaMostrata = null;
  aperto = tavola = posa = null;
}

const plan = new Planimetria($("plan"), {
  alTocco: toccoMarcatori,
  allaPosa: posaCambiata,
  avviso,
  caricamento: (si) => { $("p-caricamento").hidden = !si; },
});
let documentoAperto = null; // { pdfId, doc, chiudi }
let tavolaMostrata = null;

function aggiornaTestata() {
  const { rilievo, foto, tavole } = aperto;
  $("p-edificio").textContent = rilievo.edificio;
  $("p-commessa").textContent = [rilievo.commessa && `Commessa ${rilievo.commessa}`, dataLeggibile(rilievo.data)].filter(Boolean).join(" · ");
  $("p-tavola").replaceChildren(...tavole.map((t) => {
    const n = foto.filter((f) => f.tavolaId === t.id).length;
    const o = el("option", "", n ? `${t.nome} (${n} foto)` : t.nome);
    o.value = t.id;
    return o;
  }));
  $("p-tavola").value = tavola.id;
  $("btn-foto").textContent = `Foto (${foto.length})`;
  const daEsportare = foto.length > 0 && !rilievo.esportato;
  $("p-avviso").hidden = !daEsportare;
  $("p-avviso").textContent = rilievo.esportatoIl
    ? "Modifiche non ancora esportate."
    : foto.length === 1 ? "1 foto non esportata: è solo su questo telefono." : `${foto.length} foto non esportate: sono solo su questo telefono.`;
}

function aggiornaPlan() {
  if (!aperto) return;
  aggiornaTestata();
  const inMovimento = posa && posa.tipo !== "nuova" ? aperto.foto.find((f) => f.id === posa.fotoId) : null;
  plan.impostaFoto(aperto.foto.filter((f) => f.tavolaId === tavola.id), inMovimento?.numero ?? null);
  plan.impostaPosa(posa ? { numero: inMovimento?.numero ?? aperto.rilievo.prossimoNumero, punto: posa.punto } : null);
  aggiornaBarraPosa();
}

async function mostraPlan() {
  mostraVista("plan");
  aggiornaPlan();
  if (tavolaMostrata === tavola.id) return plan.ridimensiona();
  const richiesta = tavola;
  tavolaMostrata = richiesta.id;
  try { sessionStorage.setItem(`tavola-${aperto.rilievo.id}`, richiesta.id); } catch { /* memoria negata */ }
  $("p-caricamento").hidden = false;
  try {
    if (documentoAperto?.pdfId !== richiesta.pdfId) {
      plan.svuota();
      documentoAperto?.chiudi();
      documentoAperto = null;
      const d = await apriPdf(aperto.documenti.find((x) => x.id === richiesta.pdfId).blob);
      if (tavolaMostrata !== richiesta.id) return d.chiudi();
      documentoAperto = { pdfId: richiesta.pdfId, ...d };
    }
    const pagina = await documentoAperto.doc.getPage(richiesta.pagina);
    if (tavolaMostrata !== richiesta.id) return;
    const disegno = plan.mostra(pagina);
    aggiornaPlan(); // i coni compaiono subito, anche mentre la tavola si disegna
    if (posa?.punto) plan.mostraPunto(posa.punto);
    await disegno;
  } catch (e) {
    if (tavolaMostrata !== richiesta.id) return;
    tavolaMostrata = null;
    $("p-caricamento").hidden = true;
    segnalaErrore(e, "La tavola non si apre.");
  }
}

$("btn-elenco").addEventListener("click", () => indietro(""));
$("btn-foto").addEventListener("click", () => vai(`${rottaRilievo()}/foto`));
$("btn-esporta").addEventListener("click", () => {
  if (!aperto.foto.length) return avviso("Nessuna foto da esportare.");
  vai(`${rottaRilievo()}/esporta`);
});
$("btn-piu").addEventListener("click", () => plan.zoom(1.6));
$("btn-meno").addEventListener("click", () => plan.zoom(1 / 1.6));
$("btn-adatta").addEventListener("click", () => plan.adatta());
$("p-tavola").addEventListener("change", (e) => {
  tavola = aperto.tavole.find((t) => t.id === e.target.value);
  mostraPlan();
});
$("btn-rinomina").addEventListener("click", async () => {
  const t = tavola;
  const id = aperto.rilievo.id;
  const nome = await chiediTesto("Rinomina la tavola", "Nome", t.nome);
  if (!nome || nome === t.nome) return;
  try {
    const rilievo = await db.rinominaTavola(id, t.id, nome);
    if (aperto?.rilievo.id !== id) return;
    t.nome = nome;
    aperto.rilievo = rilievo;
    aggiornaTestata();
  } catch (e) {
    segnalaErrore(e, "Nome non salvato.");
  }
});

async function toccoMarcatori(numeri) {
  let numero = numeri[0];
  if (numeri.length > 1) {
    numero = await dialogo({
      titolo: "Quale foto aprire?",
      pulsanti: [...numeri].sort((a, b) => a - b).map((n) => {
        const f = aperto.foto.find((x) => x.numero === n);
        return { testo: f.locale ? `${n} · ${f.locale}` : `Foto ${n}`, valore: n };
      }).concat({ testo: "Annulla", valore: null }),
    });
  }
  const f = aperto?.foto.find((x) => x.numero === numero);
  if (f) vai(`${rottaRilievo()}/scheda/${f.id}`);
}

// ---------- posa ----------

function aggiornaBarraPosa() {
  $("barra-plan").hidden = Boolean(posa);
  $("barra-posa").hidden = !posa;
  $("p-tavola").disabled = Boolean(posa);
  $("btn-rinomina").disabled = Boolean(posa);
  if (!posa) return;
  const { tipo, punto, ripresa } = posa;
  const sposta = tipo === "sposta";
  const numero = tipo === "nuova" ? null : aperto.foto.find((f) => f.id === posa.fotoId)?.numero;
  $("btn-scatta").hidden = sposta;
  $("btn-galleria").hidden = sposta;
  $("btn-salva-posa").hidden = !sposta;
  $("btn-scatta").textContent = ripresa ? "Riprendi scatto" : "Scatta";
  for (const id of ["btn-scatta", "btn-galleria", "btn-salva-posa"]) $(id).disabled = !punto || salvataggioInCorso;
  $("btn-annulla-posa").disabled = salvataggioInCorso;
  let testo;
  if (salvataggioInCorso) testo = "Salvataggio della foto…";
  else if (ripresa) testo = numero ? `La foto ${numero} era da rifare: lo scatto è rimasto in sospeso.` : "Uno scatto è rimasto in sospeso in questo punto.";
  else if (!punto) testo = "Toccare il punto di ripresa e, senza staccare il dito, trascinare verso ciò che si fotografa.";
  else if (!punto.orientato) testo = "Trascina per orientare: il cono ora punta verso l’alto della tavola.";
  else if (sposta) testo = `Foto ${numero}: toccare un altro punto per spostarla, trascinare per ruotarla.`;
  else testo = "Per correggere, toccare un altro punto o trascinare il quadrato.";
  $("posa-testo").textContent = testo;
  $("posa-testo").classList.toggle("attenzione", Boolean(punto && !punto.orientato && !salvataggioInCorso));
}

/** Scrive lo scatto in sospeso: se il telefono ricarica la pagina durante lo scatto, il punto non si perde. */
function salvaSospeso() {
  if (!posa?.punto || posa.tipo === "sposta") return Promise.resolve();
  const { x, y, direzione } = posa.punto;
  return db.scriviSospeso({
    rilievoId: aperto.rilievo.id, tipo: posa.tipo, fotoId: posa.fotoId, tavolaId: tavola.id, x, y, direzione, creato: Date.now(),
  }).catch((e) => segnalaErrore(e, "Il punto non è stato memorizzato."));
}

async function posaCambiata(punto) {
  if (!posa) return;
  posa.punto = punto;
  posa.ripresa = false;
  aggiornaBarraPosa();
  if (posa.tipo === "sposta") return;
  // «Scatta» si attiva solo quando il punto è già al sicuro in archivio.
  const corrente = posa;
  $("btn-scatta").disabled = $("btn-galleria").disabled = true;
  await salvaSospeso();
  if (posa === corrente) aggiornaBarraPosa();
}

function iniziaPosa(nuova) {
  posa = { fotoId: null, punto: null, ripresa: false, ...nuova };
}

async function abbandonaPosa() {
  if (!posa || salvataggioInCorso) return;
  const conSospeso = posa.tipo !== "sposta";
  const id = aperto?.rilievo.id;
  posa = null;
  if (conSospeso && id) await db.togliSospeso(id).catch((e) => console.warn("Scatto in sospeso non rimosso", e));
}

$("btn-aggiungi").addEventListener("click", () => {
  iniziaPosa({ tipo: "nuova" });
  aggiornaPlan();
});
$("btn-annulla-posa").addEventListener("click", async () => {
  await abbandonaPosa();
  aggiornaPlan();
});
$("btn-salva-posa").addEventListener("click", async () => {
  const { fotoId, punto } = posa;
  if (await modificaFoto(fotoId, { x: punto.x, y: punto.y, direzione: punto.direzione })) {
    posa = null;
    aggiornaPlan();
    avviso("Posizione salvata.");
  }
});

// ---------- scatto e salvataggio ----------

// Le due caselle si aprono in modo sincrono: serve il gesto dell'utente.
$("btn-scatta").addEventListener("click", () => $("input-camera").click());
$("btn-galleria").addEventListener("click", () => $("input-galleria").click());

for (const id of ["input-camera", "input-galleria"]) {
  $(id).addEventListener("change", (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) riceviFoto(file, id === "input-galleria");
  });
}

async function riceviFoto(file, dallaGalleria) {
  if (salvataggioInCorso) return;
  if (!posa?.punto || posa.tipo === "sposta") return avviso("Indicare prima il punto di ripresa sulla tavola.");
  const { tipo, fotoId, punto } = posa;
  const rilievoId = aperto.rilievo.id;
  // Dalla galleria vale la data del file, se plausibile; dalla fotocamera vale adesso.
  const adesso = new Date();
  const delFile = new Date(file.lastModified || 0);
  const quando = dallaGalleria && delFile.getFullYear() > 2000 && delFile < adesso ? delFile : adesso;
  const scattataIl = isoConOffset(quando);

  salvataggioInCorso = true;
  aggiornaBarraPosa();
  let esito = null;
  try {
    while (!esito) {
      try {
        if (!file.size || !await tipoImmagine(file)) {
          avviso("Il file ricevuto non è una foto leggibile: riprovare.", 7000);
          return;
        }
        esito = tipo === "rifai"
          ? await db.sostituisciFoto(rilievoId, fotoId, { scattataIl }, file)
          : await db.aggiungiFoto(rilievoId, nuovoId(), {
            tavolaId: tavola.id, x: punto.x, y: punto.y, direzione: punto.direzione,
            locale: "", categoria: "", nota: "", scattataIl,
          }, file);
      } catch (e) {
        if (!await fotoNonSalvata(e, file)) return;
      }
    }
  } finally {
    salvataggioInCorso = false;
    if (!esito) aggiornaBarraPosa();
  }
  posa = null;
  aperto.rilievo = esito.rilievo;
  aperto.foto = [...aperto.foto.filter((f) => f.id !== esito.foto.id), esito.foto].sort((a, b) => a.numero - b.numero);
  vai(`${rottaRilievo()}/scheda/${esito.foto.id}`);
}

/** La foto esiste solo in memoria: si può riprovare o salvarla fuori dall'app. true = riprova. */
async function fotoNonSalvata(errore, file) {
  console.warn("Foto non salvata", errore);
  const spazio = erroreDiSpazio(errore);
  for (;;) {
    const scelta = await dialogo({
      titolo: "Foto NON salvata",
      testo: spazio
        ? "Spazio esaurito: il telefono non ha più posto per l’app. Liberare spazio e riprovare, oppure scaricare la foto per non perderla."
        : `Il salvataggio non è riuscito (${errore?.message || "errore sconosciuto"}). Riprovare, oppure scaricare la foto per non perderla.`,
      pulsanti: [
        { testo: "Rinuncia", valore: "no" },
        { testo: "Scarica la foto", valore: "scarica" },
        { testo: "Riprova", valore: "si", classe: "primario largo" },
      ],
    });
    if (scelta === "si") return true;
    if (scelta !== "scarica") return false;
    await scaricaFile(file.name || "foto.jpg", file).catch((e) => avviso(`Scaricamento non riuscito. ${e.message}`));
  }
}

async function modificaFoto(id, modifiche) {
  const rilievoId = aperto.rilievo.id;
  try {
    const { foto, rilievo } = await db.modificaFoto(rilievoId, id, modifiche);
    if (aperto?.rilievo.id === rilievoId) {
      aperto.rilievo = rilievo;
      const presente = aperto.foto.find((f) => f.id === id);
      if (presente) Object.assign(presente, foto);
    }
    return true;
  } catch (e) {
    segnalaErrore(e, "Modifica NON salvata.");
    return false;
  }
}

// ---------- miniature ----------

const miniatureInCorso = new Map();

/** Restituisce la miniatura, creandola la prima volta; null se il formato non si può mostrare. */
function miniatura(foto) {
  const chiave = `${foto.id}|${foto.scattataIl}`;
  if (!miniatureInCorso.has(chiave)) {
    const lavoro = (async () => {
      const pronta = await db.leggiMiniatura(foto.id);
      if (pronta) return pronta;
      const originale = await db.leggiOriginale(foto.id);
      const nuova = originale && await creaMiniatura(originale);
      if (nuova) await db.salvaMiniatura(foto.rilievoId, foto.id, nuova).catch((e) => console.warn("Miniatura non salvata", e));
      return nuova;
    })().finally(() => miniatureInCorso.delete(chiave));
    miniatureInCorso.set(chiave, lavoro);
  }
  return miniatureInCorso.get(chiave);
}

// ---------- scheda della foto ----------

let urlScheda = null;

function lasciaScheda() {
  fotoInScheda = null;
  if (urlScheda) URL.revokeObjectURL(urlScheda);
  urlScheda = null;
  $("s-miniatura").removeAttribute("src");
}

async function mostraScheda(foto) {
  lasciaScheda();
  fotoInScheda = foto;
  $("s-titolo").textContent = `Foto ${foto.numero}`;
  $("s-salvata").textContent = "Foto salvata";
  $("s-locale").value = foto.locale;
  $("s-categoria").value = foto.categoria;
  $("s-nota").value = foto.nota;
  $("s-miniatura").hidden = true;
  $("s-miniatura").alt = `Foto ${foto.numero}`;
  $("s-senza").hidden = false;
  $("s-senza").textContent = "Preparazione dell’anteprima…";
  mostraVista("scheda");
  $("vista-scheda").querySelector(".corpo").scrollTop = 0;
  disegnaSuggerimenti();
  const m = await miniatura(foto).catch(() => null);
  if (fotoInScheda !== foto) return;
  if (m) {
    urlScheda = URL.createObjectURL(m);
    $("s-miniatura").src = urlScheda;
    $("s-miniatura").hidden = false;
    $("s-senza").hidden = true;
  } else {
    $("s-senza").textContent = "Anteprima non disponibile per questo formato. La foto è salvata.";
  }
}

function disegnaSuggerimenti() {
  const scritto = $("s-locale").value.trim().toLocaleLowerCase("it");
  const usati = [];
  for (const f of [...aperto.foto].reverse()) {
    if (f !== fotoInScheda && f.locale && !usati.includes(f.locale)) usati.push(f.locale);
  }
  const adatti = usati.filter((l) => {
    const q = l.toLocaleLowerCase("it");
    return q !== scritto && q.includes(scritto);
  }).slice(0, 6);
  $("s-suggerimenti").replaceChildren(...adatti.map((l) => pulsante(l, "secondario", () => {
    $("s-locale").value = l;
    salvaCampo("locale", l);
    disegnaSuggerimenti();
  })));
}

async function salvaCampo(campo, valore) {
  const foto = fotoInScheda;
  if (!foto) return;
  $("s-salvata").textContent = "Salvataggio…";
  const riuscito = await modificaFoto(foto.id, { [campo]: valore });
  if (fotoInScheda === foto) $("s-salvata").textContent = riuscito ? "Salvata" : "NON salvata";
}

// Si salva a ogni battuta: le transazioni si accodano nell'ordine giusto.
$("s-locale").addEventListener("input", (e) => { salvaCampo("locale", e.target.value); disegnaSuggerimenti(); });
$("s-categoria").addEventListener("change", (e) => salvaCampo("categoria", e.target.value));
$("s-nota").addEventListener("input", (e) => salvaCampo("nota", e.target.value));
$("s-locale").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); });

const chiudiScheda = () => indietro(rottaRilievo(), `${rottaRilievo()}/foto`);
$("btn-chiudi-scheda").addEventListener("click", chiudiScheda);

function vaiAllaTavolaDi(foto) {
  tavola = aperto.tavole.find((t) => t.id === foto.tavolaId);
  vai(rottaRilievo(), true);
}

function scattaDaScheda(tipo) {
  const f = fotoInScheda;
  tavola = aperto.tavole.find((t) => t.id === f.tavolaId);
  iniziaPosa({
    tipo, fotoId: tipo === "rifai" ? f.id : null,
    punto: { x: f.x, y: f.y, direzione: f.direzione, orientato: true },
  });
  // La scrittura parte prima dell'apertura della fotocamera, che deve restare nel gesto dell'utente.
  salvaSospeso();
  $("input-camera").click();
  vai(rottaRilievo(), true);
}
$("btn-ancora").addEventListener("click", () => scattaDaScheda("nuova"));
$("btn-rifai").addEventListener("click", () => scattaDaScheda("rifai"));

$("btn-sposta").addEventListener("click", () => {
  const f = fotoInScheda;
  iniziaPosa({ tipo: "sposta", fotoId: f.id, punto: { x: f.x, y: f.y, direzione: f.direzione, orientato: true } });
  vaiAllaTavolaDi(f);
});

$("btn-elimina-foto").addEventListener("click", async () => {
  const f = fotoInScheda;
  if (!await conferma(`Eliminare la foto ${f.numero}?`,
    "La foto verrà tolta da questo telefono. L’operazione non si può annullare e il numero non sarà riusato.", "Elimina")) return;
  try {
    const rilievo = await db.eliminaFoto(aperto.rilievo.id, f.id);
    aperto.rilievo = rilievo;
    aperto.foto = aperto.foto.filter((x) => x.id !== f.id);
    chiudiScheda();
  } catch (e) {
    segnalaErrore(e, "Foto non eliminata.");
  }
});

// ---------- elenco delle foto ----------

let urlElenco = [];
let osservatore = null;
let filtroTavola = "";

function mostraFoto() {
  mostraVista("foto");
  const tutte = el("option", "", "Tutte le tavole");
  tutte.value = "";
  $("f-filtro").replaceChildren(tutte, ...aperto.tavole.map((t) => {
    const o = el("option", "", t.nome);
    o.value = t.id;
    return o;
  }));
  if (!aperto.tavole.some((t) => t.id === filtroTavola)) filtroTavola = "";
  $("f-filtro").value = filtroTavola;
  disegnaFoto();
}

function disegnaFoto() {
  osservatore?.disconnect();
  urlElenco.forEach((u) => URL.revokeObjectURL(u));
  urlElenco = [];
  const foto = aperto.foto.filter((f) => !filtroTavola || f.tavolaId === filtroTavola);
  $("f-titolo").textContent = `Foto (${foto.length})`;
  $("f-vuoto").hidden = foto.length > 0;
  const perRiquadro = new Map();
  // Le miniature si caricano solo quando stanno per comparire.
  const miei = urlElenco;
  osservatore = new IntersectionObserver((voci, oss) => {
    for (const v of voci) {
      if (!v.isIntersecting) continue;
      oss.unobserve(v.target);
      miniatura(perRiquadro.get(v.target)).catch(() => null).then((m) => {
        if (miei !== urlElenco) return;
        if (!m) { v.target.textContent = "Anteprima non disponibile"; return; }
        const img = el("img");
        img.alt = "";
        img.src = URL.createObjectURL(m);
        miei.push(img.src);
        v.target.replaceChildren(img);
      });
    }
  }, { rootMargin: "200px" });
  $("f-elenco").replaceChildren(...foto.map((f) => {
    const li = el("li");
    const b = pulsante(undefined, "", () => vai(`${rottaRilievo()}/scheda/${f.id}`));
    const riquadro = el("span", "riquadro");
    perRiquadro.set(riquadro, f);
    osservatore.observe(riquadro);
    const didascalia = el("span", "didascalia");
    didascalia.append(el("strong", "", String(f.numero)), [f.locale, f.categoria].filter(Boolean).map((t) => ` · ${t}`).join(""));
    b.append(riquadro, didascalia);
    li.append(b);
    return li;
  }));
}

$("f-filtro").addEventListener("change", (e) => {
  filtroTavola = e.target.value;
  disegnaFoto();
});

// ---------- esportazione ----------

const esportazione = {
  turno: 0,
  pacchetto: null,
  file: null,
  url: null,

  lascia() {
    this.turno++;
    this.pacchetto = this.file = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  },

  async mostra() {
    this.lascia();
    const turno = this.turno;
    for (const id of ["btn-riprova", "btn-scarica", "btn-condividi", "e-esito", "e-ripiego", "e-nota"]) $(id).hidden = true;
    $("e-nome").textContent = "";
    $("e-avanzamento").hidden = false;
    $("e-avanzamento").value = 0;
    $("e-testo").textContent = "Preparazione del pacchetto…";
    mostraVista("esporta");
    try {
      const p = await preparaPacchetto(aperto.rilievo.id, (quota, testo) => {
        if (turno !== this.turno) return;
        $("e-avanzamento").value = quota;
        $("e-testo").textContent = testo;
      });
      if (turno !== this.turno) return;
      this.pacchetto = p;
      this.file = new File([p.blob], p.nome, { type: "application/zip" });
      $("e-testo").textContent = `Pacchetto pronto (${dimensioneLeggibile(p.blob.size)}).`;
      $("e-nome").textContent = p.nome;
      if (p.ripieghi.length) {
        $("e-ripiego").textContent = `Planimetria con i coni resa come immagine, perché il PDF non è modificabile: ${p.ripieghi.join(", ")}. L’originale è incluso intatto.`;
        $("e-ripiego").hidden = false;
      }
      const condivisibile = this.condivisibile();
      $("btn-condividi").hidden = !condivisibile;
      $("btn-scarica").hidden = false;
      $("btn-scarica").className = condivisibile ? "secondario" : "primario";
      if (!condivisibile) {
        $("e-nota").textContent = "Questo browser non condivide direttamente i file ZIP: scaricare il pacchetto, poi inviarlo dall’app dei file.";
        $("e-nota").hidden = false;
      }
    } catch (e) {
      if (turno !== this.turno) return;
      $("e-avanzamento").hidden = true;
      $("e-testo").textContent = "Pacchetto non preparato.";
      $("btn-riprova").hidden = false;
      segnalaErrore(e, "Esportazione non riuscita.");
    }
  },

  condivisibile() {
    try {
      return Boolean(navigator.share && navigator.canShare?.({ files: [this.file] }));
    } catch {
      return false;
    }
  },
};

$("btn-condividi").addEventListener("click", async () => {
  try {
    await navigator.share({ files: [esportazione.file], title: esportazione.pacchetto.nome });
    $("e-esito").hidden = false;
  } catch (e) {
    if (e?.name !== "AbortError") avviso("Condivisione non riuscita: usare «Scarica».");
  }
});

$("btn-scarica").addEventListener("click", async () => {
  const { nome, blob } = esportazione.pacchetto;
  try {
    if (await scaricaFile(nome, blob, (url) => { esportazione.url = url; })) $("e-esito").hidden = false;
  } catch (e) {
    avviso(`Scaricamento non riuscito. ${e?.message || ""}`, 7000);
  }
});
$("btn-riprova").addEventListener("click", () => esportazione.mostra());
$("btn-esito-no").addEventListener("click", () => {
  $("e-esito").hidden = true;
  avviso("Il rilievo resta «Da esportare».");
});
$("btn-esito-si").addEventListener("click", async () => {
  const id = aperto.rilievo.id;
  try {
    if (await db.segnaEsportato(id, esportazione.pacchetto.revisione)) {
      aperto.rilievo = { ...aperto.rilievo, esportato: true, esportatoIl: Date.now() };
      avviso("Rilievo segnato come «Esportato».");
      indietro(rottaRilievo());
    } else {
      avviso("Il rilievo è cambiato dopo la preparazione del pacchetto: esportarlo di nuovo.", 7000);
    }
  } catch (e) {
    segnalaErrore(e, "Stato non salvato.");
  }
});

/** true se lo scaricamento è partito; false se l'utente ha rifiutato. */
async function scaricaFile(nome, blob, conUrl) {
  if (scaricaInAnteprima) {
    try {
      const esito = await scaricaInAnteprima.save({ filename: nome, data: blob });
      return esito !== false && esito !== null;
    } catch (e) {
      if (e?.name === "AbortError") return false;
      throw new Error(e?.message || "Salvataggio rifiutato.");
    }
  }
  const url = URL.createObjectURL(blob);
  if (conUrl) conUrl(url); // si revoca lasciando la schermata: i file grandi richiedono tempo
  else setTimeout(() => URL.revokeObjectURL(url), 120000);
  const a = el("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  return true;
}

// ---------- anteprima dentro claude.ai ----------

let scaricaInAnteprima = null;
const inAnteprima = typeof window.claude?.use === "function";
if (inAnteprima) {
  $("riga-anteprima").hidden = false;
  // L'app non aspetta: finché la risposta non arriva vale lo scaricamento normale.
  (async () => {
    try { scaricaInAnteprima = await window.claude.use("downloads") || null; } catch { /* non concesso */ }
  })();
}

// ---------- uso offline e aggiornamenti ----------

let ricaricaInAttesa = false;
let aggiornamentoChiesto = false;

function statoOffline(testo, pronto = false) {
  $("offline-stato").textContent = testo;
  $("offline-segno").classList.toggle("pronto", pronto);
}

function chiediStato(sw) {
  return new Promise((ok, ko) => {
    const canale = new MessageChannel();
    canale.port1.onmessage = (e) => ok(e.data);
    setTimeout(() => ko(new Error("Nessuna risposta")), 60000);
    sw.postMessage({ tipo: "stato" }, [canale.port2]);
  });
}

async function verificaOffline(reg) {
  try {
    const { completo } = await chiediStato(reg.active);
    if (completo && navigator.serviceWorker.controller) statoOffline("Pronta per l’uso offline", true);
    else statoOffline("Non ancora pronta per l’uso offline: riaprire l’app con la rete attiva.");
  } catch {
    statoOffline("Uso offline non verificato: riaprire l’app con la rete attiva.");
  }
}

async function avviaServiceWorker() {
  if (inAnteprima) return statoOffline("Uso offline non disponibile in anteprima.");
  try {
    if (!("serviceWorker" in navigator)) throw new Error("service worker assente");
    const sw = navigator.serviceWorker;
    const avevaControllo = Boolean(sw.controller);
    sw.addEventListener("controllerchange", () => {
      if (aggiornamentoChiesto) location.reload();
      // Aggiornata da un'altra scheda: si ricarica al ritorno all'elenco, mai durante un rilievo.
      else if (avevaControllo) ricaricaInAttesa = true;
    });
    statoOffline("Preparazione per l’uso offline…");
    const reg = await sw.register("sw.js", { updateViaCache: "none" });
    const segnalaNuova = () => { $("riga-aggiornamento").hidden = !(reg.waiting && reg.active); };
    const segui = (nuovo) => nuovo?.addEventListener("statechange", () => {
      if (nuovo.state === "installed") segnalaNuova();
      if (nuovo.state === "redundant" && !reg.active) {
        statoOffline("Non ancora pronta per l’uso offline: riaprire l’app con la rete attiva.");
      }
    });
    segui(reg.installing);
    reg.addEventListener("updatefound", () => segui(reg.installing));
    segnalaNuova();
    $("btn-aggiorna").addEventListener("click", () => {
      aggiornamentoChiesto = true;
      reg.waiting?.postMessage({ tipo: "attiva" });
    });
    // Un'app installata può restare aperta per giorni: si ricontrolla quando torna in primo piano.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reg.update().catch(() => {});
    });
    await sw.ready;
    if (!sw.controller) {
      await Promise.race([
        new Promise((ok) => sw.addEventListener("controllerchange", ok, { once: true })),
        new Promise((ok) => setTimeout(ok, 5000)),
      ]);
    }
    await verificaOffline(reg);
  } catch (e) {
    console.warn("Service worker non disponibile", e);
    statoOffline("Uso offline non disponibile in questo browser.");
  }
}

// ---------- avvio ----------

// Al riavvio si riparte dalla planimetria: scheda, elenco foto ed esportazione si riaprono da lì.
const rottaIniziale = location.hash.match(/^(#r\/[^/]+)\//);
vai(rottaIniziale ? rottaIniziale[1] : location.hash, true);
avviaServiceWorker();
