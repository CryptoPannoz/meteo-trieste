/* La previsione AI di Vento Trieste, box blu in cima a Previsioni, Lite e Pro (27 dic 2026).
   Alberto: "un solo box con scritto la previsione AI di Vento Trieste, due punti, per domani, la data e
   semplicemente la scritta… togli i giudizi, quella roba lì la lasci nel bot". Fasce, giudizi e "come
   l'ho fatta" stanno solo su Telegram. È la previsione che il bot manda la sera, quando finiscono le
   fasce: dal Worker ventotrieste-previsioni, GET /domani, chiesta quando il box è vicino allo schermo.
   GoatCounter (eventi.js): "ai:box-visto" quando il box si riempie, una volta per pagina. */
(function () {
  "use strict";
  var testo = document.getElementById("aiPrevisione"), giorno = document.getElementById("aiGiorno"), quando = document.getElementById("aiQuando");
  var box = document.getElementById("previsioneAi");
  if (!testo || !box) return;
  var locale = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1 && /[?&]worker-locale/.test(location.search);
  var API = (locale ? "http://localhost:8787" : "https://ventotrieste-previsioni.bebroggi.workers.dev") + "/domani";

  function disegna(d) {
    if (window.vtConta) window.vtConta("ai:box-visto");
    if (!d || d.vuota || !d.commento) {
      testo.textContent = "La prossima previsione arriva stasera alle " + ((d && d.sera) || "17:00") + ".";
      return;
    }
    var oggi = d.quando === "oggi";
    var data = d.giorno ? new Date(d.giorno + "T12:00:00Z").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : d.data;
    giorno.textContent = ": per " + (oggi ? "oggi" : "domani") + ", " + data;
    testo.textContent = d.commento;
    quando.textContent = " · fatta " + (oggi ? "ieri sera" : "stasera") + " alle " + d.sera;
  }
  function chiedi() {
    fetch(API, { cache: "default" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(disegna)
      .catch(function () { testo.textContent = "Previsione AI non disponibile in questo momento."; });
  }
  if (!("IntersectionObserver" in window)) { chiedi(); return; }
  var oss = new IntersectionObserver(function (voci) {
    if (!voci.some(function (v) { return v.isIntersecting; })) return;
    oss.disconnect();
    chiedi();
  }, { rootMargin: "400px 0px" });
  oss.observe(box);
})();
