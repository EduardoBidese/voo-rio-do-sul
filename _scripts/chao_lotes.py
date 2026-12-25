"""Chão ILUSTRATIVO dos loteamentos novos (_scripts/arvores_lotes.json): grama e terra de lote desenhadas por código, no lugar da copa e da
sombra da mata de 2012. Não é foto nem retrato do lugar. Sai em site/dados/lotes.webp (cor + alfa) e site/dados/lotes.json, que o sombreador
do chão (app.js) mistura por cima da foto. Os arquivos da foto não mudam.
    python -X utf8 _scripts/chao_lotes.py [--confere pasta]      rodar de novo quando mudarem arvores_lotes.json, malha/, predios.bin ou zonas.json

  onde     dentro do contorno (borda suave de uns 9 m, ondulada) e só onde a foto de 2012 é escura; terra e grama claras da foto ficam como estão
  cores    grama e terra são medianas da própria foto de 2012 que o site já usa, num raio de 350 m de cada loteamento, puxadas para a da cidade
  desenho  ruído em metros do mapa (não se repete), cada lote com um tom e um tanto de terra, terra batida em volta das casas e na faixa da rua
O satélite de 2025 não entra em nada."""
import json, sys
from pathlib import Path
import numpy as np, shapely
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
from scipy.spatial import cKDTree
import arvores as A, orto2022 as O
AQUI = Path(__file__).resolve().parent.parent; D = AQUI / "site" / "dados"; R, LADO, NQ = 5200, 800, 13
PX, FOLGA, FORA = 1.5, 8, 40            # metros por ponto; pontos de sobra em volta de cada peça (para os níveis reduzidos); metros a mais no cálculo
LUM = np.array([.3, .59, .11])
suave = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

def ruido(x, y, passo, semente):
    """ruído de valor 0..1 em coordenadas do mapa: o mesmo ponto dá sempre o mesmo valor, então as peças vizinhas emendam"""
    c, s = np.cos(semente * 1.7), np.sin(semente * 1.7); u, v = (x * c - y * s) / passo, (x * s + y * c) / passo; i, j = np.floor(u), np.floor(v); f, g = u - i, v - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    h = lambda a, b: (lambda q: q - np.floor(q))(np.sin(a * 127.1 + b * 311.7 + semente * 74.7) * 43758.5453)
    return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g

def foto(x0, y1, w, h):
    """a foto de 2012 como o site a mostra, 1 ponto = PX m, canto noroeste em (x0, y1)"""
    l = max(w, h); return O.sombra(O.janela12(x0 + R, R - y1, l * PX, l))[:h, :w]

def paleta(lotes):
    """grama e terra claras da foto de 2012 em volta de cada loteamento"""
    G, T = [], []
    for q in lotes:
        c = shapely.centroid(q); a = foto(c.x - 350, c.y + 350, 467, 467); L = a @ LUM; liso = np.sqrt(np.maximum(gaussian_filter(L * L, 2) - gaussian_filter(L, 2) ** 2, 0)) < 7; r, g, b = np.moveaxis(a, -1, 0)
        m = liso & (L > 95) & (L < 135) & (g > r * 1.0) & (g > b * 1.25); t = (L > 115) & (L < 170) & (r > g * 1.12) & (g > b * 1.12) & (r < g * 1.45)
        G.append(np.median(a[m], 0) if m.sum() > 400 else np.full(3, np.nan)); T.append(np.median(a[t], 0) if t.sum() > 400 else np.full(3, np.nan))
    G, T = np.array(G), np.array(T); g0, t0 = np.nanmedian(G, 0), np.nanmedian(T, 0); mist = lambda M, c: np.where(np.isnan(M), c, .5 * np.nan_to_num(M) + .5 * c); return mist(G, g0), mist(T, t0), g0, t0

def sementes(lotes, rg, meia):
    """um ponto por lote imaginado: a cada 13 m de rua, dos dois lados; no miolo sem rua, uma grade torta de 18 m"""
    P = []
    for q in lotes:
        perto = shapely.buffer(q, 12)
        for i in np.where(shapely.intersects(rg, perto))[0]:
            (x0, y0), (x1, y1) = shapely.get_coordinates(rg[i]); l = np.hypot(x1 - x0, y1 - y0)
            if l < 6: continue
            ux, uy = (x1 - x0) / l, (y1 - y0) / l
            for s in np.arange(6.5, l, 13):
                for lado in (-1, 1):
                    for f in (13, 34): P.append((x0 + ux * s - uy * lado * (meia[i] + f), y0 + uy * s + ux * lado * (meia[i] + f)))
        a, b, c, d = q.bounds; X, Y = np.meshgrid(np.arange(a - 20, c + 20, 18), np.arange(b - 20, d + 20, 18)); X, Y = X.ravel(), Y.ravel(); X, Y = X + 7 * ruido(X, Y, 1.3, 3), Y + 7 * ruido(X, Y, 1.3, 4)
        if P: k = cKDTree(np.array(P)).query(np.c_[X, Y])[0] > 14; X, Y = X[k], Y[k]
        P += list(zip(X, Y))
    P = np.array(P); return P[np.unique(np.round(P / 7), axis=0, return_index=True)[1]]

def pinta(x0, y1, w, h, lotes, cores, viz, rg, meia, pg):
    X, Y = np.meshgrid(x0 + (np.arange(w) + .5) * PX, y1 - (np.arange(h) + .5) * PX); pt = shapely.points(X, Y); G, T = cores; caixa = shapely.box(x0, y1 - h * PX, x0 + w * PX, y1)
    n = {p: ruido(X, Y, p, k + 1) for k, p in enumerate((70, 27, 11, 5, 2.6))}
    # borda e escuro da foto
    dist = np.full((h, w), -99.); qual = np.zeros((h, w), int)
    for k, q in enumerate(lotes):
        if not shapely.intersects(q, caixa): continue
        dentro = shapely.contains(q, pt); d = np.where(dentro, edt(np.pad(dentro, 1))[1:-1, 1:-1], -edt(~dentro)) * PX if dentro.any() else np.full((h, w), -99.); m = d > dist; dist[m] = d[m]; qual[m] = k
    L = gaussian_filter(foto(x0, y1, w, h) @ LUM, 4 / PX); peso = suave(-5, 4, dist + (n[27] - .5) * 7 + (n[11] - .5) * 7) * (1 - suave(84, 102, L + (n[5] - .5) * 8))
    # lote: tom e quantidade de terra; a divisa fica com o mato um pouco mais alto
    (d1, d2), i = (lambda r: (np.moveaxis(r[0], -1, 0), r[1][..., 0]))(viz.query(np.dstack([X + (n[11] - .5) * 6 + (n[5] - .5) * 3, Y + (ruido(X, Y, 9, 12) - .5) * 6 + (ruido(X, Y, 4, 13) - .5) * 3]), k=2)); s = viz.data[i]; tom, sorte = ruido(s[..., 0], s[..., 1], .7, 9), ruido(s[..., 0], s[..., 1], .7, 10)
    terra = gaussian_filter(np.select([sorte < .50, sorte < .74, sorte < .9], [-.19, -.05, .07], .24), 1.6); tom = gaussian_filter(tom, 1.2); divisa = 1 - suave(.4, 1.8, d2 - d1)
    e = suave(.47, .68, n[27] * .38 + n[11] * .3 + n[5] * .2 + n[2.6] * .12 + terra)
    def perto(g, off, lim):
        t = shapely.STRtree(g); a, j = t.query(pt.ravel(), predicate="dwithin", distance=lim); v = np.full(pt.size, 99.); np.minimum.at(v, a, shapely.distance(pt.ravel()[a], g[j]) - off[j]); return v.reshape(h, w)
    casa, rua = perto(pg, np.zeros(len(pg)), 6), perto(rg, meia, 12); batida = np.maximum((1 - suave(.8, 4.2, casa + (n[5] - .5) * 3)) * .75, 1 - suave(.3, 2.6, rua + (n[5] - .5) * 2)); e = np.maximum(e, batida)
    g, t = G[qual] * .93, T[qual]; g = g * .84 + (g @ LUM)[..., None] * .16      # um pouco apagada: de perto o sombreador realça o verde
    seco = suave(.35, .8, n[70] * .5 + n[27] * .3 + n[11] * .2)[..., None]
    grama = g * (1 - .45 * seco) + (g * [1.10, 1.03, .93]) * .45 * seco; grama = grama * (.90 + .16 * tom + .14 * (n[5] - .5) + .16 * (n[2.6] - .5) - .05 * divisa)[..., None]
    chao = (t * .72 + g * .20 + 8) * (.94 + .10 * tom + .16 * (n[11] - .5) + .12 * (n[2.6] - .5))[..., None]; chao = chao * (1 - .10 * batida[..., None])
    return np.clip(grama * (1 - e[..., None]) + chao * e[..., None], 0, 255), peso

def gera():
    lotes = np.array([shapely.Polygon(q) for q in json.loads((AQUI / "_scripts" / "arvores_lotes.json").read_text(encoding="utf8"))])
    rg, meia = A.pistas(); pg, ph = A.predios(); perto = shapely.union_all(shapely.buffer(lotes, 60)); shapely.prepare(perto)
    k = shapely.intersects(perto, rg); rg, meia = rg[k], meia[k]; pg = pg[(ph >= 0) & shapely.intersects(perto, pg)]; G, T, g0, t0 = paleta(lotes); viz = cKDTree(sementes(lotes, rg, meia)); print("grama", g0.round(), "terra", t0.round())
    pecas = []
    for qj in range(NQ):
        for qi in range(NQ):
            c = shapely.box(-R + qi * LADO, -R + qj * LADO, -R + (qi + 1) * LADO, -R + (qj + 1) * LADO); u = [shapely.intersection(shapely.buffer(q, 8), c) for q in lotes if shapely.intersects(shapely.buffer(q, 8), c)]
            if not u: continue
            a, b, cx, d = shapely.union_all(u).bounds; i0, j0, i1, j1 = int(np.floor((a + R) / PX)), int(np.floor((R - d) / PX)), int(np.ceil((cx + R) / PX)), int(np.ceil((R - b) / PX)); m = round(FORA / PX)      # todos na mesma grade de PX m
            cor, peso = pinta((i0 - m) * PX - R, R - (j0 - m) * PX, i1 - i0 + 2 * m, j1 - j0 + 2 * m, lotes, (G, T), viz, rg, meia, pg); s = np.s_[m - FOLGA:m + j1 - j0 + FOLGA, m - FOLGA:m + i1 - i0 + FOLGA]
            if peso[s].max() > .02: pecas.append((qj * NQ + qi, i0, j0, np.dstack([cor[s], peso[s] * 255]).round().astype(np.uint8)))
    pecas.sort(key=lambda p: -p[3].shape[0]); larg = max(512, max((p[3].shape[1] + 3) // 4 * 4 for p in pecas)); x = y = alto = 0; lugar = {}
    for q, i0, j0, im in pecas:              # prateleiras
        h, w = im.shape[:2]
        if x + w > larg: x, y, alto = 0, y + alto, 0
        lugar[q] = (x, y); x += w; alto = max(alto, h)
    H = (y + alto + 3) // 4 * 4; folha = np.zeros((H, larg, 4), np.uint8); folha[..., :3] = g0.round(); J = {}
    for q, i0, j0, im in pecas:
        x, y = lugar[q]; h, w = im.shape[:2]; folha[y:y + h, x:x + w] = im
        J[q] = [round((i0) * PX - R, 2), round(j0 * PX - R, 2), round((i0 + w - 2 * FOLGA) * PX - R, 2), round((j0 + h - 2 * FOLGA) * PX - R, 2), i0 - FOLGA - x, j0 - FOLGA - y]      # retângulo em x, z da cena; canto da folha na grade
    Image.fromarray(folha).save(D / "lotes.webp", quality=88, method=6, exact=True, alpha_quality=90)
    (D / "lotes.json").write_text(json.dumps(dict(px=PX, l=larg, a=H, q=J), separators=(",", ":")), encoding="utf8"); print(len(pecas), "quadrantes, folha", larg, "x", H, round((D / "lotes.webp").stat().st_size / 1e3), "KB; trocado", round(sum((p[3][FOLGA:-FOLGA, FOLGA:-FOLGA, 3] / 255.).sum() for p in pecas) * PX * PX / 1e4, 1), "ha de", round(sum(q.area for q in lotes) / 1e4, 1)); return lotes

if __name__ == "__main__":
    lotes = gera()
    if "--confere" in sys.argv:              # antes | depois de cada loteamento, visto de cima
        J = json.loads((D / "lotes.json").read_text()); F = np.asarray(Image.open(D / "lotes.webp").convert("RGBA")).astype(float); pasta = Path(sys.argv[sys.argv.index("--confere") + 1]); I = []
        for q in lotes:
            a, b, c, d = q.bounds; l = int(max(c - a, d - b) + 50); i0, j0 = round(((a + c - l) / 2 + R) / PX), round((R - (b + d + l) / 2) / PX); n = round(l / PX); im = foto(i0 * PX - R, R - j0 * PX, n, n); dep = im.copy(); jj, ii = np.mgrid[j0:j0 + n, i0:i0 + n]
            for x0, z0, x1, z1, oi, oj in J["q"].values():
                m = (ii * PX - R >= x0) & (ii * PX - R < x1) & (jj * PX - R >= z0) & (jj * PX - R < z1); v = F[jj[m] - oj, ii[m] - oi]; k = v[:, 3:] / 255; dep[m] = dep[m] * (1 - k) + v[:, :3] * k
            I.append(np.hstack([np.asarray(Image.fromarray(z.astype(np.uint8)).resize((400, 400), Image.BICUBIC)) for z in (im, dep)]))
        for s in range(0, len(I), 8): Image.fromarray(np.vstack([np.hstack(I[k:k + 2] + [np.zeros_like(I[0])] * (2 - len(I[k:k + 2]))) for k in range(s, min(s + 8, len(I)), 2)])).save(pasta / f"cima_{s // 8}.jpg", quality=88)
