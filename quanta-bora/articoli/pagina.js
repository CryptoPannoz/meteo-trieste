/* quanta-bora/articoli/pagina.js (21 dic 2026): il poco JavaScript degli articoli sulla bora.
   1. La riga «adesso» in cima: la raffica dell'ultimo quarto d'ora al molo di Trieste (Protezione
      Civile FVG, stazione 212, come /quanta-bora/) con il livello della bora e il suo colore.
      Senza JavaScript, o se la centralina non risponde, resta il link scritto nell'HTML.
   2. Il tema chiaro o scuro e la lingua scelta (la ricorda /bora, l'indirizzo corto da stampare). */
(function () {
  "use strict";
  var STAZIONE = "https://monitor.protezionecivile.fvg.it/api/stations/212/measures";
  var KMH = 3.6, KT = 1.94384, ETA_MAX = 45;
  var LIVELLI = [["borin", 0, "#9ff2ee"], ["bora", 40, "#b9f24d"], ["forte", 70, "#f3a63f"], ["fortissima", 100, "#eb4449"], ["storica", 130, "#7a3cf0"]];
  var TX = {
    it: { pre: "Adesso al molo di Trieste:", calma: "calma piatta", niente: "niente bora, vento a {r} km/h",
      bora: "{l}, raffiche a {r} km/h", liv: { borin: "borin", bora: "bora", forte: "bora forte", fortissima: "bora fortissima", storica: "bora storica" } },
    en: { pre: "Right now on the Trieste pier:", calma: "dead calm", niente: "no Bora, wind at {r} km/h",
      bora: "{l}, gusts of {r} km/h", liv: { borin: "a light Bora (borin)", bora: "Bora", forte: "strong Bora", fortissima: "very strong Bora", storica: "historic Bora" } },
    de: { pre: "Jetzt an der Mole von Triest:", calma: "Windstille", niente: "keine Bora, Wind mit {r} km/h",
      bora: "{l}, Böen mit {r} km/h", liv: { borin: "leichte Bora (Borin)", bora: "Bora", forte: "starke Bora", fortissima: "sehr starke Bora", storica: "historische Bora" } },
    sl: { pre: "Zdaj na tržaškem pomolu:", calma: "brezvetrje", niente: "ni burje, veter {r} km/h",
      bora: "{l}, sunki do {r} km/h", liv: { borin: "šibka burja", bora: "burja", forte: "močna burja", fortissima: "zelo močna burja", storica: "zgodovinska burja" } }
  };
  var l = (document.documentElement.lang || "it").slice(0, 2);
  var tx = TX[l] || TX.it;
  function conta(nome) { try { if (window.vtConta) window.vtConta(nome); } catch (e) {} }
  function salva(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return o[k]; }); }

  /* ---------- 1. la bora di adesso ---------- */
  var riga = document.getElementById("adesso");
  function utc(ms) { return new Date(ms).toISOString().slice(0, 19).replace("T", " "); }
  function sensore(id, da, a) {
    return fetch(STAZIONE + "?sensor_id=" + id + "&from=" + encodeURIComponent(utc(da)) + "&to=" + encodeURIComponent(utc(a)), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) {
        var m = (j.measures || []).filter(function (x) { return x.sensor_id === id && typeof x.value === "number"; })
          .map(function (x) { return { t: Date.parse(x.dt.replace(" ", "T") + "Z"), v: x.value }; })
          .sort(function (a, b) { return a.t - b.t; });
        return m.length ? m[m.length - 1] : null;
      }).catch(function () { return null; });
  }
  if (riga && window.fetch) {
    var adesso = Date.now();
    Promise.all([sensore(7, adesso - 7200000, adesso + 900000), sensore(6, adesso - 7200000, adesso + 900000), sensore(5, adesso - 7200000, adesso + 900000)])
      .then(function (r) {
        var raff = r[0], media = r[1], dir = r[2];
        if (!media || Date.now() - media.t > ETA_MAX * 60000) return;   // dato vecchio: resta il link
        var kmh = Math.round(((raff && raff.t === media.t ? raff.v : media.v)) * KMH);
        var deg = dir && dir.t === media.t ? dir.v : null;
        var colore = "", frase;
        if (media.v * KT < 3 && kmh < 15) frase = tx.calma;
        else if (deg == null || deg < 20 || deg >= 100) frase = fmt(tx.niente, { r: kmh });
        else {
          var liv = LIVELLI[0];
          LIVELLI.forEach(function (x) { if (kmh >= x[1]) liv = x; });
          frase = fmt(tx.bora, { l: tx.liv[liv[0]], r: kmh });
          colore = liv[2];
        }
        var testo = riga.querySelector("span"), quadro = riga.querySelector("i");
        testo.textContent = tx.pre + " ";
        var b = document.createElement("b");
        b.textContent = frase;
        testo.appendChild(b);
        if (colore) quadro.style.background = colore;
      });
    riga.addEventListener("click", function () { conta("articolo-bora:" + (riga.getAttribute("data-articolo") || "") + ":live"); });
  }

  /* ---------- 2. tema e lingua ---------- */
  var tema = document.getElementById("tema");
  if (tema) tema.addEventListener("click", function () {
    var r = document.documentElement, att = r.getAttribute("data-theme") ||
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    var nuovo = att === "light" ? "dark" : "light";
    r.setAttribute("data-theme", nuovo); salva("vento-trieste-theme", nuovo); conta("tema:" + (nuovo === "light" ? "chiaro" : "scuro"));
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-lingua]"), function (a) {
    a.addEventListener("click", function () { salva("vt-qb-lingua", a.getAttribute("data-lingua")); });
  });
})();
