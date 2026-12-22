/* admin.js — area riservata di Vento Trieste (26 ott 2026).
   La pagina non contiene dati né chiavi: dopo "Accedi con Google" il Worker
   ventotrieste-previsioni verifica che l'account sia quello autorizzato e risponde con una
   sessione di 12 ore. Dal 27 ott la sessione sta in localStorage, così resta anche chiudendo
   l'app della schermata Home (manifest con ambito /admin/, icona "VT Admin"); dentro l'app
   Google entra "a passaggio" (redirect), perché la sua finestrella non torna indietro.
   Viste: Dashboard (visite, vento, servizi), Bot, Instagram (post automatici, 21 dic 2026) e
   Impostazioni (bot, chiavi, Search Console).
   Le chiavi API si scrivono ma non si rileggono: il Worker le cifra e mostra solo
   "impostata, finisce con …1234". */
(function () {
  "use strict";

  // Client ID OAuth di Google Cloud (progetto "Vento Trieste", client "ventotrieste-admin",
  // origini https://ventotrieste.info e http://localhost:8777, modalità test): non è un segreto.
  const GOOGLE_CLIENT_ID = "57848470199-e86uchji59hd0n7t4ocho8kq2ssjic3g.apps.googleusercontent.com";
  const locale = ["localhost", "127.0.0.1"].includes(location.hostname);
  const API = locale ? "http://localhost:8787" : "https://ventotrieste-previsioni.bebroggi.workers.dev";
  const CHIAVE_SESSIONE = "vt-admin-sessione";
  const CHIAVE_PERIODO = "vt-admin-periodo";
  const CHIAVE_CLASSIFICA = "vt-admin-classifica";

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const data = iso => iso ? new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  const n1 = v => v == null ? "–" : String(Math.round(v * 10) / 10).replace(".", ",");
  const intero = v => v == null ? "–" : Number(v).toLocaleString("it-IT");
  const giornoBreve = g => new Date(g + "T12:00:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });

  // aperta dall'icona della schermata Home (app a schermo intero)
  const inApp = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  // l'icona VT Admin parte da /admin/?app=vt-admin (manifest): così si distingue dall'app Vento
  // Trieste, che su Android apre anche i link ad /admin (27 ott, Alberto: "non vedo l'icona")
  if (/[?&]app=vt-admin\b/.test(location.search)) {
    try { sessionStorage.setItem("vt-admin-app", "1"); } catch (e) { /* storage bloccato */ }
    history.replaceState(null, "", location.pathname + location.hash);
  }
  const android = /Android/i.test(navigator.userAgent);
  const appAdmin = (() => { try { return inApp && sessionStorage.getItem("vt-admin-app") === "1"; } catch (e) { return false; } })();
  // su Android, dentro un'altra app (Vento Trieste) o nel browser interno di Telegram & co. ("; wv)")
  // non si può installare niente: si offre di aprire la pagina in Chrome
  const dentroAltraApp = android && ((inApp && !appAdmin) || /; wv\)/.test(navigator.userAgent));

  function leggi(chiave) { try { return localStorage.getItem(chiave); } catch (e) { return null; } }
  function scrivi(chiave, v) { try { v == null ? localStorage.removeItem(chiave) : localStorage.setItem(chiave, v); } catch (e) { /* storage bloccato */ } }

  let sessione = leggi(CHIAVE_SESSIONE);
  let periodo = [7, 30, 90, 365].includes(+leggi(CHIAVE_PERIODO)) ? +leggi(CHIAVE_PERIODO) : 30;
  let periodoBot = 7;
  let ultimoStato = null, ultimeVisite = null, ultimoBot = null, ultimoIG = null;

  async function chiama(percorso, corpo) {
    const r = await fetch(API + percorso, {
      method: corpo ? "POST" : "GET",
      headers: Object.assign({ "Content-Type": "application/json" }, sessione ? { Authorization: "Bearer " + sessione } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && sessione) { sessione = null; scrivi(CHIAVE_SESSIONE, null); mostraAccesso("Sessione scaduta: rientra."); throw new Error("accesso richiesto"); }
    if (!r.ok) throw new Error(j.errore || "errore " + r.status);
    return j;
  }

  /* ---------------- accesso ---------------- */
  function mostraAccesso(errore) {
    $("vistaDashboard").hidden = $("vistaImpostazioni").hidden = true;
    $("accesso").hidden = false;
    $("btnEsci").hidden = $("btnAggiorna").hidden = $("viste").hidden = true;
    $("chi").textContent = "Area riservata";
    $("accessoErrore").hidden = !errore;
    $("accessoErrore").textContent = errore || "";
    $("btnSviluppo").hidden = !locale;
    if (!GOOGLE_CLIENT_ID) {
      $("accessoNota").hidden = false;
      $("accessoNota").textContent = "Il login con Google non è ancora configurato (manca il Client ID OAuth).";
      return;
    }
    const avvia = () => {
      // nell'app della schermata Home la finestrella di Google non torna alla pagina: Google
      // rimanda invece il token al Worker, che torna qui con un codice usa-e-getta (#codice=…)
      window.google.accounts.id.initialize(inApp
        ? { client_id: GOOGLE_CLIENT_ID, auto_select: false, ux_mode: "redirect", login_uri: API + "/admin/accesso-google" }
        : { client_id: GOOGLE_CLIENT_ID, callback: dopoGoogle, auto_select: false, ux_mode: "popup" });
      window.google.accounts.id.renderButton($("bottoneGoogle"), { theme: "filled_black", size: "large", shape: "pill", text: "signin_with", locale: "it" });
    };
    if (window.google && window.google.accounts) { avvia(); return; }
    if (document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) return;
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = avvia;
    document.head.appendChild(s);
  }
  async function dopoGoogle(risposta) {
    try {
      const j = await chiama("/admin/accesso", { credential: risposta.credential });
      sessione = j.token; scrivi(CHIAVE_SESSIONE, j.token);
      apri();
    } catch (err) {
      mostraAccesso("Accesso negato: " + err.message);
    }
  }
  // ritorno dall'accesso "a passaggio": #codice=… si scambia una volta sola con la sessione
  async function dopoPassaggio() {
    const m = /^#(codice|errore)=([^&]+)/.exec(location.hash);
    if (!m) return false;
    history.replaceState(null, "", location.pathname);
    if (m[1] === "errore") { mostraAccesso("Accesso negato: " + decodeURIComponent(m[2]).replace(/-/g, " ")); return true; }
    try {
      let j;
      try { j = await chiama("/admin/accesso-codice", { codice: m[2] }); }
      catch (e) { await new Promise(r => setTimeout(r, 1500)); j = await chiama("/admin/accesso-codice", { codice: m[2] }); }
      sessione = j.token; scrivi(CHIAVE_SESSIONE, j.token);
      apri();
    } catch (err) {
      mostraAccesso("Accesso non riuscito: " + err.message);
    }
    return true;
  }
  $("btnSviluppo").addEventListener("click", async () => {
    try {
      const j = await chiama("/admin/accesso-sviluppo", {});
      sessione = j.token; scrivi(CHIAVE_SESSIONE, j.token);
      apri();
    } catch (err) {
      mostraAccesso("Accesso di sviluppo non disponibile: " + err.message);
    }
  });
  $("btnEsci").addEventListener("click", () => {
    sessione = null; scrivi(CHIAVE_SESSIONE, null);
    if (window.google && window.google.accounts) window.google.accounts.id.disableAutoSelect();
    mostraAccesso();
  });
  $("btnAggiorna").addEventListener("click", () => carica(true));

  /* ---------------- viste: Dashboard / Bot / Instagram / Impostazioni (#bot, #instagram, #impostazioni) ---------------- */
  const VISTE = { dashboard: "vistaDashboard", bot: "vistaBot", instagram: "vistaInstagram", impostazioni: "vistaImpostazioni" };
  function vistaDaIndirizzo() { const v = location.hash.slice(1); return VISTE[v] && v !== "dashboard" ? v : "dashboard"; }
  function mostraVista(nome) {
    Object.keys(VISTE).forEach(v => { $(VISTE[v]).hidden = v !== nome; });
    document.querySelectorAll(".vista-tasto").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.vista === nome)));
    // il riepilogo del bot si legge solo quando serve: sono parecchie letture del KV
    if (nome === "bot" && !ultimoBot) caricaBot();
    if (nome === "instagram" && !ultimoIG) caricaIG();
  }
  document.querySelectorAll(".vista-tasto").forEach(b => b.addEventListener("click", () => {
    history.replaceState(null, "", b.dataset.vista === "dashboard" ? location.pathname : "#" + b.dataset.vista);
    mostraVista(b.dataset.vista);
  }));
  window.addEventListener("hashchange", () => { if (sessione) mostraVista(vistaDaIndirizzo()); });

  function apri() {
    $("accesso").hidden = true;
    $("btnEsci").hidden = $("btnAggiorna").hidden = $("viste").hidden = false;
    mostraVista(vistaDaIndirizzo());
    carica();
  }
  async function carica() {
    $("aggiornato").textContent = "Controllo i servizi…";
    $("btnAggiorna").disabled = true;
    await Promise.all([caricaStato(), caricaVisite(), caricaHotel(), ultimoBot || !$("vistaBot").hidden ? caricaBot() : null,
      ultimoIG || !$("vistaInstagram").hidden ? caricaIG() : null]);
    $("btnAggiorna").disabled = false;
  }
  async function caricaStato() {
    try {
      const s = await chiama("/admin/stato");
      ultimoStato = s;
      $("chi").textContent = s.email;
      disegnaStato(s);
      $("aggiornato").textContent = "Controllato alle " + new Date(s.quando).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    } catch (err) {
      $("aggiornato").textContent = "Non riesco a leggere lo stato: " + err.message;
    }
  }
  /* i cartoncini creati dagli hotel su /hotel/qr/ (21 dic 2026; Worker: src/hotel.js) */
  async function caricaHotel() {
    const box = $("hotelElenco");
    if (!box) return;
    try {
      const { hotel } = await chiama("/admin/hotel");
      if (!hotel.length) { box.innerHTML = '<p class="nota">Ancora nessuno.</p>'; return; }
      box.innerHTML = '<ol class="classifica">' + hotel.map(x =>
        '<li><span class="c-nome">' + esc(x.hotel) + "<small>" +
          esc([x.responsabile, x.email].concat(x.telefono ? [x.telefono] : []).join(" · ")) + "<br>" +
          esc(["QR ?h=" + x.sigla, x.tema === "chiaro" ? "bianco" : "nero"].concat(x.logo ? ["con logo"] : [])
            .concat(["dal " + giornoBreve(String(x.creato).slice(0, 10))]).concat(x.volte > 1 ? ["rifatto " + x.volte + " volte"] : []).join(" · ")) +
          "</small></span>" +
          '<span class="c-valore"><button type="button" class="periodo" data-cancella-hotel="' + esc(x.sigla) + '">Cancella</button></span></li>').join("") + "</ol>";
    } catch (err) {
      box.innerHTML = '<p class="nota">Non riesco a leggere l\'elenco: ' + esc(err.message) + "</p>";
    }
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("[data-cancella-hotel]");
    if (!b) return;
    if (!confirm("Cancellare i dati di questo hotel? Il QR stampato continua a funzionare.")) return;
    b.disabled = true;
    try { await chiama("/admin/hotel/cancella", { sigla: b.dataset.cancellaHotel }); } catch (err) { alert(err.message); }
    caricaHotel();
  });
  async function caricaVisite() {
    $("persone").setAttribute("aria-busy", "true");
    try {
      ultimeVisite = await chiama("/admin/visite?giorni=" + periodo);
    } catch (err) {
      ultimeVisite = { configurato: true, errore: err.message };
    }
    $("persone").removeAttribute("aria-busy");
    disegnaVisite(ultimeVisite);
    if (ultimoStato) disegnaTessere(ultimoStato, ultimeVisite);
  }
  document.querySelectorAll("#periodiVisite .periodo").forEach(b => {
    b.setAttribute("aria-pressed", String(+b.dataset.giorni === periodo));
    b.addEventListener("click", () => {
      periodo = +b.dataset.giorni;
      scrivi(CHIAVE_PERIODO, String(periodo));
      document.querySelectorAll("#periodiVisite .periodo").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      caricaVisite();
    });
  });

  /* ---------------- tessere in cima ---------------- */
  function disegnaTessere(s, v) {
    const ok = s.servizi.filter(x => x.esito === "ok").length;
    const fresche = s.centraline.filter(x => x.esito === "ok").length;
    const t = [];
    if (v && v.configurato && !v.errore) {
      // persone vere (eventi giorno:sessione-1) e pagine viste senza eventi: il totale di GoatCounter
      // conta anche gli eventi, 4-5 per visita (7 nov 2026: 2082 "visitatori" non erano persone)
      const p = v.persone && !v.persone.errore ? v.persone : null;
      if (p && p.oggi) t.push({ etichetta: "Persone oggi", valore: intero(p.oggi.persone),
        sotto: "in media " + intero(Math.round(p.personeAlGiorno)) + " al giorno" });
      if (v.viste) t.push({ etichetta: "Pagine viste oggi", valore: intero(v.viste.oggi),
        sotto: intero(v.viste.totale) + " " + nelPeriodo(v) + variazione(v.viste, v.giorni).replace(/ sui .*/, "") });
      if (v.qr && !v.qr.errore) t.push({ etichetta: "Qr code scan" + (v.giorni === 365 ? "" : ", " + v.giorni + " giorni"), valore: intero(v.qr.totale),
        sotto: "oggi " + intero(v.qr.oggi) + " · " + intero(v.qr.nuovi) + (v.qr.nuovi === 1 ? " persona nuova" : " persone nuove") });
    }
    if (s.surfabili30) t.push({ etichetta: "Giornate surfabili", valore: s.surfabili30.surfabili, sotto: "negli ultimi " + s.surfabili30.giorni + " giorni del registro" });
    t.push({ etichetta: "Servizi che funzionano", valore: ok + " su " + s.servizi.length, sotto: ok === s.servizi.length ? "tutto a posto" : "guarda sotto" });
    t.push({ etichetta: "Centraline fresche", valore: fresche + " su " + s.centraline.length, sotto: "soglie dei dati freschi" });
    if (s.telegram) t.push({ etichetta: "Bot Telegram", valore: s.telegram.chat ? "collegato" : "da collegare",
      sotto: s.telegram.messaggi ? intero(s.telegram.messaggi) + " messaggi ricevuti" + (s.telegram.ultimo ? " · ultimo " + data(s.telegram.ultimo) : "") : "nessun messaggio ancora" });
    $("tessere").innerHTML = t.map(x => '<div class="tessera"><span class="t-etichetta">' + esc(x.etichetta) + '</span><b class="t-valore">' + esc(x.valore) +
      '</b><span class="t-sotto">' + esc(x.sotto) + "</span></div>").join("");
  }

  /* ---------------- grafico dei visitatori al giorno ---------------- */
  const tip = $("tooltip");
  function mostraTip(e, testo, valore) {
    tip.innerHTML = "";
    const b = document.createElement("strong"); b.textContent = valore;
    const s = document.createElement("span"); s.textContent = testo;
    tip.appendChild(b); tip.appendChild(s);
    tip.hidden = false;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2));
    tip.style.left = x + "px";
    tip.style.top = Math.max(8, r.top + window.scrollY - tip.offsetHeight - 8) + "px";
  }
  function nascondiTip() { tip.hidden = true; }
  document.addEventListener("click", nascondiTip);
  window.addEventListener("scroll", nascondiTip, { passive: true });
  function scalaTonda(max) {
    if (max <= 5) return 5;
    const p = Math.pow(10, Math.floor(Math.log10(max)));
    const passi = [1, 2, 2.5, 5, 10].map(x => x * p);
    return passi.find(x => x >= max) || 10 * p;
  }
  /* grafico a colonne giorno per giorno (visite, invitati attivi sul bot): punti [{ giorno, valore }],
     oggi = la barra parziale, nome = intestazione della tabella e parola del tooltip */
  /* nome2: seconda serie dentro la barra (p.dentro, es. le persone dentro le pagine viste, 7 nov 2026):
     barra chiara = valore, parte piena = dentro; senza nome2 il grafico resta a un colore */
  function colonne(box, punti, oggi, descrizione, nome, nome2) {
    const max = scalaTonda(Math.max(1, ...punti.map(p => p.valore)));
    const parola = nome.toLowerCase();
    const dentro = p => nome2 && p.dentro != null && p.valore ? '<i class="g-dentro" style="height:' + Math.min(100, p.dentro / p.valore * 100).toFixed(1) + '%"></i>' : "";
    box.innerHTML =
      '<div class="grafico" role="img" aria-label="' + esc(descrizione) + '">' +
        '<div class="g-asse" aria-hidden="true"><span>' + intero(max) + "</span><span>" + intero(max / 2) + "</span><span>0</span></div>" +
        '<div class="g-area"><i class="g-linea" style="bottom:100%"></i><i class="g-linea" style="bottom:50%"></i>' +
          // con tante colonne (90 giorni, "Tutto") lo spazio fisso tra le barre se le mangia: si stringe
          '<div class="g-colonne' + (punti.length > 100 ? " fittissime" : punti.length > 45 ? " fitte" : "") + '">' + punti.map(p =>
            '<span class="g-col" data-giorno="' + esc(p.giorno) + '" data-valore="' + p.valore + '"' + (nome2 && p.dentro != null ? ' data-dentro="' + p.dentro + '"' : "") +
            '><i class="g-barra' + (p.giorno === oggi ? " oggi" : "") + (nome2 ? " doppia" : "") +
            '" style="height:' + (p.valore / max * 100).toFixed(1) + '%">' + dentro(p) + "</i></span>").join("") + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="g-date" aria-hidden="true"><span>' + esc(giornoBreve(punti[0] ? punti[0].giorno : oggi)) + "</span><span>" + esc(giornoBreve(oggi)) + " (oggi)</span></div>" +
      '<details class="g-tabella"><summary>Mostra i numeri</summary><div class="tabella-box"><table><thead><tr><th>Giorno</th><th>' + esc(nome) + "</th></tr></thead><tbody>" +
        punti.slice().reverse().map(p => "<tr><td>" + esc(giornoBreve(p.giorno)) + "</td><td>" + intero(p.valore) + "</td></tr>").join("") + "</tbody></table></div></details>";
    // passando sopra col mouse e, sul telefono, toccando la colonna (7 nov 2026)
    box.querySelectorAll(".g-col").forEach(c => {
      const apri = e => mostraTip(e, giornoBreve(c.dataset.giorno) + (c.dataset.giorno === oggi ? " (finora)" : ""), intero(+c.dataset.valore) + " " + parola +
        (c.dataset.dentro != null ? " · " + intero(+c.dataset.dentro) + " " + nome2.toLowerCase() : ""));
      c.addEventListener("mouseenter", apri);
      c.addEventListener("click", e => { e.stopPropagation(); apri(e); });
      c.addEventListener("mouseleave", nascondiTip);
    });
  }
  function disegnaVisite(v) {
    const box = $("persone");
    const altri = ["uso", "qr", "nuove", "ai", "lClassifica"];
    if (!v || !v.configurato) {
      box.innerHTML = '<p class="nota">Aggiungi il token API di GoatCounter in Impostazioni per vedere le visite.</p>';
      altri.forEach(id => { $(id).innerHTML = ""; });
      return;
    }
    if (v.errore) {
      box.innerHTML = '<p class="errore">' + esc(v.errore) + "</p>";
      return;
    }
    disegnaPersone(v);
    disegnaUso(v.persone);
    disegnaQr(v.qr);
    disegnaNuove(v);
    disegnaAi(v.ai, v.al);
    disegnaClassifiche(v);
  }
  function nonDisponibile(box, x) {
    box.innerHTML = '<p class="nota">Non disponibile' + (x && x.errore ? ": " + esc(x.errore) : "") + ".</p>";
  }
  // "▲ +12% sui 30 giorni prima": solo pagine viste, il periodo prima ha gli stessi giorni
  // "in 30 giorni"; con "Tutto" (365) il conteggio parte dal primo giorno con visite (GoatCounter dal 23 giu 2026)
  function nelPeriodo(v) {
    if (v.giorni !== 365) return "in " + v.giorni + " giorni";
    const g = v.viste && v.viste.perGiorno.find(x => x.viste > 0);
    return g ? "dal " + giornoBreve(g.giorno) : "da sempre";
  }
  function variazione(w, giorni) {
    if (!w || !w.precedente || giorni === 365) return "";
    const d = Math.round((w.totale - w.precedente) / w.precedente * 100);
    return " · " + (d >= 0 ? "▲ +" : "▼ −") + Math.abs(d) + "% sui " + giorni + " giorni prima";
  }
  function tabella(intestazioni, righe) {
    return '<details class="g-tabella"><summary>Giorno per giorno</summary><div class="tabella-box"><table><thead><tr>' +
      intestazioni.map(x => "<th>" + esc(x) + "</th>").join("") + "</tr></thead><tbody>" +
      righe.map(r => "<tr>" + r.map(x => "<td>" + x + "</td>").join("") + "</tr>").join("") + "</tbody></table></div></details>";
  }

  /* Persone (28 ott 2026, rifatta il 7 nov): le persone vere al giorno dagli eventi giorno:sessione-1,
     le pagine viste senza eventi, un grafico solo e la tabella con tutto */
  function disegnaPersone(v) {
    const box = $("persone"), p = v.persone, w = v.viste;
    if (!p || p.errore) { nonDisponibile(box, p); return; }
    const o = p.oggi || {};
    const giorni = p.giorniConDati ? p.perGiorno.filter(g => g.giorno >= p.dal) : [];
    const perGiorno = {};
    p.perGiorno.forEach(g => { perGiorno[g.giorno] = g; });
    const righe = (w ? w.perGiorno : p.perGiorno).slice().reverse().map(g => {
      const x = perGiorno[g.giorno], c = x && p.dal && g.giorno >= p.dal;
      return [esc(giornoBreve(g.giorno)) + (g.giorno === v.al ? " (oggi)" : ""), c ? intero(x.persone) : "–", c ? intero(x.sessioni) : "–",
        c ? intero(x.nuove) : "–", w ? intero(g.viste) : "–"];
    });
    const dalDopo = p.dal && p.dal > v.dal;
    // senza le pagine viste (risposta vecchia del Worker) il grafico torna a sole persone
    let punti = w ? w.perGiorno.map(g => ({ giorno: g.giorno, valore: g.viste,
        dentro: perGiorno[g.giorno] && p.dal && g.giorno >= p.dal ? perGiorno[g.giorno].persone : null }))
      : giorni.map(g => ({ giorno: g.giorno, valore: g.persone }));
    // "Tutto": si parte dal primo giorno con visite, non da mesi vuoti
    const primo = punti.findIndex(x => x.valore > 0);
    if (primo > 0) punti = punti.slice(primo);
    box.innerHTML =
      '<div class="numeri">' +
        '<div class="numero"><b>' + intero(o.persone || 0) + "</b><span>oggi, finora</span></div>" +
        '<div class="numero"><b>' + intero(Math.round(p.personeAlGiorno)) + "</b><span>al giorno, in media" + (dalDopo ? " dal " + esc(giornoBreve(p.dal)) : "") + "</span></div>" +
        '<div class="numero"><b>' + intero(p.nuove) + "</b><span>nuove " + (dalDopo ? "dal " + esc(giornoBreve(p.dal)) : nelPeriodo(v)) + "</span></div>" +
        '<div class="numero"><b>' + n1(p.sessioniPerPersona) + "</b><span>sessioni a testa</span></div>" +
      "</div>" +
      // un grafico solo su tutto il periodo (7 nov 2026, Alberto: "voglio vedere tutto lo storico, il picco
      // della Barcolana come prima; distingui visite da utenti unici"): barra = pagine viste, parte piena = persone
      (punti.length ? '<div id="graficoPersone"></div>' +
        '<p class="g-legenda"><span><i class="lg-viste"></i>Pagine viste</span><span><i class="lg-persone"></i>Persone' +
        (dalDopo ? " (contate dal " + esc(giornoBreve(p.dal)) + ")" : "") + "</span></p>"
        : '<p class="nota">Ancora niente: i primi numeri arrivano con le prime visite.</p>') +
      (w ? '<p class="riga-viste"><b>' + intero(w.oggi) + "</b> pagine viste oggi · <b>" + intero(w.totale) + "</b> " + nelPeriodo(v) +
        esc(variazione(w, v.giorni)) + "</p>" : "") +
      tabella(["Giorno", "Persone", "Sessioni", "Nuove", "Pagine"], righe);
    if (punti.length) {
      colonne($("graficoPersone"), punti, v.al, w
        ? "Pagine viste al giorno dal " + punti[0].giorno + ", in tutto " + w.totale + "; dentro, le persone dal " + p.dal
        : "Persone al giorno dal " + p.dal + ", in media " + Math.round(p.personeAlGiorno), w ? "Pagine viste" : "Persone", w ? "Persone" : null);
      $("graficoPersone").querySelector(".g-tabella").remove();
    }
  }

  /* Come lo usano (6 nov 2026, Alberto: "quanti usano la versione light quanti la pro quanti dark mode
     quanti light"; dal 7 nov con le sessioni a testa): una barra al 100% per domanda, il testo dice le
     percentuali (il colore aiuta soltanto) */
  function barraQuote(titolo, parti, vuoto) {
    const tot = parti.reduce((a, x) => a + x.v, 0);
    if (!tot) return '<div class="quota"><div class="q-testa"><b>' + esc(titolo) + "</b><span>" + esc(vuoto) + "</span></div></div>";
    const pc = x => Math.round(x.v / tot * 100);
    return '<div class="quota"><div class="q-testa"><b>' + esc(titolo) + "</b><span>" + parti.map(x => esc(x.n) + " " + pc(x) + "%").join(" · ") + "</span></div>" +
      '<div class="q-barra" aria-hidden="true">' + parti.map((x, i) => '<i class="q-' + i + '" style="width:' + (x.v / tot * 100).toFixed(1) + '%"></i>').join("") + "</div></div>";
  }
  function disegnaUso(p) {
    const box = $("uso");
    if (!p || p.errore) { nonDisponibile(box, p); return; }
    const o = p.oggi || {}, q = p.quante || [];
    const giorni = p.perGiorno.filter(g => g.lite || g.pro || g.scuro || g.chiaro);
    // prima del primo giorno col tema il contatore non c'era: "–", non zero
    const primoTema = (giorni.find(g => g.scuro || g.chiaro) || {}).giorno || "9999";
    const tema = (g, k) => g.giorno < primoTema ? "–" : intero(g[k] || 0);
    box.innerHTML =
      barraQuote("Home", [{ n: "Lite", v: p.lite }, { n: "Pro", v: p.pro }], "ancora niente") +
      barraQuote("Tema", [{ n: "Scuro", v: p.scuro }, { n: "Chiaro", v: p.chiaro }], "si conta dal 6 nov") +
      barraQuote("Sessioni al giorno", [{ n: "una", v: q[0] || 0 }, { n: "due", v: q[1] || 0 }, { n: "tre o più", v: q.slice(2).reduce((a, b) => a + b, 0) }], "ancora niente") +
      '<p class="riga-viste">Oggi: Lite ' + intero(o.lite || 0) + " · Pro " + intero(o.pro || 0) + " · Scuro " + intero(o.scuro || 0) + " · Chiaro " + intero(o.chiaro || 0) + "</p>" +
      (giorni.length ? tabella(["Giorno", "Lite", "Pro", "Scuro", "Chiaro"], giorni.slice().reverse().map(g =>
        [esc(giornoBreve(g.giorno)), intero(g.lite), intero(g.pro), tema(g, "scuro"), tema(g, "chiaro")])) : "");
  }

  /* Qr code scan (6 nov 2026, Alberto: "voglio misurare quanti scannerizzano il qr"): un QR per riga col
     totale di GoatCounter, oggi e persone nuove dagli eventi qr:… del sito, tabella divisa per adesivo */
  function disegnaQr(q) {
    const box = $("qr");
    if (!q || q.errore) { nonDisponibile(box, q); return; }
    // l'adesivo delle tavole sempre, gli altri QR (Barcolana, nuovi) solo se qualcuno li ha usati nel periodo;
    // l'adesivo tondo non c'è più (7 nov 2026, Alberto: "Adesivo tondo > TOGLI", tolto anche nel Worker)
    const qr = q.qr.filter((x, i) => i < 1 || x.totale);
    const giorni = q.dal ? q.perGiorno.filter(g => g.giorno >= q.dal) : [];
    const altri = g => g.scan - (g.qr.surfisti || 0);
    box.innerHTML = imbuto(qr.map(x => ({ n: x.nome, v: x.totale,
        s: x.eventi || x.nuovi ? "oggi " + intero(x.oggi) + " · " + intero(x.nuovi) + " nuove" : "?utm_source=" + (x.id.indexOf("qr-") === 0 ? x.id : "qr-" + x.id) }))) +
      (giorni.length ? tabella(["Giorno", "Tavole", "Altri", "Nuove"], giorni.slice().reverse().map(g =>
        [esc(giornoBreve(g.giorno)), intero(g.qr.surfisti || 0), intero(altri(g)), intero(g.nuovi)]))
        : '<p class="nota">Giorno per giorno: ancora nessuna scansione dal 6 nov.</p>');
  }

  /* Pagine nuove (14 nov 2026, Alberto: "segnati questo URL in Goat Counter e anche dalla mia pagina admin,
     così da poter verificare quanti redirect ho"). REGOLA: ogni pagina nuova del sito ha GoatCounter e una riga
     qui (CLAUDE.md del progetto). GoatCounter non va configurato: un percorso nasce alla prima visita.
     Le visite vengono dalla classifica delle pagine del Worker (solo le più viste del periodo: se non c'è,
     "–"), i clic dagli eventi che contengono `eventi`. Il nome apre GoatCounter filtrato sulla pagina,
     dal giorno in cui è nata: lì, toccando la pagina, ci sono le provenienze. */
  const PAGINE_NUOVE = [
    { percorso: "/quanta-bora/", nome: "Quanta bora c'è", dal: "2026-11-13", eventi: "quanta-bora" },
    { percorso: "/guida/quanta-bora/", nome: "Guida · Quanta bora c'è e archivio", dal: "2026-11-14", eventi: "archivio-bora" },
    // le versioni con indirizzo proprio (21 dic 2026): i clic contati sono i passaggi a quella lingua
    { percorso: "/quanta-bora/en/", nome: "Quanta bora c'è · inglese", dal: "2026-12-21", eventi: "lingua:en" },
    { percorso: "/quanta-bora/de/", nome: "Quanta bora c'è · tedesco", dal: "2026-12-21", eventi: "lingua:de" },
    { percorso: "/quanta-bora/sl/", nome: "Quanta bora c'è · sloveno", dal: "2026-12-21", eventi: "lingua:sl" },
    // articoli sulla bora: scritti da quanta-bora/articoli.mjs (visite delle quattro lingue sommate)
    { percorso: "/quanta-bora/come-funziona-la-bora/", percorsi: ["/quanta-bora/come-funziona-la-bora/", "/quanta-bora/en/how-the-bora-works/", "/quanta-bora/de/wie-funktioniert-die-bora/", "/quanta-bora/sl/kako-deluje-burja/"], nome: "Bora spiegata · Come funziona la bora: perché scende dal Carso e arriva a raffiche", dal: "2026-12-21", eventi: "articolo-bora:come-funziona:" },
    { percorso: "/quanta-bora/dove-nasce-la-bora/", percorsi: ["/quanta-bora/dove-nasce-la-bora/", "/quanta-bora/en/where-the-bora-comes-from/", "/quanta-bora/de/wo-entsteht-die-bora/", "/quanta-bora/sl/kje-nastane-burja/"], nome: "Bora spiegata · Dove nasce la bora: l'aria fredda dietro le montagne e i valichi verso il mare", dal: "2026-12-21", eventi: "articolo-bora:dove-nasce:" },
    { percorso: "/quanta-bora/bora-chiara-e-bora-scura/", percorsi: ["/quanta-bora/bora-chiara-e-bora-scura/", "/quanta-bora/en/light-and-dark-bora-trieste/", "/quanta-bora/de/helle-und-dunkle-bora/", "/quanta-bora/sl/jasna-in-temna-burja/"], nome: "Bora spiegata · Bora chiara e bora scura: che differenza c'è", dal: "2026-12-21", eventi: "articolo-bora:chiara-scura:" },
    { percorso: "/quanta-bora/trieste-con-la-bora-cosa-fare/", percorsi: ["/quanta-bora/trieste-con-la-bora-cosa-fare/", "/quanta-bora/en/trieste-bora-wind-visitor-tips/", "/quanta-bora/de/triest-bora-tipps-besucher/", "/quanta-bora/sl/trst-z-burjo-nasveti-obiskovalci/"], nome: "Bora spiegata · Trieste con la bora: dove vederla, il Museo della Bora e come muoversi in sicurezza", dal: "2026-12-21", eventi: "articolo-bora:trieste-con-la-bora:" },
    { percorso: "/quanta-bora/bora-in-slovenia-e-croazia/", percorsi: ["/quanta-bora/bora-in-slovenia-e-croazia/", "/quanta-bora/en/bora-in-slovenia-and-croatia/", "/quanta-bora/de/bora-in-slowenien-und-kroatien/", "/quanta-bora/sl/burja-v-sloveniji-in-na-hrvaskem/"], nome: "Bora spiegata · La bora oltre Trieste: la burja in Slovenia e la bura in Croazia", dal: "2026-12-21", eventi: "articolo-bora:bura-burja:" },
    { percorso: "/quanta-bora/bora-maestrale-mistral-differenze/", percorsi: ["/quanta-bora/bora-maestrale-mistral-differenze/", "/quanta-bora/en/bora-mistral-maestral-difference/", "/quanta-bora/de/bora-mistral-maestral-unterschied/", "/quanta-bora/sl/burja-mistral-maestral-razlika/"], nome: "Bora spiegata · Bora e maestrale: che differenza c'è, e perché a Trieste il maestrale è un'altra cosa", dal: "2026-12-21", eventi: "articolo-bora:bora-maestrale:" },
    { percorso: "/quanta-bora/bora-grecale-meltemi-differenze/", percorsi: ["/quanta-bora/bora-grecale-meltemi-differenze/", "/quanta-bora/en/bora-gregale-meltemi-difference/", "/quanta-bora/de/bora-gregale-meltemi-unterschied/", "/quanta-bora/sl/burja-grecale-meltemi-razlika/"], nome: "Bora spiegata · Bora e grecale: che differenza c'è, e che cos'è il meltemi", dal: "2026-12-21", eventi: "articolo-bora:bora-grecale:" },
    { percorso: "/quanta-bora/origine-del-nome-bora/", percorsi: ["/quanta-bora/origine-del-nome-bora/", "/quanta-bora/en/bora-wind-name-origin/", "/quanta-bora/de/bora-herkunft-des-namens/", "/quanta-bora/sl/izvor-besede-burja/"], nome: "Bora spiegata · Da dove viene il nome «bora»? Dal greco Borea al borin triestino", dal: "2026-12-21", eventi: "articolo-bora:nome-bora:" },
    { percorso: "/quanta-bora/borea-dio-del-vento-del-nord/", percorsi: ["/quanta-bora/borea-dio-del-vento-del-nord/", "/quanta-bora/en/boreas-greek-god-north-wind/", "/quanta-bora/de/boreas-gott-des-nordwinds/", "/quanta-bora/sl/borej-bog-severnega-vetra/"], nome: "Bora spiegata · Borea, il dio greco del vento del nord: chi era e cosa c'entra con la bora", dal: "2026-12-21", eventi: "articolo-bora:borea:" },
    { percorso: "/quanta-bora/tergeste-nome-trieste-romana-bora/", percorsi: ["/quanta-bora/tergeste-nome-trieste-romana-bora/", "/quanta-bora/en/tergeste-roman-trieste-name-bora/", "/quanta-bora/de/tergeste-roemisches-triest-name-bora/", "/quanta-bora/sl/tergeste-rimski-trst-ime-burja/"], nome: "Bora spiegata · Tergeste: da dove viene il nome di Trieste e come la città ha imparato a vivere con la bora", dal: "2026-12-21", eventi: "articolo-bora:tergeste:" },
    // /articoli sulla bora
    { percorso: "/webcam-trieste/", nome: "Webcam di Trieste", dal: "2026-12-21", eventi: "webcam-trieste" },
    { percorso: "/hotel/qr/", nome: "Cartoncino per gli hotel (portale, fino al 22/12: ora è /attivita/)", dal: "2026-12-21", eventi: "hotel-qr" },
    { percorso: "/attivita/", nome: "Per hotel, bar e attività (cartoncino e schermo)", dal: "2026-12-22", eventi: "attivita:" },
    { percorso: "/schermo/", nome: "Schermo per i locali", dal: "2026-12-22", eventi: "schermo:" }
  ];
  function disegnaNuove(v) {
    const box = $("nuove");
    const senzaBarra = p => String(p || "").replace(/\/+$/, "") || "/";
    const sito = (ultimoStato && ultimoStato.impostazioni && ultimoStato.impostazioni.goatcounterSito) || "ventotrieste";
    const oggi = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
    const righe = PAGINE_NUOVE.map(p => {
      // una riga può sommare più indirizzi (gli articoli sulla bora: le quattro lingue, 21 dic 2026)
      const trovate = (p.percorsi || [p.percorso]).map(q => (v.pagine || []).find(y => senzaBarra(y.percorso) === senzaBarra(q))).filter(Boolean);
      const x = trovate.length ? { visite: trovate.reduce((s, y) => s + (y.visite || 0), 0) } : null;
      const clic = p.eventi ? (v.eventi || []).filter(e => String(e.nome || "").indexOf(p.eventi) >= 0)
        .reduce((s, e) => s + (e.visite || 0), 0) : 0;
      const link = "https://" + encodeURIComponent(sito) + ".goatcounter.com/?filter=" + encodeURIComponent(p.percorso) +
        "&period-start=" + p.dal + "&period-end=" + oggi;
      return { p, visite: x ? x.visite : null, clic, link };
    });
    const max = Math.max(1, ...righe.map(r => r.visite || 0));
    box.innerHTML = '<ol class="classifica">' + righe.map(r =>
      '<li><span class="c-nome"><a href="' + esc(r.link) + '" target="_blank" rel="noopener">' + esc(r.p.nome) + "</a><small>" +
        esc([r.p.percorso + (r.p.percorsi ? " e altre " + (r.p.percorsi.length - 1) + " lingue" : ""), "dal " + giornoBreve(r.p.dal)].concat(r.clic ? [intero(r.clic) + " clic dentro"] : []).join(" · ")) + "</small></span>" +
      '<span class="c-valore">' + (r.visite == null ? "–" : intero(r.visite)) + "</span>" +
      '<i class="c-barra" style="width:' + ((r.visite || 0) / max * 100).toFixed(1) + '%"></i></li>').join("") + "</ol>";
  }

  /* Vento Trieste_AI dal sito al bot (2 nov 2026, Alberto: "il tracking di chi guarda la previsione AI,
     chi clicca su Telegram"): l'imbuto dal box al bot; popup della home e giorni a richiesta */
  function imbuto(passi) {
    const max = Math.max(1, ...passi.map(x => x.v));
    return '<ol class="classifica">' + passi.map(x => '<li><span class="c-nome">' + esc(x.n) + (x.s ? "<small>" + esc(x.s) + "</small>" : "") + "</span>" +
      '<span class="c-valore">' + intero(x.v) + '</span><i class="c-barra" style="width:' + (x.v / max * 100).toFixed(1) + '%"></i></li>').join("") + "</ol>";
  }
  function disegnaAi(a, oggi) {
    const box = $("ai");
    if (!a || a.errore) { nonDisponibile(box, a); return; }
    const s = a.sito, b = a.bot, perc = (x, y) => y ? Math.round(x / y * 100) + "%" : "";
    const giorni = a.perGiorno.filter(g => g.visto || g.info || g.telegram || g.arrivati);
    box.innerHTML = imbuto([
        { n: "Hanno visto il box", v: s.visto, s: "Previsioni con la previsione AI" },
        { n: "Informazioni", v: s.info, s: perc(s.info, s.visto) },
        { n: "Clic su Telegram", v: s.telegramBox + s.telegramGuida, s: "box " + intero(s.telegramBox) + " · guida " + intero(s.telegramGuida) + " · " + perc(s.telegramBox + s.telegramGuida, s.visto) },
        { n: "Arrivati nel bot", v: b.arrivati, s: "dal box " + intero(b.box) + " · dalla guida " + intero(b.guida) },
        { n: "Approvati", v: b.approvati, s: (b.attesa ? intero(b.attesa) + " in attesa" : "nessuno in attesa") + (b.no ? " · " + intero(b.no) + " no" : "") }
      ]) +
      (s.popupVisto ? '<details class="g-tabella"><summary>Popup della home (fino al 9 nov)</summary>' + imbuto([
        { n: "Visto", v: s.popupVisto },
        { n: "Guarda la previsione", v: s.popupPrevisione, s: perc(s.popupPrevisione, s.popupVisto) },
        { n: "Come funziona", v: s.popupGuida, s: perc(s.popupGuida, s.popupVisto) },
        { n: "Chiuso con la ✕", v: s.popupChiudi, s: perc(s.popupChiudi, s.popupVisto) }
      ]) + "</details>" : "") +
      (giorni.length ? tabella(["Giorno", "Box", "Info", "Telegram", "Nel bot"], giorni.slice().reverse().map(g =>
        [esc(giornoBreve(g.giorno)) + (g.giorno === oggi ? " (oggi)" : ""), intero(g.visto), intero(g.info), intero(g.telegram), intero(g.arrivati)])) : "");
  }

  /* Classifiche (7 nov 2026): sette elenchi in una scheda sola, uno alla volta, la scelta resta */
  const CLASSIFICHE = [
    { id: "pagine", nome: "Pagine", dati: v => v.pagine, nomeDi: x => x.percorso, sotto: x => x.titolo },
    { id: "provenienze", nome: "Provenienze", dati: v => v.provenienze, err: "toprefs" },
    { id: "campagne", nome: "Campagne", dati: v => v.campagne, err: "campaigns" },
    { id: "paesi", nome: "Paesi", dati: v => v.paesi, err: "locations" },
    { id: "schermi", nome: "Schermi", dati: v => v.schermi, err: "sizes" },
    { id: "sistemi", nome: "Sistemi", dati: v => { const sb = (v.sistemi || []).slice(0, 5).concat((v.browser || []).slice(0, 5)); return sb.length ? sb : null; },
      divisore: v => (v.sistemi || []).slice(0, 5).length, err: "systems" },
    { id: "eventi", nome: "Eventi", dati: v => v.eventi }
  ];
  let sceltaClassifica = CLASSIFICHE.some(c => c.id === leggi(CHIAVE_CLASSIFICA)) ? leggi(CHIAVE_CLASSIFICA) : "pagine";
  function disegnaClassifiche(v) {
    const tasti = $("tastiClassifica");
    tasti.innerHTML = CLASSIFICHE.map(c => '<button type="button" class="chip" data-id="' + c.id + '" aria-pressed="' + (c.id === sceltaClassifica) + '">' + esc(c.nome) + "</button>").join("");
    tasti.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      sceltaClassifica = b.dataset.id;
      scrivi(CHIAVE_CLASSIFICA, sceltaClassifica);
      disegnaClassifiche(v);
    }));
    const c = CLASSIFICHE.find(x => x.id === sceltaClassifica), err = v.errori || {};
    classifica("lClassifica", c.dati(v), c.nomeDi || (x => x.nome), c.sotto, c.divisore ? c.divisore(v) : null, c.err && (err[c.err] || (c.id === "sistemi" && err.browsers)));
  }

  /* elenco ordinato: nome, numero, barretta proporzionale (un solo colore: è una grandezza) */
  function classifica(id, elenco, nome, sotto, divisore, errore) {
    const box = $(id);
    if (!elenco) { box.innerHTML = '<p class="nota">Non disponibile' + (errore ? ": " + esc(errore) : "") + ".</p>"; return; }
    elenco = elenco.filter(x => x.visite > 0);
    if (!elenco.length) { box.innerHTML = '<p class="nota">Ancora niente in questo periodo.</p>'; return; }
    const max = Math.max(1, ...elenco.map(x => x.visite));
    box.innerHTML = '<ol class="classifica">' + elenco.slice(0, 10).map((x, i) =>
      (divisore && i === divisore ? '<li class="c-divisore" aria-hidden="true"></li>' : "") +
      '<li><span class="c-nome" title="' + esc(nome(x)) + '">' + esc(nome(x)) +
        (sotto && sotto(x) ? '<small>' + esc(sotto(x)) + "</small>" : "") + "</span>" +
      '<span class="c-valore">' + intero(x.visite) + "</span>" +
      '<i class="c-barra" style="width:' + (x.visite / max * 100).toFixed(1) + '%"></i></li>').join("") + "</ol>";
  }

  /* ---------------- stato: vento e servizi ---------------- */
  const NOME_ESITO = { ok: "funziona", attenzione: "da guardare", errore: "non funziona", spento: "spento" };
  function righe(elenco) {
    return elenco.map(x => '<li><span class="pallino e-' + esc(x.esito) + '" aria-hidden="true"></span>' +
      '<span class="nome">' + esc(x.nome) + '</span><span class="det">' + esc(x.dettaglio) + "</span></li>").join("");
  }
  function disegnaStato(s) {
    $("servizi").innerHTML = righe(s.servizi.map(x => Object.assign({}, x, { dettaglio: x.dettaglio + " · " + NOME_ESITO[x.esito] })));
    $("centraline").innerHTML = s.centraline.length ? righe(s.centraline) : "<li>Pacchetto dati non disponibile</li>";
    $("registro").innerHTML = "<thead><tr><th>Giorno</th><th>Media</th><th>Ore &gt; 12 kt</th><th>Raffica</th><th>Spinta</th><th></th></tr></thead><tbody>" +
      s.registro.map(g => "<tr><td>" + esc(g.giorno.slice(8) + "/" + g.giorno.slice(5, 7)) + "</td><td>" + n1(g.media) + " kt</td><td>" + n1(g.oreSopra12) +
        "</td><td>" + n1(g.raffica) + " kt</td><td>" + n1(g.spinta) + "</td><td>" + (g.surfabile ? '<span class="surf">surfabile</span>' : "") + "</td></tr>").join("") + "</tbody>";
    disegnaTessere(s, ultimeVisite);
    disegnaSicurezza(s);
    disegnaTelegram(s);
    disegnaChiavi(s.chiavi);
    disegnaImpostazioni(s.impostazioni);
  }

  /* ---------------- sicurezza: pausa, uso di Claude, sessioni, registro ---------------- */
  function disegnaSicurezza(s) {
    const t = s.telegram || {}, uso = t.uso || {};
    const azioni = (s.azioni || []).map(a => "<li><span class=\"nome\">" + esc(a.cosa) + (a.dettaglio ? ' <small class="nota">' + esc(a.dettaglio) + "</small>" : "") +
      '</span><span class="det">' + esc(data(a.quando)) + " · " + esc(a.chi) + "</span></li>").join("");
    $("sicurezza").innerHTML =
      '<ul class="righe">' +
        '<li><span class="pallino ' + (t.pausa ? "e-attenzione" : "e-ok") + '" aria-hidden="true"></span><span class="nome">Bot ' + (t.pausa ? "in pausa" : "acceso") +
          '</span><span class="det">' + (t.pausa ? "non risponde e salta il messaggio della sera" : "risponde e manda il messaggio delle 19:30") + "</span></li>" +
        '<li><span class="pallino e-ok" aria-hidden="true"></span><span class="nome">Ragionamenti di Claude</span><span class="det">oggi ' + intero(uso.oggi || 0) + " su " + intero(uso.limiteGiorno) +
          " · mese " + intero(uso.mese || 0) + " su " + intero(uso.limiteMese) + "</span></li>" +
      "</ul>" +
      '<p class="nota">Il bot risponde solo alla chat abbinata e solo su vento, mare e previsioni; esce dai gruppi in cui lo aggiungono; ' +
      "al massimo 8 messaggi al minuto, 150 al giorno, 30 immagini al giorno. Le regole del manuale si cambiano solo dalla tua chat, con conferma, e quelle tolte restano nel cestino.</p>" +
      '<div class="azioni"><button type="button" class="' + (t.pausa ? "primario" : "secondario") + '" id="btnPausa">' + (t.pausa ? "Riaccendi il bot" : "Metti in pausa il bot") + "</button>" +
      '<button type="button" class="secondario pericolo" id="btnEsciOvunque">Esci da tutti i dispositivi</button></div>' +
      '<h3 class="sotto-titolo">Registro delle azioni</h3>' +
      (azioni ? '<ul class="righe registro-azioni">' + azioni + "</ul>" : '<p class="nota">Ancora niente.</p>');
    $("btnPausa").addEventListener("click", async () => {
      try { await chiama("/admin/pausa", { pausa: !t.pausa }); await caricaStato(); } catch (err) { alert("Non riuscito: " + err.message); }
    });
    $("btnEsciOvunque").addEventListener("click", async () => {
      if (!window.confirm("Chiudo tutte le sessioni di /admin aperte, anche questa. Dovrai rientrare con Google. Procedo?")) return;
      try { await chiama("/admin/esci-ovunque", {}); } catch (err) { /* la sessione è già chiusa */ }
      sessione = null; scrivi(CHIAVE_SESSIONE, null); mostraAccesso("Sei uscito da tutti i dispositivi.");
    });
  }

  /* ---------------- chiavi ---------------- */
  const AIUTO = {
    anthropic: 'Si crea su <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a>; metti anche un tetto di spesa mensile.',
    telegram: "Lo dà @BotFather quando crei il bot (/newbot).",
    goatcounter: 'Su GoatCounter: Settings › API (<a href="https://ventotrieste.goatcounter.com/user/api" target="_blank" rel="noopener">/user/api</a>), permesso "Read statistics".',
    instagram: 'Si genera su developers.facebook.com: i passi sono in <a href="#instagram">Instagram › Account</a>. Inizia con IG, dura 60 giorni e il Worker lo rinnova da solo ogni settimana.'
  };
  function disegnaChiavi(chiavi) {
    $("chiavi").innerHTML = Object.keys(chiavi).map(nome => {
      const c = chiavi[nome], p = c.prova;
      const statoTxt = c.impostata
        ? "Impostata il " + esc(data(c.quando)) + " · finisce con …" + esc(c.fine) +
          (p ? ' · <span class="' + (p.ok ? "ok" : "ko") + '">' + (p.ok ? "✓ " : "✗ ") + esc(p.testo) + "</span>" : "")
        : "Non impostata";
      return '<div class="voce" data-chiave="' + esc(nome) + '"><div><h3>' + esc(c.nome) + '</h3><p class="stato">' + statoTxt + '</p><p class="nota">' + (AIUTO[nome] || "") + "</p></div>" +
        '<div class="riga-campo"><label class="nascosto" for="k-' + esc(nome) + '">' + esc(c.nome) + "</label>" +
        '<input class="campo" id="k-' + esc(nome) + '" type="password" autocomplete="off" spellcheck="false" placeholder="' + (c.impostata ? "Incolla per sostituire" : "Incolla qui") + '">' +
        '<button type="button" class="primario" data-azione="salva">Salva</button></div>' +
        '<div class="azioni">' + (c.impostata ? '<button type="button" class="secondario" data-azione="prova">Prova</button><button type="button" class="secondario pericolo" data-azione="cancella">Togli</button>' : "") + "</div></div>";
    }).join("");
  }
  $("chiavi").addEventListener("click", async e => {
    const b = e.target.closest("button[data-azione]");
    if (!b) return;
    const voce = b.closest("[data-chiave]"), nome = voce.dataset.chiave, campo = voce.querySelector("input");
    b.disabled = true;
    try {
      if (b.dataset.azione === "salva") {
        if (!campo.value.trim()) throw new Error("campo vuoto");
        await chiama("/admin/chiave", { nome, valore: campo.value });
        campo.value = "";
        await chiama("/admin/chiave/prova", { nome }).catch(() => null);
      } else if (b.dataset.azione === "prova") {
        await chiama("/admin/chiave/prova", { nome });
      } else if (b.dataset.azione === "cancella") {
        if (!window.confirm("Togliere questa chiave?")) { b.disabled = false; return; }
        await chiama("/admin/chiave/cancella", { nome });
      }
      await carica();
    } catch (err) {
      campo.value = "";
      alert("Non riuscito: " + err.message);
      b.disabled = false;
    }
  });

  /* ---------------- Bot (28 ott 2026): previsioni mandate, persone, testi ----------------
     Alberto: "un recap di quello che viene fatto, un log delle previsioni mandate, i feedback, il
     comportamento degli utenti". Dati da /admin/bot (cruscotto.js nel Worker); Alberto non è tra
     le persone: le sue chiamate a Claude stanno nella tessera 🤖. */
  const VOTI = ["", "1/5⛏️⛏️", "2/5⛏️", "3/5⭐️", "4/5⭐️⭐️", "5/5⭐️⭐️⭐️"];
  const ICONA_TESTO = { domanda: "❓", commento: "✍️", nota: "📎", testo: "💬" };
  const USCITA = { surf: "🏄 surfabile", alba: "🌅 all'alba", niente: "– niente" };
  const quando = iso => iso ? new Date(iso).toLocaleString("it-IT", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "–";
  const quota = (a, b) => b ? intero(a) + "/" + intero(b) : "–";
  const perche = e => /blocked/i.test(e || "") ? "ha bloccato il bot" : /deactivated/i.test(e || "") ? "account chiuso" : "non arrivata";
  let filtroPersona = null;

  async function caricaBot() {
    $("botAggiornato").textContent = "Leggo il bot…";
    try {
      ultimoBot = await chiama("/admin/bot?giorni=" + periodoBot);
      disegnaBot(ultimoBot);
      $("botAggiornato").textContent = "Ultimi " + ultimoBot.giorni + " giorni · letto alle " + new Date(ultimoBot.quando).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    } catch (err) {
      $("botAggiornato").textContent = "Non riesco a leggere il bot: " + err.message;
    }
  }
  document.querySelectorAll("#periodiBot .periodo").forEach(b => b.addEventListener("click", () => {
    periodoBot = +b.dataset.giorni;
    document.querySelectorAll("#periodiBot .periodo").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    caricaBot();
  }));

  function disegnaBot(b) {
    const t = b.totali, c = t.claude || {};
    const tessere = [
      { e: "👥 Invitati", v: intero(t.invitati), s: t.attivi + " attivi nel periodo" + (t.nuovi ? " · " + t.nuovi + " nuovi" : "") },
      { e: "🔮 Previsioni", v: intero(t.previsioni), s: "📨 ricevute " + quota(t.consegne.mandati, t.consegne.totale) },
      { e: "🗳️ È giusta?", v: intero(t.pronostici), s: t.consegne.mandati ? Math.round(t.pronostici / t.consegne.mandati * 100) + "% di chi l'ha ricevuta" : "pareri sulla previsione" },
      { e: "🙋 Giudizi", v: intero(t.giudizi), s: "com'era davvero (10:30)" },
      { e: "❓ Domande", v: intero(t.domande), s: "✍️ " + intero(t.commenti) + (t.commenti === 1 ? " commento" : " commenti") + " · 📎 " + intero(t.note) + (t.note === 1 ? " nota" : " note") },
      { e: "🤖 Claude oggi", v: intero(c.oggi) + "/" + intero(c.limiteGiorno), s: "mese " + intero(c.mese) + "/" + intero(c.limiteMese) }
    ];
    $("botTessere").innerHTML = tessere.map(x => '<div class="tessera"><span class="t-etichetta">' + esc(x.e) + '</span><b class="t-valore">' + esc(x.v) +
      '</b><span class="t-sotto">' + esc(x.s) + "</span></div>").join("");

    // una riga per previsione: cosa diceva, chi l'ha ricevuta, chi ha risposto, com'è andata
    const ko = l => l.length ? '<small class="ko">⚠️ ' + l.map(x => esc(x.nome) + " (" + perche(x.errore) + ")").join(", ") + "</small>" : "";
    $("botPrevisioni").innerHTML = b.previsioni.length
      ? "<thead><tr><th>Giorno</th><th>🔮 Previsione</th><th>📨 Ricevuta</th><th>🗳️ È giusta?</th><th>☀️ 10:30</th><th>🙋 Giudizi</th><th>✍️</th><th>📊 Com'è andata</th></tr></thead><tbody>" +
        b.previsioni.map(p => "<tr><td>" + esc(giornoBreve(p.giorno)) + "</td>" +
          '<td class="testo-lungo">' + (p.voto != null ? "<b>" + esc(p.giudizio || VOTI[p.voto]) + "</b> " + esc(p.riga || "") + (p.testuale ? "<small>" + esc(p.testuale) + "</small>" : "")
            : '<span class="nota">solo regola di base: ' + esc(p.base || "–") + "</span>") + "</td>" +
          '<td class="testo-lungo">' + (p.consegna ? quota(p.consegna.mandati, p.consegna.totale) + ko(p.consegna.ko) : "–") + "</td>" +
          "<td>" + (!p.pronostici.n ? "–" : p.pronostici.giuste != null ? "✅ " + p.pronostici.giuste + " · ✖️ " + p.pronostici.nonGiuste
            : p.pronostici.n + " · ⌀ " + n1(p.pronostici.media) + (p.pronostici.accordo != null ? " · 🤝 " + p.pronostici.accordo : "")) + "</td>" +
          "<td>" + (p.mattina ? quota(p.mattina.mandati, p.mattina.totale) : "–") + "</td>" +
          "<td>" + (p.giudizi.n ? p.giudizi.n + (p.giudizi.prevalente ? " · " + esc(p.giudizi.prevalente) : p.giudizi.media != null ? " · ⌀ " + n1(p.giudizi.media) : "") : "–") + "</td>" +
          "<td>" + (p.commenti || "–") + "</td>" +
          "<td>" + (p.esito ? esc(USCITA[p.esito.uscita] || p.esito.uscita) + (p.esito.media != null ? " · " + n1(p.esito.media) + " kt" : "") : p.giorno > b.al ? "domani" : "–") + "</td></tr>").join("") + "</tbody>"
      : '<tbody><tr><td class="nota">Nessuna previsione nel periodo.</td></tr></tbody>';

    // le persone invitate, dalla più attiva (Alberto no: le sue chat con Claude sono nella tessera)
    const persone = b.persone.filter(p => !p.admin);
    $("botPersone").innerHTML = persone.length
      ? "<thead><tr><th>Persona</th><th>📨 Ricevute</th><th>🗳️ Pareri</th><th>🙋 Giudizi</th><th>❓ Domande</th><th>✍️ Scritti</th><th>⌨️ Comandi</th><th>📅 Giorni</th><th>🕒 Ultima volta</th></tr></thead><tbody>" +
        persone.map(p => {
          const k = p.tipi || {};
          return '<tr><td class="testo-lungo"><button type="button" class="persona" data-chat="' + esc(p.id) + '"' + (filtroPersona === p.id ? ' aria-pressed="true"' : "") + ">" + esc(p.nome) + "</button>" +
            "<small>" + [p.esperto ? "🎓 parla con l'AI" : null, p.gruppo ? esc(p.gruppo) : null, p.dal ? "dal " + esc(giornoMese(p.dal)) : null, p.invitato ? null : "uscito"].filter(Boolean).join(" · ") + "</small></td>" +
            "<td>" + intero(p.ricevute) + (p.perse ? ' <span class="ko" title="' + esc(p.errore || "") + '">⚠️ ' + p.perse + "</span>" : "") + "</td>" +
            "<td>" + (p.pronostici || "–") + "</td><td>" + (p.giudizi || "–") + "</td><td>" + (k.domanda || "–") + "</td>" +
            "<td>" + ((k.commento || 0) + (k.testo || 0) + (k.nota || 0) || "–") + "</td><td>" + (k.comando || "–") + "</td>" +
            "<td>" + (p.giorni || "–") + "</td><td>" + esc(p.ultimo ? quando(p.ultimo) : "mai") + "</td></tr>";
        }).join("") + "</tbody>"
      : '<tbody><tr><td class="nota">Ancora nessun invitato.</td></tr></tbody>';
    $("botPersone").querySelectorAll(".persona").forEach(x => x.addEventListener("click", () => {
      filtroPersona = filtroPersona === +x.dataset.chat ? null : +x.dataset.chat;
      disegnaBot(b);
      if (filtroPersona) $("botTesti").scrollIntoView({ behavior: "smooth", block: "start" });
    }));

    disegnaUtenti(b);
    disegnaTesti(b);
    colonne($("botGrafico"), b.attivita.map(a => ({ giorno: a.giorno, valore: a.persone })), b.al,
      "Invitati che hanno usato il bot, giorno per giorno, dal " + b.dal + " al " + b.al, "Invitati attivi");
    $("botAzioni").innerHTML = b.azioni.length
      ? b.azioni.map(a => '<li><span class="nome">' + esc(a.cosa) + (a.dettaglio ? ' <small class="nota">' + esc(a.dettaglio) + "</small>" : "") +
          '</span><span class="det">' + esc(data(a.quando)) + "</span></li>").join("")
      : '<li><span class="nome nota">Niente nel periodo.</span></li>';
  }

  /* ---------------- Utenti Telegram (2 nov 2026) ----------------
     Alberto: "tieni traccia di username etc così da avere un DB pronto". L'elenco viene da
     /admin/bot (utenti.js nel Worker): tutti, non solo il periodo; interazioni = nel periodo. */
  const DA = { sito: "🌐 box del sito", sito_guida: "📖 guida", invito: "✉️ invito", gruppo: "👥 gruppo", avvia: "▶️ Avvia senza link", messaggio: "💬 ha scritto", admin: "⭐ tu" };
  const STATO = { richiesta: "⏳ chiede di entrare", approvato: "✅ approvato", no: "✖️ no", invitato: "✅ invitato", tolto: "🗑️ tolto", uscito: "🚪 uscito", contatto: "💬 senza invito", admin: "⭐ admin" };
  const daDove = u => (DA[u.da] || (/^sito/.test(u.da || "") ? "🌐 sito (" + u.da.slice(5) + ")" : u.da || "–")) + (u.gruppo ? " " + u.gruppo : "");
  function disegnaUtenti(b) {
    const utenti = b.utenti || [];
    $("utentiNota").textContent = utenti.length + (utenti.length === 1 ? " persona" : " persone") +
      " · " + utenti.filter(u => u.dentro).length + " dentro adesso" + (b.utentiMancano ? " · " + b.utentiMancano + " invitati non ancora nell'elenco: tocca «Rileggi da Telegram»" : "");
    $("botUtenti").innerHTML = utenti.length
      ? "<thead><tr><th>Persona</th><th>@utente</th><th>Da dove</th><th>Stato</th><th>🌍</th><th>Arrivato</th><th>Ultimo evento</th><th>Interazioni</th><th></th></tr></thead><tbody>" +
        utenti.map(u => '<tr><td class="testo-lungo"><b>' + esc(u.nome) + "</b>" + (u.esperto ? "<small>🎓 parla con l'AI</small>" : "") + "</td>" +
          "<td>" + (u.utente ? '<a href="https://t.me/' + esc(u.utente) + '" target="_blank" rel="noopener">@' + esc(u.utente) + "</a>" : '<span class="nota">–</span>') + "</td>" +
          "<td>" + esc(daDove(u)) + "</td>" +
          '<td class="testo-lungo">' + esc(STATO[u.stato] || u.stato || "–") + (!u.dentro && (u.stato === "approvato" || u.stato === "invitato") ? "<small>non è più dentro</small>" : "") +
            ((u.storia || []).length > 1 ? "<small>" + u.storia.map(x => esc(x[0]) + " " + esc(giornoMese(x[1] + ":00Z"))).join(" → ") + "</small>" : "") + "</td>" +
          "<td>" + esc(u.lingua || "–") + "</td><td>" + esc(quando(u.primo)) + "</td><td>" + esc(quando(u.ultimo)) + "</td>" +
          "<td>" + (u.interazioni || "–") + "</td>" +
          '<td><button type="button" class="secondario pericolo piccolo" data-cancella-utente="' + esc(u.id) + '" data-nome="' + esc(u.nome) + '">Cancella</button></td></tr>').join("") + "</tbody>"
      : '<tbody><tr><td class="nota">Ancora nessuno: l\'elenco si riempie con le prossime richieste e inviti. «Rileggi da Telegram» aggiunge chi è già dentro.</td></tr></tbody>';
  }
  $("botUtenti").addEventListener("click", async e => {
    const x = e.target.closest("[data-cancella-utente]");
    if (!x || !window.confirm("Cancello " + x.dataset.nome + " dall'elenco degli utenti, anche da Neon? Giudizi e commenti restano.")) return;
    x.disabled = true;
    try { const r = await chiama("/admin/utenti/cancella", { id: Number(x.dataset.cancellaUtente) }); if (r.neon && r.neon.startsWith("errore")) alert("Tolto dall'elenco. Neon: " + r.neon); await caricaBot(); }
    catch (err) { alert("Non riuscito: " + err.message); x.disabled = false; }
  });
  $("btnUtentiRileggi").addEventListener("click", async () => {
    const t = $("btnUtentiRileggi");
    t.disabled = true; t.textContent = "Leggo da Telegram…";
    try {
      const r = await chiama("/admin/utenti/rileggi", {});
      await caricaBot();
      alert("Letti " + r.letti + " · nuovi " + r.nuovi + " · cambiati " + r.aggiornati + (r.ko.length ? "\nNon letti: " + r.ko.map(x => x.nome + " (" + x.errore + ")").join(", ") : ""));
    } catch (err) { alert("Non riuscito: " + err.message); }
    t.disabled = false; t.textContent = "Rileggi da Telegram";
  });
  $("btnUtentiCsv").addEventListener("click", () => {
    const utenti = (ultimoBot && ultimoBot.utenti) || [];
    const campi = ["id", "nome", "utente", "lingua", "da", "gruppo", "stato", "dentro", "primo", "ultimo", "interazioni"];
    const cella = v => { const s = v == null ? "" : v === true ? "sì" : v === false ? "no" : String(v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    // punto e virgola: Excel in italiano lo apre già in colonne
    const csv = "\ufeff" + [campi.join(";")].concat(utenti.map(u => campi.map(k => cella(u[k])).join(";"))).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "utenti-bot-vento-trieste-" + new Date().toLocaleDateString("sv-SE") + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });

  /* domande, commenti e note degli invitati, con la risposta del bot (ultimi 7 giorni) */
  function disegnaTesti(b) {
    const chi = filtroPersona ? b.persone.find(p => p.id === filtroPersona) : null;
    const testi = chi ? b.testi.filter(x => x.chat === chi.id) : b.testi;
    $("botTesti").innerHTML = (chi ? '<p class="nota">Solo <strong>' + esc(chi.nome) + '</strong> · <button type="button" class="persona" id="btnTuttiTesti">mostra tutti</button></p>' : "") +
      (testi.length
        ? '<ul class="righe testi">' + testi.map(x => '<li><span class="nome">' + (ICONA_TESTO[x.tipo] || "💬") + " " + esc(x.testo) +
            (x.risposta ? "<small>↳ " + esc(x.risposta) + "</small>" : "") + '</span><span class="det">' + esc(x.nome) + "<br>" + esc(quando(x.quando)) + "</span></li>").join("") + "</ul>"
        : '<p class="nota">Nessun messaggio scritto negli ultimi 7 giorni.</p>') +
      '<p class="nota">❓ domanda · ✍️ commento sulla previsione · 📎 nota a un voto · 💬 scritto prima del 28 ott sera</p>';
    const tutti = $("btnTuttiTesti");
    if (tutti) tutti.addEventListener("click", () => { filtroPersona = null; disegnaBot(b); });
  }

  /* ---------------- Instagram (21 dic 2026): vento forte e bollettino del giorno ----------------
     Alberto: "un autoposting di quando c'è vento forte e farò un bollettino meteo una volta al giorno in
     automatico". Tutto da /admin/instagram del Worker (instagram.js): il cron controlla il molo ogni 15
     minuti e pubblica solo con l'interruttore acceso. Le anteprime non pubblicano niente. */
  const FORMATI_IG = { post: "Post", storia: "Storia", entrambi: "Post e storia" };
  const ESITI_IG = { pubblicato: "pubblicato", errore: "non riuscito", saltato: "saltato" };
  const giornoOra = iso => iso ? new Date(iso).toLocaleString("it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–";
  const opzioni = (valori, scelto) => Object.keys(valori).map(k => '<option value="' + esc(k) + '"' + (k === scelto ? " selected" : "") + ">" + esc(valori[k]) + "</option>").join("");
  const campo = (id, etichetta, html, intero) => '<label' + (intero ? ' class="intero"' : "") + ' for="' + id + '">' + esc(etichetta) + html.replace("<X", '<input class="campo" id="' + id + '"').replace("<S", '<select class="campo" id="' + id + '"') + "</label>";

  async function caricaIG() {
    $("igAggiornato").textContent = "Leggo Instagram…";
    try {
      ultimoIG = await chiama("/admin/instagram");
      disegnaIG(ultimoIG);
      $("igAggiornato").textContent = "Letto alle " + new Date(ultimoIG.quando).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) +
        ". Il Worker controlla il molo ogni 15 minuti (ai :07, :22, :37, :52).";
    } catch (err) {
      $("igAggiornato").textContent = err.message === "non trovato"
        ? "La parte Instagram del Worker non è ancora pubblicata: serve il deploy di vento-previsioni (npx wrangler deploy)."
        : "Non riesco a leggere Instagram: " + err.message;
    }
  }

  function disegnaIG(x) {
    const imp = x.impostazioni, v = imp.vento, b = imp.bollettino, tok = x.token || {}, acc = x.account, p = x.prova;
    const collegato = tok.impostato && p && p.ok;
    // 1. account
    const passi = '<ol class="passi-ig">' +
      "<li>L'account Instagram deve essere <strong>professionale</strong>: app Instagram › Impostazioni › Tipo di account e strumenti › Passa a un account professionale (Creator va bene). Non serve una pagina Facebook.</li>" +
      '<li>Su <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener">developers.facebook.com</a>, con il tuo account Facebook: Crea app, tipo Business, con il caso d\'uso per Instagram (gestire messaggi e contenuti).</li>' +
      "<li>Nell'app: Instagram › Configurazione dell'API con login di Instagram. Tra i permessi servono <code>instagram_business_basic</code> e <code>instagram_business_content_publish</code>.</li>" +
      "<li>Sempre lì: <strong>Genera token di accesso</strong> › Aggiungi account, ed entra con l'account di Vento Trieste. Se chiede di accettare l'invito da tester: app Instagram › Impostazioni › Siti web e app.</li>" +
      '<li>Copia il token (inizia con <code>IG</code>) e incollalo in <a href="#impostazioni">Impostazioni › Chiavi API › Token di Instagram</a>. Il Worker lo prova e qui compare il nome dell\'account.</li>' +
      "<li>Guarda le anteprime qui sotto, poi «Pubblica adesso» il bollettino: è il primo post vero. Se è come lo vuoi, accendi gli interruttori.</li></ol>";
    $("igAccount").innerHTML =
      '<ul class="righe"><li><span class="pallino ' + (collegato ? "e-ok" : tok.impostato ? "e-attenzione" : "e-spento") + '" aria-hidden="true"></span>' +
        '<span class="nome">' + (collegato && acc ? "@" + esc(acc.username) : tok.impostato ? "Token salvato, da provare" : "Non collegato") + "</span>" +
        '<span class="det">' + (tok.impostato ? "token del " + esc(giornoOra(tok.quando)) + ", scade il " + esc(new Date(tok.scade).toLocaleDateString("it-IT", { day: "numeric", month: "long" })) + " se non si rinnova" : "manca il token") + "</span></li>" +
        (p && !p.ok ? '<li><span class="pallino e-errore" aria-hidden="true"></span><span class="nome">' + esc(p.testo) + "</span></li>" : "") + "</ul>" +
      (tok.impostato ? '<p class="nota">Il token dura 60 giorni: il Worker lo rinnova da solo ogni 7. Se non ci riesce, ti avvisa su Telegram due settimane prima.</p>' : "") +
      '<label class="interruttore"><input type="checkbox" id="igAvvisi"' + (imp.avvisi ? " checked" : "") + "> Avvisami sul bot Telegram a ogni post e a ogni errore</label>" +
      '<div class="azioni">' + (tok.impostato ? '<button type="button" class="secondario" id="igProva">Prova il token</button><button type="button" class="secondario" id="igRinnova">Rinnova il token adesso</button>' : "") +
        '<button type="button" class="secondario" id="igSalvaAvvisi">Salva</button></div>' +
      (collegato ? "<details><summary>Come si collega</summary>" + passi + "</details>" : "<h3 class=\"sotto-titolo\">Come si collega</h3>" + passi);
    // 2. vento forte
    const a = x.vento.adesso;
    $("igVento").innerHTML =
      '<p class="stato-ig">' + (a ? "Al molo alle " + esc(a.ora) + ": raffica <b>" + esc(a.raffica) + " km/h</b>" + (a.dir ? " da " + esc(a.dir) : "") + ", media " + esc(a.media) + " km/h. " : "La stazione del molo adesso non risponde. ") +
        (v.attivo ? esc(x.vento.decisione.charAt(0).toUpperCase() + x.vento.decisione.slice(1)) + "." : "Interruttore spento: non pubblica niente.") + "</p>" +
      (x.vento.ultimo && x.vento.ultimo.quando ? '<p class="nota">Ultimo post di vento forte: ' + esc(giornoOra(x.vento.ultimo.quando)) + ", " + esc(x.vento.ultimo.kmh) + " km/h.</p>" : "") +
      '<div class="modulo">' +
        '<label class="interruttore intero"><input type="checkbox" id="igVAttivo"' + (v.attivo ? " checked" : "") + "> Pubblica da solo quando c'è vento forte</label>" +
        campo("igVBora", "Soglia bora (raffica, km/h)", '<X type="number" min="40" max="150" step="5" value="' + esc(v.sogliaBora) + '">') +
        campo("igVAltri", "Soglia altri venti (km/h)", '<X type="number" min="40" max="150" step="5" value="' + esc(v.sogliaAltri) + '">') +
        campo("igVDalle", "Dalle", '<X type="time" step="900" value="' + esc(v.dalle) + '">') +
        campo("igVAlle", "Alle", '<X type="time" step="900" value="' + esc(v.alle) + '">') +
        campo("igVPausa", "Pausa tra due post (ore)", '<X type="number" min="1" max="24" value="' + esc(v.pausaOre) + '">') +
        campo("igVMax", "Massimo al giorno", '<X type="number" min="1" max="6" value="' + esc(v.massimoGiorno) + '">') +
        campo("igVFormato", "Dove", '<S>' + opzioni(FORMATI_IG, v.formato) + "</select>", true) +
        campo("igVTag", "Hashtag in fondo al testo", '<X type="text" maxlength="300" value="' + esc(v.hashtag) + '">', true) +
      "</div>" +
      '<p class="nota">Pubblica quando la raffica al molo supera la soglia in due letture di fila (15 minuti). Dopo un post aspetta la pausa; se la bora sale di gradino (100, 130 km/h) ripubblica dopo un\'ora. Stessa stazione e stessi nomi di Quanta bora c\'è.</p>' +
      '<div class="azioni"><button type="button" class="primario" data-ig="salva">Salva</button>' +
        '<button type="button" class="secondario" data-ig="anteprima" data-tipo="vento" data-formato="post">Anteprima post</button>' +
        '<button type="button" class="secondario" data-ig="anteprima" data-tipo="vento" data-formato="storia">Anteprima storia</button>' +
        (collegato ? '<button type="button" class="secondario" data-ig="pubblica" data-tipo="vento">Pubblica adesso</button>' : "") + "</div>";
    // 3. bollettino
    const oggi = x.bollettino.oggi;
    $("igBollettino").innerHTML =
      '<p class="stato-ig">' + (oggi ? "Oggi: " + esc(ESITI_IG[oggi.esito] || oggi.esito) + (oggi.quando ? " alle " + esc(new Date(oggi.quando).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })) : "") + (oggi.aMano ? ", a mano" : "") + "."
        : b.attivo ? "Oggi non ancora: parte alle <b>" + esc(b.ora) + "</b>." : "Interruttore spento: non pubblica niente.") + "</p>" +
      '<div class="modulo">' +
        '<label class="interruttore intero"><input type="checkbox" id="igBAttivo"' + (b.attivo ? " checked" : "") + "> Pubblica da solo ogni giorno</label>" +
        campo("igBOra", "Ora", '<X type="time" step="900" value="' + esc(b.ora) + '">') +
        campo("igBUnita", "Vento in", '<S>' + opzioni({ kt: "nodi", kmh: "km/h" }, b.unita) + "</select>") +
        campo("igBFormato", "Dove", '<S>' + opzioni(FORMATI_IG, b.formato) + "</select>", true) +
        campo("igBTag", "Hashtag in fondo al testo", '<X type="text" maxlength="300" value="' + esc(b.hashtag) + '">', true) +
      "</div>" +
      '<p class="nota">La previsione per Barcola che il sito mostra già, fascia per fascia, con meteo e mare. Prima della previsione della sera è quella di oggi, dopo quella di domani. Se quel giorno non c\'è, salta e lo scrive qui sotto.</p>' +
      '<div class="azioni"><button type="button" class="primario" data-ig="salva">Salva</button>' +
        '<button type="button" class="secondario" data-ig="anteprima" data-tipo="bollettino" data-formato="post">Anteprima post</button>' +
        '<button type="button" class="secondario" data-ig="anteprima" data-tipo="bollettino" data-formato="storia">Anteprima storia</button>' +
        (collegato ? '<button type="button" class="secondario" data-ig="pubblica" data-tipo="bollettino">Pubblica adesso</button>' : "") + "</div>";
    // registro
    $("igRegistro").innerHTML = x.registro.length ? x.registro.map(r => '<li><span class="nome">' + esc(r.titolo) +
        (r.link ? ' · <a href="' + esc(r.link) + '" target="_blank" rel="noopener">apri</a>' : "") +
        (r.dettaglio ? ' <small class="nota">' + esc(r.dettaglio) + "</small>" : "") + "</span>" +
        '<span class="det">' + esc(ESITI_IG[r.esito] || r.esito) + (r.formati ? " (" + esc(r.formati.replace("+", " e ")) + ")" : "") + "<br>" + esc(giornoOra(r.quando)) + "</span></li>").join("")
      : '<li><span class="nome nota">Ancora niente.</span></li>';
  }

  function raccogliIG() {
    const n = id => $(id).value, c = id => $(id).checked;
    return {
      avvisi: c("igAvvisi"),
      vento: { attivo: c("igVAttivo"), sogliaBora: n("igVBora"), sogliaAltri: n("igVAltri"), dalle: n("igVDalle"), alle: n("igVAlle"),
        pausaOre: n("igVPausa"), massimoGiorno: n("igVMax"), formato: n("igVFormato"), hashtag: n("igVTag") },
      bollettino: { attivo: c("igBAttivo"), ora: n("igBOra"), unita: n("igBUnita"), formato: n("igBFormato"), hashtag: n("igBTag") }
    };
  }
  async function salvaIG() {
    const prima = ultimoIG.impostazioni, dopo = raccogliIG();
    const accesi = (!prima.vento.attivo && dopo.vento.attivo) || (!prima.bollettino.attivo && dopo.bollettino.attivo);
    if (accesi && !window.confirm("Da adesso il Worker pubblica da solo su Instagram" + (ultimoIG.account ? " @" + ultimoIG.account.username : "") + ". Procedo?")) return false;
    await chiama("/admin/instagram/impostazioni", { impostazioni: dopo });
    await caricaIG();
    return true;
  }
  $("vistaInstagram").addEventListener("click", async e => {
    const bt = e.target.closest("button");
    if (!bt || !ultimoIG) return;
    const azione = bt.dataset.ig || bt.id;
    if (!["salva", "anteprima", "pubblica", "igProva", "igRinnova", "igSalvaAvvisi"].includes(azione)) return;
    bt.disabled = true;
    try {
      if (azione === "salva" || azione === "igSalvaAvvisi") {
        if (await salvaIG()) $("igAggiornato").textContent = "Salvato. " + $("igAggiornato").textContent;
      } else if (azione === "anteprima") {
        $("igAnteprima").innerHTML = '<p class="nota">Preparo la foto nel browser del Worker (5-15 secondi)…</p>';
        $("igAnteprima").scrollIntoView({ behavior: "smooth", block: "start" });
        const r = await chiama("/admin/instagram/anteprima", { tipo: bt.dataset.tipo, formato: bt.dataset.formato });
        $("igAnteprima").innerHTML = (r.nota ? '<p class="nota">' + esc(r.nota) + "</p>" : "") +
          '<div class="anteprima"><img src="' + esc(r.immagine) + '" alt="Anteprima: ' + esc(r.titolo) + '" width="1080" height="' + (r.formato === "storia" ? 1920 : 1350) + '">' +
          "<div><h3 class=\"sotto-titolo\">" + (r.formato === "storia" ? "Storia (senza testo: Instagram non lo mostra)" : "Testo del post") + "</h3><pre>" + esc(r.didascalia) + "</pre></div></div>";
      } else if (azione === "pubblica") {
        const tipo = bt.dataset.tipo, f = tipo === "vento" ? ultimoIG.impostazioni.vento.formato : ultimoIG.impostazioni.bollettino.formato;
        if (!window.confirm("Pubblico adesso su Instagram" + (ultimoIG.account ? " @" + ultimoIG.account.username : "") + " " +
          (tipo === "vento" ? "il post del vento forte" : "il bollettino") + " (" + FORMATI_IG[f].toLowerCase() + "), con le impostazioni salvate. Procedo?")) { bt.disabled = false; return; }
        const r = await chiama("/admin/instagram/pubblica", { tipo });
        await caricaIG();
        alert("Pubblicato su @" + r.account + ": " + r.fatti.map(x => x.formato).join(" e ") + (r.errori && r.errori.length ? ". Non è andato: " + r.errori.join("; ") : "."));
      } else if (azione === "igProva") {
        await chiama("/admin/chiave/prova", { nome: "instagram" });
        await caricaIG();
      } else if (azione === "igRinnova") {
        await chiama("/admin/instagram/rinnova", {});
        await caricaIG();
        alert("Token rinnovato: dura altri 60 giorni.");
      }
    } catch (err) {
      if (azione === "anteprima") $("igAnteprima").innerHTML = '<p class="errore">Anteprima non riuscita: ' + esc(err.message) + "</p>";
      else alert("Non riuscito: " + err.message);
    }
    bt.disabled = false;
  });

  /* ---------------- Telegram ---------------- */
  let ultimoLink = null;
  function disegnaTelegram(s) {
    const token = s.chiavi && s.chiavi.telegram && s.chiavi.telegram.impostata;
    const t = s.telegram || {}, chat = t.chat;
    const servizio = s.servizi.find(x => x.id === "telegram");
    let html = '<ul class="righe">' + righe([servizio || { esito: "spento", nome: "Bot", dettaglio: "" }]) + "</ul>";
    if (!token) {
      html += '<p class="nota">Crea il bot con @BotFather e incolla il token in "Chiavi API" qui sotto.</p>';
    } else {
      html += chat
        ? "<p>Chat autorizzata: <strong>" + esc(chat.nome) + "</strong> dal " + esc(data(chat.quando)) + ". Messaggi ricevuti: " + intero(t.messaggi || 0) +
          (t.foto ? " (" + intero(t.foto) + " con foto)" : "") + ".</p>"
        : '<p class="nota">Nessuna chat autorizzata: premi "Collega il bot", poi apri il link dal telefono e premi Avvia.</p>';
      if (ultimoLink) html += '<p>Apri dal telefono (valido 30 minuti):<br><a class="link-bot" href="' + esc(ultimoLink.link) + '" target="_blank" rel="noopener">' + esc(ultimoLink.link) + "</a></p>";
      if (chat) html += '<p class="nota">Ogni sera alle 19:30 il bot manda la verifica di oggi e la previsione per domani (la lettura di Claude e la regola di base); alle 10:30 chiede il giudizio su com\'era.</p>';
      html += '<div class="azioni"><button type="button" class="primario" id="btnCollega">' + (chat ? "Ricollega il bot" : "Collega il bot") + "</button>" +
        (chat ? '<button type="button" class="secondario" id="btnProvaSera">Manda ora un messaggio di prova</button>' +
          '<button type="button" class="secondario" id="btnProvaMattina">Manda ora la domanda del mattino</button>' +
          '<button type="button" class="secondario pericolo" id="btnScollega">Dimentica la chat</button>' : "") + "</div>";
      if (chat) html += htmlInvitati(t);
    }
    $("telegram").innerHTML = html;
    if (chat) collegaInvitati();
    const c = $("btnCollega"), sc = $("btnScollega"), ps = $("btnProvaSera"), pm = $("btnProvaMattina");
    if (pm) pm.addEventListener("click", async () => {
      pm.disabled = true;
      try { await chiama("/admin/mattina/prova", {}); alert("Mandata su Telegram: la domanda per il giudizio di oggi."); } catch (err) { alert("Non riuscito: " + err.message); }
      pm.disabled = false;
    });
    if (ps) ps.addEventListener("click", async () => {
      ps.disabled = true;
      try {
        const r = await chiama("/admin/serale/prova", {});
        alert("Mandato su Telegram: previsione per il " + r.domani + (r.foto && r.foto.length ? " (problemi con le immagini: " + r.foto.join("; ") + ")" : ""));
      } catch (err) { alert("Non riuscito: " + err.message); }
      ps.disabled = false;
    });
    if (c) c.addEventListener("click", async () => {
      c.disabled = true;
      try { ultimoLink = await chiama("/admin/telegram/collega", {}); await caricaStato(); }
      catch (err) { alert("Non riuscito: " + err.message); c.disabled = false; }
    });
    if (sc) sc.addEventListener("click", async () => {
      if (!window.confirm("Il bot smetterà di rispondere a questa chat finché non la ricolleghi. Procedo?")) return;
      try { await chiama("/admin/telegram/scollega", {}); await caricaStato(); } catch (err) { alert("Non riuscito: " + err.message); }
    });
  }

  /* ---------------- invitati che danno il giudizio (27 ott 2026) ----------------
     Ricevono la previsione delle 21 e alle 10:30 la domanda con i bottoni; non parlano con Claude,
     tranne gli esperti (31 ott, /esperto Nome sul bot). Link personale (7 giorni) o di gruppo, per
     un gruppo WhatsApp (28 ott: fino a 25 persone, 30 giorni). Dal 31 ott il giudizio ha sei voci
     e le raffiche a parte (vento-previsioni, formato.js). */
  let ultimoInvito = null;
  const giornoMese = iso => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
  function htmlInvitati(t) {
    const giudici = t.giudici || [], inviti = t.inviti || [];
    let html = '<h3 class="sotto-titolo">Invitati che danno il giudizio</h3>' +
      '<p class="nota">Due passi. 1 · al buio, a fine fasce, ricevono la previsione e dicono se è giusta (✅) o come la vedono. 2 · alle 10:30 com\'è adesso sull\'acqua: giudizio (⛏️⛏️ troppo poco · ⛏️ poco · ⭐️ bello ma rafficato · ⭐️⭐️ bello · ⭐️⭐️⭐️ top · 🌪️ troppo vento) e raffiche, sempre a parte. Possono scrivere qualche commento (3 per previsione, solo testo, senza link), che ti arriva subito. Non parlano con Claude, tranne gli esperti 🎓 (sul bot /esperto Nome); sul bot, /benvenuto ti mostra cosa vedono.</p>';
    html += giudici.length
      ? '<ul class="righe">' + giudici.map(g => '<li><span class="pallino ' + (g.oggi ? "e-ok" : "e-spento") + '" aria-hidden="true"></span><span class="nome">' + esc(g.nome) +
          (g.esperto ? ' <small class="nota">🎓 parla con l\'AI</small>' : "") + (g.gruppo ? ' <small class="nota">' + esc(g.gruppo) + "</small>" : "") + '</span><span class="det">dal ' + esc(giornoMese(g.quando)) + (g.oggi ? " · giudizio di oggi dato" : "") +
          ' <button type="button" class="secondario pericolo piccolo" data-togli-giudice="' + esc(g.id) + '" data-nome="' + esc(g.nome) + '">Togli</button></span></li>').join("") + "</ul>"
      : '<p class="nota">Ancora nessuno.</p>';
    if (inviti.length) html += '<ul class="righe">' + inviti.map(i => '<li><span class="pallino e-attenzione" aria-hidden="true"></span><span class="nome">' + esc(i.nome) +
      ' <small class="nota">' + (i.gruppo ? "link di gruppo · entrati " + esc(i.usi) + " su " + esc(i.max) : "invito in attesa") + '</small></span>' +
      '<span class="det">scade il ' + esc(giornoMese(i.scade)) + ' <button type="button" class="secondario piccolo" data-copia-invito="' + esc(i.gruppo ? (i.testo || i.link) : i.link) + '">' + (i.gruppo ? "Copia messaggio" : "Copia link") + "</button>" +
      ' <button type="button" class="secondario pericolo piccolo" data-annulla-invito="' + esc(i.codice) + '" data-nome="' + esc(i.nome) + '" data-gruppo="' + (i.gruppo ? "1" : "") + '">' + (i.gruppo ? "Chiudi" : "Annulla") + "</button></span></li>").join("") + "</ul>";
    if (ultimoInvito) html += '<p>' + (ultimoInvito.gruppo ? "Link del gruppo <strong>" + esc(ultimoInvito.nome) + "</strong> (fino a " + esc(ultimoInvito.max) + " persone, 30 giorni): manda il messaggio nel gruppo WhatsApp." : "Link per <strong>" + esc(ultimoInvito.nome) + "</strong> (una volta sola, 7 giorni):") +
      '<br><a class="link-bot" href="' + esc(ultimoInvito.link) + '" target="_blank" rel="noopener">' + esc(ultimoInvito.link) + "</a></p>" +
      '<div class="azioni"><button type="button" class="primario" id="btnCondividiInvito">' + (navigator.share ? "Manda il messaggio" : "Copia il messaggio") + "</button></div>";
    html += '<div class="riga-campo"><label class="nascosto" for="nomeInvito">Nome di chi inviti o del gruppo</label>' +
      '<input class="campo" id="nomeInvito" type="text" maxlength="40" autocomplete="off" placeholder="Nome di chi inviti, es. Marco">' +
      '<button type="button" class="primario" id="btnInvita">Crea invito</button></div>' +
      '<p class="nota"><label><input type="checkbox" id="invitoGruppo"> È per un gruppo WhatsApp: un link solo per più persone (fino a 25, 30 giorni), entra chi lo tocca</label></p>';
    return html;
  }
  // il testo lo scrive il Worker (inviti.js, testoInvito), uguale a quello di /invita sul bot
  function testoInvito(i) {
    return i.testo || ("Ciao " + i.nome + "! Ti invito nel bot di Vento Trieste a dare il tuo parere sul vento a Barcola.\n\nApri il link con Telegram e premi Avvia:\n" + i.link);
  }
  async function copia(testo) {
    try { await navigator.clipboard.writeText(testo); alert("Copiato."); } catch (e) { window.prompt("Copia da qui:", testo); }
  }
  function collegaInvitati() {
    const b = $("btnInvita"), campo = $("nomeInvito"), cond = $("btnCondividiInvito");
    b.addEventListener("click", async () => {
      b.disabled = true;
      try { const r = await chiama("/admin/inviti/crea", { nome: campo.value, gruppo: $("invitoGruppo").checked }); ultimoInvito = r.invito; await caricaStato(); }
      catch (err) { alert("Non riuscito: " + err.message); b.disabled = false; }
    });
    campo.addEventListener("keydown", e => { if (e.key === "Enter") b.click(); });
    $("invitoGruppo").addEventListener("change", e => {
      campo.placeholder = e.target.checked ? "Nome del gruppo, es. Squadron" : "Nome di chi inviti, es. Marco";
      b.textContent = e.target.checked ? "Crea link di gruppo" : "Crea invito";
    });
    if (cond) cond.addEventListener("click", async () => {
      const testo = testoInvito(ultimoInvito);
      if (navigator.share) { try { await navigator.share({ text: testo }); } catch (e) { /* condivisione annullata */ } }
      else copia(testo);
    });
    $("telegram").querySelectorAll("[data-copia-invito]").forEach(x => x.addEventListener("click", () => copia(x.dataset.copiaInvito)));
    $("telegram").querySelectorAll("[data-annulla-invito]").forEach(x => x.addEventListener("click", async () => {
      if (!window.confirm((x.dataset.gruppo ? "Chiudo il link del gruppo " + x.dataset.nome + "? Chi è già dentro resta; nessun altro potrà entrare." : "Annullo l'invito a " + x.dataset.nome + "? Il link non varrà più."))) return;
      try { await chiama("/admin/inviti/annulla", { codice: x.dataset.annullaInvito }); ultimoInvito = null; await caricaStato(); } catch (err) { alert("Non riuscito: " + err.message); }
    }));
    $("telegram").querySelectorAll("[data-togli-giudice]").forEach(x => x.addEventListener("click", async () => {
      if (!window.confirm(x.dataset.nome + " non riceverà più previsioni e domande. I giudizi già dati restano. Procedo?")) return;
      try { await chiama("/admin/giudici/togli", { id: Number(x.dataset.togliGiudice) }); await caricaStato(); } catch (err) { alert("Non riuscito: " + err.message); }
    }));
  }

  /* ---------------- Search Console, GoatCounter ----------------
     Google Analytics no (26 ott 2026, Alberto): vorrebbe dire banner dei cookie e privacy da
     rifare; le visite le conta GoatCounter, che non usa cookie. */
  function disegnaImpostazioni(imp) {
    const voci = [
      { nome: "gsc", titolo: "Search Console · proprietà", segnaposto: "sc-domain:ventotrieste.info",
        nota: '<a href="https://search.google.com/search-console?resource_id=' + encodeURIComponent(imp.gsc || "sc-domain:ventotrieste.info") + '" target="_blank" rel="noopener">Apri Search Console</a>' },
      { nome: "goatcounterSito", titolo: "GoatCounter · nome del sito", segnaposto: "ventotrieste",
        nota: '<a href="https://' + esc(imp.goatcounterSito || "ventotrieste") + '.goatcounter.com" target="_blank" rel="noopener">Apri GoatCounter</a>' }
    ];
    $("impostazioni").innerHTML = voci.map(v =>
      '<div class="voce" data-imp="' + v.nome + '"><div><h3>' + esc(v.titolo) + '</h3><p class="nota">' + v.nota + "</p></div>" +
      '<div class="riga-campo"><label class="nascosto" for="i-' + v.nome + '">' + esc(v.titolo) + "</label>" +
      '<input class="campo" id="i-' + v.nome + '" type="text" autocomplete="off" spellcheck="false" placeholder="' + esc(v.segnaposto) + '" value="' + esc(imp[v.nome] || "") + '">' +
      '<button type="button" class="secondario" data-azione="salva-imp">Salva</button></div></div>').join("");
  }
  $("impostazioni").addEventListener("click", async e => {
    const b = e.target.closest("button[data-azione='salva-imp']");
    if (!b) return;
    const voce = b.closest("[data-imp]");
    b.disabled = true;
    try { await chiama("/admin/impostazione", { nome: voce.dataset.imp, valore: voce.querySelector("input").value }); await caricaStato(); }
    catch (err) { alert("Non riuscito: " + err.message); b.disabled = false; }
  });

  /* ---------------- app sulla schermata Home ---------------- */
  // Android: Chrome offre l'installazione (beforeinstallprompt); iPhone: passi da Condividi
  let richiestaInstalla = null;
  $("btnApp").hidden = inApp && !dentroAltraApp;
  $("altraApp").hidden = !dentroAltraApp;
  $("btnApriChrome").addEventListener("click", () => {
    location.href = "intent://ventotrieste.info/admin/#Intent;scheme=https;package=com.android.chrome;end";
  });
  $("btnCopiaIndirizzo").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText("https://ventotrieste.info/admin/"); $("btnCopiaIndirizzo").textContent = "Indirizzo copiato"; }
    catch (e) { $("btnCopiaIndirizzo").textContent = "ventotrieste.info/admin"; }
  });
  $("btnApp").addEventListener("click", () => {
    const primo = android ? $("passiAndroid") : $("passiIphone"), altro = android ? $("passiIphone") : $("passiAndroid");
    primo.classList.add("tuo"); altro.classList.remove("tuo");
    primo.parentNode.insertBefore(primo, altro);   // il telefono in uso per primo
    $("dlgApp").showModal();
  });
  $("btnChiudiApp").addEventListener("click", () => $("dlgApp").close());
  $("dlgApp").addEventListener("click", e => { if (e.target === $("dlgApp")) $("dlgApp").close(); });
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); richiestaInstalla = e; $("btnInstallaOra").hidden = false; });
  $("btnInstallaOra").addEventListener("click", async () => {
    if (!richiestaInstalla) return;
    richiestaInstalla.prompt();
    await richiestaInstalla.userChoice.catch(() => null);
    richiestaInstalla = null; $("btnInstallaOra").hidden = true; $("dlgApp").close();
  });
  window.addEventListener("appinstalled", () => { $("btnApp").hidden = true; });

  /* ---------------- via ---------------- */
  dopoPassaggio().then(fatto => { if (!fatto) { if (sessione) apri(); else mostraAccesso(); } });
})();
