/* La previsione AI di Vento Trieste, box blu in cima a Previsioni, Lite e Pro (27 dic 2026).
   Alberto: "una via di mezzo" tra le sole due righe e il box di novembre. In ordine:
   - il tempo: la riga che l'AI ricava dal bollettino OSMER (cielo e prima indicazione del vento), icona,
     temperature, pioggia e mare;
   - il vento a Barcola: a che ora c'è, poi fascia per fascia la scala a tacche, una ogni 4 nodi, con i
     colori del vento di tutto il sito (scala-vento.js): tacca intera la media, bassa le raffiche;
   - il commento. Giudizi (⛏️ ⭐️) e "come l'ho fatta" restano su Telegram.
   È la previsione che il bot manda la sera: Worker ventotrieste-previsioni, GET /domani, chiesta quando
   il box è vicino allo schermo. GoatCounter (eventi.js): "ai:box-visto", una volta per pagina. */
(function () {
  "use strict";
  var corpo = document.getElementById("aiPrevisione"), giorno = document.getElementById("aiGiorno"), quando = document.getElementById("aiQuando");
  var box = document.getElementById("previsioneAi");
  if (!corpo || !box) return;
  var locale = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1 && /[?&]worker-locale/.test(location.search);
  var API = (locale ? "http://localhost:8787" : "https://ventotrieste-previsioni.bebroggi.workers.dev") + "/domani";
  var TACCHE = 10, NODI = 4;      // la scala arriva a 40 nodi
  var VENTO = 12, FORTE = 22;     // nodi di media: da qui si dice che c'è vento, da qui che è forte

  function e(x) {
    return String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function numero(x) { return typeof x === "number" && isFinite(x); }
  function kt(f) { return f.media + (f.raffica > f.media ? "-" + f.raffica : ""); }

  /* ---------- il tempo ---------- */
  var CIELO = { sereno: { codice: 0, nubi: 5, mm: 0 }, poco: { codice: 2, nubi: 30, mm: 0 }, variabile: { codice: 3, nubi: 60, mm: 0 },
    nuvoloso: { codice: 3, nubi: 90, mm: 0 }, pioggia: { codice: 63, mm: 5 }, temporale: { codice: 95, mm: 5 }, neve: { codice: 73, mm: 5 } };
  function tempo(d) {
    var m = d.meteo || {}, come = (d.approfondimenti && d.approfondimenti.come) || [], dati = [];
    var osmer = come.filter(function (x) { return x.fonte === "OSMER" && x.testo; })[0];
    var titolo = osmer ? osmer.testo : m.parola;
    if (!titolo) return "";
    if (numero(m.min) && numero(m.max)) dati.push("da <b>" + Math.round(m.min) + "°</b> a <b>" + Math.round(m.max) + "°</b>");
    if (numero(m.pioggia)) dati.push("pioggia <b>" + Math.round(m.pioggia) + "%</b>");
    if (m.mare && numero(m.mare.t)) dati.push("mare <b>" + Math.round(m.mare.t) + "°</b>");
    var icona = CIELO[m.id] && typeof window.iconaMeteo === "function" ? window.iconaMeteo(CIELO[m.id], "ai-ico") : "";
    return '<div class="ai-parte' + (icona ? "" : " senza") + '">' + icona + "<div><strong>" + (osmer ? "<span>OSMER:</span> " + e(titolo) : e(titolo)) + "</strong>" +
      '<p class="ai-dati">' + dati.map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</p></div></div>";
  }

  /* ---------- il vento a Barcola ---------- */
  // le fasce con vento messe insieme: "dalle 07 alle 11 e dalle 15 alle 17"
  function orari(l) {
    var g = [];
    l.forEach(function (f) {
      var u = g[g.length - 1];
      if (u && u[1] === f.dalle) u[1] = f.alle; else g.push([f.dalle, f.alle]);
    });
    return g.map(function (x) { return "dalle " + e(x[0]) + " alle " + e(x[1]); }).join(" e ");
  }
  function titoloVento(fasce) {
    var con = fasce.filter(function (f) { return f.media >= VENTO; });
    var top = fasce.reduce(function (a, f) { return f.media > a.media || (f.media === a.media && f.raffica > a.raffica) ? f : a; });
    if (!con.length) return ["Poco vento a Barcola", "Al massimo <b>" + e(kt(top)) + " kt</b>, dalle " + e(top.dalle) + " alle " + e(top.alle)];
    var raffica = Math.max.apply(null, con.map(function (f) { return f.raffica; }));
    return [(top.media >= FORTE ? "Vento forte" : "Vento") + " a Barcola " + (con.length === fasce.length ? "tutto il giorno" : orari(con)),
      (con.length === fasce.length ? orari(con).replace("dalle", "Dalle") + ", raffiche" : "Raffiche") + " fino a <b>" + raffica + " kt</b>"];
  }
  function scala(f) {
    var media = Math.max(f.media > 0 ? 1 : 0, Math.min(TACCHE, Math.round(f.media / NODI))), raff = Math.min(TACCHE, Math.round(f.raffica / NODI)), s = "";
    for (var i = 0; i < TACCHE; i++) {
      var c = i < media ? "m" : i < raff ? "r" : "";
      s += c ? '<i class="' + c + '" style="--c:' + (window.VTScala ? window.VTScala.colore((i + .5) * NODI) : "#66bfff") + '"></i>' : "<i></i>";
    }
    return '<div class="ai-tacche" aria-hidden="true">' + s + "</div>";
  }
  function vento(d) {
    var t = titoloVento(d.fasce), oggi = d.quando === "oggi";
    var ora = parseInt(new Date().toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false }), 10);
    var righe = d.fasce.map(function (f) {
      var g = parseInt(f.gradi, 10);
      // la freccia va dove va il vento, come nel resto del sito
      var freccia = isNaN(g) ? "" : '<svg class="ai-freccia" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M5.5 14.5L12 21l6.5-6.5" transform="rotate(' + g + ' 12 12)"/></svg>';
      return "<tr" + (oggi && ora >= parseInt(f.alle, 10) ? ' class="passata"' : "") + '><th scope="row">' + e(f.dalle) + "-" + e(f.alle) + '</th><td class="ai-sc">' + scala(f) +
        '</td><td class="ai-kt">' + e(kt(f)) + '</td><td class="ai-da">' + freccia + e(f.cardinale || "") + "</td></tr>";
    }).join("");
    return '<div class="ai-parte"><svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h11.2a2.7 2.7 0 1 0-2.6-3.5M3 13h15.6a2.7 2.7 0 1 1-2.6 3.5M3 17h7.6a2.2 2.2 0 1 1-2.1 2.9"/></svg>' +
      "<div><strong>" + t[0] + '</strong><p class="ai-dati"><span style="white-space:normal">' + t[1] + "</span></p></div></div>" +
      '<table class="ai-fasce"><thead><tr><th scope="col">Ore</th><th class="ai-sc" scope="col"><span class="visually-hidden">Scala</span></th><th class="ai-kt" scope="col">kt</th><th class="ai-da" scope="col">Da</th></tr></thead><tbody>' + righe + "</tbody></table>" +
      '<p class="ai-nota">Ogni tacca 4 kt: intera la media, bassa le raffiche.</p>';
  }

  function messaggio(t) { corpo.removeAttribute("aria-busy"); corpo.innerHTML = '<p class="ai-commento">' + e(t) + "</p>"; }
  function disegna(d) {
    if (window.vtConta) window.vtConta("ai:box-visto");
    if (!d || d.vuota || !d.fasce || !d.fasce.length) { giorno.textContent = "Barcola"; messaggio("La prossima previsione arriva stasera alle " + ((d && d.sera) || "17:00") + "."); return; }
    var oggi = d.quando === "oggi";
    var data = d.giorno ? new Date(d.giorno + "T12:00:00Z").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : d.data;
    giorno.textContent = (oggi ? "Oggi" : "Domani") + ", " + data;
    corpo.innerHTML = tempo(d) + vento(d) + (d.commento ? '<p class="ai-commento">' + e(d.commento) + "</p>" : "");
    corpo.removeAttribute("aria-busy");
    quando.textContent = " · fatta " + (oggi ? "ieri sera" : "stasera") + " alle " + d.sera;
  }
  function chiedi() {
    fetch(API, { cache: "default" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(disegna)
      .catch(function () { messaggio("Previsione AI non disponibile in questo momento."); });
  }
  if (!("IntersectionObserver" in window)) { chiedi(); return; }
  var oss = new IntersectionObserver(function (voci) {
    if (!voci.some(function (v) { return v.isIntersecting; })) return;
    oss.disconnect();
    chiedi();
  }, { rootMargin: "400px 0px" });
  oss.observe(box);
})();
