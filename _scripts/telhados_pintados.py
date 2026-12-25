"""Prédio genérico cuja foto não mostra o telhado dele (mato, terra, quintal, sombra, obra posterior ao voo) ganha telhado pintado.
Só os que nenhuma zona refaz. Grava _scripts/telhados_pintados.json; quem leva a marca ao predios.bin é o predios_ajustes.py (rodar depois).
  python -X utf8 _scripts/telhados_pintados.py mede 0 8      medidas das linhas 0 a 7 de 26 (400 m cada), em cache/telhados_medidas/; também 8 12, 12 16, 16 26
  python -X utf8 _scripts/telhados_pintados.py decide        junta as medidas e grava o json (repetível: semente fixa por prédio)
  python -X utf8 _scripts/predios_ajustes.py
Medida: ortofoto da prefeitura de 2012 (site/fotos) com a de 2022 por cima onde há; nada do satélite de 2025. A nota é uma regressão logística
(COEF) sobre fração de verde e de sombra dentro do contorno, contraste com a volta e borda da foto na linha do contorno (com folga de 2 m),
ajustada em 684 prédios olhados um a um. Validação cruzada, nos 200 sorteados da cidade: com o corte CORTE pinta 19 dos 26 sem telhado na
foto e nenhum dos 162 que tinham (12 duvidosos fora da conta). Em outros 104 sorteados entre os que ela manda pintar, 4 mostravam o telhado.
FOTO22: dos que já eram pintados (obra posterior a 2012), os que a ortofoto de 2022 mostra no lugar voltam para a foto. A nota acima não basta:
em 150 sorteados entre os que ela aprova, 82 mostram o telhado, 35 deixam dúvida e 33 não mostram. Uma segunda nota (borda da foto em cada lado do
contorno, contraste com a volta, solo, textura) escolheu os que foram olhados um a um; dos 262 novos, 242 ficaram. Na dúvida, segue pintado."""
import gzip, json, random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, binary_erosion, gaussian_filter, uniform_filter
import orto2022 as O
from predios_ajustes import TETOS

AQUI = Path(__file__).resolve().parent; DADOS = AQUI.parent / "site/dados"; GUARDA = AQUI.parent / "cache/telhados_medidas"
R, K, LADO, M = 5200, 4, 400, 26              # pixels por metro, lado do bloco e sobra em volta (m)
CORTE = 0.8
NOMES = "verde verde_forte escuro R G B dR dG dB textura volta_verde volta_R volta_G volta_B borda1 borda2 borda_max borda_media ano".split()
COEF = [1.0334, 1.7188, 3.9572, -0.8469, -4.0192, -1.5215, 3.1127, -0.3774, -0.6051, -2.4926, -1.1222, 0.1781, -0.8337, -2.0642, 2.5741, -1.6443, 0.0668, -1.1482, -1.7282, 1.9937, 2.4108]
CORTE0 = 2.8887
MANTEM = {1573, 1870, 11185, 21531, 121, 1515, 1948, 3839, 10761, 11493, 15444, 16092, 19902, 23078}
PINTA = {209, 974, 1018, 1376, 1908, 1909, 2055, 2223, 2887, 3239, 3425, 5214, 5678, 5763, 6055, 6103, 6184, 6285, 6311, 6515, 6678, 6828, 10601, 10772, 10988, 11127, 11459, 12756, 12764, 12772, 12780, 14496, 14520, 14613, 15004, 15030, 15287, 15332, 15376, 15435, 15655, 15660, 15835, 16414, 16752, 16947, 19438, 19470, 19677, 19845, 20524, 20797, 20883, 20893, 21002, 21228, 21426, 21698, 21723, 21787, 21788, 21842, 22212, 22452, 22859, 22952, 22969, 23035, 23051, 23073, 23133, 23280, 23788, 23846, 24099, 24116, 24132, 24172, 24190, 24214, 24226, 24236}

FOTO22 = {20, 24, 27, 29, 32, 39, 40, 43, 51, 52, 57, 60, 61, 65, 66, 67, 69, 72, 76, 79, 81, 88, 90, 101, 110, 112, 123, 145, 153, 171, 176, 177, 178, 202, 203, 227, 228, 272, 273, 289, 291, 295, 300, 305, 306, 311, 407, 422, 472, 476, 477, 480, 485, 509, 525, 628, 634, 653, 654, 655, 656, 1215, 1439, 1631, 1633, 1644, 1645, 1650, 1680, 1686, 1691, 1857, 1861, 1877, 1878, 2437, 2438, 2439, 2440, 2441, 2468, 2512, 2519, 2522, 2628, 2641, 2678, 2682, 3274, 3357, 3362, 3368, 3370, 3385, 3386, 3393, 3398, 3399, 3413, 3429, 3443, 3450, 3472, 3514, 3517, 3519, 3542, 3545, 3569, 3593, 3626, 3635, 3636, 3649, 3650, 3653, 3665, 3917, 3919, 3923, 4220, 4225, 4292, 4310, 4314, 4765, 4766, 4797, 6680, 6739, 6745, 6770, 6786, 6825, 6967, 6973, 7354, 7375, 7380, 12386, 12706, 12711, 17309, 17313, 17337, 17543, 17675, 18037, 18038, 18868, 18880, 18881, 18902, 18903, 18958, 19585, 19587, 19591, 19646, 19657, 19659, 19660, 19665, 19675, 19678, 19681, 19682, 19685, 19689, 19691, 19692, 19696, 19699, 19711, 19714, 19720, 19726, 19728, 19729, 19739, 19745, 19747, 19749, 19758, 19769, 19771, 19772, 19802, 19804, 19812, 19813, 19815, 19819, 19822, 19823, 19828, 22036, 22039, 22070, 22071, 22081, 22131, 22157, 22179, 22194, 22198, 22201, 22204, 22207, 22208, 22210, 22231, 22255, 22258, 22261, 22263, 22264, 22269, 22270, 22278, 22282, 22289, 22290, 22311, 22312, 22313, 22315, 22316, 22327, 22332, 22333, 22336, 22337, 22338, 22344, 22345, 22347, 22350, 22356, 22357, 22365, 22388, 22389, 22390, 22391, 22392, 22400, 22574, 22582, 22604, 22605, 22606, 22607, 22608, 22610, 22611, 22612, 22613, 22618, 22623, 22624, 22625, 22630, 22632, 22641, 22648, 22649, 22650, 23161, 23184, 23191, 23192, 23197, 23292, 23312, 23344, 23369, 23373, 23378, 23379, 23380, 23383, 23391, 23411, 23412, 23450, 23465, 23468, 23469, 23476, 23493, 23509, 23510, 23519, 23522, 23523, 23525, 23540, 23565, 23566, 23567, 23569, 23577, 23580, 23582, 23583, 23617, 23624, 23625, 23627, 23629, 23631, 23633, 23637, 23638, 23639, 23640, 23641, 23642, 23643, 23644, 23645, 23646, 24001}


def predios():
    b = gzip.decompress((DADOS / "predios.bin").read_bytes()); N, T = map(int, np.frombuffer(b, np.uint32, 2))
    n, fl = (np.frombuffer(b, np.uint8, N, 8 + k * N).astype(int) for k in (1, 2))
    def le(o, T):
        a = np.frombuffer(b, np.uint8, T, o).astype(np.int64); return np.cumsum((a << 8) | np.frombuffer(b, np.uint8, T, o + T)) & 65535
    o = 8 + 8 * N; P = np.c_[le(o, T) - 32768, le(o + 2 * T, T) - 32768] / 5; off = np.r_[0, np.cumsum(n)]; j = np.arange(T) + 1; j[off[1:] - 1] = off[:-1]
    area = np.abs(np.add.reduceat(P[:, 0] * P[j, 1] - P[j, 0] * P[:, 1], off[:-1])) / 2; livre = np.ones(N, bool)
    for z in json.loads((DADOS / "zonas.json").read_text(encoding="utf-8"))["z"]: livre[np.cumsum(z["g"]).astype(int)] = False
    return dict(N=N, P=P, off=off, c=np.add.reduceat(P, off[:-1]) / n[:, None], area=area, alt=le(8 + 6 * N, N) / 100, tel=fl & 3, viu12=(fl >> 2 & 1) == 1, livre=livre)


def foto(x0, y1, lado):
    """o que o site mostra: 2012 dos quadrantes de site/fotos com a de 2022 por cima; (rgb, alfa da de 2022)"""
    px = lado * K; im = Image.new("RGB", (px, px), (60, 60, 60))
    for i in range(int((x0 + R) // 800), int((x0 + lado + R) // 800) + 1):
        for j in range(int((y1 - lado + R) // 800), int((y1 + R) // 800) + 1):
            f = O.FOTOS / f"{i}_{j}.webp"
            if not f.exists(): continue
            q = Image.open(f).convert("RGB"); k = q.width / 832; X0, Y1 = i * 800 - R, (j + 1) * 800 - R
            a, b, c, d = max(x0, X0), min(x0 + lado, X0 + 800), min(y1, Y1), max(y1 - lado, Y1 - 800)
            if b <= a or c <= d: continue
            im.paste(q.resize((round((b - a) * K), round((c - d) * K)), Image.BICUBIC, box=((a - X0 + 16) * k, (Y1 + 16 - c) * k, (b - X0 + 16) * k, (Y1 + 16 - d) * k)), (round((a - x0) * K), round((y1 - c) * K)))
    im = np.asarray(im).astype(np.float32); u, v = x0 + R, R - y1; dist = O.campos_()[0][max(0, int(v // 4)):int((v + lado) // 4) + 1, max(0, int(u // 4)):int((u + lado) // 4) + 1]
    if not dist.size or dist.max() <= 2: return im, np.zeros((px, px), np.float32)
    r, al = O.janela22(u, v, lado, px); return (im * (1 - al[..., None]) + r * al[..., None]).astype(np.float32), al


def mede(j0, j1):
    D = predios(); P, off, c = D["P"], D["off"], D["c"]; F = np.full((D["N"], len(NOMES)), np.nan, np.float32); px = (LADO + 2 * M) * K; anda = np.arange(-5, 6) * K
    for J in range(j0, j1):
        for I in range(26):
            x0, y0 = I * LADO - R, J * LADO - R; meus = np.where(D["livre"] & (c[:, 0] >= x0) & (c[:, 0] < x0 + LADO) & (c[:, 1] >= y0) & (c[:, 1] < y0 + LADO))[0]
            if not len(meus): continue
            im, al = foto(x0 - M, y0 + LADO + M, LADO + 2 * M); L = im @ np.array([.3, .59, .11], np.float32); ex = 2 * im[..., 1] - im[..., 0] - im[..., 2]
            tx = np.sqrt(np.maximum(uniform_filter(L * L, 9) - uniform_filter(L, 9) ** 2, 0)); G = [gaussian_filter(v, 1.3) for v in (L, im[..., 0] - im[..., 2], im[..., 1] - im[..., 0])]; G = [(np.gradient(v, axis=1), np.gradient(v, axis=0)) for v in G]
            X, Y = (P[:, 0] - x0 + M) * K, (y0 + LADO + M - P[:, 1]) * K; oc = Image.new("L", (px, px), 0); d = ImageDraw.Draw(oc)
            for k in np.where(np.abs(c - (x0 + LADO / 2, y0 + LADO / 2)).max(1) < LADO / 2 + M + 40)[0]: d.polygon(list(zip(X[off[k]:off[k + 1]], Y[off[k]:off[k + 1]])), fill=1)
            oc = np.asarray(oc) > 0
            for k in meus:
                a, b = X[off[k]:off[k + 1]], Y[off[k]:off[k + 1]]; i0, i1, l0, l1 = int(max(a.min() - 14, 0)), int(min(a.max() + 15, px)), int(max(b.min() - 14, 0)), int(min(b.max() + 15, px))
                if i1 - i0 < 4 or l1 - l0 < 4: continue
                m = Image.new("L", (i1 - i0, l1 - l0), 0); ImageDraw.Draw(m).polygon(list(zip(a - i0, b - l0)), fill=1); m = np.asarray(m) > 0; me = binary_erosion(m, iterations=2); me = me if me.sum() > 12 else m
                if not me.any(): continue
                w = slice(l0, l1), slice(i0, i1); A, e, l = im[w], ex[w], L[w]; volta = binary_dilation(m, iterations=12) & ~binary_dilation(m, iterations=3) & ~oc[w]; p = A[me]
                f = [(e[me] > 6).mean(), (e[me] > 16).mean(), (l[me] < 55).mean(), *p.mean(0), *p.std(0), tx[w][me].mean()] + ([(e[volta] > 6).mean(), *A[volta].mean(0)] if volta.sum() > 20 else [np.nan] * 4)
                Q, Nn = [], []
                for u, v, u2, v2 in zip(a, b, np.roll(a, -1), np.roll(b, -1)):
                    ln = np.hypot(u2 - u, v2 - v)
                    if ln < 5: continue
                    t = (np.arange(int(ln / 3)) + .5) / int(ln / 3); Q.append(np.c_[u + (u2 - u) * t, v + (v2 - v) * t]); Nn.append(np.tile(((v2 - v) / ln, -(u2 - u) / ln), (len(t), 1)))
                if Q:      # força da borda da foto na linha do contorno, andando até 5 m para cada lado
                    Q, Nn = np.concatenate(Q), np.concatenate(Nn)
                    if len(Q) > 120: s = np.linspace(0, len(Q) - 1, 120).astype(int); Q, Nn = Q[s], Nn[s]
                    ii, jj = (np.clip(np.round(Q[:, n_]).astype(int)[None] + s_ * anda[:, None], 0, px - 1) for n_, s_ in ((0, 1), (1, -1)))
                    S = np.minimum(sum(np.abs(gx[jj[:, None], ii[None]] * Nn[:, 0] + gy[jj[:, None], ii[None]] * Nn[:, 1]) for gx, gy in G), 30).mean(-1); f += [S[4:7, 4:7].max(), S[3:8, 3:8].max(), S.max(), S.mean()]
                else: f += [0] * 4
                F[k] = [*f, al[int(np.clip(b.mean(), 0, px - 1)), int(np.clip(a.mean(), 0, px - 1))]]
        print("linha", J, flush=True)
    GUARDA.mkdir(parents=True, exist_ok=True); np.save(GUARDA / f"{j0}_{j1}.npy", F)


def nota(D, F):
    g = lambda s: F[:, NOMES.index(s)]
    m = np.maximum(g("borda_media"), .1); dif = np.sqrt(sum((g(c) - g("volta_" + c)) ** 2 for c in "RGB"))
    X = np.c_[g("verde"), g("verde_forte"), g("escuro"), np.minimum(g("borda2"), 20) / 10, np.minimum(g("borda1"), 20) / 10, np.minimum(g("borda2") / m, 3), np.minimum(g("borda1") / np.maximum(g("borda_max"), .1), 1),
              np.minimum(dif, 80) / 40, g("volta_verde"), (g("dR") + g("dG") + g("dB")) / 120, (.3 * g("R") + .59 * g("G") + .11 * g("B")) / 128, np.log(np.maximum(D["area"], 5)) / 3, g("ano"),
              (F[:, 3:6].max(1) - F[:, 3:6].min(1)) / np.maximum(F[:, 3:6].max(1), 1), g("textura") / 20]
    luz, da = F[:, 3:6] @ np.array([.3, .59, .11]), F[:, 10:13]      # telhado contra a volta: luz e vermelho sobre verde
    X = np.c_[X, (luz - da @ np.array([.3, .59, .11])) / 40, (g("R") - g("G") - da[:, 0] + da[:, 1]) / 20, (g("R") - g("G")) / 20, (g("B") - g("G")) / 20, X[:, 3] * (D["area"] < 40), X[:, 0] - X[:, 8]]
    return np.nan_to_num(X)


def decide():
    from scipy.spatial import cKDTree
    D = predios(); F = np.full((D["N"], len(NOMES)), np.nan, np.float32)
    for f in GUARDA.glob("*.npy"): q = np.load(f); ok = ~np.isnan(q[:, 0]); F[ok] = q[ok]
    X = nota(D, F); p = 1 / (1 + np.exp(-(X @ np.array(COEF) + CORTE0))); tem = ~np.isnan(F[:, 0]) & (D["area"] >= 3); em22 = F[:, -1] > .5
    ruim = tem & D["viu12"] & (p > CORTE); ruim[list(PINTA)] = True; ruim[list(MANTEM)] = False
    novo = D["livre"] & ~D["viu12"]; visto = novo & tem & em22 & (p < .15); foto = np.zeros(D["N"], bool); foto[list(FOTO22)] = True; foto &= novo; pinta = (ruim & D["livre"] | novo) & ~foto      # visto: já era pintado, mas a de 2022 mostra o material
    # mistura da vizinhança: cor média dos telhados que a foto mostra bem, os 40 mais próximos
    bom = np.where(tem & D["livre"] & (D["viu12"] | em22) & (p < .15) & (D["area"] > 25))[0]; rgb = F[:, 3:6]; mx, mn = rgb.max(1), rgb.min(1); s = (mx - mn) / np.maximum(mx, 1)
    h = np.degrees(np.arctan2(np.sqrt(3) * (rgb[:, 1] - rgb[:, 2]), 2 * rgb[:, 0] - rgb[:, 1] - rgb[:, 2])); L = rgb @ np.array([.3, .59, .11])
    tipo = np.where((s >= .20) & (h > -20) & (h < 38) & (mx > 64), 0, np.where((L > 175) & (s < .2), 2, 1))      # barro, cinza, claro
    _, viz = cKDTree(D["c"][bom]).query(D["c"], 40); mist = np.stack([(tipo[bom][viz] == t).mean(1) for t in range(3)], 1)
    sai = {k: [] for k in TETOS}
    for k in np.where(pinta)[0]:
        r = random.Random(int(k) * 7919 + 2012); a, alt, aguas = D["area"][k], D["alt"][k], D["tel"][k] == 1; b, c, l = mist[k]; u = r.random()
        if visto[k] and a >= 25: t = ("barro", "fibrocimento", "metalico")[tipo[k]] if alt <= 12 or tipo[k] == 0 else "laje"
        elif a >= 500 or a >= 280 and alt < 9 and not aguas: t = "metalico" if u < .75 else "fibrocimento"      # galpão
        elif alt > 12 and not aguas: t = "laje"                                                               # prédio
        elif a < 25: t = "barro" if u < b * .5 else "fibrocimento" if u < .85 else "metalico"                 # rancho, garagem
        else: t = "barro" if u < b else "fibrocimento" if u < b + c else "metalico" if aguas or r.random() < .5 else "laje"
        sai[t].append(int(k))
    sai["foto22"] = np.where(foto)[0].tolist()
    f = AQUI / "telhados_pintados.json"; print({k: len(v) for k, v in sai.items()}, "| trocou foto por tinta:", int((ruim & D["livre"]).sum()), "| já eram tinta:", int(novo.sum()), "| destes, material visto em 2022:", int(visto.sum()))
    f.write_text("{\n" + ",\n".join([json.dumps("_") + ": " + json.dumps("índices no predios.bin, como diferenças; feito por telhados_pintados.py", ensure_ascii=False)] + [f'"{k}": ' + json.dumps(np.diff(v, prepend=0).tolist(), separators=(",", ":")) for k, v in sai.items()]) + "\n}\n", encoding="utf-8", newline="\n")
    return D, F, p, ruim, visto


if __name__ == "__main__":
    if sys.argv[1] == "mede": mede(int(sys.argv[2]), int(sys.argv[3]))
    else: decide()
