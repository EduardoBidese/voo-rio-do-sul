"""Contornos genéricos recortados pela borda da calçada, conferidos na ortofoto de 2022 (só referência). Rodar depois de `exportar.py predios`;
repetível: grava coordenadas absolutas nos vértices do site/dados/predios.bin, sem mudar a ordem nem a quantidade. Também grava, nos 3 bits de cima
do byte de marcas, o telhado pintado de quem a foto não mostra (telhados_pintados.json, feito por telhados_pintados.py; 0 = como antes).
  python -X utf8 _scripts/predios_ajustes.py"""
import gzip, json
from pathlib import Path
import numpy as np

# índice no predios.bin: {vértice: (x, y)}
AJUSTES = {12467: {0: (499.7, -977.6), 3: (540.3, -975.6)},                                     # prédio que avançava na rua
           4644: {0: (256.8, -2251.6), 1: (257.0, -2248.8), 2: (252.2, -2248.4), 3: (252.0, -2251.4)}}      # guarita, 3 m ao norte

# bolsões em que o levantamento inteiro está fora do telhado, todos os vizinhos para o mesmo lado (conferido na ortofoto, contorno contra telhado):
# (retângulo do centro dos prédios: x0, y0, x1, y1), quanto andar em x e em y, (índice, x, y do primeiro vértice de um deles antes de andar)
BOLSOES = [
    ((-3000, -3620, -2700, -3230), 0, 4.4, (20, -2832.4, -3284.6)),
    ((-3345, -3400, -3250, -3250), 0.4, 3.0, (100, -3330.6, -3274.2)),
    ((-3120, 1440, -2600, 1800), 0.6, 4.4, (22849, -3041.0, 1601.0)),
    ((-3520, 60, -2900, 520), 0, 4.2, (15399, -3170.2, 382.2)),
    ((-2900, 60, -2560, 620), 0.4, 4.6, (15454, -2818.0, 347.6))]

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
