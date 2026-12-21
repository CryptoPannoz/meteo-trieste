/* quanta-bora/articoli/dati.mjs (21 dic 2026)

   Gli articoli sulla bora per chi visita Trieste (Alberto: «una decina di articoli interessanti in
   tutte le lingue, è una pagina per turisti, deve essere qualcosa di veramente semplice»).
   Un file JSON per articolo in questa cartella, con le quattro lingue dentro; qui si leggono e si
   danno a chi li usa: articoli.mjs (scrive le pagine) e lingue.mjs (l'elenco nella pagina live).
   Niente effetti: solo lettura e funzioni. */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

/* l'elenco degli articoli nella pagina live, stesso stile dei link di «Ancora sulla bora» */
export function elenco(l) {
  return '<ul class="altro" id="articoli">' + ARTICOLI.map(function (a) {
    return '\n          <li><a href="' + percorso(a, l) + '"><b>' + esc(a[l].titolo) + "</b><span>" + esc(a[l].sommario) + "</span></a></li>";
  }).join("") + "\n        </ul>";
}
