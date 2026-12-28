/* quanta-bora/diario-dati.mjs (28 dic 2026)

   I numeri del diario della bora, letti da quanta-bora/diario.json, e la riga «Ultima giornata di bora» della
   pagina live. Li usano diario.mjs (scarica i dati e scrive le pagine) e lingue.mjs (la riga nella pagina live).
   Qui non si scrive niente: solo lettura e funzioni.

   diario.json: { dal, letto, giorni: { "2026-12-27": [raffica km/h, "17:45", quarti d'ora oltre 40 km/h, parziale?] } }
   - giornata di bora: almeno una raffica da SOGLIA km/h con direzione da bora al molo, corretta di 10° come in
     /quanta-bora/ (0-120° dopo la correzione);
   - letto: il giorno dell'ultima lettura che ha cambiato qualcosa. I conti partono da lì e non da oggi, così la
     pagina dice il vero anche se non viene rifatta per settimane. */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DIARIO } from "./articoli/dati.mjs";

export const FILE = join(dirname(fileURLToPath(import.meta.url)), "diario.json");
export const SOGLIA = 40, FORTE = 70, FORTISSIMA = 100, STORICA = 130;
export const LOCALE = { it: "it-IT", en: "en-GB", de: "de-DE", sl: "sl-SI" };

export function leggi() { return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { dal: "2025-11-01", letto: "", giorni: {} }; }

/* [{ g, kmh, ora, quarti, parziale }], dal più recente */
export function giornate(d) {
  return Object.keys(d.giorni).sort().reverse().map(function (g) {
    const x = d.giorni[g];
    return { g: g, kmh: x[0], ora: x[1], quarti: x[2], parziale: !!x[3] };
  });
}

/* gli ultimi dodici mesi interi prima del mese di «letto»; null se il diario è più corto */
export function dodiciMesi(d) {
  const a = +d.letto.slice(0, 4), m = +d.letto.slice(5, 7);
  const mese = function (n) { return new Date(Date.UTC(a, m - 1 - n, 1)).toISOString().slice(0, 7); };
  const da = mese(12), fino = mese(1);
  if (da + "-01" < d.dal) return null;
  const tutti = giornate(d).filter(function (x) { const k = x.g.slice(0, 7); return k >= da && k <= fino; });
  return { da: da, fino: fino, bora: tutti.length, forte: tutti.filter(function (x) { return x.kmh >= FORTE; }).length };
}

export function data(iso, l, formato) {
  const s = new Intl.DateTimeFormat(LOCALE[l], Object.assign({ timeZone: "UTC" }, formato || { weekday: "long", day: "numeric", month: "long", year: "numeric" }))
    .format(new Date(iso + "T12:00:00Z"));
  return l === "it" ? s.replace(/(^|\s)1 (?=[a-z])/, function (m, prima) { return prima + "1° "; }) : s;
}

const RIGA = {
  it: function (u) { return "Ultima giornata di bora: <b>" + u.data + "</b>, raffica più forte " + u.kmh + " km/h alle " + u.ora + "."; },
  en: function (u) { return "Last Bora day: <b>" + u.data + "</b>, strongest gust " + u.kmh + " km/h at " + u.ora + "."; },
  de: function (u) { return "Letzter Bora-Tag: <b>" + u.data + "</b>, stärkste Böe " + u.kmh + " km/h um " + u.ora + " Uhr."; },
  sl: function (u) { return "Zadnji dan z burjo: <b>" + u.data + "</b>, najmočnejši sunek " + u.kmh + " km/h ob " + u.ora + "."; }
};
const VAI = { it: "Diario della bora", en: "Bora diary", de: "Bora-Tagebuch", sl: "Dnevnik burje" };

/* la riga nella pagina live, sotto il borometro: numeri scritti nell'HTML, che si leggono anche senza JavaScript
   (prima, senza, la pagina aveva solo trattini). Nei giorni di bora la pagina nasconde #ultimaBora e resta il link. */
export function ultima(l) {
  const u = giornate(leggi())[0];
  return '<!-- ultima --><p class="ultima">' + (u ? '<span id="ultimaBora">' + RIGA[l](Object.assign({ data: data(u.g, l) }, u)) + " </span>" : '<span id="ultimaBora"></span>') +
    '<a href="' + DIARIO[l] + '" data-conta="quanta-bora:diario">' + VAI[l] + "</a></p><!-- /ultima -->";
}
