/* quanta-bora/sezioni.mjs (22 dic 2026)

   Le sezioni scritte della pagina live, nelle quattro lingue: «Cosa succede quando soffia» (la scala
   livello per livello con le attività), «Dove vederla» (carta con cinque luoghi) e «Parole della bora».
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

/* ---------- dove vederla ---------- */
const LUOGHI = [
  { id: "molo", lat: 45.6523, lon: 13.7661, q: "Molo Audace, Trieste" },
  { id: "giusto", lat: 45.6469, lon: 13.7742, q: "Castello di San Giusto, Trieste" },
  { id: "barcola", lat: 45.6858, lon: 13.7474, q: "Pineta di Barcola, Trieste" },
  { id: "napoleonica", lat: 45.6983, lon: 13.7414, q: "Strada Napoleonica, Trieste" },
  { id: "museo", lat: 45.6873, lon: 13.7884, q: "Museo della Bora, Via Nazionale 49, Opicina, Trieste" }
];
const TP = {
  it: {
    mappa: "Apri la mappa", carta: "Carta di Trieste con cinque posti dove vedere la bora", golfo: "Golfo", carso: "Carso", visite: "Prenota la visita",
    molo: ["Molo Audace e Rive", "Il molo entra nel mare per quasi 250 metri davanti a piazza Unità: è il posto dove la senti di più. Con la bora forte guardalo da terra."],
    giusto: ["San Giusto", "Dal colle, in cima alla città vecchia, si vedono insieme i tetti e il golfo."],
    barcola: ["Barcola", "Il lungomare verso Miramare. Con la bora il mare davanti è striato di bianco: stai sul marciapiede, non sul bordo."],
    napoleonica: ["Strada Napoleonica", "Il sentiero sul ciglione del Carso, tra Opicina e Prosecco: la vista più ampia. Lassù non c'è riparo, vacci con la bora leggera."],
    museo: ["Museo della Bora", "Il Borarium di Opicina: postazioni interattive, giochi e ricordi di chi vive con la bora. Solo su prenotazione."]
  },
  en: {
    mappa: "Open the map", carta: "Map of Trieste with five places to see the Bora", golfo: "Gulf", carso: "Karst", visite: "Book a visit",
    molo: ["Molo Audace and the seafront", "The pier runs almost 250 metres into the sea in front of Piazza Unità: this is where you feel it most. In a strong Bora, watch it from the shore."],
    giusto: ["San Giusto hill", "From the top of the old town you see the rooftops and the gulf together."],
    barcola: ["Barcola", "The promenade towards Miramare. With the Bora the sea is streaked with white: stay on the pavement, not at the water's edge."],
    napoleonica: ["Strada Napoleonica", "The path along the edge of the Karst, between Opicina and Prosecco: the widest view. There is no shelter up there, so go in a light Bora."],
    museo: ["Bora Museum", "The Borarium in Opicina: interactive displays, games and memories of people who live with the Bora. By appointment only."]
  },
  de: {
    mappa: "Karte öffnen", carta: "Karte von Triest mit fünf Orten, um die Bora zu sehen", golfo: "Golf", carso: "Karst", visite: "Besuch anmelden",
    molo: ["Molo Audace und Uferpromenade", "Die Mole ragt vor der Piazza Unità fast 250 Meter ins Meer: hier spürst du sie am stärksten. Bei starker Bora schau vom Ufer aus zu."],
    giusto: ["San Giusto", "Vom Hügel über der Altstadt sieht man die Dächer und den Golf zusammen."],
    barcola: ["Barcola", "Die Promenade Richtung Miramare. Bei Bora ist das Meer weiß gestreift: bleib auf dem Gehsteig, nicht an der Wasserkante."],
    napoleonica: ["Strada Napoleonica", "Der Weg an der Karstkante zwischen Opicina und Prosecco: die weiteste Aussicht. Dort oben gibt es keinen Schutz, geh nur bei leichter Bora."],
    museo: ["Bora-Museum", "Das Borarium in Opicina: interaktive Stationen, Spiele und Erinnerungen von Menschen, die mit der Bora leben. Nur mit Anmeldung."]
  },
  sl: {
    mappa: "Odpri zemljevid", carta: "Zemljevid Trsta s petimi kraji za ogled burje", golfo: "Zaliv", carso: "Kras", visite: "Rezerviraj obisk",
    molo: ["Molo Audace in nabrežje", "Pomol sega skoraj 250 metrov v morje pred trgom Piazza Unità: tu jo najbolj začutiš. Ob močni burji ga glej z obale."],
    giusto: ["Sveti Just", "Z griča nad starim mestom se vidijo strehe in zaliv skupaj."],
    barcola: ["Barkovlje", "Obalna pot proti Miramaru. Ob burji je morje belo progasto: ostani na pločniku, ne ob robu vode."],
    napoleonica: ["Napoleonska cesta", "Pot po kraškem robu med Opčinami in Prosekom: najširši razgled. Tam gori ni zavetja, pojdi le ob šibki burji."],
    museo: ["Muzej burje", "Borarium na Opčinah: interaktivne postaje, igre in spomini ljudi, ki živijo z burjo. Samo z rezervacijo."]
  }
};
export function luoghi(l) {
  const T = TP[l], W = 320, H = 326, LON = 13.7125, LAT = 45.7045, k = W / (px(13.8025) - px(LON));
  const fx = (x) => (x - px(LON)) * k, fy = (y) => (y - py(LAT)) * k;
  const terra = costa(px(LON), py(LAT), px(LON) + W / k, py(LAT) + H / k, fx, fy, 1.6);
  const punti = LUOGHI.map((p, i) => { const x = fx(px(p.lon)).toFixed(1), y = fy(py(p.lat)).toFixed(1);
    return '<a href="#luogo-' + p.id + '" aria-label="' + esc(i + 1 + ". " + T[p.id][0]) + '"><circle class="tocco" cx="' + x + '" cy="' + y + '" r="20"/><circle class="punto" cx="' + x + '" cy="' + y + '" r="11"/><text x="' + x + '" y="' + y + '">' + (i + 1) + "</text></a>"; }).join("");
  const voci = LUOGHI.map((p, i) => '\n            <li id="luogo-' + p.id + '"><span class="n" aria-hidden="true">' + (i + 1) + "</span><div><b>" + esc(T[p.id][0]) + "</b><p>" + esc(T[p.id][1]) + " " +
    '<a href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(p.q) + '" target="_blank" rel="noopener" data-conta="quanta-bora:mappa-' + p.id + '" aria-label="' + esc(T.mappa + ": " + T[p.id][0]) + '">' + esc(T.mappa) + "</a>" +
    (p.id === "museo" ? ' <a href="https://museobora.org/visite/" target="_blank" rel="noopener" data-conta="quanta-bora:museo-visite">' + esc(T.visite) + "</a>" : "") + "</p></div></li>").join("");
  return "<!-- luoghi -->\n" + '          <svg class="cartina" viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="' + esc(T.carta) + '"><rect class="mare" width="' + W + '" height="' + H + '"/><path class="terra" d="' + terra + '"/>' +
    '<text class="lm" x="58" y="190">' + esc(T.golfo) + '</text><text class="lt" x="262" y="112">' + esc(T.carso) + "</text>" + punti + "</svg>\n" +
    '          <ol class="posti">' + voci + "\n          </ol>\n          <!-- /luoghi -->";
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
