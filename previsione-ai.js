/* La previsione AI di Vento Trieste, box blu in cima a Previsioni, Lite e Pro (27 dic 2026).
   Alberto: "una via di mezzo" tra le sole due righe e il box di novembre. In ordine:
   - il tempo: la riga che l'AI ricava dal bollettino OSMER (cielo e prima indicazione del vento), icona,
     temperature, pioggia e mare con le icone della riga del surfometro (meteo-riga.js);
   - il vento a Barcola in una frase; il resto sotto "Apri i dettagli" (Alberto): fascia per
     fascia la scala a tacche, una ogni 4 nodi, con i colori del vento di tutto il sito (scala-vento.js),
     tacca intera la media, bassa le raffiche;
   - col vento da sud gli spot da guardare, Premantura, Zambratija e Grado (d.sud, media dei modelli), e
     "Barcola non è lo spot";
   - nei dettagli anche il commento. Giudizi (⛏️ ⭐️) e "come l'ho fatta" restano su Telegram.
   È la previsione che il bot manda la sera: Worker ventotrieste-previsioni, GET /domani, chiesta quando
   il box è vicino allo schermo. GoatCounter (eventi.js): "ai:box-visto" e "ai:dettagli", una volta per pagina. */
(function () {
  "use strict";
  var corpo = document.getElementById("aiPrevisione"), giorno = document.getElementById("aiGiorno"), quando = document.getElementById("aiQuando"), per = document.getElementById("aiPer");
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
  // gli stessi disegni di aria e mare della riga del surfometro
  var ICONE = {
    aria: '<path d="M14 13.8V5a2 2 0 0 0-4 0v8.8a4.2 4.2 0 1 0 4 0zM12 9.8v6.4"/>',
    pioggia: '<path d="M12 3.2c3.4 4.2 5.6 7.2 5.6 10.3a5.6 5.6 0 0 1-11.2 0C6.4 10.4 8.6 7.4 12 3.2z"/>',
    mare: '<path d="M2.8 9.6c1.5-1.9 3.1-1.9 4.6 0s3.1 1.9 4.6 0 3.1-1.9 4.6 0 3.1 1.9 4.6 0M2.8 15.8c1.5-1.9 3.1-1.9 4.6 0s3.1 1.9 4.6 0 3.1-1.9 4.6 0 3.1 1.9 4.6 0"/>'
  };
  function voce(icona, nome, valore) {
    return '<span class="ai-voce"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE[icona] + '</svg><span class="visually-hidden">' + nome + " </span>" + valore + "</span>";
  }
  function tempo(d) {
    var m = d.meteo || {}, come = (d.approfondimenti && d.approfondimenti.come) || [], dati = [];
    var osmer = come.filter(function (x) { return x.fonte === "OSMER" && x.testo; })[0];
    var titolo = osmer ? osmer.testo : m.parola;
    if (!titolo) return "";
    if (numero(m.min) && numero(m.max)) dati.push(voce("aria", "Aria", Math.round(m.min) + "/" + Math.round(m.max) + "°"));
    if (numero(m.pioggia)) dati.push(voce("pioggia", "Probabilità di pioggia", Math.round(m.pioggia) + "%"));
    if (m.mare && numero(m.mare.t)) dati.push(voce("mare", "Mare", Math.round(m.mare.t) + "°"));
    var icona = CIELO[m.id] && typeof window.iconaMeteo === "function" ? window.iconaMeteo(CIELO[m.id], "ai-ico") : "";
    return '<div class="ai-parte' + (icona ? "" : " senza") + '">' + icona + "<div><strong>" + (osmer ? "<span>OSMER:</span> " + e(titolo) : e(titolo)) + "</strong></div>" +
      (dati.length ? '<p class="ai-voci">' + dati.join("") + "</p>" : "") + "</div>";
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
  function conVento(fasce) { return fasce.filter(function (f) { return f.media >= VENTO; }); }
  // da sud: più della metà delle fasce con vento tra 100° e 260°, come l'alternativa del bot
  function daSud(fasce) {
    var con = conVento(fasce);
    return con.length > 0 && con.filter(function (f) { var g = parseInt(f.gradi, 10); return g >= 100 && g <= 260; }).length * 2 > con.length;
  }
  function piuVento(fasce) { return fasce.reduce(function (a, f) { return f.media > a.media || (f.media === a.media && f.raffica > a.raffica) ? f : a; }); }
  // la direzione media delle fasce di cui parla la frase, pesata sul vento: "068° ENE"
  var ROSA = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
  function direzione(l) {
    var x = 0, y = 0;
    l.forEach(function (f) {
      var g = parseInt(f.gradi, 10) * Math.PI / 180;
      if (isNaN(g)) return;
      x += Math.max(f.media, 1) * Math.sin(g); y += Math.max(f.media, 1) * Math.cos(g);
    });
    if (Math.hypot(x, y) < .01) return "";
    var m = (Math.round(Math.atan2(x, y) * 180 / Math.PI) + 360) % 360;
    return " da <b>" + ("00" + m).slice(-3) + "° " + ROSA[Math.round(m / 22.5) % 16] + "</b>";
  }
  function titoloVento(fasce) {
    var con = conVento(fasce);
    var top = piuVento(fasce);
    if (!con.length) return ["Poco vento a Barcola", "Al massimo <b>" + e(kt(top)) + " kt</b>" + direzione([top]) + ", dalle " + e(top.dalle) + " alle " + e(top.alle)];
    var raffica = Math.max.apply(null, con.map(function (f) { return f.raffica; }));
    var quanto = "fino a <b>" + top.media + "-" + raffica + " kt</b>" + direzione(con);
    if (daSud(fasce)) return ["Barcola non è lo spot", "Vento da sud, " + quanto];
    return [(top.media >= FORTE ? "Vento forte" : "Vento") + " a Barcola " + (con.length === fasce.length ? "tutto il giorno" : orari(con)),
      con.length === fasce.length ? orari(con).replace("dalle", "Dalle") + ", " + quanto : quanto.replace("fino", "Fino")];
  }
  function scala(f) {
    var media = Math.max(f.media > 0 ? 1 : 0, Math.min(TACCHE, Math.round(f.media / NODI))), raff = Math.min(TACCHE, Math.round(f.raffica / NODI)), s = "";
    for (var i = 0; i < TACCHE; i++) {
      var c = i < media ? "m" : i < raff ? "r" : "";
      s += c ? '<i class="' + c + '" style="--c:' + (window.VTScala ? window.VTScala.colore((i + .5) * NODI) : "#66bfff") + '"></i>' : "<i></i>";
    }
    return '<div class="ai-tacche" aria-hidden="true">' + s + "</div>";
  }
  // la freccia va dove va il vento, come nel resto del sito
  function da(f) {
    var g = parseInt(f.gradi, 10);
    return (isNaN(g) ? "" : '<svg class="ai-freccia" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M5.5 14.5L12 21l6.5-6.5" transform="rotate(' + g + ' 12 12)"/></svg>' + ("00" + g).slice(-3) + "° ") + e(f.cardinale || "");
  }
  function celle(f) { return '<td class="ai-sc">' + scala(f) + '</td><td class="ai-kt">' + e(kt(f)) + '</td><td class="ai-da">' + da(f) + "</td>"; }
  function tabella(prima, righe) {
    return '<table class="ai-fasce"><thead><tr><th scope="col">' + prima + '</th><th class="ai-sc" scope="col"><span class="visually-hidden">Scala</span></th><th class="ai-kt" scope="col">kt</th><th class="ai-da" scope="col">Da</th></tr></thead><tbody>' + righe + "</tbody></table>";
  }
  /* gli spot col vento da sud: una riga l'uno, con le ore da 12 kt in su e i numeri della fascia migliore */
  function spotSud(d, primi) {
    if (!d.sud || !d.sud.length) return primi ? '<p class="ai-nota">Con il vento da sud si guarda a Premantura, Zambratija e Grado.</p>' : "";
    var righe = d.sud.map(function (s) {
      var con = conVento(s.fasce), ore = [];
      con.forEach(function (f) { var u = ore[ore.length - 1]; if (u && u[1] === f.dalle) u[1] = f.alle; else ore.push([f.dalle, f.alle]); });
      return '<tr><th scope="row">' + (s.nome === "Grado" ? '<a href="/grado/">Grado</a>' : e(s.nome)) + "<small>" +
        (con.length ? ore.map(function (x) { return e(x[0]) + "-" + e(x[1]); }).join(", ") : "poco vento") + "</small></th>" + celle(piuVento(s.fasce)) + "</tr>";
    }).join("");
    return '<div class="ai-parte"><svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>' +
      "<div><strong>" + (primi ? "Vento da sud: altri spot" : "Spot con il vento da sud") + '</strong><p class="ai-dati"><span style="white-space:normal">Ore con vento e fascia più forte</span></p></div></div>' + tabella("Spot", righe);
  }
  function vento(d) {
    var t = titoloVento(d.fasce), oggi = d.quando === "oggi";
    var ora = parseInt(new Date().toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false }), 10);
    var righe = d.fasce.map(function (f) {
      return "<tr" + (oggi && ora >= parseInt(f.alle, 10) ? ' class="passata"' : "") + '><th scope="row">' + e(f.dalle) + "-" + e(f.alle) + "</th>" + celle(f) + "</tr>";
    }).join("");
    return '<div class="ai-parte"><svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h11.2a2.7 2.7 0 1 0-2.6-3.5M3 13h15.6a2.7 2.7 0 1 1-2.6 3.5M3 17h7.6a2.2 2.2 0 1 1-2.1 2.9"/></svg>' +
      "<div><strong>" + t[0] + '</strong><p class="ai-dati"><span style="white-space:normal">' + t[1] + "</span></p></div></div>" +
      '<details class="ai-dettagli"><summary><span class="ai-apri">Apri i dettagli</span><span class="ai-chiudi">Chiudi i dettagli</span></summary>' + tabella("Ore", righe) +
      '<p class="ai-nota">Ogni tacca 4 kt: intera la media, bassa le raffiche.</p>' + (d.commento ? '<p class="ai-commento">' + e(d.commento) + "</p>" : "") + "</details>";
  }

  // coi caratteri molto grandi la scala non ci sta: restano i numeri
  function adatta() {
    // temperature, pioggia e mare sempre su una riga: se accanto all'icona non c'è posto, da bordo a bordo
    var v = corpo.querySelector(".ai-voci");
    if (v) { v.classList.remove("larga"); if (v.scrollWidth > v.clientWidth + 1) v.classList.add("larga"); }
    [].forEach.call(corpo.querySelectorAll(".ai-fasce"), function (t) {
      t.classList.remove("stretta");
      if (t.offsetWidth > corpo.clientWidth + 1 || (t.offsetWidth && t.querySelector(".ai-tacche i").offsetWidth < 2)) t.classList.add("stretta");
    });
  }
  var attesa = null;
  window.addEventListener("resize", function () { clearTimeout(attesa); attesa = setTimeout(adatta, 120); });

  function messaggio(t) { corpo.removeAttribute("aria-busy"); corpo.innerHTML = '<p class="ai-commento">' + e(t) + "</p>"; }
  function disegna(d) {
    if (window.vtConta) window.vtConta("ai:box-visto");
    if (!d || d.vuota || !d.fasce || !d.fasce.length) { giorno.textContent = "Barcola"; messaggio("La prossima previsione arriva stasera alle " + ((d && d.sera) || "17:00") + "."); return; }
    var oggi = d.quando === "oggi";
    var data = d.giorno ? new Date(d.giorno + "T12:00:00Z").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : d.data;
    giorno.textContent = (oggi ? "Oggi" : "Domani") + ", " + data;
    // col vento da sud, o senza vento a Barcola, prima gli altri spot
    var sud = daSud(d.fasce), primi = sud || !conVento(d.fasce).length;
    corpo.innerHTML = tempo(d) + (primi ? (d.sud ? spotSud(d, true) + vento(d) : vento(d) + (sud ? spotSud(d, true) : "")) : vento(d) + spotSud(d, false));
    if (per && d.sud) per.textContent = "Barcola dall'AI, gli altri spot dai modelli";
    var det = corpo.querySelector(".ai-dettagli"), contati = false;
    adatta();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(adatta);
    det.addEventListener("toggle", function () { adatta(); if (det.open && !contati && window.vtConta) { contati = true; window.vtConta("ai:dettagli"); } });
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
