#!/usr/bin/env python3
"""Le due carte di «Gli angoli della bora» (/quanta-bora/#dove): il centro e i dintorni, col rilievo vero.

Alberto (22 dic 2026): «prendi i rilievi come abbiamo già su Vento Trieste, fai qualcosa di più carino».
Stessi dati e stessa ombreggiatura di mappa/genera-rilievo.py, più strade, parchi e costa di OpenStreetMap.
I punti numerati non sono nell'immagine: li mette sezioni.mjs, che legge i riquadri da carte.json.
Più la carta del golfo sotto la freccia di «Da dove arriva il vento» (vento(), 22 dic 2026: «la mappa è buia,
non si capisce niente, falla molto meglio»): anelli, nomi, scie e freccia li disegna rosa() in index.html.

Output in quanta-bora/img/luoghi/: carta-citta.webp, carta-dintorni.webp, carta-vento.webp e le versioni -scura
(tema scuro della pagina), 1200×1200 px (1200×1000 quella del vento); e quanta-bora/carte.json coi riquadri.

Dati (una volta sola, in ~/.cache/ventotrieste-rilievo, fuori dal repo):
  quote: AWS Terrain Tiles; strade e costa: OpenStreetMap via Overpass (© OpenStreetMap contributors, ODbL)
Rigenerare:  python3 -m venv /tmp/venv-rilievo && /tmp/venv-rilievo/bin/pip install numpy pillow
             /tmp/venv-rilievo/bin/python quanta-bora/genera-carte.py [vento]
"""
import importlib.util, io, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

QUI = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("rilievo", os.path.join(QUI, "..", "mappa", "genera-rilievo.py"))
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
USCITA = os.path.join(QUI, "img", "luoghi")
OSM = os.path.expanduser("~/.cache/ventotrieste-rilievo/osm")
PX, S = 1200, 2                                    # lato finale e sovracampionamento
CLIENTE = "ventotrieste-mappa/1.0"

# lon0, lat1 = angolo in alto a sinistra; lato in unità mappa (x = lon × 586,2, y = lat × 833,33)
CARTE = {
    "citta":    {"lon0": 13.7612, "lat1": 45.6563, "lato": 15.24, "z": 14, "esag": 2.6, "terra": 0.945, "mare": (13.7622, 45.6545),
                 "larghezze": {"trunk": 9, "primary": 8, "secondary": 7, "tertiary": 6, "unclassified": 4, "residential": 4,
                               "living_street": 4, "pedestrian": 4, "service": 2, "steps": 2, "footway": 1.4}},
    "dintorni": {"lon0": 13.705, "lat1": 45.7290, "lato": 111.4, "z": 13, "esag": 2.4, "terra": 1, "mare": (13.715, 45.67),
                 "larghezze": {"motorway": 5, "trunk": 5, "primary": 4, "secondary": 2.6}},
}
OVERPASS = {
    "citta": """[out:json][timeout:150];(way["highway"]["service"!~"parking_aisle|driveway"](45.634,13.752,45.662,13.800);
      way["natural"="coastline"](45.57,13.66,45.75,13.95);way["leisure"~"park|garden"](45.634,13.752,45.662,13.800););out geom tags;""",
    "dintorni": """[out:json][timeout:150];(way["highway"~"^(motorway|trunk|primary|secondary)$"](45.59,13.68,45.73,13.92);
      way["natural"="coastline"](45.55,13.60,45.80,14.00););out geom tags;""",
}
TEMI = {
    "":       {"mare": (207, 226, 234), "strada": (255, 255, 255), "bordo": (186, 180, 162), "parco": (196, 214, 172), "costa": (150, 172, 180)},
    "-scura": {"mare": (14, 36, 48),    "strada": (92, 108, 117), "bordo": (34, 43, 49),    "parco": (45, 62, 54),    "costa": (84, 108, 120)},
}
# tinta altimetrica per il tema scuro: le stesse quote di genera-rilievo.py
SCURA = [(0, (52, 65, 73)), (60, (57, 71, 76)), (180, (66, 83, 81)), (350, (77, 95, 87)), (550, (90, 104, 94)), (800, (102, 111, 102))]

def osm(nome):
    f = os.path.join(OSM, nome + ".json")
    if not os.path.exists(f):
        os.makedirs(OSM, exist_ok=True)
        subprocess.run(["curl", "-sf", "-m", "200", "-A", CLIENTE, "--data-urlencode", "data=" + OVERPASS[nome],
                        "https://overpass-api.de/api/interpreter", "-o", f], check=True)
    return json.load(open(f))["elements"]

def scarica_quote(lon, lat, z):
    """Le tile che servono a R.quote(), prese con curl e messe nella sua cache."""
    mx, my = R.merc(lon, lat, z)
    for tx in range(int((mx.min() - 1) // 256), int(mx.max() // 256) + 2):
        for ty in range(int((my.min() - 1) // 256), int(my.max() // 256) + 2):
            f = os.path.join(R.CACHE, str(z), str(tx), f"{ty}.png")
            if os.path.exists(f): continue
            os.makedirs(os.path.dirname(f), exist_ok=True)
            subprocess.run(["curl", "-sf", "--retry", "3", "-A", CLIENTE, "-o", f, R.URL.format(z=z, x=tx, y=ty)], check=True)

def tinta(z, tab):
    qs = [q for q, _ in tab]
    return np.stack([np.interp(z, qs, [c[i] for _, c in tab]) for i in range(3)], axis=-1)

def carta(nome, c):
    ux0, uy0 = (c["lon0"] - R.LON0) * R.KX, (R.LAT1 - c["lat1"]) * R.KY
    N, ppu = PX * S, PX * S / c["lato"]
    lon, lat = R.griglia(ux0, uy0, PX, PX, PX / c["lato"])
    scarica_quote(lon, lat, c["z"])
    q = R.quote(lon, lat, c["z"])
    R.ESAGERAZIONE = c["esag"]
    luce = np.clip(R.ombra(q, lat, PX / c["lato"]), 0.55, 1.14)[1:-1, 1:-1]
    q = np.maximum(q[1:-1, 1:-1], 0)
    xy = lambda g: [(((p["lon"] - R.LON0) * R.KX - ux0) * ppu, ((R.LAT1 - p["lat"]) * R.KY - uy0) * ppu) for p in g]
    dati = [e for e in osm(nome) if e["type"] == "way"]
    # il mare: la costa come barriera, poi si riempie partendo da un punto al largo
    barriera = Image.new("L", (N, N), 0); d = ImageDraw.Draw(barriera)
    coste = [xy(e["geometry"]) for e in dati if e["tags"].get("natural") == "coastline"]
    for p in coste: d.line(p, fill=128, width=3)
    sx = int(((c["mare"][0] - R.LON0) * R.KX - ux0) * ppu); sy = int(((R.LAT1 - c["mare"][1]) * R.KY - uy0) * ppu)
    ImageDraw.floodfill(barriera, (sx, sy), 255)
    mare = barriera.point(lambda v: 255 if v == 255 else 0)
    print(f"{nome}: mare {np.asarray(mare).mean() / 2.55:.0f}% della carta")
    for tema, T in TEMI.items():
        rgb = tinta(q, R.TINTA if not tema else SCURA) * (luce * c["terra"] if not tema else luce ** 2.4 * 0.95)[..., None]
        im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((N, N), Image.BICUBIC)
        # parchi: tinta sopra il rilievo, a metà trasparenza, così l'ombra resta
        parchi = Image.new("L", (N, N), 0); d = ImageDraw.Draw(parchi)
        for e in dati:
            if e["tags"].get("leisure") in ("park", "garden") and len(e["geometry"]) > 2: d.polygon(xy(e["geometry"]), fill=150)
        im.paste(Image.new("RGB", (N, N), T["parco"]), (0, 0), parchi)
        im.paste(Image.new("RGB", (N, N), T["mare"]), (0, 0), mare)
        d = ImageDraw.Draw(im)
        for p in coste: d.line(p, fill=T["costa"], width=3, joint="curve")
        strade = sorted((e for e in dati if e["tags"].get("highway") in c["larghezze"] and e["tags"].get("tunnel") != "yes"),
                        key=lambda e: c["larghezze"][e["tags"]["highway"]])
        for bordo in (True, False):
            for e in strade:
                l = c["larghezze"][e["tags"]["highway"]] * S
                if bordo and l < 4 * S: continue
                p = xy(e["geometry"])
                area = e["tags"].get("area") == "yes" and len(p) > 2
                if area and not bordo: d.polygon(p, fill=T["strada"])
                elif not area: d.line(p, fill=T["bordo"] if bordo else T["strada"], width=int(l + (2 * S if bordo else 0)), joint="curve")
        im = im.resize((PX, PX), Image.LANCZOS)
        for qualita in (82, 76, 70, 64, 58, 52):
            b = io.BytesIO(); im.save(b, "WEBP", quality=qualita, method=6)
            if b.tell() <= 170 * 1024: break
        open(os.path.join(USCITA, f"carta-{nome}{tema}.webp"), "wb").write(b.getvalue())
        print(f"  carta-{nome}{tema}.webp: qualità {qualita}, {b.tell() / 1024:.0f} KB")

# la carta del vento: 360×300 nel disegno di rosa(), col molo al centro e 20 km = 112 unità del disegno
VENTO = {"lon": 13.7522, "lat": 45.65, "w": 360, "h": 300, "k": 112 / 150, "z": 11, "esag": 2.5}
MARE_VENTO = {"": ((205, 228, 236), (178, 211, 224)), "-scura": ((22, 52, 68), (13, 35, 48))}   # vicino a riva, al largo

def vento():
    """La costa è quella di mappa-golfo.js (TERRA), come nella mappa del sito: qui serve anche Grado e l'Istria."""
    c = VENTO
    R.ESAGERAZIONE = c["esag"]
    W, H = 1200, 1000
    ppu = W / (c["w"] / c["k"])
    ux0 = (c["lon"] - R.LON0) * R.KX - c["w"] / c["k"] / 2
    uy0 = (R.LAT1 - c["lat"]) * R.KY - c["h"] / c["k"] / 2
    lon, lat = R.griglia(ux0, uy0, W, H, ppu)
    scarica_quote(lon, lat, c["z"])
    q = R.quote(lon, lat, c["z"])
    luce = np.clip(R.ombra(q, lat, ppu), 0.5, 1.12)[1:-1, 1:-1]
    q = np.maximum(q[1:-1, 1:-1], 0)
    m = Image.new("L", (W * 4, H * 4), 0); d = ImageDraw.Draw(m)
    anelli = [[((x - ux0) * ppu, (y - uy0) * ppu) for x, y in p] for p in R.terra()]
    for p in anelli: d.polygon([(x * 4, y * 4) for x, y in p], fill=255)
    terra = m.resize((W, H), Image.LANCZOS)
    # quanto è vicina la riva: la maschera sfocata schiarisce il mare lungo la costa
    riva = np.clip(np.asarray(terra.filter(ImageFilter.GaussianBlur(38)), dtype=float) / 128, 0, 1)[..., None]
    for tema, T in TEMI.items():
        rgb = tinta(q, R.TINTA if not tema else SCURA) * (luce if not tema else luce ** 2.0 * 1.22)[..., None]
        suolo = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
        chiaro, fondo = (np.array(x, dtype=float) for x in MARE_VENTO[tema])
        mare = Image.fromarray((fondo * (1 - riva) + chiaro * riva).astype(np.uint8))
        im = Image.composite(suolo, mare, terra)
        d = ImageDraw.Draw(im)
        for p in anelli: d.line(p + [p[0]], fill=T["costa"], width=3, joint="curve")
        for qualita in (84, 78, 72, 66, 60, 54):
            b = io.BytesIO(); im.save(b, "WEBP", quality=qualita, method=6)
            if b.tell() <= 110 * 1024: break
        open(os.path.join(USCITA, f"carta-vento{tema}.webp"), "wb").write(b.getvalue())
        print(f"  carta-vento{tema}.webp: qualità {qualita}, {b.tell() / 1024:.0f} KB")

if __name__ == "__main__":
    os.makedirs(USCITA, exist_ok=True)
    vento()                                        # solo questa: genera-carte.py vento
    if "vento" in sys.argv[1:]: sys.exit()
    for nome, c in CARTE.items(): carta(nome, c)
    json.dump({n: {k: c[k] for k in ("lon0", "lat1", "lato")} for n, c in CARTE.items()}, open(os.path.join(QUI, "carte.json"), "w"), indent=2)
