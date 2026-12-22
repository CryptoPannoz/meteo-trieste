/* Menu, tema e condivisione di /quanta-bora/ e dei suoi articoli (22 dic 2026). L'HTML lo scrive menu.mjs.
   - [data-menu] apre il pannello (testata e barra in basso); si chiude con Chiudi, Esc, un tocco fuori o su un link
   - [data-condividi="<dove>"] apre il pannello di condivisione del telefono, o copia il link dove non c'è;
     [data-copia] copia il link, [data-whatsapp] apre WhatsApp. Titolo, testo e link: window.qbCondividi() della
     pagina live (con la raffica del momento) o, negli articoli, titolo e indirizzo della pagina
   - il tema scelto manda l'evento "vt-tema": la pagina live ridisegna il grafico */
(function () {
  "use strict";
  var doc = document.documentElement, dlg = document.getElementById("menuQb");
  function tutti(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function conta(nome) { try { if (window.vtConta) window.vtConta(nome); } catch (e) {} }

  /* ---------- pannello ---------- */
  if (dlg && dlg.showModal) {
    tutti("[data-menu]").forEach(function (b) {
      b.addEventListener("click", function () { segnaTema(); dlg.showModal(); dlg.focus({ preventScroll: true }); dlg.querySelector(".qm-corpo").scrollTop = 0; conta("quanta-bora:menu"); });
    });
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg || e.target.closest(".qm-chiudi, a")) dlg.close();
    });
  }

  /* ---------- tema ---------- */
  function tema() {
    return doc.getAttribute("data-theme") || (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  }
  function segnaTema() { tutti("[data-tema]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-tema") === tema())); }); }
  tutti("[data-tema]").forEach(function (b) {
    b.addEventListener("click", function () {
      var nuovo = b.getAttribute("data-tema");
      if (nuovo === tema()) return;
      doc.setAttribute("data-theme", nuovo);
      try { localStorage.setItem("vento-trieste-theme", nuovo); } catch (e) {}
      conta("tema:" + (nuovo === "light" ? "chiaro" : "scuro"));
      segnaTema();
      document.dispatchEvent(new Event("vt-tema"));
    });
  });

  /* ---------- condividere ---------- */
  function cosa() {
    if (window.qbCondividi) return window.qbCondividi();
    var c = document.querySelector('link[rel="canonical"]'), h = document.querySelector("h1");
    return { title: h ? h.textContent : document.title, text: h ? h.textContent : document.title, url: c ? c.href : location.href };
  }
  function avvisa(b) {   // «Link copiato» al posto della scritta, per due secondi
    var s = b.querySelector("span") || b, prima = s.getAttribute("data-prima") || s.textContent;
    s.setAttribute("data-prima", prima);
    s.textContent = dlg.getAttribute("data-copiato");
    b.setAttribute("aria-live", "polite");
    clearTimeout(b.vtTimer);
    b.vtTimer = setTimeout(function () { s.textContent = prima; }, 2000);
  }
  function copia(b) {
    var url = cosa().url;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { avvisa(b); }, function () { window.prompt("", url); });
    else window.prompt("", url);
  }
  tutti("[data-condividi]").forEach(function (b) {
    b.addEventListener("click", function () {
      var dove = b.getAttribute("data-condividi");
      conta(dove === "pagina" ? "condividi: quanta-bora" : "quanta-bora:condividi-" + dove);
      if (navigator.share) navigator.share(cosa()).catch(function () {});
      else copia(b);
    });
  });
  tutti("[data-copia]").forEach(function (b) { b.addEventListener("click", function () { conta("quanta-bora:copia-link"); copia(b); }); });
  tutti("[data-whatsapp]").forEach(function (a) {
    a.addEventListener("click", function () {
      var c = cosa();
      a.href = "https://wa.me/?text=" + encodeURIComponent(c.text + " " + c.url);
      conta("quanta-bora:whatsapp");
    });
  });

  /* ---------- installare ----------
     Il clic lo gestisce il file comune dell'app, che apre i passi per il telefono in uso. Dentro l'app già
     installata nasconde la voce, e ad Alberto sembrava tolta: lì resta e porta alla guida, da far vedere ad altri. */
  if (navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)) {
    tutti("[data-installa]").forEach(function (a) { a.removeAttribute("data-vt-app"); a.hidden = false; });
    // la firma in fondo agli articoli
    window.addEventListener("load", function () {
      Array.prototype.forEach.call(document.querySelectorAll("button.vt-app-btn[hidden]"), function (b) {
        var a = document.createElement("a");
        a.className = b.className; a.href = "/guida/app/"; a.innerHTML = b.innerHTML;
        b.replaceWith(a);
      });
    });
  }
})();
