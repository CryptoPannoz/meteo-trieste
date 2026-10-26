/* app.js — Vento Trieste a griglie (26 ott 2026).
   Alberto, dopo alcune critiche costruttive: "l'applicativo è troppo complesso, deve essere
   più customizzabile". Qui ognuno si costruisce le sue pagine a griglia, come sugli strumenti
   di bordo B&G/Garmin (2x2, 1x3, 4x2…), e in ogni riquadro mette quello che gli serve: chi esce
   a Grado vede per primo il surfometro di Grado e le previsioni di Grado.
   Fase 1: le pagine restano nel browser (localStorage), niente account e nessun servizio nuovo.
   Il sito classico non cambia.

   Dati, gli stessi del sito:
   - centraline, Barcola, webcam Barcola, bollettino: dati-live.js (Worker ventotrieste-dati,
     ripiego sul proxy Apps Script);
   - Spinta della Bora: Open-Meteo, Maribor − Trieste, come spinta-bora.js;
   - barometro: API della Protezione Civile FVG, stazione 212 Trieste molo, come pressione-trieste.js.
   Regole che valgono anche qui:
   - vento sempre "5-18 kt 063° NE", niente nomi dei venti; barometro "↑ +2,0 hPa";
   - un dato vecchio non si mostra come attuale: Barcola 20 min, centraline 30 (Cavazzo 40,
     barometro 45, Trieste molo 120 solo quando arriva orario da vetercek);
   - rete regionale con la dicitura esatta della Protezione Civile. */
(function () {
  "use strict";

  /* ---------------- vento: formato dei velisti e surfometro (copie da index.html) ---------------- */
  const PUNTI_CARDINALI = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSO","SO","OSO","O","ONO","NO","NNO"];
  function gradiInDirezione(deg) {
    return PUNTI_CARDINALI[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
  }
  function gradi3(deg) {
    return String(Math.round(((deg % 360) + 360) % 360) % 360).padStart(3, "0") + "°";
  }
  function ktIntervallo(media, raffica) {
    const m = Math.round(media), r = raffica == null ? NaN : Math.round(raffica);
    return m + (!isNaN(r) && r > m ? "-" + r : "");
  }
  function ventoTesto(media, raffica, deg) {
    const parti = [];
    if (media != null && !isNaN(media)) parti.push(ktIntervallo(media, raffica) + " kt");
    if (deg != null && !isNaN(deg)) parti.push(gradi3(deg) + " " + gradiInDirezione(deg));
    return parti.join(" ");
  }
  /* vetercek dà la sigla inglese (W, NW, ENE…): la si porta in gradi, poi si scrive all'italiana */
  const GRADI_CARDINALE = { N:0, NNE:22.5, NE:45, ENE:67.5, E:90, ESE:112.5, SE:135, SSE:157.5,
    S:180, SSW:202.5, SW:225, WSW:247.5, W:270, WNW:292.5, NW:315, NNW:337.5 };
  function cardinaleInGradi(str) {
    if (!str) return null;
    const g = GRADI_CARDINALE[String(str).toUpperCase().trim()];
    return g === undefined ? null : g;
  }
  /* ink: colore della scritta sulla fascia, scelto per il contrasto */
  const BANDE = [
    { txt: "Bavisela",      gloss: "solo brezza leggera, vento troppo debole", bg: "#888780", ink: "#07090c" },
    { txt: "Arietta",       gloss: "Wingfoil Grandi",                          bg: "#2AA198", ink: "#07090c" },
    { txt: "Sufia",         gloss: "Tutti in acqua! Xe aria!",                 bg: "#6FA83C", ink: "#07090c" },
    { txt: "Sufia ben",     gloss: "Wingfoil Pici e Windsurf",                 bg: "#4E8718", ink: "#ffffff" },
    { txt: "Sufia sai ben", gloss: "Pochi Wing, Tanti Windsurf",               bg: "#2F5A0E", ink: "#ffffff" },
    { txt: "Buriana!",      gloss: "Cúci e boni; no xè el caso",               bg: "#D63A3A", ink: "#ffffff" }
  ];
  function verdetto(kt) {
    let i;
    if (kt < 8) i = 0;
    else if (kt < 13) i = 1;
    else if (kt < 18) i = 2;
    else if (kt < 25) i = 3;
    else if (kt <= 35) i = 4;
    else i = 5;
    return BANDE[i];
  }
  const SURF_SCALA = 40, SURF_LIMITE = 35;
  function posSurf(kt) { return Math.min(Math.max(kt, 0), SURF_LIMITE) / SURF_SCALA * 100; }
  const MS_KT = 1.94384;

  /* ---------------- tempo e testo ---------------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function n1(v) { return v.toFixed(1).replace(".", ","); }
  function num(v) { const x = parseFloat(v); return isNaN(x) ? null : x; }
  function minDa(ts) { return ts ? Math.max(0, (Date.now() - ts.getTime()) / 60000) : null; }
  function oraHHMM(ts) { return ts.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); }
  function etaBreve(min) {
    if (min == null) return "";
    if (min < 1) return "adesso";
    if (min < 60) return Math.round(min) + " min";
    return "oltre " + Math.floor(min / 60) + " h";
  }
  function etaLunga(min) {
    if (min < 60) return Math.round(min) + " min fa";
    const ore = Math.floor(min / 60);
    return "oltre " + ore + (ore === 1 ? " ora fa" : " ore fa");
  }
  /* righe vetercek: solo "HH:MM", senza data; un orario "nel futuro" è di ieri */
  function etaOraHHMM(ora) {
    const m = String(ora || "").match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const adesso = new Date();
    const ts = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate(), +m[1], +m[2]);
    let min = (adesso - ts) / 60000;
    if (min < -5) { ts.setDate(ts.getDate() - 1); min += 1440; }
    return { min: Math.max(min, 0), ts: ts };
  }
  /* "2026-10-26 09:09:18 CET" → ora locale */
  function dataLocale(s) {
    const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null;
  }

  /* ---------------- fonti ---------------- */
  const FONTE_PC = 'Fonte: <a href="https://monitor.protezionecivile.fvg.it/" target="_blank" rel="noopener">Protezione Civile della Regione Friuli Venezia Giulia</a> · <a href="https://creativecommons.org/licenses/by/4.0/deed.it" target="_blank" rel="noopener">CC BY 4.0</a> · dati elaborati';
  const FONTE_VETERCEK = 'Fonte: <a href="https://vetercek.com" target="_blank" rel="noopener">vetercek.com</a>';

  /* Ogni lettura torna { avg, gust, dir, ts, min, vecchio, temp, fonte, serie } oppure null. */
  function daRighe(rows, sogliaMin, fonte) {
    if (!Array.isArray(rows) || !rows.length) return null;
    const r0 = rows[0], avg = num(r0.kt);
    if (avg == null) return null;
    const eta = etaOraHHMM(r0.ora);
    const serie = rows.slice(0, 12).map(r => num(r.kt)).filter(v => v != null).reverse();
    return {
      avg: avg, gust: num(r0.sunki), dir: cardinaleInGradi(r0.direzione),
      ts: eta ? eta.ts : null, min: eta ? eta.min : null, vecchio: !eta || eta.min > sogliaMin,
      temp: num(r0.temp), fonte: fonte, serie: serie
    };
  }
  function leggiBarcola(d) {
    const b = d && d.barcola;
    if (!b) return null;
    const avg = num(b.wind_avg), max = num(b.wind_max);
    if (avg == null) return null;
    if (avg === 0 && !max) return null;                     // centralina disattivata
    const ts = dataLocale(b.datetime), min = minDa(ts);
    return { avg: avg, gust: max, dir: num(b.wind_direction), ts: ts, min: min,
      vecchio: min == null || min > 20, temp: num(b.temperature), fonte: "" };
  }
  function leggiPirano(d) {
    const p = d && d.piran;
    if (!p || p.wind == null) return null;
    const ts = dataLocale(p.time), min = minDa(ts);
    return { avg: p.wind * MS_KT, gust: p.gust != null ? p.gust * MS_KT : null, dir: num(p.dir),
      ts: ts, min: min, vecchio: min == null || min > 30, temp: num(p.airTemp), mare: num(p.seaTemp),
      fonte: "Fonte: NIB, boa Vida" };
  }
  function leggiCavazzo(d) {
    const c = d && d.cavazzo;
    if (!c || (c.kt == null && c.sunki == null)) return null;
    const ts = c.epoch ? new Date(c.epoch * 1000) : null, min = minDa(ts);
    return { avg: num(c.kt), gust: num(c.sunki), dir: num(c.dirGradi), ts: ts, min: min,
      vecchio: c.offline === 1 || min == null || min > 40, temp: num(c.temp),
      fonte: 'Fonte: <a href="https://www.boranucleare.it/windstation/indexDesktop.php" target="_blank" rel="noopener">boranucleare.it</a>' };
  }
  function leggiLignanoLive(d) {
    const l = d && d.lignanoLive;
    if (!l || num(l.kt) == null) return null;
    const eta = etaOraHHMM(l.ora);
    const deg = num(l.dirGradi) != null ? num(l.dirGradi) : cardinaleInGradi(l.direzione);
    return { avg: num(l.kt), gust: num(l.sunki), dir: deg, ts: eta ? eta.ts : null, min: eta ? eta.min : null,
      vecchio: !eta || eta.min > 30, temp: num(l.aria), mare: num(l.mare),
      fonte: 'Dati: <a href="https://www.lignanosabbiadoro.com/meteo-lignano" target="_blank" rel="noopener">lignanosabbiadoro.com</a>' };
  }
  function triesteMolo(d) {
    const oraria = d && d.triesteFonte !== "pcfvg";       // Protezione Civile giù: righe orarie da vetercek
    return daRighe(d && d.trieste, oraria ? 120 : 30, oraria ? FONTE_VETERCEK : FONTE_PC);
  }

  /* Surfometri: la fonte di ogni spot è quella della sua pagina sul sito. */
  const SURF = {
    barcola: { nome: "Barcola", leggi: d => {
      const b = leggiBarcola(d);
      // la centralina sta al riparo: la parola segue la raffica (13 ott 2026)
      if (b && !b.vecchio) { b.parolaSu = b.gust != null ? b.gust : b.avg; return b; }
      const g = daRighe(d && d.monteGrisa, 20, FONTE_VETERCEK);
      if (g && !g.vecchio) { g.nota = "Barcola ferma: vento di Monte Grisa"; return g; }
      return b || g;
    } },
    grado:       { nome: "Grado",        leggi: d => daRighe(d && d.grado, 30, FONTE_VETERCEK) },
    lignano:     { nome: "Lignano",      leggi: d => {
      const l = leggiLignanoLive(d);
      return (l && !l.vecchio) ? l : (daRighe(d && d.lignano, 30, FONTE_PC) || l);
    } },
    muggia:      { nome: "Muggia",       leggi: d => daRighe(d && d.muggia, 30, FONTE_PC) },
    zusterna:    { nome: "Zusterna",     leggi: d => daRighe(d && d.zusterna, 30, FONTE_VETERCEK) },
    marinajulia: { nome: "Marina Julia", leggi: d => daRighe(d && d.marinajulia, 30, FONTE_PC) },
    cavazzo:     { nome: "Lago di Cavazzo", leggi: leggiCavazzo }
  };
  const STAZIONI = {
    trieste:     { nome: "Trieste molo", leggi: triesteMolo },
    grisa:       { nome: "Monte Grisa",  leggi: d => daRighe(d && d.monteGrisa, 30, FONTE_VETERCEK) },
    barcola:     { nome: "Barcola",      leggi: leggiBarcola },
    muggia:      { nome: "Muggia",       leggi: d => daRighe(d && d.muggia, 30, FONTE_PC) },
    zusterna:    { nome: "Zusterna",     leggi: d => daRighe(d && d.zusterna, 30, FONTE_VETERCEK) },
    grado:       { nome: "Grado",        leggi: d => daRighe(d && d.grado, 30, FONTE_VETERCEK) },
    marinajulia: { nome: "Marina Julia", leggi: d => daRighe(d && d.marinajulia, 30, FONTE_PC) },
    lignano:     { nome: "Lignano",      leggi: d => daRighe(d && d.lignano, 30, FONTE_PC) },
    pirano:      { nome: "Pirano",       leggi: leggiPirano },
    preluka:     { nome: "Preluka",      leggi: d => daRighe(d && d.preluka, 30, FONTE_VETERCEK) },
    antenal:     { nome: "Antenal",      leggi: d => daRighe(d && d.antenal, 30, FONTE_VETERCEK) },
    lisignano:   { nome: "Lisignano",    leggi: d => daRighe(d && d.liznjan, 30, FONTE_VETERCEK) },
    premantura:  { nome: "Premantura",   leggi: d => daRighe(d && d.premantura, 30, FONTE_VETERCEK) }
  };
  /* Webcam: le stesse della home. Le immagini si ricaricano da sole; i video partono al tocco. */
  const CAM = {
    barcola:    { nome: "Barcola", img: "https://content.meteobridge.com/cam/98c72e78ea6476e8074295ab40c6a429/camplus.jpg" },
    grado:      { nome: "Grado", img: "https://cam.kitelifefvg.it/webcam_grado.php" },
    svbg:       { nome: "SVBG Grignano", hls: "https://webcam.svbg.it/webcam.m3u8" },
    sistiana:   { nome: "Sistiana", sistiana: true },
    saturnia:   { nome: "Saturnia", iframe: "https://rtsp.me/embed/kyztSFeT/" },
    monfalcone: { nome: "Marina di Monfalcone", iframe: "https://marinamonfalcone.panomax.com/" },
    zusterna:   { nome: "Zusterna", youtube: "LD8GEJzTnCc" }
  };
  const WG = { trieste: { nome: "Trieste", spot: 49156 }, grado: { nome: "Grado", spot: 49154 } };

  /* ---------------- catalogo dei riquadri ---------------- */
  const CATEGORIE = [
    { id: "surf", nome: "Surfometri" },
    { id: "cent", nome: "Centraline" },
    { id: "cam", nome: "Webcam" },
    { id: "bora", nome: "Bora e barometro" },
    { id: "prev", nome: "Previsioni" },
    { id: "mappa", nome: "Mappe" }
  ];
  const TIPO = { surf: "Surfometro", cent: "Centralina", cam: "Webcam", bora: "Bora", prev: "Previsioni", mappa: "Mappa" };
  const CATALOGO = [];
  Object.keys(SURF).forEach(k => CATALOGO.push({ id: "surf-" + k, cat: "surf", chiave: k, nome: SURF[k].nome, sub: "Parola e scala del vento" }));
  Object.keys(STAZIONI).forEach(k => CATALOGO.push({ id: "cent-" + k, cat: "cent", chiave: k, nome: STAZIONI[k].nome, sub: "Media-raffica e direzione" }));
  Object.keys(CAM).forEach(k => CATALOGO.push({ id: "cam-" + k, cat: "cam", chiave: k, nome: CAM[k].nome,
    sub: CAM[k].img ? "Immagine che si aggiorna da sola" : "Video dal vivo, parte al tocco" }));
  CATALOGO.push(
    { id: "spinta", cat: "bora", nome: "Spinta della Bora", sub: "Maribor − Trieste, prossime 18 ore" },
    { id: "baro", cat: "bora", nome: "Barometro Trieste", sub: "hPa e variazione in 3 ore" },
    { id: "wg-trieste", cat: "prev", chiave: "trieste", nome: "Windguru Trieste", sub: "Tabella a ore, modello WG" },
    { id: "wg-grado", cat: "prev", chiave: "grado", nome: "Windguru Grado", sub: "Tabella a ore, modello WG" },
    { id: "osmer", cat: "prev", nome: "Bollettino FVG", sub: "ARPA FVG - S.O.C. OSMER e GRN" },
    { id: "mappa-golfo", cat: "mappa", chiave: "golfo", nome: "Mappa Golfo", sub: "Vento misurato · una mappa per volta" },
    { id: "mappa-istria", cat: "mappa", chiave: "istria", nome: "Mappa Istria", sub: "Vento misurato · una mappa per volta" }
  );
  function voce(id) { return CATALOGO.find(x => x.id === id) || null; }

  /* ---------------- griglie e stato salvato ---------------- */
  /* "CxR" = colonne x righe. Le griglie larghe servono su tablet e computer; se una pagina
     così si apre su uno schermo stretto, i riquadri si ridispongono su 2 colonne. */
  const GRIGLIE = [
    { id: "1x1", c: 1, r: 1 }, { id: "1x2", c: 1, r: 2 }, { id: "2x2", c: 2, r: 2 }, { id: "1x3", c: 1, r: 3 },
    { id: "2x3", c: 2, r: 3 }, { id: "3x2", c: 3, r: 2, largo: true }, { id: "4x2", c: 4, r: 2, largo: true },
    { id: "3x3", c: 3, r: 3, largo: true }
  ];
  function griglia(id) { return GRIGLIE.find(g => g.id === id) || GRIGLIE[2]; }
  const mqLargo = window.matchMedia("(min-width: 900px)");
  function disposizione(g) {
    const n = g.c * g.r;
    return (g.largo && !mqLargo.matches) ? { c: 2, r: Math.ceil(n / 2), n: n } : { c: g.c, r: g.r, n: n };
  }

  const CHIAVE = "vt-app-v1";
  function nuovoId() { return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function predefinito() {
    const largo = mqLargo.matches;
    return {
      v: 1, attiva: 0,
      pagine: [
        { id: nuovoId(), nome: "Golfo", griglia: largo ? "4x2" : "2x2", riquadri: largo
          ? ["surf-barcola", "cent-trieste", "cent-grisa", "cent-muggia", "spinta", "baro", "cam-barcola", "wg-trieste"]
          : ["surf-barcola", "cent-trieste", "spinta", "cam-barcola"] },
        { id: nuovoId(), nome: "Grado", griglia: "1x3", riquadri: ["surf-grado", "wg-grado", "cam-grado"] },
        { id: nuovoId(), nome: "Istria", griglia: "2x2", riquadri: ["cent-pirano", "cent-antenal", "cent-lisignano", "cent-premantura"] }
      ]
    };
  }
  function valido(s) {
    return !!(s && s.v === 1 && Array.isArray(s.pagine) && s.pagine.length &&
      s.pagine.every(p => p && typeof p.id === "string" && typeof p.nome === "string" && Array.isArray(p.riquadri)));
  }
  function leggiStato() {
    try {
      const s = JSON.parse(localStorage.getItem(CHIAVE));
      if (valido(s)) { s.attiva = Math.min(Math.max(0, s.attiva | 0), s.pagine.length - 1); return s; }
    } catch (e) { /* storage bloccato o rovinato: si riparte dalle pagine pronte */ }
    return predefinito();
  }
  function salva() {
    try { localStorage.setItem(CHIAVE, JSON.stringify(stato)); } catch (e) { /* finestra privata: resta in memoria */ }
  }
  let stato = leggiStato();

  /* ---------------- dati ---------------- */
  let ultimiDati = null, ultimoOk = 0, datiInRitardo = false;
  const script = {};
  function caricaScript(src, sempreNuovo) {
    if (!sempreNuovo && script[src]) return script[src];
    const p = new Promise((ok, ko) => {
      const s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = ok; s.onerror = ko;
      document.head.appendChild(s);
    });
    if (!sempreNuovo) script[src] = p;
    return p;
  }

  /* Spinta della Bora: stessa richiesta di spinta-bora.js (12 h indietro, 36 avanti). */
  const MARIBOR = [46.5547, 15.6459], TRIESTE = [45.6495, 13.7768];
  const spinta = { dati: null, t: 0, inCorso: null, errore: false };
  function caricaSpinta() {
    if (spinta.inCorso) return spinta.inCorso;
    if (spinta.dati && Date.now() - spinta.t < 10 * 60000) return Promise.resolve(spinta.dati);
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + MARIBOR[0] + "," + TRIESTE[0] +
      "&longitude=" + MARIBOR[1] + "," + TRIESTE[1] +
      "&current=pressure_msl&hourly=pressure_msl&past_hours=12&forecast_hours=36&timezone=Europe%2FRome";
    spinta.inCorso = fetch(url)
      .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(j => {
        if (!Array.isArray(j) || j.length < 2) throw new Error("risposta inattesa");
        const mb = j[0], ts = j[1], tempi = mb.hourly.time, serie = [];
        for (let i = 0; i < tempi.length; i++) {
          const a = mb.hourly.pressure_msl[i], b = ts.hourly.pressure_msl[i];
          serie.push(a == null || b == null ? null : Math.round((a - b) * 10) / 10);
        }
        const t0 = Date.parse(tempi[0] + ":00Z"), tn = Date.parse(mb.current.time + ":00Z");
        spinta.dati = {
          tempi: tempi, serie: serie, xOra: (tn - t0) / 3600000, adesso: mb.current.time,
          ora: Math.round((mb.current.pressure_msl - ts.current.pressure_msl) * 10) / 10
        };
        spinta.t = Date.now();
        spinta.errore = false;
        return spinta.dati;
      })
      .catch(e => { spinta.errore = true; throw e; })
      .finally(() => { spinta.inCorso = null; });
    return spinta.inCorso;
  }
  const FASCE_SPINTA = [
    { nome: "Nessuna spinta", colore: "#98a4ad" },
    { nome: "Spinta debole", colore: "#b1bcc4" },
    { nome: "Genesi della Bora", colore: "#f0f43c" },
    { nome: "Bora consistente", colore: "#ff9f43" },
    { nome: "Bora forte", colore: "#ff665e" }
  ];
  function fasciaSpinta(v) { return v < 0 ? 0 : v < 3.5 ? 1 : v < 5 ? 2 : v < 8 ? 3 : 4; }

  /* Barometro: Protezione Civile FVG, Trieste molo, sensore 17; tendenza = adesso − 3 ore fa. */
  const baro = { dati: null, t: 0, inCorso: null, provato: false };
  function caricaBaro() {
    if (baro.inCorso) return baro.inCorso;
    if (baro.provato && Date.now() - baro.t < 5 * 60000) return Promise.resolve(baro.dati);
    baro.inCorso = fetch("https://monitor.protezionecivile.fvg.it/api/stations/212/measures?sensor_id=17")
      .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(j => {
        const m = (j && j.measures || []).filter(x => typeof x.value === "number" && x.dt)
          .map(x => ({ t: Date.parse(x.dt.replace(" ", "T") + "Z"), p: x.value }))
          .sort((a, b) => a.t - b.t);
        baro.dati = null;
        if (m.length) {
          const ultimo = m[m.length - 1];
          let prima = null, scarto = Infinity;
          m.forEach(x => {
            const d = Math.abs(x.t - (ultimo.t - 3 * 3600000));
            if (d <= 15 * 60000 && d < scarto) { prima = x; scarto = d; }
          });
          if (prima && Date.now() - ultimo.t <= 45 * 60000) {
            baro.dati = { p: ultimo.p, delta: Math.round((ultimo.p - prima.p) * 10) / 10, t: new Date(ultimo.t) };
          }
        }
        baro.provato = true;
        baro.t = Date.now();
        return baro.dati;
      })
      .catch(e => { baro.provato = true; baro.t = Date.now(); baro.dati = null; throw e; })
      .finally(() => { baro.inCorso = null; });
    return baro.inCorso;
  }

  /* ---------------- pezzi dei riquadri ---------------- */
  const ICONA = {
    piu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    cam: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="4"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4z"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    cerca: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    indietro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
  };
  function freccia(deg) {
    // la freccia indica dove va il vento: disegnata da nord verso sud, poi ruotata
    return '<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + deg + 'deg)"><path d="M12 3v17"/><path d="M6 14l6 6 6-6"/></svg>';
  }
  function testa(tipo, nome, eta, vecchio) {
    return '<div class="r-testa"><span class="r-tipo">' + esc(tipo) + '</span><span class="r-eta' + (vecchio ? " vecchio" : "") + '">' +
      esc(eta || "") + '</span></div><h2 class="r-nome">' + esc(nome) + "</h2>";
  }
  function avviso(html) { return '<div class="r-corpo"><p class="r-avviso">' + html + "</p></div>"; }
  function avvisoVecchio(m) {
    return avviso("<strong>Centralina ferma.</strong> L'ultimo dato " +
      (m.ts ? "è delle " + oraHHMM(m.ts) + " (" + etaLunga(m.min) + ")" : "non ha orario") + ": non è il vento di adesso.");
  }
  function scala(avg, gust) {
    const fasce = [[20, "#888780"], [12.5, "#2AA198"], [12.5, "#6FA83C"], [17.5, "#4E8718"], [25, "#2F5A0E"], [12.5, "#D63A3A"]];
    return '<div class="scala" aria-hidden="true"><div class="fasce">' +
      fasce.map(f => '<i style="width:' + f[0] + "%;background:" + f[1] + '"></i>').join("") + "</div>" +
      '<span class="tacca t-media" style="left:' + posSurf(avg) + '%"></span>' +
      (gust != null ? '<span class="tacca t-raffica" style="left:' + posSurf(gust) + '%"></span>' : "") + "</div>";
  }
  function spark(serie) {
    if (!serie || serie.length < 3) return "";
    const max = Math.max(5, ...serie), passo = 100 / (serie.length - 1);
    const punti = serie.map((v, i) => (i * passo).toFixed(1) + "," + (28 - v / max * 26).toFixed(1)).join(" ");
    return '<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="' + punti + '" stroke="#f0f43c" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
  }

  /* ---------------- riquadri ---------------- */
  /* Ogni riquadro: { aggiorna() } ridisegna con gli ultimi dati, { monta() } parte la prima
     volta che la sua pagina si vede (webcam, Windguru, mappa: niente banda sprecata). */
  function rSurf(el, k) {
    const spot = SURF[k];
    function aggiorna() {
      if (!ultimiDati) { el.innerHTML = testa("Surfometro", spot.nome, "") + avviso("Carico i dati…"); return; }
      const m = spot.leggi(ultimiDati);
      if (!m || m.avg == null) { el.innerHTML = testa("Surfometro", spot.nome, "") + avviso("<strong>Dati non disponibili</strong> in questo momento."); return; }
      if (m.vecchio) { el.innerHTML = testa("Surfometro", spot.nome, m.ts ? "alle " + oraHHMM(m.ts) : "", true) + avvisoVecchio(m); return; }
      const b = verdetto(m.parolaSu != null ? m.parolaSu : m.avg);
      el.innerHTML = testa("Surfometro", spot.nome, etaBreve(m.min)) +
        '<div class="r-corpo"><div class="surf-parola" style="display:flex;flex-direction:column;gap:8px;min-width:0">' +
          '<span class="parola" style="background:' + b.bg + ";color:" + b.ink + '">' + esc(b.txt) + "</span>" +
          '<p class="glossa">' + esc(b.gloss.charAt(0).toUpperCase() + b.gloss.slice(1)) + "</p></div>" +
          '<div class="vento-riga">' + esc(ventoTesto(m.avg, m.gust, m.dir)) + "</div></div>" +
        scala(m.avg, m.gust) + (m.nota ? '<p class="r-piede">' + esc(m.nota) + "</p>" : "");
    }
    return { aggiorna: aggiorna };
  }

  function rCent(el, k) {
    const st = STAZIONI[k];
    function aggiorna() {
      if (!ultimiDati) { el.innerHTML = testa("Centralina", st.nome, "") + avviso("Carico i dati…"); return; }
      const m = st.leggi(ultimiDati);
      if (!m || m.avg == null) { el.innerHTML = testa("Centralina", st.nome, "") + avviso("<strong>Dati non disponibili</strong> in questo momento."); return; }
      if (m.vecchio) { el.innerHTML = testa("Centralina", st.nome, m.ts ? "alle " + oraHHMM(m.ts) : "", true) + avvisoVecchio(m) + (m.fonte ? '<p class="r-piede">' + m.fonte + "</p>" : ""); return; }
      const sotto = [];
      if (m.temp != null) sotto.push("Aria " + n1(m.temp) + " °C");
      if (m.mare != null) sotto.push("mare " + n1(m.mare) + " °C");
      el.innerHTML = testa("Centralina", st.nome, etaBreve(m.min)) +
        '<div class="r-corpo">' +
          '<div class="big"><b>' + ktIntervallo(m.avg, m.gust) + "</b><i>kt</i></div>" +
          (m.dir != null ? '<div class="dir">' + freccia(m.dir) + "<span>" + gradi3(m.dir) + " " + gradiInDirezione(m.dir) + "</span></div>" : "") +
          (sotto.length ? '<span class="r-sotto">' + sotto.join(" · ") + "</span>" : "") +
        "</div>" + spark(m.serie) + (m.fonte ? '<p class="r-piede">' + m.fonte + "</p>" : "");
    }
    return { aggiorna: aggiorna };
  }

  function rSpinta(el) {
    const NOME = "Spinta della Bora";
    function aggiorna() {
      const s = spinta.dati;
      if (!s) {
        el.innerHTML = testa("Solo bora · NE", NOME, "") + avviso(spinta.errore ? "<strong>Open-Meteo non risponde</strong>, riprovo tra poco." : "Carico i dati…");
        return;
      }
      const f = FASCE_SPINTA[fasciaSpinta(s.ora)];
      const iOra = Math.floor(s.xOra), da = Math.max(0, iOra - 6), a = Math.min(s.serie.length - 1, iOra + 18);
      const vals = s.serie.slice(da, a + 1);
      const max = Math.max(6, ...vals.filter(v => v != null).map(v => v + 1));
      const W = vals.length * 10, yS = 60 - 3.5 / max * 58;
      let barre = "";
      vals.forEach((v, j) => {
        if (v == null) return;
        const i = da + j, h = Math.max(1, Math.max(0, v) / max * 58);
        const colore = i === iOra ? "#f0f43c" : i < iOra ? "#45566a" : (v >= 3.5 ? "#ff9f43" : "#8a99a6");
        barre += '<rect x="' + (j * 10 + 1) + '" y="' + (60 - h).toFixed(1) + '" width="8" height="' + h.toFixed(1) + '" fill="' + colore + '"/>';
      });
      // adesso sopra la soglia, oppure la prima ora davanti in cui la supera
      let frase = "Sotto la soglia di 3,5 hPa nelle prossime 18 ore";
      if (s.ora >= 3.5) frase = "Sopra la soglia di 3,5 hPa";
      else {
        for (let i = iOra + 1; i <= a; i++) {
          if (s.serie[i] == null || s.serie[i] < 3.5) continue;
          const t = s.tempi[i], oggi = s.adesso.slice(0, 10) === t.slice(0, 10);
          frase = "Supera la soglia di 3,5 hPa " + (oggi ? "alle " : "domani alle ") + t.slice(11, 13);
          break;
        }
      }
      el.innerHTML = testa("Solo bora · NE", NOME, s.adesso.slice(11, 16)) +
        '<div class="r-corpo">' +
          '<div class="big"><b>' + (s.ora > 0 ? "+" : s.ora < 0 ? "−" : "") + n1(Math.abs(s.ora)) + "</b><i>hPa</i></div>" +
          '<span class="fascia" style="color:' + f.colore + ";border-color:" + f.colore + '">' + f.nome + "</span>" +
          '<span class="r-sotto">' + esc(frase) + "</span>" +
        "</div>" +
        '<figure class="grafico" style="margin:0"><svg viewBox="0 0 ' + W + ' 62" preserveAspectRatio="none" role="img" aria-label="Spinta da 6 ore fa a tra 18 ore">' +
          '<line x1="0" y1="60.5" x2="' + W + '" y2="60.5" stroke="#2a343d"/>' + barre +
          '<line x1="0" y1="' + yS.toFixed(1) + '" x2="' + W + '" y2="' + yS.toFixed(1) + '" stroke="#ff665e" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>' +
          '<figcaption class="leg"><span>6 h fa</span><span class="soglia">soglia 3,5</span><span>tra 18 h</span></figcaption></figure>' +
        '<p class="r-piede">Stima di modello <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>, non una misura</p>';
    }
    return { aggiorna: aggiorna };
  }

  function rBaro(el) {
    function aggiorna() {
      const b = baro.dati;
      if (!b) {
        el.innerHTML = testa("Barometro", "Trieste molo", "") +
          avviso(baro.provato ? "<strong>Barometro non disponibile:</strong> manca un dato recente con il valore di 3 ore prima." : "Carico i dati…") +
          '<p class="r-piede">' + FONTE_PC + "</p>";
        return;
      }
      const su = b.delta >= 1, giu = b.delta <= -1;
      const rot = su ? -90 : giu ? 90 : 0;
      el.innerHTML = testa("Barometro", "Trieste molo", etaBreve(minDa(b.t))) +
        '<div class="r-corpo">' +
          '<div class="big"><b>' + n1(b.p) + "</b><i>hPa</i></div>" +
          '<span class="badge"><svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + rot + 'deg)"><path d="M4 12h15m-5-5 5 5-5 5"/></svg>' +
            (b.delta > 0 ? "+" : b.delta < 0 ? "−" : "±") + n1(Math.abs(b.delta)) + " hPa</span>" +
          '<span class="r-sotto">nelle ultime 3 ore · <a href="/guida/pressione/">cosa vuol dire</a></span>' +
        "</div>" + '<p class="r-piede">' + FONTE_PC + "</p>";
    }
    return { aggiorna: aggiorna };
  }

  function rOsmer(el) {
    const ETICH = { oggi: "Oggi", domani: "Domani", dopodomani: "Dopodomani" };
    function aggiorna() {
      const g = ultimiDati && Array.isArray(ultimiDati.osmer) ? ultimiDati.osmer.filter(x => x && x.testo) : [];
      if (!g.length) {
        el.innerHTML = testa("Previsioni", "Bollettino FVG", "") + avviso(ultimiDati ? "<strong>Bollettino non disponibile</strong> in questo momento." : "Carico i dati…");
        return;
      }
      el.innerHTML = testa("Previsioni", "Bollettino FVG", "") +
        '<div class="scorri">' + g.map(x => '<p class="testo-lungo" style="margin-bottom:10px"><strong style="color:#f4f7f8">' +
          esc(ETICH[x.giorno] || x.giorno || "") + "</strong> " + esc(x.testo) + "</p>").join("") + "</div>" +
        '<p class="r-piede">ARPA FVG - S.O.C. OSMER e GRN</p>';
    }
    return { aggiorna: aggiorna };
  }

  function rCam(el, k) {
    const c = CAM[k];
    let ultimoScatto = 0;
    function eta() {
      if (k === "barcola" && ultimiDati && ultimiDati.camBarcola && ultimiDati.camBarcola.etaMin != null) return etaBreve(ultimiDati.camBarcola.etaMin);
      return c.img ? "" : "dal vivo";
    }
    function ferma() {
      // Barcola: l'età dello scatto la legge il proxy; oltre 3 ore la webcam è ferma (come in home)
      return k === "barcola" && ultimiDati && ultimiDati.camBarcola && ultimiDati.camBarcola.etaMin > 180;
    }
    el.innerHTML = testa("Webcam", c.nome, eta()) + '<div class="cam"></div>';
    const box = el.querySelector(".cam");
    function scatta() {
      const img = box.querySelector("img");
      if (!img) return;
      img.src = c.img + (c.img.indexOf("?") < 0 ? "?" : "&") + "ts=" + Date.now();
      ultimoScatto = Date.now();
    }
    let montata = false, inPausa = false;
    function monta() {
      montata = true;
      if (c.img) {
        if (ferma()) { inPausa = true; box.innerHTML = "<div class=\"ferma\">Webcam ferma: l'ultima immagine ha più di 3 ore.</div>"; return; }
        box.innerHTML = '<img alt="Webcam ' + esc(c.nome) + '" decoding="async">';
        box.querySelector("img").addEventListener("error", () => {
          box.innerHTML = '<div class="ferma">Webcam non raggiungibile in questo momento.</div>';
        });
        scatta();
      } else {
        box.innerHTML = '<button type="button" class="avvia">' + ICONA.play + "<span>Guarda la webcam</span></button>";
        box.querySelector(".avvia").addEventListener("click", () => avviaVideo(box, c));
      }
    }
    function aggiorna() {
      const e = el.querySelector(".r-eta");
      if (e) e.textContent = eta();
      if (!c.img || !montata) return;
      if (ferma()) {
        if (!inPausa) { inPausa = true; box.innerHTML = "<div class=\"ferma\">Webcam ferma: l'ultima immagine ha più di 3 ore.</div>"; }
        return;
      }
      if (inPausa) { inPausa = false; monta(); return; }
      // ogni 2 minuti un'immagine nuova; dopo un errore si riprova da capo
      if (Date.now() - ultimoScatto > 2 * 60000) { if (box.querySelector("img")) scatta(); else monta(); }
    }
    return { aggiorna: aggiorna, monta: monta };
  }
  function avviaVideo(box, c) {
    if (c.iframe || c.youtube) {
      const src = c.youtube ? "https://www.youtube.com/embed/" + c.youtube + "?autoplay=1&mute=1&playsinline=1&rel=0" : c.iframe;
      box.innerHTML = '<iframe title="Webcam ' + esc(c.nome) + '" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture" src="' + src + '"></iframe>';
      return;
    }
    if (c.sistiana) {
      // l'host del video cambia: l'indirizzo giusto lo dà l'API JSONP di whatsupcams (callback fisso "streamData")
      window.streamData = json => caricaHls(box, json && json.hls && json.hls.url ? json.hls.url : "https://cdn-008.whatsupcams.com/hls/it_sistiana01.m3u8");
      caricaScript("https://www.whatsupcams.com/cdn-api/streams/it_sistiana01?jsonp=true", true).catch(() => window.streamData(null));
      return;
    }
    caricaHls(box, c.hls);
  }
  /* Video HLS: Safari lo legge da solo, gli altri con hls.js caricato solo adesso. */
  function caricaHls(box, src) {
    box.innerHTML = '<video controls autoplay muted playsinline></video>';
    const video = box.querySelector("video");
    video.addEventListener("loadedmetadata", () => { video.play().catch(() => {}); });
    let tentativi = 0;
    const offline = () => { box.innerHTML = '<div class="ferma">Webcam non in linea in questo momento.</div>'; };
    const errore = () => { if (++tentativi <= 1) { setTimeout(parti, 4000); return; } offline(); };
    const nativo = !!video.canPlayType("application/vnd.apple.mpegurl");
    video.addEventListener("error", () => { if (nativo) errore(); });
    function parti() {
      if (!nativo && window.Hls && window.Hls.isSupported()) {
        const h = new window.Hls();
        h.loadSource(src);
        h.attachMedia(video);
        h.on(window.Hls.Events.ERROR, (ev, dati) => { if (dati && dati.fatal) { h.destroy(); errore(); } });
      } else {
        video.src = src + (src.indexOf("?") < 0 ? "?" : "&") + "r=" + tentativi;
        video.load();
      }
    }
    if (nativo || window.Hls) parti();
    else caricaScript("https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js").then(parti, offline);
  }

  let wgConta = 0;
  function rWg(el, k) {
    const w = WG[k];
    el.innerHTML = testa("Previsioni", "Windguru " + w.nome, "") + '<div class="scorri wg"><p class="wg-carico">Windguru arriva quando apri la pagina.</p></div>';
    const box = el.querySelector(".scorri");
    function monta() {
      // come footer-widgets.js: un segnaposto <script id=uid> e il widget che si scrive lì
      const uid = "wg_app_" + w.spot + "_" + (++wgConta);
      box.innerHTML = '<p class="wg-carico">Carico Windguru…</p>';
      const segnaposto = document.createElement("script");
      segnaposto.id = uid;
      box.appendChild(segnaposto);
      const params = ["s=" + w.spot, "m=100", "uid=" + uid, "wj=knots", "tj=c", "waj=m", "tij=cm", "odh=0", "doh=24",
        "fhours=72", "hrsm=1", "vt=forecasts", "lng=it", "p=WINDSPD,GUST,SMER,TMP,APCP1s"];
      const s = document.createElement("script");
      s.src = "https://www.windguru.cz/js/widget.php?" + params.join("&");
      s.async = true;
      s.onload = () => { const c = box.querySelector(".wg-carico"); if (c) c.remove(); };
      s.onerror = () => { box.innerHTML = '<p class="wg-carico">Windguru non risponde, riprova tra poco.</p>'; };
      segnaposto.parentNode.insertBefore(s, segnaposto);
    }
    return { monta: monta };
  }

  /* La mappa (mappa-golfo.js) è una sola per pagina web: la ospita il primo riquadro
     mappa che si incontra scorrendo le pagine; gli altri dicono dove si trova. */
  let mappaPronta = false;
  function rMappa(el, k, ospite, doveSta) {
    const nome = k === "istria" ? "Istria" : "Golfo";
    el.innerHTML = testa("Mappa", nome, "vento misurato") + '<div class="mappa-box"></div>';
    const box = el.querySelector(".mappa-box");
    if (!ospite) {
      box.innerHTML = '<p class="r-avviso">Si può tenere una mappa per volta: adesso è nella pagina <strong style="color:#f4f7f8">' + esc(doveSta) + "</strong>.</p>";
      return {};
    }
    function monta() {
      box.innerHTML = '<svg id="appMappa" viewBox="0 0 762 1000" role="img" aria-label="Vento misurato nel Golfo di Trieste e in Istria"></svg>';
      caricaScript("/mappa-golfo.js?v=20261022").then(() => {
        if (!window.MappaGolfo || !document.getElementById("appMappa")) return;
        window.MappaGolfo.init("appMappa");
        window.MappaGolfo.vista(k);
        mappaPronta = true;
        if (ultimiDati) window.MappaGolfo.render(ultimiDati);
        if (window.MappaGolfo.caricaMambo) window.MappaGolfo.caricaMambo();
      }, () => { box.innerHTML = '<p class="r-avviso">Mappa non disponibile in questo momento.</p>'; });
    }
    return { monta: monta };
  }

  function creaRiquadro(pag, id, i) {
    const v = id ? voce(id) : null;
    if (!v) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "riquadro vuoto";
      b.innerHTML = ICONA.piu + "<span>Scegli cosa mostrare</span>";
      b.addEventListener("click", () => apriEditor(i));
      pag.appendChild(b);
      return {};
    }
    const el = document.createElement("section");
    el.className = "riquadro t-" + v.cat;
    el.setAttribute("aria-label", TIPO[v.cat] + " " + v.nome);
    pag.appendChild(el);
    if (v.cat === "surf") return rSurf(el, v.chiave);
    if (v.cat === "cent") return rCent(el, v.chiave);
    if (v.cat === "cam") return rCam(el, v.chiave);
    if (v.id === "spinta") return rSpinta(el);
    if (v.id === "baro") return rBaro(el);
    if (v.id === "osmer") return rOsmer(el);
    if (v.id.indexOf("wg-") === 0) return rWg(el, v.chiave);
    if (v.cat === "mappa") {
      const ospite = !mappaOspite;
      if (ospite) mappaOspite = pagCorrente;
      return rMappa(el, v.chiave, ospite, mappaOspite && mappaOspite.nome);
    }
    return {};
  }

  /* ---------------- pagine ---------------- */
  const elPagine = document.getElementById("pagine");
  const elSchede = document.getElementById("schede");
  const elNome = document.getElementById("nomePagina");
  const elOra = document.getElementById("ora");
  let viste = [];                 // una per pagina: { el, riquadri, montata }
  let mappaOspite = null, pagCorrente = null;

  function disegnaTutto() {
    elPagine.innerHTML = "";
    viste = [];
    mappaOspite = null;
    mappaPronta = false;
    stato.pagine.forEach(p => {
      const d = disposizione(griglia(p.griglia));
      const el = document.createElement("section");
      el.className = "pagina";
      el.setAttribute("aria-label", "Pagina " + p.nome);
      el.style.setProperty("--c", d.c);
      el.style.setProperty("--r", d.r);
      el.hidden = true;
      elPagine.appendChild(el);
      pagCorrente = p;
      const riquadri = [];
      for (let i = 0; i < d.n; i++) riquadri.push(creaRiquadro(el, p.riquadri[i] || null, i));
      viste.push({ el: el, riquadri: riquadri, montata: false });
    });
    disegnaSchede();
    mostra(stato.attiva);
    aggiornaTutti();
  }
  function disegnaSchede() {
    elSchede.innerHTML = "";
    stato.pagine.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "scheda";
      b.textContent = p.nome;
      if (i === stato.attiva) b.setAttribute("aria-current", "page");
      b.addEventListener("click", () => mostra(i));
      elSchede.appendChild(b);
    });
    const piu = document.createElement("button");
    piu.type = "button";
    piu.className = "scheda piu";
    piu.setAttribute("aria-label", "Aggiungi una pagina");
    piu.innerHTML = ICONA.piu;
    piu.addEventListener("click", () => apriEditor(0, true));
    elSchede.appendChild(piu);
  }
  function mostra(i) {
    i = Math.min(Math.max(0, i), stato.pagine.length - 1);
    stato.attiva = i;
    viste.forEach((v, j) => { v.el.hidden = j !== i; });
    Array.prototype.forEach.call(elSchede.querySelectorAll(".scheda:not(.piu)"), (b, j) => {
      if (j === i) { b.setAttribute("aria-current", "page"); b.scrollIntoView({ block: "nearest", inline: "nearest" }); }
      else b.removeAttribute("aria-current");
    });
    elNome.textContent = stato.pagine[i].nome;
    document.title = stato.pagine[i].nome + " · Vento Trieste";
    const v = viste[i];
    if (v && !v.montata) {
      v.montata = true;
      v.riquadri.forEach(r => { if (r.monta) r.monta(); });
    }
    salva();
  }
  function aggiornaTutti() {
    viste.forEach(v => v.riquadri.forEach(r => { if (r.aggiorna) r.aggiorna(); }));
    aggiornaOra();
  }
  const fmtGiorno = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short" });
  function aggiornaOra() {
    const adesso = new Date(), g = fmtGiorno.format(adesso).replace(",", "");
    let t = g.charAt(0).toUpperCase() + g.slice(1) + " · " + oraHHMM(adesso);
    if (datiInRitardo) t += " · dati in ritardo, riprovo";
    elOra.textContent = t;
  }

  /* scorrere col dito tra le pagine, come sugli strumenti di bordo */
  let x0 = null, y0 = 0;
  elPagine.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || e.target.closest(".scorri, .mappa-box, .cam")) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  elPagine.addEventListener("touchend", e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) mostra(stato.attiva + (dx < 0 ? 1 : -1));
  }, { passive: true });

  /* ---------------- dati: lettura e giri successivi ---------------- */
  function caricaDati() {
    return window.VTDati.fetch().then(d => {
      ultimiDati = d;
      ultimoOk = Date.now();
      datiInRitardo = false;
      aggiornaTutti();
      if (mappaPronta && window.MappaGolfo) window.MappaGolfo.render(d);
    }, () => {
      datiInRitardo = true;
      aggiornaOra();
      setTimeout(() => { if (datiInRitardo) caricaDati(); }, 15000);
    });
  }
  function caricaTutto() {
    caricaDati();
    caricaSpinta().then(aggiornaTutti, aggiornaTutti);
    caricaBaro().then(aggiornaTutti, aggiornaTutti);
  }
  setInterval(() => { if (!document.hidden) caricaTutto(); }, 2 * 60000);
  setInterval(() => { if (!document.hidden) aggiornaTutti(); }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - ultimoOk > 60000) caricaTutto();
  });
  mqLargo.addEventListener("change", () => { if (edEl.hidden) disegnaTutto(); });

  /* ---------------- editor: griglia, riquadri, nome della pagina ---------------- */
  const edEl = document.getElementById("editor");
  let ed = null;   // { nuova, bozza: { id, nome, griglia, riquadri }, sel, cat, q }
  edEl.innerHTML =
    '<div class="ed-colonna">' +
      '<div class="ed-testa">' +
        '<button type="button" class="tasto" id="edAnnulla" aria-label="Annulla le modifiche">' + ICONA.indietro + "</button>" +
        '<div class="titolo"><span class="ora" id="edSopra">Modifica pagina</span><h2 id="edTitolo"></h2></div>' +
        '<button type="button" class="primario" id="edFatto">Fatto</button>' +
      "</div>" +
      '<div class="ed-sezione"><label class="etichetta" for="edNome">Nome della pagina</label>' +
        '<input class="campo" id="edNome" maxlength="24" autocomplete="off" enterkeyhint="done"></div>' +
      '<div class="ed-sezione"><h3 id="edGrigliaT">Griglia</h3><div class="griglie" role="group" aria-labelledby="edGrigliaT" id="edGriglie"></div></div>' +
      '<div class="ed-sezione"><h3>Tocca un riquadro per cambiarlo</h3><div class="anteprima" id="edAnteprima"></div></div>' +
      '<div class="ed-sezione"><h3 id="edSceltaT"></h3>' +
        '<label class="cerca">' + ICONA.cerca + '<span class="nascosto">Cerca</span>' +
          '<input type="search" id="edCerca" placeholder="Cerca spot, centralina, webcam…" autocomplete="off"></label>' +
        '<div class="categorie" role="group" aria-label="Tipo di riquadro" id="edCategorie"></div>' +
        '<div class="elenco" id="edElenco"></div>' +
      "</div>" +
      '<div class="ed-piede">' +
        '<div class="ed-azioni" id="edAzioni">' +
          '<button type="button" class="secondario" id="edSx">← Sposta</button>' +
          '<button type="button" class="secondario" id="edDx">Sposta →</button>' +
          '<button type="button" class="secondario pericolo" id="edElimina">Elimina pagina</button>' +
        "</div>" +
        '<p class="nota-salva">Le tue pagine restano su questo dispositivo. Presto potrai iscriverti con l\'email e ritrovarle anche sugli altri.</p>' +
      "</div>" +
    "</div>";
  const $ = id => document.getElementById(id);

  function catDi(id) { const v = voce(id); return v ? v.cat : null; }
  function apriEditor(sel, nuova) {
    const p = stato.pagine[stato.attiva];
    const bozza = nuova
      ? { id: nuovoId(), nome: "Pagina " + (stato.pagine.length + 1), griglia: mqLargo.matches ? "4x2" : "2x2", riquadri: [] }
      : { id: p.id, nome: p.nome, griglia: p.griglia, riquadri: p.riquadri.slice() };
    ed = { nuova: !!nuova, bozza: bozza, sel: sel || 0, cat: null, q: "" };
    ed.cat = catDi(bozza.riquadri[ed.sel]) || "surf";
    $("edSopra").textContent = nuova ? "Nuova pagina" : "Modifica pagina";
    $("edNome").value = bozza.nome;
    $("edCerca").value = "";
    $("edAzioni").hidden = !!nuova;
    edEl.hidden = false;
    edEl.scrollTop = 0;
    disegnaEditor();
    $("edAnnulla").focus();
  }
  function chiudiEditor() {
    edEl.hidden = true;
    ed = null;
    $("btnModifica").focus();
  }
  function disegnaEditor() {
    const b = ed.bozza, g = griglia(b.griglia), d = disposizione(g);
    if (ed.sel >= d.n) ed.sel = d.n - 1;
    $("edTitolo").textContent = b.nome || "Senza nome";

    // griglie: quelle larghe solo su tablet e computer (sul telefono si vede solo quella in uso)
    const elG = $("edGriglie");
    elG.innerHTML = "";
    GRIGLIE.forEach(x => {
      const spenta = x.largo && !mqLargo.matches;
      if (spenta && x.id !== b.griglia) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "g-tasto";
      btn.setAttribute("aria-pressed", String(x.id === b.griglia));
      btn.setAttribute("aria-label", "Griglia " + x.c + " colonne per " + x.r + " righe" + (spenta ? ", sul telefono su 2 colonne" : ""));
      let mini = "";
      for (let i = 0; i < x.c * x.r; i++) mini += "<i></i>";
      btn.innerHTML = '<span class="mini" aria-hidden="true" style="grid-template-columns:repeat(' + x.c + ',minmax(0,1fr));grid-template-rows:repeat(' + x.r + ',minmax(0,1fr))">' + mini + "</span>" +
        "<span>" + x.id + "</span>" + (spenta ? "<small>tablet</small>" : "");
      btn.addEventListener("click", () => { b.griglia = x.id; disegnaEditor(); });
      elG.appendChild(btn);
    });

    // anteprima dei riquadri
    const elA = $("edAnteprima");
    elA.style.gridTemplateColumns = "repeat(" + d.c + ", minmax(0, 1fr))";
    elA.style.gridTemplateRows = "repeat(" + d.r + ", minmax(0, 1fr))";
    elA.style.height = Math.min(320, Math.max(150, d.r * 66)) + "px";
    elA.innerHTML = "";
    for (let i = 0; i < d.n; i++) {
      const v = voce(b.riquadri[i]);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "a-cella";
      btn.setAttribute("aria-pressed", String(i === ed.sel));
      btn.setAttribute("aria-label", "Riquadro " + (i + 1) + ": " + (v ? TIPO[v.cat] + " " + v.nome : "vuoto"));
      btn.innerHTML = '<span class="n">' + (i + 1) + '</span><span style="display:flex;flex-direction:column;gap:1px;min-width:0;max-width:100%">' +
        '<span class="t">' + (v ? TIPO[v.cat] : "Vuoto") + '</span><span class="v">' + esc(v ? v.nome : "+ Scegli") + "</span></span>";
      btn.addEventListener("click", () => { ed.sel = i; if (v && !ed.q) ed.cat = v.cat; disegnaEditor(); });
      elA.appendChild(btn);
    }
    $("edSceltaT").textContent = "Cosa mostrare nel riquadro " + (ed.sel + 1);
    disegnaCatalogo();

    // sposta / elimina
    const i = stato.pagine.findIndex(p => p.id === b.id);
    $("edSx").disabled = i <= 0;
    $("edDx").disabled = i < 0 || i >= stato.pagine.length - 1;
    $("edElimina").disabled = stato.pagine.length <= 1;
  }
  function disegnaCatalogo() {
    const b = ed.bozza, n = disposizione(griglia(b.griglia)).n, usati = b.riquadri.slice(0, n);
    const q = ed.q.trim().toLowerCase();
    const elC = $("edCategorie");
    elC.innerHTML = "";
    CATEGORIE.forEach(c => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "c-tasto";
      btn.textContent = c.nome;
      btn.setAttribute("aria-pressed", String(!q && c.id === ed.cat));
      btn.addEventListener("click", () => { ed.cat = c.id; ed.q = ""; $("edCerca").value = ""; disegnaCatalogo(); });
      elC.appendChild(btn);
    });
    const lista = CATALOGO.filter(x => q
      ? (x.nome + " " + x.sub + " " + TIPO[x.cat]).toLowerCase().indexOf(q) >= 0
      : x.cat === ed.cat);
    const elE = $("edElenco");
    elE.innerHTML = "";
    lista.forEach(x => {
      const qui = usati[ed.sel] === x.id, dove = usati.indexOf(x.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "voce";
      btn.setAttribute("aria-pressed", String(qui));
      btn.innerHTML = '<span class="testi"><span class="nome">' + esc(q ? TIPO[x.cat] + " · " + x.nome : x.nome) + '</span><span class="sub">' + esc(x.sub) + "</span></span>" +
        (!qui && dove >= 0 ? '<span class="nota">già nel ' + (dove + 1) + "</span>" : "") + (qui ? ICONA.ok : "");
      btn.addEventListener("click", () => {
        while (b.riquadri.length < n) b.riquadri.push(null);
        b.riquadri[ed.sel] = x.id;
        disegnaEditor();
      });
      elE.appendChild(btn);
    });
    if (!lista.length) elE.innerHTML = '<p class="nota-salva">Niente con questo nome. Scrivici quale dato ti manca.</p>';
    if (usati[ed.sel]) {
      const vuota = document.createElement("button");
      vuota.type = "button";
      vuota.className = "secondario";
      vuota.textContent = "Svuota il riquadro " + (ed.sel + 1);
      vuota.addEventListener("click", () => { b.riquadri[ed.sel] = null; disegnaEditor(); });
      elE.appendChild(vuota);
    }
  }

  $("edNome").addEventListener("input", e => { ed.bozza.nome = e.target.value; $("edTitolo").textContent = e.target.value.trim() || "Senza nome"; });
  $("edNome").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });
  $("edCerca").addEventListener("input", e => { ed.q = e.target.value; disegnaCatalogo(); });
  $("edAnnulla").addEventListener("click", chiudiEditor);
  $("edFatto").addEventListener("click", () => {
    const b = ed.bozza, n = disposizione(griglia(b.griglia)).n;
    const pagina = { id: b.id, nome: b.nome.trim().slice(0, 24) || "Pagina", griglia: b.griglia, riquadri: b.riquadri.slice(0, n) };
    if (ed.nuova) { stato.pagine.push(pagina); stato.attiva = stato.pagine.length - 1; }
    else {
      const i = stato.pagine.findIndex(p => p.id === b.id);
      if (i >= 0) stato.pagine[i] = pagina;
    }
    salva();
    chiudiEditor();
    disegnaTutto();
  });
  function sposta(delta) {
    const i = stato.pagine.findIndex(p => p.id === ed.bozza.id), j = i + delta;
    if (i < 0 || j < 0 || j >= stato.pagine.length) return;
    const p = stato.pagine.splice(i, 1)[0];
    stato.pagine.splice(j, 0, p);
    stato.attiva = j;
    salva();
    disegnaTutto();
    disegnaEditor();
  }
  $("edSx").addEventListener("click", () => sposta(-1));
  $("edDx").addEventListener("click", () => sposta(1));
  $("edElimina").addEventListener("click", () => {
    const i = stato.pagine.findIndex(p => p.id === ed.bozza.id);
    if (i < 0 || stato.pagine.length <= 1) return;
    if (!window.confirm("Eliminare la pagina “" + stato.pagine[i].nome + "”?")) return;
    stato.pagine.splice(i, 1);
    stato.attiva = Math.min(i, stato.pagine.length - 1);
    salva();
    chiudiEditor();
    disegnaTutto();
  });
  edEl.addEventListener("keydown", e => { if (e.key === "Escape") chiudiEditor(); });
  $("btnModifica").addEventListener("click", () => apriEditor(0));

  /* ---------------- via ---------------- */
  disegnaTutto();
  caricaTutto();
  setInterval(aggiornaOra, 15000);
})();
