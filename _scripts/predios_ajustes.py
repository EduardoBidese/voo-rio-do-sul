"""Contornos genéricos recortados pela borda da calçada, conferidos na ortofoto de 2022 (só referência). Rodar depois de `exportar.py predios`;
repetível: grava coordenadas absolutas nos vértices do site/dados/predios.bin, sem mudar a ordem nem a quantidade.
  python -X utf8 _scripts/predios_ajustes.py"""
import gzip
from pathlib import Path
import numpy as np

# índice no predios.bin: {vértice: (x, y)}
AJUSTES = {12467: {0: (499.7, -977.6), 3: (540.3, -975.6)},                                     # prédio que avançava na rua
           4644: {0: (256.8, -2251.6), 1: (257.0, -2248.8), 2: (252.2, -2248.4), 3: (252.0, -2251.4)}}      # guarita, 3 m ao norte

f = Path(__file__).resolve().parent.parent / "site/dados/predios.bin"
b = gzip.decompress(f.read_bytes()); N, T = map(int, np.frombuffer(b, np.uint32, 2)); n = np.frombuffer(b, np.uint8, N, 8 + N).astype(int); o = 8 + 8 * N; off = np.r_[0, np.cumsum(n)]


def le(o):
    a = np.frombuffer(b, np.uint8, T, o).astype(np.int64); c = np.frombuffer(b, np.uint8, T, o + T); return np.cumsum((a << 8) | c) & 65535


def planos(v):
    d = np.diff(v.astype(np.uint16), prepend=0).astype(np.uint16); return (d >> 8).astype(np.uint8).tobytes() + (d & 255).astype(np.uint8).tobytes()


assert len(b) == o + 4 * T, "formato do predios.bin mudou"
px, py = le(o), le(o + 2 * T)
for k, vs in AJUSTES.items():
    for v, (x, y) in vs.items(): px[off[k] + v] = round(x * 5) + 32768; py[off[k] + v] = round(y * 5) + 32768
novo = b[:o] + planos(px) + planos(py)
if novo != b: f.write_bytes(gzip.compress(novo, 9, mtime=0)); print("predios.bin recortado")
else: print("predios.bin já estava recortado")
