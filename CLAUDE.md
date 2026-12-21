# Vento Trieste — meteo in tempo reale

Vento/bora a Trieste in tempo reale, raffiche e previsioni.
- **Repo:** github.com/CryptoPannoz/meteo-trieste
- **Dominio:** ventotrieste.info
- **Clasp:** ✅ account Google principale di Alberto (il default di clasp; l'indirizzo è nel `PROJECTS.md` del
  workspace, non in questo repo pubblico). scriptId in `.clasp.json`.
- **GoatCounter:** sito `ventotrieste` (ventotrieste.goatcounter.com), senza cookie. Il token API per /admin sta nel
  Worker `ventotrieste-previsioni`, mai nei file.

## Pagine nuove: sempre GoatCounter (regola di Alberto, 14/11/2026)
Ogni pagina nuova del sito, articoli della guida compresi, prima del push ha:
1. **GoatCounter + eventi dei clic**, prima di `</body>`, come in tutte le altre pagine:
   ```html
   <!-- GoatCounter (statistiche anonime, senza cookie) + eventi dei clic (/eventi.js) -->
   <script data-goatcounter="https://ventotrieste.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
   <script src="/eventi.js?v=20261107" defer></script>
   ```
2. **Una riga in `PAGINE_NUOVE`** di `admin/admin.js` (percorso, nome, data, testo degli eventi): così Alberto la
   vede nella scheda «Pagine nuove» di /admin, con le visite e il link a GoatCounter per le provenienze.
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

## IndexNow (Bing, e da lì DuckDuckGo, Ecosia, Copilot e la ricerca di ChatGPT)
La chiave è il file `5fab54550a1727d2a23a8e1e43fcf137.txt` nella radice: è pubblica per costruzione (serve a
dimostrare che il sito è nostro), non è una credenziale. Per segnalare pagine nuove o cambiate, dopo il deploy:
`curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" -d '{"host":"ventotrieste.info","key":"5fab54550a1727d2a23a8e1e43fcf137","urlList":["https://ventotrieste.info/..."]}' https://api.indexnow.org/indexnow`
(200 o 202 = ricevuto). Google non usa IndexNow: per Google c'è «Controllo URL → Richiedi indicizzazione» in Search Console.
---
*Workspace multi-progetto — vedi `PROJECTS.md` nella radice. GitHub: gh=CryptoPannoz. 🔒 Niente credenziali nei file.*
