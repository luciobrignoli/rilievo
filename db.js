// Archivio locale in IndexedDB. Ogni modifica a un rilievo lo riporta a «Da esportare».

const NOME = "rilievo-briane";
const VERSIONE = 1;
let connessione = null;

function apri() {
  connessione ??= new Promise((ok, ko) => {
    const r = indexedDB.open(NOME, VERSIONE);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore("rilievi", { keyPath: "id" });
      db.createObjectStore("pdf", { keyPath: "id" }).createIndex("rilievo", "rilievoId");
      db.createObjectStore("tavole", { keyPath: "id" }).createIndex("rilievo", "rilievoId");
      db.createObjectStore("foto", { keyPath: "id" }).createIndex("rilievo", "rilievoId");
      db.createObjectStore("originali", { keyPath: "id" }).createIndex("rilievo", "rilievoId");
      db.createObjectStore("miniature", { keyPath: "id" }).createIndex("rilievo", "rilievoId");
      db.createObjectStore("sospesi", { keyPath: "rilievoId" });
    };
    r.onsuccess = () => {
      const db = r.result;
      const azzera = () => { connessione = null; };
      db.onversionchange = () => { db.close(); azzera(); };
      db.onclose = azzera; // Safari può chiudere l'archivio quando l'app resta a lungo in secondo piano
      ok(db);
    };
    r.onerror = () => ko(r.error);
    r.onblocked = () => ko(new Error("Archivio in uso in un'altra scheda: chiuderla e riprovare."));
  }).catch((e) => { connessione = null; throw e; });
  return connessione;
}

const attendi = (richiesta) => new Promise((ok, ko) => {
  richiesta.onsuccess = () => ok(richiesta.result);
  richiesta.onerror = () => ko(richiesta.error);
});

/**
 * Esegue il lavoro in una transazione. Se la connessione è caduta (tipico di Safari dopo una sospensione)
 * riapre l'archivio e riprova UNA volta: perciò ogni lavoro deve poter essere ripetuto senza doppioni.
 */
async function transazione(archivi, modo, lavoro) {
  try {
    return await esegui(archivi, modo, lavoro);
  } catch (e) {
    if (!["InvalidStateError", "UnknownError"].includes(e?.name)) throw e;
    const vecchia = connessione;
    connessione = null;
    vecchia?.then((db) => db.close()).catch(() => {});
    return esegui(archivi, modo, lavoro);
  }
}

async function esegui(archivi, modo, lavoro) {
  const db = await apri();
  const tx = db.transaction(archivi, modo, modo === "readwrite" ? { durability: "strict" } : undefined);
  const conclusa = new Promise((ok, ko) => {
    tx.oncomplete = ok;
    tx.onabort = () => ko(tx.error || new Error("Salvataggio interrotto."));
  });
  conclusa.catch(() => {});
  let esito;
  try {
    esito = await lavoro((nome) => tx.objectStore(nome));
  } catch (e) {
    try { tx.abort(); } catch { /* già interrotta */ }
    if (tx.error && tx.error.name !== "AbortError") throw tx.error;
    throw e;
  }
  await conclusa; // il dato è salvo solo a transazione completata
  return esito;
}

const delRilievo = (archivio, id) => attendi(archivio.index("rilievo").getAll(id));

async function toccaRilievo(archivi, id, modifiche = {}) {
  const r = await attendi(archivi("rilievi").get(id));
  if (!r) throw new Error("Rilievo non trovato.");
  Object.assign(r, modifiche, { esportato: false, revisione: r.revisione + 1, modificato: Date.now() });
  archivi("rilievi").put(r);
  return r;
}

// Alcune versioni di Safari rifiutano i Blob in IndexedDB: in quel caso si salvano i byte.
async function conBlob(blob, salva) {
  try {
    return await salva({ blob });
  } catch (e) {
    if (!["DataCloneError", "UnknownError"].includes(e?.name)) throw e;
    return salva({ byte: await blob.arrayBuffer(), tipo: blob.type });
  }
}
const comeBlob = (v) => (v ? v.blob || new Blob([v.byte], { type: v.tipo }) : null);

// ---------- rilievi ----------

export async function elencoRilievi() {
  return transazione(["rilievi", "foto"], "readonly", async (a) => {
    const rilievi = await attendi(a("rilievi").getAll());
    const conteggi = await Promise.all(rilievi.map((r) => attendi(a("foto").index("rilievo").count(r.id))));
    return rilievi.map((r, i) => ({ ...r, numeroFoto: conteggi[i] })).sort((x, y) => y.creato - x.creato);
  });
}

/** dati: commessa, edificio, data, tecnico; documenti: [{id, nome, blob}]; tavole: [{...}] */
export async function creaRilievo(id, dati, documenti, tavole) {
  return conDocumenti(documenti, (preparati) => transazione(["rilievi", "pdf", "tavole"], "readwrite", async (a) => {
    if (await attendi(a("rilievi").get(id))) return; // già salvato da un tentativo precedente
    a("rilievi").add({
      id, ...dati, creato: Date.now(), modificato: Date.now(),
      prossimoNumero: 1, revisione: 1, esportato: false, esportatoIl: null,
    });
    preparati.forEach((d, i) => a("pdf").add({ ...d, rilievoId: id, ordine: i }));
    tavole.forEach((t, i) => a("tavole").add({ ...t, rilievoId: id, ordine: i }));
  }));
}

/** Come conBlob, per più PDF insieme. */
async function conDocumenti(documenti, salva) {
  try {
    return await salva(documenti);
  } catch (e) {
    if (!["DataCloneError", "UnknownError"].includes(e?.name)) throw e;
    const preparati = [];
    for (const { blob, ...resto } of documenti) {
      preparati.push({ ...resto, byte: await blob.arrayBuffer(), tipo: "application/pdf" });
    }
    return salva(preparati);
  }
}

export async function leggiRilievo(id) {
  return transazione(["rilievi", "pdf", "tavole", "foto", "sospesi"], "readonly", async (a) => {
    const [rilievo, pdf, tavole, foto, sospeso] = await Promise.all([
      attendi(a("rilievi").get(id)), delRilievo(a("pdf"), id), delRilievo(a("tavole"), id),
      delRilievo(a("foto"), id), attendi(a("sospesi").get(id)),
    ]);
    if (!rilievo) return null;
    const perOrdine = (x, y) => x.ordine - y.ordine;
    return {
      rilievo,
      documenti: pdf.sort(perOrdine).map((p) => ({ id: p.id, nome: p.nome, blob: comeBlob(p) })),
      tavole: tavole.sort(perOrdine),
      foto: foto.sort((x, y) => x.numero - y.numero),
      sospeso: sospeso || null,
    };
  });
}

/** Rilievo con il numero di foto aggiornato, o null. */
export async function statoRilievo(id) {
  return transazione(["rilievi", "foto"], "readonly", async (a) => {
    const [r, numeroFoto] = await Promise.all([
      attendi(a("rilievi").get(id)), attendi(a("foto").index("rilievo").count(id)),
    ]);
    return r ? { ...r, numeroFoto } : null;
  });
}

/** Elimina solo se il rilievo è ancora quello mostrato nella conferma; false se nel frattempo è cambiato. */
export async function eliminaRilievo(id, revisione) {
  const figli = ["pdf", "tavole", "foto", "originali", "miniature"];
  return transazione(["rilievi", "sospesi", ...figli], "readwrite", async (a) => {
    const r = await attendi(a("rilievi").get(id));
    if (r && r.revisione !== revisione) return false;
    for (const nome of figli) {
      for (const chiave of await attendi(a(nome).index("rilievo").getAllKeys(id))) a(nome).delete(chiave);
    }
    a("sospesi").delete(id);
    a("rilievi").delete(id);
    return true;
  });
}

/** Segna «Esportato» solo se dopo la preparazione del pacchetto non è cambiato nulla. */
export async function segnaEsportato(id, revisione) {
  return transazione(["rilievi"], "readwrite", async (a) => {
    const r = await attendi(a("rilievi").get(id));
    if (!r || r.revisione !== revisione) return false;
    a("rilievi").put({ ...r, esportato: true, esportatoIl: Date.now() });
    return true;
  });
}

/** Cambia i dati del rilievo e aggiunge eventuali PDF in coda a quelli presenti. */
export async function aggiornaRilievo(id, dati, documenti, tavole) {
  return conDocumenti(documenti, (preparati) => transazione(["rilievi", "pdf", "tavole"], "readwrite", async (a) => {
    const [pdf, presenti] = await Promise.all([delRilievo(a("pdf"), id), delRilievo(a("tavole"), id)]);
    const dopo = (voci) => Math.max(-1, ...voci.map((v) => v.ordine)) + 1;
    if (!preparati.some((d) => pdf.some((p) => p.id === d.id))) { // altrimenti già salvati da un tentativo precedente
      preparati.forEach((d, i) => a("pdf").add({ ...d, rilievoId: id, ordine: dopo(pdf) + i }));
      tavole.forEach((t, i) => a("tavole").add({ ...t, rilievoId: id, ordine: dopo(presenti) + i }));
    }
    return toccaRilievo(a, id, dati);
  }));
}

export async function rinominaTavola(rilievoId, tavolaId, nome) {
  return transazione(["rilievi", "tavole"], "readwrite", async (a) => {
    const t = await attendi(a("tavole").get(tavolaId));
    a("tavole").put({ ...t, nome });
    return toccaRilievo(a, rilievoId);
  });
}

// ---------- foto ----------

/** Salva l'originale e assegna il numero nella stessa transazione. L'id nasce prima: ripetere non crea doppioni. */
export async function aggiungiFoto(rilievoId, id, dati, blob) {
  return conBlob(blob, (contenuto) =>
    transazione(["rilievi", "foto", "originali", "sospesi"], "readwrite", async (a) => {
      const r = await attendi(a("rilievi").get(rilievoId));
      if (!r) throw new Error("Rilievo non trovato.");
      const presente = await attendi(a("foto").get(id));
      if (presente) return { foto: presente, rilievo: r }; // già salvata da un tentativo precedente
      const foto = { id, rilievoId, numero: r.prossimoNumero, ...dati };
      const rilievo = await toccaRilievo(a, rilievoId, { prossimoNumero: r.prossimoNumero + 1 });
      a("originali").add({ id, rilievoId, ...contenuto });
      a("foto").add(foto);
      a("sospesi").delete(rilievoId);
      return { foto, rilievo };
    }));
}

export async function sostituisciFoto(rilievoId, id, dati, blob) {
  return conBlob(blob, (contenuto) =>
    transazione(["rilievi", "foto", "originali", "miniature", "sospesi"], "readwrite", async (a) => {
      const f = await attendi(a("foto").get(id));
      if (!f) throw new Error("Foto non trovata.");
      const foto = { ...f, ...dati };
      a("foto").put(foto);
      a("originali").put({ id, rilievoId, ...contenuto });
      a("miniature").delete(id);
      a("sospesi").delete(rilievoId);
      return { foto, rilievo: await toccaRilievo(a, rilievoId) };
    }));
}

export async function modificaFoto(rilievoId, id, modifiche) {
  return transazione(["rilievi", "foto"], "readwrite", async (a) => {
    const f = await attendi(a("foto").get(id));
    if (!f) throw new Error("Foto non trovata.");
    const foto = { ...f, ...modifiche };
    a("foto").put(foto);
    return { foto, rilievo: await toccaRilievo(a, rilievoId) };
  });
}

export async function eliminaFoto(rilievoId, id) {
  return transazione(["rilievi", "foto", "originali", "miniature"], "readwrite", async (a) => {
    for (const nome of ["foto", "originali", "miniature"]) a(nome).delete(id);
    return toccaRilievo(a, rilievoId);
  });
}

export async function leggiOriginale(id) {
  return comeBlob(await transazione(["originali"], "readonly", (a) => attendi(a("originali").get(id))));
}

export async function leggiMiniatura(id) {
  return comeBlob(await transazione(["miniature"], "readonly", (a) => attendi(a("miniature").get(id))));
}

/** Salva la miniatura solo se nel frattempo la foto non è stata rifatta o eliminata. */
export async function salvaMiniatura({ id, rilievoId, salvataIl }, blob) {
  return conBlob(blob, (contenuto) =>
    transazione(["foto", "miniature"], "readwrite", async (a) => {
      const f = await attendi(a("foto").get(id));
      if (f?.salvataIl === salvataIl) a("miniature").put({ id, rilievoId, ...contenuto });
    }));
}

export async function leggiDocumento(id) {
  return comeBlob(await transazione(["pdf"], "readonly", (a) => attendi(a("pdf").get(id))));
}

// ---------- scatto in sospeso ----------

export const scriviSospeso = (s) =>
  transazione(["sospesi"], "readwrite", async (a) => { a("sospesi").put(s); });

export const togliSospeso = (rilievoId) =>
  transazione(["sospesi"], "readwrite", async (a) => { a("sospesi").delete(rilievoId); });

export const elencoSospesi = () =>
  transazione(["sospesi"], "readonly", (a) => attendi(a("sospesi").getAll()));
