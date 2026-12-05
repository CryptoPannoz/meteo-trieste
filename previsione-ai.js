/* Vento Trieste_AI — la previsione dell'AI in cima a Previsioni, Lite e Pro (2 nov 2026).
   Alberto: "appena si apre, un box blu con scritto Vento Trieste_AI, un pulsante Informazioni e il
   risultato di quello che viene mandato su Telegram", "specificando chiaramente che le previsioni
   sono per Barcola". È la previsione della sera del bot @Ventotrieste_AI_bot: dal 10 nov 2026 parte
   quando finiscono le fasce, col buio (17:00 a novembre, 21:00 a fine giugno), non più alle 21.
   I dati vengono dal Worker ventotrieste-previsioni, GET /domani (la previsione e, dal 10 nov, la
   stessa tendina "Come l'ho fatta" del bot; niente testo o numeri delle regole, niente nomi). Si chiede quando si apre Previsioni, non a ogni visita.
   GoatCounter (eventi.js): "ai:box-visto" quando il box si riempie, una volta per pagina, e
   "ai:informazioni" per il pulsante; i clic sul link del bot li conta eventi.js. */
(function () {
  "use strict";
  var box = document.getElementById("aiPrevisione");
  var sezione = document.getElementById("previsioni");
  if (!box || !sezione) return;
  var locale = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1;
  var API = (locale ? "http://localhost:8787" : "https://ventotrieste-previsioni.bebroggi.workers.dev") + "/domani";
  var chiesta = false, contato = false;

  function e(x) {
    return String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // il vento medio come barra, una tacca ogni 4 kt (12 kt = 3 tacche, 20 = piena), come nel bot
  function barra(kt) {
    var n = Math.max(0, Math.min(5, Math.round((kt || 0) / 4))), s = "";
    for (var i = 0; i < 5; i++) s += '<i class="' + (i < n ? "on" : "") + '"></i>';
    return '<span class="ai-barra" aria-hidden="true">' + s + "</span>";
  }
  /* il meteo del giorno sotto il giudizio, come nel bot (5 dic 2026, Alberto: "metti anche indicazione del
     meteo generale come abbiamo su vento trieste, i gradi con emoticons sotto i 6°, temp acqua"): cielo con
     l'icona delle schede OSMER, minima e massima (🧊 se la media del giorno è sotto i 6 °C), pioggia dal
     20%, mare dalla boa MAMBO1 o da Pirano. I dati li manda il Worker (meteo.js di vento-previsioni). */
  var CIELO = { sereno: { codice: 0, nubi: 5, mm: 0 }, poco: { codice: 2, nubi: 30, mm: 0 }, variabile: { codice: 3, nubi: 60, mm: 0 },
    nuvoloso: { codice: 3, nubi: 90, mm: 0 }, pioggia: { codice: 63, mm: 5 }, temporale: { codice: 95, mm: 5 }, neve: { codice: 73, mm: 5 } };
  function rigaMeteo(d) {
    var m = d.meteo || {}, t = d.temperatura, freddo = typeof t === "number" && t < 6, parti = [], icona = "";
    if (m.parola) {
      if (CIELO[m.id] && typeof window.iconaMeteo === "function") icona = window.iconaMeteo(CIELO[m.id], "mo-ico");
      parti.push(e(m.parola));
    }
    var ghiaccio = freddo ? '<span role="img" aria-label="freddo, media del giorno sotto 6 gradi" title="Media del giorno sotto 6 °C">🧊</span> ' : "";
    if (typeof m.min === "number" && typeof m.max === "number") parti.push(ghiaccio + "min " + Math.round(m.min) + "° max " + Math.round(m.max) + "°");
    else if (freddo) parti.push(ghiaccio + t.toFixed(1).replace(".", ",") + "°");
    if (typeof m.pioggia === "number" && m.pioggia >= 20) parti.push("pioggia " + Math.round(m.pioggia) + "%");
    if (m.mare && typeof m.mare.t === "number") parti.push('<span title="' + e(m.mare.dove || "") + '">mare ' + Math.round(m.mare.t) + "°</span>");
    return parti.length ? '<p class="ai-meteo">' + icona + parti.join(" · ") + "</p>" : "";
  }
  /* la tabella sta sempre nel box (5 dic 2026, Alberto: "ora salta fuori dallo schermo"): col testo
     ingrandito del telefono o con le emoji larghe di Android le righe non ci stavano. Prima vanno via i
     gradi (resta ENE), poi la barra (il vento medio resta nei numeri). */
  function adatta() {
    var g = box.querySelector(".ai-giorno"), dt = g && g.querySelector(".ai-data");
    if (dt) {   // il giorno per esteso; se col testo grande del telefono non ci sta, "dom 7 dic"
      dt.textContent = dt.getAttribute("data-lunga");
      if (dt.scrollWidth > dt.clientWidth + 1) dt.textContent = dt.getAttribute("data-corta");   // tagliato coi puntini
    }
    var t = box.querySelector(".ai-tabella");
    if (!t || !t.clientWidth) return;
    t.classList.remove("senza-gradi", "senza-barra");
    if (t.scrollWidth > t.clientWidth + 1) t.classList.add("senza-gradi");
    if (t.scrollWidth > t.clientWidth + 1) t.classList.add("senza-barra");
  }
  var attesa = null;
  window.addEventListener("resize", function () { clearTimeout(attesa); attesa = setTimeout(adatta, 120); });
  // ora di Roma: per la previsione di oggi le fasce già finite si spengono
  function oraRoma() {
    return parseInt(new Date().toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false }), 10);
  }

  /* "Maggiori approfondimenti" (10 nov 2026, Alberto: "invece di Fasce e metodo, maggiori
     approfondimenti con tutta la scrittura che di solito fai sul bot"): il commento, le note fascia per
     fascia, "Come l'ho fatta" fonte per fonte, il conto delle regole, l'alternativa in Istria e, in
     fondo, il metodo fisso con le fonti come nell'articolo della guida. */
  var METODO = '<h4>Come nasce la previsione</h4><ol class="ai-metodo">' +
    "<li><b>Al buio</b>, quando finiscono le fasce, l'AI legge il bollettino ARPA FVG - S.O.C. OSMER e GRN, ALADIN, i modelli e la Spinta della Bora.</li>" +
    "<li><b>Il manuale</b>: applica le regole scritte da Alberto con chi esce a Barcola.</li>" +
    "<li><b>Fascia per fascia</b>: vento medio, raffica, direzione e giudizio da ⛏️⛏️ a 🌪️, le raffiche a parte.</li>" +
    "<li><b>Il giorno dopo</b> la confronta con il vento misurato e con i feedback su Telegram: dagli errori nascono regole nuove, approvate da Alberto.</li>" +
    '</ol><a class="ai-guida" href="/guida/vento-trieste-ai/">Come l\'abbiamo fatta →</a>';

  function disegna(d) {
    if (!contato && window.vtConta) { contato = true; window.vtConta("ai:box-visto"); }
    if (!d || d.vuota || !d.fasce) {
      box.innerHTML = '<p class="ai-vuota">Nessuna previsione per oggi. La prossima stasera alle ' + e((d && d.sera) || "17:00") + ", quando finiscono le fasce.</p>";
      return;
    }
    var oggi = d.quando === "oggi", ora = oraRoma();
    var righe = d.fasce.map(function (f) {
      var kt = f.media + (f.raffica > f.media ? "-" + f.raffica : "");
      var passata = oggi && ora >= parseInt(f.alle, 10);
      return '<div class="ai-riga' + (passata ? " passata" : "") + '" role="row">' +
        '<span class="ai-ore" role="cell">' + e(f.dalle) + "-" + e(f.alle) + "</span>" +
        '<span class="ai-b" role="cell">' + barra(f.media) + "</span>" +
        '<span class="ai-kt" role="cell">' + e(kt) + " kt</span>" +
        '<span class="ai-dir" role="cell">' + (f.cardinale ? e(f.cardinale) + ' <span class="ai-gradi">' + e(f.gradi) + "</span>" : "") + "</span>" +
        '<span class="ai-g" role="cell"' + (f.giudizio ? ' title="' + e(f.raffiche || "") + '"' : "") + ">" + e(f.giudizio || "") + "</span></div>";
    }).join("");
    var note = d.fasce.filter(function (f) { return f.raffiche || f.nota; }).map(function (f) {
      return "<li><b>" + e(f.dalle) + "-" + e(f.alle) + "</b> " + e([f.raffiche, f.nota].filter(Boolean).join(" · ")) + "</li>";
    }).join("");
    var app = d.approfondimenti || {};
    // il commento intero (sopra la tabella c'è solo la prima riga)
    var commento = (app.commento || []).slice(1).map(function (x) { return "<p>" + e(x) + "</p>"; }).join("");
    var come = (app.come || []).map(function (x) {
      return '<li class="ai-come-' + e(x.esito) + '"><span class="ai-segno" aria-hidden="true">' + e(x.segno) + "</span><span><b>" + e(x.fonte) + "</b>: " + e(x.testo) + "</span></li>";
    }).join("");
    var m = app.manuale;
    var conto = m ? '<p class="ai-conto">' + (m.versione ? "Manuale v" + e(m.versione) + " · " : "") + e(m.regole) + " regole: " + e(m.pro) + " a favore, " + e(m.contro) + " contro, " + e(m.neutre) + " neutre</p>" : "";
    var istria = app.istria && app.istria.length ? "<h4>" + e(app.istria[0]) + '</h4><pre class="ai-istria">' + app.istria.slice(1).map(e).join("\n") + "</pre>" : "";
    // niente più "Si esce / Non si esce" (5 dic 2026, Alberto: "togli giudizio tipo domani non esce, che
    // non è vero"): il giudizio con le raffiche, come nel bot
    /* per quando, in grande in cima (6 dic 2026, Alberto: "fai capire meglio che sono le previsioni per
       il giorno dopo"): la sera la pillola DOMANI col giorno per esteso, fino alle 17 OGGI; il sottotitolo
       sotto il nome dice solo per dove. Prima "Per Barcola · domani, dom 6 dic" in piccolo sotto il nome,
       e il meteo sotto il giudizio sembrava quello di adesso. */
    var sotto = document.querySelector("#previsioneAi .ai-sotto");
    if (sotto) sotto.textContent = "Previsione del vento per " + d.spot;
    var lungo = d.giorno ? new Date(d.giorno + "T12:00:00Z").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : d.data;
    var giorno = '<p class="ai-giorno' + (oggi ? " oggi" : "") + '"><span class="ai-quale">' + (oggi ? "Oggi" : "Domani") + "</span>" +
      '<span class="ai-data" data-lunga="' + e(lungo || d.data) + '" data-corta="' + e(d.data) + '">' + e(lungo || d.data) + "</span></p>";
    box.innerHTML = giorno +
      '<p class="ai-esito"><b>' + e(d.giudizio.sim) + " " + e(d.giudizio.nome) + "</b>" + (d.raffiche ? " · " + e(d.raffiche) : "") + "</p>" + rigaMeteo(d) +
      '<div class="ai-tabella" role="table" aria-label="Previsione fascia per fascia: ore, vento medio, media-raffica, direzione, giudizio">' + righe + "</div>" +
      (d.commento ? '<p class="ai-commento">' + e(d.commento) + "</p>" : "") +
      '<div class="ai-piede"><details class="ai-fasce"><summary>Maggiori approfondimenti</summary>' + commento +
        (note ? "<h4>Fascia per fascia</h4><ul>" + note + "</ul>" : "") +
        (come ? "<h4>Come l'ho fatta</h4><ul class=\"ai-come\">" + come + "</ul>" : "") + conto + istria +
        METODO + "</details>" +
      '<span class="ai-quando" title="Previsione automatica, solo per Barcola">' + (oggi ? "Fatta ieri alle " : "Fatta stasera alle ") + e(d.sera) + "</span></div>";
    adatta();
  }

  function chiedi() {
    if (chiesta || !sezione.open) return;
    chiesta = true;
    fetch(API, { cache: "default" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(disegna)
      .catch(function () {
        chiesta = false;   // alla prossima apertura riprova
        box.innerHTML = '<p class="ai-vuota">Previsione AI non disponibile in questo momento.</p>';
      });
  }
  sezione.addEventListener("toggle", chiedi);
  chiedi();

  window.apriInfoAi = function () {
    var m = document.getElementById("modalAi");
    if (m) m.style.display = "block";
    if (window.vtConta) window.vtConta("ai:informazioni");
  };
})();
