"""Reescreve a linha `const RUAS` de cada site/zNN.js a partir da malha de ruas do site (site/dados/malha, a que a página desenha).
  python -X utf8 _scripts/ruas_zonas.py                    atualiza as zonas desta cópia
  python -X utf8 _scripts/ruas_zonas.py --check            só confere; sai com 1 se alguma está velha
  python -X utf8 _scripts/ruas_zonas.py --ruas ruas2       lê a malha de outro ramo, commit ou pasta `site`
  python -X utf8 _scripts/ruas_zonas.py --site CAMINHO     escreve nos zNN.js de outra pasta `site` (cópia de uma zona)
  z07 z28 quadras avenidas ... no fim da linha: só esses.
Também cuida de RUAS e PISTAS do quadras.js e de AVENIDAS do avenidas.js (ver TRACADAS).
Zona nova entra sozinha: o retângulo é o dos contornos dela em dados/zonas.json com folga de 60 m (RETANGULOS só repete os dos geradores antigos).
Depois de rodar, confira muros, carros e árvores de posição fixa (as linhas MUROS, CARROS, ARVORES...): este script não as move."""
import heapq, io, json, math, re, subprocess, sys, tarfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent.parent
FOLGA = 60
# zona: (x0, x1, y0, y1) como em cache/bairros/<ZONA>/gen.py
RETANGULOS = {
    "z01": (325, 760, -1330, -870), "z02": (325, 760, -895, -150), "z03": (-130, 410, -890, -150), "z04": (225, 760, -1745, -1295), "z05": (700, 1120, -1320, -680),
    "z06": (-160, 440, -1360, -840), "z07": (1040, 1420, -1320, -680), "z08": (700, 1140, -1820, -1240), "z09": (1340, 1980, -1100, -680),
    "z10": (1060, 1420, -1830, -1240), "z11": (-420, 280, -1720, -1280), "z12": (1300, 2020, -780, -280), "z13": (190, 790, -2270, -1670),
    "z14": (1340, 1980, -370, 230), "z15": (1930, 2730, -310, 230), "z16": (110, 770, -2810, -2190), "z18": (-420, 290, -2260, -1640),
    "z24": (-1260, -700, -2080, -1280), "z28": (690, 1410, -230, 250)}
AVENIDAS = {"z07", "z08"}      # Oscar Barcelos e Aristiliano (7,5 m ou mais) valem 13 m
SECUNDARIA_14 = {"z05"}        # via secundária vale 14 m
PONTES = {"z01", "z02"}        # formato próprio, que inclui os tabuleiros


def args():
    a = sys.argv[1:]; o = {"check": False, "ruas": None, "site": AQUI / "site", "zonas": []}
    while a:
        x = a.pop(0)
        if x == "--check": o["check"] = True
        elif x == "--ruas": o["ruas"] = a.pop(0)
        elif x == "--site": o["site"] = Path(a.pop(0)).resolve()
        elif re.fullmatch(r"z\d+|quadras|avenidas", x): o["zonas"].append(x)
        else: sys.exit(__doc__)
    return o


def fonte(ref):
    """função nome -> texto de site/dados/<nome>, ou None"""
    if ref and (Path(ref) / "dados" / "malha").is_dir(): base = Path(ref) / "dados"
    elif ref:
        if subprocess.run(["git", "-C", str(AQUI), "rev-parse", "--verify", "-q", ref], capture_output=True).returncode: sys.exit(f"--ruas {ref}: não é pasta site nem ramo")
        r = subprocess.run(["git", "-C", str(AQUI), "archive", ref, "site/dados/malha", "site/dados/ruas.json"], capture_output=True, check=True)
        with tarfile.open(fileobj=io.BytesIO(r.stdout)) as t: arq = {m.name[len("site/dados/"):]: t.extractfile(m).read().decode("utf8") for m in t.getmembers() if m.isfile()}
        return arq.get
    else: base = None
    return lambda n: (base / n).read_text(encoding="utf8") if (base / n).exists() else None


def malha(le):
    """todos os trechos retos das vias de carro: (a, b, largura, tipo, ponte_ou_tunel)"""
    ind = json.loads(le("malha/indice.json")); nomes = ind if isinstance(ind, list) else ind.get("b", ind.get("blocos"))
    S = []
    for nome in sorted(nomes, key=lambda n: tuple(map(int, n.split("_")))):
        i, j = map(int, nome.split("_"))
        for t, w, piso, mao, fl, *c in json.loads(le(f"malha/{nome}.json"))["v"]:
            p = [(i * 400 + c[n] / 10, j * 400 + c[n + 1] / 10) for n in range(0, len(c), 2)]
            S += [(a, b, w / 10, t, fl & 1) for a, b in zip(p, p[1:]) if math.dist(a, b) >= .05]
    return S


def dseg(p, a, b):
    u, v = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v or 1)))
    return math.hypot(p[0] - a[0] - u * t, p[1] - a[1] - v * t)


def retangulo(z, zonas):
    if z in RETANGULOS: return RETANGULOS[z]
    P = []
    for v in next(q for q in zonas if q["id"] == z)["p"]:
        x = y = 0
        for i in range(1, len(v), 2): x += v[i]; y += v[i + 1]; P.append((x / 10, y / 10))
    X, Y = zip(*P)
    return (min(X) - FOLGA, max(X) + FOLGA, min(Y) - FOLGA, max(Y) + FOLGA)


def trechos(z, S, ret, avs):
    x0, x1, y0, y1 = ret; visto, sai = set(), []
    for a, b, w, t, ar in S:
        if ar and z not in PONTES: continue
        if ar and z == "z01": w = 12.4      # o z01 usa esta largura para saber que é ponte (sem pedestre)
        if max(a[0], b[0]) < x0 or min(a[0], b[0]) > x1 or max(a[1], b[1]) < y0 or min(a[1], b[1]) > y1: continue
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if z in AVENIDAS and w >= 7.5 and any(dseg(m, p, q) < 2.5 for p, q in avs): w = 13.0
        if z in SECUNDARIA_14 and t == 2: w = 14
        a, b = (round(a[0], 1), round(a[1], 1)), (round(b[0], 1), round(b[1], 1))
        k = frozenset((a, b))
        if k in visto: continue       # o mesmo trecho vem repetido em blocos vizinhos da malha
        visto.add(k); sai.append((a, b, w))
    return sai


def linhas(S):
    """junta trechos seguidos de mesma largura em polilinhas"""
    L = []
    for a, b, w in S:
        if L and L[-1][0] == w and L[-1][1][-1] == list(a): L[-1][1].append(list(b))
        else: L.append([w, [list(a), list(b)]])
    return L


J = lambda v: json.dumps(v, separators=(",", ":"))


def texto(z, S):
    if z == "z01": return "[" + ",\n  ".join(J([w, p]) for w, p in linhas(S)) + "]"
    if z == "z02": return J([[w / 2, round(w / 2 + (2.3 if w > 4.5 else .35), 2), p] for w, p in linhas(S)])
    return J([[a[0], a[1], b[0], b[1], w] for a, b, w in S])


def le_const(z, v):
    """a constante de um arquivo, de volta para [(a, b, largura)]"""
    if z == "z01": return [(tuple(a), tuple(b), w) for w, p in v for a, b in zip(p, p[1:])]
    if z == "z02": return [(tuple(a), tuple(b), 2 * h) for h, _, p in v for a, b in zip(p, p[1:])]
    return [((r[0], r[1]), (r[2], r[3]), r[4]) for r in v]


CONST = re.compile(r"^(const RUAS = )(\[.*?\]);", re.M | re.S)


def mesmas(A, B, tol=.15):
    """diferença entre duas listas, ignorando ordem, sentido e repetição: (só em A, só em B)"""
    def falta(X, Y):
        grade = {}
        for a, b, w in Y:
            for p, q in ((a, b), (b, a)): grade.setdefault((round(p[0] / 2), round(p[1] / 2)), []).append((p, q, w))
        fora = []
        for a, b, w in X:
            gx, gy = round(a[0] / 2), round(a[1] / 2)
            if not any(math.dist(a, p) <= tol and math.dist(b, q) <= tol and abs(w - v) < .01 for i in (-1, 0, 1) for j in (-1, 0, 1) for p, q, v in grade.get((gx + i, gy + j), ())):
                fora.append((a, b, w))
        return fora
    return falta(A, B), falta(B, A)


# cópias em polilinhas escolhidas à mão: (arquivo, constante). Cada polilinha é retraçada sobre a malha, na mesma ordem
# (o quadras.js usa RUAS pelo número e pela distância ao longo dela); rua nova não entra sozinha nelas.
TRACADAS = [("quadras.js", "RUAS"), ("quadras.js", "PISTAS"), ("avenidas.js", "AVENIDAS")]


def grafo(S):
    G, arestas = {}, {}
    for a, b, w, t, ar in S:
        if ar: continue
        a, b = (round(a[0], 1), round(a[1], 1)), (round(b[0], 1), round(b[1], 1))
        if a == b: continue
        d = math.dist(a, b); G.setdefault(a, {})[b] = d; G.setdefault(b, {})[a] = d; arestas[frozenset((a, b))] = (a, b, w)
    return G, list(arestas.values())


def encaixe(p, rumo, arestas):
    """ponto da malha mais perto de p, preferindo o trecho no mesmo rumo: (ponto, trecho) ou None a mais de 15 m"""
    melhor = None
    for a, b, w in arestas:
        if min(a[0], b[0]) - 15 > p[0] or max(a[0], b[0]) + 15 < p[0] or min(a[1], b[1]) - 15 > p[1] or max(a[1], b[1]) + 15 < p[1]: continue
        u, v = b[0] - a[0], b[1] - a[1]; L = math.hypot(u, v); t = max(0, min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / L ** 2))
        q = (a[0] + u * t, a[1] + v * t); d = math.dist(p, q)
        if d > 15: continue
        nota = d + 4 * (1 - abs(u * rumo[0] + v * rumo[1]) / L)
        if not melhor or nota < melhor[0]: melhor = (nota, (round(q[0], 1), round(q[1], 1)), (a, b))
    return melhor and melhor[1:]


def caminho(G, de, ate, teto):
    """menor caminho entre dois encaixes (ponto, trecho), ou None"""
    (p, ea), (q, eb) = de, ate
    if set(ea) == set(eb): return [p, q]
    fila, visto = [(math.dist(p, n), n, [p, n]) for n in ea], set()
    heapq.heapify(fila); fim = None
    while fila:
        d, n, rota = heapq.heappop(fila)
        if d > teto or (fim and d >= fim[0]): break
        if n in visto: continue
        visto.add(n)
        if n in eb and (not fim or d + math.dist(n, q) < fim[0]): fim = (d + math.dist(n, q), rota + [q])
        for m, c in G[n].items():
            if m not in visto: heapq.heappush(fila, (d + c, m, rota + [m]))
    return fim and fim[1] if fim and fim[0] <= teto else None


def enxuga(P, tol=.06):
    """tira pontos repetidos, em linha reta ou de ida e volta"""
    r = []
    for p in P:
        if r and math.dist(r[-1], p) < .15: continue
        while len(r) > 1 and (dseg(r[-1], r[-2], p) < tol or math.dist(r[-2], p) < .15): r.pop()
        if r and math.dist(r[-1], p) < .15: continue
        r.append(p)
    return r


def retraca(P, G, arestas, corta):
    """a polilinha P por cima da malha; devolve (linhas, largura da malha, pernas sem caminho, pernas cuja rua saiu)"""
    E = []
    for i, p in enumerate(P):
        a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; L = math.dist(a, b) or 1
        E.append(encaixe(p, ((b[0] - a[0]) / L, (b[1] - a[1]) / L), arestas))
    partes, falhas, sumidas = [[]], [], 0
    for i in range(1, len(P)):
        c = E[i - 1] and E[i] and caminho(G, E[i - 1], E[i], 1.4 * math.dist(P[i - 1], P[i]) + 15)
        if not c:
            m = ((P[i - 1][0] + P[i][0]) / 2, (P[i - 1][1] + P[i][1]) / 2)
            if corta and min(dseg(m, s[0], s[1]) for s in arestas) > 6: sumidas += 1; partes.append([]); continue      # a rua saiu do mapa
            falhas.append((tuple(P[i - 1]), tuple(P[i])))
        partes[-1] += c or [tuple(P[i - 1]), tuple(P[i])]
    partes = [q for q in map(enxuga, partes) if len(q) > 1]
    peso = {}
    for a, b in [ab for q in partes for ab in zip(q, q[1:])]:
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        perto = min(arestas, key=lambda s: dseg(m, s[0], s[1]) if abs(s[0][0] - m[0]) < 400 and abs(s[0][1] - m[1]) < 400 else 1e9)
        if dseg(m, perto[0], perto[1]) < .5: peso[perto[2]] = peso.get(perto[2], 0) + math.dist(a, b)
    return partes, max(peso, key=peso.get) if peso else None, falhas, sumidas


def desvio(A, B):
    """maior distância (m) de um ponto de A até a linha B"""
    pior = 0
    for a, b in zip(A, A[1:]):
        n = max(1, int(math.dist(a, b)))
        for k in range(n + 1):
            p = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
            pior = max(pior, min(dseg(p, c, d) for c, d in zip(B, B[1:])))
    return pior


def lista_js(s, nome):
    """(início, fim, texto) da lista `const nome = [...]`, contando colchetes"""
    m = re.search(rf"^(?:export )?const {nome} = ", s, re.M)
    if not m: return None
    i = j = m.end(); n = 0
    while True:
        n += {"[": 1, "]": -1}.get(s[j], 0); j += 1
        if not n: return i, j, s[i:j]


def num(v): return int(v) if v == int(v) else v


def tracadas(o, S):
    G, arestas = grafo(S); velhas = 0
    for arquivo, nome in TRACADAS:
        f = o["site"] / arquivo
        if not f.exists() or (o["zonas"] and arquivo[:-3] not in o["zonas"]): continue
        s = f.read_bytes().decode("utf8"); achado = lista_js(s, nome)
        if not achado: continue
        i, j, t = achado; V = json.loads(t); novo, mudou, pior, sem, larg, fora = [], 0, 0, [], 0, 0
        for w, P in V:
            partes, wm, falhas, sumidas = retraca(P, G, arestas, nome != "RUAS"); sem += falhas; fora += sumidas      # RUAS é usada pelo número: nada sai
            d = max([max(desvio(Q, P) for Q in partes)] + [desvio(P, Q) for Q in partes if not sumidas]) if partes else 0
            if wm is None: wm = w
            if d <= .3 and abs(wm - w) < .01 and not sumidas: novo.append([w, P]); continue
            pior = max(pior, d); mudou += 1; larg += abs(wm - w) >= .01
            novo += [[num(wm), [[num(x), num(y)] for x, y in Q]] for Q in partes]
        rotulo = f"{arquivo[:-3]} {nome}"
        if not mudou: print(f"{rotulo}: em dia ({len(V)} linhas)")
        else:
            velhas += 1
            print(f"{rotulo}: {'VELHA' if o['check'] else 'atualizada'}: {mudou} de {len(V)} linhas mudam (maior desvio {pior:.1f} m, {larg} de largura, {fora} pernas sem rua saem)")
            if not o["check"]: f.write_bytes((s[:i] + J(novo) + s[j:]).encode("utf8"))
        if sem: print(f"  {rotulo}: {len(sem)} pernas sem caminho na malha, ficaram como estavam: " + " ".join(f"({a[0]:.0f},{a[1]:.0f})" for a, b in sem[:6]))
    return velhas


def main():
    o = args(); le = fonte(o["ruas"]) if o["ruas"] else fonte(str(AQUI / "site"))
    S = malha(le)
    zonas = json.loads((o["site"] / "dados" / "zonas.json").read_text(encoding="utf8"))["z"]
    nomes = json.loads(le("ruas.json"))
    avs = [((s[i], s[i + 1]), (s[i + 2], s[i + 3])) for n, l in nomes if "Oscar Barcelos" in n or "Aristiliano" in n for s in l for i in range(0, len(s) - 2, 2)]
    velhas = 0
    velhas += tracadas(o, S)
    for f in sorted(o["site"].glob("z[0-9]*.js")):
        z = f.stem
        if o["zonas"] and z not in o["zonas"]: continue
        s = f.read_bytes().decode("utf8"); m = CONST.search(s)
        if not m: continue
        novo = trechos(z, S, retangulo(z, zonas), avs)
        a, b = mesmas(le_const(z, json.loads(m[2])), novo)
        if not a and not b: print(f"{z}: em dia ({len(novo)} trechos)"); continue
        velhas += 1
        print(f"{z}: {'VELHA' if o['check'] else 'atualizada'}: {len(a)} trechos saem, {len(b)} entram")
        if not o["check"]: f.write_bytes((s[:m.start(2)] + texto(z, novo) + s[m.end(2):]).encode("utf8"))
    sys.exit(1 if o["check"] and velhas else 0)


if __name__ == "__main__": main()
