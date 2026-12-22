/* quanta-bora/sezioni.mjs (22 dic 2026)

   Le sezioni scritte della pagina live, nelle quattro lingue: «Cosa succede quando soffia» (la scala
   livello per livello con le attività), «Gli angoli della bora» (due carte e sedici schede) e «Parole della bora».
   Alberto: «un giro di UX e di rimpolpamento in maniera massiccia … una pagina per turisti, informativa,
   semplice, pulita, leggibile». Le scrive lingue.mjs tra i commenti <!-- livelli -->, <!-- luoghi -->,
   <!-- parole --> e <!-- carta -->: qui si cambiano i testi, poi `node quanta-bora/lingue.mjs`.

   Fatti: dagli articoli di quanta-bora/articoli/ (fonti in fondo a ognuno). I sì e i no delle attività
   sono consigli di buon senso, e la pagina lo dice: non sono avvisi ufficiali.
   Costa: © OpenStreetMap contributors (ODbL), dal tracciato di /mappa-golfo.js. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const QUI = dirname(fileURLToPath(import.meta.url));
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

/* ---------- la costa: ritaglio del tracciato di mappa-golfo.js ---------- */
const TERRA = readFileSync(join(QUI, "..", "mappa-golfo.js"), "utf8").match(/var TERRA = "([^"]+)"/)[1];
const px = (lon) => (lon - 13.15) * 586.2, py = (lat) => (45.90 - lat) * 833.33;
const ANELLI = TERRA.split("M").filter(Boolean).map((a) => a.replace(/Z/g, "").split("L").map((p) => p.trim().split(/\s+/).map(Number)));
// Sutherland-Hodgman: tiene la parte di poligono dentro il rettangolo
function taglia(poli, x0, y0, x1, y1) {
  const lati = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  for (const [dentro, incrocio] of lati) {
    const esce = [];
    poli.forEach((p, i) => {
      const q = poli[(i + poli.length - 1) % poli.length];
      if (dentro(p)) { if (!dentro(q)) esce.push(incrocio(q, p)); esce.push(p); } else if (dentro(q)) esce.push(incrocio(q, p));
    });
    poli = esce;
    if (!poli.length) break;
  }
  return poli;
}
// tracciato SVG della terra nel rettangolo, portato in coordinate del disegno; passo = distanza minima tra due punti
function costa(x0, y0, x1, y1, fx, fy, passo) {
  return ANELLI.map((a) => {
    const p = taglia(a, x0, y0, x1, y1);
    if (p.length < 3) return "";
    const out = [];
    for (const [x, y] of p) {
      const q = [+fx(x).toFixed(1), +fy(y).toFixed(1)], u = out[out.length - 1];
      if (!u || Math.hypot(q[0] - u[0], q[1] - u[1]) >= passo) out.push(q);
    }
    return out.length < 3 ? "" : "M" + out.map((q) => q.join(" ")).join("L") + "Z";
  }).join("");
}

/* ---------- carta del vento: 20 km attorno al molo, dentro l'anello dei cinque venti ---------- */
// CX, CY e RC sono gli stessi di rosa() in index.html
const CX = 160, CY = 124, RC = 86, KM20 = 150;
export function carta() {
  const mx = px(13.7522), my = py(45.65), k = RC / KM20;
  return "<!-- carta -->" + '<defs><clipPath id="tondo"><circle cx="' + CX + '" cy="' + CY + '" r="' + RC + '"/></clipPath></defs>' +
    '<g clip-path="url(#tondo)"><circle class="mare" cx="' + CX + '" cy="' + CY + '" r="' + RC + '"/><path class="terra" d="' +
    costa(mx - KM20, my - KM20, mx + KM20, my + KM20, (x) => CX + (x - mx) * k, (y) => CY + (y - my) * k, 1.1) + '"/></g>' + "<!-- /carta -->";
}

/* ---------- la scala, livello per livello ---------- */
const COLORI = { borin: "#9ff2ee", bora: "#b9f24d", forte: "#f3a63f", fortissima: "#eb4449", storica: "#6f2fe0" };
const SOGLIE = { borin: "< 40", bora: "40", forte: "70", fortissima: "100", storica: "130" };
const ORDINE = ["borin", "bora", "forte", "fortissima", "storica"];
// s = sì, o = con attenzione, c = controlla prima, f = spesso fermi, n = meglio di no
const ATTIVITA = {
  rive:     { borin: "s", bora: "s", forte: "o", fortissima: "n", storica: "n" },
  barcola:  { borin: "s", bora: "s", forte: "o", fortissima: "n", storica: "n" },
  bici:     { borin: "s", bora: "o", forte: "n", fortissima: "n", storica: "n" },
  battelli: { borin: "s", bora: "c", forte: "f", fortissima: "n", storica: "n" },
  carso:    { borin: "s", bora: "o", forte: "n", fortissima: "n", storica: "n" },
  dentro:   { borin: "s", bora: "s", forte: "s", fortissima: "o", storica: "n" }
};
const TL = {
  it: {
    nomi: { borin: "Borin", bora: "Bora", forte: "Bora forte", fortissima: "Bora fortissima", storica: "Bora storica" },
    fascia: { borin: "raffiche sotto i 40 km/h", bora: "raffiche da 40 a 70 km/h", forte: "raffiche da 70 a 100 km/h", fortissima: "raffiche da 100 a 130 km/h", storica: "raffiche oltre i 130 km/h" },
    testo: {
      borin: "Rinfresca e pulisce il cielo. Si gira tranquilli, con una giacca.",
      bora: "Si fa sentire: i cappelli volano, gli ombrelli si rovesciano. Lascia l'ombrello in albergo.",
      forte: "Sulle Rive si cammina storti e le portiere dell'auto scappano di mano. Il mare si riempie di schiuma bianca.",
      fortissima: "Possono cadere rami, tegole e pezzi di ponteggio. Nei giorni peggiori il Comune chiude i giardini pubblici.",
      storica: "Capita di rado. L'11 febbraio 2012, con 168 km/h, ci furono dodici feriti, tutti per cadute, e le Rive furono chiuse al traffico."
    },
    att: { rive: "Rive e Molo Audace", barcola: "Lungomare di Barcola", bici: "Bici e monopattino", battelli: "Battelli e gite in barca", carso: "Napoleonica e Carso", dentro: "Musei e caffè" },
    esito: { s: "Sì", o: "Con attenzione", c: "Controlla prima", f: "Spesso fermi", n: "Meglio di no" },
    scegli: "Livello della bora",
    nota: "Sono consigli di buon senso, non avvisi ufficiali. Per le allerte vale la <a href=\"https://www.protezionecivile.fvg.it/\" target=\"_blank\" rel=\"noopener\">Protezione Civile</a>. Emergenze: 112."
  },
  en: {
    nomi: { borin: "Borin", bora: "Bora", forte: "Strong Bora", fortissima: "Very strong Bora", storica: "Historic Bora" },
    fascia: { borin: "gusts below 40 km/h", bora: "gusts from 40 to 70 km/h", forte: "gusts from 70 to 100 km/h", fortissima: "gusts from 100 to 130 km/h", storica: "gusts above 130 km/h" },
    testo: {
      borin: "It freshens the air and clears the sky. Easy walking, bring a jacket.",
      bora: "You feel it: hats fly off and umbrellas turn inside out. Leave the umbrella at the hotel.",
      forte: "People walk sideways on the seafront and car doors get pulled out of your hand. The sea fills with white foam.",
      fortissima: "Branches, roof tiles and bits of scaffolding can come down. On the worst days the city closes the public gardens.",
      storica: "It is rare. On 11 February 2012, at 168 km/h, twelve people were hurt, all in falls, and the seafront was closed to traffic."
    },
    att: { rive: "Seafront and Molo Audace", barcola: "Barcola promenade", bici: "Bikes and scooters", battelli: "Ferries and boat trips", carso: "Napoleonica and the Karst", dentro: "Museums and cafés" },
    esito: { s: "Yes", o: "With care", c: "Check first", f: "Often stopped", n: "Better not" },
    scegli: "Bora level",
    nota: "This is common-sense advice, not an official warning. For alerts see the <a href=\"https://www.protezionecivile.fvg.it/\" target=\"_blank\" rel=\"noopener\">regional Civil Protection</a> (in Italian). Emergencies: 112."
  },
  de: {
    nomi: { borin: "Borin", bora: "Bora", forte: "Starke Bora", fortissima: "Sehr starke Bora", storica: "Historische Bora" },
    fascia: { borin: "Böen unter 40 km/h", bora: "Böen von 40 bis 70 km/h", forte: "Böen von 70 bis 100 km/h", fortissima: "Böen von 100 bis 130 km/h", storica: "Böen über 130 km/h" },
    testo: {
      borin: "Sie erfrischt und putzt den Himmel blank. Man geht bequem spazieren, eine Jacke reicht.",
      bora: "Man spürt sie: Hüte fliegen weg, Schirme klappen um. Lass den Schirm im Hotel.",
      forte: "An der Uferpromenade geht man schief, und Autotüren reißt es einem aus der Hand. Das Meer ist voller weißer Gischt.",
      fortissima: "Äste, Dachziegel und Gerüstteile können herunterfallen. An den schlimmsten Tagen schließt die Stadt die öffentlichen Parks.",
      storica: "Das ist selten. Am 11. Februar 2012, bei 168 km/h, gab es zwölf Verletzte, alle durch Stürze, und die Uferstraße wurde gesperrt."
    },
    att: { rive: "Uferpromenade und Molo Audace", barcola: "Promenade von Barcola", bici: "Rad und E-Scooter", battelli: "Fähren und Bootsausflüge", carso: "Napoleonica und Karst", dentro: "Museen und Cafés" },
    esito: { s: "Ja", o: "Mit Vorsicht", c: "Vorher prüfen", f: "Oft eingestellt", n: "Lieber nicht" },
    scegli: "Stärke der Bora",
    nota: "Das sind Ratschläge des gesunden Menschenverstands, keine amtlichen Warnungen. Für Warnungen gilt der <a href=\"https://www.protezionecivile.fvg.it/\" target=\"_blank\" rel=\"noopener\">Zivilschutz der Region</a> (auf Italienisch). Notruf: 112."
  },
  sl: {
    nomi: { borin: "Borin", bora: "Burja", forte: "Močna burja", fortissima: "Zelo močna burja", storica: "Zgodovinska burja" },
    fascia: { borin: "sunki pod 40 km/h", bora: "sunki od 40 do 70 km/h", forte: "sunki od 70 do 100 km/h", fortissima: "sunki od 100 do 130 km/h", storica: "sunki nad 130 km/h" },
    testo: {
      borin: "Osveži in očisti nebo. Sprehod je prijeten, jakna zadostuje.",
      bora: "Čuti se: klobuke odnaša, dežnike obrača. Dežnik pusti v hotelu.",
      forte: "Na nabrežju se hodi postrani, vrata avtomobila ti iztrga iz rok. Morje se napolni z belo peno.",
      fortissima: "Padajo lahko veje, strešniki in deli gradbenih odrov. Ob najhujših dneh občina zapre javne parke.",
      storica: "Zgodi se redko. 11. februarja 2012 je bilo pri 168 km/h dvanajst ranjenih, vsi zaradi padcev, nabrežje pa so zaprli za promet."
    },
    att: { rive: "Nabrežje in Molo Audace", barcola: "Obala v Barkovljah", bici: "Kolo in skiro", battelli: "Ladjice in izleti z barko", carso: "Napoleonska cesta in Kras", dentro: "Muzeji in kavarne" },
    esito: { s: "Da", o: "Previdno", c: "Prej preveri", f: "Pogosto ustavljeni", n: "Raje ne" },
    scegli: "Stopnja burje",
    nota: "To so nasveti zdrave pameti, ne uradna opozorila. Za opozorila velja <a href=\"https://www.protezionecivile.fvg.it/\" target=\"_blank\" rel=\"noopener\">deželna Civilna zaščita</a> (v italijanščini). Klic v sili: 112."
  }
};
/* cinque tasti che salgono come una scala e un riquadro per livello; senza JavaScript si leggono tutti */
export function livelli(l) {
  const T = TL[l], altezze = [18, 28, 38, 48, 58];
  const tasti = ORDINE.map((k, i) => '\n            <button type="button" data-livello="' + k + '" aria-pressed="false" aria-label="' + esc(T.nomi[k] + ", " + T.fascia[k]) +
    '"><i style="height:' + altezze[i] + "px;background:" + COLORI[k] + '"></i><span>' + SOGLIE[k].replace("<", "&lt;") + "</span></button>").join("");
  const riquadri = ORDINE.map((k) => '\n          <div class="liv" data-livello="' + k + '" style="--c:' + COLORI[k] + '">\n            <h3>' + esc(T.nomi[k]) + " <small>" + esc(T.fascia[k]) + "</small></h3>\n            <p>" +
    esc(T.testo[k]) + "</p>\n            <dl>" + Object.keys(ATTIVITA).map((a) => { const e = ATTIVITA[a][k]; return "<div><dt>" + esc(T.att[a]) + '</dt><dd class="e-' + e + '">' + esc(T.esito[e]) + "</dd></div>"; }).join("") +
    "</dl>\n          </div>").join("");
  return "<!-- livelli -->\n" + '          <div class="scalini" id="scalini" role="group" aria-label="' + esc(T.scegli) + '" hidden>' + tasti + "\n          </div>" + riquadri +
    '\n          <p class="piccolo">' + T.nota + "</p>\n          <!-- /livelli -->";
}

/* ---------- gli angoli della bora: due carte col rilievo e sedici schede con la foto ---------- */
/* 22 dic 2026, Alberto: «cliccando uno si apra il Molo Audace con la foto… vai a fare una ricerca di tutti gli
   angoli della città dove c'è più vento, quelli veri». Fonti: la guida «I luoghi della bora» (Museo della Bora e
   Discover Trieste), museobora.org/i-luoghi-della-bora-2, TriestePrima (9/12/2024), Il Nord Est, i racconti di
   Maurizio Stagni su residenzale6a.it. Via Tigor (corrimano) è rimasta fuori: ne parla solo Il Nord Est.
   Foto: Wikimedia Commons con licenza libera, ritagliate 3:2. Niente immagini di Google Maps: non si possono
   ripubblicare. Le carte le fa genera-carte.py, che scrive anche i riquadri in carte.json. */
const CARTE = JSON.parse(readFileSync(join(QUI, "carte.json"), "utf8"));
const BY = (v) => ["CC " + v.toUpperCase(), "https://creativecommons.org/licenses/" + v.replace(" ", "/") + "/"];
const CC0 = ["CC0", "https://creativecommons.org/publicdomain/zero/1.0/"], PD = ["public domain", ""];
const LUOGHI = [
  { id: "molo", zona: "citta", lat: 45.6521, lon: 13.7664, q: "Molo Audace, Trieste", foto: ["Bora on Molo Audace.jpg", "Angusprain", BY("by-sa 3.0")] },
  { id: "giusto", zona: "citta", lat: 45.6467, lon: 13.7724, q: "Castello di San Giusto, Trieste", foto: ["Cattedrale di San Giusto Trieste 2026-01-23 02.jpg", "Leonhard Lenz", CC0] },
  { id: "unita", zona: "citta", lat: 45.6504, lon: 13.7677, q: "Piazza Unità d'Italia, Trieste", foto: ["Piazza Unità d'Italia Trieste 2026-01-23 02.jpg", "Leonhard Lenz", CC0] },
  { id: "canale", zona: "citta", lat: 45.6526, lon: 13.7710, q: "Passaggio Joyce, Trieste", foto: ["Canal Grande di Trieste 2023-06-29.jpg", "Lrexie", BY("by-sa 4.0")] },
  { id: "veneto", zona: "citta", lat: 45.6544, lon: 13.7735, q: "Piazza Vittorio Veneto, Trieste", foto: ["Palazzo delle Ferrovie dello Stato (IMG 20211010 103249).jpg", "Simon Legner", BY("by-sa 4.0")] },
  { id: "oberdan", zona: "citta", lat: 45.6543, lon: 13.7760, q: "Piazza Oberdan, Trieste", foto: ["Arrived in Trieste (54551834006).jpg", "Dennis Sylvester Hurd", CC0] },
  { id: "saba", zona: "citta", lat: 45.6495, lon: 13.7768, q: "Corso Umberto Saba angolo Via Silvio Pellico, Trieste", foto: ["Trieste, veduta su via pellico dalla scala dei giganti, 02.jpg", "Sailko", BY("by 3.0")] },
  { id: "pestalozzi", zona: "citta", lat: 45.6399, lon: 13.7843, q: "Largo del Pestalozzi, Trieste", foto: ["Street in Trieste 20.jpg", "SIG SG 510", CC0] },
  { id: "viabora", zona: "citta", lat: 45.6478, lon: 13.7694, q: "Via della Bora, Trieste", foto: ["Trieste 049.jpg", "Tiesse", PD] },
  { id: "fodre", zona: "citta", riparo: true, lat: 45.6487, lon: 13.7671, q: "Via San Sebastiano, Trieste", foto: ["Trieste (38644444946).jpg", "Fred Romero", BY("by 2.0")] },
  { id: "ferdinandeo", zona: "dintorni", lat: 45.6451, lon: 13.8107, q: "Largo Caduti di Nassiriya, Trieste", foto: ["Ferdinandeo.jpg", "Tiesse", PD] },
  { id: "barcola", zona: "dintorni", lat: 45.6845, lon: 13.7480, q: "Pineta di Barcola, Trieste", foto: ["IT-TS-Trieste104.jpg", "Szeder László", BY("by-sa 4.0")] },
  { id: "faro", zona: "dintorni", lat: 45.6756, lon: 13.7570, q: "Faro della Vittoria, Trieste", foto: ["Trieste (I) - Faro della Vittoria.JPG", "Guido Radig", BY("by 3.0")] },
  { id: "napoleonica", zona: "dintorni", lat: 45.6963, lon: 13.7435, q: "Strada Napoleonica, Trieste", foto: ["Strada Vicentina - Trieste 06.jpg", "Renek78", BY("by-sa 4.0")] },
  { id: "museo", zona: "dintorni", lat: 45.6873, lon: 13.7884, q: "Museo della Bora, Via Nazionale 49, Opicina, Trieste", foto: ["Straßenbahn Triest-Opicina 2025-08-24 Wagen 401 in Endstation Opicina.jpg", "Josef Moser", CC0] },
  { id: "sella", zona: "dintorni", lat: 45.6165, lon: 13.8690, q: "Rifugio Mario Premuda, Bagnoli della Rosandra", foto: ["Glinscica (Val Rosandra) valley 11.jpg", "Ajznponar", CC0] }
];
// ogni luogo: nome, testo e, se serve, che cosa si vede nella foto
const TP = {
  it: {
    invito: "Tocca un numero o un nome: si apre la foto, con quello che succede lì quando soffia.",
    zone: { citta: "In città", dintorni: "Fuori dal centro" }, quale: "Quale carta",
    carta: { citta: "Carta del centro di Trieste con dieci punti", dintorni: "Carta di Trieste, del Carso e della costa con sei punti" },
    mappa: "Apri in Google Maps", visite: "Prenota la visita", golfo: "Golfo", carso: "Carso", trieste: "Trieste", muggia: "Muggia", bora: "Bora",
    chiudi: "Chiudi", prec: "Precedente", succ: "Successivo", foto: "Foto", ritagliata: "ritagliata", pd: "pubblico dominio",
    fonti: ["Luoghi dalla guida del", "Museo della Bora", "e dai racconti di", "Rilievo: Copernicus EU-DEM, USGS, NOAA. Strade e costa ©"],
    molo: ["Molo Audace", "Entra nel mare per quasi 250 metri, senza un riparo. Arrivare alla bitta dei venti, in fondo, è la sfida classica. Con la bora forte resta a terra: le onde scavalcano il molo.", "Il 2 marzo 2011, il giorno dei 163 km/h."],
    unita: ["Piazza Unità", "Lo spigolo del palazzo della Regione taglia la bora in due, e il vento gira per la piazza in senso antiorario. Da quell'angolo si vede il mare alzarsi in creste e vortici di spruzzi."],
    canale: ["Canal Grande e Ponterosso", "La bora prende il canale di traverso: tieni il cappello quando passi il Passaggio Joyce, il ponte pedonale. Anche in piazza Ponterosso, lì accanto, soffia forte."],
    veneto: ["Piazza Vittorio Veneto", "Davanti al palazzo delle Poste. Era uno dei primi posti dove si montavano le corde per tenersi in piedi. L'angolo peggiore è quello con via Milano."],
    oberdan: ["Piazza Oberdan", "Da qui parte il tram di Opicina. Nelle piazze larghe la bora prende spazio: qui di solito scende dal lato del Tribunale, ma non sempre."],
    saba: ["Corso Saba e via Pellico", "Su quest'angolo la bora arriva da due parti: lungo il corso e giù dal colle di San Giusto. È uno degli incroci delle vecchie foto, con la gente aggrappata alle corde.", "Via Pellico dalla Scala dei Giganti: l'angolo è in fondo."],
    pestalozzi: ["Largo Pestalozzi", "A San Giacomo, all'angolo con via del Molino a Vento. È uno dei punti più duri della città: sull'angolo c'è una barriera di protezione. Il mulino che dà il nome alla via durò poco, la bora era troppo forte."],
    giusto: ["San Giusto", "Il piazzale della cattedrale, in cima al colle, è tra i posti più ritratti nelle vecchie cartoline della bora. Dal castello si vedono insieme i tetti e il golfo."],
    viabora: ["Via della Bora", "Una via stretta della città vecchia che porta il nome del vento. Nel 1884 Antonio Tribel scriveva che qui la bora ferma i passanti più che in ogni altra strada.", "Il corrimano in via della Bora, nel 2008."],
    fodre: ["Le Fòdre, per ripararsi", "Le vie strette tra via San Sebastiano e via della Pescheria, dietro piazza Unità. In dialetto la «fòdra» è la fodera del cappotto: qui i refoli non arrivano.", "Via dei Cavazzeni, lì accanto."],
    ferdinandeo: ["Il Ferdinandeo", "Il primo salto dal Carso alla città: l'incrocio tra via Marchesetti e via San Pasquale è in linea con la discesa del vento, e non c'è riparo. Più a nord, alla rotonda del Boschetto, la bora scende incanalata da viale Sanzio."],
    barcola: ["Barcola", "Il lungomare verso Miramare. Sotto costa il mare si muove appena, al largo diventa bianco. Ai Topolini, con la schiena contro il muro, si sta al sole riparati: il vento ricomincia appena risali.", "La Mula di Trieste, sugli scogli di Barcola."],
    faro: ["Faro della Vittoria", "Sulla strada del Friuli, alto sopra il mare. Con San Giusto è uno dei punti da cui guardare la bora dall'alto, con il golfo sotto."],
    napoleonica: ["Strada Napoleonica", "Il sentiero sul ciglione del Carso, tra Opicina e Prosecco: la vista più ampia. Lassù non c'è riparo, vacci con la bora leggera."],
    museo: ["Museo della Bora", "Il Borarium di Opicina: postazioni interattive, giochi e ricordi di chi vive con la bora. Solo su prenotazione.", "Il tram al capolinea di Opicina, a due passi dal museo."],
    sella: ["Sella della Bora", "In Val Rosandra, sotto il Monte Carso. Per il Museo della Bora è il punto della provincia dove la bora va più veloce. Ci si sale a piedi dal rifugio Premuda: vacci nei giorni calmi, con la bora forte non si sta in piedi. Sulla carta il punto è indicativo, il link porta al rifugio.", "La Val Rosandra."]
  },
  en: {
    invito: "Tap a number or a name: the photo opens, with what happens there when it blows.",
    zone: { citta: "In the city", dintorni: "Outside the centre" }, quale: "Which map",
    carta: { citta: "Map of central Trieste with ten places", dintorni: "Map of Trieste, the Karst and the coast with six places" },
    mappa: "Open in Google Maps", visite: "Book a visit", golfo: "Gulf", carso: "Karst", trieste: "Trieste", muggia: "Muggia", bora: "Bora",
    chiudi: "Close", prec: "Previous", succ: "Next", foto: "Photo", ritagliata: "cropped", pd: "public domain",
    fonti: ["Places from the guide by the", "Bora Museum", "and the stories of", "Relief: Copernicus EU-DEM, USGS, NOAA. Streets and coast ©"],
    molo: ["Molo Audace", "The pier runs almost 250 metres into the sea with no shelter at all. Reaching the wind-rose bollard at the far end is the classic challenge. In a strong Bora stay on shore: the waves wash right over it.", "2 March 2011, the day of the 163 km/h gust."],
    unita: ["Piazza Unità", "The corner of the regional government palace splits the Bora in two, and the wind runs round the square anticlockwise. From that corner you see the sea rise in crests and whirls of spray."],
    canale: ["Canal Grande and Ponterosso", "The Bora hits the canal side-on: hold on to your hat on the Passaggio Joyce footbridge. It blows hard in Piazza Ponterosso next to it, too."],
    veneto: ["Piazza Vittorio Veneto", "In front of the main post office. This was one of the first places where ropes were put up to help people stay on their feet. The worst corner is the one with Via Milano."],
    oberdan: ["Piazza Oberdan", "The Opicina tram starts here. The Bora makes the most of wide squares: here it usually comes down from the courthouse side, but not always."],
    saba: ["Corso Saba and Via Pellico", "On this corner the Bora comes from two sides: along the Corso and down from San Giusto hill. It is one of the crossings in the old photos, with people clinging to the ropes.", "Via Pellico from the Scala dei Giganti steps: the corner is at the far end."],
    pestalozzi: ["Largo Pestalozzi", "In the San Giacomo district, on the corner with Via del Molino a Vento. One of the toughest spots in the city: there is a protective barrier on the corner. The windmill that gave the street its name did not last, the Bora was too strong."],
    giusto: ["San Giusto hill", "The square in front of the cathedral, at the top of the hill, is one of the favourite subjects of old Bora postcards. From the castle you see the rooftops and the gulf together."],
    viabora: ["Via della Bora", "A narrow street in the old town, named after the wind. In 1884 Antonio Tribel wrote that the Bora stops people here more than in any other street.", "The handrail in Via della Bora, in 2008."],
    fodre: ["The Fòdre, for shelter", "The narrow lanes between Via San Sebastiano and Via della Pescheria, behind Piazza Unità. In dialect a “fòdra” is the lining of a coat: the gusts do not reach you here.", "Via dei Cavazzeni, close by."],
    ferdinandeo: ["The Ferdinandeo", "The first drop from the Karst to the city: the junction of Via Marchesetti and Via San Pasquale lies right in line with the wind as it comes down, and there is no shelter. Further north, at the Boschetto roundabout, the Bora is funnelled down Viale Sanzio."],
    barcola: ["Barcola", "The promenade towards Miramare. Close to shore the sea barely moves, further out it turns white. At the Topolini terraces, with your back to the wall, you can sit sheltered in the sun: the wind is waiting at the top of the steps.", "The “Mula di Trieste” statue on the rocks at Barcola."],
    faro: ["Faro della Vittoria", "The Victory Lighthouse on Strada del Friuli, high above the sea. Like San Giusto, it is one of the places to watch the Bora from above, with the gulf below you."],
    napoleonica: ["Strada Napoleonica", "The path along the edge of the Karst, between Opicina and Prosecco: the widest view. There is no shelter up there, so go in a light Bora."],
    museo: ["Bora Museum", "The Borarium in Opicina: interactive displays, games and memories of people who live with the Bora. By appointment only.", "The tram at the Opicina terminus, a short walk from the museum."],
    sella: ["Sella della Bora", "A saddle in the Val Rosandra valley, below Monte Carso. According to the Bora Museum this is where the Bora blows fastest in the whole province. You walk up from the Premuda hut: go on a calm day, in a strong Bora you cannot stand up. Its position on the map is approximate, and the link leads to the hut.", "The Val Rosandra valley."]
  },
  de: {
    invito: "Tippe auf eine Zahl oder einen Namen: Das Foto öffnet sich, und du liest, was dort bei Bora passiert.",
    zone: { citta: "In der Stadt", dintorni: "Außerhalb" }, quale: "Welche Karte",
    carta: { citta: "Karte der Innenstadt von Triest mit zehn Orten", dintorni: "Karte von Triest, Karst und Küste mit sechs Orten" },
    mappa: "In Google Maps öffnen", visite: "Besuch anmelden", golfo: "Golf", carso: "Karst", trieste: "Triest", muggia: "Muggia", bora: "Bora",
    chiudi: "Schließen", prec: "Zurück", succ: "Weiter", foto: "Foto", ritagliata: "zugeschnitten", pd: "gemeinfrei",
    fonti: ["Orte aus dem Führer des", "Bora-Museums", "und den Erzählungen von", "Relief: Copernicus EU-DEM, USGS, NOAA. Straßen und Küste ©"],
    molo: ["Molo Audace", "Die Mole ragt fast 250 Meter ins Meer, ohne jeden Schutz. Bis zum Poller mit der Windrose am Ende zu kommen, ist die klassische Mutprobe. Bei starker Bora bleib an Land: Die Wellen schlagen über die Mole.", "Der 2. März 2011, der Tag mit 163 km/h."],
    unita: ["Piazza Unità", "Die Ecke des Palasts der Region teilt die Bora, und der Wind läuft gegen den Uhrzeigersinn um den Platz. Von dieser Ecke aus sieht man, wie sich das Meer zu Kämmen und Gischtwirbeln aufbäumt."],
    canale: ["Canal Grande und Ponterosso", "Die Bora trifft den Kanal von der Seite: Halt den Hut fest, wenn du über die Fußgängerbrücke Passaggio Joyce gehst. Auch auf der Piazza Ponterosso daneben bläst sie kräftig."],
    veneto: ["Piazza Vittorio Veneto", "Vor dem Postpalast. Hier wurden mit als Erstes die Seile gespannt, an denen man sich festhalten konnte. Die schlimmste Ecke ist die zur Via Milano."],
    oberdan: ["Piazza Oberdan", "Hier fährt die Tram nach Opicina ab. Auf weiten Plätzen hat die Bora freie Bahn: Hier kommt sie meist von der Seite des Gerichts, aber nicht immer."],
    saba: ["Corso Saba und Via Pellico", "An dieser Ecke kommt die Bora von zwei Seiten: den Corso entlang und vom Hügel San Giusto herab. Es ist eine der Kreuzungen auf den alten Fotos, mit Menschen, die sich an die Seile klammern.", "Die Via Pellico von der Scala dei Giganti aus: Die Ecke liegt am Ende der Straße."],
    pestalozzi: ["Largo Pestalozzi", "Im Viertel San Giacomo, an der Ecke zur Via del Molino a Vento. Eine der härtesten Stellen der Stadt: An der Ecke steht eine Schutzbarriere. Die Windmühle, nach der die Straße heißt, hielt nicht lange, die Bora war zu stark."],
    giusto: ["San Giusto", "Der Platz vor der Kathedrale, oben auf dem Hügel, ist eines der beliebtesten Motive alter Bora-Postkarten. Vom Kastell sieht man die Dächer und den Golf zusammen."],
    viabora: ["Via della Bora", "Eine enge Gasse der Altstadt, die nach dem Wind heißt. 1884 schrieb Antonio Tribel, dass die Bora die Leute hier mehr aufhält als in jeder anderen Straße.", "Der Handlauf in der Via della Bora, 2008."],
    fodre: ["Die Fòdre, zum Unterstellen", "Die engen Gassen zwischen Via San Sebastiano und Via della Pescheria, hinter der Piazza Unità. Im Dialekt ist die „fòdra“ das Futter des Mantels: Hierher kommen die Böen nicht.", "Die Via dei Cavazzeni, gleich daneben."],
    ferdinandeo: ["Das Ferdinandeo", "Der erste Sprung vom Karst hinunter zur Stadt: Die Kreuzung von Via Marchesetti und Via San Pasquale liegt genau in der Fallrichtung des Windes, ohne jeden Schutz. Weiter nördlich, am Kreisverkehr am Boschetto, kommt die Bora wie durch einen Kanal den Viale Sanzio herab."],
    barcola: ["Barcola", "Die Promenade Richtung Miramare. Am Ufer bewegt sich das Meer kaum, weiter draußen wird es weiß. An den Topolini sitzt man mit dem Rücken zur Mauer geschützt in der Sonne: Der Wind beginnt wieder, sobald du die Stufen hochgehst.", "Die Statue „Mula di Trieste“ auf den Felsen von Barcola."],
    faro: ["Faro della Vittoria", "Der Siegesleuchtturm an der Strada del Friuli, hoch über dem Meer. Wie San Giusto ist er einer der Orte, von denen man die Bora von oben sieht, mit dem Golf zu Füßen."],
    napoleonica: ["Strada Napoleonica", "Der Weg an der Karstkante zwischen Opicina und Prosecco: die weiteste Aussicht. Dort oben gibt es keinen Schutz, geh nur bei leichter Bora."],
    museo: ["Bora-Museum", "Das Borarium in Opicina: interaktive Stationen, Spiele und Erinnerungen von Menschen, die mit der Bora leben. Nur mit Anmeldung.", "Die Tram an der Endstation Opicina, ganz in der Nähe des Museums."],
    sella: ["Sella della Bora", "Ein Sattel im Val Rosandra, unterhalb des Monte Carso. Laut Bora-Museum weht die Bora hier am schnellsten in der ganzen Provinz. Man steigt von der Premuda-Hütte zu Fuß auf: Geh an einem ruhigen Tag, bei starker Bora kann man sich nicht auf den Beinen halten. Der Punkt auf der Karte ist ungefähr, der Link führt zur Hütte.", "Das Val Rosandra."]
  },
  sl: {
    invito: "Tapni številko ali ime: odpre se fotografija in kaj se tam dogaja, ko piha.",
    zone: { citta: "V mestu", dintorni: "Zunaj središča" }, quale: "Kateri zemljevid",
    carta: { citta: "Zemljevid središča Trsta z desetimi kraji", dintorni: "Zemljevid Trsta, Krasa in obale s šestimi kraji" },
    mappa: "Odpri v Google Zemljevidih", visite: "Rezerviraj obisk", golfo: "Zaliv", carso: "Kras", trieste: "Trst", muggia: "Milje", bora: "Burja",
    chiudi: "Zapri", prec: "Prejšnji", succ: "Naslednji", foto: "Fotografija", ritagliata: "obrezana", pd: "javna last",
    fonti: ["Kraji iz vodnika", "Muzeja burje", "in iz pripovedi", "Relief: Copernicus EU-DEM, USGS, NOAA. Ulice in obala ©"],
    molo: ["Molo Audace", "Pomol sega skoraj 250 metrov v morje, brez vsakega zavetja. Priti do priveza z vetrovnico na koncu je klasičen izziv. Ob močni burji ostani na obali: valovi segajo čez pomol.", "2. marec 2011, dan s sunkom 163 km/h."],
    unita: ["Piazza Unità", "Vogal palače deželne uprave burjo razdeli, veter pa kroži po trgu v nasprotni smeri urinega kazalca. S tega vogala se vidi, kako se morje dviga v grebene in vrtince pršca."],
    canale: ["Canal Grande in Ponterosso", "Burja udari v kanal od strani: na mostu za pešce Passaggio Joyce drži klobuk. Močno piha tudi na trgu Ponterosso tik ob njem."],
    veneto: ["Piazza Vittorio Veneto", "Pred poštno palačo. Tu so med prvimi napeljali vrvi, da so se ljudje obdržali na nogah. Najhujši je vogal z ulico Via Milano."],
    oberdan: ["Piazza Oberdan", "Od tod vozi openski tramvaj. Na širokih trgih ima burja prosto pot: tu navadno piha s strani sodišča, a ne vedno."],
    saba: ["Corso Saba in Via Pellico", "Na ta vogal pride burja z dveh strani: po korzu in z griča svetega Justa. To je eno od križišč s starih fotografij, na katerih se ljudje oprijemajo vrvi.", "Via Pellico s stopnišča Scala dei Giganti: vogal je na koncu ulice."],
    pestalozzi: ["Largo Pestalozzi", "V četrti Sveti Jakob, na vogalu z ulico Via del Molino a Vento. Eno najtežjih mest v Trstu: na vogalu stoji zaščitna pregrada. Mlin na veter, po katerem se ulica imenuje, ni dolgo zdržal, burja je bila premočna."],
    giusto: ["Sveti Just", "Trg pred stolnico na vrhu griča je med najpogostejšimi motivi starih razglednic burje. Z gradu se vidijo strehe in zaliv skupaj."],
    viabora: ["Via della Bora", "Ozka ulica starega mesta, ki nosi ime po vetru. Antonio Tribel je leta 1884 zapisal, da burja tu ustavlja ljudi bolj kot v kateri koli drugi ulici.", "Držalo v ulici Via della Bora leta 2008."],
    fodre: ["Fòdre, za zavetje", "Ozke uličice med Via San Sebastiano in Via della Pescheria, za trgom Piazza Unità. V narečju je »fòdra« podloga plašča: sem sunki ne sežejo.", "Via dei Cavazzeni, tik ob njih."],
    ferdinandeo: ["Ferdinandeo", "Prvi skok s Krasa proti mestu: križišče ulic Via Marchesetti in Via San Pasquale je natanko v smeri, v kateri se veter spušča, zavetja pa ni. Severneje, na krožišču pri Boschettu, se burja kot po kanalu spusti po ulici Viale Sanzio."],
    barcola: ["Barkovlje", "Obalna pot proti Miramaru. Ob obali se morje komaj premika, dlje od nje postane belo. Na terasah Topolini lahko s hrbtom ob zidu sediš na soncu v zavetju: veter te spet dobi, ko se povzpneš po stopnicah.", "Kip »Mula di Trieste« na skalah v Barkovljah."],
    faro: ["Faro della Vittoria", "Svetilnik zmage ob cesti Strada del Friuli, visoko nad morjem. Tako kot s Svetega Justa se tudi od tu burja gleda z višine, z zalivom pod sabo."],
    napoleonica: ["Napoleonova cesta", "Pot po kraškem robu med Opčinami in Prosekom: najširši razgled. Tam gori ni zavetja, pojdi le ob šibki burji."],
    museo: ["Muzej burje", "Borarium na Opčinah: interaktivne postaje, igre in spomini ljudi, ki živijo z burjo. Samo z rezervacijo.", "Tramvaj na končni postaji na Opčinah, blizu muzeja."],
    sella: ["Sella della Bora", "Sedlo v dolini Glinščice, pod Malim Krasom. Po podatkih Muzeja burje tu burja piha najhitreje v vsej pokrajini. Do njega se gre peš od koče Premuda: pojdi ob mirnem dnevu, ob močni burji se ne da stati. Točka na zemljevidu je približna, povezava vodi do koče.", "Dolina Glinščice."]
  }
};
export function luoghi(l) {
  const T = TP[l], R = " target=\"_blank\" rel=\"noopener\"";
  const pos = (z, lat, lon) => { const c = CARTE[z]; return "left:" + ((lon - c.lon0) * 586.2 / c.lato * 100).toFixed(1) + "%;top:" + ((c.lat1 - lat) * 833.33 / c.lato * 100).toFixed(1) + "%"; };
  const scritta = (testo, x, y) => '<span class="scritta" style="left:' + x + "%;top:" + y + '%">' + esc(testo) + "</span>";
  // la bora entra da est-nord-est: la freccia è la stessa sulle due carte
  const freccia = '<span class="da-dove"><b>' + esc(T.bora) + '</b><svg viewBox="0 0 46 24" width="46" height="24" aria-hidden="true"><path d="M44 3L5 19M5 19l11 1.6M5 19l7.4-8.4"/></svg></span>';
  const SCRITTE = { citta: scritta(T.golfo, 9, 11), dintorni: scritta(T.golfo, 14, 52) + scritta(T.carso, 66, 27) + scritta(T.trieste, 43, 56) + scritta(T.muggia, 25, 95) };
  const zona = (z) => {
    const qui = LUOGHI.filter((p) => p.zona === z), n = (p) => LUOGHI.indexOf(p) + 1;
    return '\n          <div class="zona" data-zona="' + z + '">\n            <h3 class="z-nome">' + esc(T.zone[z]) + '</h3>\n            <div class="cartina c-' + z + '" role="group" aria-label="' + esc(T.carta[z]) + '">' + SCRITTE[z] + freccia +
      qui.map((p) => '<button type="button" class="punto' + (p.riparo ? " riparo" : "") + '" data-luogo="' + p.id + '" style="' + pos(z, p.lat, p.lon) + '" aria-haspopup="dialog" aria-label="' + esc(n(p) + ". " + T[p.id][0]) + '">' + n(p) + "</button>").join("") +
      '</div>\n            <ol class="posti" start="' + n(qui[0]) + '">' + qui.map((p) => {
        const [nome, testo, vista] = T[p.id], [file, autore, [licenza, urlLic]] = p.foto;
        const lic = urlLic ? '<a href="' + urlLic + '"' + R + ">" + licenza + "</a>" : esc(T.pd);
        return '\n              <li id="luogo-' + p.id + '" data-luogo="' + p.id + '"><button type="button" class="apri" data-luogo="' + p.id + '" aria-haspopup="dialog"><span class="n' + (p.riparo ? " riparo" : "") + '">' + n(p) + "</span> <b>" + esc(nome) + "</b></button>" +
          '<div class="dett"><img src="/quanta-bora/img/luoghi/' + p.id + '.webp" width="1200" height="800" alt="' + esc(vista || nome) + '" loading="lazy" decoding="async" /><p>' + esc(testo) + '</p><p class="vai"><a href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(p.q) + '"' + R + ' data-conta="quanta-bora:mappa-' + p.id + '">' + esc(T.mappa) + "</a>" +
          (p.id === "museo" ? ' <a href="https://museobora.org/visite/"' + R + ' data-conta="quanta-bora:museo-visite">' + esc(T.visite) + "</a>" : "") + '</p><p class="credito">' + (vista ? esc(vista) + " " : "") + esc(T.foto) + ': <a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replace(/ /g, "_")) + '"' + R + ">" + esc(autore) + "</a>, " + lic + ", " + esc(T.ritagliata) + ".</p></div></li>";
      }).join("") + "\n            </ol>\n          </div>";
  };
  return "<!-- luoghi -->\n" + '          <p class="sez-sub invito" hidden>' + esc(T.invito) + '</p>\n          <div class="zone" role="group" aria-label="' + esc(T.quale) + '" hidden>' +
    ["citta", "dintorni"].map((z, i) => '<button type="button" data-zona="' + z + '" aria-pressed="' + (i === 0) + '">' + esc(T.zone[z]) + "</button>").join("") + "</div>" + zona("citta") + zona("dintorni") +
    '\n          <p class="piccolo">' + esc(T.fonti[0]) + ' <a href="https://museobora.org/i-luoghi-della-bora-2/"' + R + ">" + esc(T.fonti[1]) + "</a> " + esc(T.fonti[2]) + ' <a href="https://residenzale6a.it/maurizio-stagni-racconta-la-bora/"' + R + ">Maurizio Stagni</a>. " + esc(T.fonti[3]) + ' <a href="https://www.openstreetmap.org/copyright"' + R + ">OpenStreetMap</a> contributors.</p>\n" +
    '          <dialog class="luogo" id="luogo" aria-labelledby="luogoNome"><button type="button" class="chiudi" aria-label="' + esc(T.chiudi) + '"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button><div class="l-foto"></div><div class="l-testo"><h3 id="luogoNome" tabindex="-1"></h3><div class="l-corpo"></div><div class="l-giro"><button type="button" data-passo="-1">' + esc(T.prec) + '</button><span class="l-conto"></span><button type="button" data-passo="1">' + esc(T.succ) + "</button></div></div></dialog>\n          <!-- /luoghi -->";
}

/* ---------- le parole ---------- */
const PAROLE = {
  it: [["Bora gavemo?", "C'è bora? In triestino «gavemo» vuol dire «abbiamo»."], ["Refolo", "La raffica. La bora arriva a colpi, e ogni colpo è un refolo."],
    ["Borin", "La bora leggera. Su questa pagina: raffiche sotto i 40 km/h."], ["Bora scura", "La bora con nuvole, pioggia o neve. Con il cielo sereno è bora chiara."],
    ["Imborezà", "Si dice di una persona su di giri, piena di energia."]],
  en: [["Bora gavemo?", "Do we have Bora? In the Trieste dialect “gavemo” means “we have”."], ["Refolo", "A gust. The Bora comes in bursts, and each burst is a refolo."],
    ["Borin", "A light Bora. On this page: gusts below 40 km/h."], ["Bora scura", "“Dark Bora”, with clouds, rain or snow. Under a clear sky it is bora chiara, “light Bora”."],
    ["Imborezà", "Said of someone who is wound up and full of energy."]],
  de: [["Bora gavemo?", "Haben wir Bora? Im Triestiner Dialekt heißt „gavemo“ „wir haben“."], ["Refolo", "Die Böe. Die Bora kommt in Stößen, und jeder Stoß ist ein refolo."],
    ["Borin", "Die leichte Bora. Auf dieser Seite: Böen unter 40 km/h."], ["Bora scura", "Die „dunkle Bora“ mit Wolken, Regen oder Schnee. Bei klarem Himmel heißt sie bora chiara, „helle Bora“."],
    ["Imborezà", "Sagt man über jemanden, der aufgedreht und voller Energie ist."]],
  sl: [["Bora gavemo?", "Imamo burjo? V tržaškem narečju »gavemo« pomeni »imamo«."], ["Refolo", "Sunek. Burja prihaja v sunkih in vsak sunek je refolo."],
    ["Borin", "Šibka burja. Na tej strani: sunki pod 40 km/h."], ["Bora scura", "»Temna burja« z oblaki, dežjem ali snegom. Ob jasnem nebu je to bora chiara, »jasna burja«."],
    ["Imborezà", "Tako rečejo človeku, ki je razigran in poln energije."]]
};
export function parole(l) {
  return "<!-- parole -->" + '<dl class="parole">' + PAROLE[l].map(([p, s]) => '\n          <div><dt lang="it">' + esc(p) + "</dt><dd>" + esc(s) + "</dd></div>").join("") + "\n        </dl><!-- /parole -->";
}
