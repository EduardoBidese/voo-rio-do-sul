"""Contornos genéricos recortados pela borda da calçada, conferidos na ortofoto de 2022 (só referência). Rodar depois de `exportar.py predios`;
repetível: grava coordenadas absolutas nos vértices do site/dados/predios.bin, sem mudar a ordem nem a quantidade. Também grava, nos 3 bits de cima
do byte de marcas, o telhado pintado de quem a foto não mostra (telhados_pintados.json, feito por telhados_pintados.py; 0 = como antes).
  python -X utf8 _scripts/predios_ajustes.py"""
import gzip, json
from pathlib import Path
import numpy as np

# índice no predios.bin: {vértice: (x, y)}
AJUSTES = {12467: {0: (499.4, -978.2), 1: (500.6, -994.4), 2: (541.0, -992.0), 3: (540.4, -976.2)},      # avançava na Rua 15 de Abril; no telhado da ortofoto
           12468: {0: (502.8, -966.4), 1: (502.6, -962.4), 2: (499.2, -962.6), 3: (499.4, -966.6)},      # os oito seguintes: o mesmo contorno do z01.js, no telhado da ortofoto de 2022
           12469: {0: (491.6, -977.6), 1: (492.6, -994.8), 2: (499.8, -994.4), 3: (498.8, -977.2)},      # este é menor do que o levantamento diz
           12473: {0: (504.4, -951.4), 1: (493.2, -952.0), 2: (493.6, -957.8), 3: (500.4, -957.4), 4: (500.4, -962.4), 5: (504.8, -962.2)},
           12480: {0: (516.8, -934.0), 1: (516.4, -925.4), 2: (510.6, -925.6), 3: (511.0, -934.2)},
           12481: {0: (513.6, -939.0), 1: (501.6, -939.8), 2: (502.0, -945.2), 3: (510.8, -944.6), 4: (511.2, -946.0), 5: (514.0, -945.8)},
           12482: {0: (515.6, -954.0), 1: (516.0, -949.8), 2: (512.8, -949.4), 3: (512.0, -953.6)},
           12483: {0: (517.4, -966.4), 1: (517.0, -957.6), 2: (512.0, -958.0), 3: (511.8, -954.8), 4: (504.6, -955.2), 5: (505.2, -967.2)},
           12484: {0: (517.6, -965.6), 1: (546.0, -964.4), 2: (545.2, -945.2), 3: (516.8, -946.4)},
           321: {0: (-2204.4, -3268.0), 1: (-2205.4, -3241.0)},                                  # avançava na calçada
           18941: {0: (2793.8, -118.8), 1: (2794.2, -110.2), 2: (2776.6, -109.4), 3: (2776.4, -118.0)},      # Rua Vitório Beling: 2,6 m ao norte, só os da beira da rua
           18942: {0: (2794.4, -119.4), 1: (2799.6, -119.4), 2: (2799.8, -110.8), 3: (2794.6, -110.6)},
           19818: {0: (2813.2, -118.4), 1: (2813.6, -110.6), 2: (2809.0, -110.4), 3: (2808.6, -118.0)},
           19839: {1: (2800.4, -115.2), 2: (2808.8, -115.4)},
           20446: {0: (-1250.2, 515.9), 1: (-1248.8, 534.1), 2: (-1262.8, 535.1), 3: (-1264.0, 516.7)},      # Estrada Boa Esperança
           20445: {0: (-1274.6, 520.0), 1: (-1272.6, 537.4), 2: (-1280.6, 538.4), 3: (-1282.6, 521.0)},
           20459: {0: (-1238.2, 530.0), 1: (-1246.4, 530.8), 2: (-1247.8, 518.0), 3: (-1239.6, 517.2)},
           4644: {0: (256.8, -2251.6), 1: (257.0, -2248.8), 2: (252.2, -2248.4), 3: (252.0, -2251.4)}}      # guarita, 3 m ao norte

# bolsões em que o levantamento inteiro está fora do telhado, todos os vizinhos para o mesmo lado (conferido na ortofoto, contorno contra telhado):
# (retângulo do centro dos prédios: x0, y0, x1, y1), quanto andar em x e em y, (índice, x, y do primeiro vértice de um deles antes de andar)
BOLSOES = [
    ((-3000, -3620, -2700, -3230), 0, 4.4, (20, -2832.4, -3284.6)),
    ((-3345, -3400, -3250, -3250), 0.4, 3.0, (100, -3330.6, -3274.2)),
    ((-3120, 1440, -2600, 1800), 0.6, 4.4, (22849, -3041.0, 1601.0)),
    ((-3520, 60, -2900, 520), 0, 4.2, (15399, -3170.2, 382.2)),
    ((-2900, 60, -2560, 620), 0.4, 4.6, (15454, -2818.0, 347.6)),
    ((-1300, -2680, -1130, -2490), 0, 2.3, (3499, -1238.2, -2645.2)),
    ((-1545, 905, -1400, 965), -0.5, 4.7, (20521, -1464.0, 951.8)),
    ((-1650, 905, -1585, 965), -0.9, 2.6, (20640, -1621.4, 932.6)),
    ((-1650, 690, -1400, 905), -0.9, 2.6, (20334, -1619.8, 704.8))]

# bolsões em que o quanto varia de um lado para o outro ou só parte dos prédios está fora: prédio a prédio, medido contra o telhado junto com os vizinhos
# ((índice, x, y do primeiro vértice de um deles antes de andar), {(quanto em x, quanto em y): índices no predios.bin})
ANDAM = [
    # telhados do bolsão a oeste do Budag e da margem da estação: o genérico que fica por baixo do prédio detalhado anda junto com ele
    ((3689, -1161.6, -2680.0), {(0, 2.4): [11633, 11653, 11654, 11655, 11657, 11658, 11660, 11661, 11666, 11667, 11874, 12031, 12042, 12044, 12082, 12381, 16888, 16889, 16901],
        (0, 3): [11630, 11631, 11634, 11659, 11825, 11826, 11851, 11878, 11879, 12018, 12043, 12243, 12245, 12247, 12251, 12253],
        (-0.4, 3.6): [11608, 11612, 11614, 11625, 11627, 11628, 11629, 11682, 11684, 11689, 11840, 11841, 11842, 11843, 11861],
        (-0.4, 2.4): [11605, 11632, 11846, 12037, 12038, 12040, 12041, 12050, 12052, 16905],
        (0, 2): [12013, 12032, 12033, 12034, 12035, 12078, 12080, 12081, 16906, 16909],
        (-0.4, 3): [11606, 11607, 11637, 11845, 11847, 11850, 12039, 12244, 12248],
        (1, 3): [11642, 11831, 11833, 11834, 12157, 12158],
        (0.4, 4.4): [11664, 11665, 11671, 11673, 11839, 17217],
        (0.4, 4): [4947, 11870, 11871, 12377, 16895],
        (0.4, 2): [12380, 16893, 16896, 16897, 17212],
        (0, 1.8): [16891, 16894, 16898, 16899, 16908],
        (-1, 3): [11609, 11683, 11875, 11876],
        (-0.4, 4.4): [11616, 11617, 12054, 12055],
        (0, 3.6): [11636, 12036, 12254, 12256],
        (-0.4, 5): [11680, 11681, 11828, 11829],
        (1, 2): [11995, 11996, 11997, 16892],
        (-1, 3.8): [11615, 11621, 11622],
        (-0.4, 4): [11618, 11679, 11688],
        (-1, 4): [11624, 11691, 11692],
        (0.4, 3.6): [11635, 11869, 12385],
        (0.4, 2.4): [11656, 11865, 16900],
        (-0.4, 2): [11662, 12010, 12011],
        (0, 2.8): [12014, 12015, 12016],
        (-1, 2.2): [12047, 12048, 12049],
        (0.4, 2.6): [12255, 17207, 17208],
        (0.6, 3.4): [12379, 12382, 12384],
        (0, 4): [4824, 4825],
        (-1, 3.6): [11623, 11626],
        (0, 1.6): [11643, 11644],
        (-0.4, 3.8): [11685, 11686],
        (0.8, 3.6): [11830, 12076],
        (0.4, 3): [11832, 12017],
        (-0.4, 3.4): [11848, 11849],
        (-1.6, 5): [11854, 12057],
        (0.4, 1.6): [12027, 12028],
        (-0.2, 2.4): [12029, 12030],
        (-0.8, 3.2): [12045, 12046],
        (-0.4, 3.2): [12241, 12242],
        (0, 3.2): [12246, 12257],
        (0, 2.6): [12250, 12252],
        (-0.8, 2.8): [16902, 16903],
        (-0.4, 1.8): [3689],
        (0, 1): [11613],
        (1, 2.4): [11640],
        (-1, 4.4): [11687],
        (0.4, 4.6): [11827],
        (0.8, 3): [11844],
        (-0.4, 6): [11852],
        (0, 6): [11853],
        (-1.2, 5.2): [11855],
        (-1, 5.4): [11856],
        (-1.6, 3): [11863],
        (0, 4.4): [11877],
        (-1, 2.4): [12051],
        (1, 3.6): [12378],
        (1.2, 3.4): [12383],
        (-1, 2): [16907],
        (-1.2, -2): [17206],
        (5, 1.2): [17215],
        (0, 5): [17216],
        (1.2, 4.4): [17218],
        (4, -3.4): [17219]}),
    # mais seis bolsões, medidos vizinho a vizinho
    ((678, -1216.0, -2837.2), {(-0.4, 3): [1262, 1625, 1626, 3474, 3516, 3667, 3696, 3697, 3698, 3744, 3770, 3773, 3774, 3775, 3776, 4322, 4323, 4340, 4354, 4358, 21961],
        (-1, 3.6): [1251, 1259, 1260, 1261, 1267, 1268, 1269, 1274, 1276, 1294, 1295, 3668, 3715, 3739, 3781, 4939, 21958, 21963, 21965, 21966],
        (-1, 3): [686, 1265, 1266, 3691, 3692, 3701, 3702, 3703, 3704, 3705, 3706, 3707, 3708, 3709, 3712, 3716, 3740, 3742, 3743],
        (-0.4, 3.6): [1460, 1627, 3491, 3669, 3713, 3714, 4342, 4962, 21956, 21957, 21960, 21962, 21967, 21968],
        (-0.4, 2): [680, 683, 1629, 1634, 3483, 3484, 4930, 4931, 4933, 4934, 4940, 4963],
        (0, 2): [678, 1630, 3485, 3493, 3494, 3495, 3496, 3497, 3498],
        (0, 3): [3471, 3745, 3772, 3777, 4343, 4819, 4928, 21964, 21976],
        (0, 2.4): [1631, 1635, 3473, 3489, 3490, 4348, 4820, 21975],
        (-2.6, 5.8): [1218, 1219, 1220, 1231, 1232, 1234, 3710],
        (-0.4, 4): [1275, 1616, 1617, 1620, 1633, 3492, 3695],
        (-0.4, 2.4): [1624, 1632, 3700, 3717, 4347, 4875, 4932],
        (0, 4): [3765, 3780, 4360, 4363, 4811, 4818, 4823],
        (-1, 2.2): [725, 729, 730, 731, 732, 733],
        (-3, 5.6): [1229, 1230, 1235, 1236, 1237, 1238],
        (-0.8, 3.2): [1273, 1277, 3699, 3718, 3719, 3721],
        (0, 3.6): [3766, 3771, 3778, 3779, 21943, 21959],
        (0.4, 4): [4359, 4817, 4946, 4948, 21946, 21950],
        (-1, 3.4): [1296, 1297, 1298, 1299, 1307],
        (-1.6, 3): [1861, 3741, 4357, 4925, 4927],
        (-1.6, 4): [1258, 4921, 4922, 4964],
        (-1, 3.2): [1858, 1860, 3782, 3783],
        (0, 1.6): [3477, 3487, 4935, 4936],
        (-1.6, 2.8): [4350, 4351, 4352, 4353],
        (0.4, 3.6): [21945, 21947, 21948, 21949],
        (-0.4, 2.2): [681, 682, 685],
        (-0.4, 1.8): [702, 726, 3694],
        (-1, 2.4): [727, 1458, 4346],
        (-1.6, 4.4): [1221, 1255, 3711],
        (-1.6, 5): [1222, 1257, 3794],
        (-2, 5.4): [1224, 1225, 1228],
        (-0.4, 6): [1226, 1227, 1249],
        (-3.2, 6): [1240, 1243, 1244],
        (-1.6, 4.2): [1245, 1246, 1256],
        (-3, 6): [1247, 1339, 1342],
        (6, -3.6): [1252, 1253, 1254],
        (0.2, 2.4): [1270, 1271, 1278],
        (0.4, 2.4): [1279, 4362, 21944],
        (-0.4, 4.4): [1312, 1621, 1622],
        (-1.8, 4.2): [1313, 1314, 1315],
        (-1.8, 3.6): [4924, 4926, 4929],
        (-0.2, 2.4): [21977, 21989, 21990],
        (-0.4, 1.6): [684, 699],
        (-1, 2): [728, 1859],
        (-2.4, 5.4): [1223, 1248],
        (-5, 5): [1239, 1241],
        (-1, 4): [1250, 1619],
        (-2, 4): [1272, 4923],
        (-2.4, 6): [1341, 1343],
        (0, 5): [1628, 4341],
        (-1, 2.8): [3550, 3551],
        (-0.8, 3.6): [3690, 3693],
        (0.4, 2): [3747, 3748],
        (-1, 5): [3793, 3795],
        (-2, -0.4): [4334, 4335],
        (-1.6, 2.4): [4349, 4355],
        (0, 3.2): [21941, 21942],
        (-0.6, 3.6): [21969, 21970],
        (2, 3): [688],
        (-2, 5.6): [1233],
        (-3.6, 6): [1242],
        (-4.4, 4.4): [1337],
        (-5, 4.4): [1340],
        (0, 4.4): [1459],
        (1, 2.4): [1608],
        (0.4, -2): [1879],
        (0.4, -1.6): [1880],
        (0.4, 1.6): [3501],
        (-1, 5.6): [3796],
        (-2, 5): [4356],
        (0.4, 3): [4361],
        (1, 3.6): [21951]})]

FICAM = {22864}      # este já estava em cima do telhado

def anda(n, P):
    """desloca os prédios de cada bolsão e os da lista; não repete se já andaram"""
    off = np.r_[0, np.cumsum(n)]; c = np.add.reduceat(P, off[:-1]) / np.asarray(n)[:, None]; feito = 0
    for (x0, y0, x1, y1), dx, dy, (k, x, y) in BOLSOES:
        if abs(P[off[k]][0] - x) + abs(P[off[k]][1] - y) > .5: continue
        for i in np.where((c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 1] > y0) & (c[:, 1] < y1))[0]:
            if int(i) in FICAM: continue
            P[off[i]:off[i + 1]] += (dx, dy); feito += 1
    for (k, x, y), quem in ANDAM:
        if abs(P[off[k]][0] - x) + abs(P[off[k]][1] - y) > .5: continue
        for d, ids in quem.items():
            for i in ids: P[off[i]:off[i + 1]] += d; feito += 1
    return feito

def corrige(n, P, ordem):
    """os mesmos acertos nos contornos do levantamento (foto.npz), para o exportar.py medir as ruas contra o prédio que o site mostra"""
    off = np.r_[0, np.cumsum(n)]; lugar = np.concatenate([np.arange(off[k], off[k + 1]) for k in ordem]); Q = P[lugar]; o_ = np.r_[0, np.cumsum(n[ordem])]      # na ordem do predios.bin
    for k, vs in AJUSTES.items():
        for v, q in vs.items(): Q[o_[k] + v] = q
    anda(n[ordem], Q); P[lugar] = Q
    return P


def chao(P):
    """altura do relevo do site (dados/relevo.bin, malha de 8 m, linha 0 = sul)"""
    b = gzip.decompress((Path(__file__).resolve().parent.parent / "site/dados/relevo.bin").read_bytes()); m = 1301; a = np.frombuffer(b, np.uint8, 2 * m * m).reshape(2, m, m).astype(np.int64)
    Z = (np.cumsum((a[0] << 8) | a[1], axis=1) & 65535) / 50 - 50; x, y = (P[:, 0] + 5200) / 8, (P[:, 1] + 5200) / 8; i, j = np.clip(x.astype(int), 0, m - 2), np.clip(y.astype(int), 0, m - 2); u, v = x - i, y - j
    return (Z[j, i] * (1 - u) + Z[j, i + 1] * u) * (1 - v) + (Z[j + 1, i] * (1 - u) + Z[j + 1, i + 1] * u) * v

TETOS = {"barro": 1, "fibrocimento": 2, "metalico": 3, "laje": 4, "foto22": 5}      # a mesma ordem do app.js (montaPredios)

def tetos(N):
    f = Path(__file__).resolve().parent / "telhados_pintados.json"; t = np.zeros(N, np.uint8)
    if f.exists():
        for k, v in json.loads(f.read_text(encoding="utf-8")).items():
            if k in TETOS: t[np.cumsum(v).astype(int)] = TETOS[k]
    return t

def grava():
    f = Path(__file__).resolve().parent.parent / "site/dados/predios.bin"
    b = gzip.decompress(f.read_bytes()); N, T = map(int, np.frombuffer(b, np.uint32, 2)); n = np.frombuffer(b, np.uint8, N, 8 + N).astype(int); o = 8 + 8 * N; off = np.r_[0, np.cumsum(n)]

    def le(o, T=T):
        a = np.frombuffer(b, np.uint8, T, o).astype(np.int64); c = np.frombuffer(b, np.uint8, T, o + T); return np.cumsum((a << 8) | c) & 65535

    def planos(v):
        d = np.diff(v.astype(np.uint16), prepend=0).astype(np.uint16); return (d >> 8).astype(np.uint8).tobytes() + (d & 255).astype(np.uint8).tobytes()

    assert len(b) == o + 4 * T, "formato do predios.bin mudou"
    px, py = le(o), le(o + 2 * T)
    for k, vs in AJUSTES.items():
        for v, (x, y) in vs.items(): px[off[k] + v] = round(x * 5) + 32768; py[off[k] + v] = round(y * 5) + 32768
    P = np.c_[px - 32768, py - 32768] / 5; antes = P.copy(); base, alt = le(8 + 4 * N, N), le(8 + 6 * N, N)
    if anda(n, P):
        px, py = np.round(P[:, 0] * 5).astype(np.int64) + 32768, np.round(P[:, 1] * 5).astype(np.int64) + 32768
        z0, z1 = chao(antes), chao(P)      # quem andou leva a base para o chão do lugar novo, e o topo sobe ou desce com ele
        for k in np.where(np.add.reduceat(np.abs(P - antes).sum(1), off[:-1]) > .01)[0]:
            v = slice(off[k], off[k + 1]); d, h = z1[v].min() - z0[v].min(), z1[v].mean() - z0[v].mean(); base[k] += round(d * 50); alt[k] += round((h - d) * 100)
    fl = np.frombuffer(b, np.uint8, N, 8 + 2 * N) & 31 | tetos(N) << 5
    novo = b[:8 + 2 * N] + fl.astype(np.uint8).tobytes() + b[8 + 3 * N:8 + 4 * N] + planos(base) + planos(alt) + planos(px) + planos(py)
    if novo != b: f.write_bytes(gzip.compress(novo, 9, mtime=0)); print("predios.bin recortado")
    else: print("predios.bin já estava recortado")


if __name__ == "__main__": grava()
