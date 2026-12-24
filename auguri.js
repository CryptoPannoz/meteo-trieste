/* auguri.js — il saluto di Natale (24 dic 2026, Alberto: "un pop-up che si chiude solo per oggi, si disattiva
   domani sera … con il logo che si anima e che nevica, alberi di Natale"). Neve, abeti e logo mossi dalle
   stesse raffiche; gli abeti sono fatti di tratti come il logo.
   - Si apre poco dopo la pagina. Chiuso, non torna fino al giorno dopo (localStorage vt-auguri = giorno).
   - Dal 25 dic 2026 alle 22, ora di Roma, non si apre più. Poi si può togliere: questo file, il blocco
     "auguri" in vt-app.js, la riga in /webcam-trieste/ e /attivita/, e in vento-centrale il campo "auguri".
   - Lo carica vt-app.js, solo quando serve. Non c'è su /barcolana2026/ (grafica dei partner), /schermo/
     (televisori: nessuno lo chiuderebbe) e /admin.
   - ?auguri nell'indirizzo lo mostra sempre, per provarlo.
   - Vento Garda usa una copia identica (vento-centrale/sito/auguri.js), con data-nome e data-colori suoi.
   - VentoAuguri.Scena disegna un istante dato: la usa anche il video per Instagram e Telegram
     (vento-trieste-materiali/espansione/natale-2026/).
   Con "riduci movimento" il disegno è fermo. GoatCounter: auguri: visto | chiudi. */
(function () {
  "use strict";
  if (window.VentoAuguri) return;
  var FINE = Date.parse("2026-12-25T22:00:00+01:00");
  var GIRO = 9;   // secondi: dopo un giro neve e raffiche ripartono senza stacco
  var io = document.currentScript, dati = (io && io.dataset) || {};
  var NOME = dati.nome || "Vento Trieste";
  var COLORI = (dati.colori || "#f0f43c,#f0f43c,#f0f43c").split(",");

  /* ---------- la scena ---------- */
  var TRATTI = [   // il logo, da /favicon.svg
    "M101 184H288.2C338.6 184 338.6 112 288.2 112C259.4 112 255.8 140.8 273.8 151.6",
    "M101 292H389C439.4 292 439.4 220 389 220C360.2 220 356.6 248.8 374.6 259.6",
    "M101 400H252.2"
  ];
  var LUCI = ["#fced4f", "#ff7a59", "#9ff2ee", "#ffffff"];
  // x (0-1), altezza (0-1 dello spazio degli abeti), 0 = lontano, 1 = vicino
  var ABETI = [[.05, .46, 0], [.30, .52, 0], [.47, .36, 0], [.68, .50, 0], [.95, .56, 0], [.17, 1, 1], [.82, .86, 1]];

  function campana(t, centro, largo) { var x = (t - centro) / largo; return Math.exp(-x * x); }
  function raffica(t) { return campana(t, 1.25, .5) + .6 * campana(t, 5.3, .6); }
  // quanta strada ha fatto il vento all'istante t: 0 all'inizio del giro, 1 alla fine
  var PASSI = 900, STRADA = [0];
  for (var i = 1; i <= PASSI; i++) STRADA[i] = STRADA[i - 1] + .16 + raffica((i - .5) / PASSI * GIRO);
  function strada(t) {
    var g = t / GIRO, q = (g - Math.floor(g)) * PASSI, a = Math.floor(q);
    return Math.floor(g) + (STRADA[a] + (STRADA[Math.min(a + 1, PASSI)] - STRADA[a]) * (q - a)) / STRADA[PASSI];
  }
  function caso(seme) { return function () { seme = (seme * 16807) % 2147483647; return seme / 2147483647; }; }
  function liscia(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  function Scena(tela) {
    this.c = tela.getContext("2d");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "path");
    this.tratti = TRATTI.map(function (d) { svg.setAttribute("d", d); return { p: new Path2D(d), l: svg.getTotalLength() }; });
    this.tela = tela;
  }
  /* w, h: misure in pixel CSS. logo: { x, y, l } angolo e lato. suolo: altezza della neve a terra.
     abeti: altezza dell'abete più grande. */
  Scena.prototype.misura = function (w, h, m, dpr) {
    this.w = w; this.h = h; this.m = m;
    this.tela.width = Math.round(w * dpr); this.tela.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.u = Math.sqrt(w * h) / 470;   // 1 sul pop-up del telefono, di più nel video
    var r = caso(20261225), n = 230;
    this.neve = [];
    for (var i = 0; i < n; i++) this.neve.push({ x: r(), y: r(), r: .8 + r() * r() * 2.4, gx: 1 + Math.floor(r() * 3), gy: r() < .72 ? 1 : 2, o: r() * 6.28, d: .4 + r() * .6 });
  };
  Scena.prototype.terra = function (x) {
    var q = x / this.w;
    return this.h - this.m.suolo + this.m.suolo * .13 * Math.sin(q * 5.2 + .6);
  };
  Scena.prototype.colle = function (x) {
    var q = x / this.w;
    return this.h - this.m.suolo * 1.16 + this.m.suolo * .12 * Math.sin(q * 4.1 + 3.4);
  };
  Scena.prototype.profilo = function (f, colore) {
    var c = this.c, w = this.w;
    c.beginPath(); c.moveTo(0, this.h);
    for (var x = 0; x <= w + 8; x += 8) c.lineTo(x, f.call(this, x));
    c.lineTo(w + 8, this.h); c.closePath(); c.fillStyle = colore; c.fill();
  };
  Scena.prototype.abete = function (x, y, h, vicino, t, n) {
    var c = this.c, piega = raffica(t - x / this.w * .35) * .2 + .018 * Math.sin(2 * Math.PI * 3 * t / GIRO + n);
    function spost(q) { return piega * h * Math.pow(q, 1.6); }   // q: 0 a terra, 1 in cima
    c.lineCap = "round";
    c.strokeStyle = vicino ? "#2f9465" : "#1d4a38";
    c.lineWidth = h * .075;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + spost(.2), y - h * .2); c.stroke();
    for (var i = 0; i < 5; i++) {
      var q = .84 - i * .155, m = h * (.05 + i * .068), cx = x + spost(q), cy = y - h * q, giu = piega * m * .7;
      c.beginPath(); c.moveTo(cx - m, cy - giu); c.lineTo(cx + m, cy + giu); c.stroke();
      if (!vicino || !i) continue;
      var lato = i % 2 ? 1 : -1;
      for (var k = 0; k < 2; k++) {   // due luci per ramo
        var dove = k ? -lato * .35 : lato * .95;
        c.globalAlpha = .62 + .38 * Math.sin(2 * Math.PI * 4 * t / GIRO + i * 2.1 + k * 3 + n);
        c.fillStyle = LUCI[(i + k * 2 + n) % LUCI.length];
        c.beginPath(); c.arc(cx + m * dove, cy + giu * dove, h * .024, 0, 6.3); c.fill();
        c.globalAlpha = 1;
      }
    }
    if (vicino) { c.fillStyle = "#f0f43c"; c.beginPath(); c.arc(x + spost(.97), y - h * .97, h * .04, 0, 6.3); c.fill(); }
  };
  Scena.prototype.fiocchi = function (t, davanti) {
    var c = this.c, w = this.w + 40, h = this.h + 40, u = this.u, s = strada(t), v = .16 + raffica(((t % GIRO) + GIRO) % GIRO), i, f, x, y, coda;
    c.lineCap = "round"; c.strokeStyle = "#f4f7f8";
    for (i = 0; i < this.neve.length; i++) {
      f = this.neve[i];
      if ((i % 3 === 0) !== davanti) continue;
      x = (f.x + f.gx * s) % 1; y = (f.y + f.gy * t / GIRO) % 1;
      x = x * w - 20 + Math.sin(2 * Math.PI * 2 * t / GIRO + f.o) * 5 * u; y = y * h - 20;
      coda = v * f.gx * 5.5 * u;   // nella raffica il fiocco diventa una scia
      c.globalAlpha = f.d; c.lineWidth = f.r * u * (davanti ? 1.35 : 1);
      c.beginPath(); c.moveTo(x - coda, y - f.gy * .8 * u); c.lineTo(x + .01, y); c.stroke();
    }
    c.globalAlpha = 1;
  };
  /* esce: nel video il logo alla fine del giro vola via, così il filmato riparte da capo */
  Scena.prototype.disegna = function (t, esce) {
    var c = this.c, m = this.m, self = this, g = raffica(((t % GIRO) + GIRO) % GIRO), i;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = "#07090c"; c.fillRect(0, 0, this.w, this.h);
    this.fiocchi(t, false);
    if (m.logo) {
      var k = m.logo.l / 370;
      c.save();
      c.translate(m.logo.x - 80 * k + (t > 2.6 ? g * 7 * this.u : 0), m.logo.y - 86 * k); c.scale(k, k);
      c.lineWidth = 32.4; c.lineCap = "round"; c.lineJoin = "round";
      this.tratti.forEach(function (tr, i) {
        var b = liscia((t - .45 - i * .2) / .95), a = esce ? liscia((t - (GIRO - 1.15) - i * .12) / .8) : 0;
        if (b <= 0 || a >= 1) return;
        c.strokeStyle = COLORI[i] || COLORI[0];
        c.setLineDash([Math.max(.01, tr.l * (b - a)), tr.l * 2]); c.lineDashOffset = -tr.l * a;
        c.stroke(tr.p);
      });
      c.restore();
    }
    ABETI.forEach(function (b, n) { if (!b[2]) self.abete(b[0] * self.w, self.colle(b[0] * self.w) + 4 * self.u, b[1] * m.abeti, 0, t, n); });
    this.profilo(this.colle, "#8fa1ab");
    ABETI.forEach(function (b, n) { if (b[2]) self.abete(b[0] * self.w, self.terra(b[0] * self.w) + 5 * self.u, b[1] * m.abeti, 1, t, n); });
    this.profilo(this.terra, "#eef3f5");
    this.fiocchi(t, true);
  };
  window.VentoAuguri = { Scena: Scena, GIRO: GIRO, liscia: liscia };
  if ("soloScena" in dati) return;

  /* ---------- il pop-up ---------- */
  var TESTI = {
    it: ["Buon Natale", "Buone feste, e che soffi.", "Chiudi"],
    en: ["Merry Christmas", "Happy holidays, and may the wind blow.", "Close"],
    de: ["Frohe Weihnachten", "Schöne Feiertage und guten Wind.", "Schließen"],
    sl: ["Vesel božič", "Lepe praznike in dober veter.", "Zapri"]
  };
  var prova = /[?&]auguri\b/.test(location.search);
  function oggi() { return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }); }
  function chiusoOggi() { try { return localStorage.getItem("vt-auguri") === oggi(); } catch (e) { return false; } }
  function daMostrare() { return prova || (Date.now() < FINE && !chiusoOggi()); }
  function conta(nome) {
    if (window.vtConta) { window.vtConta(nome); return; }
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: nome, title: nome, event: true }); } catch (e) {}
  }
  if (!daMostrare() || !window.HTMLDialogElement || !document.body.attachShadow || !window.Path2D) return;

  function apri() {
    if (!daMostrare() || document.querySelector("dialog[open]")) return;
    var T = TESTI[(document.documentElement.lang || "it").slice(0, 2).toLowerCase()] || TESTI.it;
    // shadow DOM: gli stili della pagina (tema chiaro, pulsanti) non entrano e questi non escono
    var ospite = document.createElement("div"), radice = ospite.attachShadow({ mode: "open" });
    radice.innerHTML = "<style>" +
      "dialog{box-sizing:border-box;width:min(420px,calc(100vw - 24px));height:min(600px,calc(100vh - 24px));height:min(600px,calc(100dvh - 24px));max-width:none;max-height:none;margin:auto;padding:0;border:1px solid #2a343d;border-radius:14px;overflow:hidden;background:#07090c;color:#f4f7f8;font-family:Manrope,system-ui,sans-serif;text-align:center}" +
      "dialog::backdrop{background:rgba(0,0,0,.62)}dialog:focus{outline:0}" +
      "canvas{position:absolute;inset:0;width:100%;height:100%}" +
      ".f{outline:0;position:relative;height:100%;display:flex;flex-direction:column;align-items:center}" +
      ".logo{flex:1 0 104px;width:100%}" +
      "h2{margin:0;padding:0 18px;font-size:clamp(1.9rem,9.5vw,2.6rem);line-height:1.1;font-weight:800;letter-spacing:-.025em}" +
      "p{margin:.6rem 0 0;padding:0 18px;font-size:1.1rem;line-height:1.4;font-weight:600}" +
      ".chi{margin-top:.35rem;font-size:1rem;color:#b9c3c9}" +
      ".bosco{flex:0 1 27%;min-height:0}" +
      ".giu{flex:0 0 96px;width:100%;display:flex;align-items:flex-end;justify-content:center;padding-bottom:18px;box-sizing:border-box}" +
      "button{font:inherit;font-weight:700;cursor:pointer;border:0;touch-action:manipulation}" +
      ".chiudi{min-width:148px;min-height:48px;padding:0 26px;border-radius:10px;background:#07090c;color:#fff;font-size:1rem}.chiudi:hover{background:#26313a}" +
      ".x{position:absolute;top:6px;right:6px;width:44px;height:44px;border-radius:10px;background:#07090c;color:#f4f7f8;font-size:1.05rem}.x:hover{background:#26313a}" +
      "button:focus-visible{outline:3px solid #2f9465;outline-offset:3px}.x:focus-visible{outline-color:#f0f43c;outline-offset:-3px}" +
      "@media (max-height:460px){h2{font-size:1.6rem}p{margin-top:.2rem;font-size:.95rem}.chi{margin-top:.1rem;font-size:.9rem}.bosco{flex-basis:16%}.giu{flex-basis:74px;padding-bottom:10px}.chiudi{min-height:44px}}" +
      "</style><dialog aria-labelledby=\"t\" aria-describedby=\"d\"><canvas aria-hidden=\"true\"></canvas><div class=\"f\" tabindex=\"-1\" autofocus><div class=\"logo\"></div>" +
      "<h2 id=\"t\"></h2><p id=\"d\"></p><p class=\"chi\"></p><div class=\"bosco\"></div>" +
      "<div class=\"giu\"><button type=\"button\" class=\"chiudi\"></button></div></div><button type=\"button\" class=\"x\">✕</button></dialog>";
    var q = function (s) { return radice.querySelector(s); }, dlg = q("dialog"), x = q(".x");
    q("h2").textContent = T[0]; q("#d").textContent = T[1]; q(".chi").textContent = "Alberto, " + NOME; q(".chiudi").textContent = T[2];
    x.setAttribute("aria-label", T[2]);
    document.body.appendChild(ospite);
    dlg.showModal();

    var scena = new Scena(q("canvas")), fermo = window.matchMedia("(prefers-reduced-motion: reduce)"), inizio = null, prima = 0, giro = 0;
    function misura() {
      var r = dlg.getBoundingClientRect(), a = q(".logo").getBoundingClientRect(), b = q(".bosco").getBoundingClientRect(), g = q(".giu").getBoundingClientRect();
      var lato = Math.min(a.height - 34, 180, r.width * .46), suolo = g.height;
      scena.misura(dlg.clientWidth, dlg.clientHeight, {
        logo: lato > 34 ? { x: (dlg.clientWidth - lato) / 2, y: a.top - r.top + (a.height - lato * .88) / 2 + 4, l: lato } : null,
        suolo: suolo, abeti: b.height * .98
      }, Math.min(window.devicePixelRatio || 1, 2));
    }
    function passo(ora) {
      if (!dlg.open) return;
      if (inizio === null) inizio = ora;
      if (ora - prima > 200) inizio += prima ? ora - prima - 16 : 0;   // scheda tornata in primo piano: riprende da dov'era
      prima = ora;
      scena.disegna((ora - inizio) / 1000);
      giro = requestAnimationFrame(passo);
    }
    function parti() {
      cancelAnimationFrame(giro);
      misura();
      if (fermo.matches) scena.disegna(3.6); else giro = requestAnimationFrame(passo);
    }
    parti();
    window.addEventListener("resize", parti);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (dlg.open) parti(); });
    dlg.addEventListener("close", function () {   // pulsante, ✕, sfondo o Esc
      cancelAnimationFrame(giro);
      window.removeEventListener("resize", parti);
      if (!prova) try { localStorage.setItem("vt-auguri", oggi()); } catch (e) {}
      conta("auguri: chiudi");
      ospite.remove();
    });
    function chiudi() { dlg.close(); }
    q(".chiudi").addEventListener("click", chiudi);
    x.addEventListener("click", chiudi);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) chiudi(); });
    conta("auguri: visto");
  }
  function quando() { setTimeout(function () {
    if (document.visibilityState !== "hidden") { apri(); return; }
    document.addEventListener("visibilitychange", function v() { if (document.visibilityState === "hidden") return; document.removeEventListener("visibilitychange", v); apri(); });
  }, 900); }
  if (document.readyState === "complete") quando(); else window.addEventListener("load", quando);
})();
