/**
 * Meteo Trieste Proxy
 * Legge i dati delle centraline da vetercek.com e li espone come JSON
 * per la pagina https://github.com/CryptoPannoz/meteo-trieste
 *
 * Endpoint: doGet -> { trieste, triesteFonte, monteGrisa, muggia, grado, lignano, lignanoLive, cavazzo, preluka, svivan, antenal, porec, fazana, liznjan, premantura, barcola, meteogrado, gps, updated }
 * Ogni riga centralina: { ora, direzione, kt, sunki, temp }
 * trieste, muggia, marinajulia, lignano: righe a 15 min dalla Protezione Civile FVG (rete regionale, CC BY 4.0)
 * barcola: stazione Windguru 5307 (Terrapieno di Barcola), media e raffica sugli ultimi 10 minuti
 * gps: coordinate di ogni centralina (dal feed API, in parte stimate da vetercek)
 *
 * Dati correnti: feed JSON ufficiale di vetercek (VETERCEK_API, accordo con Jaka
 * lug 2026 — MAI interrogare più spesso di ogni 5 minuti). Le pagine HTML /danes/
 * restano SOLO per lo storico (tabella + trend); se il loro layout cambia, le card
 * correnti sopravvivono col dato del feed.
 *
 * Le richieste vengono fatte in parallelo con UrlFetchApp.fetchAll.
 * Alcuni spot dell'Istria richiedono il parametro id (senza, vetercek
 * restituisce la stazione sbagliata).
 */

// lat/lon nella config = override delle coordinate del feed vetercek (che per
// alcune stazioni sono stimate male, parole di Jaka stesso).
// Trieste molo, Muggia, Marina Julia e Lignano NON stanno più qui (1 ott 2026): sono stazioni
// della rete idrometeorologica regionale e si leggono solo dalla Protezione Civile FVG (vedi
// PCFVG_STAZIONI sotto), non dalla copia che ne fa vetercek.
var STATIONS = {
  monteGrisa:  { postaja: 'montegrisa' },
  grado:       { id: 24, postaja: 'grado' },          // stazione privata, non della rete regionale
  zusterna:   { id: 147, postaja: 'kjdbum' },
  preluka:    { id: 149, postaja: 'preluka' },
  // Dajla (id 39) ferma dal 20 ago 2026: sostituita da Antenal (Cittanova), 4 km a sud
  // Sv. Ivan (Umago) e Fažana (Pola) aggiunte il 9 nov 2026, Poreč (Istramet, porto) di nuovo in
  // linea: coprono la costa ovest dell'Istria nella mappa Spot Istria (id numerico obbligatorio per le croate)
  svivan:     { id: 82,  postaja: 'svivan' },
  antenal:    { id: 127, postaja: 'antenal' },
  porec:      { id: 19,  postaja: 'porec' },
  fazana:     { id: 158, postaja: 'fazana' },
  liznjan:    { id: 74,  postaja: 'liznjan' },
  // savudrija, porec e rovinj: spente su vetercek dal 24 ago 2026, tolte il 29 set
  // (3 letture in meno per giro). Per riattivarle basta togliere il commento.
  // savudrija:  { id: 124, postaja: 'savudrija' },
  premantura: { id: 86,  postaja: 'stupice' }
  // rovinj:     { postaja: 'rovinj' },   // ferma su vetercek (9 nov 2026)
};

var BARCOLA_URL = 'https://www.windguru.cz/int/iapi.php?q=station_data_current&id_station=5307';
/* Barcola su 10 minuti (13 ott 2026, segnalazione di un utente: "segna bavisela anche quando
   fuori soffia bene"). Il dato "current" di Windguru è un solo campione di ~2 minuti: con la
   bora salta da 1 a 4 kt da una lettura all'altra e il surfometro cambiava parola 130-150
   volte al giorno (9 e 12 ott). Ora wind_avg = media dei campioni degli ultimi 10 minuti
   (la definizione WMO del vento medio), wind_max = raffica più alta negli stessi 10 minuti.
   Stessi nomi di campo di prima, così le pagine non cambiano; "istantaneo" tiene il campione
   corrente. Se lo storico non risponde resta il dato "current" come prima. */
var BARCOLA_10MIN_URL = 'https://www.windguru.cz/int/iapi.php?q=station_data&id_station=5307&avg_minutes=1';
var BARCOLA_FINESTRA_MIN = 10;
var OSMER_URL = 'https://www.osmer.fvg.it/previsioni.php?ln=';
// Boa oceanografica Vida (NIB, Pirano): pagina dati leggera (solo blocco <pre>)
var PIRAN_URL = 'https://www.nib.si/mbp/en/oceanographic-data-and-measurements/buoy-2/live-data-2?tmpl=component';
// Stazione meteo Grado (Kite Life FVG): temperatura aria/mare, pressione, umidità e marea
var METEOGRADO_URL = 'https://meteogrado.kitelifefvg.it/';
// Webcam Barcola (meteobridge): niente CORS, quindi il browser non può leggere il
// Last-Modified. Lo legge il proxy con un GET di 1 byte (Range) e il sito nasconde
// la webcam se l'immagine è vecchia (ago 2026: ferma 12 giorni con data solo nei pixel).
var CAM_BARCOLA_URL = 'https://content.meteobridge.com/cam/98c72e78ea6476e8074295ab40c6a429/camplus.jpg';
// Stazione meteo professionale sulla spiaggia di Lignano (lignanosabbiadoro.com):
// vento quasi in tempo reale, più fresco della stazione regionale di Lignano (15 min,
// Protezione Civile FVG). Pagina pubblica, valori
// renderizzati lato server nel blocco "Meteo Live". Il sito accetta lo UA di
// Apps Script (verificato lug 2026), quindi niente relay.
var LIGNANO_LIVE_URL = 'https://www.lignanosabbiadoro.com/meteo-lignano';
// Lago di Cavazzo (Interneppo): stazione "Windstation Cavazzo" su boranucleare.it
// (sito MeteoTemplate). Il blocco current della homepage espone un JSON già pronto;
// niente CORS, quindi passa dal proxy. Unità di default del sito: nodi (W, G),
// gradi (B), °C (T), mmHg (P). Se l'admin cambiasse le unità di default cambierebbe
// anche il JSON: le sigle nelle chiavi restano uguali, i valori no.
var CAVAZZO_URL = 'https://www.boranucleare.it/windstation/homepage/blocks/current/updater.php?interval=11';
/* Stazioni della rete idrometeorologica regionale FVG (1 ott 2026).
   La rete è una sola e la mantiene la Protezione Civile della Regione (PCR), che pubblica i
   dati in tempo reale con licenza CC BY 4.0: si possono ripubblicare subito, citando
   "Fonte: Protezione Civile della Regione Friuli Venezia Giulia" con il link alla licenza
   e indicando che i dati sono elaborati (https://monitor.protezionecivile.fvg.it/licenza).
   ARPA FVG invece (mail di Andrea Cicogna, 1 ott 2026) non consente di ripubblicare prima
   di 24 ore i dati real-time del SUO sito: per questo queste stazioni si leggono SOLO
   dall'API della Protezione Civile e non dalla copia di vetercek, senza ripieghi.
   Verificato il 1 ott 2026 che sono le stesse stazioni: valori identici a quelli che
   vetercek mostrava per "muggia" e "monfalcone4" (Marina Julia), orari per "trst".
   Una richiesta per stazione con tutti i sensori: 5 direzione (°), 6 velocità media (m/s),
   7 raffica (m/s), 2 temperatura (°C). Orari dell'API in UTC. */
var PCFVG_API = 'https://monitor.protezionecivile.fvg.it/api/stations/';
var PCFVG_SENSORI = { dir: 5, vel: 6, raffica: 7, temp: 2 };
var PCFVG_STAZIONI = {
  trieste:     { id: 212, righe: 24, lat: 45.636806, lon: 13.750556 }, // molo F.lli Bandiera; 6 ore in home
  muggia:      { id: 500, righe: 10, lat: 45.610448, lon: 13.752571 }, // "Muggia S+M"
  marinajulia: { id: 92,  righe: 10, lat: 45.780302, lon: 13.54963 },  // stazione "Monfalcone"
  lignano:     { id: 213, righe: 24, lat: 45.701878, lon: 13.147102 }  // "Lignano": 6 ore nella pagina di Lignano
};
var MAX_ROWS = 10;
// NOTA (giu 2026): vetercek.com ha iniziato a bloccare le richieste senza User-Agent
// da browser (la connessione resta appesa fino al timeout -> "Indirizzo non disponibile").
// UrlFetchApp NON permette di sovrascrivere lo User-Agent: invia sempre il proprio
// "Mozilla/5.0 (compatible; Google-Apps-Script; ...)" (verificato via postman-echo),
// quindi NON serve impostare l'header User-Agent qui: viene ignorato. L'unico modo per
// rileggere vetercek è instradare la richiesta attraverso un relay che imposti uno UA
// da browser (es. Cloudflare Worker). Vedi VETERCEK_RELAY sotto.
// Se impostato (URL di un relay tipo  https://xxx.workers.dev/?url= ), le richieste a
// vetercek passano di lì; se vuoto, si tenta vetercek direttamente (oggi: bloccato).
var VETERCEK_RELAY = 'https://vetercek-relay.bebroggi.workers.dev/?url=';
// Feed JSON ufficiale (lug 2026, ok di Jaka via email): ultimo rilevamento di TUTTE
// le stazioni in una sola chiamata, con lat/lon. Nonostante il path "/xml/" risponde
// JSON. Passa dal relay come le pagine danes (stesso UA da browser, cache 60s al bordo).
var VETERCEK_API = 'https://vetercek.com/xml/podatki.php';

function stationUrl(s) {
  var q = (s.id ? 'id=' + s.id + '&' : '') + 'postaja=' + s.postaja;
  var target = 'https://vetercek.com/danes/index.php?' + q;
  // Se è configurato un relay (che imposta uno UA da browser), passo di lì.
  return VETERCEK_RELAY ? VETERCEK_RELAY + encodeURIComponent(target) : target;
}

/* Serie giornaliera delle visite da GoatCounter (ultimi 30 giorni).
   La API key sta nelle Script Properties (GC_API_KEY), mai nel repo.
   Risultato in cache 3h per non chiamare l'API a ogni richiesta. */
function fetchGoatViews() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('gc_views');
  if (cached) return JSON.parse(cached);

  var key = PropertiesService.getScriptProperties().getProperty('GC_API_KEY');
  if (key) key = key.trim();
  if (!key) return { series: [], error: 'no_key' };

  var end = new Date();
  function fmt(d) { return d.toISOString().slice(0, 10); }
  // GoatCounter dà 404 se lo start è troppo indietro (oltre il limite/retention).
  // Provo range via via più stretti e tengo il primo che risponde 200: così parte
  // "dall'inizio" entro il massimo consentito. Gli zeri iniziali li tolgo dopo.
  var giorni = [365, 180, 120, 90, 45];
  var data = null, lastErr = '';
  for (var i = 0; i < giorni.length; i++) {
    var start = new Date(end.getTime() - giorni[i] * 24 * 3600 * 1000);
    var url = 'https://ventotrieste.goatcounter.com/api/v0/stats/total'
            + '?start=' + fmt(start) + '&end=' + fmt(end);
    try {
      var resp = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) { data = JSON.parse(resp.getContentText()); break; }
      lastErr = 'http_' + resp.getResponseCode();
    } catch (err) { lastErr = erroreBreve('views', err); }
  }
  if (!data) return { series: [], error: lastErr || 'fail' };

  var series = (data.stats || []).map(function (s) { return { d: s.day, n: s.daily || 0 }; });
  while (series.length && series[0].n === 0) series.shift(); // zeri iniziali → parte dai dati reali
  var somma = series.reduce(function (a, b) { return a + b.n; }, 0);
  var out = { series: series, total: (data.total != null ? data.total : somma) };
  cache.put('gc_views', JSON.stringify(out), 3 * 3600);
  return out;
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Cache condivisa del payload dati: tutti i visitatori vedono gli stessi dati, quindi
// invece di rifare 13 UrlFetch per OGNI richiesta li facciamo UNA volta ogni DATI_FRESCO_S
// secondi e serviamo la copia a tutti. Senza questa cache il consumo cresce con
// (visitatori × refresh) e satura la quota giornaliera UrlFetch di Apps Script (~20k/giorno),
// col risultato "Servizio richiamato troppe volte in un giorno: urlfetch" e app ferma.
//
// STALE-WHILE-REVALIDATE (ago 2026). Prima la copia veniva buttata via dopo 5 minuti:
// scaduta la cache, il PRIMO visitatore utile pagava l'intera ricostruzione (~16s a
// container caldo, ~26s a freddo) e spesso il suo browser mollava prima. Chi tornava
// sul sito non se ne accorgeva (il frontend ridisegna subito dalla cache in
// localStorage), chi arrivava da un browser nuovo vedeva "Dati non disponibili".
// Ora la copia resta in cache 6 ore: dopo 5 minuti è "vecchia" ma NON viene buttata,
// e chi arriva mentre un altro thread sta ricostruendo riceve subito quella invece di
// accodarsi. Un solo thread alla volta ricostruisce (LockService).
// Chiave nuova (v2) di proposito: le versioni precedenti leggono 'dati_v1' aspettandosi
// un TTL di 5 minuti. Se si fa rollback a una di quelle, con la chiave condivisa si
// ritroverebbero in mano la copia scritta qui con TTL 6h e servirebbero dati vecchi per
// ore (successo davvero, ago 2026, durante un deploy sbagliato). Chiavi separate =
// il rollback si autoripara in 5 minuti.
var DATI_CACHE_KEY = 'dati_v2';
var DATI_TS_KEY    = 'dati_v2_ts';    // epoch ms dell'ultima ricostruzione riuscita
// 6 min, non 5, DI PROPOSITO. Il riscaldamento (vedi riscalda) rinfresca ogni 5 minuti: con la
// soglia anche lei a 5 i due si rincorrono: la copia tocca i 299s un attimo prima che il
// trigger scatti, e un visitatore capitato lì dentro la giudica scaduta e si rifà tutta
// la ricostruzione — proprio ciò che il trigger serve a evitare (visto dal vivo, ago 2026:
// cacheEtaSec 285 a 10s dal giro successivo). Con 360 il trigger arriva sempre primo e una
// ricostruzione lato visitatore significa davvero "il trigger non ha girato".
// Non viola l'accordo con Jaka (mai interrogare vetercek più spesso di 5 min): interroghiamo
// MENO spesso, non di più — è il trigger, ogni 5 minuti esatti, a dettare il ritmo.
var DATI_FRESCO_S  = 360;
var DATI_CACHE_TTL = 21600; // 6h (massimo di CacheService): oltre i 5 min la copia è vecchia ma utile

// Legge la copia in cache. Torna { json, eta } (eta = secondi dall'ultima ricostruzione)
// oppure null se non c'è nulla. Senza timestamp la trattiamo come vecchissima.
function leggiCacheDati(cache) {
  var v = {};
  try { v = cache.getAll([DATI_CACHE_KEY, DATI_TS_KEY]) || {}; } catch (ignore) {}
  var daCache = v[DATI_CACHE_KEY]
    ? { json: v[DATI_CACHE_KEY], eta: (Date.now() - Number(v[DATI_TS_KEY] || 0)) / 1000 }
    : null;
  var daProp = leggiPropDati();
  // vince la copia più recente: se CacheService è fermo (21 ago 2026) le Properties
  // portano il dato fresco, se è sano la cache è pari o più recente e costa meno.
  if (daCache && daProp) return daCache.eta <= daProp.eta ? daCache : daProp;
  return daCache || daProp;
}

/* FALLBACK su PropertiesService (ago 2026). Il 21 ago CacheService ha smesso di
   persistere le scritture (put senza errore, get subito dopo = null; le chiavi
   vecchie restavano leggibili): per ore ogni visitatore ha ricostruito il payload
   da zero e ricevuto comunque la copia di 4 ore prima. Le Properties funzionavano.
   Limite 9 KB per valore: il JSON (~12 KB) va spezzato in chunk. Una sola
   getProperties()/setProperties() per lettura/scrittura. */
var PROP_DATI_PREFIX = 'dati_p_';
var PROP_CHUNK = 8000;
function scriviPropDati(json, ts) {
  var props = PropertiesService.getScriptProperties();
  var kv = {}, n = 0;
  for (var i = 0; i < json.length; i += PROP_CHUNK) kv[PROP_DATI_PREFIX + (n++)] = json.substr(i, PROP_CHUNK);
  kv[PROP_DATI_PREFIX + 'n'] = String(n);
  kv[PROP_DATI_PREFIX + 'ts'] = String(ts);
  props.setProperties(kv);   // non cancella i chunk in eccesso: 'n' dice quanti leggerne
}
function leggiPropDati() {
  try {
    var all = PropertiesService.getScriptProperties().getProperties();
    var n = Number(all[PROP_DATI_PREFIX + 'n'] || 0);
    if (!n) return null;
    var json = '';
    for (var i = 0; i < n; i++) {
      if (all[PROP_DATI_PREFIX + i] == null) return null;   // scrittura a metà: ignoro
      json += all[PROP_DATI_PREFIX + i];
    }
    return { json: json, eta: (Date.now() - Number(all[PROP_DATI_PREFIX + 'ts'] || 0)) / 1000 };
  } catch (e) { return null; }
}

// Ricostruisce il payload e lo mette in cache. Torna il JSON (anche se non cacheabile).
function aggiornaCacheDati(cache) {
  var data = buildData();
  var json = JSON.stringify(data);
  // Cache SOLO se abbiamo dati veri: un payload tutto-errori (es. quota esaurita) non va
  // messo in cache, altrimenti continueremmo a servire errori anche dopo il reset quota
  // — e soprattutto sovrascriveremmo una copia vecchia ma buona.
  if (datiValidi(data)) {
    var ts = Date.now();
    var kv = {};
    kv[DATI_CACHE_KEY] = json;
    kv[DATI_TS_KEY] = String(ts);
    try { cache.putAll(kv, DATI_CACHE_TTL); } catch (ignore) {}
    try { scriviPropDati(json, ts); } catch (ignore2) {}
  }
  return json;
}

function rawJson(json) {
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function chiaveFresh_() {
  try { return PropertiesService.getScriptProperties().getProperty('FRESH_KEY') || ''; } catch (ignore) { return ''; }
}

function doGet(e) {
  // Endpoint separato per il grafico visite (GoatCounter), cache 3h, key server-side.
  if (e && e.parameter && e.parameter.views) {
    return jsonOut(fetchGoatViews());
  }
  // ?storicoBarcola=YYYY-MM-DD — storico di Barcola per il registro 8-18 (vedi storicoBarcola).
  if (e && e.parameter && e.parameter.storicoBarcola) {
    return jsonOut(storicoBarcola(String(e.parameter.storicoBarcola)));
  }
  // ?diag=1 — stato del riscaldamento (ricostruzioni di oggi e minuti consumati).
  if (e && e.parameter && e.parameter.diag) {
    return jsonOut(statoRiscaldamento());
  }
  // ?riscalda=1 — il cron del Worker Cloudflare, ogni 5 minuti: ricostruisce il payload (vedi riscalda).
  if (e && e.parameter && e.parameter.riscalda) {
    return riscalda();
  }

  var cache = CacheService.getScriptCache();
  // ?fresh=<chiave> forza il ricalcolo (debug/test). Dal 21/12/2026 serve la chiave FRESH_KEY delle proprietà
  // dello script: prima chiunque poteva chiamarlo in loop, 23 UrlFetch ogni volta, e finire la quota del giorno.
  var forza = !!(e && e.parameter && e.parameter.fresh && chiaveFresh_() && e.parameter.fresh === chiaveFresh_());
  var copia = leggiCacheDati(cache);
  if (copia && !forza && copia.eta < DATI_FRESCO_S) return rawJson(copia.json);

  // Dato assente o vecchio: va ricostruito, ma UNO alla volta. Chi ha già una copia
  // in mano non aspetta il proprio turno: meglio un dato di qualche minuto fa, subito,
  // che 16 secondi di clessidra. Chi non ha nulla (visitatore nuovo a cache fredda)
  // si mette in coda: al massimo attende che l'altro finisca, poi trova la cache piena.
  var lock = LockService.getScriptLock();
  var mio = false;
  try { mio = lock.tryLock(copia ? 0 : 20000); } catch (ignore) {}
  if (!mio) {
    if (copia) return rawJson(copia.json);
    copia = leggiCacheDati(cache);   // l'altro thread potrebbe aver finito nel frattempo
    return copia ? rawJson(copia.json)
                 : jsonOut({ fatal: 'ricostruzione in corso, riprova', updated: new Date().toISOString() });
  }

  // Qualsiasi imprevisto deve comunque restituire JSON: se doGet lancia, Apps Script
  // risponde con una pagina HTML d'errore (HTTP 200) che il frontend non sa parsare,
  // e l'intera pagina finisce in "Dati non disponibili".
  try {
    // chi ha atteso il lock trova spesso la cache già rinfrescata da chi lo teneva
    var ora = leggiCacheDati(cache);
    if (ora && !forza && ora.eta < DATI_FRESCO_S) return rawJson(ora.json);
    return rawJson(aggiornaCacheDati(cache));
  } catch (fatal) {
    // ricostruzione fallita: se abbiamo una copia vecchia è comunque meglio di un errore
    if (copia) return rawJson(copia.json);
    return jsonOut({ fatal: erroreBreve('doGet', fatal), updated: new Date().toISOString() });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

/* ---------- riscaldamento della cache ----------------------------------------
   Perché esiste: con la sola cache on-demand, ogni volta che la copia scadeva il
   costo della ricostruzione ricadeva su un visitatore a caso. Il riscaldamento la
   rinfresca da solo ogni 5 minuti, così la cache è sempre fresca E il container
   Apps Script resta caldo (a freddo l'avvio da solo vale ~10-20s). Nessun
   visitatore paga più la ricostruzione.

   CHI LO FA (dal 22 ott 2026): il cron del Worker Cloudflare ventotrieste-dati, che ai
   minuti multipli di 5 chiama ?riscalda=1. Prima era un trigger a tempo di Apps Script
   (riscaldaCache, ogni 5 minuti), ma i trigger ogni tanto falliscono PRIMA di arrivare
   al nostro codice: "server error occurred while reading from storage. Error code
   INTERNAL" in 0 secondi, oppure 60 secondi appesi e poi "server error occurred. Please
   wait a bit and try again" (21-22 ott 2026, 3 volte in 14 ore, con riscaldaCache già
   tutta in try/catch dal 29 set). Nessun try/catch li intercetta e ognuno finisce nella
   mail "Summary of failures" ad Alberto. Le esecuzioni della web app invece non mandano
   mail: se una chiamata va storta il Worker riprova (richieste a staffetta, poi il giro
   dopo) e intanto il sito serve la copia di 5 minuti prima.
   L'attivazione su riscaldaCache va quindi TOLTA (editor → Attivazioni). La funzione
   resta come piano B, vedi sotto.

   Accordo con Jaka (vetercek): mai più di una lettura ogni 5 minuti. Il ritmo lo dà
   l'orologio del cron; RISCALDA_MIN_S impedisce comunque di ricostruire se l'ultima
   ricostruzione è finita da meno di 4 minuti (l'ha appena fatta un visitatore, o il
   trigger se è ancora installato, o una chiamata a mano). */
var WARM_PROP = 'warm_stat';               // { g, ms, n, salti, skip }
var BUDGET_TRIGGER_MS = 60 * 60 * 1000;    // 60 min/giorno: margine sui 90 di quota dei trigger
var RISCALDA_MIN_S = 240;

function leggiWarmStat() {
  var oggi = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd');
  var st = null;
  try { st = JSON.parse(PropertiesService.getScriptProperties().getProperty(WARM_PROP)); } catch (e) {}
  if (!st || st.g !== oggi) st = { g: oggi, ms: 0, n: 0, salti: 0, skip: false };
  return st;
}
function salvaWarmStat(st) {
  try { PropertiesService.getScriptProperties().setProperty(WARM_PROP, JSON.stringify(st)); } catch (e) {}
}

/* ?riscalda=1. Non lancia mai, risponde sempre JSON:
   - copia più giovane di RISCALDA_MIN_S → la copia, senza leggere nessuna fonte;
   - un'altra esecuzione sta già ricostruendo → { fatal }. Le richieste a staffetta del
     Worker partono a 0, 3 e 7 s e la ricostruzione dura ~16 s: con l'errore il Worker
     aspetta quella in corso invece di prendersi la copia vecchia, e scrive in KV il
     payload nuovo subito invece che al minuto dopo;
   - altrimenti ricostruisce e restituisce il payload nuovo.
   Se la ricostruzione parte e poi lancia, restituisce la copia vecchia: per il Worker è
   una risposta valida, la staffetta si ferma e vetercek non viene riletto. */
function riscalda() {
  var lock = null, preso = false, copia = null, t0 = 0;
  try {
    var cache = CacheService.getScriptCache();
    copia = leggiCacheDati(cache);
    if (copia && copia.eta < RISCALDA_MIN_S) return rawJson(copia.json);
    lock = LockService.getScriptLock();
    preso = lock.tryLock(0);
    if (!preso) return jsonOut({ fatal: 'ricostruzione in corso', updated: new Date().toISOString() });
    copia = leggiCacheDati(cache) || copia;   // chi teneva il lock può averla appena rinfrescata
    if (copia && copia.eta < RISCALDA_MIN_S) return rawJson(copia.json);
    t0 = Date.now();
    return rawJson(aggiornaCacheDati(cache));
  } catch (err) {
    console.warn('riscalda: ' + err);
    if (t0 && copia) return rawJson(copia.json);
    return jsonOut({ fatal: erroreBreve('riscalda', err), updated: new Date().toISOString() });
  } finally {
    if (preso) { try { lock.releaseLock(); } catch (ignore) {} }
    if (t0) {
      try {
        var st = leggiWarmStat();
        st.ms += Date.now() - t0;
        st.n++;
        salvaWarmStat(st);
      } catch (ignore2) {}
    }
  }
}

/* Piano B, da NON installare finché c'è il Worker: il vecchio trigger. Se il Worker
   dovesse sparire, si reinstalla UNA volta dall'editor Apps Script → icona orologio
   "Attivazioni" → Aggiungi attivazione:
     funzione = riscaldaCache · origine = Basata sul tempo
     tipo = Timer a minuti · intervallo = Ogni 5 minuti
   (tornano anche le mail di "failure" di sopra). A mano di proposito: da codice
   (ScriptApp.newTrigger) servirebbe lo scope script.scriptapp nel manifest, e finché
   l'utente che pubblica non riautorizza la web app risponde "autorizzazione richiesta".

   Quota: un account consumer ha 90 min/giorno di runtime dei trigger (la web app non
   ci rientra). A 5 minuti sono 288 esecuzioni: a ~16s l'una ~79 min, troppo vicino al
   limite, e finita la quota i trigger si fermano fino a mezzanotte. Superato
   BUDGET_TRIGGER_MS il trigger salta un'esecuzione su due (cache vecchia al massimo 10
   min). Il conto si azzera a mezzanotte del Pacifico, come le quote Google. */
function riscaldaCache() {
  try {
    var st = leggiWarmStat();
    if (st.ms >= BUDGET_TRIGGER_MS) {          // budget quasi esaurito: una sì e una no
      st.skip = !st.skip;
      if (st.skip) { st.salti++; salvaWarmStat(st); return; }
    }
    riscalda();
  } catch (e) {
    console.warn('riscaldaCache: ' + e);
  }
}

function statoRiscaldamento() {
  var st = leggiWarmStat();
  var sc = CacheService.getScriptCache();
  var cache = leggiCacheDati(sc);
  // salute di CacheService: scrivo e rileggo una chiave di prova (21 ago 2026: put ok,
  // get = null per ore -> fallback Properties). Se false, il sito gira sulle Properties.
  var cacheScrive = false;
  try { var k = 'cachetest'; var val = 'v' + Date.now(); sc.put(k, val, 600); cacheScrive = sc.get(k) === val; } catch (e) {}
  var prop = leggiPropDati();
  return {
    giorno: st.g,
    esecuzioni: st.n,
    saltate: st.salti || 0,
    minutiTrigger: Math.round(st.ms / 600) / 100,
    budgetMinuti: BUDGET_TRIGGER_MS / 60000,
    cacheEtaSec: cache ? Math.round(cache.eta) : null,
    cacheScrive: cacheScrive,
    propEtaSec: prop ? Math.round(prop.eta) : null,
    // nomi storici: contano le ricostruzioni del riscaldamento (oggi ?riscalda=1 dal
    // Worker Cloudflare). esecuzioni = 0 a giornata avviata = nessuno riscalda la cache.
    triggerAttivo: st.n > 0
  };
}

/* Storico di Barcola per il registro meteo (30 set 2026, richiesto dalla Barcolana:
   un valore ogni 15 minuti; dal 2 ott 2026 dalle 6 alle 19, prima 8-18). Windguru conserva lo storico della
   stazione con medie a 5 minuti (nodi) e lo dà per qualsiasi giorno, anche passato;
   come per il dato corrente serve il Referer windguru.cz, quindi passa di qui e non dal
   Worker Cloudflare (che Windguru respinge). Il raggruppamento in quarti d'ora lo fa il
   Worker. Orari "from/to" nell'ora locale della stazione. In cache 4 minuti per oggi,
   6 ore per i giorni passati: il registro si ricostruisce spesso, Windguru si legge poco. */
var BARCOLA_STORICO_URL = 'https://www.windguru.cz/int/iapi.php?q=station_data&id_station=5307&avg_minutes=5';
function storicoBarcola(giorno) {
  // Solo giorni veri, da oggi a 15 giorni fa: Windguru più indietro non risponde, e una data inventata
  // (2026-99-99) costava un UrlFetch a ogni richiesta, senza cache (21/12/2026, revisione di sicurezza).
  if (!giornoStoricoValido_(giorno)) return { errore: 'giorno non valido' };
  var cache = CacheService.getScriptCache(), chiave = 'wg619_' + giorno;   // chiave nuova: le copie 8-18 in cache non valgono più
  try { var c = cache.get(chiave); if (c) return JSON.parse(c); } catch (ignore) {}
  try { if (cache.get(chiave + '_err')) return { giorno: giorno, errore: 'non disponibile', updated: new Date().toISOString() }; } catch (ignore3) {}
  var url = BARCOLA_STORICO_URL + '&from=' + encodeURIComponent(giorno + ' 05:40') + '&to=' + encodeURIComponent(giorno + ' 19:05');
  try {
    var r = UrlFetchApp.fetch(url, { headers: { Referer: 'https://www.windguru.cz/station/5307' }, muteHttpExceptions: true });
    var j = JSON.parse(r.getContentText());
    if (!j || j['return'] === 'error' || !Array.isArray(j.unixtime)) throw new Error(j && j.message ? j.message : 'risposta non valida');
    var out = { giorno: giorno, unixtime: j.unixtime, wind_avg: j.wind_avg, wind_max: j.wind_max,
                wind_direction: j.wind_direction, updated: new Date().toISOString() };
    var oggi = Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd');
    try { cache.put(chiave, JSON.stringify(out), giorno === oggi ? 240 : 21600); } catch (ignore2) {}
    return out;
  } catch (err) {
    try { cache.put(chiave + '_err', '1', 600); } catch (ignore4) {}   // un errore si riprova dopo 10 minuti
    return { giorno: giorno, errore: erroreBreve('storicoBarcola', err), updated: new Date().toISOString() };
  }
}

function giornoStoricoValido_(giorno) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) return false;
  for (var i = 0; i <= 15; i++) {
    if (Utilities.formatDate(new Date(Date.now() - i * 86400000), 'Europe/Rome', 'yyyy-MM-dd') === giorno) return true;
  }
  return false;
}

/* Media e raffica di Barcola sugli ultimi BARCOLA_FINESTRA_MIN minuti (vedi BARCOLA_10MIN_URL).
   j = station_data di Windguru (array paralleli), corrente = station_data_current o null.
   Il campione corrente entra se è più recente dell'ultimo dello storico. Direzione = media
   vettoriale pesata sul vento. null se ci sono meno di 2 campioni (il chiamante tiene "current"). */
function barcolaDieciMinuti(j, corrente) {
  if (!j || j['return'] === 'error' || !Array.isArray(j.unixtime) || !j.unixtime.length) return null;
  var campioni = [];
  for (var i = 0; i < j.unixtime.length; i++) {
    if (j.wind_avg[i] == null || isNaN(j.wind_avg[i])) continue;
    campioni.push({ t: j.unixtime[i], avg: +j.wind_avg[i], max: +j.wind_max[i], min: +j.wind_min[i],
                    dir: j.wind_direction[i], temp: j.temperature ? j.temperature[i] : null,
                    rh: j.rh ? j.rh[i] : null, mslp: j.mslp ? j.mslp[i] : null });
  }
  if (corrente && corrente.unixtime && corrente.wind_avg != null &&
      (!campioni.length || corrente.unixtime > campioni[campioni.length - 1].t)) {
    campioni.push({ t: corrente.unixtime, avg: +corrente.wind_avg, max: +corrente.wind_max, min: +corrente.wind_min,
                    dir: corrente.wind_direction, temp: corrente.temperature, rh: corrente.rh, mslp: corrente.mslp });
  }
  if (!campioni.length) return null;
  var ultimo = campioni[campioni.length - 1].t;
  campioni = campioni.filter(function (c) { return ultimo - c.t < BARCOLA_FINESTRA_MIN * 60; });
  if (campioni.length < 2) return null;
  var somma = 0, raffica = 0, minimo = Infinity, vx = 0, vy = 0;
  campioni.forEach(function (c) {
    somma += c.avg;
    if (!isNaN(c.max) && c.max > raffica) raffica = c.max;
    if (!isNaN(c.min) && c.min < minimo) minimo = c.min;
    if (c.dir != null && !isNaN(c.dir)) {
      var r = c.dir * Math.PI / 180, w = Math.max(c.avg, 0.1);
      vx += Math.sin(r) * w; vy += Math.cos(r) * w;
    }
  });
  var dir = (vx || vy) ? Math.round((Math.atan2(vx, vy) * 180 / Math.PI + 360) % 360) : null;
  var u = campioni[campioni.length - 1];
  return {
    wind_avg: Math.round(somma / campioni.length * 10) / 10,
    wind_max: Math.round(raffica * 10) / 10,
    wind_min: minimo === Infinity ? null : Math.round(minimo * 10) / 10,
    wind_direction: dir,
    temperature: u.temp, rh: u.rh, mslp: u.mslp,
    datetime: Utilities.formatDate(new Date(ultimo * 1000), 'Europe/Rome', 'yyyy-MM-dd HH:mm:ss z'),
    unixtime: ultimo,
    finestra_min: BARCOLA_FINESTRA_MIN,
    campioni: campioni.length,
    istantaneo: corrente ? { wind_avg: corrente.wind_avg, wind_max: corrente.wind_max, unixtime: corrente.unixtime } : null
  };
}

// true se il payload contiene almeno una fonte con dati reali (non tutto errori).
function datiValidi(d) {
  if (!d) return false;
  if (d.barcola) return true;
  var keys = Object.keys(STATIONS);
  for (var i = 0; i < keys.length; i++) {
    if (Array.isArray(d[keys[i]]) && d[keys[i]].length) return true;
  }
  var pc = Object.keys(PCFVG_STAZIONI);
  for (var j = 0; j < pc.length; j++) {
    if (Array.isArray(d[pc[j]]) && d[pc[j]].length) return true;
  }
  if (d.osmer && d.osmer.length) return true;
  if (d.piran) return true;
  if (d.lignanoLive) return true;
  if (d.cavazzo) return true;
  return false;
}

/* Nel payload pubblico va solo «non disponibile»: il messaggio tecnico resta nei log di Apps Script
   (21/12/2026, segnalazione esterna). La pagina guarda solo se il campo ...Error c'è. */
function erroreBreve(fonte, e) {
  console.warn(fonte + ': ' + e);
  return 'non disponibile';
}

function buildData() {
  var out = {};
  var keys = Object.keys(STATIONS);

  var requests = keys.map(function (k) {
    return { url: stationUrl(STATIONS[k]), muteHttpExceptions: true, followRedirects: true };
  });
  // penultima: stazione Windguru di Barcola (richiede Referer windguru.cz)
  requests.push({ url: BARCOLA_URL, headers: { Referer: 'https://www.windguru.cz/station/5307' }, muteHttpExceptions: true });
  // penultima+1: bollettino testuale OSMER FVG
  requests.push({ url: OSMER_URL, muteHttpExceptions: true, followRedirects: true });
  // penultima+2: boa Vida NIB (Pirano). nib.si manda un certificato intermedio sbagliato e qui la verifica TLS era
  // spenta. Dal 21/12/2026 (segnalazione esterna, v53) è di nuovo attiva: UrlFetch completa la catena da solo e i
  // dati arrivano. Se un giorno non ci riuscisse, la boa risulta «non disponibile»: non rispegnere la verifica.
  requests.push({ url: PIRAN_URL, muteHttpExceptions: true, followRedirects: true });
  // penultima+3: stazione meteo Grado (temperatura aria/mare, pressione, umidità, marea)
  requests.push({ url: METEOGRADO_URL, muteHttpExceptions: true, followRedirects: true });
  // penultima+4: feed API vetercek (dato corrente di tutte le stazioni + coordinate)
  requests.push({ url: VETERCEK_RELAY ? VETERCEK_RELAY + encodeURIComponent(VETERCEK_API) : VETERCEK_API, muteHttpExceptions: true, followRedirects: true });
  // ultima: stazione meteo spiaggia Lignano (lignanosabbiadoro.com)
  requests.push({ url: LIGNANO_LIVE_URL, muteHttpExceptions: true, followRedirects: true });
  // ultima+1: header della webcam Barcola (1 byte, solo per il Last-Modified)
  requests.push({ url: CAM_BARCOLA_URL, headers: { Range: 'bytes=0-0' }, muteHttpExceptions: true, followRedirects: true });
  // ultima+2: stazione Lago di Cavazzo (boranucleare.it)
  requests.push({ url: CAVAZZO_URL, muteHttpExceptions: true, followRedirects: true });
  // in coda: stazioni della rete regionale dalla Protezione Civile FVG, una richiesta per stazione
  var iPcfvg = requests.length;
  var daPcfvg = Utilities.formatDate(new Date(Date.now() - 6.5 * 3600000), 'UTC', 'yyyy-MM-dd HH:mm:ss');
  var pcKeys = Object.keys(PCFVG_STAZIONI);
  pcKeys.forEach(function (k) {
    requests.push({ url: PCFVG_API + PCFVG_STAZIONI[k].id + '/measures?from=' + encodeURIComponent(daPcfvg),
                    muteHttpExceptions: true, followRedirects: true });
  });

  // in fondo: Barcola, campioni a ~1-2 minuti dell'ultimo quarto d'ora (media e raffica su 10 minuti)
  var iBarcola10 = requests.length;
  var daB = Utilities.formatDate(new Date(Date.now() - 16 * 60000), 'Europe/Rome', 'yyyy-MM-dd HH:mm');
  var aB = Utilities.formatDate(new Date(Date.now() + 2 * 60000), 'Europe/Rome', 'yyyy-MM-dd HH:mm');
  requests.push({ url: BARCOLA_10MIN_URL + '&from=' + encodeURIComponent(daB) + '&to=' + encodeURIComponent(aB),
                  headers: { Referer: 'https://www.windguru.cz/station/5307' }, muteHttpExceptions: true });

  var responses = fetchAllResilient(requests);

  // Feed API: fonte primaria per i valori correnti. Se non risponde, feed = {} e
  // tutto degrada allo scraping HTML come prima.
  var feed = {};
  try {
    feed = parseApiFeed(responses[keys.length + 4].getContentText());
  } catch (e) {
    out.apiError = erroreBreve('apiError', e);
  }

  out.gps = {};
  keys.forEach(function (k, i) {
    var rows = [], htmlErr = null;
    try {
      rows = parseStation(responses[i].getContentText(), k);
    } catch (e) {
      htmlErr = erroreBreve(k, e);
    }
    var api = feed[STATIONS[k].postaja] || null;
    if (STATIONS[k].lat) out.gps[k] = { lat: STATIONS[k].lat, lon: STATIONS[k].lon };
    else if (api && api.lat) out.gps[k] = { lat: api.lat, lon: api.lon };
    if (api && api.fresca) {
      if (!rows.length) rows = [api.row];                 // HTML rotto: almeno il dato corrente
      else if (api.row.ora > rows[0].ora) rows.unshift(api.row); // API più fresca: in testa
      if (rows.length > MAX_ROWS) rows = rows.slice(0, MAX_ROWS);
    }
    out[k] = rows;
    if (!rows.length) out[k + 'Error'] = htmlErr || 'nessun dato (html+api)';
    else if (htmlErr) out[k + 'HtmlError'] = htmlErr;     // correnti ok (API), storico assente
  });

  try {
    var b = JSON.parse(responses[keys.length].getContentText());
    if (!b || b['return'] === 'error') throw new Error(b && b.message ? b.message : 'risposta non valida');
    out.barcola = b;
  } catch (e) {
    out.barcola = null;
    out.barcolaError = erroreBreve('barcolaError', e);
  }
  try {
    var b10 = barcolaDieciMinuti(JSON.parse(responses[iBarcola10].getContentText()), out.barcola);
    if (b10) { out.barcola = b10; delete out.barcolaError; }
  } catch (e) {
    out.barcola10Error = erroreBreve('barcola10Error', e);                    // resta il dato "current"
  }

  try {
    out.osmer = parseOsmer(responses[keys.length + 1].getContentText());
  } catch (e) {
    out.osmer = [];
    out.osmerError = erroreBreve('osmerError', e);
  }

  try {
    out.piran = parsePiran(responses[keys.length + 2].getContentText());
  } catch (e) {
    out.piran = null;
    out.piranError = erroreBreve('piranError', e);
  }

  try {
    out.meteogrado = parseMeteoGrado(responses[keys.length + 3].getContentText());
  } catch (e) {
    out.meteogrado = null;
    out.meteogradoError = erroreBreve('meteogradoError', e);
  }

  try {
    out.lignanoLive = parseLignanoLive(responses[keys.length + 5].getContentText());
  } catch (e) {
    out.lignanoLive = null;
    out.lignanoLiveError = erroreBreve('lignanoLiveError', e);
  }

  try {
    var rc = responses[keys.length + 6];
    var h = rc.getAllHeaders ? rc.getAllHeaders() : {};
    var lm = h['Last-Modified'] || h['last-modified'] || null;
    var t = lm ? Date.parse(lm) : NaN;
    out.camBarcola = { lastModified: lm, etaMin: isNaN(t) ? null : Math.round((Date.now() - t) / 60000), http: rc.getResponseCode() };
  } catch (e) {
    out.camBarcola = { lastModified: null, etaMin: null, error: erroreBreve('camBarcola', e) };
  }

  try {
    out.cavazzo = parseCavazzo(responses[keys.length + 7].getContentText());
  } catch (e) {
    out.cavazzo = null;
    out.cavazzoError = erroreBreve('cavazzoError', e);
  }

  // stazioni della rete regionale: righe a 15 minuti dall'API della Protezione Civile.
  // Nessun ripiego su altre fonti (vedi PCFVG_STAZIONI). triesteFonte resta per i frontend
  // che la leggono: oggi vale sempre 'pcfvg'.
  out.triesteFonte = 'pcfvg';
  pcKeys.forEach(function (k, j) {
    var st = PCFVG_STAZIONI[k];
    out.gps[k] = { lat: st.lat, lon: st.lon };
    try {
      var tutte = JSON.parse(responses[iPcfvg + j].getContentText()).measures || [];
      var serie = {};
      Object.keys(PCFVG_SENSORI).forEach(function (s) {
        serie[s] = { measures: tutte.filter(function (m) { return m.sensor_id === PCFVG_SENSORI[s]; }) };
      });
      var righe = parsePcfvgRighe(serie, st.righe);   // [] se l'ultimo dato ha più di 90 min
      out[k] = righe;
      if (!righe.length) out[k + 'Error'] = 'nessun dato recente dalla Protezione Civile FVG';
    } catch (e) {
      out[k] = [];
      out[k + 'Error'] = erroreBreve(k, e);
    }
  });

  out.updated = new Date().toISOString();
  return out;
}

/* ---------- fetch resiliente -------------------------------------------------
   UrlFetchApp.fetchAll è ATOMICA: se anche una sola URL è irraggiungibile a
   livello di rete (DNS/connessione/timeout — NON un codice HTTP, quelli li
   assorbe muteHttpExceptions) l'INTERO batch lancia eccezione. Senza protezione
   una sola fonte morta (es. vetercek.com giù) annienta tutta la risposta,
   comprese le fonti sane (Barcola/OSMER/boa). Qui isoliamo il guasto al singolo
   host: le fonti sane rispondono comunque, solo quelle morte restano vuote. */
function fetchAllResilient(requests) {
  try {
    return UrlFetchApp.fetchAll(requests);            // happy path: un'unica batch parallela
  } catch (batchErr) {
    // Quota UrlFetch giornaliera esaurita: NON ha senso ritentare a gruppi (sono TUTTE
    // bloccate) — ritenterebbe solo bruciando altri tentativi e allungando la risposta a
    // ~50s. Fallisco tutto subito e in fretta; il reset quota (mezzanotte PT) ripristina.
    if (/too many times|troppe volte/i.test(String(batchErr))) {
      return requests.map(function () { return errorResponse(String(batchErr)); });
    }
    var out = new Array(requests.length);
    var badHost = hostFromMessage(String(batchErr));  // l'eccezione cita l'URL colpevole
    var retry = [];
    requests.forEach(function (req, i) {
      if (badHost && hostOf(req.url) === badHost) out[i] = errorResponse(String(batchErr));
      else retry.push(i);
    });
    if (retry.length === requests.length) {
      // host non identificabile dal messaggio: degrado per gruppi-host (termina sempre)
      return fetchByHostGroup(requests);
    }
    if (retry.length) {
      try {
        var res = UrlFetchApp.fetchAll(retry.map(function (i) { return requests[i]; }));
        retry.forEach(function (i, j) { out[i] = res[j]; });
      } catch (e2) {                                   // un secondo host è giù
        var rest = fetchByHostGroup(retry.map(function (i) { return requests[i]; }));
        retry.forEach(function (i, j) { out[i] = rest[j]; });
      }
    }
    return out;
  }
}

/* Ritenta ogni host in un batch separato: un host morto fallisce solo il proprio
   gruppo, gli altri rispondono. Le URL di uno stesso host condividono la sorte
   (se l'host è giù sono giù tutte), quindi un solo batch per host. */
function fetchByHostGroup(requests) {
  var out = new Array(requests.length), groups = {};
  requests.forEach(function (req, i) {
    var h = hostOf(req.url);
    (groups[h] = groups[h] || []).push(i);
  });
  Object.keys(groups).forEach(function (h) {
    var idx = groups[h];
    try {
      var res = UrlFetchApp.fetchAll(idx.map(function (i) { return requests[i]; }));
      idx.forEach(function (i, j) { out[i] = res[j]; });
    } catch (groupErr) {
      idx.forEach(function (i) { out[i] = errorResponse(String(groupErr)); });
    }
  });
  return out;
}

function hostOf(url) {
  var m = String(url).match(/^https?:\/\/([^\/]+)/i);
  return m ? m[1].toLowerCase() : String(url);
}
function hostFromMessage(msg) {
  var m = msg.match(/https?:\/\/([^\/\s"')]+)/i);
  return m ? m[1].toLowerCase() : null;
}
/* Risposta-fantoccio per una richiesta fallita: imita l'interfaccia di
   HTTPResponse ma lancia se letta, così i try/catch a valle la trattano come le
   altre fonti rotte (out[k] = [] + ...Error). */
function errorResponse(msg) {
  return {
    getContentText: function () { throw new Error(msg); },
    getResponseCode: function () { return 0; }
  };
}

/* Feed API vetercek (podatki.php): array JSON con l'ultimo rilevamento di ogni
   stazione. Ritorna una mappa short -> { row, fresca, lat, lon } dove row ha lo
   stesso formato delle righe HTML ({ ora, direzione, kt, sunki, temp }, unità già
   in nodi — verificato identico alla tabella /danes/).
   Insidie gestite: 'short' duplicato (es. seca2 compare due volte: tengo il
   rilevamento più recente) e stazioni morte da anni ancora nel feed ('fresca'
   = rilevamento di oggi o ieri, altrimenti il dato non va usato). */
function parseApiFeed(text) {
  var arr = JSON.parse(text);
  if (!Array.isArray(arr) || !arr.length) throw new Error('feed API vuoto');
  var oggi = Utilities.formatDate(new Date(), 'Europe/Rome', 'dd.MM.yyyy');
  var ieri = Utilities.formatDate(new Date(Date.now() - 86400000), 'Europe/Rome', 'dd.MM.yyyy');
  function chiaveTempo(s) { // dd.MM.yyyy HH:mm:ss -> stringa ordinabile
    return String(s.datum || '').split('.').reverse().join('-') + ' ' + (s.cas || '');
  }
  var map = {}, tempi = {};
  arr.forEach(function (s) {
    if (!s || !s.short) return;
    var t = chiaveTempo(s);
    if (tempi[s.short] && tempi[s.short] >= t) return;
    tempi[s.short] = t;
    map[s.short] = {
      fresca: s.datum === oggi || s.datum === ieri,
      lat: parseFloat(s.lat) || 0,
      lon: parseFloat(s.lon) || 0,
      row: {
        ora: campoStazione(String(s.cas || '').slice(0, 5)),
        direzione: campoStazione(s.smer),
        kt: campoStazione(s.veter),
        sunki: campoStazione(s.sunki),
        temp: campoStazione(s.temperatura)
      }
    };
  });
  return map;
}

/* Valori delle centraline che finiscono nelle pagine (21/12/2026, revisione di sicurezza): ore, numeri e sigle
   di direzione. Restano solo lettere, cifre, spazio e . , : + -, al massimo 12 caratteri: un feed manomesso
   o una stazione guasta non può infilare HTML nelle pagine, che in alcuni punti usano innerHTML. */
function campoStazione(v) {
  var s = String(v == null ? '' : v).replace(/[^0-9A-Za-z.,:+\- ]/g, '').trim().slice(0, 12);
  return s || '-';
}

function parseStation(html, label) {
  var tableMatch = html.match(/<table[\s\S]*?<\/table>/);
  if (!tableMatch) throw new Error('Tabella non trovata per ' + label);

  var rows = [];
  var trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
  var tr;
  while ((tr = trRe.exec(tableMatch[0])) !== null && rows.length < MAX_ROWS + 1) {
    var cells = [];
    var tdRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g;
    var td;
    while ((td = tdRe.exec(tr[1])) !== null) {
      cells.push(td[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim());
    }
    rows.push(cells);
  }

  // riga 0 = intestazione (nome stazione, smer, vel, sunki, tmp, ...)
  return rows.slice(1).map(function (c) {
    return {
      ora: campoStazione(c[0]),
      direzione: campoStazione(c[1]),
      kt: campoStazione(c[2]),
      sunki: campoStazione(c[3]),
      temp: campoStazione(c[4])
    };
  });
}

/* Bollettino OSMER FVG: estrae i pannelli oggi/domani/dopodomani con il testo descrittivo */
function parseOsmer(html) {
  var out = [];
  var giorni = { oggi: 1, domani: 1, dopodomani: 1 };
  var re = /panel-heading">([^<]+)<\/div>([\s\S]*?)(?=panel-heading">|$)/g;
  var m;
  while ((m = re.exec(html)) !== null) {
    var titolo = m[1].trim().toLowerCase();
    if (!giorni[titolo]) continue;
    var blocco = m[2];
    var t = blocco.match(/text-justify sipadd">([\s\S]*?)<\/div>/);
    if (!t) continue;
    var dm = blocco.match(/<strong>([^<]+)<\/strong>/);
    out.push({
      giorno: titolo,
      data: dm ? decodeEnt(dm[1].trim()) : '',
      testo: decodeEnt(t[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).trim()
    });
  }
  return out;
}

/* Boa Vida (NIB Pirano): estrae i valori live dal blocco <pre> della pagina.
   Vento e raffica sono in m/s; la conversione in nodi avviene nel frontend. */
function parsePiran(html) {
  function val(re) { var m = html.match(re); return m ? m[1] : null; }
  function num(re) { var v = val(re); return v == null ? null : parseFloat(v); }
  var d = {
    time:     val(/Date and time:<\/b>\s*([\d:\s-]+?)\s*\(/),
    airTemp:  num(/Air:<\/b>[\s\S]*?Temperature:\s*([\d.]+)/),
    wind:     num(/Wind speed:\s*([\d.]+)/),        // m/s
    gust:     num(/Wind gust up to:\s*([\d.]+)/),   // m/s
    dir:      num(/Wind direction:\s*([\d.]+)/),
    seaTemp:  num(/Temperature at the sea surface \(depth 2\.5 m\):\s*([\d.]+)/),
    salinity: num(/Salinity at the sea surface \(depth 2\.5 m\):\s*([\d.]+)/),
    waveH:    num(/Wave height:\s*([\d.]+)/),
    wavePer:  num(/Mean period:\s*([\d.]+)/)
  };
  if (d.wind == null && d.airTemp == null && d.seaTemp == null) {
    throw new Error('Nessun dato boa NIB trovato');
  }
  return d;
}

/* Stazione meteo Grado (meteogrado.kitelifefvg.it): estrae i valori correnti dal
   blocco "Grafici del giorno" (Aria/Mare in °C, pressione hPa, umidità %, marea cm).
   Il °C e il % nella pagina sono entità HTML (&#176; e &#37;). */
function parseMeteoGrado(html) {
  function num(re) {
    var m = html.match(re);
    return m ? parseFloat(m[1].replace(',', '.')) : null;
  }
  var d = {
    aria:      num(/Aria:\s*(-?[\d.,]+)\s*(?:&#176;|°)/i),
    mare:      num(/Mare:\s*(-?[\d.,]+)\s*(?:&#176;|°)/i),
    pressione: num(/PRESSIONE[\s\S]{0,300}?([\d.,]+)\s*hPa/i),
    umidita:   num(/UMIDITA[\s\S]{0,300}?([\d.,]+)\s*(?:&#37;|%)/i),
    marea:     num(/MAREA[\s\S]{0,300}?(-?[\d.,]+)\s*cm/i)
  };
  if (d.aria == null && d.pressione == null && d.marea == null) {
    throw new Error('Nessun dato meteogrado trovato');
  }
  return d;
}

/* Stazione meteo spiaggia di Lignano (lignanosabbiadoro.com/meteo-lignano):
   estrae il vento e i dati principali dal blocco "Meteo Live" (server-rendered).
   In pagina la velocità nautica è già in kt; raffica e medie sono in km/h e le
   convertiamo qui (÷1.852) così il frontend ragiona solo in nodi.
   La pagina usa UTF-8 letterale ("Velocità", "°C"), teniamo comunque &deg; come
   alternativa nei pattern per robustezza. */
function parseLignanoLive(html) {
  function num(re) {
    var m = html.match(re);
    return m ? parseFloat(String(m[1]).replace(',', '.')) : null;
  }
  function txt(re) {
    var m = html.match(re);
    return m ? m[1].replace(/\s+/g, ' ').trim() : null;
  }
  function kmhToKt(v) { return v == null ? null : Math.round(v / 1.852 * 10) / 10; }

  var dirM = html.match(/Direzione:\s*<\/td>\s*<td>\s*<strong>\s*([\d.,]+)\s*(?:&deg;|°)\s*([A-Z]{1,3})/);
  var d = {
    // "Dati: 24 Luglio 2026 - 16:29:10" → ora HH:MM (ora locale della stazione)
    ora:        txt(/Dati:\s*[\s\S]{0,60}?-\s*(\d{1,2}:\d{2}):\d{2}/),
    kt:         num(/Velocit\S+ nautica:\s*<\/td>\s*<td>\s*<strong>\s*([\d.,]+)\s*Kts/i),
    sunki:      kmhToKt(num(/Raffica:\s*<\/td>\s*<td>\s*<strong>\s*([\d.,]+)\s*Km\/h/i)),
    direzione:  dirM ? dirM[2] : null,                    // cardinale, es. "N"
    dirGradi:   dirM ? parseFloat(dirM[1]) : null,        // gradi precisi, es. 1
    mediaKt:    kmhToKt(num(/Velocit\S+ media:\s*<\/td>\s*<td[^>]*>\s*([\d.,]+)\s*Km\/h/i)),
    mediaOraKt: kmhToKt(num(/Velocit\S+ media oraria:\s*<\/td>\s*<td[^>]*>\s*([\d.,]+)\s*Km\/h/i)),
    situazione: txt(/Situazione venti:\s*<\/td>\s*<td>\s*<strong>\s*([^<]+?)\s*<\/strong>/),
    aria:       num(/Temperatura:\s*<\/td>\s*<td>\s*<strong>\s*(-?[\d.,]+)\s*(?:&deg;|°)C/),
    mare:       num(/alt="Temperatura mare"[^>]*>\s*(-?[\d.,]+)\s*(?:&deg;|°)C/),
    umidita:    num(/Umidit\S+:\s*<\/td>\s*<td>\s*([\d.,]+)\s*(?:&#37;|%)/),
    pressione:  num(/Barometro:\s*<\/td>\s*<td>\s*([\d.,]+)\s*hPa/i)
  };
  if (d.kt == null && d.sunki == null) {
    throw new Error('Nessun dato vento lignanosabbiadoro trovato');
  }
  return d;
}

/* Lago di Cavazzo (boranucleare.it, updater.php del blocco current): JSON con i
   valori correnti. W=vento (kt), G=raffica (kt), B=direzione (°), T=temperatura,
   H=umidità, P=pressione (mmHg -> qui convertita in hPa), Timestamp=HH:MM:SS,
   DateTime=epoch in secondi, offline=1 se la stazione non trasmette.
   I "--" del sito diventano null. */
function parseCavazzo(text) {
  var j = JSON.parse(text);
  if (!j || typeof j !== 'object') throw new Error('JSON cavazzo non valido');
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
  var p = num(j.P);
  var d = {
    kt: num(j.W),
    sunki: num(j.G),
    dirGradi: num(j.B),
    temp: num(j.T),
    umidita: num(j.H),
    pressione: p == null ? null : Math.round(p * 1.33322 * 10) / 10,
    ora: String(j.Timestamp || '').slice(0, 5),
    epoch: Number(j.DateTime) || null,
    offline: Number(j.offline) || 0
  };
  if (d.kt == null && d.sunki == null) throw new Error('nessun dato vento cavazzo');
  return d;
}

/* Serie PC FVG ({ dir, vel, raffica, temp } -> risposta API { measures:[{dt,value}] })
   in righe formato vetercek, dalla più recente: { ora, direzione, kt, sunki, temp }.
   dt è UTC ("2026-09-29 13:30:00"); ora in ora locale. Velocità m/s -> nodi. */
var CARDINALI_16 = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
function parsePcfvgRighe(serie, max) {
  var perDt = {};
  Object.keys(serie).forEach(function (s) {
    var m = (serie[s] && serie[s].measures) || [];
    m.forEach(function (x) {
      if (!x || !x.dt || typeof x.value !== 'number') return;
      (perDt[x.dt] = perDt[x.dt] || {})[s] = x.value;
    });
  });
  var dts = Object.keys(perDt).filter(function (dt) { return perDt[dt].vel != null; }).sort().reverse();
  if (!dts.length) return [];
  function quando(dt) { return new Date(String(dt).trim().replace(' ', 'T') + 'Z'); }
  var ultimo = quando(dts[0]);
  if (isNaN(ultimo) || Date.now() - ultimo.getTime() > 90 * 60000) return [];
  function kt(v) { return v == null ? '-' : (Math.round(v * 1.94384 * 10) / 10).toFixed(1); }
  return dts.slice(0, max).map(function (dt) {
    var v = perDt[dt];
    return {
      ora: Utilities.formatDate(quando(dt), 'Europe/Rome', 'HH:mm'),
      direzione: v.dir == null ? '-' : CARDINALI_16[Math.round(((v.dir % 360) + 360) % 360 / 22.5) % 16],
      kt: kt(v.vel),
      sunki: kt(v.raffica),
      temp: v.temp == null ? '-' : (Math.round(v.temp * 10) / 10).toFixed(1)
    };
  });
}

function decodeEnt(s) {
  return s
    .replace(/&agrave;/g, 'à').replace(/&egrave;/g, 'è').replace(/&eacute;/g, 'é')
    .replace(/&igrave;/g, 'ì').replace(/&ograve;/g, 'ò').replace(/&ugrave;/g, 'ù')
    .replace(/&ccedil;/g, 'ç').replace(/&deg;/g, '°').replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

/** Test manuale dall'editor */
function test() {
  Logger.log(doGet().getContent());
}
