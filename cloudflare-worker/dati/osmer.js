/**
 * Previsioni di ARPA FVG – OSMER per la costa, in JSON (22 dic 2026).
 * Alberto: «i prossimi giorni recupera le previsioni di Osmer, e citalo sotto».
 *
 *   GET /osmer?l=it|en|de|sl   →   { lingua, emissione, acquisito, giorni: [tre giorni da domani] }
 *
 * Due letture, tutte e due pubbliche e con licenza CC BY 4.0 (note legali di meteo.fvg.it):
 *  - la pagina «costa» (previsioni.php?dettaglio=Z4) nella lingua chiesta: testo, minime e massime, probabilità di
 *    pioggia, vento al largo, cielo alle 4, alle 12 e alle 20. È l'unica che ha anche il terzo giorno;
 *  - il bollettino XML del giorno, zona A9 (Trieste): cielo, pioggia e vento sulla città. Esce verso le 13:30: prima
 *    vale quello di ieri. Se manca, le card usano solo la pagina.
 * Solo PREVISIONI: i dati delle stazioni ARPA in tempo reale non si ripubblicano (mail di ARPA, 1 ott 2026).
 * Il browser non può leggerle da solo perché meteo.fvg.it non manda le intestazioni CORS.
 *
 * L'ultima risposta buona resta in KV (chiave osmer:<lingua>), scritta solo quando cambia il bollettino: se il sito
 * di ARPA non risponde o cambia impaginazione, si serve quella, senza i giorni già passati.
 */
const LN = { it: '', en: '-en', de: '-de', sl: '-sl' };
const PAGINA = 'https://www.meteo.fvg.it/previsioni.php?dettaglio=Z4&ln=';
const XML = 'https://dev.meteo.fvg.it/xml/previsioni/PW';
const CLIENTE = { 'User-Agent': 'ventotrieste-previsioni/1.0' };
const BORDO_S = 900;          // copia al bordo di Cloudflare: il bollettino esce una volta al giorno
const MEMO_MS = 5 * 60000;

// EVOLUZIONE_n.png: le icone del sito OSMER
const EVOLUZIONE = ['sereno', 'variabile', 'nuvoloso', 'rovesci', 'rovesci', 'temporale', 'temporale', 'neve', 'neve',
  'pioggia', 'pioggia', 'pioggia', 'temporale', 'temporale', 'neve', 'neve'];
const CIELO = ['sereno', 'poco', 'variabile', 'nuvoloso', 'nuvoloso'];

const NOMI = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì',
  ograve: 'ò', ugrave: 'ù', Egrave: 'È', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß',
  scaron: 'š', Scaron: 'Š', zcaron: 'ž', Zcaron: 'Ž', ccaron: 'č', Ccaron: 'Č', rsquo: '’', lsquo: '‘', ndash: '–', deg: '°' };
export function pulito(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, k) => (k in NOMI ? NOMI[k] : m))
    .replace(/[<>]/g, m => (m === '<' ? '‹' : '›'))      // niente HTML verso la pagina: resta solo testo
    .replace(/\s+/g, ' ').trim();
}

const giornoRoma = ms => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date(ms));

/* "4/6" → [4, 6]; "-2/1" → [-2, 1]; "7" → [7, 7] */
export function coppia(s) {
  const m = /^\s*(-?\d{1,2})(?:\s*\/\s*(-?\d{1,2}))?\s*$/.exec(s || '');
  return m ? [+m[1], +(m[2] == null ? m[1] : m[2])] : null;
}
/* "ENE 8-12" → { dir: 'ENE', da: 8, a: 12 } in nodi; "Var. 2-4" → dir null */
export function vento(s) {
  const m = /^\s*([A-Za-z.]+)\s+(\d{1,3})(?:\s*-\s*(\d{1,3}))?\s*$/.exec(s || '');
  if (!m) return null;
  const dir = m[1].toUpperCase();
  return { dir: /^(N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW)$/.test(dir) ? dir : null, da: +m[2], a: +(m[3] || m[2]) };
}

/* la pagina «costa»: un riquadro per giorno; oggi si salta, perché per oggi c'è la misura al molo */
export function leggiPagina(html, adesso) {
  const oggi = giornoRoma(adesso), per = {};
  for (let i = 1; i <= 6; i++) { const k = giornoRoma(adesso + i * 86400000); per[+k.slice(8)] = per[+k.slice(8)] || k; }
  const giorni = [];
  html.split('class="panel-heading"').slice(1).forEach(p => {
    const testa = /<strong>([^<]*)<\/strong>/.exec(p), testo = /sipadd">([\s\S]*?)<\/div>/.exec(p);
    const em = /(\d{2})-(\d{2})-(\d{4}) (\d{2}:\d{2})/.exec(p);
    const num = testa && /(\d{1,2})/.exec(testa[1]);
    const data = num && per[+num[1]];
    if (!data || data === oggi || !testo || giorni.some(g => g.data === data)) return;
    const celle = [...p.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => pulito(m[1]));
    const dopo = [...p.matchAll(/<tr[^>]*>\s*<td[^>]*>[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => pulito(m[1]));
    // il terzo giorno ha la tabella pianura/costa con le classi tmin e tmax: la costa è la seconda riga
    const tmin = [...p.matchAll(/class="tmin">([^<]*)</g)].map(m => m[1]), tmax = [...p.matchAll(/class="tmax">([^<]*)</g)].map(m => m[1]);
    const venti = celle.map(vento).filter(Boolean);
    const evo = [...p.matchAll(/EVOLUZIONE_(\d+)\.png/g)].map(m => EVOLUZIONE[+m[1]]).slice(0, 3);
    const corto = !tmin.length;
    const pr = corto && /^[‹<›>]?\s*\d{1,3}$/.test(dopo[2] || '') ? dopo[2] : null;
    giorni.push({
      // in sloveno il bollettino attacca le parole alla punteggiatura: si rimette lo spazio
      data, testo: pulito(testo[1]).replace(/([,;.])(?=\p{L}{2})/gu, '$1 '),
      min: coppia(corto ? dopo[0] : tmin[tmin.length - 1]), max: coppia(corto ? dopo[1] : tmax[tmax.length - 1]),
      pioggia: pr ? { meno: /[‹<]/.test(pr), p: +pr.replace(/\D/g, '') } : null,
      largo: venti.length === 2 ? venti : null,
      cielo: evo[1] || null, evoluzione: evo,
      emissione: em ? em[3] + '-' + em[2] + '-' + em[1] + 'T' + em[4] : null,
    });
  });
  return giorni.sort((a, b) => (a.data < b.data ? -1 : 1)).slice(0, 3);
}

/* il bollettino XML, zona A9 = Trieste: { 'AAAA-MM-GG': { cielo, vento: { dir, forza } } } */
export function leggiXml(xml) {
  const per = {};
  xml.split('<scadenza').slice(1).forEach(s => {
    const d = /data_validita="(\d{2})-(\d{2})-(\d{4})"/.exec(s);
    const z = /<zona[^>]*nome="A9"[^>]*>([\s\S]*?)<\/zona>/.exec(s);
    if (!d || !z) return;
    const v = k => { const m = new RegExp('<' + k + '>([^<]*)</' + k + '>').exec(z[1]); return m ? m[1].trim() : ''; };
    const c = k => { const n = v(k + '_SIMBOLO'); return n && n !== '100' ? +n : null; };
    const w = /^(N|NE|ENE|E|SE|S|SW|W|NW)\s+(moderato|forte|molto forte)$/i.exec(v('VENTO_DESCRIZIONE'));
    per[d[3] + '-' + d[2] + '-' + d[1]] = {
      cielo: c('TEMPORALE') != null ? 'temporale' : c('NEVE') != null ? 'neve' : c('PIOGGIA') != null ? 'pioggia' : CIELO[c('CIELO')] || null,
      vento: w ? { dir: w[1].toUpperCase(), forza: { moderato: 1, forte: 2, 'molto forte': 3 }[w[2].toLowerCase()] } : null,
    };
  });
  return per;
}

/* la bora di un giorno, solo da quello che scrive OSMER: 0 non la nomina, 1 moderata, 2 forte, 3 molto forte,
   null = la nomina nel testo ma senza il simbolo del vento su Trieste */
export function bora(g) {
  if (g.vento && /^(NE|ENE|E)$/.test(g.vento.dir)) return g.vento.forza;
  return /\b(bora|borino|burj\w*)/i.test(g.testo) ? null : 0;
}

export function unisci(pagina, xml) {
  return pagina.map(g => {
    const a = xml[g.data] || {}, x = { ...g, cielo: a.cielo || g.cielo, vento: a.vento || null };
    x.bora = bora(x);
    return x;
  });
}

async function testoDi(url) {
  const r = await fetch(url, { headers: CLIENTE, signal: AbortSignal.timeout(12000), cf: { cacheTtlByStatus: { '200-299': BORDO_S, '404': 300, '500-599': 0 }, cacheEverything: true } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

const memo = {};
export async function osmer(env, ctx, l) {
  const adesso = Date.now(), oggi = giornoRoma(adesso), chiave = 'osmer:' + l;
  if (memo[l] && adesso - memo[l].t < MEMO_MS && memo[l].oggi === oggi) return memo[l].d;
  const salvata = await env.DATI.get(chiave, { type: 'json' }).catch(() => null);
  try {
    const file = ms => XML + giornoRoma(ms).replace(/-/g, '') + '.xml';
    const [html, x1] = await Promise.all([testoDi(PAGINA + LN[l]), testoDi(file(adesso)).catch(() => null)]);
    const x = x1 || await testoDi(file(adesso - 86400000)).catch(() => null);
    const giorni = unisci(leggiPagina(html, adesso), x ? leggiXml(x) : {});
    if (giorni.length < 2 || !giorni[0].min || !giorni[0].testo) throw new Error('pagina OSMER non riconosciuta');
    const d = { lingua: l, emissione: giorni[0].emissione, acquisito: new Date(adesso).toISOString(), giorni };
    if (!salvata || JSON.stringify(salvata.giorni) !== JSON.stringify(giorni)) ctx.waitUntil(env.DATI.put(chiave, JSON.stringify(d)));
    memo[l] = { t: adesso, oggi, d };
    return d;
  } catch (err) {
    console.warn('osmer ' + l + ': ' + ((err && err.message) || err));
    const restano = salvata ? salvata.giorni.filter(g => g.data > oggi) : [];
    if (!restano.length) throw err;
    return { ...salvata, giorni: restano };
  }
}
export const LINGUE_OSMER = Object.keys(LN);
