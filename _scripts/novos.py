"""Gera site/novos_dados.js: os prédios dos loteamentos e galpões novos (levantamento de 2012 não os viu) que site/novos.js modela.
    python -X utf8 _scripts/novos.py
Entra o que é genérico hoje: contorno e alturas do próprio predios.bin (Overture/OSM, Google Open Buildings), sem o que alguma zona já
substitui. Os grupos estão em _scripts/novos_grupos.json (caixa de cada um e ordem de visibilidade); as ruas vêm da malha do site."""
import gzip, json, re
from pathlib import Path
import numpy as np

AQUI = Path(__file__).resolve().parent
SITE = AQUI.parent / "site"

b = gzip.decompress((SITE / "dados/predios.bin").read_bytes()); N, T = map(int, np.frombuffer(b, np.uint32, 2))
nn = np.frombuffer(b, np.uint8, N, 8 + N)
def le(o, m):
    a = np.frombuffer(b, np.uint8, m, o).astype(np.int64); c = np.frombuffer(b, np.uint8, m, o + m); return np.cumsum((a << 8) | c) & 65535
base, alt = le(8 + 4 * N, N), le(8 + 6 * N, N); o = 8 + 8 * N; px, py = (le(o, T) - 32768) / 5, (le(o + 2 * T, T) - 32768) / 5
off = np.r_[0, np.cumsum(nn.astype(int))]
def anel(i): return [(float(px[k]), float(py[k])) for k in range(off[i], off[i + 1])]
def area(r): return abs(sum(a[0] * c[1] - a[1] * c[0] for a, c in zip(r, r[1:] + r[:1]))) / 2
def dentro(r, x, y):
    d = False
    for (ax, ay), (bx, by) in zip(r, r[-1:] + r[:-1]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: d = not d
    return d

Z = json.loads((SITE / "dados/zonas.json").read_text(encoding="utf-8"))
tirado = set()
for z in Z["z"]:
    if z["m"] == "novos": continue
    k = 0
    for d in z["g"]: k += d; tirado.add(k)
SAI = json.loads(re.search(r"const SAI = (\[\[.*?\]\]);", (SITE / "app.js").read_text(encoding="utf-8")).group(1))

vias = []
ind = json.loads((SITE / "dados/malha/indice.json").read_text(encoding="utf-8")); ind = ind if isinstance(ind, list) else ind.get("b", ind.get("blocos"))
for n in ind:
    i, j = map(int, n.split("_"))
    for t, w, piso, mao, f, *c in json.loads((SITE / f"dados/malha/{n}.json").read_text(encoding="utf-8"))["v"]:
        p = [(i * 400 + c[m] / 10, j * 400 + c[m + 1] / 10) for m in range(0, len(c), 2)]
        vias += [(a, d, w / 10) for a, d in zip(p, p[1:])]

cx = np.array([px[off[i]:off[i + 1]].mean() if nn[i] else 1e9 for i in range(N)]); cy = np.array([py[off[i]:off[i + 1]].mean() if nn[i] else 1e9 for i in range(N)])
lista, usados = [], set()
for g in json.loads((AQUI / "novos_grupos.json").read_text(encoding="utf-8")):
    ids = []
    for i in g["ids"]:
        r = anel(i)
        if i in tirado or i in usados or len(r) < 3 or area(r) < 12 or any(dentro(r, *f) for f in SAI): continue
        ids.append(i); usados.add(i)
    pts = np.array([p for i in ids for p in anel(i)]); x0, y0 = pts.min(0) - 25; x1, y1 = pts.max(0) + 25
    ruas = [[round(a[0], 1), round(a[1], 1), round(d[0], 1), round(d[1], 1), w] for a, d, w in vias
            if max(a[0], d[0]) > x0 and min(a[0], d[0]) < x1 and max(a[1], d[1]) > y0 and min(a[1], d[1]) < y1]
    casas = [[i, round(base[i] / 50 - 50, 2), round(base[i] / 50 - 50 + alt[i] / 100, 2)] + [round(v, 1) for p in anel(i) for v in p] for i in ids]
    # os vizinhos que continuam genéricos: muro, árvore, carro e beiral não podem entrar neles
    meus = set(ids); C = np.array([np.mean(anel(i), axis=0) for i in ids]); o = []
    for k in np.flatnonzero((cx > x0) & (cx < x1) & (cy > y0) & (cy < y1)):
        if k not in meus and ((C - (cx[k], cy[k])) ** 2).sum(1).min() < 45 ** 2:
            o.append([round(base[k] / 50 - 50 + alt[k] / 100, 2)] + [round(v, 1) for p in anel(k) for v in p])
    lista.append({"g": g["g"], "p": casas, "o": o, "r": ruas})

(SITE / "novos_dados.js").write_text("// gerado por _scripts/novos.py: por grupo, p = [índice no predios.bin, base, topo, x, y, …] o = vizinhos genéricos [topo, x, y, …] e r = ruas [x0, y0, x1, y1, largura]\n"
    "export const DADOS = [\n" + ",\n".join(json.dumps(q, separators=(",", ":")) for q in lista) + "\n];\n", encoding="utf-8")
print(len(lista), "grupos,", sum(len(q["p"]) for q in lista), "prédios")
