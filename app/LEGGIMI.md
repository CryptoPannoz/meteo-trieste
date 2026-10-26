# Vento Trieste a griglie — stato del lavoro

**In standby dal 26 ottobre 2026.** Si riprende più avanti da qui.

## L'idea

Critica ricevuta: l'app di oggi è troppo complessa e poco personalizzabile. La nuova versione lascia che ognuno si costruisca le sue pagine a griglia, come sugli strumenti di bordo B&G/Garmin: sceglie la griglia (2x2, 1x3, 4x2…) e in ogni riquadro mette quello che gli serve. Chi esce a Grado vede per primo il surfometro di Grado e le previsioni di Grado.

Il sito classico resta tale e quale. La nuova versione vive accanto, in `/app/`, con iscrizione gratuita via email. Alla fine sul sito classico comparirà un pop-up: "Vuoi vedere la nuova versione di Vento Trieste? Iscriviti, è gratuito".

## Fatto

- **Tela di progetto (privata):** https://claude.ai/artifact/PswAm8ub69vqiZyxZCp2hz, con telefono 2x2, telefono 1x3 Grado senza account, scelta del riquadro cliccabile e tablet 4x2. Approvata il 26 ottobre.
- **Fase 1, l'app in locale:** `index.html`, `app.css` e `app.js` in questa cartella. Si prova su `localhost:8777/app/` con la configurazione `ventotrieste` di `.claude/launch.json`.
  - Pagine pronte: Golfo (2x2 sul telefono, 4x2 sul tablet), Grado (1x3), Istria (2x2). Si scorrono col dito o con le schede in basso.
  - Editor (matita in alto):
    - griglia: 1x1, 1x2, 2x2, 1x3, 2x3; su tablet e computer anche 3x2, 4x2 e 3x3. Sul telefono le griglie larghe si ridispongono su 2 colonne;
    - scelta del riquadro per categoria o con la ricerca;
    - nome della pagina, spostare, eliminare e aggiungere pagine.
  - Salvataggio solo nel browser: `localStorage`, chiave `vt-app-v1`.
  - Riquadri:
    - surfometro: Barcola (con ripiego su Monte Grisa), Grado, Lignano, Muggia, Zusterna, Marina Julia, Lago di Cavazzo;
    - 13 centraline;
    - 7 webcam: le immagini si aggiornano ogni 2 minuti, i video partono al tocco;
    - Spinta della Bora (Open-Meteo, da 6 ore fa a tra 18 ore);
    - barometro di Trieste molo (Protezione Civile FVG, variazione in 3 ore);
    - Windguru Trieste (spot 49156) e Grado (49154);
    - bollettino ARPA FVG;
    - mappa Golfo o Istria.
  - Dati: gli stessi del sito (`dati-live.js`, cioè il Worker con ripiego sul proxy), nessun servizio nuovo.
  - Regole rispettate:
    - vento sempre "5-18 kt 063° NE", senza nomi dei venti; barometro con freccia e hPa;
    - soglie dei dati freschi come sul sito: Barcola 20 minuti, centraline 30, Cavazzo 40, barometro 45;
    - dicitura esatta della Protezione Civile e "ARPA FVG - S.O.C. OSMER e GRN".
  - Pagina fuori da Google (`noindex`).

## Da sapere

- La mappa (`mappa-golfo.js`) regge una sola carta per pagina web: la ospita il primo riquadro mappa, gli altri dicono dove si trova.
- Il widget Windguru è un iframe: nei riquadri stretti gli si dà una larghezza minima di 560 px e si scorre di lato.
- Windguru Lignano manca: serve il codice dello spot.
- Le webcam video non sono state provate fino all'avvio del video.
- Solo tema scuro per ora.

## Prossimi passi

1. **Account:** iscrizione con email e codice a 6 cifre, più "Accedi con Google". Utenti e pagine in un database; il candidato è Neon Auth sull'account Neon bebroggi. Prima di creare qualsiasi servizio vanno confermati servizio e account.
2. **Privacy:** informativa e casella di consenso separata per le email di novità.
3. **Prova con pochi amici:** `/app/` online senza link e fuori da Google. È la prima volta che si va su `main`: va chiesto prima.
4. **Pop-up sul sito classico, per ultimo:**
   - una volta sola, con "Più tardi";
   - non su /barcolana2026/;
   - clic e iscrizioni contati con GoatCounter.
