/* vt-app.js — Vento Trieste (5 ott 2026): su tutte le pagine del sito (tranne /barcolana2026/, che
   ha i suoi) mette
   - la firma "Ideato e realizzato da Alberto Broggi", ben visibile prima del piè di pagina
     (Alberto: deve essere chiaro che il sito l'ha fatto lui);
   - "Copia URL" nella firma, accanto agli altri pulsanti (8 ott 2026);
   - "Installa l'app": pulsante nella firma e voce nel menu, che aprono una finestra con i passi per
     aggiungere Vento Trieste alla schermata Home di iPhone e Android (manifest in /manifest.webmanifest).
     Dal 6 dic 2026 solo i passi del telefono e del browser in uso (l'altro telefono in tendina); con
     Chrome, se il browser lo consente, "Installa adesso" in grande. Per chi torna dal telefono, una riga
     d'invito sopra il primo blocco (vedi in fondo). Aperto dall'icona (display-mode standalone) sparisce tutto.
   Lingua: italiano, sloveno su <html lang="sl"> (Žusterna). Stili propri, nero e giallo del sito,
   uguali col tema chiaro e scuro. Conteggi su GoatCounter ("app: …") tramite eventi.js. */
(function () {
  "use strict";
  if (window.__vtApp) return;
  window.__vtApp = true;

  var sl = (document.documentElement.lang || "").indexOf("sl") === 0;
  var T = sl ? {
    da: "Zasnoval in izdelal", mestiere: "Podatki, podatkovne baze in avtomatizacija",
    copia: "Kopiraj URL", copiato: "URL kopiran", suggerimenti: "Predlogi in izboljšave", installa: "Namesti aplikacijo", menu: "📲 Namesti aplikacijo",
    titolo: "Vento Trieste na telefonu", chiudi: "Zapri",
    intro: "Ikona na začetnem zaslonu, ki se odpre kot aplikacija, s svežimi podatki. Brezplačno, nič ni treba prenašati iz trgovine.",
    ora: "Namesti zdaj", oraPc: "Namesti na računalnik", oraSotto: "En dotik, nato potrdi z <strong>Namesti</strong>.",
    daMenu: "Se ne prikaže? Naredi prek menija", altro: "Imaš drug telefon?", tuo: "Tvoj",
    nomi: { safari: "iPhone · Safari", ipad: "iPad · Safari", chromeIos: "iPhone · Chrome", chrome: "Android · Chrome",
      samsung: "Android · Samsung Internet", firefox: "Android · Firefox", ios: "iPhone in iPad · Safari", android: "Android · Chrome" },
    passi: {
      safari26: ["Tapni {PIU} spodaj desno, nato {C} <strong>Deli</strong>."],
      safari: ["Tapni {C} <strong>Deli</strong> v spodnji vrstici."],
      ipad: ["Tapni {C} <strong>Deli</strong> zgoraj desno."],
      chromeIos: ["Tapni {C} <strong>Deli</strong> ob naslovni vrstici."],
      ios: ["Tapni {C} <strong>Deli</strong> (na iOS 26 je v meniju {PIU} spodaj)."],
      home: ["Izberi <strong>Dodaj na začetni zaslon</strong>: če je ne vidiš, se pomakni po seznamu.",
        "Tapni <strong>Dodaj</strong>. Če se prikaže »Odpri kot spletno aplikacijo«, jo pusti vklopljeno."],
      android: ["Tapni {MENU} zgoraj desno.",
        "Izberi <strong>Namesti aplikacijo</strong> ali <strong>Dodaj na začetni zaslon</strong> (če vidiš samo »Odpri v Chromu«, najprej tapni to).",
        "Potrdi z <strong>Namesti</strong>."],
      samsung: ["Tapni {SAMSUNG} spodaj desno.", "Izberi <strong>Dodaj stran na</strong>, nato <strong>Začetni zaslon</strong>.", "Potrdi z <strong>Dodaj</strong>."],
      firefox: ["Tapni {MENU} ob naslovni vrstici.", "Izberi <strong>Namesti</strong> ali <strong>Dodaj na začetni zaslon</strong>.", "Potrdi."]
    },
    inApp: "<strong>Si v drugi aplikaciji</strong> (Instagram, Telegram, Facebook…): od tod se ne da namestiti. Tapni {PIU} ali {MENU} in izberi <strong>Odpri v brskalniku</strong>.",
    usaSafari: "Gre prek <strong>Safarija</strong>: kopiraj povezavo in jo odpri tam.",
    usaChrome: "Najlažje gre prek <strong>Chroma</strong>: kopiraj povezavo in jo odpri tam.",
    copiaLink: "Kopiraj povezavo", linkCopiato: "Povezava kopirana", poi: "Nato v brskalniku:",
    pc: "<strong>Na telefonu</strong>: odpri ventotrieste.info in tapni <strong>📲 Namesti aplikacijo</strong>, s pravimi koraki za tvoj telefon.",
    fatto: "Narejeno: Vento Trieste je na začetnem zaslonu.",
    invito: "Dodaj na začetni zaslon", invitoSotto: "Se pogosto vračaš? Odpre se kot aplikacija, brezplačno.",
    invitoTocco: "En dotik in odpre se kot aplikacija, brezplačno.", invitoChiudi: "Zapri povabilo",
    nota: "Ikona vedno odpre spletno stran: potrebuješ povezavo, podatki so vedno sveži."
  } : {
    da: "Ideato e realizzato da", mestiere: "Dati, database e automazione",
    copia: "Copia URL", copiato: "URL copiato", suggerimenti: "Suggerimenti e migliorie", installa: "Installa l'app", menu: "📲 Installa l'app",
    titolo: "Vento Trieste sul telefono", chiudi: "Chiudi",
    intro: "Un'icona nella Home che si apre come un'app, coi dati del momento. Gratis, niente da scaricare dagli store.",
    ora: "Installa adesso", oraPc: "Installa sul computer", oraSotto: "Un tocco, poi conferma con <strong>Installa</strong>.",
    daMenu: "Non compare? Fallo dal menu", altro: "Hai un altro telefono?", tuo: "Il tuo",
    nomi: { safari: "iPhone · Safari", ipad: "iPad · Safari", chromeIos: "iPhone · Chrome", chrome: "Android · Chrome",
      samsung: "Android · Samsung Internet", firefox: "Android · Firefox", ios: "iPhone e iPad · Safari", android: "Android · Chrome" },
    passi: {
      safari26: ["Tocca {PIU} in basso a destra, poi {C} <strong>Condividi</strong>."],
      safari: ["Tocca {C} <strong>Condividi</strong>, nella barra in basso."],
      ipad: ["Tocca {C} <strong>Condividi</strong>, in alto a destra."],
      chromeIos: ["Tocca {C} <strong>Condividi</strong>, accanto all'indirizzo."],
      ios: ["Tocca {C} <strong>Condividi</strong> (su iOS 26 è nel menu {PIU} in basso)."],
      home: ["Scegli <strong>Aggiungi alla schermata Home</strong>: se non la vedi, scorri l'elenco.",
        "Tocca <strong>Aggiungi</strong>. Se compare «Apri come app web», lascialo attivo."],
      android: ["Tocca {MENU} in alto a destra.",
        "Scegli <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong> (se vedi solo «Apri in Chrome», toccalo prima).",
        "Conferma con <strong>Installa</strong>."],
      samsung: ["Tocca {SAMSUNG} in basso a destra.", "Scegli <strong>Aggiungi pagina a</strong>, poi <strong>Schermata Home</strong>.", "Conferma con <strong>Aggiungi</strong>."],
      firefox: ["Tocca {MENU} accanto all'indirizzo.", "Scegli <strong>Installa</strong> o <strong>Aggiungi alla schermata Home</strong>.", "Conferma."]
    },
    inApp: "<strong>Sei dentro un'altra app</strong> (Instagram, Telegram, Facebook…): da qui non si installa. Tocca {PIU} o {MENU} e scegli <strong>Apri nel browser</strong> (o «Apri in Safari», «Apri in Chrome»).",
    usaSafari: "Si fa da <strong>Safari</strong>: copia il link e aprilo lì.",
    usaChrome: "Si fa più facilmente da <strong>Chrome</strong>: copia il link e aprilo lì.",
    copiaLink: "Copia il link", linkCopiato: "Link copiato", poi: "Poi, nel browser:",
    pc: "<strong>Sul telefono</strong>: apri ventotrieste.info e tocca <strong>📲 Installa l'app</strong>, coi passi giusti per il tuo.",
    fatto: "Fatto: Vento Trieste è nella schermata Home.",
    invito: "Mettila nella Home", invitoSotto: "Torni spesso? Si apre come un'app, gratis, senza store.",
    invitoTocco: "Un tocco e si apre come un'app, gratis, senza store.", invitoChiudi: "Chiudi l'invito",
    nota: "L'icona apre sempre il sito online: serve la connessione, e i dati sono quelli del momento."
  };

  function conta(nome) {
    if (window.vtConta) { window.vtConta(nome); return; }
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: nome, event: true }); } catch (e) {}
  }

  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var ua = navigator.userAgent || "";
  // Android per primo: l'iPad si riconosce da "Mac con schermo touch", che altrimenti prende anche altro
  var os = /Android/i.test(ua) ? "android" :
    (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) ? "ios" : null;
  /* e il browser (6 dic 2026, Alberto: "pochi sanno come fare ed è poco semplice farlo"): la finestra
     mostra solo i passi del telefono e del browser in uso, gli altri in "Hai un altro telefono?". Dentro
     Instagram, Telegram, Facebook… (browser delle app, che non installano) il primo passo è aprire la
     pagina nel browser vero; con Firefox o Edge su iPhone si passa da Safari. Safari 26 (iOS 26) ha
     Condividi nel menu •••. */
  var ipad = os === "ios" && !/iPhone|iPod/.test(ua);
  var safari26 = (parseInt((ua.match(/Version\/(\d+)/) || [])[1], 10) || 0) >= 26;
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|Pinterest|GSA\/|; wv\)/i.test(ua) ||
    (os === "ios" && !/Safari\//.test(ua));
  var browser = !os ? null : inApp ? "app" :
    os === "ios" ? (/CriOS/.test(ua) ? "chrome" : /FxiOS|EdgiOS|OPiOS|OPT\//.test(ua) ? "altro" : "safari") :
    /SamsungBrowser/.test(ua) ? "samsung" : /Firefox\//.test(ua) ? "firefox" :
    /EdgA|OPR\/|YaBrowser|UCBrowser|MiuiBrowser|HuaweiBrowser|DuckDuckGo/.test(ua) ? "altro" : "chrome";

  var st = document.createElement("style");
  st.textContent =
    ".vt-autore{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.9rem 1.2rem;max-width:1160px;margin:1.2rem auto;padding:1rem 1.15rem;" +
      "background:#0b0f13;color:#eef2f5;border:1px solid #26313a;border-left:5px solid #f0f43c;border-radius:14px;box-sizing:border-box;font-family:inherit}" +
    ".vt-autore-chi{display:flex;align-items:center;gap:.85rem;min-width:0;text-align:left}" +
    ".vt-autore-chi img{width:52px;height:52px;border-radius:12px;flex:none}" +
    ".vt-autore-chi small{display:block;font-size:.68rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f0f43c}" +
    ".vt-autore-chi strong{display:block;font-size:1.4rem;line-height:1.15;font-weight:800;color:#fff}" +
    ".vt-autore-chi span{display:block;font-size:.84rem;color:#b1bcc4}" +
    ".vt-autore-azioni{display:flex;flex-wrap:wrap;gap:.5rem}" +
    // "html .vt-autore …": devono battere ":root[data-theme=light] a/button" di footer-widgets.css
    "html .vt-autore .vt-autore-azioni a,html .vt-autore .vt-autore-azioni button{display:inline-flex;align-items:center;gap:.4rem;min-height:40px;margin:0;padding:.45rem .95rem;border-radius:10px;" +
      "border:1px solid #33414c;background:#151b21;color:#eef2f5;font:inherit;font-size:.88rem;font-weight:700;text-decoration:none;cursor:pointer;box-shadow:none}" +
    "html .vt-autore .vt-autore-azioni a:hover,html .vt-autore .vt-autore-azioni button:hover{border-color:#f0f43c;color:#fff;background:#1c242b}" +
    "html .vt-autore .vt-autore-azioni .vt-app-btn{background:#f0f43c;border-color:#f0f43c;color:#07090c}" +
    "html .vt-autore .vt-autore-azioni .vt-app-btn:hover{background:#fff;border-color:#fff;color:#07090c}" +
    ".vt-autore [hidden],.vt-app-dlg [hidden]{display:none!important}" +
    "@media (max-width:560px){.vt-autore{margin:1rem .75rem}.vt-autore-azioni{width:100%}.vt-autore-azioni>*{flex:1 1 auto;justify-content:center}}" +
    // la finestra (6 dic 2026): "html .vt-app-dlg …" batte ":root[data-theme=light] h3/button" del sito,
    // che col tema chiaro faceva il titolo blu scuro sul nero
    ".vt-app-dlg{width:min(560px,calc(100vw - 24px));max-height:min(90vh,760px);padding:0;border:1px solid #2a343d;border-top:4px solid #f0f43c;border-radius:14px;" +
      "background:#10151a;color:#e7edf1;box-shadow:0 24px 60px rgba(0,0,0,.5);overflow:hidden;font-family:inherit}" +
    ".vt-app-dlg[open]{display:flex;flex-direction:column}" +
    ".vt-app-dlg::backdrop{background:rgba(0,0,0,.6)}" +
    ".vt-app-testa{display:flex;align-items:center;gap:.7rem;padding:.65rem .75rem .65rem 1rem;border-bottom:1px solid #2a343d}" +
    ".vt-app-testa img{width:36px;height:36px;border-radius:9px;flex:none}" +
    "html .vt-app-dlg .vt-app-testa h3{flex:1 1 auto;min-width:0;margin:0;font-size:1.05rem;line-height:1.2;font-weight:800;color:#fff}" +
    "html .vt-app-dlg .vt-app-x{flex:none;display:grid;place-items:center;width:44px;height:44px;min-height:0;margin:0;padding:0;border-radius:50%;border:1px solid #33414c;" +
      "background:#151b21;color:#fff;font-size:1rem;cursor:pointer;box-shadow:none}" +
    ".vt-app-corpo{overflow-y:auto;padding:.8rem 1rem 1rem;font-size:.95rem;line-height:1.5;color:#c9d3da}" +
    ".vt-app-corpo:focus{outline:none}" +
    "html .vt-app-dlg .vt-app-corpo strong{color:#fff}" +
    "html .vt-app-dlg p{margin:0}" +
    "html .vt-app-dlg .vt-app-intro{font-size:.88rem;color:#b1bcc4}" +
    ".vt-app-ora{margin:.8rem 0 0}" +
    "html .vt-app-dlg .vt-app-ora button{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;min-height:52px;margin:0;padding:.6rem 1rem;border:0;border-radius:12px;" +
      "background:#f0f43c;color:#07090c;font:inherit;font-size:1.05rem;font-weight:850;cursor:pointer;box-shadow:none}" +
    "html .vt-app-dlg .vt-app-ora p{margin-top:.35rem;text-align:center;font-size:.8rem;color:#9aa7b1}" +
    "html .vt-app-dlg .vt-app-ora p strong{color:#c9d3da}" +
    ".vt-app-os{margin-top:.8rem;padding:.75rem .85rem .8rem;border:1px solid #2a343d;border-radius:12px}" +
    ".vt-app-os.tuo{border-color:#f0f43c;background:#141b21}" +
    "html .vt-app-dlg .vt-app-os h4{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem;margin:0 0 .55rem;font-size:.76rem;font-weight:800;letter-spacing:.08em;" +
      "text-transform:uppercase;color:#f0f43c}" +
    ".vt-app-tuo{padding:.1rem .5rem;border-radius:999px;background:#f0f43c;color:#07090c;font-size:.66rem;letter-spacing:.06em}" +
    // i passi: numeri tondi gialli; i tasti da cercare disegnati come sul telefono
    ".vt-app-passi{counter-reset:vtp;list-style:none;margin:0;padding:0}" +
    "html .vt-app-dlg .vt-app-passi li{counter-increment:vtp;position:relative;margin:.55rem 0 0;padding-left:2.2rem;min-height:1.6rem;color:#e7edf1}" +
    "html .vt-app-dlg .vt-app-passi li:first-child{margin-top:0}" +
    ".vt-app-passi li::before{content:counter(vtp);position:absolute;left:0;top:.02rem;display:grid;place-items:center;width:1.55rem;height:1.55rem;border-radius:50%;" +
      "background:#f0f43c;color:#07090c;font-size:.82rem;font-weight:850;line-height:1}" +
    ".vt-tasto{display:inline-flex;align-items:center;justify-content:center;min-width:1.95em;height:1.65em;padding:0 .35em;margin:0 .1em;border:1px solid #556572;border-radius:8px;" +
      "background:#222c35;color:#fff;font-weight:800;line-height:1;vertical-align:-.4em;white-space:nowrap}" +
    ".vt-tasto svg{width:1.05em;height:1.05em}" +
    ".vt-app-avviso{margin-top:.8rem;padding:.7rem .85rem;border-radius:12px;border:1px solid #f0f43c;background:rgba(240,244,60,.07)}" +
    "html .vt-app-dlg .vt-app-copia{display:inline-flex;align-items:center;gap:.4rem;min-height:44px;margin:.55rem 0 0;padding:.45rem .95rem;border-radius:10px;" +
      "border:1px solid #f0f43c;background:transparent;color:#fff;font:inherit;font-size:.9rem;font-weight:700;cursor:pointer;box-shadow:none}" +
    "html .vt-app-dlg .vt-app-poi{margin-top:.7rem;font-size:.85rem;color:#9aa7b1}" +
    "html .vt-app-dlg details>summary{display:flex;align-items:center;min-height:44px;cursor:pointer;color:#f0f43c;font-weight:700;font-size:.9rem;list-style:none}" +
    ".vt-app-dlg details>summary::-webkit-details-marker{display:none}" +
    ".vt-app-dlg details>summary::before{content:'▸';width:1.1rem}" +
    ".vt-app-dlg details[open]>summary::before{content:'▾'}" +
    ".vt-app-menu{margin-top:.4rem}.vt-app-menu .vt-app-os,.vt-app-altro .vt-app-os{margin-top:.1rem}" +
    ".vt-app-altro{margin-top:.6rem;border-top:1px solid #2a343d}" +
    "html .vt-app-dlg .vt-app-pc{margin-top:.8rem}" +
    "html .vt-app-dlg .vt-app-fatto{margin:.3rem 0;font-size:1.05rem;font-weight:800;color:#fff}" +
    "html .vt-app-dlg .vt-app-nota{margin-top:.5rem;font-size:.78rem;color:#9aa7b1}" +
    "html .vt-app-dlg button:focus-visible,html .vt-app-dlg summary:focus-visible{outline:3px solid #f0f43c;outline-offset:2px}" +
    ".vt-share-ico{width:1.15em;height:1.15em;vertical-align:-.2em}" +
    "@media (max-width:560px){.vt-app-dlg{width:100vw;max-width:100vw;max-height:90vh;margin:auto 0 0;border-radius:16px 16px 0 0;border-left:0;border-right:0;border-bottom:0}" +
      ".vt-app-corpo{padding-bottom:calc(1rem + env(safe-area-inset-bottom))}}";
  document.head.appendChild(st);

  // ---- firma, prima del piè di pagina ----
  var card = document.createElement("section");
  card.className = "vt-autore";
  card.setAttribute("aria-label", T.da + " Alberto Broggi");
  card.innerHTML =
    '<div class="vt-autore-chi"><img src="/icon-192.png" alt="" width="52" height="52">' +
      "<div><small>" + T.da + "</small><strong>Alberto Broggi</strong><span>" + T.mestiere + "</span></div></div>" +
    '<div class="vt-autore-azioni">' +
      '<button type="button" class="vt-app-btn" data-vt-app' + (standalone ? " hidden" : "") + '><span aria-hidden="true">📲</span><span>' + T.installa + "</span></button>" +
      '<button type="button" data-vt-copia><span aria-hidden="true">🔗</span><span>' + T.copia + "</span></button>" +
      '<a href="mailto:bebroggi@gmail.com?subject=' + encodeURIComponent("[ventotrieste.info] " + T.suggerimenti) + '"><span aria-hidden="true">✉️</span><span>' + T.suggerimenti + "</span></a>" +
      '<a href="https://bebroggi.it" target="_blank" rel="noopener">bebroggi.it ↗</a></div>';
  var piede = document.querySelector("footer.site-footer, footer.page-footer, body > footer");
  if (piede && piede.parentNode) piede.parentNode.insertBefore(card, piede);
  else (document.querySelector("main") || document.body).appendChild(card);

  // ---- "Copia URL" (8 ott 2026): indirizzo pulito della pagina, senza ?utm_… e #sezione.
  // Serve anche aperto dall'icona, dove la barra degli indirizzi non c'è.
  // (anche "Copia il link" nella finestra dell'app, 6 dic 2026: da Instagram o Telegram si incolla in Safari/Chrome)
  function copiaUrl(fatto, titolo) {
    var url = location.origin + location.pathname;
    function aMano() {   // Clipboard API assente o negata: copia classica, se no mostro l'indirizzo
      var ta = document.createElement("textarea"), ok = false;
      ta.value = url; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      if (ok) fatto(); else try { window.prompt(titolo, url); } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(fatto, aMano);
    else aMano();
  }
  var copia = card.querySelector("[data-vt-copia]"), copiaTimer = null;
  copia.addEventListener("click", function () {
    var icona = copia.firstElementChild, etichetta = copia.lastElementChild;
    copiaUrl(function () {
      icona.textContent = "✓"; etichetta.textContent = T.copiato;
      clearTimeout(copiaTimer);
      copiaTimer = setTimeout(function () { icona.textContent = "🔗"; etichetta.textContent = T.copia; }, 2200);
    }, T.copia);
    conta("condividi: copia url");
  });

  if (standalone) return;

  // ---- voce nel menu in alto ----
  var menu = document.getElementById("topnav") || document.querySelector(".topbar .toplinks");
  if (menu && !menu.querySelector("[data-vt-app]")) {
    var voce = document.createElement("a");
    voce.href = "#";
    voce.setAttribute("data-vt-app", "");
    voce.className = "vt-app-voce";
    voce.textContent = T.menu;
    var birra = menu.querySelector(".topnav-birra");
    if (birra) birra.parentNode.insertBefore(voce, birra); else menu.appendChild(voce);
  }

  // ---- finestra con le istruzioni ----
  var CONDIVIDI = '<svg class="vt-share-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M8.5 10H6.5a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  /* 6 dic 2026 (Alberto: "pochi sanno come fare ed è poco semplice farlo"): prima c'erano i passi di
     iPhone e di Android uno sotto l'altro, quattro a testa. Ora solo quelli del telefono e del browser in
     uso, tre, coi tasti da cercare disegnati come sul telefono; l'altro telefono in una tendina. Dove
     Chrome lo consente "Installa adesso" in grande, e i passi del menu vanno in tendina. */
  var TASTI = {
    C: '<span class="vt-tasto" role="img" aria-label="' + (sl ? "gumb Deli" : "tasto Condividi") + '">' + CONDIVIDI + "</span>",
    PIU: '<span class="vt-tasto" role="img" aria-label="' + (sl ? "tri pike" : "tre puntini") + '">•••</span>',
    MENU: '<span class="vt-tasto" role="img" aria-label="' + (sl ? "tri navpične pike" : "tre puntini in verticale") + '">⋮</span>',
    SAMSUNG: '<span class="vt-tasto" role="img" aria-label="' + (sl ? "tri črte" : "tre righe") + '">≡</span>'
  };
  function tasti(t) { return t.replace(/\{(C|PIU|MENU|SAMSUNG)\}/g, function (x, k) { return TASTI[k]; }); }
  function sezione(nome, lista, tuo) {
    return '<section class="vt-app-os' + (tuo ? " tuo" : "") + '"><h4>' + (tuo ? '<span class="vt-app-tuo">' + T.tuo + "</span>" : "") + nome + "</h4>" +
      '<ol class="vt-app-passi">' + lista.map(function (p) { return "<li>" + tasti(p) + "</li>"; }).join("") + "</ol></section>";
  }
  var P = T.passi;
  // il telefono in uso: [nome, passi]. Da un'altra app o da un altro browser si passa da Safari / Chrome
  var mio = os === "ios" ? (browser === "chrome" ? [T.nomi.chromeIos, P.chromeIos.concat(P.home)] :
      [ipad ? T.nomi.ipad : T.nomi.safari, (ipad ? P.ipad : safari26 ? P.safari26 : P.safari).concat(P.home)]) :
    os === "android" ? (browser === "samsung" ? [T.nomi.samsung, P.samsung] : browser === "firefox" ? [T.nomi.firefox, P.firefox] : [T.nomi.chrome, P.android]) : null;
  var sezIos = sezione(T.nomi.ios, P.ios.concat(P.home)), sezAndroid = sezione(T.nomi.android, P.android);
  var richiesta = null, installata = false;

  function corpo() {
    var nota = '<p class="vt-app-nota">' + T.nota + "</p>";
    if (installata) return '<p class="vt-app-fatto">✓ ' + T.fatto + "</p>" + nota;
    var h = '<p class="vt-app-intro">' + T.intro + "</p>";
    if (richiesta) h += '<div class="vt-app-ora"><button type="button" data-vt-installa><span aria-hidden="true">📲</span>' + (os ? T.ora : T.oraPc) + "</button>" +
      (os ? "<p>" + T.oraSotto + "</p>" : "") + "</div>";
    if (!mio) return h + '<p class="vt-app-pc">' + T.pc + "</p>" + sezIos + sezAndroid + nota;   // computer
    var copia = '<button type="button" class="vt-app-copia" data-vt-copia-link><span aria-hidden="true">🔗</span><span>' + T.copiaLink + "</span></button>";
    if (browser === "app") h += '<div class="vt-app-avviso"><p>' + tasti(T.inApp) + "</p>" + copia + '</div><p class="vt-app-poi">' + T.poi + "</p>";
    else if (browser === "altro") h += '<div class="vt-app-avviso"><p>' + (os === "ios" ? T.usaSafari : T.usaChrome) + "</p>" + copia + "</div>";
    var tuoi = sezione(mio[0], mio[1], true);
    h += richiesta ? '<details class="vt-app-menu"><summary>' + T.daMenu + "</summary>" + tuoi + "</details>" : tuoi;
    return h + '<details class="vt-app-altro"><summary>' + T.altro + "</summary>" + (os === "ios" ? sezAndroid : sezIos) + "</details>" + nota;
  }

  var dlg = document.createElement("dialog");
  dlg.className = "vt-app-dlg";
  dlg.setAttribute("aria-labelledby", "vtAppTitolo");
  // il fuoco va sul testo (autofocus), non sulla ✕: niente anello giallo sulla ✕ appena si apre
  dlg.innerHTML =
    '<div class="vt-app-testa"><img src="/icon-192.png" alt="" width="36" height="36"><h3 id="vtAppTitolo">' + T.titolo + "</h3>" +
      '<button type="button" class="vt-app-x" aria-label="' + T.chiudi + '" title="' + T.chiudi + '">✕</button></div>' +
    '<div class="vt-app-corpo" tabindex="-1" autofocus></div>';
  document.body.appendChild(dlg);
  var corpoEl = dlg.querySelector(".vt-app-corpo");
  function ridisegna() { if (dlg.open) corpoEl.innerHTML = corpo(); }
  var chiudi = function () { if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open"); };
  dlg.querySelector(".vt-app-x").addEventListener("click", chiudi);
  dlg.addEventListener("click", function (e) {
    if (e.target === dlg) { chiudi(); return; }   // tocco sullo sfondo
    var b = e.target.closest ? e.target.closest("[data-vt-installa],[data-vt-copia-link]") : null;
    if (!b) return;
    if (b.hasAttribute("data-vt-installa")) { installa(); return; }
    var et = b.lastElementChild;
    copiaUrl(function () { et.textContent = T.linkCopiato; setTimeout(function () { et.textContent = T.copiaLink; }, 2200); }, T.copiaLink);
    conta("app: copia link");
  });
  function apri() {
    corpoEl.innerHTML = corpo();
    if (typeof dlg.showModal === "function") { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
    corpoEl.scrollTop = 0;
    conta("app: istruzioni" + (os ? " " + os : ""));
  }

  // Chrome (Android e computer): la finestra vera di installazione, al posto dei passi
  function installa() {
    if (!richiesta) return false;
    var r = richiesta;
    richiesta = null;
    r.prompt();
    r.userChoice.then(function (c) {
      conta("app: installa " + (c && c.outcome));
      if (c && c.outcome === "accepted") fatto(); else ridisegna();
    }).catch(function () {});
    ridisegna();
    return true;
  }
  function fatto() {
    installata = true;
    salvaInvito("installata");
    if (invito) { invito.remove(); invito = null; }
    ridisegna();
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    richiesta = e;
    ridisegna();
    var s = invito && invito.querySelector(".vb-testo small");
    if (s) s.textContent = T.invitoTocco;
  });
  window.addEventListener("appinstalled", function () { conta("app: installata"); fatto(); });

  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-vt-app]") : null;
    if (!b) return;
    e.preventDefault();
    // il menu in alto si chiude (footer-widgets.js lo chiude al clic su un link)
    if (invito && invito.contains(b)) {   // l'invito ha fatto il suo lavoro: su Android installa subito
      salvaInvito("aperto");
      conta("app: invito apri");
      invito.remove(); invito = null;
      if (installa()) return;
    }
    apri();
  });

  /* ---- invito per chi torna (6 dic 2026, Alberto: "pochi sanno come fare") ----
     Una riga nella pagina, come il benvenuto di footer-widgets.css e mai insieme a lui: solo dal telefono
     e dal secondo giorno diverso in cui si apre il sito (chi torna è chi ci guadagna), sopra il primo
     blocco (.hero), non su guida, Barcolana e admin. Sparisce per sempre quando si tocca o si chiude,
     quando l'app è installata, o dopo 5 giorni in cui è comparsa senza che la si toccasse.
     localStorage vt-app-invito: g ultimo giorno, n giorni diversi, v giorni in cui è comparsa (vg
     l'ultimo), fine (aperto, chiuso, installata, ignorato). GoatCounter: app: invito visto|apri|chiudi. */
  var invito = null, statoInvito = null;
  function salvaInvito(fine) {
    if (!statoInvito) return;
    if (fine) statoInvito.fine = fine;
    try { localStorage.setItem("vt-app-invito", JSON.stringify(statoInvito)); } catch (e) {}
  }
  (function () {
    if (!os) return;
    try { statoInvito = JSON.parse(localStorage.getItem("vt-app-invito") || "null"); } catch (e) { return; }
    if (!statoInvito || typeof statoInvito !== "object") statoInvito = { g: "", n: 0, v: 0, vg: "" };
    if (statoInvito.fine) return;
    var oggi = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
    if (statoInvito.g !== oggi) { statoInvito.g = oggi; statoInvito.n++; }
    var main = document.querySelector("main"), hero = main && main.querySelector(".hero");
    var qui = statoInvito.n >= 2 && hero && !document.documentElement.classList.contains("vt-con-benvenuto") &&
      !/^\/(guida|barcolana|admin)/.test(location.pathname) && document.querySelector('link[href*="footer-widgets.css"]');
    if (!qui) { salvaInvito(); return; }
    if (statoInvito.vg !== oggi) {
      if (statoInvito.v >= 5) { salvaInvito("ignorato"); return; }
      statoInvito.v++; statoInvito.vg = oggi;
      conta("app: invito visto");
    }
    salvaInvito();
    invito = document.createElement("aside");
    invito.className = "vt-benvenuto vt-app-invito";
    invito.setAttribute("aria-label", T.titolo);
    invito.innerHTML =
      '<a class="vb-link" href="#" data-vt-app>' +
        '<span class="vb-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg></span>' +
        '<span class="vb-testo"><b>' + T.invito + "</b><small>" + (richiesta ? T.invitoTocco : T.invitoSotto) + "</small></span>" +
        '<span class="vb-freccia" aria-hidden="true">→</span></a>' +
      '<button type="button" class="vb-x" aria-label="' + T.invitoChiudi + '" title="' + T.chiudi + '">✕</button>';
    hero.parentNode.insertBefore(invito, hero);
    invito.querySelector(".vb-x").addEventListener("click", function () {
      salvaInvito("chiuso");
      conta("app: invito chiudi");
      invito.remove(); invito = null;
    });
  })();
})();
