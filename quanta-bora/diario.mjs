/* quanta-bora/diario.mjs (28 dic 2026)

   Il diario della bora: tutte le giornate con raffiche di bora da 40 km/h in su misurate al molo di Trieste
   (Protezione Civile FVG, stazione 212, CC BY 4.0), dal 1° novembre 2025: prima l'archivio della stazione è vuoto.
   Una pagina per lingua (DIARIO in articoli/dati.mjs) e, nella pagina live, la riga «Ultima giornata di bora».
   Serve anche a Google: sono numeri nostri scritti nell'HTML, aggiornati quando la bora soffia.

   Uso, dalla cartella del sito:
     node quanta-bora/diario.mjs                    legge gli ultimi 10 giorni; se non cambia niente non scrive niente
     node quanta-bora/diario.mjs --rifai            riscrive le pagine senza leggere i dati (testi o stile cambiati)
     node quanta-bora/diario.mjs --dal=2025-11-01   rilegge tutto da quel giorno

   Lo lancia da solo .github/workflows/diario-bora.yml, tre volte al giorno. Alla fine passa da lingue.mjs, che
   rifà le quattro pagine live e le date di sitemap.xml. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CARTELLA as DATI, SITO, LINGUE, LIVE, DIARIO, MARCHIO, ARTICOLI, esc, percorso } from "./articoli/dati.mjs";
import { FILE, SOGLIA, FORTE, FORTISSIMA, STORICA, leggi, giornate, dodiciMesi, data } from "./diario-dati.mjs";
import { menu, pulsante, VERSIONE_MENU } from "./menu.mjs";

const RADICE = join(DATI, "..", "..");
const STAZIONE = "https://monitor.protezionecivile.fvg.it/api/stations/212/measures";
const KMH = 3.6, CORREZIONE = -10, BORA_A = 120, GIORNO = 864e5, VERSIONE = "20261228a", NATO = "2026-12-28";
const opzioni = process.argv.slice(2), rifai = opzioni.includes("--rifai");
const dal = (opzioni.find(function (o) { return o.startsWith("--dal="); }) || "").slice(6);

/* ---------- 1. le misure ---------- */
const ROMA = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
function roma(ms) { const p = ROMA.format(new Date(ms)).split(" "); return { g: p[0], ora: p[1] }; }
function utc(ms) { return new Date(ms).toISOString().slice(0, 19).replace("T", " "); }
async function sensore(id, da, a) {
  const url = STAZIONE + "?sensor_id=" + id + "&from=" + encodeURIComponent(utc(da)) + "&to=" + encodeURIComponent(utc(a));
  for (let prova = 1; ; prova++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      if (!Array.isArray(j.measures)) throw new Error("risposta senza misure");
      return new Map(j.measures.filter(function (m) { return m.sensor_id === id && typeof m.value === "number"; })
        .map(function (m) { return [m.dt, m.value]; }));
    } catch (e) {
      if (prova === 3) throw new Error("sensore " + id + " dal " + utc(da) + ": " + e.message);
      await new Promise(function (ok) { setTimeout(ok, prova * 4000); });
    }
  }
}
/* giorno per giorno: quante misure, la raffica di bora più forte con la sua ora, i quarti d'ora da SOGLIA in su */
async function misura(da, a) {
  const giorni = {}, pezzi = [];
  for (let t = da; t < a; t += 31 * GIORNO) pezzi.push([t, Math.min(a, t + 31 * GIORNO - 1000)]);
  for (const p of pezzi) {
    const [dir, media, raff] = await Promise.all([5, 6, 7].map(function (id) { return sensore(id, p[0], p[1]); }));
    [...media.keys()].sort().forEach(function (dt) {
      const quando = roma(Date.parse(dt.replace(" ", "T") + "Z"));
      const x = giorni[quando.g] || (giorni[quando.g] = { n: 0, max: 0, ora: "", quarti: 0 });
      const kmh = Math.round((raff.get(dt) ?? media.get(dt)) * KMH), deg = dir.get(dt);
      x.n++;
      if (deg == null || (deg + CORREZIONE + 360) % 360 >= BORA_A || kmh > 250) return;
      if (kmh > x.max) { x.max = kmh; x.ora = quando.ora; }
      if (kmh >= SOGLIA) x.quarti++;
    });
  }
  return giorni;
}

const diario = leggi();
if (!rifai) {
  const adesso = Date.now(), oggi = roma(adesso).g;
  const primo = dal || roma(adesso - 10 * GIORNO).g;
  const letti = await misura(Date.parse(primo + "T00:00:00Z") - 3 * 36e5, adesso + 9e5);
  if (!Object.keys(letti).length) throw new Error("nessuna misura dal molo: non tocco niente");
  const prima = JSON.stringify(diario.giorni);
  Object.keys(letti).filter(function (g) { return g >= primo && g >= diario.dal; }).forEach(function (g) {
    const x = letti[g], c = diario.giorni[g];
    if (x.max < SOGLIA) return;
    // se la stazione ha perso misure che avevamo già letto, resta il dato migliore
    if (c && x.n < 90 && (c[0] > x.max || c[2] > x.quarti)) { if (g !== oggi) c.length = 3; return; }
    diario.giorni[g] = [x.max, x.ora, x.quarti].concat(g === oggi ? [1] : []);
  });
  if (JSON.stringify(diario.giorni) === prima) { console.log("diario: niente di nuovo, non scrivo"); process.exit(0); }
  diario.letto = oggi;
  const ordinati = Object.keys(diario.giorni).sort();
  writeFileSync(FILE, "{\n" + ' "dal": ' + JSON.stringify(diario.dal) + ',\n "letto": ' + JSON.stringify(diario.letto) + ',\n "giorni": {\n' +
    ordinati.map(function (g) { return "  " + JSON.stringify(g) + ": " + JSON.stringify(diario.giorni[g]); }).join(",\n") + "\n }\n}\n");
}
const G = giornate(diario);
if (!G.length) throw new Error("diario.json è vuoto");
writeFileSync(join(DATI, "..", "diario.csv"), "data,raffica_bora_kmh,ora,ore_oltre_40_kmh\n" +
  G.slice().reverse().map(function (x) { return [x.g, x.kmh, x.ora, x.quarti / 4].join(","); }).join("\n") + "\n");

/* ---------- 2. i testi ---------- */
const T = {
  it: { inLanguage: "it-IT", og: "it_IT", marchio: "la bora in diretta", live: "Quanta bora c'è", qui: "Sei qui",
    titoloSeo: "Bora a Trieste giorno per giorno: date e raffiche",
    descrizione: "Tutte le giornate di bora a Trieste dal novembre 2025: data, raffica più forte in km/h, ora e durata, misurate al molo. Con le più forti e i giorni di bora mese per mese.",
    titolo: "Il diario della bora a Trieste", aggiornato: "Si aggiorna quando soffia la bora. Ultima giornata:",
    adesso: "Quanta bora c'è adesso a Trieste? Le raffiche in diretta dal molo",
    intro: function (n) { return "Tutte le giornate in cui la bora ha soffiato a Trieste con raffiche da almeno 40 km/h, misurate al molo. Dal " + n.dal + " sono <strong>" + n.bora + "</strong>: in " + n.forte + " la bora è stata forte, da 70 km/h in su, e in " + n.cento + " ha passato i 100. Le ore sono quelle con raffiche da 40 km/h in su."; },
    top: "Le dieci più forti", giorno: "Giorno", raffica: "Raffica", livello: "Bora", ore: "Ore", alle: "alle ", finora: "finora", meno: "meno di 1",
    liv: ["bora", "forte", "fortissima", "storica"],
    mese: function (n, f, k) { return (n === 1 ? "1 giornata" : n + " giornate") + (f ? ", " + f + " di bora forte" : "") + ". Massima " + k + " km/h"; }, nessuna: "nessuna giornata di bora", perMese: "Mese per mese",
    faq: "Domande", q1: "Quando c'è stata l'ultima bora a Trieste?", a1: function (u) { return "L'ultima giornata con raffiche da almeno 40 km/h è " + u.data + ": raffica più forte " + u.kmh + " km/h alle " + u.ora + (u.parziale ? ", finora." : "."); },
    q2: "Quanti giorni di bora ci sono in un anno a Trieste?", a2: function (d) { return "Nei dodici mesi da " + d.da + " a " + d.fino + " le giornate con raffiche di bora da almeno 40 km/h sono state " + d.bora + ", e in " + d.forte + " si sono superati i 70 km/h."; },
    q3: "Come sono contate le giornate?", a3: "La stazione del molo dà una misura ogni 15 minuti. Una giornata entra nel diario se almeno una raffica arriva a 40 km/h e il vento viene dal settore della bora, da nord a est-sud-est. Alla direzione misurata togliamo 10°, perché lì la bora arriva girata verso est. Il vento forte da altre direzioni, come i temporali da ovest, non conta.",
    fonte: "Fonte dei dati", fonteTesto: "stazione di Trieste sul molo, dati elaborati", csv: "Scarica la tabella (CSV)", altri: "Altro sulla bora",
    storiche: "Le grandi bore dal 1929, con foto e storie", liveTitolo: "Quanta bora c'è adesso a Trieste", firma: "Un progetto di" },
  en: { inLanguage: "en", og: "en_GB", marchio: "the Bora live", live: "Bora now", qui: "You are here",
    titoloSeo: "Bora wind in Trieste day by day: dates and gusts",
    descrizione: "Every Bora day in Trieste since November 2025: date, strongest gust in km/h, time and duration, measured on the pier. With the strongest days and the count month by month.",
    titolo: "The Bora diary of Trieste", aggiornato: "Updated whenever the Bora blows. Last day:",
    adesso: "How much Bora is blowing in Trieste now? Live gusts from the pier",
    intro: function (n) { return "Every day the Bora blew in Trieste with gusts of at least 40 km/h, measured on the pier. Since " + n.dal + " there have been <strong>" + n.bora + "</strong>: on " + n.forte + " the Bora was strong, 70 km/h or more, and on " + n.cento + " it passed 100. The hours are those with gusts of 40 km/h or more."; },
    top: "The ten strongest", giorno: "Day", raffica: "Gust", livello: "Bora", ore: "Hours", alle: "at ", finora: "so far", meno: "under 1",
    liv: ["Bora", "strong", "very strong", "historic"],
    mese: function (n, f, k) { return (n === 1 ? "1 day" : n + " days") + (f ? ", " + f + " with strong Bora" : "") + ". Top gust " + k + " km/h"; }, nessuna: "no Bora days", perMese: "Month by month",
    faq: "Questions", q1: "When was the last Bora in Trieste?", a1: function (u) { return "The last day with gusts of at least 40 km/h was " + u.data + ": strongest gust " + u.kmh + " km/h at " + u.ora + "."; },
    q2: "How many Bora days are there in a year in Trieste?", a2: function (d) { return "In the twelve months from " + d.da + " to " + d.fino + " there were " + d.bora + " days with Bora gusts of at least 40 km/h, and on " + d.forte + " of them they passed 70 km/h."; },
    q3: "How are the days counted?", a3: "The station on the pier gives one reading every 15 minutes. A day enters the diary if at least one gust reaches 40 km/h and the wind comes from the Bora sector, from north to east-south-east. We take 10° off the measured direction, because there the Bora arrives turned towards the east. Strong wind from other directions, such as thunderstorms from the west, does not count.",
    fonte: "Data source", fonteTesto: "Trieste station on the pier, processed data", csv: "Download the table (CSV)", altri: "More about the Bora",
    storiche: "The great Boras since 1929, with photos and stories", liveTitolo: "How much Bora is blowing in Trieste now", firma: "A project by" },
  de: { inLanguage: "de", og: "de_DE", marchio: "die Bora live", live: "Bora jetzt", qui: "Sie sind hier",
    titoloSeo: "Bora in Triest Tag für Tag: Daten und Böen",
    descrizione: "Alle Bora-Tage in Triest seit November 2025: Datum, stärkste Böe in km/h, Uhrzeit und Dauer, gemessen an der Mole. Mit den stärksten Tagen und der Zahl der Bora-Tage pro Monat.",
    titolo: "Das Bora-Tagebuch von Triest", aggiornato: "Wird aktualisiert, wenn die Bora weht. Letzter Tag:",
    adesso: "Wie viel Bora weht jetzt in Triest? Böen live von der Mole",
    intro: function (n) { return "Alle Tage, an denen die Bora in Triest mit Böen ab 40 km/h geweht hat, gemessen an der Mole. Seit dem " + n.dal + " sind es <strong>" + n.bora + "</strong>: An " + n.forte + " Tagen war die Bora stark, ab 70 km/h, an " + n.cento + " Tagen über 100. Gezählt sind die Stunden mit Böen ab 40 km/h."; },
    top: "Die zehn stärksten", giorno: "Tag", raffica: "Böe", livello: "Bora", ore: "Std.", alle: "um ", finora: "bisher", meno: "unter 1",
    liv: ["Bora", "stark", "sehr stark", "historisch"],
    mese: function (n, f, k) { return (n === 1 ? "1 Tag" : n + " Tage") + (f ? ", davon " + f + " mit starker Bora" : "") + ". Stärkste Böe " + k + " km/h"; }, nessuna: "kein Bora-Tag", perMese: "Monat für Monat",
    faq: "Fragen", q1: "Wann war die letzte Bora in Triest?", a1: function (u) { return "Der letzte Tag mit Böen ab 40 km/h war " + u.data + ": stärkste Böe " + u.kmh + " km/h um " + u.ora + " Uhr."; },
    q2: "Wie viele Bora-Tage gibt es in Triest im Jahr?", a2: function (d) { return "In den zwölf Monaten von " + d.da + " bis " + d.fino + " gab es " + d.bora + " Tage mit Bora-Böen ab 40 km/h, an " + d.forte + " davon über 70 km/h."; },
    q3: "Wie werden die Tage gezählt?", a3: "Die Station an der Mole liefert alle 15 Minuten einen Messwert. Ein Tag kommt ins Tagebuch, wenn mindestens eine Böe 40 km/h erreicht und der Wind aus dem Bora-Sektor kommt, von Nord bis Ostsüdost. Von der gemessenen Richtung ziehen wir 10° ab, weil die Bora dort nach Osten gedreht ankommt. Starker Wind aus anderen Richtungen, etwa Gewitter von Westen, zählt nicht.",
    fonte: "Datenquelle", fonteTesto: "Station Triest auf der Mole, bearbeitete Daten", csv: "Tabelle herunterladen (CSV)", altri: "Mehr zur Bora",
    storiche: "Die großen Boras seit 1929, mit Fotos und Geschichten", liveTitolo: "Wie viel Bora weht jetzt in Triest", firma: "Ein Projekt von" },
  sl: { inLanguage: "sl", og: "sl_SI", marchio: "burja v živo", live: "Burja zdaj", qui: "Tukaj ste",
    titoloSeo: "Burja v Trstu dan za dnem: datumi in sunki",
    descrizione: "Vsi dnevi z burjo v Trstu od novembra 2025: datum, najmočnejši sunek v km/h, ura in trajanje, izmerjeno na pomolu. Z najmočnejšimi dnevi in številom dni po mesecih.",
    titolo: "Dnevnik tržaške burje", aggiornato: "Posodablja se, ko piha burja. Zadnji dan:",
    adesso: "Kako močno piha burja v Trstu zdaj? Sunki v živo s pomola",
    intro: function (n) { return "Vsi dnevi, ko je burja v Trstu pihala s sunki vsaj 40 km/h, izmerjeno na pomolu. Število dni z burjo v obdobju od " + n.dal + ": <strong>" + n.bora + "</strong>. Dni z močno burjo, od 70 km/h naprej: " + n.forte + ". Dni s sunki nad 100 km/h: " + n.cento + ". Štejemo ure s sunki od 40 km/h naprej."; },
    top: "Deset najmočnejših", giorno: "Dan", raffica: "Sunek", livello: "Burja", ore: "Ure", alle: "ob ", finora: "doslej", meno: "manj kot 1",
    liv: ["burja", "močna", "zelo močna", "zgodovinska"],
    mese: function (n, f, k) { return "Dni z burjo: " + n + (f ? ", z močno burjo: " + f : "") + ". Najmočnejši sunek " + k + " km/h"; }, nessuna: "ni bilo dni z burjo", perMese: "Po mesecih",
    faq: "Vprašanja", q1: "Kdaj je v Trstu nazadnje pihala burja?", a1: function (u) { return "Zadnji dan s sunki vsaj 40 km/h: " + u.data + ", najmočnejši sunek " + u.kmh + " km/h ob " + u.ora + "."; },
    q2: "Koliko dni z burjo je v Trstu na leto?", a2: function (d) { return "V dvanajstih mesecih (" + d.da + " – " + d.fino + ") je bilo število dni s sunki burje vsaj 40 km/h " + d.bora + ", število dni s sunki nad 70 km/h pa " + d.forte + "."; },
    q3: "Kako štejemo dneve?", a3: "Postaja na pomolu izmeri veter vsakih 15 minut. Dan pride v dnevnik, če vsaj en sunek doseže 40 km/h in veter piha iz smeri burje, od severa do vzhodo-jugovzhoda. Od izmerjene smeri odštejemo 10°, ker burja tja pride zasukana proti vzhodu. Močan veter iz drugih smeri, na primer nevihte z zahoda, ne šteje.",
    fonte: "Vir podatkov", fonteTesto: "tržaška postaja na pomolu, obdelani podatki", csv: "Prenesi tabelo (CSV)", altri: "Več o burji",
    storiche: "Velike burje od leta 1929, s fotografijami in zgodbami (v italijanščini)", liveTitolo: "Kako močno piha burja v Trstu zdaj", firma: "Avtor projekta:" }
};
const COLORI = ["#b9f24d", "#f3a63f", "#eb4449", "#7a3cf0"];   // gli stessi livelli di /quanta-bora/
function livello(kmh) { return kmh >= STORICA ? 3 : kmh >= FORTISSIMA ? 2 : kmh >= FORTE ? 1 : 0; }
function maiuscola(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function ore(q, t) { return q < 4 ? t.meno : String(Math.round(q / 4)); }

/* ---------- 3. la pagina ---------- */
const mesi = [];   // dal più recente al primo, anche quelli senza bora
for (let m = diario.letto.slice(0, 7); m >= diario.dal.slice(0, 7);) {
  mesi.push(m);
  m = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 2, 1)).toISOString().slice(0, 7);
}
const top = G.slice().sort(function (a, b) { return b.kmh - a.kmh || (a.g < b.g ? 1 : -1); }).slice(0, 10);
const anno = dodiciMesi(diario);

function tabella(righe, l, conAnno) {
  const t = T[l];
  return '<table class="d-tab"><thead><tr><th scope="col">' + t.giorno + '</th><th scope="col">' + t.raffica + '</th><th scope="col">' + t.livello + '</th><th scope="col">' + t.ore + "</th></tr></thead><tbody>" +
    righe.map(function (x) {
      const v = livello(x.kmh);
      return "\n            <tr><th scope=\"row\"><time datetime=\"" + x.g + '">' + esc(data(x.g, l, conAnno ? { day: "numeric", month: "short" } : { weekday: "short", day: "numeric" })) + "</time>" + (conAnno ? " <small>" + x.g.slice(0, 4) + "</small>" : "") + "</th><td><b>" + x.kmh + " km/h</b> <small>" +
        t.alle + x.ora + (x.parziale ? ", " + t.finora : "") + '</small></td><td><span class="d-liv" style="border-color:' + COLORI[v] + '">' + t.liv[v] + "</span></td><td>" + ore(x.quarti, t) + "</td></tr>";
    }).join("") + "\n          </tbody></table>";
}
function pagina(l) {
  const t = T[l], url = SITO + DIARIO[l], img = SITO + "/quanta-bora/og-quanta-bora.jpg";
  const lungo = { day: "numeric", month: "long", year: "numeric" }, soloMese = { month: "long", year: "numeric" };
  const n = { dal: data(diario.dal, l, lungo), bora: G.length, forte: G.filter(function (x) { return x.kmh >= FORTE; }).length, cento: G.filter(function (x) { return x.kmh >= FORTISSIMA; }).length };
  const faq = [[t.q1, t.a1(Object.assign({ data: data(G[0].g, l) }, G[0]))]]
    .concat(anno ? [[t.q2, t.a2({ da: data(anno.da + "-01", l, soloMese), fino: data(anno.fino + "-01", l, soloMese), bora: anno.bora, forte: anno.forte })]] : [], [[t.q3, t.a3]]);
  const lang = l === "en" || l === "de" ? "?lang=" + l : "";
  const spiega = ARTICOLI.find(function (a) { return a.id === "come-funziona"; });
  const grafo = [
    { "@type": "WebPage", "@id": url, url: url, name: t.titolo, description: t.descrizione, inLanguage: t.inLanguage, datePublished: NATO, dateModified: diario.letto > NATO ? diario.letto : NATO,
      isPartOf: { "@type": "WebSite", name: "Vento Trieste", url: SITO + "/" }, author: { "@type": "Person", name: "Alberto Broggi", url: "https://bebroggi.it/" }, image: img },
    { "@type": "Dataset", "@id": url + "#dati", name: t.titoloSeo, description: t.descrizione, url: url, inLanguage: t.inLanguage, isAccessibleForFree: true,
      license: "https://creativecommons.org/licenses/by/4.0/", temporalCoverage: diario.dal + "/" + diario.letto, dateModified: diario.letto,
      creator: { "@type": "Person", name: "Alberto Broggi", url: "https://bebroggi.it/" }, isBasedOn: "https://monitor.protezionecivile.fvg.it/",
      variableMeasured: { "@type": "PropertyValue", name: t.raffica, unitText: "km/h" },
      spatialCoverage: { "@type": "Place", name: l === "de" ? "Triest" : l === "sl" ? "Trst" : "Trieste", geo: { "@type": "GeoCoordinates", latitude: 45.649981, longitude: 13.752239 } },
      distribution: { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: SITO + "/quanta-bora/diario.csv" } },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Vento Trieste", item: SITO + "/" },
      { "@type": "ListItem", position: 2, name: t.live, item: SITO + LIVE[l] }, { "@type": "ListItem", position: 3, name: t.titolo, item: url }] },
    { "@type": "FAQPage", mainEntity: faq.map(function (f) { return { "@type": "Question", name: f[0], acceptedAnswer: { "@type": "Answer", text: f[1] } }; }) }
  ];
  const blocchi = mesi.map(function (m, i) {
    const righe = G.filter(function (x) { return x.g.slice(0, 7) === m; }), nome = maiuscola(data(m + "-01", l, soloMese));
    if (!righe.length) return '\n        <p class="d-vuoto"><b>' + esc(nome) + "</b>: " + t.nessuna + ".</p>";
    const max = Math.max.apply(null, righe.map(function (x) { return x.kmh; })), forti = righe.filter(function (x) { return x.kmh >= FORTE; }).length;
    return '\n        <details class="d-mese" id="m-' + m + '"' + (i < 2 ? " open" : "") + "><summary><span><b>" + esc(nome) + "</b><small>" + t.mese(righe.length, forti, max) + "</small></span></summary>\n          " + tabella(righe, l, false) + "\n        </details>";
  }).join("");
  return `<!DOCTYPE html>
<html lang="${l}">
<head>
  <!-- generata da quanta-bora/diario.mjs: non modificare a mano -->
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${esc(t.titoloSeo)} | Vento Trieste</title>
  <meta name="description" content="${esc(t.descrizione)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="author" content="Alberto Broggi" />
  <link rel="canonical" href="${url}" />
${LINGUE.map(function (k) { return '  <link rel="alternate" hreflang="' + k + '" href="' + SITO + DIARIO[k] + '" />'; }).join("\n")}
  <link rel="alternate" hreflang="x-default" href="${SITO + DIARIO.en}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Vento Trieste" />
  <meta property="og:locale" content="${t.og}" />
  <meta property="og:title" content="${esc(t.titolo)}" />
  <meta property="og:description" content="${esc(t.descrizione)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${img}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet" />
  <link rel="preconnect" href="https://monitor.protezionecivile.fvg.it" crossorigin />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <meta name="theme-color" content="#07090c" />
  <script>(function(){try{var t=localStorage.getItem("vento-trieste-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}})();</script>
  <link rel="stylesheet" href="/quanta-bora/articoli/articoli.css?v=${VERSIONE}" />
  <link rel="stylesheet" href="/quanta-bora/menu.css?v=${VERSIONE_MENU}" />
  <script type="application/ld+json">
  ${JSON.stringify({ "@context": "https://schema.org", "@graph": grafo }).replace(/</g, "\\u003c")}
  </script>
</head>
<body>
  <div class="wrap">
    <header class="testata">
      <a class="marchio" href="${LIVE[l]}">
        ${MARCHIO}
        <span><b>Vento Trieste</b><small>${esc(t.marchio)}</small></span>
      </a>
      <div class="comandi">
        <nav class="lingue" aria-label="Lingua · Language · Sprache · Jezik">
          ${LINGUE.map(function (k) { return '<a href="' + DIARIO[k] + '" hreflang="' + k + '" lang="' + k + '" data-lingua="' + k + '"' + (k === l ? ' aria-current="page"' : "") + ">" + k.toUpperCase() + "</a>"; }).join("\n          ")}
        </nav>
        ${pulsante(l)}
      </div>
    </header>
    <nav class="briciole" aria-label="${esc(t.qui)}"><a href="/">Vento Trieste</a><span aria-hidden="true">/</span><a href="${LIVE[l]}">${esc(t.live)}</a></nav>

    <main>
      <article>
        <h1>${esc(t.titolo)}</h1>
        <p class="meta">${esc(t.aggiornato)} <time datetime="${G[0].g}">${data(G[0].g, l, lungo)}</time></p>
        <a class="adesso" id="adesso" href="${LIVE[l]}" data-articolo="diario"><i aria-hidden="true"></i><span>${esc(t.adesso)}</span></a>
        <div class="corpo">
        <p>${t.intro(n)}</p>
        <h2>${esc(t.top)}</h2>
          ${tabella(top, l, true)}
        <h2>${esc(t.perMese)}</h2>${blocchi}
        </div>
        <section class="faq" aria-labelledby="t-faq">
          <h2 class="sez" id="t-faq">${esc(t.faq)}</h2>${faq.map(function (f) { return "\n          <details><summary>" + esc(f[0]) + "</summary><p>" + esc(f[1]) + "</p></details>"; }).join("")}
        </section>
      </article>

      <section class="altri" aria-labelledby="t-altri">
        <h2 class="sez" id="t-altri">${esc(t.altri)}</h2>
        <ul class="altro">
          <li><a href="${LIVE[l]}"><b>${esc(t.liveTitolo)}</b></a></li>
          <li><a href="/guida/quanta-bora/${lang}"><b>${esc(t.storiche)}</b></a></li>
          <li><a href="${percorso(spiega, l)}"><b>${esc(spiega[l].titolo)}</b></a></li>
        </ul>
      </section>
    </main>

    <footer>
      <p>${esc(t.fonte)}: <a href="https://monitor.protezionecivile.fvg.it/" target="_blank" rel="noopener">Protezione Civile della Regione Friuli Venezia Giulia</a>, <a href="https://monitor.protezionecivile.fvg.it/licenza" target="_blank" rel="noopener">CC BY 4.0</a>, ${esc(t.fonteTesto)}. <a href="/quanta-bora/diario.csv" download>${esc(t.csv)}</a></p>
      <p>${esc(t.firma)} <a href="https://bebroggi.it/" rel="author">Alberto Broggi</a> · <a href="${LIVE[l]}">${esc(t.live)}</a> · <a href="/">ventotrieste.info</a></p>
    </footer>
  </div>

  ${menu(l, "diario")}

  <script src="/quanta-bora/articoli/pagina.js?v=${VERSIONE}" defer></script>
  <script src="/quanta-bora/menu.js?v=${VERSIONE_MENU}" defer></script>
  <!-- GoatCounter (statistiche anonime, senza cookie) + eventi dei clic (/eventi.js) -->
  <script data-goatcounter="https://ventotrieste.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
  <script src="/eventi.js?v=20261107" defer></script>
  <script src="/vt-app.js?v=20261227a" defer></script>
</body>
</html>
`;
}
LINGUE.forEach(function (l) {
  mkdirSync(join(RADICE, DIARIO[l]), { recursive: true });
  writeFileSync(join(RADICE, DIARIO[l], "index.html"), pagina(l));
});
console.log("diario: " + G.length + " giornate di bora, l'ultima " + G[0].g + " (" + G[0].kmh + " km/h)");

/* ---------- 4. sitemap.xml, un blocco tra due commenti; le date le mette sitemap-date.mjs ---------- */
const mappaFile = join(RADICE, "sitemap.xml"), APRE = "<!-- diario della bora: scritto da quanta-bora/diario.mjs -->", CHIUDE = "\n  <!-- /diario della bora -->";
const mappa = readFileSync(mappaFile, "utf8"), i = mappa.indexOf(APRE), j = mappa.indexOf(CHIUDE);
if (i < 0 || j < i) throw new Error("sitemap.xml: non trovo il blocco del diario");
const alternati = LINGUE.map(function (k) { return '<xhtml:link rel="alternate" hreflang="' + k + '" href="' + SITO + DIARIO[k] + '"/>'; }).join("") + '<xhtml:link rel="alternate" hreflang="x-default" href="' + SITO + DIARIO.en + '"/>';
writeFileSync(mappaFile, mappa.slice(0, i + APRE.length) + LINGUE.map(function (l) {
  return "\n  <url><loc>" + SITO + DIARIO[l] + "</loc><lastmod>" + diario.letto + "</lastmod>" + alternati + "</url>";
}).join("") + mappa.slice(j));

/* ---------- 5. le quattro pagine live, con la riga «Ultima giornata di bora» ---------- */
await import("./lingue.mjs");
