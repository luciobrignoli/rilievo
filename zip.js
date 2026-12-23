// Scrittura di archivi ZIP senza compressione (STORE), nomi in UTF-8.
// L'archivio è un Blob composto da parti: le foto non vengono mai tenute tutte in memoria.

const TABELLA = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  TABELLA[n] = c >>> 0;
}

const BLOCCO = 4 * 1024 * 1024;
const LIMITE = 0xffffffff;

async function crc32(blob) {
  let c = 0xffffffff;
  for (let da = 0; da < blob.size; da += BLOCCO) {
    const b = new Uint8Array(await blob.slice(da, da + BLOCCO).arrayBuffer());
    for (let i = 0; i < b.length; i++) c = TABELLA[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function dataDos(d) {
  const anno = Math.max(1980, d.getFullYear());
  return {
    ora: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    giorno: ((anno - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

// Campi comuni all'intestazione locale e a quella centrale (dalla versione minima alla lunghezza del nome).
function campiComuni(vista, pos, voce) {
  vista.setUint16(pos, 20, true);
  vista.setUint16(pos + 2, 0x0800, true); // nome in UTF-8
  vista.setUint16(pos + 4, 0, true); // nessuna compressione
  vista.setUint16(pos + 6, voce.ora, true);
  vista.setUint16(pos + 8, voce.giorno, true);
  vista.setUint32(pos + 10, voce.crc, true);
  vista.setUint32(pos + 14, voce.dimensione, true);
  vista.setUint32(pos + 18, voce.dimensione, true);
  vista.setUint16(pos + 22, voce.nome.length, true);
}

/**
 * voci: [{ nome, blob, data?, rileggi? }]; rileggi() riprende il Blob dall'archivio se non è più leggibile.
 * avanzamento(fatti, totale) è facoltativo.
 * Restituisce un Blob application/zip.
 */
export async function creaZip(voci, avanzamento) {
  if (voci.length > 65535) throw new Error("Troppi file per un solo pacchetto.");
  const parti = [];
  const centrali = [];
  const codifica = new TextEncoder();
  let posizione = 0;

  for (let i = 0; i < voci.length; i++) {
    const { nome, data = new Date(), rileggi } = voci[i];
    let { blob } = voci[i];
    let crc;
    try {
      crc = await crc32(blob);
    } catch (e) {
      blob = rileggi && await rileggi();
      if (!blob) throw e;
      crc = await crc32(blob);
    }
    const voce = {
      nome: codifica.encode(nome),
      dimensione: blob.size,
      crc,
      ...dataDos(data),
    };
    const locale = new Uint8Array(30 + voce.nome.length);
    const v = new DataView(locale.buffer);
    v.setUint32(0, 0x04034b50, true);
    campiComuni(v, 4, voce);
    locale.set(voce.nome, 30);

    const centrale = new Uint8Array(46 + voce.nome.length);
    const c = new DataView(centrale.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    campiComuni(c, 6, voce);
    c.setUint32(42, posizione, true);
    centrale.set(voce.nome, 46);

    parti.push(locale, blob);
    centrali.push(centrale);
    posizione += locale.length + blob.size;
    if (posizione > LIMITE) throw new Error("Il pacchetto supera 4 GB.");
    avanzamento?.(i + 1, voci.length);
  }

  const lunghezzaCentrale = centrali.reduce((s, c) => s + c.length, 0);
  if (posizione + lunghezzaCentrale > LIMITE) {
    throw new Error("Il pacchetto supera 4 GB.");
  }
  const coda = new DataView(new ArrayBuffer(22));
  coda.setUint32(0, 0x06054b50, true);
  coda.setUint16(8, voci.length, true);
  coda.setUint16(10, voci.length, true);
  coda.setUint32(12, lunghezzaCentrale, true);
  coda.setUint32(16, posizione, true);
  return new Blob([...parti, ...centrali, coda.buffer], { type: "application/zip" });
}
