// Dialogo interno e avvisi brevi. I testi passano sempre da textContent.

const dialogoEl = document.getElementById("dialogo");
let chiusura = null; // funzione che chiude il dialogo aperto
let obbligato = null; // promessa del dialogo che ammette solo una scelta esplicita

/**
 * pulsanti: [{ testo, valore, testid?, classe? }]; contenuto: nodo facoltativo.
 * obbligatorio: niente Esc, tasto indietro o sostituzione da parte di altri dialoghi.
 * Restituisce il valore scelto, oppure null se il dialogo viene chiuso.
 */
export async function dialogo({ titolo, testo = "", contenuto = null, pulsanti, obbligatorio = false }) {
  while (obbligato) await obbligato;
  chiudiDialogo();
  const scelta = new Promise((ok) => {
    const h = document.createElement("h2");
    h.id = "dialogo-titolo";
    h.textContent = titolo;
    const parti = [h];
    if (testo) {
      const p = document.createElement("p");
      p.textContent = testo;
      parti.push(p);
    }
    if (contenuto) parti.push(contenuto);
    const riga = document.createElement("div");
    riga.className = "dialogo-pulsanti";
    chiusura = (valore) => {
      chiusura = obbligato = null;
      dialogoEl.close();
      ok(valore);
    };
    for (const { testo: etichetta, valore, testid, classe = "secondario" } of pulsanti) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = classe;
      b.textContent = etichetta;
      if (testid) b.dataset.testid = testid;
      b.addEventListener("click", () => chiusura?.(valore));
      riga.append(b);
    }
    parti.push(riga);
    dialogoEl.replaceChildren(...parti);
    dialogoEl.showModal();
  });
  if (obbligatorio) obbligato = scelta;
  return scelta;
}

/** Chiude il dialogo aperto senza scelta; non ha effetto su quelli obbligatori. */
export function chiudiDialogo() {
  if (!obbligato) chiusura?.(null);
}

dialogoEl.addEventListener("cancel", (e) => {
  e.preventDefault();
  chiudiDialogo();
});
// Chrome può chiudere il dialogo al secondo Esc o Indietro ignorando preventDefault: se serve una scelta si riapre.
dialogoEl.addEventListener("close", () => {
  if (!chiusura || dialogoEl.open) return;
  if (obbligato) dialogoEl.showModal();
  else chiudiDialogo();
});

export async function conferma(titolo, testo, siTesto, { noTesto = "Annulla", classe = "primario" } = {}) {
  return (await dialogo({
    titolo, testo,
    pulsanti: [
      { testo: noTesto, valore: false, testid: "conferma-no" },
      { testo: siTesto, valore: true, testid: "conferma-si", classe },
    ],
  })) === true;
}

export async function chiediTesto(titolo, etichetta, valore) {
  const l = document.createElement("label");
  l.className = "campo";
  const s = document.createElement("span");
  s.textContent = etichetta;
  const i = document.createElement("input");
  i.type = "text";
  i.maxLength = 120;
  i.value = valore;
  i.autocomplete = "off";
  l.append(s, i);
  i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); chiusura?.(true); } });
  const esito = await dialogo({
    titolo, contenuto: l,
    pulsanti: [
      { testo: "Annulla", valore: false },
      { testo: "Salva", valore: true, classe: "primario" },
    ],
  });
  return esito ? i.value.trim() : null;
}

const avvisoEl = document.getElementById("avviso-breve");
let attesa = 0;

export function avviso(testo, durata = 4000) {
  avvisoEl.textContent = testo;
  avvisoEl.hidden = false;
  clearTimeout(attesa);
  attesa = setTimeout(() => { avvisoEl.hidden = true; }, durata);
}
