/* quanta-bora/lingue.mjs (21 dic 2026)

   Dalla pagina italiana /quanta-bora/index.html, che è il modello, scrive le versioni
   /quanta-bora/en/, /quanta-bora/de/ e /quanta-bora/sl/: stesso codice, ma con <html lang>,
   titolo, descrizione, Open Graph e testi già scritti nell'HTML nella loro lingua, così Google
   legge ogni indirizzo nella sua lingua. In tutte e quattro rifà anche la classifica scritta
   (prima la riempiva solo JavaScript) e i dati strutturati (JSON-LD).

   Uso, dalla cartella del sito, dopo ogni modifica alla pagina italiana:
     node quanta-bora/lingue.mjs

   Il podio, «Gli angoli della bora», «Le parole» e le loro fonti vengono da quanta-bora/sezioni.mjs.
   Il menu viene da quanta-bora/menu.mjs, lo stesso degli articoli.
   L'elenco «Capire la bora» viene dagli articoli (quanta-bora/articoli/*.json, vedi articoli.mjs).
   I testi vengono dal dizionario T della pagina: qui ci sono solo titolo, descrizione e poco
   altro per lingua. Se una sostituzione non trova il suo punto, lo script si ferma e non scrive. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ARTICOLI, elenco, percorso } from "./articoli/dati.mjs";
import { ultima } from "./diario-dati.mjs";
import { fonti, luoghi, parole, podio } from "./sezioni.mjs";
import { menu, pulsante } from "./menu.mjs";

const CARTELLA = dirname(fileURLToPath(import.meta.url));
const MODELLO = join(CARTELLA, "index.html");
const SITO = "https://ventotrieste.info";
const PAGINE = { it: "/quanta-bora/", en: "/quanta-bora/en/", de: "/quanta-bora/de/", sl: "/quanta-bora/sl/" };
const MAX_SCALA = 170;

const TESTA = {
  it: { inLanguage: "it-IT", briciola: "Quanta bora c'è", luogo: "Trieste",
        nomeBora: "Bora (vento)", wiki: "https://it.wikipedia.org/wiki/Bora" },
  en: {
    title: "Bora in Trieste now: live gusts in km/h, today's chart and webcams | Vento Trieste",
    description: "How much Bora is blowing in Trieste right now: gusts in km/h from the pier every 15 minutes, today's chart, the great Bora league table, live webcams and what to do in a strong Bora.",
    ogTitle: "How much Bora is blowing in Trieste now?",
    ogDescription: "Live gusts in km/h, today's chart, the great Bora league table and the city webcams. For locals and visitors.",
    ogImageAlt: "How much Bora in Trieste? The Bora live on ventotrieste.info",
    ogLocale: "en_GB", inLanguage: "en", briciola: "Bora now", luogo: "Trieste",
    nomeBora: "Bora (wind)", wiki: "https://en.wikipedia.org/wiki/Bora_(wind)"
  },
  de: {
    title: "Bora in Triest aktuell: Böen live in km/h, Verlauf und Webcams | Vento Trieste",
    description: "Wie viel Bora weht gerade in Triest: Böen in km/h von der Mole alle 15 Minuten, der Verlauf von heute, die Rangliste der großen Boras, Live-Webcams und Tipps bei starker Bora.",
    ogTitle: "Wie viel Bora weht jetzt in Triest?",
    ogDescription: "Böen live in km/h, der Verlauf von heute, die Rangliste der großen Boras und die Webcams der Stadt. Für Einheimische und Gäste.",
    ogImageAlt: "Wie viel Bora in Triest? Die Bora live auf ventotrieste.info",
    ogLocale: "de_DE", inLanguage: "de", briciola: "Bora jetzt", luogo: "Triest",
    nomeBora: "Bora (Wind)", wiki: "https://de.wikipedia.org/wiki/Bora_(Wind)"
  },
  sl: {
    title: "Burja v Trstu zdaj: sunki v živo v km/h, graf in spletne kamere | Vento Trieste",
    description: "Kako močno piha burja v Trstu zdaj: sunki v km/h s pomola vsakih 15 minut, današnji graf, lestvica velikih burij, spletne kamere v živo in nasveti ob močni burji.",
    ogTitle: "Kako močno piha burja v Trstu zdaj?",
    ogDescription: "Sunki v živo v km/h, današnji graf, lestvica velikih burij in mestne spletne kamere. Za domačine in obiskovalce.",
    ogImageAlt: "Kako močno piha burja v Trstu? Burja v živo na ventotrieste.info",
    ogLocale: "sl_SI", inLanguage: "sl", briciola: "Burja zdaj", luogo: "Trst",
    nomeBora: "Burja", wiki: "https://sl.wikipedia.org/wiki/Burja"
  }
};
const LOCALE = { it: "it_IT", en: "en_GB", de: "de_DE", sl: "sl_SI" };

/* ---------- lettura del modello ---------- */
const sorgente = readFileSync(MODELLO, "utf8");
function oggettoDopo(etichetta, fine) {
  const i = sorgente.indexOf(etichetta), j = sorgente.indexOf(fine, i);
  if (i < 0 || j < 0) throw new Error("Non trovo " + etichetta + " nella pagina italiana");
  const corpo = sorgente.slice(i + etichetta.length, j).trim().replace(/;\s*$/, "");
  return new Function("return (" + corpo + "\n);")();
}
const T = oggettoDopo("var T = ", "var CARD =");
const STORICHE = oggettoDopo("var STORICHE = ", "var T = ");
const descrizioneIt = (sorgente.match(/<meta name="description" content="([^"]*)" \/>/) || [])[1];

function tt(l, k) { return T[l] && T[l][k] != null ? T[l][k] : T.it[k]; }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function testo(s) { return String(s).replace(/<[^>]+>/g, ""); }

/* sostituisce una volta sola; se il punto non c'è, si ferma */
function una(html, cerca, metti, nome) {
  const tutti = typeof cerca === "string" ? new RegExp(cerca.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g") : new RegExp(cerca.source, "g");
  const n = (html.match(tutti) || []).length;
  if (n !== 1) throw new Error(nome + ": trovato " + n + " volte invece di 1");
  return html.replace(cerca, typeof metti === "function" ? metti : function () { return metti; });
}

/* ---------- pezzi generati ---------- */
function data(iso, dal, l) {
  const s = new Intl.DateTimeFormat(l === "en" ? "en-GB" : l, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(iso + "T12:00:00Z"));
  return dal ? dal + "–" + s : s;
}
function colore(kmh) { return kmh >= 130 ? "#7a3cf0" : kmh >= 100 ? "#eb4449" : kmh >= 70 ? "#f3a63f" : kmh >= 40 ? "#b9f24d" : "#9ff2ee"; }
function archivio(l, a) { return "/guida/quanta-bora/" + (l === "en" || l === "de" ? "?lang=" + l : "") + "#" + a; }
function sulPodio(l) {
  return podio(l, STORICHE.slice(0, 3).map(function (s) { return { kmh: s.kmh, a: s.a, quando: data(s.g, s.dal, l), anno: s.g.slice(0, 4), link: archivio(l, s.a) }; }));
}
// le altre, nella tendina sotto il podio: stessa resa di classifica() nella pagina
function classifica(l) {
  return '<ol class="barre" id="classifica">' + STORICHE.map(function (s, i) {
    if (i < 3) return "";
    const nota = s.n ? "<em> · " + esc(tt(l, "n_" + s.n)) + "</em>" : "";
    // la data con foto e storia nell'archivio (s.a) è un link, come la scrive la pagina (archivio())
    const q = s.a ? '<a class="q" href="/guida/quanta-bora/' + (l === "en" || l === "de" ? "?lang=" + l : "") + "#" + s.a +
      '" data-conta="quanta-bora:classifica-' + s.a + '">' : '<span class="q">';
    return '\n          <li><span class="n">' + (s.c ? "" : i + 1) + "</span>" + q + esc(data(s.g, s.dal, l)) + nota +
      (s.a ? "</a>" : "</span>") + '<span class="v">' + s.kmh + " km/h" + '</span><span class="barra"><i style="width:' +
      Math.min(100, s.kmh / MAX_SCALA * 100).toFixed(1) + "%;background:" + colore(s.kmh) + '"></i></span></li>';
  }).join("") + "\n        </ol>";
}
function jsonld(l, descrizione) {
  const H = TESTA[l], url = SITO + PAGINE[l];
  const faq = ["1", "2", "6", "7", "3", "4"].map(function (n) {
    return { "@type": "Question", name: tt(l, "q" + n), acceptedAnswer: { "@type": "Answer", text: testo(tt(l, "a" + n)) } };
  });
  const grafo = [
    { "@type": "WebPage", "@id": url, url: url, name: tt(l, "titolo"), description: descrizione, inLanguage: H.inLanguage,
      isPartOf: { "@type": "WebSite", name: "Vento Trieste", url: SITO + "/" },
      about: { "@type": "Thing", name: H.nomeBora, sameAs: H.wiki },
      spatialCoverage: { "@type": "Place", name: H.luogo, geo: { "@type": "GeoCoordinates", latitude: 45.65, longitude: 13.7522 } },
      author: { "@type": "Person", name: "Alberto Broggi", url: "https://bebroggi.it/" },
      image: SITO + "/quanta-bora/og-quanta-bora.jpg" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Vento Trieste", item: SITO + "/" },
      { "@type": "ListItem", position: 2, name: H.briciola, item: url } ] },
    { "@type": "FAQPage", mainEntity: faq }
  ];
  return '<script type="application/ld+json">\n  ' + JSON.stringify({ "@context": "https://schema.org", "@graph": grafo }) + "\n  </script>";
}
function comuni(html, l, descrizione) {
  html = una(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, function () { return jsonld(l, descrizione); }, "dati strutturati");
  html = una(html, /<ol class="barre" id="classifica">[\s\S]*?<\/ol>/, function () { return classifica(l); }, "classifica");
  html = una(html, /<!-- podio -->[\s\S]*?<!-- \/podio -->/, function () { return sulPodio(l); }, "podio");
  html = una(html, /<!-- fonti sezioni -->[\s\S]*?<!-- \/fonti sezioni -->/, function () { return fonti(l); }, "fonti sezioni");
  html = una(html, /<!-- luoghi -->[\s\S]*?<!-- \/luoghi -->/, function () { return luoghi(l); }, "luoghi");
  html = una(html, /<!-- parole -->[\s\S]*?<!-- \/parole -->/, function () { return parole(l); }, "parole");
  // gli articoli sulla bora nella lingua della pagina (quanta-bora/articoli.mjs, 21 dic 2026)
  html = una(html, /<!-- articoli -->[\s\S]*?<!-- \/articoli -->/, function () { return elenco(l); }, "articoli");
  // la riga coi numeri scritti nell'HTML, dal diario della bora (diario.mjs, 28 dic 2026)
  html = una(html, /<!-- ultima -->[\s\S]*?<!-- \/ultima -->/, function () { return ultima(l); }, "ultima giornata di bora");
  // «Guida alla bora» porta a «Come funziona la bora» nella lingua della pagina (28 dic 2026, prima era /bora-trieste/)
  html = una(html, /<a href="[^"]*" data-i18n="guidaBora">/, function () { return '<a href="' + percorso(ARTICOLI.find(function (a) { return a.id === "come-funziona"; }), l) + '" data-i18n="guidaBora">'; }, "guida alla bora");
  // il menu e il suo pulsante (menu.mjs, 22 dic 2026)
  html = una(html, /<!-- pulsante menu -->[\s\S]*?<!-- \/pulsante menu -->/, function () { return "<!-- pulsante menu -->" + pulsante(l) + "<!-- /pulsante menu -->"; }, "pulsante menu");
  html = una(html, /<!-- menu -->[\s\S]*?<!-- \/menu -->/, function () { return menu(l, null); }, "menu");
  return html;
}

/* ---------- 1. la pagina italiana: solo classifica e dati strutturati ---------- */
if (!descrizioneIt) throw new Error("Non trovo la descrizione della pagina italiana");
const italiano = comuni(sorgente, "it", descrizioneIt);
if (italiano !== sorgente) writeFileSync(MODELLO, italiano);

/* ---------- 2. le altre lingue ---------- */
for (const l of ["en", "de", "sl"]) {
  const H = TESTA[l];
  let html = comuni(italiano, l, H.description);
  html = una(html, '<html lang="it"', '<html lang="' + l + '"', "html lang");
  html = una(html, "<head>\n", "<head>\n  <!-- generata da quanta-bora/lingue.mjs dalla pagina italiana: non modificare a mano -->\n", "head");
  html = una(html, /<title>[^<]*<\/title>/, "<title>" + esc(H.title) + "</title>", "title");
  html = una(html, /<meta name="description" content="[^"]*" \/>/, '<meta name="description" content="' + esc(H.description) + '" />', "description");
  html = una(html, /<link rel="canonical" href="[^"]*" \/>/, '<link rel="canonical" href="' + SITO + PAGINE[l] + '" />', "canonical");
  html = una(html, /<meta property="og:title" content="[^"]*" \/>/, '<meta property="og:title" content="' + esc(H.ogTitle) + '" />', "og:title");
  html = una(html, /<meta property="og:description" content="[^"]*" \/>/, '<meta property="og:description" content="' + esc(H.ogDescription) + '" />', "og:description");
  html = una(html, /<meta property="og:url" content="[^"]*" \/>/, '<meta property="og:url" content="' + SITO + PAGINE[l] + '" />', "og:url");
  html = una(html, /<meta property="og:image:alt" content="[^"]*" \/>/, '<meta property="og:image:alt" content="' + esc(H.ogImageAlt) + '" />', "og:image:alt");
  // og:locale: prima la lingua della pagina, poi le altre
  const locali = '  <meta property="og:locale" content="' + LOCALE[l] + '" />\n' +
    Object.keys(LOCALE).filter(function (x) { return x !== l; }).map(function (x) {
      return '  <meta property="og:locale:alternate" content="' + LOCALE[x] + '" />\n';
    }).join("");
  html = una(html, /(?:  <meta property="og:locale(?::alternate)?" content="[^"]*" \/>\n)+/, locali, "og:locale");
  // i testi con data-i18n, già tradotti nell'HTML (JavaScript poi li riscrive uguali)
  html = html.replace(/(<(\w+)\b[^>]*\sdata-i18n="(\w+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, function (m, apre, tag, k, dentro, chiude) {
    if (tt(l, k) == null) throw new Error("Manca il testo " + k);
    return apre + tt(l, k) + chiude;
  });
  ["barraLabel", "aggiorna", "meteoLabel", "graficoLabel"].forEach(function (k) {
    html = una(html, 'aria-label="' + T.it[k] + '"', 'aria-label="' + esc(tt(l, k)) + '"', "aria-label " + k);
  });
  // IT EN DE SL: la lingua di questa pagina è quella segnata
  html = una(html, 'data-lingua="it" aria-current="page"', 'data-lingua="it"', "lingua it");
  html = una(html, 'data-lingua="' + l + '">', 'data-lingua="' + l + '" aria-current="page">', "lingua " + l);
  if (l === "en" || l === "de") html = una(html, 'href="/guida/quanta-bora/#archivio"', 'href="/guida/quanta-bora/?lang=' + l + '#archivio"', "archivio");
  const mancanti = Object.keys(T.it).filter(function (k) { return T[l][k] == null; });
  if (mancanti.length) console.warn(l + ": testi presi dall'italiano: " + mancanti.join(", "));
  mkdirSync(join(CARTELLA, l), { recursive: true });
  writeFileSync(join(CARTELLA, l, "index.html"), html);
  console.log("scritta /quanta-bora/" + l + "/");
}

/* ---------- 3. i testi dello schermo per i locali (/schermo/), presi dallo stesso dizionario ---------- */
const SCHERMO = {
  it: { molo: "dal molo di Trieste", invito: "Sul telefono, con le webcam" },
  en: { molo: "from Trieste pier", invito: "On your phone, with webcams" },
  de: { molo: "von der Mole in Triest", invito: "Auf dem Handy, mit Webcams" },
  sl: { molo: "s pomola v Trstu", invito: "Na telefonu, s kamerami" }
};
const CHIAVI = ["titolo", "raffiche", "media", "vivo", "vecchio", "alle", "da8", "nomi", "s_errore", "v_errore", "v_vecchio", "v_calma", "v_niente",
  "v_borin", "v_bora", "v_forte", "v_fortissima", "v_storica"];
const testi = Object.fromEntries(Object.keys(PAGINE).map(function (l) {
  return [l, Object.assign(Object.fromEntries(CHIAVI.map(function (k) { return [k, tt(l, k)]; })), SCHERMO[l])];
}));
writeFileSync(join(CARTELLA, "..", "schermo", "testi.js"),
  "/* scritto da quanta-bora/lingue.mjs dal dizionario di /quanta-bora/: non modificare a mano */\nwindow.VT_TESTI = " + JSON.stringify(testi, null, 1) + ";\n");
console.log("scritto /schermo/testi.js");
console.log("pagina italiana: " + (italiano !== sorgente ? "aggiornata (classifica e dati strutturati)" : "invariata"));

/* ---------- 4. le date vere in sitemap.xml ---------- */
await import("../sitemap-date.mjs");
