/* sitemap-date.mjs (28 dic 2026)

   Mette in sitemap.xml la data vera dell'ultima modifica di ogni pagina: quella del commit che ha cambiato quello che
   si legge (titolo, descrizione, testo). Non contano script, stili, menu, piè di pagina, elenchi «altri articoli» e
   numeri di versione: Google tiene conto di <lastmod> solo se è affidabile.
   Una pagina modificata e non ancora in un commit prende la data di oggi.

   Uso, dalla cartella del sito:  node sitemap-date.mjs
   Lo lancia anche quanta-bora/lingue.mjs (quindi articoli.mjs e diario.mjs). Serve la storia di git completa. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RADICE = dirname(fileURLToPath(import.meta.url)), SITO = "https://ventotrieste.info", FILE = join(RADICE, "sitemap.xml");
function git(...a) { return execFileSync("git", a, { cwd: RADICE, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); }

/* quello che si legge nella pagina */
function letto(html) {
  const testa = [/<title>([^<]*)/, /<meta name="description" content="([^"]*)/].map(function (r) { return (html.match(r) || [])[1] || ""; }).join("|");
  return testa + "|" + html.replace(/<!--[\s\S]*?-->/g, " ").replace(/[\s\S]*?<body[^>]*>/i, "")
    .replace(/<(script|style|dialog|nav|footer|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<section[^>]*aria-labelledby="t-altri"[\s\S]*?<\/section>/gi, " ")
    .replace(/<header class="(?:testata|topbar)"[\s\S]*?<\/header>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function ultima(file) {
  const adesso = letto(readFileSync(join(RADICE, file), "utf8"));
  let data = null;
  for (const riga of git("log", "--format=%H %cs", "--", file).trim().split("\n").filter(Boolean)) {
    const [commit, giorno] = riga.split(" ");
    let allora;
    try { allora = letto(git("show", commit + ":" + file)); } catch (e) { break; }
    if (allora !== adesso) break;
    data = giorno;
  }
  return data || new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
}

if (git("rev-parse", "--is-shallow-repository").trim() === "true") console.warn("sitemap: la storia di git è parziale, lascio le date come sono");
else {
  let cambiate = 0;
  const prima = readFileSync(FILE, "utf8");
  const dopo = prima.replace(/<loc>([^<]+)<\/loc><lastmod>([^<]*)<\/lastmod>/g, function (tutto, loc, data) {
    const file = loc.replace(SITO + "/", "") + "index.html";
    if (!existsSync(join(RADICE, file))) throw new Error("sitemap.xml: " + loc + " non esiste");
    const vera = ultima(file);
    if (vera !== data) cambiate++;
    return "<loc>" + loc + "</loc><lastmod>" + vera + "</lastmod>";
  });
  if (dopo !== prima) writeFileSync(FILE, dopo);
  console.log("sitemap: " + cambiate + " date cambiate");
}
