/* quanta-bora/menu.mjs (22 dic 2026)

   Il menu di /quanta-bora/ e dei suoi articoli, nelle quattro lingue (Alberto: «metti anche qua il menu,
   metti le guide, deve essere facile da condividere»). Stessa idea del menu del sito (footer-widgets.js,
   blocco «Menu»): elenco su due colonne con fili sottili, poi le righe, poi la birra.
   Qui si scrive solo l'HTML, così i link agli articoli li leggono anche i motori di ricerca; stile in
   menu.css, apertura, tema e condivisione in menu.js. Lo usano lingue.mjs (pagina live) e articoli.mjs. */
import { ARTICOLI, DIARIO, LIVE, breve, esc, percorso } from "./articoli/dati.mjs";

export const VERSIONE_MENU = "20261222a";

const TX = {
  it: { menu: "Menu", chiudi: "Chiudi", condividi: "Condividi", copiato: "Link copiato", installa: "Installa l'app",
    pagina: "Quanta bora c'è", ora: "La bora adesso", giorni: "Prossimi giorni", cam: "Webcam", dove: "Dove soffia", podio: "Le bore più forti", diario: "Diario della bora",
    guide: "Guide sulla bora", archivio: "Le grandi bore in foto", tutte: "Tutte le guide",
    sito: "Vento Trieste", diretta: "Vento in diretta", mappa: "Mappa del vento", previsioni: "Previsioni", attivita: "QR per bar e hotel",
    tema: "Tema", scuro: "Scuro", chiaro: "Chiaro", segui: "Seguici", su: "Vento Trieste su ", birra: "Offrimi una birra" },
  en: { menu: "Menu", chiudi: "Close", condividi: "Share", copiato: "Link copied", installa: "Install the app",
    pagina: "How much Bora", ora: "The Bora now", giorni: "Next few days", cam: "Webcams", dove: "Where it blows", podio: "The strongest Boras", diario: "Bora diary",
    guide: "Bora guides", archivio: "The great Boras in photos", tutte: "All guides (in Italian)",
    sito: "Vento Trieste (in Italian)", diretta: "Live wind", mappa: "Wind map", previsioni: "Forecast", attivita: "QR for bars and hotels",
    tema: "Theme", scuro: "Dark", chiaro: "Light", segui: "Follow us", su: "Vento Trieste on ", birra: "Buy me a beer" },
  de: { menu: "Menü", chiudi: "Schließen", condividi: "Teilen", copiato: "Link kopiert", installa: "App installieren",
    pagina: "Wie viel Bora", ora: "Die Bora jetzt", giorni: "Nächste Tage", cam: "Webcams", dove: "Wo sie weht", podio: "Die stärksten Boras", diario: "Bora-Tagebuch",
    guide: "Rund um die Bora", archivio: "Die großen Boras in Fotos", tutte: "Alle Artikel (auf Italienisch)",
    sito: "Vento Trieste (auf Italienisch)", diretta: "Wind live", mappa: "Windkarte", previsioni: "Vorhersage", attivita: "QR für Bars und Hotels",
    tema: "Design", scuro: "Dunkel", chiaro: "Hell", segui: "Folgen", su: "Vento Trieste auf ", birra: "Gib mir ein Bier aus" },
  sl: { menu: "Meni", chiudi: "Zapri", condividi: "Deli", copiato: "Povezava kopirana", installa: "Namesti aplikacijo",
    pagina: "Kako močno piha", ora: "Burja zdaj", giorni: "Naslednji dnevi", cam: "Kamere", dove: "Kje piha", podio: "Najmočnejše burje", diario: "Dnevnik burje",
    guide: "Vodnik po burji", archivio: "Velike burje v slikah", tutte: "Vsi vodniki (v italijanščini)",
    sito: "Vento Trieste (v italijanščini)", diretta: "Veter v živo", mappa: "Zemljevid vetra", previsioni: "Napoved", attivita: "QR za bare in hotele",
    tema: "Videz", scuro: "Temno", chiaro: "Svetlo", segui: "Sledi nam", su: "Vento Trieste na ", birra: "Plačaj mi pivo" }
};

const RIGHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const CONDIVIDI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
const INSTALLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500V15M8 11l4 4 4-4M5 20.500h14"/></svg>';
const BIRRA = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 13v13.500A2.500 2.500 0 0 0 9.500 29h9a2.500 2.500 0 0 0 2.500-2.500V13"/>' +
  '<path d="M21 16h3a3 3 0 0 1 3 3v3.500a3 3 0 0 1-3 3h-3M11.500 18v6.500M16.500 18v6.500"/>' +
  '<path class="qm-schiuma" d="M8 13a3.800 3.800 0 0 1-.500-7.500A4.500 4.500 0 0 1 15 4a4.200 4.200 0 0 1 6.500 3A3.100 3.100 0 0 1 21 13z"/></svg>';
const SOCIAL = [
  ["Instagram", "https://www.instagram.com/ventotrieste.info/",
    '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.2"/></g><circle cx="17.2" cy="6.8" r="1.25" fill="currentColor"/>'],
  ["LinkedIn", "https://www.linkedin.com/company/ventotrieste/",
    '<path fill="currentColor" d="M20.4 20.5h-3.5v-5.600c0-1.300 0-3-1.900-3-1.800 0-2.100 1.400-2.100 2.900v5.700H9.400V9h3.400v1.600c.5-.9 1.600-1.900 3.400-1.900 3.600 0 4.200 2.400 4.200 5.500zM5.300 7.400a2.060 2.060 0 1 1 0-4.100 2.060 2.060 0 0 1 0 4.100zM7.100 20.500H3.600V9h3.500z"/>']
];

/* il pulsante in testata */
export function pulsante(l) {
  return '<button class="qm-apri" type="button" data-menu aria-haspopup="dialog" aria-controls="menuQb" aria-label="' + TX[l].menu + '">' + RIGHE + "<span>" + TX[l].menu + "</span></button>";
}

/* il pannello; idArticolo: l'articolo aperto, "diario" nel diario della bora, null nella pagina live */
export function menu(l, idArticolo) {
  const t = TX[l], base = idArticolo ? LIVE[l] : "", lang = l === "en" || l === "de" ? "?lang=" + l : "";
  const voce = function (href, testo, qui) {
    return '\n          <a href="' + href + '"' + (qui ? ' aria-current="page"' : "") + ">" + esc(testo) + "</a>";
  };
  const gruppo = function (titolo, voci) {
    return '\n        <p class="qm-titolo">' + esc(titolo) + '</p>\n        <nav class="qm-griglia" aria-label="' + esc(titolo) + '">' + voci.join("") + "\n        </nav>";
  };
  return "<!-- menu -->\n  " +
    '<dialog class="qm" id="menuQb" tabindex="-1" aria-label="' + t.menu + '" data-copiato="' + esc(t.copiato) + '">\n    <div class="qm-testa"><b>Vento Trieste</b>' +
    '<button type="button" class="qm-chiudi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span>' + t.chiudi + '</span></button></div>\n    <div class="qm-corpo">' +
    '\n        <div class="qm-azioni"><button type="button" data-condividi="menu">' + CONDIVIDI + "<span>" + t.condividi + "</span></button>" +
    '<a href="/guida/app/" data-vt-app data-installa>' + INSTALLA + "<span>" + esc(t.installa) + "</span></a></div>" +
    gruppo(t.pagina, [["#banda", t.ora], ["#giorni", t.giorni], ["#webcam", t.cam], ["#dove", t.dove], ["#podio-bore", t.podio]]
      .map(function (v) { return voce(base + v[0], v[1]); }).concat([voce(DIARIO[l], t.diario, idArticolo === "diario")])) +
    gruppo(t.guide, ARTICOLI.map(function (a) { return voce(percorso(a, l), breve(a, l), a.id === idArticolo); })
      .concat([voce("/guida/quanta-bora/" + lang, t.archivio), voce("/guida/", t.tutte)])) +
    gruppo(t.sito, [voce("/", t.diretta), voce("/mappa/", t.mappa), voce("/#previsioni", t.previsioni), voce("/attivita/", t.attivita)]) +
    '\n        <div class="qm-riga"><b>' + t.tema + '</b><div class="qm-scelta" role="group" aria-label="' + t.tema + '"><button type="button" data-tema="dark">' + t.scuro +
    '</button><button type="button" data-tema="light">' + t.chiaro + "</button></div></div>" +
    '\n        <div class="qm-riga"><b>' + t.segui + '</b><div class="qm-social">' + SOCIAL.map(function (s) {
      return '<a href="' + s[1] + '" target="_blank" rel="noopener" data-conta="quanta-bora:' + s[0].toLowerCase() + '" aria-label="' + t.su + s[0] + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + s[2] + "</svg></a>";
    }).join("") + "</div></div>" +
    '\n        <div class="qm-insegna"><a class="qm-birra" href="/#birra" data-conta="quanta-bora:birra">' + BIRRA + "<span>" + t.birra + "</span></a></div>" +
    "\n    </div>\n  </dialog><!-- /menu -->";
}
