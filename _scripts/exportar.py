"""Exporta a cidade 3D (projeto mapa-3d-rio-do-sul) para os arquivos leves do site.
python -X utf8 _scripts/exportar.py [relevo entorno predios arvores agua fachada ruas fotos horizonte vias malha]   (sem argumento faz tudo)
Coordenadas: metros, x = leste, y = norte, origem no centro da cena (UTM 22S 633603, 6989862). Arquivos .bin = gzip."""
import gzip, io, json, math, subprocess, sys, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
from collections import defaultdict
from scipy.ndimage import gaussian_filter, map_coordinates
Image.MAX_IMAGE_PIXELS = None
AQUI = Path(__file__).resolve().parent.parent
# numa cópia de trabalho (cache/z-<nome>) o projeto de origem está alguns níveis acima
FONTE = next((p / "Instagram inova" for p in AQUI.parents if (p / "Instagram inova").is_dir()), AQUI.parent / "Instagram inova") / "reels_2027-01" / "mapa-3d-rio-do-sul" / "dados"
D = AQUI / "site" / "dados"; F = AQUI / "site" / "fotos"; CACHE = AQUI / "cache"
for p in (D, F, CACHE): p.mkdir(parents=True, exist_ok=True)
R, CX, CY = 5200, 633603, 6989862
fazer = set(sys.argv[1:]) or {"relevo", "entorno", "predios", "arvores", "agua", "fachada", "ruas", "fotos", "horizonte", "vias", "malha"}
UNI = dict(urbana=(1098, -521), tec=(-560, -436), sede=(-1000, 2550))

# correções das ruas conferidas no satélite (usadas pelos passos vias e malha)
COR = json.loads((AQUI / "_scripts" / "ruas_correcoes.json").read_text(encoding="utf8"))
FORA = {i for l in COR["remover"].values() for i in l}
def largura(t, padrao):
    """largura medida das avenidas de 3 e 4 faixas; o resto segue o tipo da via"""
    return COR["largura"]["por_faixas"].get(t.get("lanes"), padrao) if t.get("name") in COR["largura"]["nomes"] else padrao

def fachadas():
    """lados de todas as construções que o site mostra: os contornos genéricos que nenhuma zona substitui e os das zonas (dados/zonas.json)"""
    c = np.load(FONTE / "foto.npz"); n_ = c["n"]; P_ = c["P"]; off = np.r_[0, np.cumsum(n_)[:-1]]; cen = np.add.reduceat(P_, off) / n_[:, None]
    ordem = np.argsort((np.clip((cen[:, 1] + R) // 800, 0, 12) * 13 + np.clip((cen[:, 0] + R) // 800, 0, 12)).astype(int), kind="stable")    # a mesma ordem de predios.bin
    z = json.loads((D / "zonas.json").read_text(encoding="utf8"))["z"]; saem = {int(ordem[k]) for q in z for k in np.cumsum(q["g"])}
    lados = [(r[i - 1], r[i]) for j in range(len(n_)) if j not in saem for r in [P_[off[j]:off[j] + n_[j]].tolist()] for i in range(len(r))]
    for q in z:
        for v in q["p"]:
            if v[0] & 2:
                r = (np.cumsum(np.array(v[1:]).reshape(-1, 2), axis=0) / 10).tolist(); lados += [(r[i - 1], r[i]) for i in range(len(r))]
    grade = {}
    for a, b in lados:
        for i in range(int(min(a[0], b[0]) // 40), int(max(a[0], b[0]) // 40) + 1):
            for j in range(int(min(a[1], b[1]) // 40), int(max(a[1], b[1]) // 40) + 1): grade.setdefault((i, j), []).append((a, b))
    def raio(p, u, alcance=14):
        """metros de p até a primeira parede na direção u"""
        melhor = alcance
        for i in range(int((p[0] - alcance) // 40), int((p[0] + alcance) // 40) + 1):
            for j in range(int((p[1] - alcance) // 40), int((p[1] + alcance) // 40) + 1):
                for a, b in grade.get((i, j), ()):
                    ex, ey = b[0] - a[0], b[1] - a[1]; den = u[0] * ey - u[1] * ex
                    if abs(den) < 1e-9: continue
                    d = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den; t = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / den
                    if 0 <= d < melhor and 0 <= t <= 1: melhor = d
        return melhor
    return raio

def ruas_osm(tipos):
    """vias do OSM com as correções: ({nó: (x, y)}, [(elemento, [nós], largura medida ou None)]).
    As avenidas largas não são simétricas em volta do eixo do mapa: cada meia pista para a 1,5 m da parede mais próxima (o eixo se desloca; faltando espaço, estreita)."""
    from rasterio.warp import transform
    bruto = json.load(open(FONTE / "osm.json", encoding="utf8"))["elements"]
    vs = [e for e in bruto if e["type"] == "way" and e.get("tags", {}).get("highway") in tipos and e["tags"].get("area") != "yes" and e["id"] not in FORA]
    ids, pos = [], {}
    for e in vs:
        for i, q in zip(e["nodes"], e["geometry"]):
            if i not in pos: pos[i] = (q["lon"], q["lat"]); ids.append(i)
    X, Y = transform("EPSG:4326", "EPSG:32722", [pos[i][0] for i in ids], [pos[i][1] for i in ids])
    pos = {i: (a - CX, b - CY) for i, a, b in zip(ids, X, Y)}
    raio = fachadas(); desvio = defaultdict(list); largas = {}; novo = -1
    for e in vs:
        t = e["tags"]
        if t.get("name") not in COR["largura"]["nomes"] or t.get("lanes") not in COR["largura"]["por_faixas"] or t.get("bridge", "no") != "no" or t.get("tunnel", "no") != "no": continue
        W_ = largura(t, 10)
        nos = [e["nodes"][0]]
        for a, b in zip(e["nodes"], e["nodes"][1:]):
            pa, pb = pos[a], pos[b]; k = max(1, math.ceil(math.dist(pa, pb) / 5))
            for j in range(1, k): pos[novo] = (pa[0] + (pb[0] - pa[0]) * j / k, pa[1] + (pb[1] - pa[1]) * j / k); nos.append(novo); novo -= 1
            nos.append(b)
        lim, nor = [], []
        for i, no in enumerate(nos):
            a, b = pos[nos[max(0, i - 1)]], pos[nos[min(len(nos) - 1, i + 1)]]; l = math.dist(a, b) or 1; u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); n = (-u[1], u[0]); c = pos[no]
            d = []
            for s_ in (1, -1):
                m = min(raio((c[0] + u[0] * f, c[1] + u[1] * f), (n[0] * s_, n[1] * s_)) for f in (-2, 0, 2))
                d.append(m if m >= 2.5 else 14)      # parede em cima do eixo é erro do contorno, não da rua
            lim.append((d[0] - 1.5, d[1] - 1.5)); nor.append(n)
        def cabe(i, v):
            hl, hr = lim[i]
            return min(max(v, W_ / 2 - hr), hl - W_ / 2) if hl + hr >= W_ else (hl - hr) / 2
        corta = lambda v: max(-3.5, min(3.5, v))
        d_ = [corta(cabe(i, 0)) for i in range(len(nos))]
        for _ in range(3): d_ = [corta(cabe(i, sum(d_[max(0, i - 2):i + 3]) / len(d_[max(0, i - 2):i + 3]))) for i in range(len(nos))]
        larg = [max(7.5, min(W_, 2 * min(lim[i][0] - d_[i], lim[i][1] + d_[i]))) for i in range(len(nos))]
        for i, no in enumerate(nos): desvio[no].append((nor[i][0] * d_[i], nor[i][1] * d_[i]))
        largas[e["id"]] = (nos, larg)
    for no, l in desvio.items(): pos[no] = (pos[no][0] + sum(v[0] for v in l) / len(l), pos[no][1] + sum(v[1] for v in l) / len(l))
    def enxuga(nos):      # tira os pontos acrescentados que não mudam o traçado em mais de 25 cm (o montaRuas não põe carro em trecho curto)
        if len(nos) < 3: return nos
        a, b = pos[nos[0]], pos[nos[-1]]; l = math.dist(a, b) or 1
        longe = max(range(1, len(nos) - 1), key=lambda i: abs((pos[nos[i]][0] - a[0]) * (b[1] - a[1]) - (pos[nos[i]][1] - a[1]) * (b[0] - a[0])) / l)
        if abs((pos[nos[longe]][0] - a[0]) * (b[1] - a[1]) - (pos[nos[longe]][1] - a[1]) * (b[0] - a[0])) / l < .25: return [nos[0], nos[-1]]
        return enxuga(nos[:longe + 1])[:-1] + enxuga(nos[longe:])
    def limpa(nos):      # os nós do mapa ficam (são cruzamentos e curvas); só os acrescentados podem sair
        saida_, ini = [nos[0]], 0
        for i in range(1, len(nos)):
            if nos[i] >= 0 or i == len(nos) - 1: saida_ += enxuga(nos[ini:i + 1])[1:]; ini = i
        return saida_
    saida = []
    for e in vs:
        if e["id"] not in largas: saida.append((e, e["nodes"], None)); continue
        nos, larg = largas[e["id"]]; pedacos = []      # um pedaço por largura (meio metro); pedaço com menos de 15 m se junta ao vizinho, na menor largura
        for i in range(len(nos) - 1):
            w_ = math.floor(min(larg[i], larg[i + 1]) * 2) / 2; l = math.dist(pos[nos[i]], pos[nos[i + 1]])
            if pedacos and (pedacos[-1][2] == w_ or pedacos[-1][3] < 15 and abs(pedacos[-1][2] - w_) <= 1.5): q = pedacos[-1]; q[1] = i + 1; q[2] = min(q[2], w_); q[3] += l
            else: pedacos.append([i, i + 1, w_, l])
        while len(pedacos) > 1 and pedacos[-1][3] < 15 and abs(pedacos[-1][2] - pedacos[-2][2]) <= 1.5: f = pedacos.pop(); q = pedacos[-1]; q[1] = f[1]; q[2] = min(q[2], f[2]); q[3] += f[3]
        for i, j, w_, _ in pedacos: saida.append((e, limpa(nos[i:j + 1]), w_))
    return pos, saida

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
    subprocess.run([sys.executable, "-X", "utf8", str(Path(__file__).with_name("agua.py"))], check=True)     # tira a água falsa da cidade toda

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

if "horizonte" in fazer:   # foto das montanhas (48 x 48 km): Sentinel-2 aberto na AWS, com a cor igualada à foto de dentro
    from rasterio.transform import from_origin
    from rasterio.warp import reproject, Resampling
    from scipy.ndimage import binary_dilation
    L, N = 24000, 2400; tr = from_origin(CX - L, CY + L, 20, 20)
    def cena(data, banda):      # as duas folhas (JFR e JFQ) coladas, 20 m por pixel
        f = CACHE / f"s2_{data}_{banda}.npy"
        if f.exists(): return np.load(f)
        a, m, d = np.zeros((N, N), np.uint16), int(data[5:7]), data.replace("-", "")
        sat = "2B" if data == "2026-01-03" else "2A"
        for folha in ("FR", "FQ"):
            url = f"/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/22/J/{folha}/{data[:4]}/{m}/S{sat}_22J{folha}_{d}_0_L2A/{banda}.tif"
            with rasterio.Env(AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(url, **({} if banda == "SCL" else {"OVERVIEW_LEVEL": 0})) as s:
                t = np.zeros((N, N), np.uint16); reproject(rasterio.band(s, 1), t, dst_transform=tr, dst_crs="EPSG:32722", resampling=Resampling.nearest if banda == "SCL" else Resampling.bilinear, src_nodata=0, dst_nodata=0); a = np.where(a == 0, t, a)
        np.save(f, a); return a
    import rasterio
    base = F.parent / "fotos22" / "base.webp"; base = base if base.exists() else F / "base.webp"     # a que o site mostra (orto2022.py)
    base = np.array(Image.open(base).convert("RGB").resize((520, 520), Image.BOX)).astype(np.float32)
    M = np.array([[.299, .587, .114], [-.1687, -.3313, .5], [.5, -.4187, -.0813]], np.float32); t = np.einsum("ij,hwj->ihw", M, base); dentro = slice((N - 520) // 2, (N + 520) // 2)
    def igualada(data):         # luz por quantis e cor por média e desvio (ganho limitado, senão terra nua vira roxo), medidos nos 10,4 km
        a = np.stack([cena(data, b) for b in ("B04", "B03", "B02")]); y = np.einsum("ij,jhw->ihw", M, np.clip(a.astype(np.float32) / 3200, 0, 1) ** (1 / 1.7) * 255)
        c = y[:, dentro, dentro]; val = (a[:, dentro, dentro] > 0).all(0) & (base.max(2) < 250) & (c[0] < np.percentile(c[0], 99)); q = np.linspace(0, 100, 65); o = np.empty_like(y)
        o[0] = np.interp(y[0], np.r_[0, np.percentile(c[0][val], q), 255], np.r_[0, np.percentile(t[0][val], q), 255])
        for k in (1, 2): o[k] = (y[k] - c[k][val].mean()) * min(t[k][val].std() / c[k][val].std(), 1.15) + t[k][val].mean()
        return np.clip(np.einsum("ij,jhw->ihw", np.linalg.inv(M), o), 0, 255)
    verao = igualada("2026-01-03"); inverno = igualada("2026-07-19")     # o verão é o verde da foto de dentro; o inverno só tapa as nuvens dele
    nuvem = gaussian_filter(binary_dilation(np.isin(cena("2026-01-03", "SCL"), [3, 8, 9, 10]), iterations=6).astype(np.float32), 3)
    I = Image.fromarray(np.moveaxis(verao * (1 - nuvem) + inverno * nuvem, 0, -1).astype(np.uint8))
    # o miolo (coberto pelo relevo de dentro) vai borrado, para pesar menos; a margem de 400 m fica nítida para a emenda
    m0, m1 = (N - 520) // 2 + 20, (N + 520) // 2 - 20; I.paste(I.crop((m0, m0, m1, m1)).resize((24, 24), Image.BOX).resize((m1 - m0, m1 - m0), Image.BILINEAR), (m0, m0))
    for nome, lado, q in (("entorno.webp", 2400, 62), ("entorno_p.webp", 1200, 68)):
        (I if lado == N else I.resize((lado, lado), Image.LANCZOS)).save(F / nome, quality=q, method=6); print(nome, (F / nome).stat().st_size // 1000, "kB; nuvem tapada", round(float(nuvem.mean()), 3))

if "vias" in fazer:      # ruas com largura em volta dos pontos marcados: o site pinta asfalto, calçada e faixas por cima da foto
    from rasterio.warp import transform
    AREAS = dict(centro=(640, -940, 210), terminal=(940, -910, 105), urbana=(1095, -525, 120), tecnologica=(-590, -455, 130), sede=(-1010, 2660, 260), skate=(15, -185, 110), estadio=(140, -775, 130), parque=(372, -376, 172), elevado=(75, -335, 150), tunel=(-85, -215, 80), boaesp=(-285, -20, 196), america_oeste=(810, -420, 165), america_leste=(1400, -400, 185), america_norte=(1095, -285, 120), america_sul=(855, -705, 120))
    LARG = dict(trunk=11, primary=10, secondary=10, tertiary=9, unclassified=7.5, residential=7.5, service=4.5, pedestrian=5, footway=1.8, path=1.4, trunk_link=6, primary_link=6, secondary_link=6.5, tertiary_link=6)
    sai = {}
    POS, vs = ruas_osm(LARG); vs = [v for v in vs if "bridge" not in v[0]["tags"]]
    for nome, (cx, cy, m) in AREAS.items():
        l = []
        for e, nos_, medida in vs:
            t = e["tags"]; X = np.array([POS[i][0] for i in nos_]); Y = np.array([POS[i][1] for i in nos_])
            if X.max() < cx - m or X.min() > cx + m or Y.max() < cy - m or Y.min() > cy + m: continue
            piso = 1 if t.get("surface") in ("sett", "paving_stones", "pebblestone", "cobblestone") else 2 if t.get("surface") in ("unpaved", "gravel", "dirt", "ground", "compacted") else 0
            l.append([t["highway"], medida or largura(t, LARG[t["highway"]]), piso, int(t.get("oneway") == "yes"), [round(float(v), 1) for p in zip(X, Y) for v in p]])
        if nome == "sede":   # vias internas do campus, traçadas em metros sobre a ortofoto (não estão no mapa)
            for w, q in ((5, "-986,2680 -997,2658 -1011,2636 -1018,2620 -1019,2600 -1016,2562 -1020,2550 -1038,2528 -1049,2516 -1066,2496 -1090,2489 -1150,2472 -1220,2456 -1260,2445"), (5, "-1066,2496 -1050,2487 -1020,2480 -994,2474 -980,2475 -954,2483 -928,2500 -910,2522 -884,2550 -862,2574 -850,2587 -810,2587.6 -792,2600"), (4.6, "-987,2474 -985,2440 -983,2400"), (4, "-994,2657 -960,2652 -920,2642 -898,2630 -872,2608 -852,2590"), (4.4, "-827,2587 -826,2566 -814,2554 -770,2522 -738,2500"), (4, "-1154,2860 -1156,2810 -1162,2790 -1174,2766 -1198,2736 -1212,2720 -1222,2706 -1240,2701 -1254,2707 -1259,2720 -1260,2764"), (3.6, "-1212,2722 -1160,2745 -1142,2758 -1122,2750")):
                l.append(["service", w, 1, 0, [float(v) for a in q.split() for v in a.split(",")]])
        sai[nome] = dict(c=[cx, cy, m], v=l); print(nome, len(l))
    (D / "vias.json").write_text(json.dumps(sai, separators=(",", ":")), encoding="utf8")

if "malha" in fazer:  # ruas e sinalização da cidade inteira, em blocos de 400 m baixados sob demanda (site/malha.js)
    import re
    from collections import defaultdict
    from rasterio.warp import transform
    LM = 400
    LARGM = dict(trunk=11, primary=10, secondary=10, tertiary=9, unclassified=7.5, residential=7.5, living_street=7.5, service=4.5, pedestrian=5, track=3, trunk_link=6, primary_link=6, secondary_link=6.5, tertiary_link=6)
    TIPOS = list(LARGM); GRANDE = ("trunk", "primary", "secondary", "tertiary")
    pos, vs = ruas_osm(LARGM)
    W = []
    for e, nos_, medida in vs:
        t = e["tags"]; h = t["highway"]; s = t.get("surface")
        piso = 1 if s in ("sett", "paving_stones", "pebblestone", "cobblestone") else 2 if s in ("unpaved", "gravel", "dirt", "ground", "compacted", "fine_gravel", "earth") or h == "track" else 0
        larg = medida or largura(t, LARGM[h])
        try: larg = min(14, max(3, float(t["width"])))
        except (KeyError, ValueError): pass
        mao = 0      # 0 = mão dupla; na mão única, o número de faixas (o site pinta as divisas)
        if t.get("oneway") == "yes" or t.get("junction") == "roundabout":
            try: mao = max(1, min(5, int(t["lanes"])))
            except (KeyError, ValueError): mao = 2 if h in GRANDE[:3] and larg >= 9 else 1
        W.append(dict(n=nos_, p=[pos[i] for i in nos_], h=h, w=larg, piso=piso, mao=mao, nome=t.get("name"), ar=1 if ("bridge" in t and t["bridge"] != "no") or ("tunnel" in t and t["tunnel"] != "no") else 0, rot=t.get("junction") == "roundabout"))
    braços = defaultdict(list)          # nó -> [(via, índice, vizinho)]
    for k, w in enumerate(W):
        for i, no in enumerate(w["n"]):
            for j in (i - 1, i + 1):
                if 0 <= j < len(w["n"]): braços[no].append((k, i, j))
    cruz = {no for no, l in braços.items() if len(l) >= 3} | {n for n in COR["esquinas"]["nos"] if n in braços}
    # área urbana: pelo menos 3 prédios a menos de 60 m
    from scipy.spatial import cKDTree
    c_ = np.load(FONTE / "foto.npz"); n_ = c_["n"]; off = np.r_[0, np.cumsum(n_)[:-1]]; cen = np.add.reduceat(c_["P"], off) / n_[:, None]; arv = cKDTree(cen)
    urbano = lambda a, b: len(arv.query_ball_point(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 60)) >= 3
    def direcao(a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dx, dy) or 1; return dx / d, dy / d
    def anda(k, i, passo, dist):
        """ponto a `dist` metros do vértice i da via k, andando no sentido `passo`; devolve ponto, direção e quanto andou"""
        p = W[k]["p"]; feito = 0; u = (1, 0); a = p[i]
        while 0 <= i + passo < len(p):
            a, b = p[i], p[i + passo]; d = math.dist(a, b); u = direcao(a, b) if d > .01 else u
            if feito + d >= dist: return (a[0] + u[0] * (dist - feito), a[1] + u[1] * (dist - feito)), u, dist
            feito += d; i += passo
        return p[i], u, feito
    def ate_cruz(k, i, passo):
        p = W[k]["p"]; n = W[k]["n"]; feito = 0
        while 0 <= i + passo < len(p):
            feito += math.dist(p[i], p[i + passo]); i += passo
            if n[i] in cruz: return feito, n[i]
        return 1e9, None
    def meia_outra(no, k):
        u = None
        for a, i, j in braços[no]:
            if a == k: u = direcao(W[a]["p"][i], W[a]["p"][j])
        r = 0
        for a, i, j in braços[no]:
            v = direcao(W[a]["p"][i], W[a]["p"][j])
            if u is None or abs(u[0] * v[0] + u[1] * v[1]) < .8: r = max(r, W[a]["w"] / 2)
        return r or 3.75
    # nomes e esquinas (cruzamentos agrupados a 18 m com dois ou mais nomes)
    # placa só com nome de rua: via `service` costuma levar nome de estacionamento ou de estabelecimento
    DE_RUA = re.compile(r"(rua|beco|travessa|servidão|ladeira|alameda|estrada|avenida|rodovia|praça|largo)\b", re.I)     # via de serviço só leva placa se o nome for de logradouro
    for w in W: w["rua"] = w["nome"] if w["nome"] and (w["h"] not in ("service", "track") or DE_RUA.match(w["nome"])) and "estacionamento" not in w["nome"].lower() else None
    nomes = sorted({w["nome"] for w in W if w["nome"]}); nid = {n: i for i, n in enumerate(nomes)}
    grupos = []; gg = defaultdict(list)
    for no in sorted(cruz):
        x, y = pos[no]; achou = None
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for g in gg[(int(x // 40) + a, int(y // 40) + b)]:
                    if not achou and math.dist((x, y), grupos[g][0]) < 18: achou = g
        if achou is None: gg[(int(x // 40), int(y // 40))].append(len(grupos)); grupos.append([(x, y), [no]])
        else: grupos[achou][1].append(no)
    esquinas, juntas = [], []
    viz = defaultdict(list)
    for no in cruz: viz[(int(pos[no][0] // 20), int(pos[no][1] // 20))].append(no)
    for _, nos_ in grupos:
        quais = {}; meia = 0; multi = []
        for no in nos_:
            aqui = set()
            for k, i, j in braços[no]:
                w = W[k]; meia = max(meia, w["w"] / 2)
                if w["rua"]:
                    aqui.add(w["rua"]); u = direcao(w["p"][i], w["p"][j]); quais.setdefault(w["rua"], round(math.degrees(math.atan2(u[1], u[0])) % 180))
            if len(aqui) >= 2: multi.append(no)
        x = sum(pos[n][0] for n in nos_) / len(nos_); y = sum(pos[n][1] for n in nos_) / len(nos_)
        juntas.append((x, y, meia + max(math.dist((x, y), pos[n]) for n in nos_)))
        # rua que passa colada no cruzamento mas caiu em outro grupo (cruzamento largo ou desencontrado): o nome dela entra na placa
        for no in nos_:
            for gx in (-1, 0, 1):
                for gy in (-1, 0, 1):
                    for o_ in viz.get((int(pos[no][0] // 20) + gx, int(pos[no][1] // 20) + gy), ()):
                        k, i, j = braços[o_][0]
                        if math.dist(pos[no], pos[o_]) < 14:
                            for k, i, j in braços[o_]:
                                w = W[k]
                                if w["rua"] and len(quais) >= 1: u = direcao(w["p"][i], w["p"][j]); quais.setdefault(w["rua"], round(math.degrees(math.atan2(u[1], u[0])) % 180))
        if len(quais) >= 2 and not all(W[k]["ar"] for no in nos_ for k, _, _ in braços[no]):
            q = multi[0] if multi else nos_[0]
            esquinas.append((pos[q][0], pos[q][1], list(quais.items())[:4]))
    unicas = []          # mesmos nomes a menos de 35 m: uma placa só
    for e in sorted(esquinas, key=lambda e: -len(e[2])):
        n_ = {n for n, _ in e[2]}
        if not any(n_ <= {n for n, _ in f[2]} and math.dist(e[:2], f[:2]) < 35 for f in unicas): unicas.append(e)
    esquinas = unicas
    # pontos de sinalização (nós do OSM) -> geometria pronta: onde fica na rua, para onde vai quem lê, meia largura
    nos = json.load(open(next(p for p in (CACHE / "cidade" / "nos.json", AQUI.parent / "cidade" / "nos.json") if p.exists()), encoding="utf8"))
    seg = [(k, i) for k, w in enumerate(W) if not w["ar"] for i in range(len(w["p"]) - 1)]
    cel = defaultdict(list)
    for k, i in seg:
        a, b = W[k]["p"][i], W[k]["p"][i + 1]
        for gx in range(int(min(a[0], b[0]) // 50), int(max(a[0], b[0]) // 50) + 1):
            for gy in range(int(min(a[1], b[1]) // 50), int(max(a[1], b[1]) // 50) + 1): cel[(gx, gy)].append((k, i))
    def perto(x, y, raio, serve=lambda w: True):
        m = None
        for gx in range(int((x - raio) // 50), int((x + raio) // 50) + 1):
            for gy in range(int((y - raio) // 50), int((y + raio) // 50) + 1):
                for k, i in cel.get((gx, gy), ()):
                    if not serve(W[k]): continue
                    a, b = W[k]["p"][i], W[k]["p"][i + 1]; dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
                    d = math.dist((x, y), (a[0] + dx * t, a[1] + dy * t))
                    if d < raio and (not m or d < m[0]): m = (d, k, i, t, (a[0] + dx * t, a[1] + dy * t), direcao(a, b))
        return m
    ang = lambda u: round(math.degrees(math.atan2(u[1], u[0])) % 360)
    PLACA = {"stop": 1, "give_way": 2, "traffic_signals": 3}
    postes, faixas, lombadas, onibus = [], [], [], []   # postes: (x, y, rumo de quem lê, meia largura, tipo)
    pontes = [(w["p"][i], w["p"][i + 1]) for w in W if w["ar"] for i in range(len(w["p"]) - 1)]
    def na_ponte(x, y):
        for a, b in pontes:
            dx, dy = b[0] - a[0], b[1] - a[1]; f = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
            if math.dist((x, y), (a[0] + dx * f, a[1] + dy * f)) < 5: return True
        return False
    def poe_poste(x, y, u, meia, tipo):
        if any(na_ponte(x - u[0] * d_, y - u[1] * d_) for d_ in range(0, 36, 5)): return      # a ponte não existe no site: nada de sinal virado para o rio
        a = ang(u)
        for q in postes:
            if q[4] == tipo and math.dist((x, y), q[:2]) < (9 if tipo == 3 else 7) and abs((q[2] - a + 180) % 360 - 180) < 40: return
        postes.append((x, y, a, meia, tipo))
    for p in nos:
        t = p["t"]; hw = t.get("highway"); tipo = PLACA.get(hw)
        if tipo:
            m = perto(p["x"], p["y"], 6)
            if not m: continue
            _, k, i, f, q, u = m; w = W[k]
            if tipo == 3 and p["id"] in cruz:      # semáforo no meio do cruzamento: um por aproximação
                for a, i0, j in braços[p["id"]]:
                    v = W[a]
                    if v["mao"] and j > i0: continue      # braço de saída de mão única
                    meio = meia_outra(p["id"], a); pt, d_, andou = anda(a, i0, j - i0, meio + 2)
                    if andou < 3 or v["ar"]: continue
                    poe_poste(pt[0], pt[1], (-d_[0], -d_[1]), v["w"] / 2, 3)
                continue
            i0 = i if f < .5 else i + 1
            def lado(passo):
                d, no = ate_cruz(k, i0, passo); return d
            dirt = t.get("direction") or t.get("traffic_signals:direction")
            if w["mao"]: sent = [1]
            elif dirt == "forward": sent = [1]
            elif dirt == "backward": sent = [-1]
            else:
                a_, b_ = lado(1), lado(-1)
                sent = [1, -1] if tipo == 3 and min(a_, b_) > 40 else [1 if a_ <= b_ else -1]
            for s in sent: poe_poste(q[0], q[1], (u[0] * s, u[1] * s), w["w"] / 2, tipo)
        elif hw == "crossing":
            if t.get("crossing") in ("unmarked", "no") or t.get("crossing:markings") == "no": continue
            m = perto(p["x"], p["y"], 5)
            if m: faixas.append((m[4][0], m[4][1], ang(m[5]), W[m[1]]["w"] / 2, 1 if t.get("traffic_calming") == "table" else 0, 0))
        elif "traffic_calming" in t:
            m = perto(p["x"], p["y"], 5)
            if m: lombadas.append((m[4][0], m[4][1], ang(m[5]), W[m[1]]["w"] / 2, 1 if t["traffic_calming"] == "table" else 0))
    n_osm = len(faixas)
    for no in sorted(cruz):     # faixas nos cruzamentos principais (ilustrativas): dois ou mais braços de via grande
        if sum(W[k]["h"] in GRANDE[1:] for k, _, _ in braços[no]) < 3: continue
        for k, i, j in braços[no]:
            w = W[k]
            if w["ar"] or w["h"] not in GRANDE[1:] or w["rot"]: continue
            meio = meia_outra(no, k); d0 = meio + 3.4; pt, u, andou = anda(k, i, j - i, d0); resto, _ = ate_cruz(k, i, j - i)
            if andou < d0 or resto < d0 + 5: continue
            if any(math.dist(pt, f[:2]) < 16 for f in faixas) or any(math.dist(pt, pos[c]) < meio + 1.5 for c in cruz if abs(pos[c][0] - pt[0]) < 12 and abs(pos[c][1] - pt[1]) < 12 and c != no): continue
            faixas.append((pt[0], pt[1], ang(u), w["w"] / 2, 0, 1))
    for p in sorted(nos, key=lambda p: p["t"].get("highway") != "bus_stop"):
        t = p["t"]
        if not (t.get("highway") == "bus_stop" or t.get("public_transport") == "platform"): continue
        m = perto(p["x"], p["y"], 18, lambda w: w["h"] not in ("service", "track", "pedestrian"))
        if not m: continue
        d, k, i, f, q, u = m; lado = 1 if d < 1 else (1 if u[0] * (p["y"] - q[1]) - u[1] * (p["x"] - q[0]) > 0 else -1)
        if d < 1: lado = -1        # ponto marcado no eixo: fica à direita do sentido da via
        if any(math.dist(q, o[:2]) < 22 and o[4] == lado for o in onibus): continue
        onibus.append((q[0], q[1], ang(u), W[k]["w"] / 2, lado, 0 if t.get("shelter") == "no" else 1))
    # o que as áreas feitas à mão já puseram (para não duplicar)
    am = json.loads(re.search(r"const D = (\{.*\});", (AQUI / "site" / "america.js").read_text(encoding="utf8")).group(1))
    # blocos
    blocos = defaultdict(lambda: dict(n=[], v=[], e=[], j=[], s=[], f=[], l=[], o=[]))
    onde = lambda x, y: (int(x // LM), int(y // LM))
    def nome_local(b, n):
        if n not in b["n"]: b["n"].append(n)
        return b["n"].index(n)
    d = lambda v: int(round(v * 10))
    for w in W:
        p = w["p"]; segs = []
        for i in range(len(p) - 1):
            a, b = p[i], p[i + 1]; urb = 1 if urbano(a, b) else 0
            for gx in range(int((min(a[0], b[0]) - 30) // LM), int((max(a[0], b[0]) + 30) // LM) + 1):
                for gy in range(int((min(a[1], b[1]) - 30) // LM), int((max(a[1], b[1]) + 30) // LM) + 1): segs.append(((gx, gy), urb, i))
        por = defaultdict(list)
        for ch, urb, i in segs: por[ch].append((i, urb))
        for (gx, gy), l in por.items():
            corrida = []
            def fecha():
                if corrida: blocos[(gx, gy)]["v"].append([TIPOS.index(w["h"]), d(w["w"]), w["piso"], w["mao"], w["ar"] | corrida[0][1] << 1] + [c for q in p[corrida[0][0]:corrida[-1][0] + 2] for c in (d(q[0] - gx * LM), d(q[1] - gy * LM))])
            for i, urb in l:
                if corrida and (i != corrida[-1][0] + 1 or urb != corrida[-1][1]): fecha(); corrida = []
                corrida.append((i, urb))
            fecha()
    def rel(x, y):
        gx, gy = onde(x, y); return blocos[(gx, gy)], d(x - gx * LM), d(y - gy * LM)
    for x, y, l in esquinas:
        b, a, c = rel(x, y); b["e"].append([a, c] + [v for n, g in l for v in (nome_local(b, n), g)])
    for x, y, r in juntas:
        b, a, c = rel(x, y); b["j"] += [a, c, d(r)]
    for x, y, g, m, tipo in postes:
        b, a, c = rel(x, y); b["s"] += [a, c, g, d(m), tipo]
    for x, y, g, m, mesa, extra in faixas:
        b, a, c = rel(x, y); b["f"] += [a, c, g, d(m), mesa, extra]
    for x, y, g, m, mesa in lombadas:
        b, a, c = rel(x, y); b["l"] += [a, c, g, d(m), mesa]
    for x, y, g, m, lado, abrigo in onibus:
        b, a, c = rel(x, y); b["o"] += [a, c, g, d(m), lado, abrigo]
    saida = D / "malha"; saida.mkdir(exist_ok=True)
    for f in saida.glob("*.json"): f.unlink()
    tot = maior = 0; lista = []
    for (gx, gy), b in sorted(blocos.items()):
        if not b["v"]: continue
        s = json.dumps(b, ensure_ascii=False, separators=(",", ":")); (saida / f"{gx}_{gy}.json").write_text(s, encoding="utf8"); n = len(s.encode()); tot += n; maior = max(maior, n); lista.append(f"{gx}_{gy}")
    b = gzip.decompress((D / "arvores.bin").read_bytes()); na = int(np.frombuffer(b, np.uint32, 1)[0]); o_ = 4 + 2705 * 4
    def le_(o):
        h = np.frombuffer(b, np.uint8, na, o).astype(np.uint32); l = np.frombuffer(b, np.uint8, na, o + na).astype(np.uint32); return (np.cumsum((h << 8) | l) & 65535) / 6 - R
    ax, ay = le_(o_), le_(o_ + 2 * na); sem = []
    for k, w in enumerate(W):      # nem árvore atravessando tabuleiro
        if w["ar"]:
            for i in range(len(w["p"]) - 1):
                a, b_ = w["p"][i], w["p"][i + 1]
                for gx in range(int(min(a[0], b_[0]) // 50), int(max(a[0], b_[0]) // 50) + 1):
                    for gy in range(int(min(a[1], b_[1]) // 50), int(max(a[1], b_[1]) // 50) + 1): cel[(gx, gy)].append((k, i))
    for x, y in zip(ax.tolist(), ay.tolist()):
        achou = False
        for gx in range(int((x - 9) // 50), int((x + 9) // 50) + 1):
            for gy in range(int((y - 9) // 50), int((y + 9) // 50) + 1):
                for k, i in cel.get((gx, gy), ()):
                    a, c_ = W[k]["p"][i], W[k]["p"][i + 1]; dx, dy = c_[0] - a[0], c_[1] - a[1]; f = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
                    if math.hypot(x - a[0] - dx * f, y - a[1] - dy * f) < W[k]["w"] / 2 + (3.5 if W[k]["ar"] else .8): achou = True; break
                if achou: break
            if achou: break
        if achou: sem += [round(x, 1), round(y, 1)]
    (saida / "sem_arvore.json").write_text(json.dumps(sem, separators=(",", ":")), encoding="utf8"); print("árvores na pista ou a menos de 0,8 m:", len(sem) // 2, "de", na)
    ja = dict(placas=[[round(v[0], 1), round(v[1], 1)] for v in am["placas"]], onibus=[[round(v[0], 1), round(v[1], 1)] for v in am["onib"]])
    # pontes sem módulo próprio: o site faz um tabuleiro simples (site/malha.js). Trechos seguidos de mesmo nome viram uma peça só
    PT = COR["pontes"]; pt = []
    for (e, nos_, _), w_ in zip(vs, W):
        t = e["tags"]
        if t.get("bridge", "no") == "no" or t.get("tunnel", "no") != "no" or t.get("name") in PT["de_modulo"]: continue
        pt.append(dict(n=t.get("name"), nos=list(nos_), w=w_["w"], ids=[str(e["id"])]))
    junto = True
    while junto:
        junto = False
        for a in pt:
            for b in pt:
                if a is b or a["n"] != b["n"] or not a["n"]: continue
                if a["nos"][-1] == b["nos"][0]: a["nos"] += b["nos"][1:]
                elif a["nos"][-1] == b["nos"][-1]: a["nos"] += b["nos"][::-1][1:]
                elif a["nos"][0] == b["nos"][0]: a["nos"] = a["nos"][::-1] + b["nos"][1:]
                else: continue
                a["w"] = max(a["w"], b["w"]); a["ids"] += b["ids"]; pt.remove(b); junto = True; break
            if junto: break
    def cruza(a, b, c, d_):
        r = (b[0] - a[0], b[1] - a[1]); q = (d_[0] - c[0], d_[1] - c[1]); den = r[0] * q[1] - r[1] * q[0]
        if abs(den) < 1e-9: return None
        u = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den; v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
        return (a[0] + r[0] * u, a[1] + r[1] * u) if 0 <= u <= 1 and 0 <= v <= 1 else None
    pontes_ = []
    for b in pt:
        p = [pos[i] for i in b["nos"]]; sobre = []      # pontos em que ela passa por cima de outra rua: com pouca altura ali, o site não faz o tabuleiro
        for w in W:
            if w["ar"] or set(w["n"]) & set(b["nos"]): continue
            for i in range(len(p) - 1):
                for j in range(len(w["p"]) - 1):
                    x = cruza(p[i], p[i + 1], w["p"][j], w["p"][j + 1])
                    if x: sobre += [round(x[0], 1), round(x[1], 1)]
        pensil = "Pênsil" in (b["n"] or "")
        dono = next((PT["de_zona"][k] for k in [b["n"], *b["ids"]] if k in PT["de_zona"]), "")      # pelo nome ou pelo número da via no OSM
        pontes_.append(dict(n=b["n"] or "", w=3 if pensil else b["w"], s=1 if pensil else 0, d=dono, c=sobre, p=[round(v, 1) for q in p for v in q]))
    (saida / "indice.json").write_text(json.dumps(dict(lado=LM, blocos=lista, ja=ja, pontes=pontes_), ensure_ascii=False, separators=(",", ":")), encoding="utf8"); print("pontes com tabuleiro genérico:", len(pontes_), [b["n"] for b in pontes_ if b["c"]], "passam sobre rua")
    print(f"malha: {len(lista)} blocos, {tot/1e6:.2f} MB, maior {maior/1e3:.0f} kB; esquinas {len(esquinas)}, postes de sinal {len(postes)} (pare/preferência/semáforo {[sum(p[4]==i for p in postes) for i in (1,2,3)]}), faixas {n_osm} do OSM + {len(faixas)-n_osm}, lombadas {len(lombadas)}, ônibus {len(onibus)}")
