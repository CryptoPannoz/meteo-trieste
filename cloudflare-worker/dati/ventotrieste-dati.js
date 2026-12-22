/**
 * ventotrieste-dati — Cloudflare Worker (set 2026)
 *
 * Perché esiste: il proxy Apps Script prepara il payload ogni 5 minuti ma lo SERVE
 * male: anche a cache pronta risponde in 2-18 secondi e a volte con una pagina HTML 404
 * dopo 11-39 secondi (misurato il 29 set 2026). Per chi apre la pagina o preme
 * "Aggiorna" voleva dire guardare dati vecchi per decine di secondi.
 *
 * Come funziona:
 *  - cron ogni minuto: legge il payload dal proxy Apps Script (richieste a staffetta,
 *    come /dati-live.js) e, se è più recente di quello salvato, lo scrive in KV.
 *    Scrive solo quando cambia (~288 volte al giorno, il piano gratuito ne concede 1000).
 *    Ai minuti multipli di 5 lo chiede con ?riscalda=1: è questo cron, dal 22 ott 2026, a
 *    far ricostruire il payload al proxy (prima lo faceva il trigger Apps Script
 *    riscaldaCache, che ogni tanto falliva dentro Google e mandava mail di "failure").
 *    Negli altri minuti il proxy serve la sua copia in cache: nessuna lettura in più su
 *    vetercek (accordo con Jaka: mai sotto i 5 minuti).
 *  - GET /: risponde con il payload da KV in pochi millisecondi (misurato 0,13-0,22s).
 *    NB: Barcola NON si può rileggere da qui: Windguru risponde 403 "forbidden" alle
 *    richieste che partono da Cloudflare (provato 29 set 2026 con vari Referer/UA).
 *    Resta quella del proxy Apps Script, aggiornata ogni 5 minuti.
 *  - GET /?diag=1: età del payload salvato.
 *  - GET /registro?giorno=YYYY-MM-DD: registro del vento dalle 6 alle 19, un valore ogni
 *    15 minuti per centralina più la media sul campo di regata (vedi "REGISTRO" sotto).
 *  - GET /riepilogo: media di ogni giornata dal 1° settembre 2026, per il riepilogo dei
 *    giorni ventosi sopra la tabella del registro (vedi "RIEPILOGO" sotto).
 *  - GET /backup: quanti giorni sono già copiati nel database Neon (vedi "BACKUP" sotto).
 *  - GET /osmer?l=it|en|de|sl: previsioni ARPA FVG – OSMER per la costa, tre giorni da domani
 *    (vedi osmer.js). Le usa «I prossimi giorni» di /quanta-bora/.
 *
 * Il frontend (/dati-live.js) usa questo Worker per primo e torna al proxy Apps Script
 * se il Worker non risponde o ha un payload vecchio: il sito non dipende da Cloudflare.
 *
 * Deploy: dalla cartella cloudflare-worker/dati →  npx wrangler deploy
 */

import { osmer, LINGUE_OSMER } from './osmer.js';

const PROXY = 'https://script.google.com/macros/s/AKfycbxev3jcFdaCa1MM8lAx56sMBWYCkoUprA7C3Q_uGyCxNEYEjgKF6P3BiDaadr4zvUTpPg/exec';
const CHIAVE = 'payload';
const PARTENZE_MS = [0, 3000, 7000];
const TIMEOUT_MS = 40000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

function valido(d) {
  return !!(d && typeof d === 'object' && !d.fatal && d.updated && !isNaN(Date.parse(d.updated)));
}

/* Dal proxy Apps Script: fino a 3 richieste sfalsate, vince la prima JSON valida.
   query: parametri in più (es. "storicoBarcola=2026-10-11"); ok: validatore della risposta. */
function leggiProxy(query, ok) {
  const buono = ok || valido;
  return new Promise((resolve, reject) => {
    const controlli = [], timer = [];
    let finito = false, falliti = 0, partiti = 0, ultimoErr = null;
    const chiudi = () => {
      finito = true;
      timer.forEach(clearTimeout);
      controlli.forEach(c => { try { c.abort(); } catch (e) {} });
    };
    const parti = () => {
      if (finito || partiti >= PARTENZE_MS.length) return;
      partiti++;
      const ac = new AbortController();
      controlli.push(ac);
      fetch(PROXY + '?' + (query ? query + '&' : '') + 'ts=' + Date.now() + '-cf' + partiti, { signal: ac.signal, redirect: 'follow' })
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(d => {
          if (!buono(d)) throw new Error((d && (d.fatal || d.errore)) || 'risposta non valida');
          if (finito) return;
          chiudi();
          resolve(d);
        })
        .catch(err => {
          if (finito) return;
          ultimoErr = err;
          if (++falliti >= PARTENZE_MS.length) { chiudi(); reject(err); return; }
          parti();
        });
    };
    PARTENZE_MS.forEach((ms, i) => { if (i === 0) parti(); else timer.push(setTimeout(parti, ms)); });
    timer.push(setTimeout(() => { if (!finito) { chiudi(); reject(ultimoErr || new Error('timeout')); } }, TIMEOUT_MS));
  });
}

/* cron: copia il payload in KV se è più recente di quello salvato; quando cambia,
   aggiorna anche la registrazione di Monte Grisa e, tra le 6 e le 19:30, il registro di oggi.
   riscalda: chiede al proxy di ricostruire il payload (vedi riscalda in apps-script/Code.js) */
async function aggiorna(env, riscalda) {
  const d = await leggiProxy(riscalda ? 'riscalda=1' : '');
  const salvato = await env.DATI.getWithMetadata(CHIAVE, { type: 'text' });
  const prima = salvato && salvato.metadata ? Date.parse(salvato.metadata.updated) : 0;
  if (Date.parse(d.updated) <= prima) return 'invariato';
  await env.DATI.put(CHIAVE, JSON.stringify(d), { metadata: { updated: d.updated, salvato: new Date().toISOString() } });
  try { await registraGrisa(env, d); } catch (e) { console.warn('grisa: ' + e); }
  const ora = roma(Date.now());
  if (ora.hhmm >= REG_CRON_DA && ora.hhmm <= REG_CRON_A) {
    try { await salvaRegistro(env, await costruisciRegistro(env, ora.giorno)); } catch (e) { console.warn('registro: ' + e); }
  }
  return 'scritto ' + d.updated;
}

/* ============================ REGISTRO DEL VENTO 6-19 ============================
   Richiesto dall'organizzazione della Barcolana (30 set 2026): per ogni giorno un valore
   ogni 15 minuti per ciascuna centralina, più la media sul campo di regata. Prima dalle 8
   alle 18; dal 2 ott 2026 dalle 6 alle 19 (Alberto), REG_VERSIONE 2: i registri salvati con
   la finestra vecchia si rifanno da soli (la pagina Barcolana mostra comunque solo 8-18).
   Ogni casella = i 15 minuti che finiscono a quell'ora: vento medio, raffica
   massima e direzione media (nodi, gradi di provenienza).

   Da dove arriva lo storico:
    - Barcola: Windguru, medie a 5 minuti, via proxy Apps Script (?storicoBarcola=),
      perché Windguru respinge Cloudflare. Windguru tiene solo le ultime 2 settimane
      (provato il 2 ott 2026: c'era dal 18 settembre): oltre BARCOLA_GIORNI non si chiede,
      la colonna resta vuota e la media sul campo si fa con le altre tre.
    - Trieste molo, Muggia, boa Paloma: Protezione Civile FVG (stazioni 212, 500, 574),
      già a 15 minuti, per qualsiasi giorno. Sensori 5 direzione, 6 velocità, 7 raffica.
    - Monte Grisa: vetercek dà solo l'ultimo dato, quindi la registriamo noi dal payload
      (registraGrisa, chiave KV "grisa:<giorno>"): esiste solo dal 30 set 2026.
    - Boa Mambo: OGS, un dato all'ora, pubblicato con 1-2 ore di ritardo.
    - Spinta della Bora (Maribor − Trieste): Open-Meteo, un valore all'ora su 24 ore (spintaGiorni).
   Media sul campo: stessa formula della pagina (stimaVento al centro del percorso): media
   pesata 1/d² delle centraline a mare (Barcola, Trieste molo, Muggia, Paloma).

   Conservazione: "registro:<giorno>" in KV. Oggi si ricalcola ogni 5 minuti dal cron
   (6-19:30); un giorno passato si calcola alla prima richiesta e resta salvato.
   Scritture KV al giorno (contate il 22 dic 2026): 288 payload + 158 Monte Grisa + 163 registro + 1-2 riepilogo
   = ~610, uguali con pochi o tanti visitatori. Nello stesso conto da 1000 dell'account ci sono anche
   ventotrieste-api (cron ogni 5 minuti, scrive solo se cambia: 100-200) e ventotrieste-previsioni (20-40). */
const REG_PRIMA = 6 * 60, REG_ULTIMA = 19 * 60, REG_PASSO = 15;
const REG_VERSIONE = 3;                                  // 1 = 8-18, 2 = 6-19, 3 = + meteo del giorno
const REG_CRON_DA = '05:55', REG_CRON_A = '19:30';       // quando il cron tiene fresco il registro di oggi
const BARCOLA_GIORNI = 14;
const MS_IN_KT = 1.94384;
const PCFVG = 'https://monitor.protezionecivile.fvg.it/api/stations/';
const CAMPO = { lat: 45.662, lon: 13.705 };
const REG_STAZIONI = [
  { id: 'barcola',    nome: 'Barcola',      lat: 45.680,    lon: 13.754,    campo: true,  fonte: 'Windguru' },
  { id: 'trieste',    nome: 'Trieste molo', lat: 45.636806, lon: 13.750556, campo: true,  fonte: 'Protezione Civile della Regione Friuli Venezia Giulia (CC BY 4.0)', pc: 212 },
  { id: 'muggia',     nome: 'Muggia',       lat: 45.602,    lon: 13.768,    campo: true,  fonte: 'Protezione Civile della Regione Friuli Venezia Giulia (CC BY 4.0)', pc: 500 },
  { id: 'paloma',     nome: 'Boa Paloma',   lat: 45.619,    lon: 13.565,    campo: true,  fonte: 'Protezione Civile della Regione Friuli Venezia Giulia (CC BY 4.0)', pc: 574 },
  { id: 'monteGrisa', nome: 'Monte Grisa',  campo: false, fonte: 'Vetercek' },
  { id: 'mambo',      nome: 'Boa Mambo',    campo: false, fonte: 'OGS', oraria: true },
];
const CARDINALI = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5,
  SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };

/* ---- orari: tutto il registro è in ora locale di Trieste ---- */
const fmtRoma = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
function roma(ms) {
  const p = {};
  fmtRoma.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  const h = p.hour === '24' ? '00' : p.hour;
  return { giorno: p.year + '-' + p.month + '-' + p.day, hhmm: h + ':' + p.minute, min: Number(h) * 60 + Number(p.minute) };
}
function romaInUtc(giorno, min) {           // giorno + minuti dalla mezzanotte locale -> ms UTC
  const [y, m, d] = giorno.split('-').map(Number);
  const prova = Date.UTC(y, m - 1, d, 0, min);
  const r = roma(prova), [ry, rm, rd] = r.giorno.split('-').map(Number);
  return prova - (Date.UTC(ry, rm - 1, rd, 0, r.min) - prova);
}
const hhmm = min => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
const giornoValido = g => /^\d{4}-\d{2}-\d{2}$/.test(g) && !isNaN(Date.parse(g + 'T12:00:00Z')) && g >= '2020-01-01';
const sposta = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const r1 = v => Math.round(v * 10) / 10;

/* campioni [{ min, kt, raffica, deg }] -> una casella per quarto d'ora:
   [vento medio, raffica massima, direzione media] dei 15 minuti che finiscono a quell'ora */
function inQuarti(campioni) {
  const out = [];
  for (let fine = REG_PRIMA; fine <= REG_ULTIMA; fine += REG_PASSO) {
    const c = campioni.filter(x => x.min > fine - REG_PASSO && x.min <= fine && typeof x.kt === 'number' && !isNaN(x.kt));
    if (!c.length) { out.push(null); continue; }
    let sk = 0, g = null, sx = 0, sy = 0;
    c.forEach(x => {
      sk += x.kt;
      if (typeof x.raffica === 'number' && !isNaN(x.raffica)) g = g == null ? x.raffica : Math.max(g, x.raffica);
      if (typeof x.deg === 'number' && !isNaN(x.deg)) { const w = Math.max(x.kt, .5); sx += w * Math.sin(x.deg * Math.PI / 180); sy += w * Math.cos(x.deg * Math.PI / 180); }
    });
    out.push([r1(sk / c.length), g == null ? null : r1(g), (sx || sy) ? Math.round((Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360) : null]);
  }
  return out;
}

async function getJson(url, ms) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms || 15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

/* Barcola: campioni Windguru a 5 minuti. 0/0 = anemometro fermo (come sul sito), si salta. */
async function campioniBarcola(giorno) {
  const j = await leggiProxy('storicoBarcola=' + giorno, d => d && Array.isArray(d.unixtime));
  const out = [];
  j.unixtime.forEach((u, i) => {
    const t = roma(u * 1000), avg = Number(j.wind_avg[i]), max = Number(j.wind_max[i]);
    if (t.giorno !== giorno || isNaN(avg) || (avg === 0 && !(max > 0))) return;
    out.push({ min: t.min, kt: avg, raffica: isNaN(max) ? null : max, deg: typeof j.wind_direction[i] === 'number' ? j.wind_direction[i] : null });
  });
  return out;
}

/* Protezione Civile FVG: una richiesta per sensore, orari UTC, velocità in m/s */
async function campioniPcfvg(stazione, giorno) {
  const fmt = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
  const q = '&from=' + encodeURIComponent(fmt(romaInUtc(giorno, REG_PRIMA - REG_PASSO))) + '&to=' + encodeURIComponent(fmt(romaInUtc(giorno, REG_ULTIMA)));
  const [vel, raf, dir] = await Promise.all([6, 7, 5].map(s => getJson(PCFVG + stazione + '/measures?sensor_id=' + s + q)));
  const per = {};
  [['kt', vel, MS_IN_KT], ['raffica', raf, MS_IN_KT], ['deg', dir, 1]].forEach(([k, j, f]) => {
    (j.measures || []).forEach(m => { if (typeof m.value === 'number') (per[m.dt] = per[m.dt] || {})[k] = m.value * f; });
  });
  return Object.keys(per).map(dt => {
    const t = roma(Date.parse(dt.replace(' ', 'T') + 'Z'));
    return t.giorno === giorno ? Object.assign({ min: t.min }, per[dt]) : null;
  }).filter(Boolean);
}

/* Meteo del giorno (2 ott 2026, "c'era sole o pioggia?"): dalla stazione di Trieste molo della
   Protezione Civile FVG (212, la stessa del vento, CC BY 4.0), nella finestra del registro.
   Pioggia = somma del sensore 1 (mm ogni 15 minuti). Sole = energia della radiazione globale
   misurata (sensore 18, W/m²) diviso quella a cielo sereno dello stesso momento (modello di
   Haurwitz, 1098·cos z·e^(-0.057/cos z)), solo con il sole sopra ~6° (cos z > 0.1).
   tipo: pioggia se ≥ 1 mm, altrimenti sole ≥ METEO_SOLE, variabile ≥ METEO_VARIABILE, nuvoloso. */
const METEO_STAZIONE = { id: 212, lat: 45.649981, lon: 13.752239 };
const METEO_PIOGGIA = 1, METEO_SOLE = 0.7, METEO_VARIABILE = 0.45;
function cosZenit(ms, lat, lon) {
  const d = new Date(ms), anno = d.getUTCFullYear();
  const n = (Date.UTC(anno, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(anno, 0, 0)) / 864e5;
  const g = 2 * Math.PI / 365 * (n - 1 + (d.getUTCHours() - 12) / 24);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const ha = ((d.getUTCHours() * 60 + d.getUTCMinutes() + eqt + 4 * lon) / 4 - 180) * Math.PI / 180;
  const fi = lat * Math.PI / 180;
  return Math.sin(fi) * Math.sin(decl) + Math.cos(fi) * Math.cos(decl) * Math.cos(ha);
}
async function meteoGiorno(giorno) {
  const fmt = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
  const q = '&from=' + encodeURIComponent(fmt(romaInUtc(giorno, REG_PRIMA - REG_PASSO))) + '&to=' + encodeURIComponent(fmt(romaInUtc(giorno, REG_ULTIMA)));
  const [rr, rg] = await Promise.all([1, 18].map(s => getJson(PCFVG + METEO_STAZIONE.id + '/measures?sensor_id=' + s + q)));
  let pioggia = 0, nPioggia = 0, misurata = 0, serena = 0;
  (rr.measures || []).forEach(m => { if (typeof m.value === 'number' && m.value >= 0) { pioggia += m.value; nPioggia++; } });
  (rg.measures || []).forEach(m => {
    if (typeof m.value !== 'number') return;
    const t = Date.parse(m.dt.replace(' ', 'T') + 'Z') - 7.5 * 60000;        // centro dei 15 minuti
    const cz = cosZenit(t, METEO_STAZIONE.lat, METEO_STAZIONE.lon);
    if (cz <= 0.1) return;
    misurata += Math.max(m.value, 0);
    serena += 1098 * cz * Math.exp(-0.057 / cz);
  });
  const sole = serena ? Math.round(misurata / serena * 100) / 100 : null;
  if (!nPioggia && sole == null) return null;
  const tipo = pioggia >= METEO_PIOGGIA ? 'pioggia' : sole == null ? null :
    sole >= METEO_SOLE ? 'sole' : sole >= METEO_VARIABILE ? 'variabile' : 'nuvoloso';
  return { tipo, pioggia: r1(pioggia), sole };
}

/* Spinta della Bora del giorno (21 ott 2026, Alberto: "registra anche il delta di pressione del
   diagramma della Bora, da ora in poi"): Maribor − Trieste, pressione al livello del mare, la stessa
   grandezza del box della home (spinta-bora.js, Open-Meteo: stima di modello, non misura di stazione).
   Un valore all'ora su tutte le 24 ore (ore[h] = alle h:00), perché la bora che parte di notte conta
   per la mattina dopo; tengo anche le due pressioni, utili per leggere scirocco e perturbazioni.
   Oggi: API di previsione, la stessa del box, solo le ore già passate e parziale = true. Giorno
   chiuso: archivio Open-Meteo (historical-forecast), che non ha buchi dal 1° settembre (l'API di
   previsione sì) e resta lo stesso nel tempo; può scostarsi di qualche decimo da quello che il box
   mostrava in diretta. Lo storico quindi si ricostruisce anche all'indietro, una richiesta per
   qualsiasi intervallo di giorni. */
const SPINTA_LAT = '46.5547,45.6495', SPINTA_LON = '15.6459,13.7768';      // Maribor, Trieste: come spinta-bora.js
const SPINTA_FONTE = 'Open-Meteo, pressione al livello del mare Maribor − Trieste (stima di modello)';
async function spintaGiorni(da, a) {
  const adesso = roma(Date.now());
  const base = a >= adesso.giorno ? 'https://api.open-meteo.com/v1/forecast' : 'https://historical-forecast-api.open-meteo.com/v1/forecast';
  const j = await getJson(base + '?latitude=' + SPINTA_LAT + '&longitude=' + SPINTA_LON +
    '&hourly=pressure_msl&timezone=Europe%2FRome&start_date=' + da + '&end_date=' + a, 20000);
  if (!Array.isArray(j) || j.length < 2) throw new Error('risposta inattesa');
  const mb = j[0].hourly, ts = j[1].hourly, out = {};
  mb.time.forEach((t, i) => {
    const g = t.slice(0, 10), h = Number(t.slice(11, 13));
    const x = out[g] = out[g] || { fonte: SPINTA_FONTE, ore: Array(24).fill(null), maribor: Array(24).fill(null), trieste: Array(24).fill(null) };
    if (g > adesso.giorno || (g === adesso.giorno && h * 60 > adesso.min)) { x.parziale = true; return; }   // sarebbe previsione
    const p = mb.pressure_msl[i], q = ts.pressure_msl[i];
    if (typeof p !== 'number' || typeof q !== 'number') return;
    x.ore[h] = r1(p - q); x.maribor[h] = r1(p); x.trieste[h] = r1(q);
  });
  Object.keys(out).forEach(g => { if (!out[g].ore.some(v => v != null)) delete out[g]; });
  return out;
}
// registri salvati prima del 21 ott 2026, o chiusi in serata con le ultime ore ancora da venire
const spintaCompleta = reg => !!(reg.spinta && !reg.spinta.parziale);

async function campioniMambo(giorno) {
  const da = new Date(romaInUtc(giorno, REG_PRIMA - REG_PASSO)).toISOString(), a = new Date(romaInUtc(giorno, REG_ULTIMA)).toISOString();
  const url = 'https://nodc.ogs.it/erddap/tabledap/MAMBO1_TS.json?' + encodeURIComponent('time,WSPD,GSPD,WDIR') +
    '&' + encodeURIComponent('time>=' + da) + '&' + encodeURIComponent('time<=' + a) + '&' + encodeURIComponent('WSPD!=NaN');
  let j;
  try { j = await getJson(url, 20000); }
  catch (e) { if (/HTTP 404/.test(String(e))) return []; throw e; }   // ERDDAP: 404 = nessuna riga
  return j.table.rows.map(r => {
    const t = roma(Date.parse(r[0]));
    return t.giorno === giorno ? { min: t.min, kt: r[1] * MS_IN_KT, raffica: r[2] == null ? null : r[2] * MS_IN_KT, deg: typeof r[3] === 'number' ? r[3] : null } : null;
  }).filter(Boolean);
}

/* Monte Grisa: a ogni payload nuovo salvo le righe di oggi (finestra del registro) */
async function registraGrisa(env, payload) {
  const righe = Array.isArray(payload.monteGrisa) ? payload.monteGrisa : [];
  const adesso = roma(Date.now());
  const chiave = 'grisa:' + adesso.giorno;
  const nuove = {};
  righe.forEach(r => {
    const m = String(r.ora || '').match(/^(\d{1,2}):(\d{2})/), kt = parseFloat(r.kt);
    if (!m || isNaN(kt)) return;
    const min = Number(m[1]) * 60 + Number(m[2]);
    // solo oggi (un orario "nel futuro" è di ieri) e solo la finestra del registro
    if (min > adesso.min + 5 || min <= REG_PRIMA - REG_PASSO || min > REG_ULTIMA) return;
    const deg = CARDINALI[String(r.direzione || '').toUpperCase().trim()];
    const raf = parseFloat(r.sunki);
    nuove[hhmm(min)] = [kt, isNaN(raf) ? null : raf, deg === undefined ? null : deg];
  });
  if (!Object.keys(nuove).length) return;
  const salvate = (await env.DATI.get(chiave, { type: 'json' })) || {};
  let cambiato = false;
  Object.keys(nuove).forEach(k => { if (!salvate[k]) { salvate[k] = nuove[k]; cambiato = true; } });
  if (cambiato) await env.DATI.put(chiave, JSON.stringify(salvate));
}
async function campioniGrisa(env, giorno) {
  const salvate = (await env.DATI.get('grisa:' + giorno, { type: 'json' })) || {};
  return Object.keys(salvate).map(k => {
    const [h, m] = k.split(':').map(Number), v = salvate[k];
    return { min: h * 60 + m, kt: v[0], raffica: v[1], deg: v[2] };
  });
}

function distNm(a, b) {
  const dy = (b.lat - a.lat) * 60, dx = (b.lon - a.lon) * 60 * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180);
  return Math.hypot(dx, dy);
}
/* media sul campo di regata per ogni quarto d'ora: come stimaVento() della pagina */
function mediaCampo(serie) {
  const mare = REG_STAZIONI.filter(s => s.campo).map(s => ({ dati: serie[s.id], w: 1 / Math.pow(Math.max(distNm(CAMPO, s), 0.4), 2) }));
  const n = (REG_ULTIMA - REG_PRIMA) / REG_PASSO + 1, out = [];
  for (let i = 0; i < n; i++) {
    let sw = 0, sk = 0, sg = 0, sgw = 0, sx = 0, sy = 0;
    mare.forEach(s => {
      const v = s.dati && s.dati[i];
      if (!v) return;
      sw += s.w; sk += s.w * v[0];
      if (v[1] != null) { sg += s.w * v[1]; sgw += s.w; }
      if (v[2] != null) { const wv = s.w * Math.max(v[0], 1); sx += wv * Math.sin(v[2] * Math.PI / 180); sy += wv * Math.cos(v[2] * Math.PI / 180); }
    });
    out.push(sw ? [r1(sk / sw), sgw ? r1(sg / sgw) : null, (sx || sy) ? Math.round((Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360) : null] : null);
  }
  return out;
}

async function costruisciRegistro(env, giorno) {
  const adesso = roma(Date.now());
  const slot = [];
  for (let m = REG_PRIMA; m <= REG_ULTIMA; m += REG_PASSO) slot.push(hhmm(m));
  const errori = {};
  const prova = (id, p) => p.catch(e => { console.warn('registro ' + giorno + ', ' + id + ': ' + e); errori[id] = 'fonte non disponibile'; return []; });   // il dettaglio solo nei log
  const vuoto = giorno > adesso.giorno;
  const giorniFa = (Date.parse(adesso.giorno + 'T12:00:00Z') - Date.parse(giorno + 'T12:00:00Z')) / 864e5;
  const senzaBarcola = giorniFa > BARCOLA_GIORNI;       // Windguru non ce l'ha più: non è un errore
  const campioni = vuoto ? [] : await Promise.all(REG_STAZIONI.map(s =>
    s.id === 'barcola' ? (senzaBarcola ? [] : prova(s.id, campioniBarcola(giorno))) :
    s.pc ? prova(s.id, campioniPcfvg(s.pc, giorno)) :
    s.id === 'mambo' ? prova(s.id, campioniMambo(giorno)) :
    prova(s.id, campioniGrisa(env, giorno))));
  const serie = {};
  REG_STAZIONI.forEach((s, i) => { serie[s.id] = vuoto ? slot.map(() => null) : inQuarti(campioni[i]); });
  // la spinta che manca non è un errore del registro (non lo lascia incompleto): si aggiunge dopo
  const [meteo, spinta] = vuoto ? [null, null] : await Promise.all([
    meteoGiorno(giorno).catch(e => { console.warn('meteo ' + giorno + ': ' + e); errori.meteo = 'fonte non disponibile'; return null; }),
    spintaGiorni(giorno, giorno).then(sp => sp[giorno] || null).catch(e => { console.warn('spinta: ' + e); return null; }),
  ]);
  // giorno chiuso: dopo le 21:30 (Mambo arriva in ritardo) o un giorno passato, e senza fonti in errore
  const chiuso = giorno < adesso.giorno || (giorno === adesso.giorno && adesso.hhmm >= '21:30');
  return {
    giorno, versione: REG_VERSIONE, passo: REG_PASSO, fuso: 'Europe/Rome', slot,
    serie: [{ id: 'campo', nome: 'Campo di regata', fonte: 'media pesata delle centraline a mare', dati: mediaCampo(serie) }]
      .concat(REG_STAZIONI.map(s => ({ id: s.id, nome: s.nome, fonte: s.fonte, oraria: !!s.oraria, dati: serie[s.id] }))),
    errori: Object.keys(errori).length ? errori : undefined,
    senza: senzaBarcola ? ['barcola'] : undefined,
    meteo: meteo || undefined,
    spinta: spinta || undefined,
    completo: chiuso && !Object.keys(errori).length,
    aggiornato: new Date().toISOString(),
  };
}
async function salvaRegistro(env, reg) {
  await env.DATI.put('registro:' + reg.giorno, JSON.stringify(reg), { metadata: { aggiornato: reg.aggiornato, completo: reg.completo } });
}
/* registro di un giorno: da KV se definitivo o abbastanza fresco, altrimenti ricalcolato.
   Scritture nel KV (21 dic 2026, revisione di sicurezza): /registro è pubblico e ogni giorno mai visto
   costava una scrittura, quindi chiunque, chiedendo centinaia di date diverse, finiva le ~1000 scritture
   al giorno del piano gratuito (payload fermo, campioni di Monte Grisa persi). Adesso:
   - al massimo REG_NUOVI_AL_GIORNO giorni passati nuovi al giorno; oltre, «riprova domani»;
   - un giorno salvato più vecchio di 2 settimane non si ricostruisce più (Windguru non ridà Barcola). */
const REG_NUOVI_AL_GIORNO = 60;
async function registro(env, ctx, giorno) {
  const adesso = roma(Date.now());
  if (giorno > adesso.giorno) return costruisciRegistro(env, giorno);        // futuro: vuoto, non si salva
  const salvato = await env.DATI.get('registro:' + giorno, { type: 'json', cacheTtl: 60 });
  if (!salvato && giorno < sposta(adesso.giorno, -1)) {
    const k = 'lim:registro-nuovi:' + adesso.giorno;
    const n = parseInt((await env.DATI.get(k)) || '0', 10);
    if (n >= REG_NUOVI_AL_GIORNO) throw new Error('troppi giorni nuovi oggi');
    ctx.waitUntil(env.DATI.put(k, String(n + 1), { expirationTtl: 90000 }));
  }
  if (salvato && salvato.versione === REG_VERSIONE) {
    const eta = (Date.now() - Date.parse(salvato.aggiornato)) / 60000;
    // oggi nella finestra del cron lo tiene fresco il cron; fuori da lì (o giorno con fonti in errore) si ricalcola ogni 30 min;
    // oltre le 2 settimane mai: ricostruito perderebbe Barcola
    const vecchio = giorno < sposta(adesso.giorno, -14);
    const max = (salvato.completo || vecchio) ? Infinity : (giorno === adesso.giorno && adesso.hhmm >= REG_CRON_DA && adesso.hhmm <= REG_CRON_A) ? 7 : 30;
    if (eta <= max) {
      // giorno passato senza la spinta intera: la aggiungo senza ricostruire il vento
      // (ricostruito oltre le 2 settimane perderebbe Barcola)
      if (giorno < adesso.giorno && !spintaCompleta(salvato)) {
        const sp = await spintaGiorni(giorno, giorno).catch(() => ({}));
        if (sp[giorno]) { salvato.spinta = sp[giorno]; ctx.waitUntil(salvaRegistro(env, salvato)); }
      }
      return salvato;
    }
  }
  try {
    const reg = await costruisciRegistro(env, giorno);
    ctx.waitUntil(salvaRegistro(env, reg));
    return reg;
  } catch (e) {
    if (salvato) return salvato;
    throw e;
  }
}

/* ===================== RIEPILOGO: GIORNATE SURFABILI =====================
   Richiesto da Alberto (2 ott 2026): sopra la tabella del registro un grafico giorno per
   giorno con media e raffica massima, e il conto delle giornate surfabili del mese.
   Giornata surfabile = la media sul campo (la prima colonna del registro) sopra i 12 nodi
   (15 fino al 2 ott sera) per almeno 4 ore (6 fino al 2 ott sera) dei quarti d'ora 6-19. Le ore le applica la pagina (registro-vento.js),
   qui solo i numeri.

   KV "riepilogo" = { giorni: { "YYYY-MM-DD": { v, n, m, r, rs, q, d, sb, p } } }
     v = REG_VERSIONE con cui è stato fatto (diverso = si rifà),
     n = quarti d'ora con un dato (su 53), m = media della giornata (nodi, 1 decimale),
     r = raffica massima della giornata: il picco più alto delle centraline a mare (nodi),
     rs = la centralina dove l'ha fatto (barcola, trieste, muggia, paloma),
     q = quarti d'ora con la media sopra RIEP_SOGLIA (16 = 4 ore),
     d = direzione prevalente (gradi, media vettoriale pesata sul vento),
     mt = meteo del giorno a Trieste (sole, variabile, nuvoloso, pioggia), pr = pioggia in mm,
     sp = spinta della bora massima della giornata (hPa, 0-24), sm = spinta media nelle ore del
     registro 6-19 (dal 21 ott 2026; sp = null se Open-Meteo non ha il giorno),
     sb = 1 senza Barcola (oltre le 2 settimane di Windguru), p = 1 con una centralina a mare
     mancata. Un giorno con una centralina a mare in errore resta { e: tentativi, t: ms }
     e si riprova dopo 20 minuti; al 4° tentativo si tiene la media delle altre (p = 1).
   Lo riempie il cron (completaRiepilogo) dal 1° settembre 2026 a ieri: i giorni già nel
   registro salvato si leggono e basta, al massimo UN giorno da ricostruire per giro (limite
   di 50 sottorichieste del piano gratuito). Ogni giorno nuovo entra dopo mezzanotte, quando
   Windguru ha ancora Barcola: è così che lo storico resta completo. */
const RIEP_DAL = '2026-09-01';
const RIEP_CHIAVE = 'riepilogo';
const RIEP_RIPROVA_MS = 20 * 60000, RIEP_TENTATIVI = 3, RIEP_LETTI = 6;
const RIEP_SOGLIA = 12;     // era 15 fino al 2 ott 2026 sera (Alberto: "abbassiamo a 12")
// giorno già fatto con la finestra e i campi di adesso (gli altri si rifanno)
const riepFatto = x => !!x && !x.e && x.v === REG_VERSIONE;

function sintesiGiorno(reg) {
  const campo = reg.serie[0].dati.filter(Boolean);
  const out = { v: REG_VERSIONE, n: campo.length };
  if (campo.length) {
    let sx = 0, sy = 0;
    campo.forEach(v => { if (v[2] != null) { sx += v[0] * Math.sin(v[2] * Math.PI / 180); sy += v[0] * Math.cos(v[2] * Math.PI / 180); } });
    out.m = r1(campo.reduce((a, v) => a + v[0], 0) / campo.length);
    if (sx || sy) out.d = Math.round((Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360);
  }
  // raffica: il picco più alto della giornata tra le centraline a mare
  reg.serie.forEach(sr => {
    if (!REG_STAZIONI.some(s => s.id === sr.id && s.campo)) return;
    sr.dati.forEach(v => { if (v && v[1] != null && !(out.r >= v[1])) { out.r = v[1]; out.rs = sr.id; } });
  });
  out.q = campo.filter(v => v[0] > RIEP_SOGLIA).length;
  if (reg.senza && reg.senza.indexOf('barcola') !== -1) out.sb = 1;
  if (reg.meteo && reg.meteo.tipo) { out.mt = reg.meteo.tipo; out.pr = reg.meteo.pioggia; }
  if (spintaCompleta(reg)) Object.assign(out, sintesiSpinta(reg.spinta));
  return out;
}
function sintesiSpinta(s) {
  const tutte = s ? s.ore.filter(v => v != null) : [];
  if (!tutte.length) return { sp: null };
  const finestra = s.ore.slice(REG_PRIMA / 60, REG_ULTIMA / 60 + 1).filter(v => v != null);
  return { sp: Math.max(...tutte), sm: finestra.length ? r1(finestra.reduce((a, v) => a + v, 0) / finestra.length) : null };
}
// contano solo le centraline che entrano nella media sul campo (Mambo o Monte Grisa no)
const erroriMare = reg => Object.keys(reg.errori || {}).filter(id => REG_STAZIONI.some(s => s.id === id && s.campo));

async function completaRiepilogo(env) {
  const ieri = sposta(roma(Date.now()).giorno, -1), ora = Date.now();
  const riep = (await env.DATI.get(RIEP_CHIAVE, { type: 'json' })) || { giorni: {} };
  let letti = 0, costruito = false, fatti = 0;
  const senzaSpinta = [];                    // registri letti qui che non hanno ancora la spinta intera
  for (let g = RIEP_DAL; g <= ieri && letti < RIEP_LETTI; g = sposta(g, 1)) {
    const prima = riep.giorni[g];
    if (riepFatto(prima) || (prima && prima.e && ora - prima.t <= RIEP_RIPROVA_MS)) continue;
    letti++;
    let reg = await env.DATI.get('registro:' + g, { type: 'json' });
    if (!reg || !reg.completo || reg.versione !== REG_VERSIONE) {
      if (costruito) continue;
      costruito = true;
      reg = await costruisciRegistro(env, g);
      await salvaRegistro(env, reg);
    }
    if (!spintaCompleta(reg)) senzaSpinta.push(reg);
    const err = erroriMare(reg), tentativi = (prima && prima.e) || 0;
    riep.giorni[g] = (err.length && tentativi < RIEP_TENTATIVI) ? { e: tentativi + 1, t: ora } :
      Object.assign(sintesiGiorno(reg), err.length ? { p: 1 } : {});
    fatti++;
  }
  // spinta della bora: UNA richiesta all'archivio Open-Meteo per tutti i giorni che non ce l'hanno
  // (i registri appena letti e i giorni del riepilogo fatti prima del 21 ott 2026)
  const giorniSp = Object.keys(riep.giorni).filter(g => riepFatto(riep.giorni[g]) && riep.giorni[g].sp === undefined)
    .concat(senzaSpinta.map(reg => reg.giorno)).sort();
  if (giorniSp.length) {
    try {
      const sp = await spintaGiorni(giorniSp[0], giorniSp[giorniSp.length - 1]);
      for (const reg of senzaSpinta) if (sp[reg.giorno]) { reg.spinta = sp[reg.giorno]; await salvaRegistro(env, reg); }
      giorniSp.forEach(g => { if (riepFatto(riep.giorni[g])) Object.assign(riep.giorni[g], sintesiSpinta(sp[g])); });
      fatti++;
    } catch (e) { console.warn('spinta: ' + e); }
  }
  if (fatti) await env.DATI.put(RIEP_CHIAVE, JSON.stringify(riep));
  return fatti + ' giorni';
}

/* per la pagina: i giorni fatti (senza i campi interni) e quanti mancano ancora */
async function riepilogo(env) {
  const riep = (await env.DATI.get(RIEP_CHIAVE, { type: 'json', cacheTtl: 60 })) || { giorni: {} };
  const ieri = sposta(roma(Date.now()).giorno, -1), giorni = {};
  let mancanti = 0;
  for (let g = RIEP_DAL; g <= ieri; g = sposta(g, 1)) {
    const x = riep.giorni[g];
    if (!riepFatto(x)) mancanti++;
    if (x && !x.e) giorni[g] = x;
  }
  return { dal: RIEP_DAL, fino: ieri, giorni, mancanti, aggiornato: new Date().toISOString() };
}

/* ============================ BACKUP SU NEON (SQL) ============================
   Richiesto da Alberto (21 ott 2026): "salviamo i dati per i prossimi mesi e anni in un punto
   sicuro". Il KV non scade ma non ha copie: un errore che riscrive un giorno oltre le 2 settimane
   perde Barcola per sempre (Windguru non lo ridà). Ogni giorno chiuso va quindi anche su Postgres:
   Neon, account di Alberto, progetto "vento-trieste" (Francoforte,
   piano free: ripristino a un istante delle ultime 6 ore), database neondb. Tabella registri = il registro intero (jsonb),
   tabella giorni = la riga del riepilogo; viste leggibili v_giorni, v_quarti, v_spinta_ore.
   Quando: a minuti dispari col payload invariato (i pari sono del riepilogo). Un giorno entra
   quando il riepilogo lo ha chiuso con la spinta (sp presente), cioè la notte dopo; al massimo
   BACKUP_PER_GIRO giorni per giro, così lo storico dal 1° settembre si copia da solo in pochi giri.
   Quali giorni ci sono già lo dice la chiave KV "backup" (una scrittura a notte): Neon si sveglia
   solo quando c'è qualcosa da copiare e il suo compute si spegne da solo poco dopo.
   Connessione: secret NEON_URL del Worker (npx wrangler secret put NEON_URL), mai nel codice; senza
   il secret il backup resta spento. Protocollo: la richiesta HTTP del driver @neondatabase/serverless
   (POST https://api.<regione>/sql con l'header Neon-Connection-String), senza dipendenze. */
const BACKUP_CHIAVE = 'backup', BACKUP_PER_GIRO = 8, BACKUP_PAUSA_ERRORE = 30 * 60000;
let backupErrore = 0;             // dopo un errore si riprova tra mezz'ora (vale per l'isolate)

async function neonSql(env, query, params) {
  const host = new URL(env.NEON_URL.replace(/^postgres(ql)?:/, 'https:')).hostname;
  const r = await fetch('https://' + host.replace(/^[^.]+\./, 'api.') + '/sql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': env.NEON_URL, 'Neon-Raw-Text-Output': 'true', 'Neon-Array-Mode': 'true' },
    body: JSON.stringify({ query, params: params || [] }),
    signal: AbortSignal.timeout(25000),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error('Neon HTTP ' + r.status + (j && j.message ? ': ' + j.message : ''));
  return j;
}

async function backupNeon(env) {
  if (!env.NEON_URL || Date.now() - backupErrore < BACKUP_PAUSA_ERRORE) return 'spento';
  const [riep, fatti] = await Promise.all([env.DATI.get(RIEP_CHIAVE, { type: 'json' }), env.DATI.get(BACKUP_CHIAVE, { type: 'json' })]);
  if (!riep) return 'niente';
  const gia = new Set((fatti && fatti.giorni) || []);
  const pronti = Object.keys(riep.giorni).sort()
    .filter(g => !gia.has(g) && riepFatto(riep.giorni[g]) && riep.giorni[g].sp !== undefined).slice(0, BACKUP_PER_GIRO);
  if (!pronti.length) return 'niente';
  const regs = (await Promise.all(pronti.map(g => env.DATI.get('registro:' + g, { type: 'json' })))).filter(Boolean);
  // i registri salvati prima del 21 ott 2026 non hanno la spinta intera: la aggiungo prima di copiarli
  const senza = regs.filter(reg => !spintaCompleta(reg));
  if (senza.length) {
    const sp = await spintaGiorni(senza[0].giorno, senza[senza.length - 1].giorno).catch(() => ({}));
    for (const reg of senza) if (sp[reg.giorno]) { reg.spinta = sp[reg.giorno]; await salvaRegistro(env, reg); }
  }
  const giorni = {};
  pronti.forEach(g => { giorni[g] = riep.giorni[g]; });
  try {
    await neonSql(env,
      "WITH r AS (INSERT INTO registri (giorno, dati) SELECT (x->>'giorno')::date, x FROM jsonb_array_elements($1::jsonb) x " +
        'ON CONFLICT (giorno) DO UPDATE SET dati = EXCLUDED.dati, salvato = now() RETURNING 1), ' +
      'g AS (INSERT INTO giorni (giorno, dati) SELECT key::date, value FROM jsonb_each($2::jsonb) ' +
        'ON CONFLICT (giorno) DO UPDATE SET dati = EXCLUDED.dati, salvato = now() RETURNING 1) ' +
      'SELECT (SELECT count(*) FROM r), (SELECT count(*) FROM g)',
      [JSON.stringify(regs), JSON.stringify(giorni)]);
  } catch (e) { backupErrore = Date.now(); throw e; }
  pronti.forEach(g => gia.add(g));
  await env.DATI.put(BACKUP_CHIAVE, JSON.stringify({ giorni: [...gia].sort(), aggiornato: new Date().toISOString() }));
  return pronti.length + ' giorni';
}

/* Classifica ufficiale: un elenco con poge = posizione generale (0 = non classificato), yacht,
   modello, timoniere, armatore, club, mascone. La pagina ufficiale dell'edizione (barcolana.it/
   it/regata/classifica-barcolanaNN, NN = anno - 1968) di solito esce dopo: se non c'è ancora
   si linka l'elenco delle classifiche. */
async function vincitore(anno) {
  const r = await fetch('https://iscrizioni.barcolana.it/Proxy/Classifica' + anno, { cf: { cacheTtl: 120, cacheEverything: true } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const elenco = (await r.json()).filter(b => b && +b.poge > 0).sort((a, b) => a.poge - b.poge);
  const barca = b => ({ pos: +b.poge, yacht: b.yacht || '', modello: b.modello || '', timoniere: b.timoniere || '',
    armatore: b.armatore || '', club: b.club || '', mascone: b.mascone || null, nazione: b.armatore_nazione || '' });
  const edizione = 'https://www.barcolana.it/it/regata/classifica-barcolana' + (anno - 1968);
  const pagina = elenco.length ? await fetch(edizione, { method: 'HEAD', cf: { cacheTtl: 300 } }).then(x => x.ok).catch(() => false) : false;
  return {
    anno: +anno,
    vincitore: elenco[0] && elenco[0].poge == 1 ? barca(elenco[0]) : null,
    podio: elenco.slice(0, 3).map(barca),
    classificati: elenco.length,
    link: pagina ? edizione : 'https://www.barcolana.it/it/regata/classifiche-edizioni-precedenti',
    aggiornato: new Date().toISOString(),
  };
}

function json(obj, extra) {
  return new Response(typeof obj === 'string' ? obj : JSON.stringify(obj), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS, ...(extra || {}) },
  });
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      const riscalda = new Date(event.scheduledTime).getUTCMinutes() % 5 === 0;
      const esito = await aggiorna(env, riscalda).catch(err => { console.warn('aggiorna: ' + err); return 'errore'; });
      // un passo del riepilogo solo a minuti pari e quando il payload non è cambiato (cioè
      // senza il registro di oggi da ricostruire): così si resta sotto le 50 sottorichieste;
      // a minuti dispari, alle stesse condizioni, il backup su Neon
      if (esito === 'invariato') {
        if (new Date(event.scheduledTime).getUTCMinutes() % 2 === 0) await completaRiepilogo(env).catch(err => console.warn('riepilogo: ' + err));
        else await backupNeon(env).catch(err => console.warn('backup: ' + err));
      }
    })());
  },

  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const indirizzo = new URL(request.url), params = indirizzo.searchParams;

    if (indirizzo.pathname === '/registro') {
      const giorno = params.get('giorno') || roma(Date.now()).giorno;
      if (!giornoValido(giorno)) return json({ errore: 'giorno non valido (YYYY-MM-DD)' });
      try {
        return json(await registro(env, ctx, giorno), { 'Cache-Control': 'public, max-age=60' });
      } catch (err) {
        console.warn('registro ' + giorno + ': ' + ((err && err.message) || err));   // il dettaglio solo nei log (21 dic 2026)
        return json({ giorno, errore: /troppi giorni/.test(String(err)) ? 'registro non disponibile oggi per questo giorno: riprova domani' : 'registro non disponibile' });
      }
    }

    // /backup — stato della copia su Neon, letto dal KV (non sveglia il database)
    if (indirizzo.pathname === '/backup') {
      const f = await env.DATI.get(BACKUP_CHIAVE, { type: 'json', cacheTtl: 60 });
      const g = (f && f.giorni) || [];
      return json({ attivo: !!env.NEON_URL, giorni: g.length, dal: g[0] || null, fino: g[g.length - 1] || null,
        aggiornato: (f && f.aggiornato) || null }, { 'Cache-Control': 'public, max-age=60' });
    }

    if (indirizzo.pathname === '/riepilogo') {
      try {
        return json(await riepilogo(env), { 'Cache-Control': 'public, max-age=300' });
      } catch (err) {
        console.warn('riepilogo: ' + err);
        return json({ errore: 'riepilogo non disponibile' });
      }
    }

    // /vincitore?anno=2026 — vincitore e podio della Barcolana dalla classifica ufficiale (9 ott 2026,
    // per il badge sulla pagina /barcolana2026/ dalle 16:00 del giorno di regata). L'API di
    // iscrizioni.barcolana.it non ha CORS: la leggiamo qui, in cache al bordo 2 minuti.
    if (indirizzo.pathname === '/vincitore') {
      const anno = /^20\d\d$/.test(params.get('anno') || '') ? params.get('anno') : '2026';
      try {
        return json(await vincitore(anno), { 'Cache-Control': 'public, max-age=120' });
      } catch (err) {
        console.warn('vincitore: ' + err);
        return json({ anno: +anno, vincitore: null, errore: 'classifica non disponibile' });
      }
    }

    // /osmer?l=it — previsioni OSMER per la costa, in quattro lingue (22 dic 2026, osmer.js)
    if (indirizzo.pathname === '/osmer') {
      const l = LINGUE_OSMER.includes(params.get('l')) ? params.get('l') : 'it';
      try {
        return json(await osmer(env, ctx, l), { 'Cache-Control': 'public, max-age=600' });
      } catch (err) {
        return json({ lingua: l, giorni: [], errore: 'previsione non disponibile' });
      }
    }

    if (params.get('diag')) {
      const s = await env.DATI.getWithMetadata(CHIAVE, { type: 'text', cacheTtl: 30 });
      const m = (s && s.metadata) || {};
      return json({ updated: m.updated || null, salvato: m.salvato || null,
        etaSec: m.updated ? Math.round((Date.now() - Date.parse(m.updated)) / 1000) : null });
    }

    const testo = await env.DATI.get(CHIAVE, { type: 'text', cacheTtl: 30 });
    let d = null;
    try { d = testo ? JSON.parse(testo) : null; } catch (e) { d = null; }
    if (!valido(d)) {
      // KV vuoto (primo avvio) o illeggibile: vado dal proxy e salvo per i prossimi
      try {
        d = await leggiProxy();
        ctx.waitUntil(env.DATI.put(CHIAVE, JSON.stringify(d), { metadata: { updated: d.updated, salvato: new Date().toISOString() } }));
      } catch (err) {
        console.warn('payload: ' + err);
        return json({ fatal: 'dati non disponibili' }, { 'X-Fonte': 'errore' });
      }
    }
    return json(d, { 'X-Dati-Updated': d.updated });
  },
};
