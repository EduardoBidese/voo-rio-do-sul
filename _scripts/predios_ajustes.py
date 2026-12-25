"""Contornos genéricos recortados pela borda da calçada, conferidos na ortofoto de 2022 (só referência). Rodar depois de `exportar.py predios`;
repetível: grava coordenadas absolutas nos vértices do site/dados/predios.bin, sem mudar a ordem nem a quantidade. Também grava, nos 3 bits de cima
do byte de marcas, o telhado pintado de quem a foto não mostra (telhados_pintados.json, feito por telhados_pintados.py; 0 = como antes).
  python -X utf8 _scripts/predios_ajustes.py"""
import gzip, json
from pathlib import Path
import numpy as np

# índice no predios.bin: {vértice: (x, y)}
AJUSTES = {12467: {0: (499.4, -978.2), 1: (500.6, -994.4), 2: (541.0, -992.0), 3: (540.4, -976.2)},      # avançava na Rua 15 de Abril; no telhado da ortofoto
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

FICAM = {22864}      # este já estava em cima do telhado

def anda(n, P):
    """desloca os prédios de cada bolsão; não repete se já andaram"""
    off = np.r_[0, np.cumsum(n)]; c = np.add.reduceat(P, off[:-1]) / np.asarray(n)[:, None]; feito = 0
    for (x0, y0, x1, y1), dx, dy, (k, x, y) in BOLSOES:
        if abs(P[off[k]][0] - x) + abs(P[off[k]][1] - y) > .5: continue
        for i in np.where((c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 1] > y0) & (c[:, 1] < y1))[0]:
            if int(i) in FICAM: continue
            P[off[i]:off[i + 1]] += (dx, dy); feito += 1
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

TETOS = {"barro": 1, "fibrocimento": 2, "metalico": 3, "laje": 4}      # a mesma ordem do app.js (montaPredios)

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
