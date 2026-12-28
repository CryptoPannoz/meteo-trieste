/* quanta-bora/articoli/dati.mjs (21 dic 2026)

   Gli articoli sulla bora per chi visita Trieste (Alberto: «una decina di articoli interessanti in
   tutte le lingue, è una pagina per turisti, deve essere qualcosa di veramente semplice»).
   Un file JSON per articolo in questa cartella, con le quattro lingue dentro; qui si leggono e si
   danno a chi li usa: articoli.mjs (scrive le pagine) e lingue.mjs (l'elenco nella pagina live).
   Niente effetti: solo lettura e funzioni. */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FOTO } from "./foto.mjs";

export const CARTELLA = dirname(fileURLToPath(import.meta.url));
export const SITO = "https://ventotrieste.info";
export const LINGUE = ["it", "en", "de", "sl"];
export const LIVE = { it: "/quanta-bora/", en: "/quanta-bora/en/", de: "/quanta-bora/de/", sl: "/quanta-bora/sl/" };
export const PUBBLICATO = "2026-12-21";
/* il diario della bora, una pagina per lingua (28 dic 2026): lo scrive quanta-bora/diario.mjs */
export const DIARIO = { it: "/quanta-bora/diario-della-bora/", en: "/quanta-bora/en/bora-diary/",
  de: "/quanta-bora/de/bora-tagebuch/", sl: "/quanta-bora/sl/dnevnik-burje/" };
/* il marchio nella testata di articoli e diario */
export const MARCHIO = '<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="96" fill="#07090c"/><path d="M101 184H288.2C338.6 184 338.6 112 288.2 112C259.4 112 255.8 140.8 273.8 151.6M101 292H389C439.4 292 439.4 220 389 220C360.2 220 356.6 248.8 374.6 259.6M101 400H252.2" fill="none" stroke="#f0f43c" stroke-width="32.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* l'ordine dell'elenco: prima capire la bora, poi vederla, poi i confronti, poi storia e parole */
export const ORDINE = ["come-funziona", "dove-nasce", "chiara-scura", "trieste-con-la-bora", "bura-burja",
  "bora-maestrale", "bora-grecale", "nome-bora", "borea", "tergeste"];

export const ARTICOLI = ORDINE.filter(function (id) { return existsSync(join(CARTELLA, id + ".json")); })
  .map(function (id) { return JSON.parse(readFileSync(join(CARTELLA, id + ".json"), "utf8")); });

export function percorso(a, l) { return LIVE[l] + a[l].slug + "/"; }
export function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

/* il titolo corto, per la striscia: «breve» nel JSON se c'è, se no fino ai due punti o al punto di domanda */
export function breve(a, l) {
  if (a[l].breve) return a[l].breve;
  const m = String(a[l].titolo).match(/^[^:?]+\??/); return (m ? m[0] : a[l].titolo).trim();
}

const ELENCO = { it: "Gli articoli sulla bora", en: "Articles about the Bora", de: "Artikel über die Bora", sl: "Članki o burji" };
const PRIMO = "trieste-con-la-bora";   // quello più utile a chi è in città

/* l'elenco nella pagina live, dentro la tendina «Capire la bora» (27 dic 2026): una riga per articolo con la foto piccola.
   Le foto sono vere (foto.mjs). */
export function elenco(l) {
  const righe = ARTICOLI.filter(function (a) { return a.id === PRIMO; }).concat(ARTICOLI.filter(function (a) { return a.id !== PRIMO; }));
  return "<!-- articoli -->\n        " + '<ul class="art-righe" id="articoli" aria-label="' + esc(ELENCO[l] || ELENCO.it) + '">' + righe.map(function (a) {
    return '\n          <li><a href="' + percorso(a, l) + '" data-art="' + a.id + '"><img src="/quanta-bora/articoli/img/' + FOTO[a.id].file +
      '-240.webp" width="240" height="160" alt="" loading="lazy" decoding="async" /><b>' + esc(breve(a, l)) + "</b></a></li>";
  }).join("") + "\n        </ul>\n        <!-- /articoli -->";
}
