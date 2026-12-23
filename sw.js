// Service worker: precache completo, risposta prima dalla cache, aggiornamento solo su richiesta.
// Il blocco GENERATO è scritto da build/gen-sw.mjs: non modificarlo a mano.
/* GENERATO: inizio */
const VERSIONE = "59a30d793499";
const ELENCO = [
  ["app.js","25c05f856d3a"],
  ["cono.js","b5b718c76dd7"],
  ["db.js","af9d7f20352a"],
  ["documenti.js","7d1e7c8052bf"],
  ["export.js","b17998bf5542"],
  ["icons/apple-touch-icon.png","55ae2304ab7e"],
  ["icons/icon-192.png","98e170e5c1fe"],
  ["icons/icon-512.png","102ff2e3226a"],
  ["icons/icon-maskable-512.png","5a43655ce312"],
  ["icons/logo.svg","20bc9d30c72e"],
  ["index.html","ffa3768f0f95"],
  ["manifest.webmanifest","a94c1224a8d2"],
  ["plan.js","e90ef03b6f21"],
  ["style.css","4d75c9071f6c"],
  ["ui.js","65ddf4cc26db"],
  ["util.js","8f95434e60bc"],
  ["vendor/pdf-lib/pdf-lib.esm.min.js","a4eb247afbb2"],
  ["vendor/pdfjs/cmaps/78-EUC-H.bcmap","d92a261336dc"],
  ["vendor/pdfjs/cmaps/78-EUC-V.bcmap","61670bebc4e4"],
  ["vendor/pdfjs/cmaps/78-H.bcmap","ece6415b853d"],
  ["vendor/pdfjs/cmaps/78-RKSJ-H.bcmap","696b1f973c97"],
  ["vendor/pdfjs/cmaps/78-RKSJ-V.bcmap","53cb6d560ab3"],
  ["vendor/pdfjs/cmaps/78-V.bcmap","289000f02fd3"],
  ["vendor/pdfjs/cmaps/78ms-RKSJ-H.bcmap","a2442595218f"],
  ["vendor/pdfjs/cmaps/78ms-RKSJ-V.bcmap","f8ddceba96bf"],
  ["vendor/pdfjs/cmaps/83pv-RKSJ-H.bcmap","44040051ec81"],
  ["vendor/pdfjs/cmaps/90ms-RKSJ-H.bcmap","c13e043e85ff"],
  ["vendor/pdfjs/cmaps/90ms-RKSJ-V.bcmap","499bb916ce1a"],
  ["vendor/pdfjs/cmaps/90msp-RKSJ-H.bcmap","7b8b3b8bbf82"],
  ["vendor/pdfjs/cmaps/90msp-RKSJ-V.bcmap","6296c2b5c07d"],
  ["vendor/pdfjs/cmaps/90pv-RKSJ-H.bcmap","fb5103f03d3a"],
  ["vendor/pdfjs/cmaps/90pv-RKSJ-V.bcmap","7bcb5ad2ba55"],
  ["vendor/pdfjs/cmaps/Add-H.bcmap","a2ffab28b990"],
  ["vendor/pdfjs/cmaps/Add-RKSJ-H.bcmap","b29f4b52e246"],
  ["vendor/pdfjs/cmaps/Add-RKSJ-V.bcmap","2aa2232c283a"],
  ["vendor/pdfjs/cmaps/Add-V.bcmap","25125d3b1be6"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-0.bcmap","8c65be9d51a9"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-1.bcmap","73152bc1a59c"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-2.bcmap","a1b8d353bdef"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-3.bcmap","2ffc0c75c79f"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-4.bcmap","98a1f470c878"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-5.bcmap","ddd6e29955eb"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-6.bcmap","317bb2db71e0"],
  ["vendor/pdfjs/cmaps/Adobe-CNS1-UCS2.bcmap","e665837f2197"],
  ["vendor/pdfjs/cmaps/Adobe-GB1-0.bcmap","8b81cce8a11d"],
  ["vendor/pdfjs/cmaps/Adobe-GB1-1.bcmap","042698308178"],
  ["vendor/pdfjs/cmaps/Adobe-GB1-2.bcmap","e67b37a83b16"],
  ["vendor/pdfjs/cmaps/Adobe-GB1-3.bcmap","aa299afc3e12"],
  ["vendor/pdfjs/cmaps/Adobe-GB1-4.bcmap","8fbd7d74c2dd"],
  ["vendor/pdfjs/cmaps/Adobe-GB1-5.bcmap","c22cb2fcff24"],
  ["vendor/pdfjs/cmaps/Adobe-GB1-UCS2.bcmap","20507620260c"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-0.bcmap","464f08905236"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-1.bcmap","4c8238487221"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-2.bcmap","7810fb808e36"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-3.bcmap","84deb1828711"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-4.bcmap","3f8a4f974919"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-5.bcmap","1d3ce4ff28d9"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-6.bcmap","5609797b9401"],
  ["vendor/pdfjs/cmaps/Adobe-Japan1-UCS2.bcmap","66c5d0dc4964"],
  ["vendor/pdfjs/cmaps/Adobe-Korea1-0.bcmap","dfb8c3874f0e"],
  ["vendor/pdfjs/cmaps/Adobe-Korea1-1.bcmap","62f277b7b1c4"],
  ["vendor/pdfjs/cmaps/Adobe-Korea1-2.bcmap","1d77068af462"],
  ["vendor/pdfjs/cmaps/Adobe-Korea1-UCS2.bcmap","857b723088be"],
  ["vendor/pdfjs/cmaps/B5-H.bcmap","718ad0ffbef4"],
  ["vendor/pdfjs/cmaps/B5-V.bcmap","b5c373835174"],
  ["vendor/pdfjs/cmaps/B5pc-H.bcmap","bab6028aead1"],
  ["vendor/pdfjs/cmaps/B5pc-V.bcmap","41543142b976"],
  ["vendor/pdfjs/cmaps/CNS-EUC-H.bcmap","e8f89cd61e64"],
  ["vendor/pdfjs/cmaps/CNS-EUC-V.bcmap","cae422bec2ac"],
  ["vendor/pdfjs/cmaps/CNS1-H.bcmap","e8487971ab20"],
  ["vendor/pdfjs/cmaps/CNS1-V.bcmap","42df8076aaa7"],
  ["vendor/pdfjs/cmaps/CNS2-H.bcmap","bc6024d274d4"],
  ["vendor/pdfjs/cmaps/CNS2-V.bcmap","2e4f70a8afd2"],
  ["vendor/pdfjs/cmaps/ETHK-B5-H.bcmap","d2f10fa51933"],
  ["vendor/pdfjs/cmaps/ETHK-B5-V.bcmap","1fea3fd0d9f0"],
  ["vendor/pdfjs/cmaps/ETen-B5-H.bcmap","87ee6b3f5bfd"],
  ["vendor/pdfjs/cmaps/ETen-B5-V.bcmap","47dc0d2c21e3"],
  ["vendor/pdfjs/cmaps/ETenms-B5-H.bcmap","d5f5a73da417"],
  ["vendor/pdfjs/cmaps/ETenms-B5-V.bcmap","18252fca90f4"],
  ["vendor/pdfjs/cmaps/EUC-H.bcmap","f9939cd57fcc"],
  ["vendor/pdfjs/cmaps/EUC-V.bcmap","1283a50a7065"],
  ["vendor/pdfjs/cmaps/Ext-H.bcmap","4000ed4e61a1"],
  ["vendor/pdfjs/cmaps/Ext-RKSJ-H.bcmap","e0d2f0df3376"],
  ["vendor/pdfjs/cmaps/Ext-RKSJ-V.bcmap","f617a22b6d67"],
  ["vendor/pdfjs/cmaps/Ext-V.bcmap","c2087fb845a9"],
  ["vendor/pdfjs/cmaps/GB-EUC-H.bcmap","928bad06fd84"],
  ["vendor/pdfjs/cmaps/GB-EUC-V.bcmap","a9ad88ac2479"],
  ["vendor/pdfjs/cmaps/GB-H.bcmap","1018c777a891"],
  ["vendor/pdfjs/cmaps/GB-V.bcmap","0b96789143c0"],
  ["vendor/pdfjs/cmaps/GBK-EUC-H.bcmap","2103fed28650"],
  ["vendor/pdfjs/cmaps/GBK-EUC-V.bcmap","a7fd35dd14d9"],
  ["vendor/pdfjs/cmaps/GBK2K-H.bcmap","3d919ae72af1"],
  ["vendor/pdfjs/cmaps/GBK2K-V.bcmap","b927fdfd595c"],
  ["vendor/pdfjs/cmaps/GBKp-EUC-H.bcmap","d15ebd8e81fb"],
  ["vendor/pdfjs/cmaps/GBKp-EUC-V.bcmap","fdc736d46e64"],
  ["vendor/pdfjs/cmaps/GBT-EUC-H.bcmap","dc5f44e48a39"],
  ["vendor/pdfjs/cmaps/GBT-EUC-V.bcmap","a1ad24e63653"],
  ["vendor/pdfjs/cmaps/GBT-H.bcmap","8afda745a505"],
  ["vendor/pdfjs/cmaps/GBT-V.bcmap","cdc2ec5c3c7c"],
  ["vendor/pdfjs/cmaps/GBTpc-EUC-H.bcmap","7b23e2f7bfdb"],
  ["vendor/pdfjs/cmaps/GBTpc-EUC-V.bcmap","d7a1b13ead9a"],
  ["vendor/pdfjs/cmaps/GBpc-EUC-H.bcmap","3c4a4eb82f05"],
  ["vendor/pdfjs/cmaps/GBpc-EUC-V.bcmap","215bdfa28427"],
  ["vendor/pdfjs/cmaps/H.bcmap","a0233e21047e"],
  ["vendor/pdfjs/cmaps/HKdla-B5-H.bcmap","5242bce18fb1"],
  ["vendor/pdfjs/cmaps/HKdla-B5-V.bcmap","2e0537f786c0"],
  ["vendor/pdfjs/cmaps/HKdlb-B5-H.bcmap","fdc8159984bf"],
  ["vendor/pdfjs/cmaps/HKdlb-B5-V.bcmap","b249eb9dcb91"],
  ["vendor/pdfjs/cmaps/HKgccs-B5-H.bcmap","ab64c7fc5e9b"],
  ["vendor/pdfjs/cmaps/HKgccs-B5-V.bcmap","02ebdf7cdffb"],
  ["vendor/pdfjs/cmaps/HKm314-B5-H.bcmap","bfd8bbde6b36"],
  ["vendor/pdfjs/cmaps/HKm314-B5-V.bcmap","2a64a815cfb6"],
  ["vendor/pdfjs/cmaps/HKm471-B5-H.bcmap","49d7c0377588"],
  ["vendor/pdfjs/cmaps/HKm471-B5-V.bcmap","be24c109e78a"],
  ["vendor/pdfjs/cmaps/HKscs-B5-H.bcmap","08599378f41d"],
  ["vendor/pdfjs/cmaps/HKscs-B5-V.bcmap","d073542b7dad"],
  ["vendor/pdfjs/cmaps/Hankaku.bcmap","b454701f7aec"],
  ["vendor/pdfjs/cmaps/Hiragana.bcmap","2ed669394756"],
  ["vendor/pdfjs/cmaps/KSC-EUC-H.bcmap","6784e16dbc58"],
  ["vendor/pdfjs/cmaps/KSC-EUC-V.bcmap","fdb36bad85e9"],
  ["vendor/pdfjs/cmaps/KSC-H.bcmap","c1f6d61f1d33"],
  ["vendor/pdfjs/cmaps/KSC-Johab-H.bcmap","939993d213f6"],
  ["vendor/pdfjs/cmaps/KSC-Johab-V.bcmap","5d61967aac0e"],
  ["vendor/pdfjs/cmaps/KSC-V.bcmap","d7da5afd9f1f"],
  ["vendor/pdfjs/cmaps/KSCms-UHC-H.bcmap","5b70d8f6a4fa"],
  ["vendor/pdfjs/cmaps/KSCms-UHC-HW-H.bcmap","a5e6ba22aceb"],
  ["vendor/pdfjs/cmaps/KSCms-UHC-HW-V.bcmap","890332a6a268"],
  ["vendor/pdfjs/cmaps/KSCms-UHC-V.bcmap","1631b531c9a4"],
  ["vendor/pdfjs/cmaps/KSCpc-EUC-H.bcmap","709480682c55"],
  ["vendor/pdfjs/cmaps/KSCpc-EUC-V.bcmap","031707887d6f"],
  ["vendor/pdfjs/cmaps/Katakana.bcmap","3b6ca6642fbf"],
  ["vendor/pdfjs/cmaps/NWP-H.bcmap","286c6c9e335d"],
  ["vendor/pdfjs/cmaps/NWP-V.bcmap","3a75fb7b59ad"],
  ["vendor/pdfjs/cmaps/RKSJ-H.bcmap","a70de61a22a8"],
  ["vendor/pdfjs/cmaps/RKSJ-V.bcmap","68c1a6450647"],
  ["vendor/pdfjs/cmaps/Roman.bcmap","1c6b3ef9d9e5"],
  ["vendor/pdfjs/cmaps/UniCNS-UCS2-H.bcmap","779428116752"],
  ["vendor/pdfjs/cmaps/UniCNS-UCS2-V.bcmap","1e5cc184b850"],
  ["vendor/pdfjs/cmaps/UniCNS-UTF16-H.bcmap","32ff139b3c7b"],
  ["vendor/pdfjs/cmaps/UniCNS-UTF16-V.bcmap","278eb1e68d1a"],
  ["vendor/pdfjs/cmaps/UniCNS-UTF32-H.bcmap","bf26eb67fe19"],
  ["vendor/pdfjs/cmaps/UniCNS-UTF32-V.bcmap","f7da3caf83ce"],
  ["vendor/pdfjs/cmaps/UniCNS-UTF8-H.bcmap","2f2a742bcd1a"],
  ["vendor/pdfjs/cmaps/UniCNS-UTF8-V.bcmap","b7c3f10780a8"],
  ["vendor/pdfjs/cmaps/UniGB-UCS2-H.bcmap","9201569b402e"],
  ["vendor/pdfjs/cmaps/UniGB-UCS2-V.bcmap","f10282335e4d"],
  ["vendor/pdfjs/cmaps/UniGB-UTF16-H.bcmap","386fd3958124"],
  ["vendor/pdfjs/cmaps/UniGB-UTF16-V.bcmap","0473cfbba612"],
  ["vendor/pdfjs/cmaps/UniGB-UTF32-H.bcmap","f48a145dc4e3"],
  ["vendor/pdfjs/cmaps/UniGB-UTF32-V.bcmap","106acc49b711"],
  ["vendor/pdfjs/cmaps/UniGB-UTF8-H.bcmap","f217b439c80e"],
  ["vendor/pdfjs/cmaps/UniGB-UTF8-V.bcmap","a64df9476328"],
  ["vendor/pdfjs/cmaps/UniJIS-UCS2-H.bcmap","ad2352f40870"],
  ["vendor/pdfjs/cmaps/UniJIS-UCS2-HW-H.bcmap","16e87edca954"],
  ["vendor/pdfjs/cmaps/UniJIS-UCS2-HW-V.bcmap","1973457e2c01"],
  ["vendor/pdfjs/cmaps/UniJIS-UCS2-V.bcmap","42a133d8e2ce"],
  ["vendor/pdfjs/cmaps/UniJIS-UTF16-H.bcmap","f6a89c568897"],
  ["vendor/pdfjs/cmaps/UniJIS-UTF16-V.bcmap","c67126fc7c73"],
  ["vendor/pdfjs/cmaps/UniJIS-UTF32-H.bcmap","96195950ce0f"],
  ["vendor/pdfjs/cmaps/UniJIS-UTF32-V.bcmap","ed4dafda402b"],
  ["vendor/pdfjs/cmaps/UniJIS-UTF8-H.bcmap","798fb0bf06ab"],
  ["vendor/pdfjs/cmaps/UniJIS-UTF8-V.bcmap","1021611424f9"],
  ["vendor/pdfjs/cmaps/UniJIS2004-UTF16-H.bcmap","710a32d7cb43"],
  ["vendor/pdfjs/cmaps/UniJIS2004-UTF16-V.bcmap","3b149aff5c57"],
  ["vendor/pdfjs/cmaps/UniJIS2004-UTF32-H.bcmap","8d2658e18741"],
  ["vendor/pdfjs/cmaps/UniJIS2004-UTF32-V.bcmap","6dd475782f28"],
  ["vendor/pdfjs/cmaps/UniJIS2004-UTF8-H.bcmap","691c614ce432"],
  ["vendor/pdfjs/cmaps/UniJIS2004-UTF8-V.bcmap","40a8c7ea2d46"],
  ["vendor/pdfjs/cmaps/UniJISPro-UCS2-HW-V.bcmap","6826f94d789d"],
  ["vendor/pdfjs/cmaps/UniJISPro-UCS2-V.bcmap","493de9fd1a08"],
  ["vendor/pdfjs/cmaps/UniJISPro-UTF8-V.bcmap","6181d382cf73"],
  ["vendor/pdfjs/cmaps/UniJISX0213-UTF32-H.bcmap","692044e1fb33"],
  ["vendor/pdfjs/cmaps/UniJISX0213-UTF32-V.bcmap","dd54e16ca7bf"],
  ["vendor/pdfjs/cmaps/UniJISX02132004-UTF32-H.bcmap","f80ea5a989be"],
  ["vendor/pdfjs/cmaps/UniJISX02132004-UTF32-V.bcmap","94c22bd99e77"],
  ["vendor/pdfjs/cmaps/UniKS-UCS2-H.bcmap","a1081396ab4a"],
  ["vendor/pdfjs/cmaps/UniKS-UCS2-V.bcmap","6cab54743195"],
  ["vendor/pdfjs/cmaps/UniKS-UTF16-H.bcmap","42d35b396286"],
  ["vendor/pdfjs/cmaps/UniKS-UTF16-V.bcmap","5bdb7390c80d"],
  ["vendor/pdfjs/cmaps/UniKS-UTF32-H.bcmap","3a01ec51ed1b"],
  ["vendor/pdfjs/cmaps/UniKS-UTF32-V.bcmap","dfda895eceae"],
  ["vendor/pdfjs/cmaps/UniKS-UTF8-H.bcmap","3fac9c65145f"],
  ["vendor/pdfjs/cmaps/UniKS-UTF8-V.bcmap","9ecc6cf30dd3"],
  ["vendor/pdfjs/cmaps/V.bcmap","b9ad1c0c09ff"],
  ["vendor/pdfjs/cmaps/WP-Symbol.bcmap","543923bead22"],
  ["vendor/pdfjs/iccs/CGATS001Compat-v2-micro.icc","73e1ba37d2ba"],
  ["vendor/pdfjs/pdf.min.js","522ad2c83bc8"],
  ["vendor/pdfjs/pdf.worker.min.js","b4c8353ded0d"],
  ["vendor/pdfjs/standard_fonts/FoxitDingbats.pfb","845c752392b6"],
  ["vendor/pdfjs/standard_fonts/FoxitFixed.pfb","b6c8fe53f134"],
  ["vendor/pdfjs/standard_fonts/FoxitFixedBold.pfb","f1b715970297"],
  ["vendor/pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb","8a000945843b"],
  ["vendor/pdfjs/standard_fonts/FoxitFixedItalic.pfb","5007faf8320f"],
  ["vendor/pdfjs/standard_fonts/FoxitSerif.pfb","4f57d2b9d884"],
  ["vendor/pdfjs/standard_fonts/FoxitSerifBold.pfb","0bdf4b04e964"],
  ["vendor/pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb","a406cac82583"],
  ["vendor/pdfjs/standard_fonts/FoxitSerifItalic.pfb","610ae0687198"],
  ["vendor/pdfjs/standard_fonts/FoxitSymbol.pfb","47967d055530"],
  ["vendor/pdfjs/standard_fonts/LiberationSans-Bold.ttf","361c61b82d57"],
  ["vendor/pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf","a224075ac174"],
  ["vendor/pdfjs/standard_fonts/LiberationSans-Italic.ttf","832b4406dbef"],
  ["vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf","f8ace1f892b2"],
  ["vendor/pdfjs/wasm/jbig2.wasm","466f45c2a61a"],
  ["vendor/pdfjs/wasm/jbig2_nowasm_fallback.js","701502233964"],
  ["vendor/pdfjs/wasm/openjpeg.wasm","7ea4b2b04613"],
  ["vendor/pdfjs/wasm/openjpeg_nowasm_fallback.js","2855f1590e7f"],
  ["vendor/pdfjs/wasm/qcms_bg.wasm","663d86126d5f"],
  ["zip.js","f1f8021afd0a"]
];
/* GENERATO: fine */

const PREFISSO = "rilievo-briane-";
const CACHE = PREFISSO + VERSIONE;
const BASE = self.registration.scope;
const PAGINA = new URL("index.html", BASE).href;

const indirizzo = (nome) => new URL(nome, BASE).href;

async function scarica(cache, [nome, hash]) {
  // Il parametro con l'hash evita copie vecchie nelle cache intermedie.
  const risposta = await fetch(`${indirizzo(nome)}?v=${hash}`, { cache: "reload" });
  if (!risposta.ok) throw new Error(`${nome}: ${risposta.status}`);
  // La risposta si ricostruisce: una risposta «rediretta» non è ammessa per aprire la pagina.
  const intestazioni = new Headers();
  const tipo = risposta.headers.get("content-type");
  if (tipo) intestazioni.set("content-type", tipo);
  await cache.put(indirizzo(nome), new Response(await risposta.blob(), { status: 200, headers: intestazioni }));
}

async function mancanti(cache) {
  const presenti = new Set((await cache.keys()).map((r) => r.url));
  return ELENCO.filter(([nome]) => !presenti.has(indirizzo(nome)));
}

async function completa() {
  const cache = await caches.open(CACHE);
  const daFare = await mancanti(cache);
  while (daFare.length) {
    await Promise.all(daFare.splice(0, 8).map((voce) => scarica(cache, voce)));
  }
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(completa());
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) {
      if (nome.startsWith(PREFISSO) && nome !== CACHE) await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (evento) => {
  const { tipo } = evento.data || {};
  if (tipo === "attiva") {
    evento.waitUntil((async () => {
      // Con altre schede aperte sulla versione vecchia l'attivazione mescolerebbe i moduli: si rimanda.
      // Se non viene richiesta, avviene da sola quando tutte le schede sono chiuse.
      const schede = (await self.clients.matchAll({ type: "window", includeUncontrolled: true }))
        .filter((c) => c.url.startsWith(BASE));
      const altre = schede.filter((c) => c.id !== evento.source?.id).length;
      evento.ports[0]?.postMessage({ altre });
      if (!altre) await self.skipWaiting();
    })());
  } else if (tipo === "stato") {
    evento.waitUntil((async () => {
      let completo = false;
      try {
        await completa(); // ripara la cache se il telefono ne ha tolto una parte
        completo = ELENCO.length > 0 && (await mancanti(await caches.open(CACHE))).length === 0;
      } catch { /* senza rete e con la cache incompleta: resta false */ }
      evento.ports[0]?.postMessage({ completo, versione: VERSIONE });
    })());
  }
});

self.addEventListener("fetch", (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== "GET" || !richiesta.url.startsWith(BASE)) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const trovata = richiesta.mode === "navigate"
      ? await cache.match(PAGINA)
      : await cache.match(richiesta, { ignoreSearch: true, ignoreVary: true });
    return trovata || fetch(richiesta);
  })());
});
