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
