# Vento Trieste — meteo in tempo reale

Vento/bora a Trieste in tempo reale, raffiche e previsioni.
- **Repo:** github.com/CryptoPannoz/meteo-trieste
- **Dominio:** ventotrieste.info
- **Clasp:** ✅ account Google principale di Alberto (il default di clasp; l'indirizzo è nel `PROJECTS.md` del
  workspace, non in questo repo pubblico). scriptId in `.clasp.json`.
- **GoatCounter:** sito `ventotrieste` (ventotrieste.goatcounter.com), senza cookie. Il token API per /admin sta nel
  Worker `ventotrieste-previsioni`, mai nei file.

## Mail pubblica: vento@bebroggi.it (27/12/2026)
È l'indirizzo di contatto su tutte le pagine del vento (Trieste, Garda, Porto Pollo): alias Aruba verso la casella di
Alberto, che inoltra a Gmail. Nelle pagine non si mette la sua mail personale.

## /admin non sta più nel sito (22/12/2026)
L'area riservata la serve il Worker `ventotrieste-previsioni` (repo privato `vento-previsioni`, cartella
`pagine/admin/`): <https://ventotrieste-previsioni.bebroggi.workers.dev/admin/>. Motivo: le pagine pubbliche caricano
script di altri (Windguru, webcam, GoatCounter, hls.js) e su `ventotrieste.info` potevano leggere la sessione. Qui
restano il rimando `admin/index.html` e l'elenco `admin/pagine-nuove.json`. Niente login o sessioni su questo dominio.

## Pagine nuove: sempre GoatCounter (regola di Alberto, 14/11/2026)
Ogni pagina nuova del sito, articoli della guida compresi, prima del push ha:
1. **GoatCounter + eventi dei clic**, prima di `</body>`, come in tutte le altre pagine:
   ```html
   <!-- GoatCounter (statistiche anonime, senza cookie) + eventi dei clic (/eventi.js) -->
   <script data-goatcounter="https://ventotrieste.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
   <script src="/eventi.js?v=20261107" defer></script>
   ```
2. **Una riga in `admin/pagine-nuove.json`** (percorso, nome, data, testo degli eventi): così Alberto la vede nella
   scheda «Pagine nuove» di /admin, con le visite e il link a GoatCounter per le provenienze. Basta il push del sito.
3. Se va indicizzata: la riga in `sitemap.xml`. Se è un articolo della guida: la carta e il `BlogPosting` in
   `guida/index.html` e la riga in «Altri articoli» di tutti gli altri articoli.

GoatCounter non si configura: il percorso compare da solo alla prima visita. Una pagina che non va contata
(redirect, area riservata) ha il commento `<!-- senza-goatcounter -->`: `controlla-deploy.sh` ferma il deploy di
una pagina nuova che non ha né lo script né il commento.

## Quanta bora c'è in quattro lingue (21/12/2026)
- `/quanta-bora/` è l'italiano e il **modello**; `/quanta-bora/en/`, `/de/`, `/sl/` sono copie generate. Dopo ogni
  modifica alla pagina italiana: `node quanta-bora/lingue.mjs`. Le copie non si toccano a mano.
- La lingua di ogni pagina è quella di `<html lang>`, mai quella del telefono: prima Google leggeva `/quanta-bora/` in
  inglese e non l'aveva indicizzata. `/bora` (indirizzo corto da stampare) sceglie invece la lingua del telefono.

- **Riordino del 27/12/2026** (Alberto: «compattale, fai qualcosa di più pulito»). Sotto il borometro ci sono righe a
  tendina (`<details class="tendina">` in `#sezioni`): bora di oggi, da dove arriva, prossimi giorni, webcam, angoli, podio,
  capire la bora, parole, domande; poi invito ai locali, firma comune e fondo. Ogni riga ha titolo e riassunto, e per oggi,
  direzione e previsione il riassunto è quello del momento. Si aprono col tocco, da tastiera, da un link (`apriPer()`) o,
  col mouse, passandoci sopra per 350 ms; non si richiudono da sole. Le webcam partono solo a tendina aperta.
  Aperta all'arrivo c'è solo «Quanta bora c'è stata oggi»; l'animazione che le apriva da sole è stata provata e tolta
  (Alberto, 27/12/2026: «non va bene»): non rimetterla.
  «Cosa fare quando soffia» è stata tolta: non rimetterla.
- **Invito ai locali in un riquadro bianco** come il cartoncino, con un QR vero che apre `/bora/` (Alberto, 27/12/2026:
  «metti un box… così si legge poco»). È l'unico riquadro pieno della pagina oltre al borometro.
- **Il fondo è come in Vento Trieste** (Alberto, 27/12/2026): firma comune, poi un riquadro con la birra e tre tendine
  (Partner, Fonti, Vento Trieste). **Le fonti stanno solo lì**: nelle sezioni solo le didascalie delle foto.
- Il podio, «Gli angoli della bora», «Le parole» e le loro fonti li scrive `quanta-bora/sezioni.mjs`, sempre tramite
  `lingue.mjs`: i testi si cambiano lì.
- «Da dove arriva il vento»: lo sfondo è `img/luoghi/carta-vento.webp` (e `-scura`), fatto da
  `genera-carte.py vento` con la costa di `mappa-golfo.js`; paesi, anello, scie e freccia li disegna `rosa()`
  in `index.html` (360×300, molo al centro, 20 km = 112). Se cambia il riquadro si cambiano insieme.
- «Gli angoli della bora» (`#dove`): sedici luoghi in `LUOGHI`/`TP` di `sezioni.mjs`, due carte col rilievo (centro e
  fuori dal centro) e la foto che si apre in un `<dialog>`; senza JavaScript le schede si leggono sotto le carte.
  Gli sfondi li fa `quanta-bora/genera-carte.py` (chiaro e scuro, più i riquadri in `carte.json`). Foto in
  `quanta-bora/img/luoghi/<id>.webp`, 1200×800, solo con licenza libera e con autore e licenza nella scheda: niente
  immagini di Google Maps o Street View, non si possono ripubblicare. Ogni luogo ha una fonte (elenco nel commento
  di `sezioni.mjs`). La posizione della Sella della Bora è indicativa.
- «I prossimi giorni» sono le previsioni di **ARPA FVG – OSMER** per la costa (22/12/2026, prima era Météo-France):
  tre tasti coi giorni e sotto quello scelto, come in home, col bollettino nella lingua della pagina. Le legge `/osmer?l=…` del Worker `ventotrieste-dati`
  (`cloudflare-worker/dati/osmer.js`: pagina «costa» di meteo.fvg.it più la zona A9 Trieste dell'XML), perché
  meteo.fvg.it non ha CORS. Licenza CC BY 4.0: nel fondo pagina (`#giorniFonte`) restano fonte, licenza, data di emissione e di
  acquisizione, e niente loghi. Solo previsioni: i dati delle stazioni ARPA in tempo reale non si ripubblicano.
  «Niente bora» = il bollettino non la annuncia. Se OSMER cambia impaginazione il Worker serve l'ultima copia buona.
- Sul telefono (fino a 700 px) c'è la barra in basso `#barra` (classe `dock`; `.barra` è già delle strisce della
  classifica): quattro sezioni più «Menu», cinque voci al massimo. In fondo alla pagina restano sempre l'invito ai
  locali verso `/attivita/` e «Un progetto di Alberto Broggi, bebroggi.it».
- **Il borometro** (la banda in cima, 27/12/2026, Alberto: «tutto compatto, prendi ad esempio il surfometro»): verdetto,
  sotto sempre la direzione («106° est-sud-est»), riquadro «vento medio - raffica» (18-34 km/h, nodi sotto), riquadro
  della raffica massima con sopra solo l'ora, scala, riga del meteo con le icone di `meteo-riga.js`, un commento solo,
  piede. La direzione non si ripete nel commento. Se non ci sta, `stringi()` toglie un pezzo alla volta.
- **Direzione corretta di 10°, qui e in `/schermo/`** (Alberto, 27/12/2026): sul molo la bora si legge fino a 120° e
  usciva «Scirocco». `raddrizza()` toglie 10° a ogni lettura; poi è bora da 0° a 120° (al molo 10-130°), scirocco da 120° a 200°. Home,
  surfometro e bot non cambiano. `?prova=114,60` usa i gradi del molo.
  L'anemometro è la stazione 212, sulla diga davanti al Bagno Lanterna (45.649981, 13.752239): sta scritto in fondo alla pagina.
- **Sempre km/h** (Alberto, 22/12/2026): niente interruttore; i nodi stanno solo in piccolo sotto vento medio - raffica
  e massima (`nodi()`).
- **Impaginazione da documento** (22/12/2026, «usciamo dalle AI slop»): righe, elenchi, tipografia e foto vere. Non
  rimettere card uguali in fila, riquadri «Lo sapevi?», barre pastello, icone decorative, riquadri con pulsante.
- **Podio** (27/12/2026): foto grande e tre gradini da toccare, ognuno con la sua foto e la sua storia (`podio()` in
  `sezioni.mjs`; la pagina cambia solo la scelta). Del febbraio 2015 non c'è una foto libera e la didascalia lo dice. Le
  bore dalla quarta in giù stanno nella tendina «Le altre grandi bore», con due rese uguali: `classifica()` nella pagina
  e in `lingue.mjs`. Si cambiano insieme.
- **Webcam**: sul telefono una alla volta, coi nomi da toccare; sul computer tutte. Lanterna e Monte Grisa sono dirette
  YouTube del CISAR: il video compare quando parte, se no un avviso. A volte la Lanterna è spenta («Live streaming
  offline»). Le immagini `*_live.jpg` di YouTube per queste due sono copertine fisse di giorno: non sono fotogrammi.

## Telefono (22/12/2026)
- Le regole per il telefono stanno in fondo a `footer-widgets.css` (blocco «Telefono, giro del 22 dic 2026») e nel blocco
  `@media (max-width: 639px)` di `quanta-bora/index.html`. Pesi: 400 il testo, 500 le note, 600 titoli e numeri.
- Prima di pubblicare una modifica grafica si guarda a 320, 360 e 412 px e a 360 px col testo di Android al 130%
  (`text-size-adjust: 130%`): molti telefoni sono così, e a dimensione normale i tagli non si vedono.
- `/barcolana2026/` ha una copia ferma del CSS comune (`barcolana2026/footer-widgets.css`): la grafica è approvata dai
  partner e non segue i cambi del sito. I JavaScript comuni invece li usa ancora.
- Il cambio di tema sta nel menu, anche sul computer e in `/quanta-bora/`.

## Previsioni in home (27/12/2026)
- Ordine deciso da Alberto: la previsione AI in cima, in un box blu sempre visibile, poi OSMER, Windguru e «Altre
  previsioni» (Bora e Aladin, chiusa). In fondo l'aveva provata ed è tornata su lo stesso giorno. La sezione resta aperta; Windguru e l'AI si caricano quando ci si arriva vicino.
- La previsione AI (`previsione-ai.js`) è «una via di mezzo»: logo e giorno, il tempo con l'icona e la riga OSMER, a che
  ora c'è vento a Barcola (media da 12 kt, come nel bot), e, sotto «Apri i dettagli», la scala a tacche per fascia (4 kt
  l'una, colori di `scala-vento.js`) e il commento. Temperature, pioggia e mare hanno le icone della riga del surfometro. Col vento da sud mostra prima Premantura, Zambratija e Grado (`sud` di `/domani`) e
  dice che Barcola non è lo spot. Giudizi (⛏️ ⭐️) e «come l'ho fatta» stanno solo nel bot Telegram: non rimetterli.

## Menu (22/12/2026)
- Nella barra in alto ci sono solo il nome, l'ora dell'ultimo dato (computer) e «Menu». Lite · Pro e tema stanno nel
  menu, su richiesta di Alberto: non rimetterli in alto.
- Lo costruisce `footer-widgets.js` (blocco «Menu») dai link di `<nav id="topnav">`: Prima volta qui?, Installa l'app
  e Condividi, Sezioni, Luoghi, Altre pagine, righe (tema, versione, Instagram e LinkedIn), birra. Elenco su due colonne con fili sottili: niente
  pastiglie, riquadri per voce o emoji. Una pagina nuova va in `SPOT` o `ALTRE`.
- La birra è un'insegna al neon che lampeggia, voluta da Alberto: due cali di luce ogni 5 secondi, mai più di tre al
  secondo, ferma con «riduci movimento». È l'unica cosa accesa del menu.
- «Installa l'app» resta sempre in vista (Alberto, 22/12/2026): in cima al menu e nella firma in fondo, anche dentro
  l'app già installata, dove porta a `/guida/app/`. L'invito che si apre da solo aspetta che il menu sia chiuso.
- `/quanta-bora/` e i suoi articoli hanno lo stesso menu nelle quattro lingue: HTML in `quanta-bora/menu.mjs`, più
  `menu.css` e `menu.js` (pannello, tema, condivisione). Dopo una modifica: `node quanta-bora/articoli.mjs` e, se cambia
  il CSS o il JS, `VERSIONE_MENU` in `menu.mjs` e i due indirizzi in `quanta-bora/index.html`. `/#birra` apre in home
  la finestra della birra.
- La Barcolana (`data-menu-semplice`) tiene il vecchio elenco.

## Instagram e LinkedIn (22/12/2026)
In evidenza in fondo a tutte le pagine, `/quanta-bora/` compresa dal 27/12/2026: `SOCIAL` e `segui` in `vt-app.js` (la
firma comune, si vede anche dall'app). Due voci anche nel menu (`footer-widgets.js`) e una riga in `/webcam-trieste/`. La
pagina Barcolana non li ha: la grafica è approvata dai partner. Clic su GoatCounter: `esce: instagram.com`,
`esce: linkedin.com`.

## Saluto di Natale (24/12/2026, a tempo)
Pop-up con neve, abeti e logo su tutte le pagine tranne Barcolana, schermo e admin: `auguri.js`, caricato da `vt-app.js`. Chi lo
chiude non lo rivede quel giorno; dalle 22 del 25/12 non si apre più e si può togliere (cosa: in cima al file). Si prova
con `?auguri`. Copia identica in `vento-centrale/sito/` per Vento Garda. I video stanno in `natale-2026/`.

## Per hotel, bar e attività (22/12/2026)
- `/attivita/` fa il cartoncino col QR (A6, A5, A4, A3; nero o bianco; col nome, senza logo: tolto
  il 22/12/2026) e presenta lo schermo e il codice iframe per i siti.
  `/hotel/qr/` (l'indirizzo nella mail agli hotel) rimanda lì con `?tipo=hotel`.
- Il foglio lo disegna solo `attivita/cartoncino.js`: lo usa anche `vento-trieste-materiali/espansione/hotel-qr/genera.mjs`
  per i PDF pronti. Dopo una modifica si rifanno anche quelli. Oltre l'A3 niente: il PDF è vettoriale, si ingrandisce.
- QR: hotel → `/hotel/?h=<sigla>` (campagna «hotel»); gli altri → `/bora/?a=<sigla>` (campagna «attivita»). La regola
  della sigla è in `cartoncino.js` e in `vento-previsioni/src/hotel.js`: se cambia, i QR stampati non tornano più.
- **Link nelle mail** (22/12/2026): `?da=<gruppo>` su `/attivita/` e `/schermo/`. Il sito manda gli eventi anonimi
  `mail:<gruppo>` (aperto), `-compila`, `-pdf`, `-schermo`; il gruppo va anche con i dati del modulo. L'elenco dei gruppi
  è in `vento-previsioni/src/giri.js`; i numeri sono in /admin, scheda «Mail: chi apre il link». Si conta il gruppo, mai
  la persona: la pagina promette visite anonime. Le mail del 21 e 22/12 sono partite senza `da`: `/attivita/` le riconosce
  dal solo `?tipo=`, quindi altrove quel link si mette sempre con `da`.
- `/schermo/` è la bora a tutto schermo per televisori e tablet (`?a=<sigla>`, `?l=<lingua>`). Codice ES5 e misure
  fisse ingrandite da JavaScript, perché i browser dei televisori sono vecchi. `schermo/testi.js` lo scrive `lingue.mjs`.

## Articoli sulla bora per chi visita Trieste (21/12/2026)
- Dieci articoli brevi, ognuno in IT/EN/DE/SL, con indirizzo nella cartella della sua lingua: `/quanta-bora/<slug>/`,
  `/quanta-bora/en/<slug>/`… La pagina live della stessa lingua fa da indice (sezione «Capire la bora», `#capire`).
- I testi stanno in `quanta-bora/articoli/<id>.json` (quattro lingue per file), le foto in
  `quanta-bora/articoli/img/`, con autore, licenza, fonte e didascalia in `quanta-bora/articoli/foto.mjs`. Solo foto
  vere con licenza libera, **mai immagini generate** (Alberto, 22/12/2026: «fanno veramente schifo»); la didascalia dice
  che cosa si vede, e parla di bora solo se la fonte lo dice. Le pagine non si
  toccano a mano: si cambia il JSON e si lancia `node quanta-bora/articoli.mjs`, che controlla i testi, riscrive le 40
  pagine, il blocco in `sitemap.xml` e le righe in `admin/pagine-nuove.json`, poi lancia `lingue.mjs`.
- Fatti verificati con le fonti elencate in fondo a ogni articolo: niente cifre o storie senza fonte.
- Nella pagina live «Capire la bora» ha dieci righe e la foto piccola (`elenco()` in `dati.mjs`, `PRIMO`
  in cima). Se il titolo è lungo il JSON ha `breve`; `curiosita` per ora non si usa.

## Diario della bora (28/12/2026)
- `/quanta-bora/diario-della-bora/` (`/en/bora-diary/`, `/de/bora-tagebuch/`, `/sl/dnevnik-burje/`): tutte le giornate con
  raffiche di bora da 40 km/h al molo, dal 1° novembre 2025 (prima l'archivio della stazione è vuoto). Serve a Google:
  numeri nostri scritti nell'HTML. Le pagine le scrive `quanta-bora/diario.mjs`, i dati stanno in `diario.json`, la tabella
  da scaricare in `diario.csv`: non si toccano a mano. Testi o stile cambiati: `node quanta-bora/diario.mjs --rifai`.
- La riga «Ultima giornata di bora» sotto il borometro è `ultima()` in `diario-dati.mjs`. La pagina toglie i numeri quando
  oggi la bora è già arrivata a 40 km/h (parla il grafico); il link resta.
- Lo aggiorna da solo `.github/workflows/diario-bora.yml`, tre volte al giorno, con un commit su `main` solo quando la
  bora ha soffiato: **prima di un push si fa `git pull`**.
- Conta solo il vento da bora (0-120° dopo i 10° tolti). La raffica di 90 km/h del 9/9/2026 veniva da ovest-nord-ovest, in un
  temporale: non è bora, non rimetterla né nel diario né tra le grandi bore.

## Grandi bore: controllate sull'archivio ARPA (28/12/2026)
- `STORICHE` in `quanta-bora/index.html` sono le sette bore più forti dell'archivio giornaliero ARPA FVG-OSMER, «Trieste molo
  F.lli Bandiera», dal 1994 al 28/12/2026, una per episodio: 168 (11/2/2012), 163 (1-2/3/2011), 156 (5-6/2/2015), 152 (10/3/2010),
  148 (17/1/2017), 147 (23/11/2005), 142 (6/3/2008). Subito dopo vengono 134 (11/1/2003) e 133 (1/12/2013 e 22/2/2018).
- Con `c: 1` (22/11/2025 e 2/11/2026) sono solo per confronto: niente numero, sotto le altre. Dal 1994 oltre 70 giornate
  hanno avuto raffiche da 119 km/h in su.
- Prima di aggiungere una raffica si guarda la direzione. ARPA conta i giorni in ora UTC, il diario in ora italiana: vicino a
  mezzanotte la stessa raffica può avere due date. Mancano dati nel 1994-95 e da metà settembre a metà novembre 2020.
- Le fonti di ogni bora (giorno nell'archivio ARPA e articolo che la conferma, tutti aperti e letti) stanno in
  `/guida/bora-forte/#fonti-bore`; in fondo a `/quanta-bora/` ci sono gli stessi link. Se cambia `STORICHE` si aggiornano insieme.

## Video e figure in `/guida/spinta-bora/` (28/12/2026)
Stanno in `guida/spinta-bora/img/` e le disegna `vento-trieste-materiali/espansione/spinta-bora-2026/` (`genera.mjs sito`, conti in
`calcola.py`): non si ritoccano qui. I numeri del testo e della tabella (118 giorni, dal 1/9 al 27/12/2026) si cambiano insieme alle figure.

## Una pagina per argomento (28/12/2026)
- `/bora-trieste/` e `/come-leggere-surfometro/` erano doppioni: ora rimandano a `/quanta-bora/come-funziona-la-bora/` e a
  `/guida/surfometro/`. Senza `noindex`, se no Google butta la pagina vecchia invece di passare il valore alla nuova.
- `sitemap-date.mjs` mette in `sitemap.xml` la data dell'ultimo commit che ha cambiato il testo di ogni pagina. Lo lancia
  `lingue.mjs` (quindi anche `articoli.mjs` e `diario.mjs`); se cambi un'altra pagina: `node sitemap-date.mjs`.
- Il codice per i siti in `/attivita/` ha sotto un link visibile a Vento Trieste: è quello che Google conta, l'iframe no.
  Il testo resta il nome del sito, niente parole chiave.
- Vento Garda qui non si linka: è un progetto indipendente (22/12/2026). Vento Porto Pollo sì, in home e in `/spot/`.

## Search Console (27/12/2026)
- La sitemap inviata a Google è `https://ventotrieste.info/sitemap.xml?v=2`: senza `?v=2` restava «Couldn't fetch» da giugno.
  Se si blocca ancora, si invia con un numero nuovo. Lo stesso vale per Vento Garda e Vento Porto Pollo.
- Esclusioni volute, da non «correggere»: `/bora` e `/schermo/` (noindex), indirizzi `http://` e `www`, `?utm_…`, `?lang=…`,
  file `.js`.

## IndexNow (Bing, e da lì DuckDuckGo, Ecosia, Copilot e la ricerca di ChatGPT)
La chiave è il file `5fab54550a1727d2a23a8e1e43fcf137.txt` nella radice: è pubblica per costruzione (serve a
dimostrare che il sito è nostro), non è una credenziale. Per segnalare pagine nuove o cambiate, dopo il deploy:
`curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" -d '{"host":"ventotrieste.info","key":"5fab54550a1727d2a23a8e1e43fcf137","urlList":["https://ventotrieste.info/..."]}' https://api.indexnow.org/indexnow`
(200 o 202 = ricevuto). Google non usa IndexNow: per Google c'è «Controllo URL → Richiedi indicizzazione» in Search Console.
---
*Workspace multi-progetto — vedi `PROJECTS.md` nella radice. GitHub: gh=CryptoPannoz. 🔒 Niente credenziali nei file.*
