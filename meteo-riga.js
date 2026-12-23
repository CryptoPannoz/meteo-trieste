/* meteo-riga.js: il meteo di adesso in una riga sotto il surfometro (23 dic 2026).
   Alberto: «dovrebbe stare su un'unica riga … metti la riga del meteo anche su /grado e /muggia, su tutte
   le pagine». Icona e valore per cielo, aria, mare e barometro; si tocca e sotto si apre il dettaglio, voce
   per voce, con il posto della misura o la scritta «stima di modello». È la stessa riga di Vento Garda
   (vento-centrale/sito/meteo.js e .mt-riga in stile.css): se cambia, si cambia in tutti e due.

   Nella pagina: <div id="meteoOra" data-posto="grado"></div> sotto il surfometro e questo script.
     VTMeteo.dati(payload)          i dati di ventotrieste-dati, a ogni aggiornamento della pagina
     VTMeteo.mare({t, ts, dove})    una temperatura del mare letta dalla pagina (in home la boa MAMBO1)
     VTMeteo.posto("grado")         cambia posto senza ricaricare (la scelta Grado · Barcola · Muggia in home)

   Fonti: aria e mare dal payload; Protezione Civile FVG (API con CORS aperto, orari UTC, un valore ogni 15
   minuti, CC BY 4.0: la dicitura è in fondo al dettaglio); cielo da Open-Meteo, modello. Dove non c'è una
   misura del mare o della pressione c'è la stima di Open-Meteo, e il dettaglio lo dice.
   Un dato non fresco non si mostra: aria 30 minuti (Cavazzo 40, come il suo surfometro), barometro 45, mare
   6 ore perché cambia piano. Tendenza del barometro = adesso meno 3 ore prima, sale o scende da 1 hPa in su
   (a Trieste molo, settembre e ottobre 2026, è stabile il 73% del tempo). Mai «pressione in aumento»: in
   barca vuol dire vento che rinforza (Alberto, 22 ott 2026). */
(function () {
  "use strict";
  var box = document.getElementById("meteoOra");
  if (!box || window.VTMeteo) return;

  var sl = document.documentElement.lang === "sl";
  var T = sl ? {
    cielo: "Nebo", aria: "Zrak", mare: "Morje", barometro: "Barometer", stima: "ocena modela", ore: "ob ", tre: " v 3 urah",
    fonte: "Vir: ", dati: ", obdelani podatki", modello: "Model: ",
    parole: { sereno: "Jasno", poco: "Pretežno jasno", variabile: "Spremenljivo", nuvoloso: "Oblačno", nebbia: "Megla", pioviggine: "Rosenje", pioggia: "Dež", rovesci: "Plohe", neve: "Sneg", temporali: "Nevihte" }
  } : {
    cielo: "Cielo", aria: "Aria", mare: "Mare", barometro: "Barometro", stima: "stima di modello", ore: "ore ", tre: " in 3 ore",
    fonte: "Fonte: ", dati: ", dati elaborati", modello: "Modello: ",
    parole: { sereno: "Sereno", poco: "Poco nuvoloso", variabile: "Variabile", nuvoloso: "Nuvoloso", nebbia: "Nebbia", pioviggine: "Pioviggine", pioggia: "Pioggia", rovesci: "Rovesci", neve: "Neve", temporali: "Temporali" }
  };
  var MOLO = sl ? "Trst, pomol" : "Trieste molo";

  /* aria e mare: una chiave del payload, una stazione della Protezione Civile (pc) o la stima (true) */
  var POSTI = {
    trieste: { punto: [45.6495, 13.7768], aria: { righe: "trieste", dove: MOLO }, mare: { pagina: true, pirano: true }, baro: { pc: 212, dove: MOLO } },
    grado: { punto: [45.678, 13.396], aria: { righe: "grado", dove: "Grado" }, mare: { grado: true, stima: true }, baro: { pc: 92, dove: "Monfalcone" } },
    muggia: { punto: [45.605, 13.767], aria: { pc: 95, dove: "Muggia" }, mare: { pc: 212, dove: MOLO }, baro: { pc: 212, dove: MOLO } },
    marinajulia: { punto: [45.77, 13.54], aria: { righe: "marinajulia", dove: "Marina Julia" }, mare: { stima: true }, baro: { pc: 92, dove: "Monfalcone" } },
    lignano: { punto: [45.66, 13.1], aria: { lignano: "aria", dove: "Lignano" }, mare: { lignano: "mare", dove: "Lignano" }, baro: { pc: 213, dove: "Lignano" } },
    cavazzo: { punto: [46.32, 13.07], aria: { cavazzo: true, dove: "Interneppo" }, mare: null, baro: { stima: true } },
    zusterna: { punto: [45.545, 13.713], aria: { righe: "zusterna", dove: "Žusterna" }, mare: { pirano: true }, baro: { pc: 212, dove: MOLO } }
  };
  var SENSORE = { aria: 2, mare: 22, baro: 17 };
  var ETA = { aria: 30, mare: 360, baro: 45 };
  var OGNI = 10 * 60000;   // le fonti danno un valore ogni 15 minuti

  /* ---------- Aspetto ---------- */
  var NUVOLA_ALTA = '<path class="mi-nuvola" d="M7 15h10.5a3.8 3.8 0 0 0 .4-7.6 5.6 5.6 0 0 0-10.8-1.2A4.4 4.4 0 0 0 7 15z"/>';
  var NUVOLA_BASSA = '<path class="mi-nuvola" d="M10.5 20h8a3.2 3.2 0 0 0 .3-6.4 4.7 4.7 0 0 0-9.1-1A3.7 3.7 0 0 0 10.5 20z"/>';
  var ICONE = {
    sereno: '<circle class="mi-sole" cx="12" cy="12" r="4.2"/><path class="mi-sole" d="M12 2.8v2.2M12 19v2.2M2.8 12h2.2M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M5.5 18.5l1.6-1.6M16.9 7.1l1.6-1.6"/>',
    poco: '<circle class="mi-sole" cx="9" cy="9" r="3.2"/><path class="mi-sole" d="M9 3v1.6M3 9h1.6M4.8 4.8l1.1 1.1M13.2 4.8l-1.1 1.1M4.8 13.2l1.1-1.1"/>' + NUVOLA_BASSA,
    serenoNotte: '<path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.4 6.4 0 0 0 9.7 9.7z"/>',
    pocoNotte: '<path d="M10.6 3.2a5.6 5.6 0 1 0 4 8.6 4.8 4.8 0 0 1-4-8.6z"/>' + NUVOLA_BASSA,
    nuvoloso: '<path class="mi-nuvola" d="M7 18.5h10.5a3.8 3.8 0 0 0 .4-7.6 5.6 5.6 0 0 0-10.8-1.2A4.4 4.4 0 0 0 7 18.5z"/>',
    nebbia: '<path class="mi-nuvola" d="M4 8h16M6 12h12M4 16h16"/>',
    pioggia: NUVOLA_ALTA + '<path class="mi-acqua" d="M8.5 18.5l-1 2.8M12.5 18.5l-1 2.8M16.5 18.5l-1 2.8"/>',
    neve: NUVOLA_ALTA + '<path class="mi-acqua" d="M8 19h.01M12 21h.01M16 19h.01M10 22.5h.01M14 22.5h.01"/>',
    temporale: NUVOLA_ALTA + '<path class="mi-sole" d="M12.8 16l-2.6 3.6h3.2l-1.8 3.4"/>',
    aria: '<path d="M14 13.8V5a2 2 0 0 0-4 0v8.8a4.2 4.2 0 1 0 4 0zM12 9.8v6.4"/>',
    mare: '<path d="M2.8 9.6c1.5-1.9 3.1-1.9 4.6 0s3.1 1.9 4.6 0 3.1-1.9 4.6 0 3.1 1.9 4.6 0M2.8 15.8c1.5-1.9 3.1-1.9 4.6 0s3.1 1.9 4.6 0 3.1-1.9 4.6 0 3.1 1.9 4.6 0"/>'
  };
  /* nel quadrante la lancetta è la freccia della tendenza; senza tendenza è una lancetta e basta */
  function quadrante(delta) {
    var giro = delta == null ? null : delta >= 1 ? 0 : delta <= -1 ? 180 : 90;
    return '<path d="M6 19.2a9.4 9.4 0 1 1 12 0"/>' + (giro == null ? '<path d="M12 12.4l3.4-4"/>'
      : '<path class="mi-lancetta" d="M12 16.6V8.2m-3.2 3.2L12 8.2l3.2 3.2" transform="rotate(' + giro + ' 12 12.2)"/>');
  }
  function svg(classe, corpo) { return '<svg class="' + classe + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + corpo + "</svg>"; }

  /* il CSS sta qui e non in footer-widgets.css, così riga e stile arrivano sempre insieme */
  var stile = document.createElement("style");
  stile.textContent =
    "#meteoOra{margin:.8rem 0 0}" +
    "#meteoOra:empty{display:none}#meteoOra.mr-attesa:empty{display:block;height:46px}" +
    ".mr{border-block:1px solid var(--bordo)}" +
    ".mr summary{display:flex;align-items:center;gap:.35rem;min-height:44px;margin:0;padding:0;cursor:pointer;list-style:none}" +
    ".mr summary::-webkit-details-marker{display:none}.mr summary::before,.mr summary::after{content:none}" +
    ".mr summary:focus-visible{outline:2px solid var(--testo);outline-offset:-2px;border-radius:4px}" +
    ".mr-riga{flex:1 1 auto;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:.5rem}" +
    ".mr-riga.poche{justify-content:flex-start;gap:1.6rem}" +
    ".mr-voce{position:relative;flex:none;display:flex;align-items:center;gap:.25rem;color:var(--testo);font-size:.95rem;font-weight:600;line-height:1.5rem;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    /* il cielo prende lo spazio che resta: la parola che non ci sta va a capo, fuori vista */
    ".mr-cielo{flex:0 1 auto;min-width:1.35rem;height:1.5rem;flex-wrap:wrap;overflow:hidden}" +
    ".mr-parola{font-size:.8rem}.senza-parola .mr-cielo{flex:none;width:1.35rem}" +
    ".mr-unita{color:var(--label);font-size:.75rem;font-weight:500;white-space:pre}.senza-unita .mr-unita{display:none}" +
    ".mr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}" +
    ".mr-ico,.mr-apri{width:1.35rem;height:1.35rem;flex:none;fill:none;stroke:var(--label);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    ".mr-ico .mi-sole{stroke:#f2c230}.mr-ico .mi-acqua{stroke:#5fb4ff}.mr-ico .mi-lancetta{stroke:var(--testo);stroke-width:2.2}" +
    ":root[data-theme=light] .mr-ico .mi-sole{stroke:#a87400}:root[data-theme=light] .mr-ico .mi-acqua{stroke:#1f74c4}" +
    ".mr-apri{width:.9rem;height:.9rem;stroke-width:2.4}.mr[open] .mr-apri{transform:rotate(180deg)}" +
    ".mr dl{display:grid;gap:.3rem;margin:0;padding:.1rem 0 .7rem;font-size:.85rem;line-height:1.45}" +
    ".mr dl>div{display:grid;grid-template-columns:5.5rem minmax(0,1fr);gap:.5rem}" +
    ".mr dt{color:var(--label)}.mr dd{margin:0;color:var(--testo)}" +
    ".mr p{margin:0;padding:0 0 .7rem;color:var(--label);font-size:.78rem;line-height:1.45}" +
    ".mr p a{display:inline-block;padding:.2rem 0}" +
    "@media (min-width:701px){.mr-riga{justify-content:flex-start;gap:2.2rem}}";   // su desktop vicine, non sparse
  document.head.appendChild(stile);

  /* ---------- Dati ---------- */
  var posto = POSTI[box.getAttribute("data-posto")] ? box.getAttribute("data-posto") : "trieste";
  var payload = null, marePagina = null, scritto = "";
  var letture = {};   // "posto" → { cielo, stimaMare, stimaBaro }; "pc:212:17" → { valori, quando }

  function numero(v) { var n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v; return typeof n === "number" && isFinite(n) ? n : null; }
  function minuti(ts) { return (Date.now() - ts) / 60000; }
  function fresco(x, max) { return x && x.t != null && minuti(x.ts) <= max && minuti(x.ts) > -20 ? x : null; }
  /* "18:15" di oggi, o di ieri se deve ancora venire: come etaOraHHMM delle pagine */
  function daOra(testo) {
    var m = String(testo || "").match(/^(\d{1,2}):(\d{2})/), g = new Date();
    if (!m) return NaN;
    g.setHours(+m[1], +m[2], 0, 0);
    if (g - Date.now() > 5 * 60000) g.setDate(g.getDate() - 1);
    return g.getTime();
  }
  function daLocale(testo) {
    var m = String(testo || "").match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN;
  }
  function leggi(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }

  function caricaPC(stazione, sensore) {
    var k = "pc:" + stazione + ":" + sensore, c = letture[k];
    if (c && Date.now() - c.quando < OGNI) return;
    letture[k] = { valori: c ? c.valori : [], quando: Date.now() };
    var utc = function (ms) { return encodeURIComponent(new Date(ms).toISOString().slice(0, 19).replace("T", " ")); };
    leggi("https://monitor.protezionecivile.fvg.it/api/stations/" + stazione + "/measures?sensor_id=" + sensore +
      "&from=" + utc(Date.now() - 4 * 3600000) + "&to=" + utc(Date.now() + 15 * 60000)).then(function (j) {
      letture[k].valori = (j.measures || []).filter(function (x) { return typeof x.value === "number" && x.dt; })
        .map(function (x) { return { ts: Date.parse(x.dt.replace(" ", "T") + "Z"), t: x.value }; })
        .sort(function (a, b) { return a.ts - b.ts; });
      disegna();
    }).catch(function () { letture[k].quando = Date.now() - OGNI + 60000; });   // si riprova tra un minuto
  }
  function ultimaPC(stazione, sensore) {
    var c = letture["pc:" + stazione + ":" + sensore], v = c && c.valori;
    return v && v.length ? v[v.length - 1] : null;
  }
  /* la differenza con 3 ore prima (o il valore più vicino, entro un quarto d'ora) */
  function tendenza(valori, x) {
    var prima = null, scarto = 15 * 60000 + 1;
    (valori || []).forEach(function (v) {
      var d = Math.abs(v.ts - (x.ts - 3 * 3600000));
      if (d < scarto) { prima = v; scarto = d; }
    });
    return prima ? Math.round((x.t - prima.t) * 10) / 10 : null;
  }

  function caricaModello() {
    var qui = posto, P = POSTI[qui], c = letture[qui];
    if (c && Date.now() - c.quando < OGNI) return;
    c = letture[qui] = { cielo: c && c.cielo, mare: c && c.mare, baro: c && c.baro, quando: Date.now() };
    var dove = "latitude=" + P.punto[0] + "&longitude=" + P.punto[1], riprova = function () { c.quando = Date.now() - OGNI + 60000; };
    leggi("https://api.open-meteo.com/v1/forecast?" + dove + "&current=weather_code,cloud_cover,precipitation,is_day" +
      (P.baro.stima ? ",pressure_msl&hourly=pressure_msl&past_hours=4&forecast_hours=1" : "") + "&timeformat=unixtime").then(function (j) {
      var a = j.current || {}, h = j.hourly;
      if (a.weather_code == null) return;
      c.cielo = { t: tempoDa(a), ts: a.time * 1000, notte: a.is_day === 0 };
      if (P.baro.stima && a.pressure_msl != null) {
        c.baro = { t: a.pressure_msl, ts: a.time * 1000 };
        c.valoriBaro = h && h.time ? h.time.map(function (t, i) { return { ts: t * 1000, t: h.pressure_msl[i] }; }) : [];
        c.valoriBaro = c.valoriBaro.filter(function (v) { return v.t != null; });
      }
      disegna();
    }).catch(riprova);
    if (P.mare && P.mare.stima) leggi("https://marine-api.open-meteo.com/v1/marine?" + dove + "&current=sea_surface_temperature&timeformat=unixtime").then(function (j) {
      var a = j.current || {};
      if (a.sea_surface_temperature == null) return;
      c.mare = { t: a.sea_surface_temperature, ts: a.time * 1000 };
      disegna();
    }).catch(riprova);
  }

  /* il tempo dal codice WMO: gli stessi limiti di Vento Garda e della previsione in home */
  function tempoDa(a) {
    var c = a.weather_code;
    if (a.precipitation == null || a.precipitation >= 0.1) {
      if (c >= 95) return ["temporale", "temporali"];
      if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ["neve", "neve"];
      if (c >= 80 && c <= 82) return ["pioggia", "rovesci"];
      if (c >= 61 && c <= 67) return ["pioggia", "pioggia"];
      if (c >= 51 && c <= 57) return ["pioggia", "pioviggine"];
    }
    if (c === 45 || c === 48) return ["nebbia", "nebbia"];
    var n = a.cloud_cover != null ? a.cloud_cover : [5, 30, 60, 90][Math.min(c, 3)];
    return n < 20 ? ["sereno", "sereno"] : n < 45 ? ["poco", "poco"] : n < 75 ? ["poco", "variabile"] : ["nuvoloso", "nuvoloso"];
  }

  function trovaAria() {
    var a = POSTI[posto].aria, d = payload || {}, x = null, max = ETA.aria;
    if (a.pc) x = ultimaPC(a.pc, SENSORE.aria);
    else if (a.righe && Array.isArray(d[a.righe]) && d[a.righe][0]) x = { t: numero(d[a.righe][0].temp), ts: daOra(d[a.righe][0].ora) };
    else if (a.lignano && d.lignanoLive) x = { t: numero(d.lignanoLive.aria), ts: daOra(d.lignanoLive.ora) };
    else if (a.cavazzo && d.cavazzo && d.cavazzo.offline !== 1 && d.cavazzo.epoch) { x = { t: numero(d.cavazzo.temp), ts: d.cavazzo.epoch * 1000 }; max = 40; }
    x = fresco(x, max);
    return x && { t: x.t, ts: x.ts, dove: a.dove };
  }
  function trovaMare() {
    var m = POSTI[posto].mare, d = payload || {}, x = null;
    if (!m) return null;
    if (m.pagina && fresco(marePagina, ETA.mare)) return marePagina;
    if (m.pc && (x = fresco(ultimaPC(m.pc, SENSORE.mare), ETA.mare))) return { t: x.t, ts: x.ts, dove: m.dove };
    if (m.lignano && d.lignanoLive && (x = fresco({ t: numero(d.lignanoLive.mare), ts: daOra(d.lignanoLive.ora) }, ETA.mare))) return { t: x.t, ts: x.ts, dove: m.dove };
    /* la stazione di Grado non dice l'ora della misura del mare: si scrive senza */
    if (m.grado && d.meteogrado && numero(d.meteogrado.mare) != null) return { t: numero(d.meteogrado.mare), dove: "Grado" };
    if (m.pirano && d.piran && (x = fresco({ t: numero(d.piran.seaTemp), ts: daLocale(d.piran.time) }, ETA.mare))) return { t: x.t, ts: x.ts, dove: sl ? "boja Vida, Piran" : "boa Vida, Pirano" };
    x = m.stima && letture[posto] ? fresco(letture[posto].mare, ETA.mare) : null;
    return x && { t: x.t, stima: true };
  }
  function trovaBaro() {
    var b = POSTI[posto].baro, c = b.pc ? letture["pc:" + b.pc + ":" + SENSORE.baro] : letture[posto];
    var x = !c ? null : fresco(b.pc ? ultimaPC(b.pc, SENSORE.baro) : c.baro, ETA.baro);
    if (!x) return null;
    var delta = b.pc ? tendenza(c.valori, x) : tendenzaOraria(c.valoriBaro, x);
    return { t: x.t, ts: x.ts, delta: delta, dove: b.dove, stima: !!b.stima };
  }
  /* il modello dà un valore all'ora: 3 ore fa cade in mezzo a due valori */
  function tendenzaOraria(valori, x) {
    var t = x.ts - 3 * 3600000, i, a, b;
    for (i = 1; i < (valori || []).length; i++) {
      a = valori[i - 1]; b = valori[i];
      if (t >= a.ts && t <= b.ts) return Math.round((x.t - (a.t + (b.t - a.t) * (t - a.ts) / (b.ts - a.ts))) * 10) / 10;
    }
    return null;
  }

  /* ---------- Disegno ---------- */
  function virgola(v) { return Math.abs(v).toFixed(1).replace(".", ","); }
  function gradi(v, uno) { return (v < 0 && (uno || Math.round(v) !== 0) ? "−" : "") + (uno ? virgola(v) : Math.abs(Math.round(v))) + "°"; }
  function alle(ts) { return T.ore + new Date(ts).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); }
  function nota(primo, x) { return [primo, x.stima ? T.stima : x.dove, x.ts && !x.stima ? alle(x.ts) : ""].filter(Boolean).join(" · "); }

  function voci() {
    var v = [], P = POSTI[posto], c = letture[posto] && letture[posto].cielo, pc = false;
    if (fresco(c, 60)) {
      var parola = T.parole[c.t[1]], notte = c.notte && (c.t[0] === "sereno" || c.t[0] === "poco") ? "Notte" : "";
      v.push({ classe: " mr-cielo", nome: T.cielo, icona: ICONE[c.t[0] + notte], valore: '<span class="mr-parola">' + parola + "</span>", nota: parola + " · " + T.stima });
    }
    var a = trovaAria(), m = trovaMare(), b = trovaBaro();
    if (a) { v.push({ nome: T.aria, icona: ICONE.aria, valore: gradi(a.t), nota: nota(gradi(a.t, true), a) }); pc = pc || !!P.aria.pc || P.aria.righe === "trieste"; }
    if (m) { v.push({ nome: T.mare, icona: ICONE.mare, valore: gradi(m.t), nota: nota(gradi(m.t, true), m) }); pc = pc || !!P.mare.pc; }
    if (b) {
      var d = b.delta == null ? "" : " · " + (b.delta > 0 ? "+" : b.delta < 0 ? "−" : "±") + virgola(b.delta) + T.tre;
      v.push({ nome: T.barometro, icona: quadrante(b.delta), valore: Math.round(b.t) + '<span class="mr-unita"> hPa</span>', nota: nota(virgola(b.t) + " hPa" + d, b) });
      pc = pc || !!P.baro.pc;
    }
    v.pc = pc;
    v.modello = v.some(function (x) { return x.nota.indexOf(T.stima) > 0; });
    v.baro = !!b;
    return v;
  }

  function disegna() {
    var v = voci(), prima = box.querySelector("details"), note = [];
    if (v.baro && !sl) note.push('<a href="/guida/pressione/">Cosa dice la pressione per il vento</a>');
    if (v.pc) note.push(T.fonte + '<a href="https://monitor.protezionecivile.fvg.it/" target="_blank" rel="noopener">Protezione Civile della Regione Friuli Venezia Giulia</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.it" target="_blank" rel="noopener">CC BY 4.0</a>' + T.dati + ")");
    if (v.modello) note.push(T.modello + '<a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>');
    var html = !v.length ? "" : '<details class="mr"><summary><span class="mr-riga' + (v.length < 3 ? " poche" : "") + '">' +
      v.map(function (x) { return '<span class="mr-voce' + (x.classe || "") + '">' + svg("mr-ico", x.icona) + '<span class="mr-sr">' + x.nome + " </span>" + x.valore + "</span>"; }).join("") +
      "</span>" + svg("mr-apri", '<path d="M6 9.5l6 6 6-6"/>') + "</summary><dl>" +
      v.map(function (x) { return "<div><dt>" + x.nome + "</dt><dd>" + x.nota + "</dd></div>"; }).join("") + "</dl>" +
      note.map(function (n) { return "<p>" + n + "</p>"; }).join("") + "</details>";
    if (html === scritto) return;
    var aperto = prima && prima.open, fuoco = prima && prima.querySelector("summary") === document.activeElement;
    scritto = html;
    box.innerHTML = html;
    if (html) box.classList.remove("mr-attesa");
    var dopo = box.querySelector("details");
    if (dopo && aperto) dopo.open = true;
    if (dopo && fuoco) dopo.querySelector("summary").focus({ preventScroll: true });
    if (dopo) dopo.addEventListener("toggle", function () { if (dopo.open && window.vtConta) window.vtConta("meteo-riga:" + posto); });
    regola();
    /* anche la parola: col testo ingrandito cambia lei e non la riga */
    if (guarda) { guarda.disconnect(); guarda.observe(box); var parola = box.querySelector(".mr-parola"); if (parola) guarda.observe(parola); }
  }

  /* la riga resta una sola a ogni larghezza e col testo ingrandito: se non ci sta tutto se ne va prima
     «hPa», poi la parola del cielo (resta l'icona) */
  function regola() {
    var riga = box.querySelector(".mr-riga"), parola = box.querySelector(".mr-parola");
    if (!riga || !parola) return;
    var stretta = function () { return parola.offsetTop > parola.offsetHeight / 2; };
    riga.classList.remove("senza-unita", "senza-parola");
    if (!stretta()) return;
    riga.classList.add("senza-unita");
    if (!stretta()) return;
    riga.classList.add("senza-parola");
    riga.classList.remove("senza-unita");
    if (riga.scrollWidth > riga.clientWidth + 1) riga.classList.add("senza-unita");
  }
  var guarda = typeof ResizeObserver === "function" ? new ResizeObserver(regola) : null;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(regola);

  function carica() {
    var P = POSTI[posto];
    caricaModello();
    if (P.aria.pc) caricaPC(P.aria.pc, SENSORE.aria);
    if (P.mare && P.mare.pc) caricaPC(P.mare.pc, SENSORE.mare);
    if (P.baro.pc) caricaPC(P.baro.pc, SENSORE.baro);
    disegna();   // toglie i dati che nel frattempo sono invecchiati
  }

  window.VTMeteo = {
    dati: function (d) { payload = d || null; disegna(); },
    mare: function (x) { marePagina = x || null; disegna(); },
    posto: function (nome) {
      if (!POSTI[nome] || nome === posto) return;
      posto = nome;
      carica();
    }
  };
  /* il posto della riga è tenuto da subito, così il surfometro non salta quando arrivano i dati */
  box.classList.add("mr-attesa");
  setTimeout(function () { box.classList.remove("mr-attesa"); }, 10000);
  carica();
  setInterval(function () { if (!document.hidden) carica(); }, 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) carica(); });
})();
