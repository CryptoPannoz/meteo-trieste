/* attivita/cartoncino.js: il cartoncino «Quanta bora c'è?» (22 dic 2026)

   Un disegno solo per la pagina /attivita/ e per i PDF pronti (vento-trieste-materiali/espansione/hotel-qr/genera.mjs):
   prima stava in due posti da tenere uguali. Regole di Alberto (21/12/2026): i colori vanno bene così, nero o
   bianco; niente esce dal foglio (margine 11 mm); niente marchio di Vento Trieste, solo la scritta; il logo di chi
   lo stampa sta in alto a destra; una pagina sola.
   Il foglio è disegnato in A5 (148 × 210 mm) e ingrandito o ridotto. L'A6 ha una versione con meno righe e
   caratteri più grandi: ridotto com'è, il testo più piccolo sarebbe sceso sotto i 2 mm.
   Serve qrcode.js (Kazuhiko Arase, MIT), già caricato. */
(function (radice) {
  "use strict";
  var FORMATI = {
    A6: { w: 105, h: 148, zoom: 148 / 210, piccolo: true },
    A5: { w: 148, h: 210, zoom: 1 },
    A4: { w: 210, h: 297, zoom: 297 / 210 },   // con 210/148 il foglio era alto 298 mm e usciva una seconda pagina
    A3: { w: 297, h: 420, zoom: 2 }
  };
  // da: la riga col nome; corto: l'indirizzo scritto; q: dove porta il QR (campagna GoatCounter «hotel» o «attivita»)
  var TIPI = {
    hotel:   { da: "Per gli ospiti di ", corto: "ventotrieste.info/hotel", q: "https://ventotrieste.info/hotel/", p: "h" },
    locale:  { da: "Per i clienti di ", corto: "ventotrieste.info/bora", q: "https://ventotrieste.info/bora/", p: "a" },
    negozio: { da: "Per i clienti di ", corto: "ventotrieste.info/bora", q: "https://ventotrieste.info/bora/", p: "a" },
    ente:    { da: "Per i visitatori di ", corto: "ventotrieste.info/bora", q: "https://ventotrieste.info/bora/", p: "a" }
  };
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  // stessa regola di vento-previsioni/src/hotel.js: agli hotel si toglie «hotel, albergo…», agli altri niente
  // (altrimenti «Hotel Rex» e «Bar Rex» avrebbero la stessa sigla)
  function sigla(nome, tipo) {
    var s = String(nome || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "");
    if (!tipo || tipo === "hotel") s = s.replace(/\b(hotel|albergo|b&b|bnb|residence|the)\b/g, " ");
    return s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || (tipo && tipo !== "hotel" ? tipo : "hotel");
  }
  // «Per i visitatori del Museo della Bora», non «di Museo»: solo per gli enti (bar e hotel vanno bene con «di»)
  function perChi(da, o) {
    var n = String(o.nome).trim(), p = n.split(/\s+/)[0].toLowerCase();
    if (o.tipo === "ente") {
      if (/^(museo|teatro|castello|comune|centro|parco|consorzio|circolo|civico|bagno|faro)$/.test(p)) return da.replace(/di $/, "del ") + n;
      if (/^(biblioteca|galleria|fondazione|casa|chiesa|risiera|grotta|società|pro)$/.test(p)) return da.replace(/di $/, "della ") + n;
      if (/^(associazione|infopoint|ente|ufficio|università|acquario|orto|istituto|ostello)$/.test(p)) return da.replace(/di $/, "dell'") + n;
    }
    return da + n;
  }
  function indirizzo(o) { var t = TIPI[o.tipo] || TIPI.hotel; return t.q + (o.nome ? "?" + t.p + "=" + sigla(o.nome, o.tipo) : t.p === "a" ? "?a=stampa" : ""); }
  function qr(testo) {
    var q = radice.qrcode(0, "M"); q.addData(testo); q.make();
    var n = q.getModuleCount(), r = "";
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) r += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02"/>';
    return '<svg viewBox="0 0 ' + n + " " + n + '" shape-rendering="crispEdges" role="img" aria-label="QR ' + esc(testo) + '"><g fill="#07090c">' + r + "</g></svg>";
  }

  var CSS = [
    ".foglio { --f: #07090c; --t: #f4f7f8; --s: #c9d2d7; --m: #8b98a1; --g: #f0f43c; --u: #f0f43c; --b: #1d252c;",
    "  width: 148mm; height: 210mm; overflow: hidden; padding: 11mm 11mm 10mm; position: relative; background: var(--f); color: var(--t);",
    "  font-family: Manrope, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }",
    ".foglio.chiaro { --f: #ffffff; --t: #07090c; --s: #2c3a44; --m: #5b6a74; --g: #07090c; --u: #0c5868; --b: #e3e9ec; }",
    ".foglio, .foglio * { box-sizing: border-box; } .foglio * { margin: 0; padding: 0; }",
    ".f-vento { position: absolute; right: 11mm; top: 41.5mm; width: 62mm; height: 55.5mm; }",
    ".f-vento path { fill: none; stroke-width: 36; stroke-linecap: round; stroke-linejoin: round; }",
    ".f-testa { position: relative; display: flex; align-items: center; gap: 3mm; height: 12mm; }",
    ".f-testa b { font-size: 4.1mm; font-weight: 800; letter-spacing: -.02em; }",
    ".f-testa .motto { margin-left: auto; font-size: 3mm; font-weight: 700; color: var(--m); }",
    ".f-logo { margin-left: auto; display: flex; align-items: center; justify-content: center; max-width: 46mm; height: 12mm; }",
    ".foglio.scuro .f-logo { background: #fff; border-radius: 2.5mm; padding: 1.5mm 3mm; }",
    ".f-logo img { height: 100%; width: auto; max-width: 100%; object-fit: contain; display: block; }",
    ".f-h1 { position: relative; margin-top: 12mm; font-size: 17.5mm; line-height: .9; font-weight: 800; letter-spacing: -.055em; }",
    ".f-h1 em { font-style: normal; color: var(--g); display: block; }",
    ".foglio.chiaro .f-h1 em { display: table; background: #f0f43c; padding: 0 2mm 1mm; margin: 1mm 0 0 -2mm; }",
    ".f-lingue { position: relative; margin-top: 5mm; font-size: 3.9mm; line-height: 1.45; font-weight: 700; color: var(--s); }",
    ".f-lingue span { color: var(--m); font-weight: 800; font-size: 2.6mm; letter-spacing: .08em; display: inline-block; width: 7mm; }",
    ".f-scala { position: absolute; left: 11mm; right: 11mm; top: 126mm; }",
    ".f-barra { position: relative; height: 5mm; border-radius: 2.5mm; overflow: hidden; background: var(--b); display: flex; }",
    ".f-barra i { display: block; height: 100%; }",
    ".f-ets { position: relative; height: 9mm; margin-top: 1.6mm; }",
    ".f-et { position: absolute; top: 0; font-size: 2.55mm; line-height: 1.25; }",
    ".f-et b { display: block; font-weight: 800; }",
    ".f-et span { color: var(--m); font-weight: 700; }",
    ".f-record { position: absolute; right: 0; top: -7mm; font-size: 2.7mm; font-weight: 700; color: var(--m); }",
    ".f-record b { color: var(--t); }",
    ".f-qr { position: absolute; left: 11mm; right: 11mm; bottom: 10mm; display: flex; gap: 6mm; align-items: center; }",
    ".f-riq { flex: none; width: 48mm; height: 48mm; background: #fff; border-radius: 4mm; padding: 4.5mm; }",
    ".foglio.chiaro .f-riq { border: .6mm solid #07090c; }",
    ".f-riq svg { display: block; width: 100%; height: 100%; }",
    ".f-t1 { font-size: 6mm; line-height: 1.05; font-weight: 800; letter-spacing: -.03em; }",
    ".f-t2 { margin-top: 2.4mm; font-size: 3.1mm; line-height: 1.4; color: var(--s); font-weight: 700; }",
    ".f-url { margin-top: 3mm; font-size: 3.2mm; font-weight: 800; color: var(--u); }",
    ".f-nota { margin-top: 2.2mm; font-size: 2.45mm; line-height: 1.4; color: var(--m); font-weight: 600; }",
    ".f-offerto { margin-top: 2.5mm; font-size: 2.7mm; line-height: 1.35; font-weight: 700; }",
    /* A6: meno righe, caratteri più grandi (sul foglio ridotto del 30% il più piccolo resta sopra i 2,4 mm) */
    ".foglio.piccolo .f-testa b { font-size: 6mm; } .foglio.piccolo .motto, .foglio.piccolo .f-nota, .foglio.piccolo .f-record { display: none; }",
    ".foglio.piccolo .f-vento { width: 54mm; height: 48.3mm; top: 40mm; }",
    ".foglio.piccolo .f-h1 { font-size: 20mm; margin-top: 9mm; }",
    ".foglio.piccolo .f-lingue { font-size: 5.1mm; line-height: 1.35; margin-top: 4mm; } .foglio.piccolo .f-lingue span { font-size: 3.6mm; width: 9mm; }",
    ".foglio.piccolo .f-scala { top: 121mm; } .foglio.piccolo .f-et { font-size: 3.6mm; }",
    ".foglio.piccolo .f-riq { width: 58mm; height: 58mm; padding: 5mm; }",
    ".foglio.piccolo .f-t1 { font-size: 7.4mm; } .foglio.piccolo .f-t2 { font-size: 4.1mm; line-height: 1.35; }",
    ".foglio.piccolo .f-url { font-size: 4.3mm; } .foglio.piccolo .f-offerto { font-size: 3.7mm; }",
    ".foglio.piccolo.lungo .f-t2 { display: none; }"   // nome su tre righe: senza la riga in tre lingue ci sta
  ].join("\n");

  /* o: { tipo, nome, mostraNome, tema: "scuro"|"chiaro", formato, logo (data URL) } */
  function foglio(o) {
    var t = TIPI[o.tipo] || TIPI.hotel, F = FORMATI[o.formato] || FORMATI.A5;
    return '<div class="foglio ' + (o.tema === "chiaro" ? "chiaro" : "scuro") + (F.piccolo ? " piccolo" : "") + (o.mostraNome !== false && String(o.nome || "").length > 34 ? " lungo" : "") + '">' +
      '<svg class="f-vento" viewBox="83 94 362 324" aria-hidden="true"><path d="M101 184H288.2C338.6 184 338.6 112 288.2 112C259.4 112 255.8 140.8 273.8 151.6" stroke="#b9f24d"/>' +
      '<path d="M101 292H389C439.4 292 439.4 220 389 220C360.2 220 356.6 248.8 374.6 259.6" stroke="#f3a63f"/><path d="M101 400H252.2" stroke="#eb4449"/></svg>' +
      '<div class="f-testa"><b>Vento Trieste</b>' + (o.logo ? '<span class="f-logo"><img src="' + esc(o.logo) + '" alt="' + esc("Logo " + (o.nome || "")) + '"></span>' : '<span class="motto">la bora in diretta</span>') + "</div>" +
      '<p class="f-h1">Quanta<br>bora<em>c\'è?</em></p>' +
      '<p class="f-lingue"><span>EN</span>How much Bora right now?<br><span>DE</span>Wie viel Bora weht gerade?<br><span>SL</span>Kako močno piha burja zdaj?</p>' +
      '<div class="f-scala"><p class="f-record">record <b>168 km/h</b> · 11 feb 2012</p><div class="f-barra"><i style="width:23.53%;background:#9ff2ee"></i><i style="width:17.65%;background:#b9f24d"></i><i style="width:17.65%;background:#f3a63f"></i><i style="width:17.65%;background:#eb4449"></i><i style="width:23.52%;background:#7a3cf0"></i></div>' +
      '<div class="f-ets"><div class="f-et" style="left:0%"><b>Borin</b></div><div class="f-et" style="left:23.53%"><b>Bora</b><span>40 km/h</span></div><div class="f-et" style="left:41.18%"><b>Forte</b><span>70</span></div><div class="f-et" style="left:58.82%"><b>Fortissima</b><span>100</span></div><div class="f-et" style="left:76.47%"><b>Storica</b><span>130</span></div></div></div>' +
      '<div class="f-qr"><div class="f-riq">' + qr(indirizzo(o)) + '</div><div><p class="f-t1">Inquadra e guarda le raffiche di adesso</p><p class="f-t2">Scan for live gusts · Böen live · Sunki v živo</p>' +
      '<p class="f-url">' + t.corto + '</p><p class="f-nota">Dal molo di Trieste ogni 15 minuti, con le webcam della città. Gratis, senza app.</p>' +
      (o.nome && o.mostraNome !== false ? '<p class="f-offerto">' + esc(perChi(t.da, o)) + "</p>" : "") + "</div></div></div>";
  }
  // la pagina da stampare: solo il foglio, nel suo formato, su una pagina sola
  function documento(o) {
    var F = FORMATI[o.formato] || FORMATI.A5, fondo = o.tema === "chiaro" ? "#ffffff" : "#07090c";
    return '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>' + esc("Quanta bora c'è - " + (o.nome || "cartoncino") + " - " + (o.formato || "A5")) + "</title>" +
      '<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&amp;display=swap" rel="stylesheet">' +
      "<style>* { box-sizing: border-box; } html, body { margin: 0; padding: 0; background: " + fondo + "; overflow: hidden; width: " + F.w + "mm; height: " + F.h + "mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; } " +
      "@page { size: " + F.w + "mm " + F.h + "mm; margin: 0; }\n" + CSS + "\n.foglio { zoom: " + (F.zoom - (F.zoom === 1 ? 0 : 0.0002)).toFixed(4) + "; margin: 0 auto; }</style></head><body>" + foglio(o) + "</body></html>";
  }
  radice.VTCartoncino = { FORMATI: FORMATI, TIPI: TIPI, CSS: CSS, sigla: sigla, indirizzo: indirizzo, qr: qr, foglio: foglio, documento: documento };
})(typeof window !== "undefined" ? window : globalThis);
