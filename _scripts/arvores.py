"""Tira do levantamento de 2012 as árvores que não podem existir e acrescenta as que faltam. Quem chama é o `exportar.py arvores`;
sozinho (python -X utf8 _scripts/arvores.py) refaz arvores.bin e malha/sem_arvore.json com os contornos que estão em site/dados.
Rodar de novo quando mudarem predios.bin, zonas.json, malha/ ou a máscara de água.

O levantamento lê copa em tudo o que é alto e escuro (superfície menos terreno de 2012): sombra e beirada de torre viram árvore da altura do
prédio. Regras, conferidas a olho em 200 árvores sorteadas (24/12/2026):
  água     tronco dentro da água: vai para a margem mais próxima (até 6 m) ou sai
  pista    tronco na pista ou a menos de 0,8 m dela: se a foto de 2022 mostra copa ali, o tronco vai para a beira (até 5 m); senão sai
  prédio   tronco dentro de prédio: sai
  sombra   azul-escuro na foto de 2012 (sombra; copa é esverdeada) e prédio de 9 m ou mais a menos de 12 m: sai, a não ser que a foto de 2022
           mostre copa; aí, encostada em prédio grande de 12 m ou mais, fica com 8 m (a altura medida é a da parede)
  claro    telhado ou piso claro na foto de 2012: sai, a não ser que a de 2022 mostre verde
  foto     área urbana, foto de 2022: nenhum verde em volta do tronco: sai. Copa escura ou cor de oliva e lugar na sombra ficam (na dúvida, fica)
  chão     arvores_chao22.json: a foto de 2022 mostra telhado, piso, terra, lavoura ou gramado no lugar do tronco (olhadas uma a uma): sai
  lote     arvores_lotes.json: contornos dos loteamentos abertos depois de 2012 sobre a mata, onde não há foto de 2022, desenhados pelas ruas e casas do
           site. A até 4 m de casa ou de rua: sai. As outras de mais de 7 m baixam para porte de quintal (4,5 a 6,5 m). Fora do contorno nada muda
  altura   área urbana, mais de 25 m e mais de 1,5 vez a mediana das vizinhas: baixa para 1,2 vez a mediana
Árvores novas: _scripts/arvores_novas.json, copas grandes da ortofoto de 2022 em área urbana onde o site não tinha árvore, vistas uma a uma."""
import gzip, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
AQUI = Path(__file__).resolve().parent.parent; D = AQUI / "site" / "dados"; R = 5200
TIPOS = ["trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "pedestrian", "track", "trunk_link", "primary_link", "secondary_link", "tertiary_link"]
VISTAS = json.loads(Path(__file__).with_name("arvores_fora.json").read_text(encoding="utf8"))     # olhadas uma a uma na foto: telhado, piso ou sombra que as regras não pegam
CHAO22, LOTES = (json.loads(Path(__file__).with_name(f"arvores_{k}.json").read_text(encoding="utf8")) for k in ("chao22", "lotes"))
FICAM = [(2425, 1997), (2291, 1711), (2379, 1555), (1881, 1071), (1807, 403), (-733, -59), (3341, -543), (-197, -723), (679, -809), (-191, -815), (1887, -905), (1021, -995), (995, -1039), (997, -1053), (1023, -1883), (-121, -1909), (-99, -2617)]     # mata escura junto de prédio: a regra da sombra as tiraria
Image.MAX_IMAGE_PIXELS = None

def le(b, o, n):
    a = np.frombuffer(b, np.uint8, 2 * n, o).astype(np.uint32); return (np.cumsum((a[:n] << 8) | a[n:]) & 65535).astype(int)

def amostra(a, x, y):
    from scipy.ndimage import map_coordinates
    k = a.shape[0] / (2 * R); return map_coordinates(a, [(R - y) * k - .5, (x + R) * k - .5], order=1, mode="nearest")

def agua():
    """metros para dentro da água (positivo) ou até ela (negativo), 2 m/px, linha 0 no norte; a mesma máscara e o mesmo corte do chão do site"""
    from scipy.ndimage import distance_transform_edt as edt
    f = AQUI / "site" / "fotos22" / "agua.webp"; f = f if f.exists() else D / "agua.webp"
    m = np.asarray(Image.open(f).convert("L").resize((R, R), Image.BILINEAR)) > 127; return (edt(m) - edt(~m)).astype(np.float32) * 2

def pistas():
    """segmentos de rua da malha do site: (linhas, meia largura); calçadão de pedestre não conta"""
    import shapely
    L = {}
    for f in (D / "malha").glob("*_*.json"):
        if f.stem == "sem_arvore": continue
        gx, gy = map(int, f.stem.split("_"))
        for t, w, _, _, fl, *c in json.loads(f.read_text(encoding="utf8"))["v"]:
            if TIPOS[t] == "pedestrian": continue
            c = np.array(c).reshape(-1, 2) / 10 + [gx * 400, gy * 400]
            for a, b in zip(c, c[1:]): L[tuple(np.round([*a, *b], 1))] = w / 20 + (2.7 if fl & 1 else 0)      # tabuleiro de ponte pede 3,5 m
    return shapely.linestrings(np.array(list(L)).reshape(-1, 2, 2)), np.array(list(L.values()))

def predios():
    """contornos que o site mostra: genéricos que nenhuma zona substitui e os das zonas; altura (0 nos de zona, que não está no json) e se é de zona"""
    import shapely
    b = gzip.decompress((D / "predios.bin").read_bytes()); N, T = map(int, np.frombuffer(b, np.uint32, 2)); nn = np.frombuffer(b, np.uint8, N, 8 + N); alt = le(b, 8 + 6 * N, N) / 100 - 1; o = 8 + 8 * N
    P = (np.c_[le(b, o, T), le(b, o + 2 * T, T)] - 32768) / 5; off = np.r_[0, np.cumsum(nn)]; zs = json.loads((D / "zonas.json").read_text(encoding="utf8"))["z"]; fora = {int(k) for z in zs for k in np.cumsum(z["g"])}
    g, h = [], []
    for k in range(N):
        p = shapely.Polygon(P[off[k]:off[k + 1]]) if nn[k] > 2 else None
        if p is not None and p.area >= 3: g.append(p); h.append(alt[k])          # o genérico substituído continua valendo para a altura (a sombra é de 2012)
        if p is not None and p.area >= 3 and k in fora: h[-1] = -h[-1]
    for z in zs:
        for v in z["p"]:
            if v[0] & 2 and len(v) > 6: g.append(shapely.Polygon(np.cumsum(np.array(v[1:]).reshape(-1, 2), axis=0) / 10)); h.append(0)
    g = np.array(g); ruim = ~shapely.is_valid(g); g[ruim] = shapely.make_valid(g[ruim]); return g, np.array(h)

def fotos():
    """médias em 5 m das duas ortofotos: 2022 a 1 m/px (cob, verde, oliva, lum; 0..255) e 2012 a 0,8 m/px (azul, exg, lum). Guarda em cache/arvores_fotos.npz"""
    import cv2, orto2022 as O
    f = AQUI / "cache" / "arvores_fotos.npz"
    if f.exists(): return dict(np.load(f))
    N = 2 * R; S = {k: np.zeros((N, N), np.uint8) for k in ("cob", "verde", "oliva", "lum")}; r = lambda a: cv2.resize(a.astype(np.float32), (O.BLOCO, O.BLOCO), interpolation=cv2.INTER_AREA)
    for p in sorted(O.BLOCOS.iterdir()):
        i, j = map(int, p.stem.split("_")); im = np.asarray(Image.open(p).convert("RGBA")).astype(np.float32)
        if im[..., 3].max() < 250 or im[..., :3].max() < 5: continue
        im = cv2.warpAffine(im, np.float32([[1, 0, O.DESLOCA[0] * O.PXB / O.BLOCO], [0, 1, 0]]), (O.PXB, O.PXB), borderMode=cv2.BORDER_REPLICATE); a, g, b, al = np.moveaxis(im, -1, 0); L = (a + g + b) / 3
        q = dict(cob=(r(al > 250) > .99) * 255, verde=r(((2 * g - a - b) / (3 * L + 1) > .06) & (g >= a * .98)) * 255, oliva=r((L < 115) & (L > 25) & (b < g * .92) & (a < g * 1.13) & (a > b)) * 255, lum=r(L))
        u, w = i * O.BLOCO, N - (j + 1) * O.BLOCO; x0, y0, x1, y1 = max(0, u), max(0, w), min(N, u + O.BLOCO), min(N, w + O.BLOCO)
        for k in S: S[k][y0:y1, x0:x1] = q[k][y0 - w:y1 - w, x0 - u:x1 - u]
    for k in ("verde", "oliva", "lum"): S[k] = cv2.blur(S[k], (5, 5))
    c = np.asarray(O.cidade()); m = lambda a, k: np.round(cv2.blur(a, (5, 5)) * k); S.update({k: np.zeros(c.shape[:2], t) for k, t in (("azul12", np.int8), ("exg12", np.int8), ("lum12", np.uint8))})     # azul e exg em centésimos
    for l in range(0, len(c), 1000):      # em faixas, com 2 linhas de sobra, para caber na memória
        l0 = max(0, l - 2); a, g, b = np.moveaxis(c[l0:l + 1002].astype(np.float32), -1, 0); s = a + g + b + 1; v = slice(l - l0, l - l0 + 1000)
        for k, q in (("azul12", m((b - g) / s, 100)), ("exg12", m((2 * g - a - b) / s, 100)), ("lum12", m((a + g + b) / 3, 1))): S[k][l:l + 1000] = np.clip(q[v], -127, 255 if k == "lum12" else 127)
    O._G = None; f.parent.mkdir(exist_ok=True); np.savez_compressed(f, **S); return S

def corrige(x, y, h, r, cor):
    """aplica as regras: devolve as árvores que ficam (com as novas no fim) e a conta por regra"""
    import shapely
    from scipy.spatial import cKDTree
    x, y, h, r = (a.astype(float).copy() for a in (x, y, h, r)); n = len(x); A = agua(); rg, meia = pistas(); pg, ph = predios(); TR, TP = shapely.STRtree(rg), shapely.STRtree(pg); F = fotos(); mostra = ph >= 0
    def folga(px, py):          # metros até a pista mais próxima (negativo = dentro dela)
        pt = shapely.points(px, py); i, j = TR.query(pt, predicate="dwithin", distance=16); v = np.full(len(px), 99.); np.minimum.at(v, i, shapely.distance(pt[i], rg[j]) - meia[j]); return v
    def parede(px, py):         # metros até o prédio mais próximo dos que o site mostra
        pt = shapely.points(px, py); i, j = TP.query(pt, predicate="dwithin", distance=8); m = mostra[j]; v = np.full(len(px), 99.); np.minimum.at(v, i[m], shapely.distance(pt[i[m]], pg[j[m]])); return v
    pega = lambda nome, px=None, py=None: (lambda a, X, Y: a[np.clip(((R - Y) * a.shape[0] / (2 * R)).astype(int), 0, a.shape[0] - 1), np.clip(((X + R) * a.shape[0] / (2 * R)).astype(int), 0, a.shape[0] - 1)].astype(np.float32))(F[nome], x if px is None else px, y if py is None else py)
    cob, verde, oliva, lum = pega("cob") > 0, pega("verde") / 255, pega("oliva") / 255, pega("lum"); azul, exg, lum12 = pega("azul12") / 100, pega("exg12") / 100, pega("lum12")
    pt = shapely.points(x, y); area = shapely.area(pg); i, j = TP.query(pt, predicate="dwithin", distance=12); viz, casa, grande, torre = np.zeros((4, n)); m = area[j] >= 40; np.maximum.at(casa, i[m], abs(ph[j[m]])); m = area[j] >= 300; np.maximum.at(grande, i[m], abs(ph[j[m]]))
    m = area[j] >= 120; np.maximum.at(viz, i[m], abs(ph[j[m]])); m = (area[j] >= 200) & (shapely.distance(pt[i], pg[j]) < 6); np.maximum.at(torre, i[m], abs(ph[j[m]]))      # casinha no mato tem a altura da copa: não conta
    i, _ = shapely.STRtree(shapely.centroid(pg[mostra])).query(pt, predicate="dwithin", distance=60); urb = np.bincount(i, minlength=n) >= 3
    conta = {}; sai = np.zeros(n, bool)
    def tira(nome, m): m = m & ~sai; conta[nome] = m; sai[m] = True
    w = amostra(A, x, y)
    ang = np.arange(16) * np.pi / 8; voltas = [(d * np.cos(a), d * np.sin(a)) for d in (1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6) for a in ang]
    def muda(nome, quais, ate):      # leva o tronco para o lugar livre mais próximo; quem não acha fica marcado para sair
        falta = np.where(quais & ~sai)[0]; foi = np.zeros(n, bool)
        for dx, dy in voltas:
            if not len(falta) or np.hypot(dx, dy) > ate: break
            X, Y = x[falta] + dx, y[falta] + dy; ok = (folga(X, Y) >= .9) & (parede(X, Y) >= 1.5) & (amostra(A, X, Y) < -.5); k = falta[ok]; x[k] += dx; y[k] += dy; foi[k] = True; falta = falta[~ok]
        conta[nome] = foi; return foi
    tira("predio", parede(x, y) <= 0)
    na = lambda T: (np.hypot(x[:, None] - np.array(T)[:, 0], y[:, None] - np.array(T)[:, 1]) < .8).any(1)
    copa = cob & (verde >= .45); tira("sombra", (azul > .2) & np.where(cob, ~copa & ((viz >= 9) | (casa >= 4) & (azul > .6)), grande >= 9) & ~na(FICAM))      # sem a foto de 2022, só junto de prédio de 300 m² ou mais
    tira("claro", urb & (lum12 > 140) & (exg < .05) & (azul > -.05) & ~(cob & (verde > .5)))
    tira("foto", urb & cob & (verde < .1) & (oliva < .25) & ((lum > 50) | (azul > .2)))
    tira("vista", na(VISTAS))
    muda("agua_margem", w > 0, 6); tira("agua", amostra(A, x, y) > 0)
    muda("pista_beira", (folga(x, y) < .8) & cob & (verde >= .5), 5); tira("pista", folga(x, y) < .8)
    fica = np.where(~sai)[0]; t = cKDTree(np.c_[x[fica], y[fica]]); d, k = t.query(np.c_[x, y], k=9, distance_upper_bound=40); hv = np.where(np.isfinite(d) & (d > .01), h[fica][np.minimum(k, len(fica) - 1)], np.nan)
    med = np.full(n, np.nan); tem = np.isfinite(hv).sum(1) >= 3; med[tem] = np.nanmedian(hv[tem], axis=1); m = ~sai & urb & (h > 25) & (h > 1.5 * med); conta["altura"] = m; h[m] = np.maximum(12, 1.2 * med[m])
    m = ~sai & copa & (torre >= 12) & (azul > .2) & (h > 8); conta["altura_torre"] = m; h[m] = 8
    tira("chao22", na(CHAO22)); pt = shapely.points(x, y); lote = np.zeros(n, bool)
    for q in LOTES: lote |= shapely.contains(shapely.Polygon(q), pt)
    lote &= ~cob; tira("lote_sai", lote & ((parede(x, y) <= 4) | (folga(x, y) <= 4)))
    m = lote & ~sai & (h > 7); conta["lote_baixa"] = m; h[m] = 4.5 + (x[m] * 7 + y[m] * 13) % 2; r[m] = np.minimum(r[m], .55 * h[m] + .4)      # altura sorteada pelo lugar: igual a cada rodada
    f = Path(__file__).with_name("arvores_novas.json"); novas = np.array(json.loads(f.read_text(encoding="utf8")) if f.exists() else [], float).reshape(-1, 7)
    if len(novas):              # a tabela é de coordenadas: quem cair em pista, prédio ou água depois de um acerto de contorno não entra
        X, Y = novas[:, 0], novas[:, 1]; novas = novas[(folga(X, Y) >= .8) & (parede(X, Y) >= 1) & (amostra(A, X, Y) < 0)]
    conta["novas"] = np.ones(len(novas), bool); k = ~sai
    from relevo_sul import subiu; f = subiu(x, y); h = np.where(f > 0, np.maximum(h - f, np.minimum(h, 3)), h)      # copa medida na superfície: onde o chão subiu, a árvore encurta
    X, Y, H, Rc, C = np.r_[x[k], novas[:, 0]], np.r_[y[k], novas[:, 1]], np.r_[h[k], novas[:, 2]], np.r_[r[k], novas[:, 3]], np.r_[cor[k], novas[:, 4:].astype(np.uint8)]
    # nenhuma copa dentro das construções acrescentadas pela ortofoto de 2022 (predios_faltam.json): a copa encolhe até a parede, ou a árvore sai
    f = Path(__file__).with_name("predios_faltam.json"); casas = [shapely.Polygon(p["c"]) for p in json.loads(f.read_text(encoding="utf8"))["p"]] if f.exists() else []
    perto = np.full(len(X), 99.)
    if casas:
        pt = shapely.points(X, Y); i, j = shapely.STRtree(casas).query(pt, predicate="dwithin", distance=10); np.minimum.at(perto, i, shapely.distance(pt[i], np.array(casas, object)[j]))
    entra = perto < Rc + .2; fica = ~(entra & (perto < 1.2)); conta["copa_encolhe"] = entra & fica; conta["copa_sai"] = ~fica
    Rc = np.where(entra, np.maximum(perto - .2, 0), Rc)
    return X[fica], Y[fica], H[fica], Rc[fica], C[fica], conta

if __name__ == "__main__":
    import subprocess; sys.exit(subprocess.call([sys.executable, "-X", "utf8", str(AQUI / "_scripts" / "exportar.py"), "arvores"]))
