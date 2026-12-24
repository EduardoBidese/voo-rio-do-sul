"""Gera site/fotos22/ (chão com a ortofoto 2022 da Prefeitura, costurada na de 2012) a partir dos blocos de _scripts/orto2022_baixa.py.
python -X utf8 _scripts/orto2022.py [quadras] [azulejos] [agua]     (sem argumento faz tudo)
Quadrantes: os de site/fotos (2012) com a de 2022 por cima onde há cobertura. Azulejos: 64 m a 0,25 m/px, só onde há cobertura.
A borda é recortada: a cor de baixa frequência da de 2022 é puxada para a de 2012 junto à borda (some em AJUSTE m para dentro)
e a opacidade sobe de 0 a 1 entre BORDA[0] e BORDA[1] metros para dentro."""
import json, shutil, sys
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt, gaussian_filter, map_coordinates
Image.MAX_IMAGE_PIXELS = None
AQUI = Path(__file__).resolve().parent.parent
RAIZ = next(p for p in (AQUI, *AQUI.parents) if (p / "cache" / "cidade" / "orto2022").is_dir())
BLOCOS = RAIZ / "cache" / "cidade" / "orto2022" / "blocos"
FONTE = next(p / "Instagram inova" for p in AQUI.parents if (p / "Instagram inova").is_dir()) / "reels_2027-01" / "mapa-3d-rio-do-sul" / "dados"
FOTOS, SAI = AQUI / "site" / "fotos", AQUI / "site" / "fotos22"
R, BLOCO, PXB, T, PX = 5200, 384, 1536, 64, 256
UNI = dict(urbana=(1098, -521), tec=(-560, -436), sede=(-1000, 2550))
BORDA, AJUSTE = (2.0, 26.0), 90.0
DESLOCA = (-0.3, 0.0)         # metros que a de 2022 anda (leste, norte): mediana de 10 cruzamentos contra a de 2012 (24/12/2026)
# daqui para baixo, coordenadas de janela: u = metros a leste da borda oeste (x + R), v = metros ao sul da borda norte (R - y)

@lru_cache(maxsize=14)
def bloco(i, j, red=1):
    """RGBA do bloco (i para leste, j para norte), 1536 / red px, ou None fora da cobertura"""
    for ext in ("jpg", "png"):
        p = BLOCOS / f"{i}_{j}.{ext}"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            return im if red == 1 else im.convert("RGBa").reduce(red).convert("RGBA")     # média sem contar o que está fora

def janela22(u0, v0, lado, px):
    """2022 numa janela de `lado` metros com px pixels: (rgb float 0..255, alfa 0..1 da cobertura do servidor)"""
    red = 1
    while red < 16 and lado / px >= red * 2 * BLOCO / PXB: red *= 2       # janela grande: parte de blocos já reduzidos (memória)
    pxb = PXB // red; k = pxb / BLOCO; u0, v0 = u0 - DESLOCA[0], v0 + DESLOCA[1]
    m = 4; a, b = int(np.floor(u0 * k)) - m, int(np.floor(v0 * k)) - m; w = int(np.ceil(lado * k)) + 2 * m
    tela = Image.new("RGBA", (w, w))
    for i in range(int(a / k // BLOCO), int((a + w) / k // BLOCO) + 1):
        for j in range(int((2 * R - (b + w) / k) // BLOCO), int((2 * R - b / k) // BLOCO) + 1):
            im = bloco(i, j, red)
            if im is None: continue
            tela.paste(im, (i * pxb - a, round((2 * R - (j + 1) * BLOCO) * k) - b))
    # reduzir com cor premultiplicada, para o preto de fora não entrar na borda
    q = np.asarray(tela).astype(np.float32); al = q[..., 3:] / 255.
    caixa = (u0 * k - a, v0 * k - b, (u0 + lado) * k - a, (v0 + lado) * k - b)
    canais = [np.asarray(Image.fromarray(c, "F").resize((px, px), Image.BOX if lado * k > px * 1.5 else Image.BICUBIC, box=caixa)) for c in (q[..., 0] * al[..., 0], q[..., 1] * al[..., 0], q[..., 2] * al[..., 0], al[..., 0])]
    A = np.clip(canais[3], 0, 1); return np.clip(np.stack(canais[:3], -1) / np.maximum(A, 1e-3)[..., None], 0, 255), A

def sombra(a):
    """a mesma de exportar.py: levanta um pouco a sombra quase preta e azulada da foto de 2012"""
    a = a / 255.; L = a @ np.array([.3, .59, .11], np.float32); w = np.clip(1 - L / .30, 0, 1)[..., None] ** 1.2
    alvo = L[..., None] * np.array([1.0, 1.03, .92], np.float32) * 1.25 + np.array([.075, .085, .07], np.float32)
    return np.clip(a * (1 - w * .8) + alvo * w * .8, 0, 1) * 255.

_G = None
def cidade():
    global _G
    if _G is None:
        _G = Image.new("RGB", (13000, 13000))
        for r_ in (0, 1):
            for c_ in (0, 1): _G.paste(Image.open(FONTE / "v2" / f"tex_cidade_q{r_}{c_}.png").convert("RGB"), (c_ * 6500, r_ * 6500))
    return _G

@lru_cache(maxsize=3)
def unidade(u): return Image.open(FONTE / "v2" / f"tex_{u}.png").convert("RGB")

def janela12(u0, v0, lado, px):
    a, b = int(np.floor(u0 / .8)) - 3, int(np.floor(v0 / .8)) - 3; w = int(np.ceil(lado / .8)) + 6     # recorte primeiro: a janela pode sair da foto
    q = np.asarray(cidade().crop((a, b, a + w, b + w)).resize((px, px), Image.BICUBIC, box=(u0 / .8 - a, v0 / .8 - b, (u0 + lado) / .8 - a, (v0 + lado) / .8 - b))).astype(np.float32)
    for n, (x, y) in UNI.items():
        a, b = x - 400 + R, R - y - 400                                  # canto da foto de 0,3 m/px
        if a > u0 + lado or a + 800 < u0 or b > v0 + lado or b + 800 < v0: continue
        e = 2666 / 800; c = (np.arange(px) + .5) * lado / px
        du, dv = u0 + c - a, v0 + c - b; peso = np.clip(np.minimum(du, 800 - du) / 18, 0, 1), np.clip(np.minimum(dv, 800 - dv) / 18, 0, 1)
        w = np.minimum.outer(peso[1], peso[0])[..., None]
        s = np.asarray(unidade(n).transform((px, px), Image.AFFINE, (lado / px * e, 0, (u0 - a) * e, 0, lado / px * e, (v0 - b) * e), Image.BILINEAR)).astype(np.float32)
        q = q * (1 - w) + s * w
    return sombra(q)

# ---------- cobertura e cor, em 4 m/px ----------
E = 4.0; N = int(2 * R / E)
def campos():
    """(dist: metros para dentro da borda da cobertura, dif: RGB a somar na de 2022 junto à borda), na grade de 4 m"""
    f = SAI.parent.parent / "cache" / f"orto2022_campos_{DESLOCA[0]}_{DESLOCA[1]}.npz"
    if f.exists(): z = np.load(f); return z["dist"], z["dif"]
    n2 = int(2 * R / 2); cob = np.zeros((n2, n2), bool); c22 = np.zeros((N, N, 3), np.float32); a22 = np.zeros((N, N), np.float32)
    for p in sorted(BLOCOS.iterdir()):
        i, j = map(int, p.stem.split("_")); im = np.asarray(Image.open(p).convert("RGBA"))
        u, v = i * BLOCO, 2 * R - (j + 1) * BLOCO
        al = im[::8, ::8, 3] > 250                                            # 2 m
        cola(cob, al, u // 2, v // 2)
        peq = np.asarray(Image.fromarray(im).reduce(16)).astype(np.float32)   # 4 m
        cola(c22, peq[..., :3], int(u // E), int(v // E)); cola(a22, peq[..., 3] / 255., int(u // E), int(v // E))
    cob = binary_erosion(cob, iterations=1, border_value=1)                   # tira o filete claro da borda
    d2 = distance_transform_edt(cob).astype(np.float32) * 2
    dist = d2[::2, ::2] * .25 + d2[1::2, ::2] * .25 + d2[::2, 1::2] * .25 + d2[1::2, 1::2] * .25
    c12 = sombra(np.asarray(cidade().resize((N, N), Image.BOX)).astype(np.float32))
    peso = (a22 > .98).astype(np.float32); sig = 36 / E
    soma = gaussian_filter(peso, sig)
    dif = np.stack([gaussian_filter((c12[..., k] - c22[..., k]) * peso, sig) / np.maximum(soma, 1e-4) for k in range(3)], -1)
    dif = np.clip(dif, -55, 55).astype(np.float32)
    f.parent.mkdir(exist_ok=True); np.savez_compressed(f, dist=dist, dif=dif); return dist, dif

def cola(dest, src, x, y):
    h, w = min(src.shape[0], dest.shape[0] - y), min(src.shape[1], dest.shape[1] - x)
    if h > 0 and w > 0: dest[y:y + h, x:x + w] = src[:h, :w]

def amostra(c, u0, v0, lado, px):
    g = (np.arange(px, dtype=np.float32) + .5) * lado / px
    xi, yi = (u0 + g) / E - .5, (v0 + g) / E - .5; co = np.meshgrid(yi, xi, indexing="ij")
    return map_coordinates(c, co, order=1, mode="nearest")

suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def mistura(u0, v0, lado, px, base):
    """base (2012, float) com a de 2022 costurada por cima: (rgb, alfa)"""
    dist, dif = campos_()
    d = amostra(dist, u0, v0, lado, px)
    if d.max() <= BORDA[0]: return base, None
    c22, a22 = janela22(u0, v0, lado, px)
    al = suave(*BORDA, d) * suave(.9, 1., a22)
    perto = 1 - suave(BORDA[0], AJUSTE, d)
    if perto.max() > 0: c22 = c22 + np.stack([amostra(dif[..., k], u0, v0, lado, px) for k in range(3)], -1) * perto[..., None]
    return base * (1 - al[..., None]) + np.clip(c22, 0, 255) * al[..., None], al

@lru_cache(maxsize=1)
def campos_(): return campos()

def img(a): return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8))

def quadras():
    SAI.mkdir(exist_ok=True); feitos = []
    for j in range(13):          # j = 0 no sul
        for i in range(13):
            im = Image.open(FOTOS / f"{i}_{j}.webp").convert("RGB"); lado = im.width
            u0, v0 = i * 800 - 16, 2 * R - (j + 1) * 800 - 16
            q, al = mistura(u0, v0, 832, lado, np.asarray(im).astype(np.float32))
            if al is None or (al > .02).mean() < .002: continue
            img(q).save(SAI / f"{i}_{j}.webp", quality=76 if lado > 1024 else 74, method=5); feitos.append(f"{i}_{j}")
        print("linha", j, len(feitos), flush=True)
    g = np.asarray(Image.open(FOTOS / "base.webp").convert("RGB")).astype(np.float32)
    q, _ = mistura(0, 0, 2 * R, g.shape[0], g); img(q).save(SAI / "base.webp", quality=76, method=6)
    return feitos

def azulejos():
    d = SAI / "d"; shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True)
    dist, _ = campos_(); n = -(-2 * R // T); mapa = []
    for j in range(n):           # j = 0 no norte
        linha = ""
        for i in range(n):
            a, b = int(i * T / E), int(j * T / E); tem = dist[b:b + int(T / E), a:a + int(T / E)]
            if not tem.size or tem.max() <= BORDA[0] + 2: linha += "0"; continue
            u0, v0 = i * T, j * T; m = 8 / (PX / T)        # 8 px de sobra, para a nitidez não marcar a borda do azulejo
            q, al = mistura(u0 - m, v0 - m, T + 2 * m, PX + 16, janela12(u0 - m, v0 - m, T + 2 * m, PX + 16))
            if al is None or al[8:-8, 8:-8].max() < .05: linha += "0"; continue
            img(q[8:-8, 8:-8]).save(d / f"{i}_{j}.webp", quality=62, method=5); linha += "1"
        mapa.append(linha)
        if j % 10 == 0: print("azulejos linha", j, sum(l.count("1") for l in mapa), flush=True)
    return mapa

def agua():
    """fotos22/agua.webp: na faixa da ortofoto, rio = cor de barro lisa de 2022 (1 m/px) em manchas grandes; fora dela, a máscara de 2012"""
    import cv2
    from rasterio.warp import transform
    N1 = 2 * R; rio = np.zeros((N1, N1), np.uint8); folha = np.zeros_like(rio); barro = np.zeros_like(rio)
    for p in sorted(BLOCOS.iterdir()):
        i, j = map(int, p.stem.split("_"))
        q = np.asarray(Image.open(p).convert("RGBA").convert("RGBa").reduce(4).convert("RGBA")).astype(np.float32)   # 1 m
        L = q[..., :3].mean(-1); desvio = np.sqrt(np.maximum(cv2.blur(L * L, (5, 5)) - cv2.blur(L, (5, 5)) ** 2, 0))
        # a cor do rio vai do Itajaí do Sul (mais escuro) ao Açu: distância até o segmento entre as duas
        de, ate = np.array([104, 92, 62], np.float32), np.array([154, 141, 104], np.float32); t = np.clip((q[..., :3] - de) @ (ate - de) / ((ate - de) @ (ate - de)), 0, 1)
        cor = np.linalg.norm(q[..., :3] - de - t[..., None] * (ate - de), axis=-1)
        cola(folha, ((q[..., 1] - q[..., 0] > 3) | (desvio > 22)).astype(np.uint8), i * BLOCO, 2 * R - (j + 1) * BLOCO)     # mata e telhado
        cola(barro, ((cor < 17) & (q[..., 0] - q[..., 1] > 4) & (q[..., 3] > 200)).astype(np.uint8), i * BLOCO, 2 * R - (j + 1) * BLOCO)
        cola(rio, ((cor < 17) & (desvio < 8) & (q[..., 0] - q[..., 1] > 4) & (q[..., 3] > 200)).astype(np.uint8), i * BLOCO, 2 * R - (j + 1) * BLOCO)
    disco = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    rio = cv2.morphologyEx(rio, cv2.MORPH_OPEN, disco(2))                                      # solta pátios e telhados ligados por um fio
    el = json.loads((FONTE / "osm.json").read_text(encoding="utf8"))["elements"]
    def pontos(g):
        X, Y = transform("EPSG:4326", "EPSG:32722", [p["lon"] for p in g], [p["lat"] for p in g])
        return np.array([[x - 633603 + R, R - (y - 6989862)] for x, y in zip(X, Y)]).round().astype(np.int32)
    perto = np.zeros_like(rio)                                                                 # só junto dos rios do mapa (campo e telhado marrom ficam de fora)
    for e in el:
        if e["type"] == "way" and e.get("geometry") and e.get("tags", {}).get("waterway") == "river": cv2.polylines(perto, [pontos(e["geometry"])], False, 1, 170)
    eixo = np.zeros_like(rio)
    for e in el:
        if e["type"] == "way" and e.get("geometry") and e.get("tags", {}).get("waterway") == "river": cv2.polylines(eixo, [pontos(e["geometry"])], False, 1, 36)
    antiga = np.asarray(Image.open(AQUI / "site" / "dados" / "agua.webp").convert("L").resize((N1, N1), Image.BILINEAR)) > 128
    miolo = eixo & (rio | (antiga & (folha == 0)).astype(np.uint8))                              # rio estreito e sombreado (Itajaí do Sul)
    rio &= perto
    n, lb, st, _ = cv2.connectedComponentsWithStats(rio, connectivity=4)
    grande = st[:, cv2.CC_STAT_AREA] >= 2500; grande[0] = False; rio = grande[lb].astype(np.uint8); del lb
    rio |= miolo
    rio |= cv2.dilate(rio, disco(5)) & barro                                                   # até a margem, onde a janela do desvio não chegava
    rio = cv2.morphologyEx(rio, cv2.MORPH_CLOSE, disco(4))                                     # a borda filtrada volta e os furos pequenos fecham
    # debaixo das pontes (todas têm tabuleiro no site) o rio continua
    faixa = np.zeros_like(rio)
    for e in el:
        t = e.get("tags", {}); g = e.get("geometry")
        if e["type"] == "way" and g and t.get("bridge", "no") != "no" and t.get("highway"):
            cv2.polylines(faixa, [pontos(g)], False, 1, 22 if t["highway"] not in ("footway", "path", "cycleway") else 8)
    rio |= cv2.morphologyEx(rio, cv2.MORPH_CLOSE, disco(18)) & faixa
    dist, _ = campos_(); dentro = cv2.resize((dist > 3).astype(np.float32), (N1 // 4, N1 // 4), interpolation=cv2.INTER_LINEAR)
    velha = np.array(Image.open(AQUI / "site" / "dados" / "agua.webp").convert("L").resize((N1 // 4, N1 // 4), Image.BILINEAR)).astype(np.float32)
    velha[(R + 170) // 4:(R + 345) // 4, (R + 80) // 4:(R + 270) // 4] = 0                         # Mercado Público: chão de 2012 lido como água
    nova = cv2.GaussianBlur(cv2.resize(rio.astype(np.float32) * 255, (N1 // 4, N1 // 4), interpolation=cv2.INTER_AREA), (0, 0), .6)
    import agua as limpeza                                                                      # o mesmo corte da cidade toda
    r_, l_ = limpeza.permitido(); disco2 = lambda m: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * round(m / 2) + 1,) * 2)
    pode = cv2.dilate(r_, disco2(8)) | cv2.dilate(l_, disco2(6)) | (limpeza.cor_de_agua() & cv2.dilate(r_, disco2(30)))
    nova = np.where(cv2.resize(pode.astype(np.float32), nova.shape[::-1], interpolation=cv2.INTER_AREA) > .25, nova, 0)
    img(velha * (1 - dentro) + nova * dentro).save(SAI / "agua.webp", quality=80, method=6)
    print("água na faixa: antes", round(float(((velha > 128) * dentro).sum()) * 16 / 1e4, 1), "ha, depois", round(float(((nova > 128) * dentro).sum()) * 16 / 1e4, 1), "ha")

if __name__ == "__main__":
    fazer = set(sys.argv[1:]) or {"quadras", "azulejos", "agua"}
    ind = SAI / "indice.json"; z = json.loads(ind.read_text()) if ind.exists() else dict(q=[], t=[])
    if "quadras" in fazer: z["q"] = quadras()
    if "azulejos" in fazer: z["t"] = azulejos()
    ind.write_text(json.dumps(z, separators=(",", ":")))
    if "agua" in fazer: agua()
    fs = list(SAI.rglob("*.webp")); print("arquivos", len(fs), "MB", sum(f.stat().st_size for f in fs) / 1e6, "quadrantes", len(z["q"]), "azulejos", sum(l.count("1") for l in z["t"]))
