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

const UI = {
  it: { altri: "Altri {n} articoli sulla bora", elenco: "Gli articoli sulla bora" },
  en: { altri: "{n} more articles about the Bora", elenco: "Articles about the Bora" },
  de: { altri: "{n} weitere Artikel über die Bora", elenco: "Artikel über die Bora" },
  sl: { altri: "Drugi članki o burji ({n})", elenco: "Članki o burji" }
};
const PRIMO = "trieste-con-la-bora";   // quello più utile a chi è in città, con la foto grande
const IN_VISTA = 4;   // le righe sempre aperte sotto il primo articolo; le altre stanno in <details>

/* l'elenco nella pagina live (terza veste, 22 dic 2026, Alberto: «usciamo dalle AI slop»): il primo articolo con la
   foto grande e il suo sommario, poi una riga per articolo con la foto piccola. Le foto sono vere (foto.mjs). */
export function elenco(l) {
  const U = UI[l] || UI.it, primo = ARTICOLI.find(function (a) { return a.id === PRIMO; }), altri = ARTICOLI.filter(function (a) { return a !== primo; });
  const src = function (a) { return "/quanta-bora/articoli/img/" + FOTO[a.id].file; };
  const riga = function (a) {
    return '\n          <li><a href="' + percorso(a, l) + '" data-art="' + a.id + '"><img src="' + src(a) +
      '-240.webp" width="240" height="160" alt="" loading="lazy" decoding="async" /><b>' + esc(breve(a, l)) + "</b></a></li>";
  };
  const resto = altri.slice(IN_VISTA);
  return "<!-- articoli -->\n        " +
    '<a class="art-primo" href="' + percorso(primo, l) + '" data-art="' + primo.id + '"><img src="' + src(primo) + '-720.webp" srcset="' + src(primo) + "-720.webp 720w, " + src(primo) +
    ".webp " + FOTO[primo.id].w + 'w" sizes="(min-width: 760px) 405px, 100vw" width="720" height="405" alt="" loading="lazy" decoding="async" /><b>' + esc(breve(primo, l)) + "</b><span>" + esc(primo[l].sommario) + "</span></a>\n        " +
    '<ul class="art-righe" id="articoli" aria-label="' + esc(U.elenco) + '">' + altri.slice(0, IN_VISTA).map(riga).join("") + "\n        </ul>" +
    (resto.length ? '\n        <details><summary>' + esc(U.altri.replace("{n}", resto.length)) + '</summary><ul class="art-righe">' + resto.map(riga).join("") + "\n        </ul></details>" : "") +
    "\n        <!-- /articoli -->";
}
