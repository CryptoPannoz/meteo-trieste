/* quanta-bora/articoli.mjs (21 dic 2026)

   Scrive gli articoli sulla bora per chi visita Trieste: dieci articoli, ognuno in italiano, inglese,
   tedesco e sloveno, ognuno con il suo indirizzo nella cartella della sua lingua:
     /quanta-bora/<slug>/   /quanta-bora/en/<slug>/   /quanta-bora/de/<slug>/   /quanta-bora/sl/<slug>/
   La pagina live della stessa lingua fa da indice (elenco «Capire la bora»).

   I testi stanno in quanta-bora/articoli/<id>.json (un file per articolo, quattro lingue dentro);
   le illustrazioni in quanta-bora/articoli/img/ (fatte con Higgsfield, segnate come illustrazioni).
   Le pagine scritte qui non si toccano a mano: si cambia il JSON e si rilancia, dalla cartella del sito:
     node quanta-bora/articoli.mjs
   Lo script controlla i testi, scrive le 40 pagine, aggiorna sitemap.xml e admin/pagine-nuove.json, poi
   lancia quanta-bora/lingue.mjs (che rifà le pagine live con l'elenco degli articoli). */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CARTELLA as DATI, SITO, LINGUE, LIVE, PUBBLICATO, ORDINE, ARTICOLI, percorso, esc } from "./articoli/dati.mjs";

const QB = join(DATI, "..");            // quanta-bora/
const RADICE = join(QB, "..");          // il sito
const SEGNO = "generata da quanta-bora/articoli.mjs";
const VERSIONE = "20261221";

const UI = {
  it: { marchio: "la bora in diretta", live: "Quanta bora c'è", liveTitolo: "Quanta bora c'è adesso a Trieste",
    liveSommario: "Le raffiche in diretta dal molo ogni 15 minuti, il grafico di oggi, la classifica delle grandi bore e le webcam.",
    adesso: "Quanta bora c'è adesso a Trieste? Le raffiche in diretta dal molo", altri: "Altri articoli sulla bora",
    faq: "Domande frequenti", fonti: "Fonti", illustrazione: "Illustrazione, non è una fotografia.", firma: "Un progetto di",
    tema: "Tema chiaro o scuro", percorso: "Sei qui", fonteVento: "Il vento di adesso: Protezione Civile della Regione Friuli Venezia Giulia, stazione di Trieste sul molo",
    data: "it-IT", inLanguage: "it-IT", og: "it_IT", nomeBora: "Bora (vento)", wiki: "https://it.wikipedia.org/wiki/Bora" },
  en: { marchio: "the Bora live", live: "Bora now", liveTitolo: "How much Bora is blowing in Trieste now",
    liveSommario: "Live gusts from the pier every 15 minutes, today's chart, the great Bora league table and the city webcams.",
    adesso: "How much Bora is blowing in Trieste now? Live gusts from the pier", altri: "More about the Bora",
    faq: "Questions people ask", fonti: "Sources", illustrazione: "Illustration, not a photograph.", firma: "A project by",
    tema: "Light or dark theme", percorso: "You are here", fonteVento: "Wind right now: Civil Protection of the Friuli Venezia Giulia Region, Trieste station on the pier",
    data: "en-GB", inLanguage: "en", og: "en_GB", nomeBora: "Bora (wind)", wiki: "https://en.wikipedia.org/wiki/Bora_(wind)" },
  de: { marchio: "die Bora live", live: "Bora jetzt", liveTitolo: "Wie viel Bora weht jetzt in Triest",
    liveSommario: "Böen live von der Mole alle 15 Minuten, der Verlauf von heute, die Rangliste der großen Boras und die Webcams der Stadt.",
    adesso: "Wie viel Bora weht jetzt in Triest? Böen live von der Mole", altri: "Mehr zur Bora",
    faq: "Häufige Fragen", fonti: "Quellen", illustrazione: "Illustration, kein Foto.", firma: "Ein Projekt von",
    tema: "Helles oder dunkles Design", percorso: "Sie sind hier", fonteVento: "Wind jetzt: Zivilschutz der Region Friaul-Julisch Venetien, Station Triest auf der Mole",
    data: "de-DE", inLanguage: "de", og: "de_DE", nomeBora: "Bora (Wind)", wiki: "https://de.wikipedia.org/wiki/Bora_(Wind)" },
  sl: { marchio: "burja v živo", live: "Burja zdaj", liveTitolo: "Kako močno piha burja v Trstu zdaj",
    liveSommario: "Sunki v živo s pomola vsakih 15 minut, današnji graf, lestvica velikih burij in mestne spletne kamere.",
    adesso: "Kako močno piha burja v Trstu zdaj? Sunki v živo s pomola", altri: "Več o burji",
    faq: "Pogosta vprašanja", fonti: "Viri", illustrazione: "Ilustracija, ne fotografija.", firma: "Avtor projekta:",
    tema: "Svetla ali temna tema", percorso: "Tukaj ste", fonteVento: "Veter zdaj: Civilna zaščita Furlanije - Julijske krajine, tržaška postaja na pomolu",
    data: "sl-SI", inLanguage: "sl", og: "sl_SI", nomeBora: "Burja", wiki: "https://sl.wikipedia.org/wiki/Burja" }
};

/* il testo alternativo delle illustrazioni, per lingua */
const ALT = {
  "come-funziona": {
    it: "Illustrazione: l'aria fredda scende dall'altopiano sulla città e sul mare, con le onde che si rompono contro il molo.",
    en: "Illustration: cold air pours down from the plateau onto the city and the sea, with waves breaking against the pier.",
    de: "Illustration: Kalte Luft stürzt vom Hochplateau auf die Stadt und das Meer, Wellen brechen an der Mole.",
    sl: "Ilustracija: hladen zrak se s planote spušča na mesto in morje, valovi se lomijo ob pomolu." },
  "dove-nasce": {
    it: "Illustrazione: l'aria fredda passa da un valico tra le montagne e scende verso la costa, sotto una nube ferma sulla cresta.",
    en: "Illustration: cold air spills through a mountain pass down to the coast, under a cloud resting on the ridge.",
    de: "Illustration: Kalte Luft strömt durch einen Pass hinunter zur Küste, über dem Kamm liegt eine Wolke.",
    sl: "Ilustracija: hladen zrak se skozi prelaz spušča proti obali, nad grebenom miruje oblak." },
  "chiara-scura": {
    it: "Illustrazione in due metà: lo stesso lungomare con la bora chiara, col sole, e con la bora scura, sotto la pioggia.",
    en: "Illustration in two halves: the same seafront with a clear Bora in the sun and a dark Bora in the rain.",
    de: "Illustration in zwei Hälften: dieselbe Uferpromenade bei heller Bora in der Sonne und bei dunkler Bora im Regen.",
    sl: "Ilustracija v dveh delih: isto nabrežje ob jasni burji v soncu in ob temni burji v dežju." },
  "trieste-con-la-bora": {
    it: "Illustrazione: persone in cappotto camminano piegate dal vento su un molo di pietra, con le onde che saltano oltre il bordo.",
    en: "Illustration: people in winter coats lean into the wind on a stone pier as waves spray over the edge.",
    de: "Illustration: Menschen in Wintermänteln stemmen sich auf einer Steinmole gegen den Wind, Gischt spritzt über den Rand.",
    sl: "Ilustracija: ljudje v plaščih se na kamnitem pomolu upirajo vetru, valovi pljuskajo čez rob." },
  "bura-burja": {
    it: "Illustrazione: montagne di roccia nuda che cadono in mare, una nube lunga sulla cresta e un piccolo porto ai piedi.",
    en: "Illustration: bare limestone mountains dropping into the sea, a long cloud on the ridge and a small harbour below.",
    de: "Illustration: kahle Kalkberge, die ins Meer abfallen, eine lange Wolke auf dem Kamm und ein kleiner Hafen darunter.",
    sl: "Ilustracija: gole apnenčaste gore se spuščajo v morje, na grebenu dolg oblak, spodaj majhno pristanišče." },
  "bora-maestrale": {
    it: "Illustrazione: cipressi piegati dal mistral accanto a una casa di pietra in Provenza, sotto un cielo limpido.",
    en: "Illustration: cypress trees bent by the mistral beside a stone farmhouse in Provence, under a clear sky.",
    de: "Illustration: Zypressen, vom Mistral gebogen, neben einem Steinhaus in der Provence, unter klarem Himmel.",
    sl: "Ilustracija: cipre, ki jih upogiba mistral, ob kamniti hiši v Provansi pod jasnim nebom." },
  "bora-grecale": {
    it: "Illustrazione: un porticciolo di un'isola greca con le case bianche e le barche agitate dal vento di nord-est.",
    en: "Illustration: a Greek island harbour with white houses and boats tugging at their moorings in a north-east wind.",
    de: "Illustration: ein griechischer Inselhafen mit weißen Häusern und Booten, die im Nordostwind an den Leinen zerren.",
    sl: "Ilustracija: pristan na grškem otoku z belimi hišami in čolni, ki jih premetava severovzhodni veter." },
  "nome-bora": {
    it: "Illustrazione: una rosa dei venti antica con le teste dei venti che soffiano dai bordi e un veliero in basso.",
    en: "Illustration: an old wind rose with the heads of the winds blowing from its edges and a sailing ship below.",
    de: "Illustration: eine alte Windrose mit blasenden Windköpfen am Rand und einem Segelschiff darunter.",
    sl: "Ilustracija: stara vetrovnica z glavami vetrov, ki pihajo z robov, spodaj jadrnica." },
  "borea": {
    it: "Illustrazione: Borea, il dio alato del vento del nord, soffia sul mare in tempesta, disegnato come un rilievo antico.",
    en: "Illustration: Boreas, the winged god of the north wind, blowing over a stormy sea, drawn like an ancient relief.",
    de: "Illustration: Boreas, der geflügelte Gott des Nordwinds, bläst über das stürmische Meer, gezeichnet wie ein antikes Relief.",
    sl: "Ilustracija: Borej, krilati bog severnega vetra, piha nad razburkanim morjem, narisan kot antični relief." },
  "tergeste": {
    it: "Illustrazione: una città romana sul colle sopra una baia, con il teatro nel pendio, il tempio in cima e i cipressi piegati dal vento.",
    en: "Illustration: a Roman town on a hill above a bay, with a theatre in the slope, a temple on top and cypresses bent by the wind.",
    de: "Illustration: eine römische Stadt am Hang über einer Bucht, mit Theater, Tempel auf dem Hügel und Zypressen im Wind.",
    sl: "Ilustracija: rimsko mesto na griču nad zalivom, z gledališčem v pobočju, templjem na vrhu in cipresami v vetru." }
};

/* ---------- controlli: se un testo non va, lo script si ferma prima di scrivere ---------- */
const TAG_OK = ["p", "h2", "h3", "ul", "ol", "li", "strong", "em", "a", "table", "thead", "tbody", "tr", "th", "td", "br"];
const VIETATE = {   // tono da pubblicità (regola di Alberto «niente AI slop»): avviso, non errore
  it: ["scopri", "immergiti", "affascinante", "incredibile", "magico", "magica", "nel cuore di", "un viaggio"],
  en: ["discover", "fascinating", "journey", "amazing", "breathtaking", "immerse", "in the heart of", "nestled"],
  de: ["entdecken", "faszinierend", "atemberaubend", "eintauchen", "im herzen"],
  sl: ["odkrijte", "čaroben", "čarobn", "osupljiv", "fascinant"]
};
const errori = [], avvisi = [];
function controlla(a) {
  const id = a.id;
  if (!ALT[id]) errori.push(id + ": manca il testo alternativo dell'illustrazione (ALT)");
  if (!existsSync(join(DATI, "img", id + ".webp"))) errori.push(id + ": manca l'illustrazione img/" + id + ".webp");
  if (!Array.isArray(a.fonti) || !a.fonti.length) errori.push(id + ": nessuna fonte");
  LINGUE.forEach(function (l) {
    const x = a[l];
    if (!x) { errori.push(id + ": manca la lingua " + l); return; }
    ["slug", "titoloSeo", "titolo", "descrizione", "sommario", "corpo", "faq"].forEach(function (k) {
      if (!x[k] || (Array.isArray(x[k]) && !x[k].length)) errori.push(id + "/" + l + ": manca " + k);
    });
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x.slug || "")) errori.push(id + "/" + l + ": slug non valido «" + x.slug + "»");
    if (["en", "de", "sl", "articoli"].indexOf(x.slug) >= 0) errori.push(id + "/" + l + ": slug riservato");
    const corpo = x.corpo || "";
    (corpo.match(/<\/?([a-zA-Z0-9]+)/g) || []).forEach(function (t) {
      const n = t.replace(/[<\/]/g, "").toLowerCase();
      if (TAG_OK.indexOf(n) < 0) errori.push(id + "/" + l + ": tag non ammesso <" + n + ">");
    });
    if (/\sclass=|\sstyle=/.test(corpo)) errori.push(id + "/" + l + ": attributi class/style nel corpo");
    (corpo.match(/\{\{[^}]*\}\}/g) || []).forEach(function (seg) {
      const m = seg.match(/^\{\{(live|art:([a-z-]+))\}\}$/);
      if (!m) errori.push(id + "/" + l + ": segnaposto sconosciuto " + seg);
      else if (m[2] && ORDINE.indexOf(m[2]) < 0) errori.push(id + "/" + l + ": articolo sconosciuto " + seg);
    });
    const tutto = [x.titolo, x.titoloSeo, x.descrizione, x.sommario, corpo.replace(/<[^>]+>/g, " ")]
      .concat((x.faq || []).map(function (f) { return f.q + " " + f.a; })).join(" ");
    if (/!/.test(tutto)) avvisi.push(id + "/" + l + ": punto esclamativo");
    if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(tutto)) errori.push(id + "/" + l + ": emoji");
    const lunghi = (tutto.match(/—/g) || []).length;
    if (lunghi > 2) avvisi.push(id + "/" + l + ": " + lunghi + " trattini lunghi");
    (VIETATE[l] || []).forEach(function (p) { if (tutto.toLowerCase().indexOf(p) >= 0) avvisi.push(id + "/" + l + ": «" + p + "»"); });
    if ((x.titoloSeo || "").length > 65) avvisi.push(id + "/" + l + ": titoloSeo di " + x.titoloSeo.length + " caratteri");
    const d = (x.descrizione || "").length;
    if (d < 110 || d > 165) avvisi.push(id + "/" + l + ": descrizione di " + d + " caratteri");
  });
}
ARTICOLI.forEach(controlla);
LINGUE.forEach(function (l) {   // due articoli con lo stesso indirizzo
  const visti = {};
  ARTICOLI.forEach(function (a) { if (visti[a[l].slug]) errori.push(l + ": slug ripetuto " + a[l].slug); visti[a[l].slug] = 1; });
});
const mancano = ORDINE.filter(function (id) { return !ARTICOLI.some(function (a) { return a.id === id; }); });
if (mancano.length) avvisi.push("articoli che non ci sono ancora: " + mancano.join(", "));
avvisi.forEach(function (x) { console.warn("avviso: " + x); });
if (errori.length) { errori.forEach(function (x) { console.error("errore: " + x); }); process.exit(1); }

/* ---------- pezzi della pagina ---------- */
function dataLunga(l) {
  return new Intl.DateTimeFormat(UI[l].data, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(PUBBLICATO + "T12:00:00Z"));
}
function trova(id) { return ARTICOLI.find(function (a) { return a.id === id; }); }
function corpo(a, l) {
  return a[l].corpo
    .replace(/\{\{live\}\}/g, LIVE[l])
    .replace(/\{\{art:([a-z-]+)\}\}/g, function (m, id) {
      const b = trova(id);
      return b ? percorso(b, l) : LIVE[l];   // articolo non ancora scritto: si va alla pagina live
    })
    .replace(/<a href="https:\/\/ventotrieste\.info\//g, '<a href="/')   // pagine del sito: link interni
    .replace(/<a href="(https?:\/\/[^"]+)">/g, '<a href="$1" target="_blank" rel="noopener">')
    .replace(/<table>/g, '<div class="tabella"><table>').replace(/<\/table>/g, "</table></div>")
    .replace(/<h2>/g, "\n        <h2>").replace(/<p>/g, "\n        <p>").replace(/<(ul|ol|div class="tabella")>/g, "\n        <$1>");
}
function testa(a, l) {
  const x = a[l], url = SITO + percorso(a, l), img = SITO + "/quanta-bora/articoli/img/" + a.id + ".jpg";
  const alternati = LINGUE.map(function (k) {
    return '  <link rel="alternate" hreflang="' + k + '" href="' + SITO + percorso(a, k) + '" />';
  }).join("\n") + '\n  <link rel="alternate" hreflang="x-default" href="' + SITO + percorso(a, "en") + '" />';
  const locali = '  <meta property="og:locale" content="' + UI[l].og + '" />\n' + LINGUE.filter(function (k) { return k !== l; })
    .map(function (k) { return '  <meta property="og:locale:alternate" content="' + UI[k].og + '" />'; }).join("\n");
  const grafo = [
    { "@type": "Article", "@id": url + "#articolo", headline: x.titolo, description: x.descrizione, inLanguage: UI[l].inLanguage,
      mainEntityOfPage: url, image: { "@type": "ImageObject", url: img, width: 1200, height: 675, caption: ALT[a.id][l] },
      datePublished: PUBBLICATO, dateModified: PUBBLICATO,
      author: { "@type": "Person", name: "Alberto Broggi", url: "https://bebroggi.it/" },
      publisher: { "@type": "Organization", name: "Vento Trieste", url: SITO + "/", logo: { "@type": "ImageObject", url: SITO + "/icon-512.png" } },
      isPartOf: { "@type": "WebSite", name: "Vento Trieste", url: SITO + "/" },
      about: { "@type": "Thing", name: UI[l].nomeBora, sameAs: UI[l].wiki },
      citation: a.fonti.map(function (f) { return f.url; }) },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Vento Trieste", item: SITO + "/" },
      { "@type": "ListItem", position: 2, name: UI[l].live, item: SITO + LIVE[l] },
      { "@type": "ListItem", position: 3, name: x.titolo, item: url } ] },
    { "@type": "FAQPage", mainEntity: x.faq.map(function (f) {
      return { "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } };
    }) }
  ];
  return `<!DOCTYPE html>
<html lang="${l}">
<head>
  <!-- ${SEGNO} da quanta-bora/articoli/${a.id}.json: non modificare a mano -->
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${esc(x.titoloSeo)} | Vento Trieste</title>
  <meta name="description" content="${esc(x.descrizione)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="author" content="Alberto Broggi" />
  <link rel="canonical" href="${url}" />
${alternati}
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Vento Trieste" />
${locali}
  <meta property="og:title" content="${esc(x.titolo)}" />
  <meta property="og:description" content="${esc(x.descrizione)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${img}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="675" />
  <meta property="og:image:alt" content="${esc(ALT[a.id][l])}" />
  <meta property="article:published_time" content="${PUBBLICATO}" />
  <meta property="article:author" content="Alberto Broggi" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&amp;display=swap" rel="stylesheet" />
  <link rel="preconnect" href="https://monitor.protezionecivile.fvg.it" crossorigin />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <meta name="theme-color" content="#07090c" />
  <script>(function(){try{var t=localStorage.getItem("vento-trieste-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}})();</script>
  <link rel="stylesheet" href="/quanta-bora/articoli/articoli.css?v=${VERSIONE}" />
  <script type="application/ld+json">
  ${JSON.stringify({ "@context": "https://schema.org", "@graph": grafo }).replace(/</g, "\\u003c")}
  </script>
</head>`;
}
const MARCHIO = '<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="96" fill="#07090c"/><path d="M101 184H288.2C338.6 184 338.6 112 288.2 112C259.4 112 255.8 140.8 273.8 151.6M101 292H389C439.4 292 439.4 220 389 220C360.2 220 356.6 248.8 374.6 259.6M101 400H252.2" fill="none" stroke="#f0f43c" stroke-width="32.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SOLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8"/></svg>';

function pagina(a, l) {
  const x = a[l], U = UI[l], img = "/quanta-bora/articoli/img/" + a.id;
  const lingue = LINGUE.map(function (k) {
    return '<a href="' + percorso(a, k) + '" hreflang="' + k + '" lang="' + k + '" data-lingua="' + k + '"' + (k === l ? ' aria-current="page"' : "") + ">" + k.toUpperCase() + "</a>";
  }).join("\n          ");
  const faq = x.faq.map(function (f) {
    return "\n          <details><summary>" + esc(f.q) + "</summary><p>" + esc(f.a) + "</p></details>";
  }).join("");
  const fonti = a.fonti.map(function (f) {
    return '\n          <li><a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.titolo) + "</a></li>";
  }).join("");
  const altri = ['\n          <li><a href="' + LIVE[l] + '"><b>' + esc(U.liveTitolo) + "</b><span>" + esc(U.liveSommario) + "</span></a></li>"]
    .concat(ARTICOLI.filter(function (b) { return b.id !== a.id; }).map(function (b) {
      return '\n          <li><a href="' + percorso(b, l) + '"><b>' + esc(b[l].titolo) + "</b><span>" + esc(b[l].sommario) + "</span></a></li>";
    })).join("");
  return testa(a, l) + `
<body>
  <div class="wrap">
    <header class="testata">
      <a class="marchio" href="${LIVE[l]}">
        ${MARCHIO}
        <span><b>Vento Trieste</b><small>${esc(U.marchio)}</small></span>
      </a>
      <div class="comandi">
        <nav class="lingue" aria-label="Lingua · Language · Sprache · Jezik">
          ${lingue}
        </nav>
        <button class="tema" id="tema" type="button" aria-label="${esc(U.tema)}">
          ${SOLE}
        </button>
      </div>
    </header>
    <nav class="briciole" aria-label="${esc(U.percorso)}"><a href="/">Vento Trieste</a><span aria-hidden="true">/</span><a href="${LIVE[l]}">${esc(U.live)}</a></nav>

    <main>
      <article>
        <h1>${esc(x.titolo)}</h1>
        <p class="meta">Alberto Broggi · <time datetime="${PUBBLICATO}">${dataLunga(l)}</time></p>
        <a class="adesso" id="adesso" href="${LIVE[l]}" data-articolo="${a.id}"><i aria-hidden="true"></i><span>${esc(U.adesso)}</span></a>
        <figure class="illustrazione">
          <picture>
            <source type="image/webp" srcset="${img}-720.webp 720w, ${img}.webp 1200w" sizes="(min-width: 720px) 688px, 100vw" />
            <img src="${img}.jpg" width="1200" height="675" alt="${esc(ALT[a.id][l])}" fetchpriority="high" />
          </picture>
          <figcaption>${esc(U.illustrazione)}</figcaption>
        </figure>
        <div class="corpo">${corpo(a, l)}
        </div>
        <section class="faq" aria-labelledby="t-faq">
          <h2 class="sez" id="t-faq">${esc(U.faq)}</h2>${faq}
        </section>
        <section class="fonti" aria-labelledby="t-fonti">
          <h2 class="sez" id="t-fonti">${esc(U.fonti)}</h2>
          <ol>${fonti}
          </ol>
        </section>
      </article>

      <section class="altri" aria-labelledby="t-altri">
        <h2 class="sez" id="t-altri">${esc(U.altri)}</h2>
        <ul class="altro">${altri}
        </ul>
      </section>
    </main>

    <footer>
      <p>${esc(U.fonteVento)} (<a href="https://monitor.protezionecivile.fvg.it/licenza" target="_blank" rel="noopener">CC BY 4.0</a>).</p>
      <p>${esc(U.firma)} <a href="https://bebroggi.it/" rel="author">Alberto Broggi</a> · <a href="${LIVE[l]}">${esc(U.live)}</a> · <a href="/">ventotrieste.info</a></p>
    </footer>
  </div>

  <script src="/quanta-bora/articoli/pagina.js?v=${VERSIONE}" defer></script>
  <!-- GoatCounter (statistiche anonime, senza cookie) + eventi dei clic (/eventi.js) -->
  <script data-goatcounter="https://ventotrieste.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
  <script src="/eventi.js?v=20261107" defer></script>
  <script src="/vt-app.js?v=20261222m" defer></script>
</body>
</html>
`;
}

/* ---------- 1. le pagine ---------- */
let scritte = 0;
ARTICOLI.forEach(function (a) {
  LINGUE.forEach(function (l) {
    const dir = join(RADICE, percorso(a, l));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), pagina(a, l));
    scritte++;
  });
});
console.log("scritte " + scritte + " pagine di " + ARTICOLI.length + " articoli");

/* pagine di articoli rimaste da un indirizzo vecchio (slug cambiato): si segnalano, non si cancellano */
const attuali = new Set(ARTICOLI.flatMap(function (a) { return LINGUE.map(function (l) { return percorso(a, l); }); }));
LINGUE.forEach(function (l) {
  const base = join(RADICE, LIVE[l]);
  readdirSync(base, { withFileTypes: true }).filter(function (d) { return d.isDirectory(); }).forEach(function (d) {
    const f = join(base, d.name, "index.html"), p = LIVE[l] + d.name + "/";
    if (existsSync(f) && readFileSync(f, "utf8").indexOf(SEGNO) >= 0 && !attuali.has(p)) console.warn("avviso: " + p + " è una pagina vecchia: cancellala a mano");
  });
});

/* ---------- 2. sitemap.xml: un blocco tra due commenti ---------- */
function blocco(testo, apre, chiude, dentro, nome) {
  const i = testo.indexOf(apre), j = testo.indexOf(chiude);
  if (i < 0 || j < i) throw new Error(nome + ": non trovo i commenti " + apre + " … " + chiude);
  return testo.slice(0, i + apre.length) + dentro + testo.slice(j);
}
const fileMappa = join(RADICE, "sitemap.xml");
let mappa = readFileSync(fileMappa, "utf8");
const urlMappa = ARTICOLI.flatMap(function (a) {
  const alt = LINGUE.map(function (k) { return '<xhtml:link rel="alternate" hreflang="' + k + '" href="' + SITO + percorso(a, k) + '"/>'; }).join("") +
    '<xhtml:link rel="alternate" hreflang="x-default" href="' + SITO + percorso(a, "en") + '"/>';
  return LINGUE.map(function (l) {
    return "\n  <url><loc>" + SITO + percorso(a, l) + "</loc><lastmod>" + PUBBLICATO + "</lastmod>" + alt +
      "<image:image><image:loc>" + SITO + "/quanta-bora/articoli/img/" + a.id + ".jpg</image:loc></image:image></url>";
  });
}).join("");
mappa = blocco(mappa, "<!-- articoli sulla bora: scritti da quanta-bora/articoli.mjs -->", "\n  <!-- /articoli sulla bora -->", urlMappa, "sitemap.xml");
writeFileSync(fileMappa, mappa);
console.log("sitemap.xml: " + ARTICOLI.length * LINGUE.length + " indirizzi di articoli");

/* ---------- 3. /admin, scheda «Pagine nuove»: una riga per articolo con le visite delle quattro lingue ---------- */
// admin/pagine-nuove.json (22 dic 2026): lo legge il Worker di /admin; le righe degli articoli hanno eventi "articolo-bora:…"
const filePagine = join(RADICE, "admin", "pagine-nuove.json");
const pagine = JSON.parse(readFileSync(filePagine, "utf8"));
const diArticolo = function (p) { return String(p.eventi || "").indexOf("articolo-bora:") === 0; };
const righe = ARTICOLI.map(function (a) {
  return { percorso: percorso(a, "it"), percorsi: LINGUE.map(function (l) { return percorso(a, l); }),
    nome: "Bora spiegata · " + a.it.titolo, dal: PUBBLICATO, eventi: "articolo-bora:" + a.id + ":" };
});
const primo = pagine.findIndex(diArticolo), dove = primo < 0 ? pagine.length : primo;
const nuove = pagine.slice(0, dove).concat(righe, pagine.slice(dove).filter(function (p) { return !diArticolo(p); }));
writeFileSync(filePagine, "[\n" + nuove.map(function (p) { return "  " + JSON.stringify(p); }).join(",\n") + "\n]\n");
console.log("pagine-nuove.json: " + ARTICOLI.length + " righe di articoli");

/* ---------- 4. le pagine live con l'elenco degli articoli ---------- */
await import("./lingue.mjs");
