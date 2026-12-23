"""Exporta a cidade 3D (projeto mapa-3d-rio-do-sul) para os arquivos leves do site.
python -X utf8 _scripts/exportar.py [relevo entorno predios arvores agua fachada ruas fotos vias]   (sem argumento faz tudo)
Coordenadas: metros, x = leste, y = norte, origem no centro da cena (UTM 22S 633603, 6989862). Arquivos .bin = gzip."""
import gzip, io, json, math, sys, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
Image.MAX_IMAGE_PIXELS = None
AQUI = Path(__file__).resolve().parent.parent
FONTE = AQUI.parent / "Instagram inova" / "reels_2027-01" / "mapa-3d-rio-do-sul" / "dados"
D = AQUI / "site" / "dados"; F = AQUI / "site" / "fotos"; CACHE = AQUI / "cache"
for p in (D, F, CACHE): p.mkdir(parents=True, exist_ok=True)
R, CX, CY = 5200, 633603, 6989862
fazer = set(sys.argv[1:]) or {"relevo", "entorno", "predios", "arvores", "agua", "fachada", "ruas", "fotos", "vias"}
UNI = dict(urbana=(1098, -521), tec=(-560, -436), sede=(-1000, 2550))

def grava(nome, *partes):
    b = b"".join(np.ascontiguousarray(p).tobytes() for p in partes); z = gzip.compress(b, 9); (D / nome).write_bytes(z); print(f"{nome}: {len(b)/1e6:.2f} MB -> {len(z)/1e6:.2f} MB")
def planos(a):
    """uint16 -> diferença na linha, bytes altos e baixos separados (comprime muito melhor)"""
    a = a.astype(np.uint16); d = np.diff(a, axis=-1, prepend=0).astype(np.uint16); return np.stack([(d >> 8).astype(np.uint8), (d & 255).astype(np.uint8)])

if fazer & {"relevo", "entorno"}:
    mdt = np.load(FONTE / "sc" / "MDT-2012.npy"); n = len(mdt); ruim = mdt < 100; mdt[ruim] = np.median(mdt[~ruim]); z0 = float(mdt[n // 2 - 5:n // 2 + 5, n // 2 - 5:n // 2 + 5].mean()); mdt -= z0
    g8 = np.arange(-R, R + 1, 8, dtype=np.float32); X, Y = np.meshgrid(g8, g8)     # linha 0 = sul
    z8 = map_coordinates(gaussian_filter(mdt, 1.6), [(R - Y) / 2 - .5, (X + R) / 2 - .5], order=1, mode="nearest"); print("z", z8.min(), z8.max(), "z0", z0)
    if "relevo" in fazer: grava("relevo.bin", planos(np.round((z8 + 50) * 50)))    # 2 cm

if "entorno" in fazer:   # relevo real em volta (Terrain Tiles, z11), só para o horizonte
    from rasterio.warp import transform
    L, P = 24000, 200; g = np.arange(-L, L + 1, P, dtype=np.float64); X, Y = np.meshgrid(g, g); lon, lat = transform("EPSG:32722", "EPSG:4326", list(X.ravel() + CX), list(Y.ravel() + CY))
    Z = 11; m = 2 ** Z; tx = (np.array(lon) + 180) / 360 * m; ty = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * m; x0, y0 = int(tx.min()), int(ty.min()); nx, ny = int(tx.max()) - x0 + 1, int(ty.max()) - y0 + 1; mos = np.zeros((ny * 256, nx * 256))
    for i in range(nx):
        for j in range(ny):
            f = CACHE / f"t{Z}_{x0+i}_{y0+j}.png"
            if not f.exists(): f.write_bytes(urllib.request.urlopen(urllib.request.Request(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x0+i}/{y0+j}.png", headers={"User-Agent": "terrain-study/1.0"}), timeout=60).read())
            a = np.asarray(Image.open(f).convert("RGB")).astype(float); mos[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    z = map_coordinates(mos, [(ty - y0) * 256 - .5, (tx - x0) * 256 - .5], order=1, mode="nearest").reshape(X.shape) - z0
    cx_, cy_ = np.clip(X, -R, R), np.clip(Y, -R, R); dentro = map_coordinates(z8, [(cy_ + R) / 8, (cx_ + R) / 8], order=1); aqui = map_coordinates(z, [(cy_ + L) / P, (cx_ + L) / P], order=1)
    fora = np.hypot(X - cx_, Y - cy_); z = z + (dentro - aqui) * np.exp(-fora / 1500)     # emenda com o relevo de SC na borda
    z = np.where((abs(X) < R) & (abs(Y) < R), z8.min() - 40, z); print("entorno", z.min(), z.max()); grava("entorno.bin", planos(np.round((z + 300) * 20)))

if "predios" in fazer:
    c = np.load(FONTE / "foto.npz"); n_ = c["n"]; P_ = c["P"]; N = len(n_); off = np.r_[0, np.cumsum(n_)[:-1]]; cen = np.add.reduceat(P_, off) / n_[:, None]
    # agrupa por quadrante de 800 m (o site monta uma malha por quadrante)
    qd = (np.clip((cen[:, 1] + R) // 800, 0, 12) * 13 + np.clip((cen[:, 0] + R) // 800, 0, 12)).astype(int); o = np.argsort(qd, kind="stable")
    base = np.round((c["zmin"][o] - 1 + 50) * 50); alt = np.round((c["h"][o] + c["zmed"][o] - c["zmin"][o] + 1) * 100)
    fl = (c["tel"][o] | (c["existia"][o].astype(int) << 2) | ((c["uni"][o] + 1) << 3)).astype(np.uint8); pts = np.concatenate([P_[off[k]:off[k] + n_[k]] for k in o]); pts = np.round(pts * 5).astype(np.int16)
    print("prédios", N, "pontos", len(pts), "alt máx", alt.max() / 100)
    grava("predios.bin", np.array([N, len(pts)], np.uint32), qd[o].astype(np.uint8), n_[o].astype(np.uint8), fl, np.round(c["andar"][o] * 10).astype(np.uint8), *[planos(v[None]) for v in (base, alt)], *[planos((pts[:, i].astype(np.int32) + 32768)[None]) for i in (0, 1)])

if "arvores" in fazer:
    t = np.load(FONTE / "v2" / "arvores2.npz"); x, y = t["x"], t["y"]; ok = (abs(x) < R - 4) & (abs(y) < R - 4); x, y, h, r, cor = x[ok], y[ok], t["h"][ok], t["r"][ok], t["cor"][ok]
    qd = ((y + R) // 200).astype(int) * 52 + ((x + R) // 200).astype(int); o = np.lexsort((x, qd)); x, y, h, r, cor, qd = x[o], y[o], h[o], r[o], cor[o], qd[o]
    ini = np.searchsorted(qd, np.arange(2705)).astype(np.uint32); grava("arvores.bin", np.array([len(x)], np.uint32), ini, planos(np.round((x + R) * 6)[None]), planos(np.round((y + R) * 6)[None]), np.round(np.clip(h, 0, 50) * 5).astype(np.uint8), np.round(r * 30).astype(np.uint8), cor[:, 0], cor[:, 1], cor[:, 2]); print("árvores", len(x))

if "agua" in fazer:
    from PIL import ImageDraw, ImageFilter
    a = Image.open(FONTE / "v2" / "agua.png").convert("L"); k = a.width / 10400; tira = Image.new("L", a.size); d = ImageDraw.Draw(tira)
    for r in ([(15, -95), (95, -95), (110, -160), (85, -245), (25, -245), (15, -190)], [(335, -245), (430, -225), (440, -262), (420, -310), (335, -300)]):   # terra e asfalto que a máscara leu como água
        d.polygon([((x + 5200) * k, (5200 - y) * k) for x, y in r], fill=255)
    a.paste(0, mask=tira); ImageDraw.Draw(a).polygon([((x + 5200) * k, (5200 - y) * k) for x, y in [(402, -392), (440, -371), (472, -378), (502, -402), (484, -434), (476, -444), (440, -418)]], fill=255)   # rio embaixo do Elevado José Thomé
    a.save(D / "agua.webp", quality=80, method=6)

if "fachada" in fazer:
    Image.open(FONTE / "v2" / "fachada_cor.png").save(D / "fachada_cor.webp", quality=88, method=6); Image.open(FONTE / "v2" / "fachada_mapa.png").save(D / "fachada_mapa.webp", quality=92, method=6)

if "ruas" in fazer:   # nome da rua embaixo do drone + lugares
    from rasterio.warp import transform
    el = json.loads((FONTE / "osm.json").read_text(encoding="utf-8"))["elements"]; ruas = {}
    for e in el:
        t = e.get("tags", {}); g = e.get("geometry")
        if t.get("highway") and t.get("name") and g and t["highway"] not in ("footway", "path", "steps"):
            x, y = transform("EPSG:4326", "EPSG:32722", [p["lon"] for p in g], [p["lat"] for p in g]); q = [[round(a - CX), round(b - CY)] for a, b in zip(x, y)]
            if any(abs(a) < R and abs(b) < R for a, b in q): ruas.setdefault(t["name"], []).append([v for p in q for v in p])
    (D / "ruas.json").write_text("[\n" + ",\n".join(json.dumps([k, v], ensure_ascii=False, separators=(",", ":")) for k, v in sorted(ruas.items())) + "\n]", encoding="utf-8"); print("ruas", len(ruas))

if "fotos" in fazer:
    # foto do Estado (2012): 13x13 quadrantes de 800 m com 16 m de sobra em cada lado; os que tocam uma unidade usam a foto de 0,3 m/px
    G = Image.new("RGB", (13000, 13000))
    for r_ in (0, 1):
        for c_ in (0, 1): G.paste(Image.open(FONTE / "v2" / f"tex_cidade_q{r_}{c_}.png").convert("RGB"), (c_ * 6500, r_ * 6500))
    def sombra(im):
        """levanta um pouco a sombra quase preta e azulada da foto; o resto fica igual"""
        a = np.asarray(im).astype(np.float32) / 255; L = a @ np.array([.3, .59, .11], np.float32); w = np.clip(1 - L / .30, 0, 1)[..., None] ** 1.2; alvo = L[..., None] * np.array([1.0, 1.03, .92], np.float32) * 1.25 + np.array([.075, .085, .07], np.float32)
        return Image.fromarray((np.clip(a * (1 - w * .8) + alvo * w * .8, 0, 1) * 255).astype(np.uint8))
    U = {u: Image.open(FONTE / "v2" / f"tex_{u}.png").convert("RGB") for u in UNI}; tot = 0
    borda = Image.fromarray((np.clip(np.minimum.outer(*[np.minimum(np.arange(2666), np.arange(2666)[::-1])] * 2) / 60., 0, 1) * 255).astype(np.uint8))
    for j in range(13):          # j = 0 no sul
        for i in range(13):
            x0, y1 = -R + i * 800 - 16, -R + (j + 1) * 800 + 16; perto = [u for u, (x, y) in UNI.items() if x0 < x + 400 and x0 + 832 > x - 400 and y1 > y - 400 and y1 - 832 < y + 400]; lado = 2048 if perto else 1024
            px = lambda x: (x + R) / .8
            cx0, cy0 = px(x0), (R - y1) / .8; q = Image.new("RGB", (1040, 1040)); a = np.asarray(G.crop((max(0, int(cx0)), max(0, int(cy0)), min(13000, int(cx0) + 1040), min(13000, int(cy0) + 1040)))); pe = max(0, -int(cx0)); pc = max(0, -int(cy0)); a = np.pad(a, ((pc, 1040 - pc - a.shape[0]), (pe, 1040 - pe - a.shape[1]), (0, 0)), mode="edge")
            q = Image.fromarray(a).resize((lado, lado), Image.LANCZOS)
            for u in perto:
                x, y = UNI[u]; k = lado / 832; w = round(800 * k); q.paste(U[u].resize((w, w), Image.LANCZOS), (round((x - 400 - x0) * k), round((y1 - y - 400) * k)), borda.resize((w, w)))
            f = F / f"{i}_{j}.webp"; sombra(q).save(f, quality=72 if perto else 70, method=5); tot += f.stat().st_size
    sombra(G.resize((2048, 2048), Image.LANCZOS)).save(F / "base.webp", quality=74, method=6); print("fotos MB", tot / 1e6, "base", (F / "base.webp").stat().st_size / 1e6)

if "vias" in fazer:      # ruas com largura em volta dos pontos marcados: o site pinta asfalto, calçada e faixas por cima da foto
    from rasterio.warp import transform
    AREAS = dict(centro=(640, -940, 210), terminal=(940, -910, 105), urbana=(1095, -525, 120), tecnologica=(-590, -455, 130), sede=(-1010, 2660, 260), skate=(15, -185, 110), estadio=(140, -775, 130), parque=(372, -376, 172), elevado=(75, -335, 150), tunel=(-85, -215, 80), boaesp=(-285, -20, 196), america_oeste=(810, -420, 165), america_leste=(1400, -400, 185), america_norte=(1095, -285, 120), america_sul=(855, -705, 120))
    LARG = dict(trunk=11, primary=10, secondary=10, tertiary=9, unclassified=7.5, residential=7.5, service=4.5, pedestrian=5, footway=1.8, path=1.4, trunk_link=6, primary_link=6, secondary_link=6.5, tertiary_link=6)
    o = json.load(open(FONTE / "osm.json", encoding="utf8"))["elements"]; sai = {}
    vs = [e for e in o if e["type"] == "way" and e.get("tags", {}).get("highway") in LARG and "bridge" not in e["tags"] and e["tags"].get("area") != "yes"]
    for nome, (cx, cy, m) in AREAS.items():
        l = []
        for e in vs:
            t = e["tags"]; X, Y = transform("EPSG:4326", "EPSG:32722", [p["lon"] for p in e["geometry"]], [p["lat"] for p in e["geometry"]]); X = np.array(X) - CX; Y = np.array(Y) - CY
            if X.max() < cx - m or X.min() > cx + m or Y.max() < cy - m or Y.min() > cy + m: continue
            piso = 1 if t.get("surface") in ("sett", "paving_stones", "pebblestone", "cobblestone") else 2 if t.get("surface") in ("unpaved", "gravel", "dirt", "ground", "compacted") else 0
            l.append([t["highway"], LARG[t["highway"]], piso, int(t.get("oneway") == "yes"), [round(float(v), 1) for p in zip(X, Y) for v in p]])
        if nome == "sede":   # vias internas do campus, traçadas em metros sobre a ortofoto (não estão no mapa)
            for w, q in ((5, "-986,2680 -997,2658 -1011,2636 -1018,2620 -1019,2600 -1016,2562 -1020,2550 -1038,2528 -1049,2516 -1066,2496 -1090,2489 -1150,2472 -1220,2456 -1260,2445"), (5, "-1066,2496 -1050,2487 -1020,2480 -994,2474 -980,2475 -954,2483 -928,2500 -910,2522 -884,2550 -862,2574 -850,2587 -810,2587.6 -792,2600"), (4.6, "-987,2474 -985,2440 -983,2400"), (4, "-994,2657 -960,2652 -920,2642 -898,2630 -872,2608 -852,2590"), (4.4, "-827,2587 -826,2566 -814,2554 -770,2522 -738,2500"), (4, "-1154,2860 -1156,2810 -1162,2790 -1174,2766 -1198,2736 -1212,2720 -1222,2706 -1240,2701 -1254,2707 -1259,2720 -1260,2764"), (3.6, "-1212,2722 -1160,2745 -1142,2758 -1122,2750")):
                l.append(["service", w, 1, 0, [float(v) for a in q.split() for v in a.split(",")]])
        sai[nome] = dict(c=[cx, cy, m], v=l); print(nome, len(l))
    (D / "vias.json").write_text(json.dumps(sai, separators=(",", ":")), encoding="utf8")
