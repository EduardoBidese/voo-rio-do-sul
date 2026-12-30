"""Acabamento da BR-470: defensa metálica, placas genéricas, marcos de quilômetro e zebrado dos entroncamentos -> site/dados/br.json.
  python -X utf8 _scripts/br.py          rodar depois de `exportar.py vias malha` (lê os blocos da malha, o relevo e a máscara de água)
  python -X utf8 _scripts/br.py --check  diz se o br.json está em dia e se alguma peça ficou sobre o asfalto
Quilômetros e velocidade: OpenStreetMap (ODbL), em _scripts/br_osm.json. Onde há defensa (barranco, rio, curva fechada), o lugar das placas e
o zebrado são regras deste script: ILUSTRATIVOS. site/br.js desenha; o mato, o acostamento e a sarjeta saem lá, sem dado."""
import glob, gzip, json, math, os, sys
from pathlib import Path
import numpy as np
from PIL import Image
RAIZ = Path(__file__).parent.parent; D = RAIZ / "site" / "dados"; R = 5200
TUNEL = (-95, -204, 110)      # a área do túnel do Fundo Canoas fica de fora (igual em site/br.js)

def segmentos():
    S = []
    for f in sorted(glob.glob(str(D / "malha" / "*.json"))):
        n = os.path.basename(f)[:-5]
        if n in ("indice", "sem_arvore"): continue
        gx, gy = map(int, n.split("_"))
        for t, w, piso, mao, fl, *c in json.load(open(f, encoding="utf8"))["v"]:
            p = [(gx * 400 + c[i] / 10, gy * 400 + c[i + 1] / 10) for i in range(0, len(c), 2)]
            for a, b in zip(p, p[1:]):
                if int((a[0] + b[0]) / 2 // 400) == gx and int((a[1] + b[1]) / 2 // 400) == gy and math.dist(a, b) > .05:
                    S.append(dict(t=t, w=w / 10, mao=mao, ar=fl & 1, a=a, b=b))
    return S
S = segmentos()
CEL = {}
for s in S:
    for i in range(int((min(s["a"][0], s["b"][0]) - 20) // 40), int((max(s["a"][0], s["b"][0]) + 20) // 40) + 1):
        for j in range(int((min(s["a"][1], s["b"][1]) - 20) // 40), int((max(s["a"][1], s["b"][1]) + 20) // 40) + 1): CEL.setdefault((i, j), []).append(s)

def dseg(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.dist(p, (a[0] + dx * t, a[1] + dy * t))
def folga(p, serve=lambda s: True):
    """distância até a beira da pista mais próxima (negativa = em cima dela)"""
    return min((dseg(p, s["a"], s["b"]) - s["w"] / 2 for s in CEL.get((int(p[0] // 40), int(p[1] // 40)), ()) if serve(s)), default=99)

b = gzip.decompress((D / "relevo.bin").read_bytes()); n = 1301 * 1301
Z = (np.cumsum((np.frombuffer(b, np.uint8, n).astype(np.uint32).reshape(1301, 1301) << 8) | np.frombuffer(b, np.uint8, n, n).reshape(1301, 1301), axis=1) & 65535) / 50 - 50
def chao(p):
    a, c = (min(max((v + R) / 8, 0), 1299.999) for v in p); i, j = int(a), int(c); f, g = a - i, c - j
    return (Z[j, i] * (1 - f) + Z[j, i + 1] * f) * (1 - g) + (Z[j + 1, i] * (1 - f) + Z[j + 1, i + 1] * f) * g
AGUA = np.array(Image.open(D / "agua.webp").convert("L"))
def rio(p):
    k = AGUA.shape[1] / (2 * R); i, j = int((p[0] + R) * k), int((R - p[1]) * k); return 0 <= i < AGUA.shape[1] and 0 <= j < AGUA.shape[0] and AGUA[j, i] > 140
fora = lambda p: math.dist(p, TUNEL[:2]) < TUNEL[2] or abs(p[0]) > 4900 or abs(p[1]) > 4900

# ---------- as correntes: trechos da rodovia emendados ponta a ponta ----------
def correntes():
    tr = [s for s in S if s["t"] == 0]; k = lambda p: (round(p[0], 1), round(p[1], 1)); pontas = {}
    for i, s in enumerate(tr):
        for e in ("a", "b"): pontas.setdefault(k(s[e]), []).append(i)
    usado = set(); saida = []
    for i0 in range(len(tr)):
        if i0 in usado: continue
        usado.add(i0); L = [tr[i0]["a"], tr[i0]["b"]]; W = [tr[i0]]
        for vez in (1, 2):
            while True:
                u = (L[-1][0] - L[-2][0], L[-1][1] - L[-2][1]); melhor = None
                for i in pontas.get(k(L[-1]), ()):
                    if i in usado: continue
                    s = tr[i]; q = s["b"] if k(s["a"]) == k(L[-1]) else s["a"]; v = (q[0] - L[-1][0], q[1] - L[-1][1])
                    c = (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v) or 1)
                    if c > .7 and (not melhor or c > melhor[0]): melhor = (c, i, q)
                if not melhor: break
                usado.add(melhor[1]); L.append(melhor[2]); W.append(tr[melhor[1]])
            L.reverse()
        saida.append((L, W))
    return saida

class Linha:
    def __init__(o, p, W):
        o.p = p; o.W = W; o.L = [0]
        for a, c in zip(p, p[1:]): o.L.append(o.L[-1] + math.dist(a, c))
        o.total = o.L[-1]
    def em(o, s):
        s = max(0, min(o.total, s)); i = max(1, min(len(o.p) - 1, int(np.searchsorted(o.L, s))))
        a, c = o.p[i - 1], o.p[i]; l = o.L[i] - o.L[i - 1] or 1; t = (s - o.L[i - 1]) / l
        return (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t), ((c[0] - a[0]) / l, (c[1] - a[1]) / l)
    def lado(o, s, v):
        """ponto a v metros para a esquerda"""
        p, _ = o.em(s); a, _ = o.em(s - 3); c, _ = o.em(s + 3); l = math.dist(a, c) or 1
        return (p[0] - (c[1] - a[1]) / l * v, p[1] + (c[0] - a[0]) / l * v)
    def meia(o, s):
        p, _ = o.em(s); return min(o.W, key=lambda w: dseg(p, w["a"], w["b"]))
    def raio(o, s):
        (_, u), (_, v) = o.em(s - 20), o.em(s + 20); g = math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])
        return (40 / abs(g) if abs(g) > 1e-3 else 1e9), (1 if g > 0 else -1)      # +1 = vira à esquerda

def gera():
    L = [Linha(p, W) for p, W in correntes()]; L = [l for l in L if l.total > 30]
    osm = json.load(open(Path(__file__).with_name("br_osm.json"), encoding="utf8"))
    defensas, sinais, zebra = [], [], []
    # defensa: de 4 em 4 m, dos dois lados
    for l in L:
        for lado in (1, -1):
            n = int(l.total // 4); marca = []; pts = []
            for i in range(n + 1):
                s = i * l.total / n if n else 0; w = l.meia(s); meio = w["w"] / 2
                q = l.lado(s, lado * (meio + 1.0)); pts.append(q)
                z = chao(l.em(s)[0])
                quer = any(z - chao(l.lado(s, lado * (meio + d))) > k for d, k in ((5, 1.3), (9, 2.6))) or any(rio(l.lado(s, lado * (meio + d))) for d in (4, 9, 14))
                r, sent = l.raio(s); quer |= r < 140 and sent == -lado      # lado de fora da curva fechada
                marca.append(bool(quer) and not w["ar"] and not fora(q) and folga(q) > .75 and folga(l.lado(s, lado * (meio + 2.5)), lambda o: o["t"] not in (0,)) > 1.2)
            for i in range(1, n):      # um vão de um passo não interrompe a defensa
                if not marca[i] and marca[i - 1] and marca[i + 1] and folga(pts[i]) > .75 and not fora(pts[i]): marca[i] = True
            ini = None
            for i, m in enumerate(marca + [False]):
                if m and ini is None: ini = i
                if not m and ini is not None:
                    if i - ini >= 5: defensas.append([round(v, 1) for q in pts[ini:i] for v in q])
                    ini = None
    # placas: à direita de quem vai, viradas para quem chega
    postas = []
    def placa(l, s, sentido, tipo, arg="", longe=60, dv=1.9):
        s0 = s
        for d in (0, 8, -8, 16, -16, 24, -24, 36, -36):
            s = s0 + d
            if not 2 < s < l.total - 2: continue
            w = l.meia(s); q = l.lado(s, -sentido * (w["w"] / 2 + dv)); _, u = l.em(s)
            if w["ar"] or fora(q) or folga(q) < 1.1 or rio(q) or any(math.dist(q, p[0]) < (longe if p[1] == tipo else 22) for p in postas): continue
            postas.append((q, tipo)); g = math.degrees(math.atan2(u[1] * sentido, u[0] * sentido)) % 360
            sinais.append([round(q[0], 1), round(q[1], 1), round(g), tipo, arg]); return True
        return False
    perto = lambda p: min(((l, s) for l in L for s in [min(np.arange(0, l.total + 3, 3), key=lambda s: math.dist(l.em(s)[0], p))]), key=lambda v: math.dist(v[0].em(v[1])[0], p))
    for x, y, km in osm["km"]:
        l, s = perto((x, y))
        if math.dist(l.em(s)[0], (x, y)) < 40:
            for sentido in (1, -1): placa(l, s, sentido, "km", str(km), dv=1.6)
    for l in L:
        for sentido in (1, -1):
            if any(w["mao"] for w in l.W) and sentido < 0: continue      # mão única: só no sentido dela
            s = 120 if sentido > 0 else l.total - 120
            while 0 < s < l.total:
                p, u = l.em(s); v = min((math.dist(p, (x, y)), k) for x, y, k in osm["vel"])
                placa(l, s, sentido, "vel", str(v[1]), 500)
                s += sentido * 850
            # curva fechada: aviso 70 m antes
            s = 0 if sentido > 0 else l.total; ultima = -1e9
            while 0 <= s <= l.total:
                r, g = l.raio(s)
                if r < 170 and abs(s - ultima) > 300: ultima = s; placa(l, s - sentido * 70, sentido, "curva", "e" if g * sentido > 0 else "d", 180)
                s += sentido * 20
            # destino e rodovia: uma vez a cada ~1,3 km
            s = 300 if sentido > 0 else l.total - 300
            while 0 < s < l.total:
                _, u = l.em(s); leste = u[0] * sentido > 0; p, _ = l.em(s)
                placa(l, s, sentido, "destino", ("Blumenau" if leste else "Pouso Redondo") + ("|Centro" if abs(p[0] - 600) > 1200 else ""), 700, 3.2)
                placa(l, s + sentido * 420, sentido, "br", "470", 600)
                s += sentido * 1300
    # zebrado: onde uma alça sai da rodovia (ou entra), entre a faixa da rodovia e a da alça
    nos = {(round(s[e][0], 1), round(s[e][1], 1)) for s in S if s["t"] == 0 for e in ("a", "b")}
    liga = {}
    for s in S:
        if s["t"] == 10:
            for e, o in (("a", "b"), ("b", "a")): liga.setdefault((round(s[e][0], 1), round(s[e][1], 1)), []).append((s, o))
    for no in sorted(nos & set(liga)):
        for s, o in liga[no]:
            p = [no, s[o]]; vistos = {id(s)}
            while sum(math.dist(a, c) for a, c in zip(p, p[1:])) < 70:
                prox = [(t, e2) for t, e2 in liga.get((round(p[-1][0], 1), round(p[-1][1], 1)), []) if id(t) not in vistos]
                if len(prox) != 1: break
                vistos.add(id(prox[0][0])); p.append(prox[0][0][prox[0][1]])
            a = Linha(p, [s]); d = 3.0; riscos = []
            while d < a.total:
                q, u = a.em(d); br = [t for t in CEL.get((int(q[0] // 40), int(q[1] // 40)), ()) if t["t"] == 0]; d += 3.2
                if not br or fora(q): continue
                t = min(br, key=lambda t: dseg(q, t["a"], t["b"])); dx, dy = t["b"][0] - t["a"][0], t["b"][1] - t["a"][1]; lt = math.hypot(dx, dy); dx, dy = dx / lt, dy / lt
                if abs(dx * u[0] + dy * u[1]) < .7: continue      # só onde as duas vão quase juntas
                f = (q[0] - t["a"][0]) * dx + (q[1] - t["a"][1]) * dy; h = (t["a"][0] + dx * f, t["a"][1] + dy * f); g = math.dist(q, h)
                vao = g - 3.75 - (s["w"] / 2 - .45)
                if not .5 < vao < 4.5: continue
                nx, ny = (q[0] - h[0]) / g, (q[1] - h[1]) / g
                A = (h[0] + nx * 3.85, h[1] + ny * 3.85); B = (q[0] - nx * (s["w"] / 2 - .55) + u[0] * 1.6, q[1] - ny * (s["w"] / 2 - .55) + u[1] * 1.6)
                riscos.append([round(v, 1) for v in (*A, *B)])
            meio = lambda z: ((z[0] + z[2]) / 2, (z[1] + z[3]) / 2)      # área zebrada tem ao menos três riscos, e um conjunto não cruza o outro
            if len(riscos) >= 3 and not any(math.dist(meio(r), meio(z)) < 4 for r in riscos for z in zebra): zebra += riscos
    return dict(_="Feito por _scripts/br.py; não editar. Quilômetros e velocidades: OpenStreetMap (ODbL).", defensas=defensas, sinais=sinais, zebra=zebra), L

def sobre(J):
    e = []
    for d in J["defensas"]:
        p = list(zip(d[::2], d[1::2]))
        for a, c in zip(p, p[1:]):
            for k in range(9):
                q = (a[0] + (c[0] - a[0]) * k / 8, a[1] + (c[1] - a[1]) * k / 8)
                if folga(q) < .25: e.append(("defensa", q))
    e += [("placa", (s[0], s[1])) for s in J["sinais"] if folga((s[0], s[1])) < .9]
    return e

J, L = gera(); txt = json.dumps(J, ensure_ascii=False, separators=(",", ":"))
erros = sobre(J)
km = sum(math.dist(s["a"], s["b"]) * (.5 if s["mao"] else 1) for s in S if s["t"] == 0) / 1000
print(f"BR-470: {km:.1f} km de eixo, {len(L)} correntes, {len(J['defensas'])} defensas ({sum(math.dist(a, c) for d in J['defensas'] for a, c in zip(zip(d[::2], d[1::2]), zip(d[2::2], d[3::2])))/1000:.1f} km), {len(J['sinais'])} placas, {len(J['zebra'])} riscos de zebrado; sobre o asfalto: {len(erros)}")
for e in erros[:8]: print("  ", e)
if "--check" in sys.argv:
    velho = (D / "br.json").read_text(encoding="utf8") if (D / "br.json").exists() else ""
    if velho != txt or erros: sys.exit("br.json desatualizado ou com peça sobre o asfalto")
else: (D / "br.json").write_text(txt, encoding="utf8")
