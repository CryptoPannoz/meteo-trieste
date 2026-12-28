/* quanta-bora/articoli/foto.mjs (22 dic 2026)

   Le foto degli articoli sulla bora: vere, mai generate (Alberto: «le immagini AI fanno veramente schifo … citando
   le fonti, vedi se c'è qualcosa di open»). Solo licenze che permettono di ripubblicare (CC0, pubblico dominio,
   CC BY, CC BY-SA, Copernicus), controllate sulla pagina d'origine il 22 dic 2026.
   In img/ ogni foto ha quattro file: <file>.jpg e .webp (16:9, fino a 1200 px), -720.webp e -240.webp (3:2).
   «testo» è la didascalia e anche il testo alternativo: dice che cosa si vede e dove, niente di più. Se non sappiamo
   che quel giorno c'era bora, non lo scriviamo. */
const CC = (v) => ["CC " + v.toUpperCase(), "https://creativecommons.org/licenses/" + v.replace(" ", "/") + "/"];
const PD = ["PD", "https://creativecommons.org/publicdomain/mark/1.0/"];
const COMMONS = "https://commons.wikimedia.org/wiki/File:";

export const FOTO = {
  "come-funziona": { file: "bora-dal-satellite", w: 1200, h: 675, autore: "dati Copernicus Sentinel 2024", chi: "ue", sito: "Wikimedia Commons",
    licenza: ["Copernicus", "https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice"],
    pagina: COMMONS + "Bora_wind_creates_spectacular_patterns_on_the_Adriatic_Sea_(Copernicus_2024-12-07).webp",
    testo: { it: "La bora vista dal satellite, tra la costa croata e l'isola di Pago: le righe bianche sono schiuma, nella direzione del vento.",
      en: "The Bora seen from a satellite, between the Croatian coast and the island of Pag: the white streaks are foam, lined up with the wind.",
      de: "Die Bora vom Satelliten aus, zwischen der kroatischen Küste und der Insel Pag: Die weißen Streifen sind Gischt in Windrichtung.",
      sl: "Burja s satelita, med hrvaško obalo in otokom Pag: bele črte so pena v smeri vetra." } },
  "dove-nasce": { file: "altopiano-del-nanos", w: 1200, h: 675, autore: "Bob Ramsak", sito: "Wikimedia Commons", licenza: CC("by-sa 4.0"),
    pagina: COMMONS + "View_west_from_the_Ple%C5%A1a_Peak_on_the_Nanos_Plateau.jpg",
    testo: { it: "Il bordo dell'altopiano del Nanos, in Slovenia, sopra la valle del Vipacco.",
      en: "The edge of the Nanos plateau in Slovenia, above the Vipava valley.",
      de: "Der Rand der Hochebene Nanos in Slowenien, über dem Vipava-Tal.",
      sl: "Rob planote Nanos nad Vipavsko dolino." } },
  "chiara-scura": { file: "piazza-unita-nuvole", w: 1024, h: 576, autore: "dani7c3", sito: "Flickr", licenza: CC("by-sa 2.0"),
    pagina: "https://www.flickr.com/photos/40247021@N03/3710665414",
    testo: { it: "Nuvole scure su piazza Unità, a Trieste: un temporale in arrivo dal mare.",
      en: "Dark clouds over Piazza Unità in Trieste: a storm coming in from the sea.",
      de: "Dunkle Wolken über der Piazza Unità in Triest: Ein Gewitter zieht vom Meer heran.",
      sl: "Temni oblaki nad trgom Piazza Unità v Trstu: z morja prihaja nevihta." } },
  "trieste-con-la-bora": { file: "onda-molo-audace", w: 1024, h: 576, autore: "why 137", sito: "Flickr", licenza: CC("by 2.0"),
    pagina: "https://www.flickr.com/photos/78752351@N03/8174297594",
    testo: { it: "Un'onda si rompe sul Molo Audace, con le Rive di Trieste sullo sfondo.",
      en: "A wave breaks on the Molo Audace, with the Trieste waterfront behind it.",
      de: "Eine Welle bricht am Molo Audace, dahinter die Uferstraße von Triest.",
      sl: "Val se razbije ob pomolu Molo Audace, v ozadju tržaško nabrežje." } },
  "bura-burja": { file: "porto-di-segna", w: 1200, h: 675, autore: "Sergey", sito: "Wikimedia Commons", licenza: CC("by-sa 2.0"),
    pagina: COMMONS + "Sea_in_Senj.jpg",
    testo: { it: "Mare mosso davanti al porto di Segna (Senj), in Croazia.",
      en: "Rough sea off the harbour of Senj, Croatia.",
      de: "Raue See vor dem Hafen von Senj (Zengg) in Kroatien.",
      sl: "Razburkano morje pred pristaniščem v Senju na Hrvaškem." } },
  "bora-maestrale": { file: "mistral-castello-if", w: 1200, h: 675, autore: "Vincent", sito: "Wikimedia Commons", licenza: PD,
    pagina: COMMONS + "Mistral_sur_le_Frioul.JPG",
    testo: { it: "Il mistral davanti a Marsiglia: una barca tra gli spruzzi sotto il castello d'If.",
      en: "The mistral off Marseille: a boat in the spray below the Château d'If.",
      de: "Der Mistral vor Marseille: ein Boot in der Gischt unter dem Château d'If.",
      sl: "Mistral pred Marseillem: čoln v pršcu pod gradom If." } },
  "bora-grecale": { file: "meltemi-kos", w: 914, h: 514, autore: "maxilgatto", sito: "Flickr", licenza: CC("by 2.0"),
    pagina: "https://www.flickr.com/photos/7911247@N07/490350468",
    testo: { it: "Il meltemi sull'isola greca di Coo (Kos), davanti alla costa turca.",
      en: "The meltemi on the Greek island of Kos, across from the Turkish coast.",
      de: "Der Meltemi auf der griechischen Insel Kos, gegenüber der türkischen Küste.",
      sl: "Meltemi na grškem otoku Kos, nasproti turške obale." } },
  "nome-bora": { file: "carta-dei-venti-1650", w: 1200, h: 675, autore: "Jan Janssonius, 1650", chi: "carta", sito: "Wikimedia Commons", licenza: PD,
    pagina: COMMONS + "1650_Jansson_Wind_Rose,_Anemographic_Chart,_or_Map_of_the_Winds_-_Geographicus_-_Anemographica-jannson-1650.jpg",
    testo: { it: "Una carta dei venti olandese del Seicento: attorno alla rosa, i venti hanno la testa di uomini che soffiano.",
      en: "A Dutch chart of the winds from the 17th century: around the rose, the winds are drawn as blowing heads.",
      de: "Eine niederländische Windkarte aus dem 17. Jahrhundert: Rund um die Rose sind die Winde als blasende Köpfe gezeichnet.",
      sl: "Nizozemska karta vetrov iz 17. stoletja: okoli vetrovnice so vetrovi narisani kot glave, ki pihajo." } },
  "borea": { file: "borea-torre-dei-venti", w: 1200, h: 675, autore: "George E. Koronaios", sito: "Wikimedia Commons", licenza: CC("by-sa 4.0"),
    pagina: COMMONS + "The_relief_panels_on_the_frieze_of_the_Tower_of_the_Winds._The_wind_god_Boreas.jpg",
    testo: { it: "Borea nel fregio della Torre dei Venti, ad Atene.",
      en: "Boreas on the frieze of the Tower of the Winds in Athens.",
      de: "Boreas im Fries des Turms der Winde in Athen.",
      sl: "Borej na frizu Stolpa vetrov v Atenah." } },
  "tergeste": { file: "teatro-romano-trieste", w: 1200, h: 675, autore: "Luca Aless", sito: "Wikimedia Commons", licenza: CC("by-sa 4.0"),
    pagina: COMMONS + "Trieste_-_Teatro_Romano_01.jpg",
    testo: { it: "Il teatro romano di Trieste, ai piedi del colle di San Giusto.",
      en: "The Roman theatre in Trieste, at the foot of the San Giusto hill.",
      de: "Das römische Theater in Triest, am Fuß des Hügels San Giusto.",
      sl: "Rimsko gledališče v Trstu, ob vznožju griča sv. Justa." } }
};

const UI = {
  it: { foto: "Foto di", carta: "Carta di", ue: "Immagine dell'Unione Europea,", ente: "Unione Europea", pd: "pubblico dominio", taglio: "ritagliata", cop: "uso libero" },
  en: { foto: "Photo by", carta: "Map by", ue: "European Union,", ente: "European Union", pd: "public domain", taglio: "cropped", cop: "free to use" },
  de: { foto: "Foto von", carta: "Karte von", ue: "Europäische Union,", ente: "Europäische Union", pd: "gemeinfrei", taglio: "zugeschnitten", cop: "frei nutzbar" },
  sl: { foto: "Foto:", carta: "Karta:", ue: "Evropska unija,", ente: "Evropska unija", pd: "javna last", taglio: "obrezano", cop: "prosta uporaba" }
};
/* il nome da citare: per i dati Copernicus la formula è in italiano o in inglese */
function autore(f, l) { return f.chi === "ue" && l !== "it" ? "Copernicus Sentinel data 2024" : f.autore; }
/* «Foto di X, Flickr, CC BY 2.0, ritagliata.» con i link alla pagina d'origine e alla licenza */
export function credito(id, l) {
  const f = FOTO[id], U = UI[l], a = (u, t) => '<a href="' + u + '" target="_blank" rel="noopener">' + t + "</a>";
  const lic = f.licenza[0] === "PD" ? U.pd : f.licenza[0] === "Copernicus" ? U.cop : f.licenza[0];
  return U[f.chi || "foto"] + " " + autore(f, l) + ", " + a(f.pagina, f.sito) + ", " + a(f.licenza[1], lic) + ", " + U.taglio + ".";
}
/* Autore e copyright per i dati strutturati (schema.org ImageObject): Search Console li chiede dal 28 dic 2026.
   Dicono le stesse cose della didascalia. Il © va solo dove l'autore ha ancora i diritti (le licenze CC), non sul
   pubblico dominio né sui dati Copernicus. */
export function diritti(id, l) {
  const f = FOTO[id], U = UI[l], chi = autore(f, l);
  return {
    creator: f.chi === "ue" ? { "@type": "Organization", name: U.ente } : { "@type": "Person", name: f.autore.replace(/, \d{4}$/, "") },
    creditText: chi,
    copyrightNotice: f.licenza[0] === "PD" ? U.pd : f.licenza[0] === "Copernicus" ? U.ente + ", " + chi : "© " + f.autore + ", " + f.licenza[0]
  };
}
