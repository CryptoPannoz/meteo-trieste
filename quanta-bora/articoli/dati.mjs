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

/* il titolo corto, per la striscia: «breve» nel JSON se c'è, se no fino ai due punti o al punto di domanda */
export function breve(a, l) {
  if (a[l].breve) return a[l].breve;
  const m = String(a[l].titolo).match(/^[^:?]+\??/); return (m ? m[0] : a[l].titolo).trim();
}

const UI = {
  it: { sapevi: "Lo sapevi?", altra: "Un'altra curiosità", leggi: "Leggi", striscia: "Gli articoli sulla bora" },
  en: { sapevi: "Did you know?", altra: "Another one", leggi: "Read", striscia: "Articles about the Bora" },
  de: { sapevi: "Schon gewusst?", altra: "Noch etwas", leggi: "Lesen", striscia: "Artikel über die Bora" },
  sl: { sapevi: "Ste vedeli?", altra: "Še ena zanimivost", leggi: "Preberi", striscia: "Članki o burji" }
};

/* l'elenco nella pagina live (seconda veste, 21 dic 2026, Alberto: «le sezioni compattale … che ci sia
   curiosità»): in cima «Lo sapevi?», una curiosità presa da un articolo (le altre si vedono col tasto;
   senza JavaScript resta la prima), poi le copertine degli articoli da scorrere col dito */
export function elenco(l) {
  const U = UI[l] || UI.it;
  const fatti = ARTICOLI.filter(function (a) { return a[l].curiosita; }).map(function (a, i) {
    return '\n            <li data-art="' + a.id + '"' + (i ? " hidden" : "") + "><p>" + esc(a[l].curiosita) + '</p><a href="' + percorso(a, l) + '">' +
      esc(U.leggi) + ": " + esc(breve(a, l)) + " \u2192</a></li>";
  }).join("");
  const copertine = ARTICOLI.map(function (a) {
    return '\n          <li><a href="' + percorso(a, l) + '" data-art="' + a.id + '"><img src="/quanta-bora/articoli/img/' + a.id +
      '-720.webp" width="720" height="405" alt="" loading="lazy" decoding="async" /><b>' + esc(breve(a, l)) + "</b></a></li>";
  }).join("");
  return "<!-- articoli -->\n        " +
    '<div class="sapevi" id="sapevi">\n          <p class="sapevi-t">' + esc(U.sapevi) + '</p>\n          <ul class="fatti" id="fatti">' + fatti +
    '\n          </ul>\n          <button type="button" class="altra" id="altraCuriosita" hidden>' + esc(U.altra) + "</button>\n        </div>\n        " +
    '<ul class="striscia" id="articoli" aria-label="' + esc(U.striscia) + '">' + copertine + "\n        </ul>\n        <!-- /articoli -->";
}
