"""Exporta a cidade 3D (projeto mapa-3d-rio-do-sul) para os arquivos leves do site.
python -X utf8 _scripts/exportar.py [relevo entorno predios arvores agua fachada ruas fotos horizonte vias malha]   (sem argumento faz tudo)
Coordenadas: metros, x = leste, y = norte, origem no centro da cena (UTM 22S 633603, 6989862). Arquivos .bin = gzip."""
import gzip, io, json, math, statistics, subprocess, sys, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
from collections import defaultdict
from scipy.ndimage import gaussian_filter, map_coordinates
Image.MAX_IMAGE_PIXELS = None
AQUI = Path(__file__).resolve().parent.parent
# numa cópia de trabalho (cache/z-<nome>) o projeto de origem está alguns níveis acima
FONTE = next((p / "Instagram inova" for p in AQUI.parents if (p / "Instagram inova").is_dir()), AQUI.parent / "Instagram inova") / "reels_2027-01" / "mapa-3d-rio-do-sul" / "dados"
D = AQUI / "site" / "dados"; F = AQUI / "site" / "fotos"; CACHE = AQUI / "cache"
for p in (D, F, CACHE): p.mkdir(parents=True, exist_ok=True)
R, CX, CY = 5200, 633603, 6989862
fazer = set(sys.argv[1:]) or {"relevo", "entorno", "predios", "arvores", "agua", "fachada", "ruas", "fotos", "horizonte", "vias", "malha"}
UNI = dict(urbana=(1098, -521), tec=(-560, -436), sede=(-1000, 2550))

# correções das ruas conferidas no satélite (usadas pelos passos vias e malha)
COR = json.loads((AQUI / "_scripts" / "ruas_correcoes.json").read_text(encoding="utf8"))
FORA = {i for l in COR["remover"].values() for i in l}
def largura(t, padrao):
    """largura medida das avenidas de 3 e 4 faixas; o resto segue o tipo da via"""
    return COR["largura"]["por_faixas"].get(t.get("lanes"), padrao) if t.get("name") in COR["largura"]["nomes"] else padrao

def contornos():
    """contornos genéricos do levantamento com os acertos do predios_ajustes.py: (vértices por prédio, pontos, ordem do predios.bin)"""
    from predios_ajustes import corrige
    c = np.load(FONTE / "foto.npz"); n_ = c["n"]; P_ = c["P"]; cen = np.add.reduceat(P_, np.r_[0, np.cumsum(n_)[:-1]]) / n_[:, None]
    ordem = np.argsort((np.clip((cen[:, 1] + R) // 800, 0, 12) * 13 + np.clip((cen[:, 0] + R) // 800, 0, 12)).astype(int), kind="stable")
    return n_, corrige(n_, P_.copy(), ordem), ordem

def fachadas():
    """lados de todas as construções que o site mostra: os contornos genéricos que nenhuma zona substitui e os das zonas (dados/zonas.json)"""
    n_, P_, ordem = contornos(); off = np.r_[0, np.cumsum(n_)[:-1]]
    z = json.loads((D / "zonas.json").read_text(encoding="utf8"))["z"]; saem = {int(ordem[k]) for q in z for k in np.cumsum(q["g"])}
    lados = [(r[i - 1], r[i]) for j in range(len(n_)) if j not in saem for r in [P_[off[j]:off[j] + n_[j]].tolist()] for i in range(len(r))]
    for q in z:
        for v in q["p"]:
            if v[0] & 2:
                r = (np.cumsum(np.array(v[1:]).reshape(-1, 2), axis=0) / 10).tolist(); lados += [(r[i - 1], r[i]) for i in range(len(r))]
    grade = {}
    for a, b in lados:
        for i in range(int(min(a[0], b[0]) // 40), int(max(a[0], b[0]) // 40) + 1):
            for j in range(int(min(a[1], b[1]) // 40), int(max(a[1], b[1]) // 40) + 1): grade.setdefault((i, j), []).append((a, b))
    def raio(p, u, alcance=14):
        """metros de p até a primeira parede na direção u"""
        melhor = alcance
        for i in range(int((p[0] - alcance) // 40), int((p[0] + alcance) // 40) + 1):
            for j in range(int((p[1] - alcance) // 40), int((p[1] + alcance) // 40) + 1):
                for a, b in grade.get((i, j), ()):
                    ex, ey = b[0] - a[0], b[1] - a[1]; den = u[0] * ey - u[1] * ex
                    if abs(den) < 1e-9: continue
                    d = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den; t = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / den
                    if 0 <= d < melhor and 0 <= t <= 1: melhor = d
        return melhor
    return raio

AREA_REAL = (-1600, 2800, -2800, 400)      # blocos inteiros dentro da área em que os postes reais foram lidos

def confere(finais):
    """Contas contra a geometria sem a tabela de traçado (a mesma da main): nenhuma curva em S nova e nenhum desvio acima de 3,5 m fora das exceções nomeadas."""
    tab = COR.pop("tracado", {})
    POS0, vs0 = ruas_osm(TIPOS_CONFERE)
    COR["tracado"] = tab
    exc = COR.get("excecoes", []); tabela = [[a[k] + (b[k] - a[k]) * j / n for k in (0, 1, 2)] for l in COR.get("foto22", {}).values() for a, b in zip(l, l[1:]) if a[2] is not None and b[2] is not None for n in [max(1, math.ceil(math.dist(a[:2], b[:2]) / 10))] for j in range(n + 1)]; tabela = [q for q in tabela if abs(q[2]) > .3]
    tabela += [(*q, math.dist(q, p)) for i, l in COR.get("ponte22", {}).items() for e, nos, *_ in vs0 if str(e["id"]) == i for q, p in ((l[0], POS0[nos[0]]), (l[1], POS0[nos[-1]]))]
    def cadeias(vs, P):
        linhas = {}
        for e, nos_, *_ in vs:
            l = linhas.setdefault(e["id"], []); pts = [(round(float(P[n][0]), 1), round(float(P[n][1]), 1)) for n in nos_]
            l += [q for q in pts if not l or q != l[-1]]
        pontas = defaultdict(list)
        for i, l in linhas.items():
            for q in (l[0], l[-1]): pontas[q].append(i)
        feito, saida = set(), []
        for i in linhas:
            if i in feito: continue
            feito.add(i); c = list(linhas[i])
            for _ in (0, 1):
                while len(pontas[c[-1]]) == 2:
                    j = next((j for j in pontas[c[-1]] if j not in feito), None)
                    if j is None: break
                    feito.add(j); l = linhas[j]; c += l[1:] if l[0] == c[-1] else l[::-1][1:]
                c.reverse()
            saida.append(c)
        return saida
    def esses(cadeias_):
        achados = []
        for c in cadeias_:
            g_ = []; s = 0.0
            for i in range(1, len(c) - 1):
                s += math.dist(c[i - 1], c[i])
                t = math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0]) - math.atan2(c[i][1] - c[i - 1][1], c[i][0] - c[i - 1][0])
                t = math.degrees((t + math.pi) % (2 * math.pi) - math.pi)
                if g_ and s - g_[-1][0] < 3 and t * g_[-1][1] >= 0: g_[-1] = [s, g_[-1][1] + t, c[i]]
                else: g_.append([s, t, c[i]])
            g_ = [q for q in g_ if 25 < abs(q[1]) < 150]
            achados += [a[2] for a, b in zip(g_, g_[1:]) if a[1] * b[1] < 0 and b[0] - a[0] < 25]
        return achados
    C, C0 = cadeias(finais[1], finais[0]), cadeias(vs0, POS0)
    s0 = esses(C0); novas = [q for q in esses(C) if all(math.dist(q, a) > 20 for a in s0)]
    grade = defaultdict(list)
    for c in C0:
        for a, b in zip(c, c[1:]):
            for i in range(int(min(a[0], b[0]) // 50) - 1, int(max(a[0], b[0]) // 50) + 2):
                for j in range(int(min(a[1], b[1]) // 50) - 1, int(max(a[1], b[1]) // 50) + 2): grade[i, j].append((a, b))
    def dist(p):
        m = 1e9
        for a, b in grade.get((int(p[0] // 50), int(p[1] // 50)), []):
            dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy or 1)))
            m = min(m, math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t))
        return m
    longe = []
    for c in C:
        for a, b in zip(c, c[1:]):
            n = max(1, int(math.dist(a, b) // 4))
            for k in range(n):
                p = (a[0] + (b[0] - a[0]) * (k + .5) / n, a[1] + (b[1] - a[1]) * (k + .5) / n)
                v = dist(p); f = max((abs(q[2]) for q in tabela if math.dist(p, q[:2]) <= 26), default=0) if v > 3.55 else 0      # além de 3,5 m, só o que a tabela da foto anda naquele lugar, e nunca mais de 7 m
                if v > min(9 if any(math.dist(p, q) < 40 for l in COR.get("ponte22", {}).values() for q in l) else 7, 3.55 + f) and not any(math.dist(p, (x, y)) <= r for x, y, r, _ in exc): longe.append((round(p[0]), round(p[1]), round(min(v, 99), 1)))
    print(f"conferência contra a geometria sem traçado: curvas em S novas {len(novas)}, pontos a mais de 3,5 m {len(longe)}")
    for q in novas[:60]: print("  S em", round(q[0]), round(q[1]))
    for q in longe[:60]: print("  longe em", q)
    F, B_ = trechos(finais[0], finais[1]), trechos(POS0, vs0)
    fechados = []
    lados = pares(POS0, B_)
    por_base, por_fim = defaultdict(list), defaultdict(list)
    for q in B_: por_base[q[0]].append(q)
    for q in F: por_fim[q[0]].append(q)
    for i, j in lados:
        a, b = B_[i], B_[j]; m = ((POS0[a[2]][0] + POS0[a[3]][0]) / 2, (POS0[a[2]][1] + POS0[a[3]][1]) / 2)
        if not por_fim[a[0]] or not por_fim[b[0]]: continue
        g0 = vao_em(POS0, do_lado(POS0, por_base[a[0]], m, 16) or [a], do_lado(POS0, por_base[b[0]], m, 40) or [b], m)
        g1 = vao_em(finais[0], do_lado(finais[0], por_fim[a[0]], m, 22) or por_fim[a[0]], do_lado(finais[0], por_fim[b[0]], m, 46) or por_fim[b[0]], m)
        if g1 < g0 - .5 and g0 > .2: fechados.append((round(m[0]), round(m[1]), round(g0 - g1, 1)))
    def degraus(P_, S_):
        o = []
        for i, j, _ in vizinhos(P_, S_):
            if abs(S_[i][4] - S_[j][4]) > 1.5: n = ({S_[i][2], S_[i][3]} & {S_[j][2], S_[j][3]}).pop(); o.append(P_[n])
        return o
    d0 = degraus(POS0, B_); degr = [p for p in degraus(finais[0], F) if all(math.dist(p, q) > 15 for q in d0)]
    def ligados(vs_):
        o = defaultdict(set)
        for e, nos_, *_ in vs_:
            for n in nos_: o[n].add(e["id"])
        return o
    lf = ligados(finais[1]); soltas = [POS0[n] for n, l in ligados(vs0).items() if n >= 0 and len(l) > 1 and not l <= lf.get(n, set())]
    cad = defaultdict(list)
    def esticada(p, q): d = math.dist(p, q) or 1; return (p[0] + (p[0] - q[0]) / d * 8, p[1] + (p[1] - q[1]) / d * 8)      # a ponta que só cresce ou encurta no próprio rumo (o cruzamento andou) não é desvio
    for e, nos_, *_ in vs0: L_ = [POS0[n] for n in nos_]; cad[e["id"]] += [esticada(*L_[:2]), *L_, esticada(*L_[:-3:-1])]
    def dobra(a, b, c): return abs((math.atan2(c[1] - b[1], c[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi) % (2 * math.pi) - math.pi) > .44
    quinas = {i: [b for a, b, d in zip(c, c[1:], c[2:]) if dobra(a, b, d)] for i, c in cad.items()}      # na quina (mais de 25 graus) a rua anda ao longo da outra perna, e a distância à linha antiga salta sem haver dente
    saem = defaultdict(list)
    for e, nos_, *_ in vs0:
        for n, m in ((nos_[0], nos_[1]), (nos_[-1], nos_[-2])): saem[n].append((e["id"], POS0[m]))
    for n, l in saem.items():      # duas vias que só se encontram em ângulo formam a mesma quina; se uma continua a outra, não
        for i, m in l:
            if len(l) > 1 and all(j == i and q == m or dobra(m, POS0[n], q) for j, q in l): quinas[i].append(POS0[n])
    rapidas = []
    for e, nos_, *_ in finais[1]:
        c = cad[e["id"]]; ant = None
        L_ = [finais[0][n] for n in nos_]; k_ = [max(1, math.ceil(math.dist(a, b) / 3)) for a, b in zip(L_, L_[1:])]      # de 3 em 3 m, para a conta não depender de quantos pontos a linha tem
        for p in L_[:1] + [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for a, b, k in zip(L_, L_[1:], k_) for j in range(1, k + 1)]:
            d_ = min((math.dist(p, perto_seg(p, a, b)) for a, b in zip(c, c[1:]) if a != b), default=0)
            if ant and abs(d_ - ant[0]) > .1 * math.dist(p, ant[1]) + .35 and all(math.dist(p, q) > 8 for q in quinas[e["id"]]) and all(math.dist(p, q) > 20 for l in COR.get("ponte22", {}).values() for q in l): rapidas.append((round(p[0]), round(p[1]), round(abs(d_ - ant[0]), 1)))
            ant = (d_, p)
    print(f"  pares de pista com o vão fechado {len(fechados)}, degraus de largura novos {len(degr)} (da base {len(d0)}), ligações perdidas {len(soltas)}, deslocamento que varia depressa {len(rapidas)}")
    for q in fechados[:12]: print("  vão fechado em", q)
    for q in degr[:12]: print("  degrau em", round(q[0]), round(q[1]))
    for q in soltas[:12]: print("  soltou em", round(q[0]), round(q[1]))
    for q in rapidas[:80]: print("  varia depressa em", q)
    return len(novas) + len(longe) + len(fechados) + len(degr) + len(soltas) + len(rapidas) + confere22(finais, cadeias)

def confere22(finais, cadeias):
    """regras do passo foto22, contra as ruas de antes dele (`ANTES`), sem ponto isento: ponte e túnel no lugar e chegada sem quina, curva sem cotovelo novo, largura sem vai e volta nem escada, ruas que se tocavam continuam se tocando"""
    if not ANTES: return 0
    (P0, v0), (P1, v1) = ANTES[0], finais
    def junta(P, vs):
        o = {}
        for e, nos, w, *_ in vs: o.setdefault(e["id"], [e, []])[1].append(([P[n] for n in nos], larg_de(e, w), nos))
        return o
    J0, J1 = junta(P0, v0), junta(P1, v1); achou = defaultdict(list); red = lambda p: (round(float(p[0])), round(float(p[1])))
    def linha(l): r = [q for pts, *_ in l for q in pts]; return [q for i, q in enumerate(r) if not i or math.dist(q, r[i - 1]) > .01]
    def anda(c, passo):      # [(s, ponto)] de passo em passo
        o, s = [], 0
        for a, b in zip(c, c[1:]):
            L = math.dist(a, b); k = math.ceil(s / passo) * passo
            while k < s + L: o.append((a[0] + (b[0] - a[0]) * (k - s) / L, a[1] + (b[1] - a[1]) * (k - s) / L)); k += passo
            s += L
        return o
    giro = lambda a, b, c: math.degrees((math.atan2(c[1] - b[1], c[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi) % (2 * math.pi) - math.pi)
    for i, (e, l) in J1.items():      # tabuleiro no lugar de antes, ou na reta da tabela ponte22
        if not parada(e["tags"]) or i not in J0: continue
        a, b = COR.get("ponte22", {}).get(str(i)) or linha(J0[i][1]), linha(l); f = max(min((math.dist(p, perto_seg(p, q, r)) for q, r in zip(a, a[1:])), default=0) for p in anda(b, 4) + [b[0], b[-1]])
        if f > .15: achou["ponte, túnel ou rotatória fora do lugar"].append((*red(b[len(b) // 2]), round(f, 1)))
    pontas = {n: 1 for i, (e, l) in J1.items() if parada(e["tags"]) for n in (l[0][2][0], l[-1][2][-1])}
    def quinas_de(P, vs):      # maior quina, em 12 m de cada lado, de cada cadeia: [(ponto, graus)]
        o = []
        for c in cadeias(vs, P):
            q = anda(c, 3)
            o += [(q[k], giro(q[k - 4], q[k], q[k + 4])) for k in range(4, len(q) - 4)]
        return o
    base = defaultdict(list)
    for p, g in quinas_de(P0, v0): base[int(p[0] // 30), int(p[1] // 30)].append((p, g))
    perto = lambda p: [q for a in (-1, 0, 1) for b in (-1, 0, 1) for q in base[int(p[0] // 30) + a, int(p[1] // 30) + b] if math.dist(q[0], p) < 16]
    nos_p = [P1[n] for n in pontas]
    for p, g in quinas_de(P1, v1):
        if abs(g) < 5: continue
        lim = 5 if any(math.dist(p, q) < 14 for q in nos_p) else 9
        m = max((abs(x) for _, x in perto(p)), default=0)
        if m < 60 and abs(g) - m > lim and all(math.dist(p, q[:2]) > 14 for q in achou["cotovelo"]): achou["cotovelo"].append((*red(p), round(g)))
    def muda(l):      # [(s, ponto, quanto a largura muda)]
        o, s = [], 0
        for k, (pts, w, _) in enumerate(l):
            if k and w != l[k - 1][1]: o.append((s, pts[0], w - l[k - 1][1]))
            s += sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
        return o
    for i, (e, l) in J1.items():
        if i not in J0: continue
        a, b = muda(J0[i][1]), muda(l); velho = lambda q: any(math.dist(q[1], x[1]) < 17 and x[2] * q[2] > 0 for x in a)
        for k, q in enumerate(b):
            n = [x for x in b if q[0] <= x[0] <= q[0] + 40]
            if len(n) > 4 and sum(not velho(x) for x in n) > 1 and all(math.dist(q[1], x[:2]) > 40 for x in achou["escada na largura"]): achou["escada na largura"].append((*red(q[1]), len(n)))
            r = next((x for x in b[k + 1:] if x[0] - q[0] < 45 and x[2] * q[2] < 0), None)
            if r and not (velho(q) and velho(r)) and all(math.dist(q[1], x[:2]) > 40 for x in achou["largura vai e volta"]): achou["largura vai e volta"].append((*red(q[1]), q[2]))
    tab = COR.get("foto22", {})
    for i, (e, l) in J1.items():      # o eixo final é o de antes mais o que a tabela da foto manda; longe de quina e de ponta, qualquer outra barriga é erro do caminho
        if i not in J0 or parada(e["tags"]): continue
        a, b = linha(J0[i][1]), linha(l)
        if len(a) < 2 or len(b) < 2: continue
        ac = [0]
        for p, q in zip(a, a[1:]): ac.append(ac[-1] + math.dist(p, q))
        def onde(p): m = min(range(len(a) - 1), key=lambda k: math.dist(p, perto_seg(p, a[k], a[k + 1]))); q = perto_seg(p, a[m], a[m + 1]); return ac[m] + math.dist(a[m], q), math.dist(p, q)
        C = sorted((onde(q[:2])[0], abs(q[2])) for q in tab.get(str(i), [])); q_ = [s for s, p, c, d in zip(ac[1:], a, a[1:], a[2:]) if abs(giro(p, c, d)) > 20]
        for p in anda(b, 3):
            s, d = onde(p)
            if s < 9 or s > ac[-1] - 9 or any(abs(s - x) < 9 for x in q_): continue
            v = [x[1] for x in C if abs(x[0] - s) < 6] + [x[1] + (y[1] - x[1]) * (s - x[0]) / max(y[0] - x[0], .01) for x, y in zip(C, C[1:]) if x[0] <= s <= y[0]]
            if (d > max(v, default=0) + .7) and all(math.dist(p, x[:2]) > 30 for x in achou["eixo fora do que a foto manda"]): achou["eixo fora do que a foto manda"].append((*red(p), round(d - max(v, default=0), 1)))
    for n, l in meio_da_quadra(v1).items():      # vale para a rua toda, também para o que já era assim antes
        d = abs(larg_de(v1[l[0][0]][0], v1[l[0][0]][2]) - larg_de(v1[l[1][0]][0], v1[l[1][0]][2]))
        if d > 1.45: achou["degrau no meio da quadra"].append((*red(P1[n]), d))
    for i, (e, l) in J1.items():      # zigue-zague: cinco viradas seguidas, de 4 graus ou mais e cada uma para um lado, a menos de 12 m uma da outra
        c = linha(l); g = [(giro(*q), math.dist(q[0], q[1]), q[1]) for q in zip(c, c[1:], c[2:])]; n = 0
        for k, (x, L, p) in enumerate(g):
            n = n + 1 if n and L < 12 and abs(x) >= 4 and x * g[k - 1][0] < 0 else int(abs(x) >= 4)
            if n == 5: achou["eixo em zigue-zague"].append((*red(p), i))
    import shapely; from shapely.geometry import LineString
    def faixas(J): ks = [i for i, (e, l) in J.items() if len(linha(l)) > 1]; return {i: shapely.union_all([LineString(pts).buffer(w / 2, cap_style="flat") for pts, w, _ in J[i][1] if LineString(pts).length > .01]) for i in ks}
    F0, F1 = faixas(J0), faixas(J1); ks = [i for i in F0 if i in F1]; arv = shapely.STRtree([F0[i] for i in ks]); mexe = {i for i in ks if not F0[i].equals_exact(F1[i], .02)}; nos_ = {i: {n for q in J1[i][1] for n in q[2]} for i in ks}
    for i in mexe:
        for k in arv.query(F0[i].buffer(.2)):
            j = ks[k]
            if j == i or j in mexe and j < i or nos_[i] & nos_[j]: continue
            if F0[i].distance(F0[j]) >= .2 or F1[i].distance(F1[j]) <= .6: continue
            m = shapely.shortest_line(F1[i], F1[j]).coords[0]; ali = lambda n: math.dist(P1[n], m) < 35
            if any(any(map(ali, nos_[i] & nos_[q])) and any(map(ali, nos_[j] & nos_[q])) for q in ks if q != i and q != j): continue      # outra rua liga as duas ali mesmo: entre elas há canteiro
            p = shapely.shortest_line(F1[i], F1[j]).coords[0]; achou["cruzamento aberto"].append((*red(p), round(F1[i].distance(F1[j]), 1)))
    print("  passo foto22: " + ", ".join(f"{k} {len(achou[k])}" for k in ("ponte, túnel ou rotatória fora do lugar", "cotovelo", "largura vai e volta", "escada na largura", "degrau no meio da quadra", "eixo fora do que a foto manda", "eixo em zigue-zague", "cruzamento aberto")))
    for k, l in achou.items():
        for q in l[:120]: print("  " + k, "em", *q)
    return sum(map(len, achou.values()))

TIPOS_CONFERE = {"trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "pedestrian", "track", "trunk_link", "primary_link", "secondary_link", "tertiary_link"}

def larg_de(e, medida):
    w = medida or largura(e["tags"], LARGURAS[e["tags"]["highway"]])
    try: w = min(14, max(3, float(e["tags"]["width"])))
    except (KeyError, ValueError): pass
    return w

LARGURAS = dict(trunk=11, primary=10, secondary=10, tertiary=9, unclassified=7.5, residential=7.5, living_street=7.5, service=4.5, pedestrian=5, track=3, trunk_link=6, primary_link=6, secondary_link=6.5, tertiary_link=6)

TERRA = ("unpaved", "gravel", "dirt", "ground", "compacted", "fine_gravel", "earth")
def pisos(vs):
    """piso de cada via: {id: 0 asfalto, 1 pedra, 2 terra}. Acesso sem `surface` cujas ligações (dele e dos acessos sem piso ligados a ele) são todas com via de terra
    também é de terra: asfalto solto na ponta de uma estrada de chão não existe. COR["piso"] corrige à mão o que a ortofoto desmente."""
    P = {}; no = defaultdict(set); els = {e["id"]: e for e, *_ in vs}
    for i, e in els.items():
        s = e["tags"].get("surface"); P[i] = 1 if s in ("sett", "paving_stones", "pebblestone", "cobblestone") else 2 if s in TERRA or e["tags"]["highway"] == "track" else 0
        for n in e["nodes"]: no[n].add(i)
    sem = {i for i, e in els.items() if e["tags"]["highway"] == "service" and "surface" not in e["tags"]}; feito = set()
    for i in sem:
        if i in feito: continue
        junto, fila, fora = {i}, [i], set()
        while fila:
            for j in {j for n in els[fila.pop()]["nodes"] for j in no[n]}:
                if j not in sem: fora.add(j)
                elif j not in junto: junto.add(j); fila.append(j)
        feito |= junto
        if fora and all(P[j] == 2 for j in fora): P.update({j: 2 for j in junto})
    P.update({int(i): v for i, (v, _) in COR.get("piso", {}).items()}); return P

def parada(t):
    """ponta de ponte, túnel, rampa, elevado e rotatória não se movem"""
    return t.get("bridge", "no") != "no" or t.get("tunnel", "no") != "no" or t.get("layer", "0") != "0" or t.get("junction") in ("roundabout", "circular") or t["highway"].endswith("_link") or "Elevado" in t.get("name", "")

def trechos(P, vs):
    """[[id da via, elemento, nó, nó, largura]] de uma versão das ruas"""
    return [[e["id"], e, a, b, larg_de(e, w)] for e, nos, w, *_ in vs for a, b in zip(nos, nos[1:]) if a != b and math.dist(P[a], P[b]) > .05]

def vizinhos(P, S):
    """pares de trechos que se continuam (mesma via ou mesma rua quase em linha, ou só os dois no nó): (i, j, degrau admitido)"""
    no = defaultdict(list)
    for i, s in enumerate(S): no[s[2]].append((i, s[3])); no[s[3]].append((i, s[2]))
    saida = []
    for n, l in no.items():
        for k, (i, a) in enumerate(l):
            for j, b in l[k + 1:]:
                u = (P[a][0] - P[n][0], P[a][1] - P[n][1]); v = (P[b][0] - P[n][0], P[b][1] - P[n][1]); c = (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v) or 1)
                nome = S[i][1]["tags"].get("name")
                if S[i][0] == S[j][0]: saida.append((i, j, .5))
                elif len(l) == 2 or (nome and nome == S[j][1]["tags"].get("name") and c < -.7): saida.append((i, j, 1.5))
    return saida

def pares(P, S):
    """pistas separadas (mãos opostas lado a lado): [(trecho, trecho do outro lado)]"""
    grade = defaultdict(list)
    mao = [s[1]["tags"].get("oneway") == "yes" and not s[1]["tags"]["highway"].endswith("_link") and s[1]["tags"]["highway"] != "service" for s in S]
    for i, s in enumerate(S):
        if mao[i]: m = ((P[s[2]][0] + P[s[3]][0]) / 2, (P[s[2]][1] + P[s[3]][1]) / 2); grade[int(m[0] // 40), int(m[1] // 40)].append(i)
    saida = []
    for i, s in enumerate(S):
        if not mao[i]: continue
        a, b = P[s[2]], P[s[3]]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); l = math.dist(a, b); u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); melhor = None
        for gx in range(int(m[0] // 40) - 1, int(m[0] // 40) + 2):
            for gy in range(int(m[1] // 40) - 1, int(m[1] // 40) + 2):
                for j in grade.get((gx, gy), []):
                    if S[j][0] == s[0]: continue
                    c, d = P[S[j][2]], P[S[j][3]]; lj = math.dist(c, d)
                    if (u[0] * (d[0] - c[0]) + u[1] * (d[1] - c[1])) / lj > -.9: continue
                    q = perto_seg(m, c, d); v = math.dist(m, q); ao_longo = abs((q[0] - m[0]) * u[0] + (q[1] - m[1]) * u[1])
                    if 3 < v < 30 and ao_longo < 3 and (melhor is None or v < melhor[0]): melhor = (v, j)
        if melhor: saida.append((i, melhor[1]))
    return saida

def perto_seg(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy or 1)))
    return a[0] + dx * t, a[1] + dy * t

def vao(P, s, o):
    """vão entre duas pistas: do meio do trecho ao outro, descontadas as meias larguras"""
    m = ((P[s[2]][0] + P[s[3]][0]) / 2, (P[s[2]][1] + P[s[3]][1]) / 2)
    return math.dist(m, perto_seg(m, P[o[2]], P[o[3]])) - (s[4] + o[4]) / 2

def vao_em(P, A, B, m):
    """vão no ponto m: do ponto da pista A mais perto de m até a pista B, descontadas as meias larguras"""
    def perto(l, p): return min(((math.dist(p, q), q, s[4]) for s in l for q in (perto_seg(p, P[s[2]], P[s[3]]),)), key=lambda v: v[0])
    _, qa, wa = perto(A, m); d, _, wb = perto(B, qa)
    return d - (wa + wb) / 2

def do_lado(P, S, m, raio=30):
    """por via, os trechos a menos de `raio` do ponto"""
    return [s for s in S if math.dist(m, perto_seg(m, P[s[2]], P[s[3]])) < raio]

def regras():
    """A tabela de traçado é só o alvo. O que vale é a geometria sem ela mais um deslocamento que cumpre as regras:
    no máximo 3,4 m; varia no máximo 1 m a cada 10 m; zero em ponte, túnel, rampa, elevado, rotatória e em cruzamento cuja outra via não se move;
    o vão entre pistas separadas não fecha; a largura muda aos poucos; o que ligava continua ligando (os nós são os mesmos)."""
    tab = COR.pop("tracado"); P0, vs0 = ruas_cru(TIPOS_CONFERE); COR["tracado"] = tab; P1, vs1 = ruas_cru(TIPOS_CONFERE)
    voltar = COR.get("voltar", [])
    volta = lambda p: any(math.dist(p, (x, y)) <= r for x, y, r, _ in voltar)
    alvo = defaultdict(list)
    for e, nos, w, cal in vs1:
        if str(e["id"]) in tab and len(nos) > 1: alvo[e["id"]].append(([P1[n] for n in nos], w, cal))
    P = dict(P0); novo = min(min(P), 0) - 1
    S = []      # trechos [id, elemento, nó, nó, largura, calçada]
    for e, nos, w, cal in vs0:
        mexe = e["id"] in alvo
        for a, b in zip(nos, nos[1:]):
            if a == b: continue
            k = max(1, math.ceil(math.dist(P[a], P[b]) / 4)) if mexe else 1; ant = a
            for j in range(1, k + 1):
                if j < k: n = novo; novo -= 1; P[n] = (P[a][0] + (P[b][0] - P[a][0]) * j / k, P[a][1] + (P[b][1] - P[a][1]) * j / k)
                else: n = b
                if math.dist(P[ant], P[n]) > .05 or j == k: S.append([e["id"], e, ant, n, larg_de(e, w), cal])
                ant = n
    ids = list(P); IX = {n: i for i, n in enumerate(ids)}; N = len(ids); X = np.array([P[n] for n in ids], float)
    das = defaultdict(set); viz = defaultdict(set)
    for wid, e, a, b, *_ in S: das[a].add(wid); das[b].add(wid); viz[a].add(b); viz[b].add(a)
    parados = {n for wid, e, a, b, *_ in S if parada(e["tags"]) or wid not in alvo for n in (a, b)}
    # deslocamento medido (perpendicular) e largura da tabela
    normais = defaultdict(list); W0 = np.array([s[4] for s in S], float); W = W0.copy(); C = [s[5] for s in S]
    def mais_perto(wid, p):
        melhor = None
        for pts, w, cal in alvo[wid]:
            for a, b in zip(pts, pts[1:]):
                q = perto_seg(p, a, b); v = math.dist(p, q)
                if melhor is None or v < melhor[0]: melhor = (v, q, w, cal)
        return melhor
    for i, (wid, e, a, b, *_) in enumerate(S):
        if wid not in alvo: continue
        l = math.dist(P[a], P[b]) or 1; n_ = (-(P[b][1] - P[a][1]) / l, (P[b][0] - P[a][0]) / l)
        for no in (a, b):
            m = mais_perto(wid, P[no])
            if m and m[0] <= 14: normais[no].append((n_, (m[1][0] - P[no][0]) * n_[0] + (m[1][1] - P[no][1]) * n_[1]))
        m = mais_perto(wid, ((P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2))
        if m and m[0] <= 14 and not parada(e["tags"]): W[i] = min(m[2], W0[i] + 1.5); C[i] = m[3]
    T = np.zeros((N, 2)); peso = np.zeros(N)
    for no, l in normais.items():
        A = np.eye(2) * .04; v = np.zeros(2)
        for n_, d_ in l: A += np.outer(n_, n_); v += np.array(n_) * d_
        t = np.linalg.solve(A, v); i = IX[no]
        if np.linalg.norm(t) > 3.6: t *= 0
        T[i] = t; x, y = X[i]; peso[i] = 1.2 if 1360 <= x <= 2700 and -340 <= y <= 200 else .15
    # cruzamento em que a outra via não se move: ali o deslocamento é zero
    def anda(no, wid, dist=30):
        visto, fila, val = {no}, [(no, 0.0)], []
        while fila:
            n, s = fila.pop()
            for m in viz[n]:
                if m in visto or wid not in das[m]: continue
                t = s + math.dist(P[n], P[m]); visto.add(m); val.append(np.linalg.norm(T[IX[m]]))
                if t < dist: fila.append((m, t))
        return sum(val) / len(val) if val else 0
    for no, w_ in das.items():
        if len(w_) < 2 or len(viz[no]) < 3: continue
        t = T[IX[no]]
        for wid in w_:      # a outra via só "se mexeria" se o deslocamento fosse de lado para ela; ao longo dela, o nó apenas desliza
            if anda(no, wid) >= .5: continue
            for m in viz[no]:
                if wid not in das[m]: continue
                u = (P[m][0] - P[no][0], P[m][1] - P[no][1]); l = math.hypot(*u) or 1
                if abs(t[0] * u[1] - t[1] * u[0]) / l > 1: parados.add(no)
    livre = np.array([n not in parados and not volta(P[n]) for n in ids])
    for i, (wid, e, a, b, *_) in enumerate(S):
        if volta(P[a]) or volta(P[b]): W[i] = W0[i]
    Ei = np.array([IX[n] for n in ids for m in viz[n]]); Ej = np.array([IX[m] for n in ids for m in viz[n]])
    El = np.maximum(np.linalg.norm(X[Ei] - X[Ej], axis=1), .5); w_ = 4 / np.maximum(El, 2); lim = .095 * El
    sw = peso + np.bincount(Ei, w_, N); D = np.where(livre[:, None], T, 0.0)
    for _ in range(1500):
        s = peso[:, None] * T + np.stack([np.bincount(Ei, w_ * D[Ej, k], N) for k in (0, 1)], 1)
        D = np.where(livre[:, None], .3 * D + .7 * s / np.maximum(sw, 1e-9)[:, None], 0.0)
    D *= np.minimum(1, 3.4 / np.maximum(np.linalg.norm(D, axis=1), 1e-9))[:, None]
    metade = [(i, j, l) for i, j, l in zip(Ei.tolist(), Ej.tolist(), lim.tolist()) if i < j]
    def amarra():      # limite de variação: o maior dos dois se aproxima do menor, até ninguém passar
        for _ in range(400):
            dif = np.linalg.norm(D[Ei] - D[Ej], axis=1); ruins = np.flatnonzero((dif > lim + 1e-3) & (Ei < Ej))
            if not len(ruins): return
            for k in ruins:
                i, j = Ei[k], Ej[k]
                if (D[i] ** 2).sum() < (D[j] ** 2).sum(): i, j = j, i
                v = D[i] - D[j]; L = math.hypot(*v)
                if L > lim[k]: D[i] = D[j] + v * (lim[k] / L)
    por_via = defaultdict(list)
    for i, v in enumerate(S): por_via[v[0]].append(i)
    viz_t = vizinhos(P, S); mexivel = [wid in alvo and not parada(e["tags"]) for wid, e, *_ in S]
    def alisa():
        for _ in range(200):
            mudou = False
            for i, j, l in viz_t:
                if W[i] < W[j]: i, j = j, i
                if W[i] - W[j] > l + 1e-6:
                    if mexivel[i]: W[i] = W[j] + l; mudou = True
                    elif mexivel[j]: W[j] = W[i] - l; mudou = True
            if not mudou: return
    Sb = [s[:4] + [w] for s, w in zip(S, W0)]
    lados = []
    for i, j in pares(P, Sb):
        m = ((P[S[i][2]][0] + P[S[i][3]][0]) / 2, (P[S[i][2]][1] + P[S[i][3]][1]) / 2)
        A = [k for k in (por_via[S[i][0]]) if math.dist(m, perto_seg(m, P[S[k][2]], P[S[k][3]])) < 16]
        B = [k for k in (por_via[S[j][0]]) if math.dist(m, perto_seg(m, P[S[k][2]], P[S[k][3]])) < 40]
        lados.append((m, A, B, vao_em(P, [Sb[k] for k in A], [Sb[k] for k in B], m)))
    amarra(); alisa()
    for volta_ in range(14):
        Q = {n: (X[k, 0] + D[k, 0], X[k, 1] + D[k, 1]) for k, n in enumerate(ids)}
        agora = lambda l: [S[k][:4] + [math.floor(W[k] * 2 + .5) / 2] for k in l]
        ruins = [(A, B) for m, A, B, g in lados if vao_em(Q, agora(A), agora(B), m) < g - .4]
        if not ruins: break
        for A, B in ruins:
            for k in A + [k for k in B if math.dist(Q[S[k][2]], Q[S[A[0]][2]]) < 25]:
                if W[k] > W0[k]: W[k] = W0[k]
                elif volta_ > 1:
                    for n in S[k][2:4]: D[IX[n]] *= 0 if volta_ > 8 else .6
                if volta_ > 6 and mexivel[k]: W[k] = max(3, min(W[k], W0[k]) - .5)
        amarra(); alisa()
    Q = {n: (float(X[k, 0] + D[k, 0]), float(X[k, 1] + D[k, 1])) for k, n in enumerate(ids)}
    # prédio encostado na pista: estreita até 1,5 m, se isso bastar para livrar (estreitar não fecha vão nem cria curva)
    n_, P_, _ = contornos(); off = np.r_[0, np.cumsum(n_)]
    grade = defaultdict(list)
    for i, v in enumerate(S):
        a, b = Q[v[2]], Q[v[3]]
        for gx in range(int(min(a[0], b[0]) // 12), int(max(a[0], b[0]) // 12) + 1):
            for gy in range(int(min(a[1], b[1]) // 12), int(max(a[1], b[1]) // 12) + 1): grade[gx, gy].append(i)
    cede = {}
    for k in range(len(n_)):
        r = P_[off[k]:off[k + 1]]; x0, y0 = r[0]
        if len(r) < 3 or not any((int(x0 // 12) + i, int(y0 // 12) + j) in grade for i in range(-6, 7) for j in range(-6, 7)): continue
        dentro_ = {}
        for a, b in zip(r, np.roll(r, -1, axis=0)):
            m = max(1, int(math.dist(a, b) // 1.2))
            for t in range(m):
                q = (a[0] + (b[0] - a[0]) * t / m, a[1] + (b[1] - a[1]) * t / m); gx, gy = int(q[0] // 12), int(q[1] // 12)
                for i in {i for u in (-1, 0, 1) for v_ in (-1, 0, 1) for i in grade.get((gx + u, gy + v_), ())}:
                    pen = (math.floor(W[i] * 2 + .5) / 2) / 2 - math.dist(q, perto_seg(q, Q[S[i][2]], Q[S[i][3]]))
                    if pen > .3 and pen > dentro_.get(i, 0): dentro_[i] = pen
        novas_ = {}
        for i, pen in dentro_.items():
            w = math.floor(W[i] * 2 + .5) / 2; nw = math.floor((w - 2 * (pen - .28)) * 2) / 2; h = S[i][1]["tags"]["highway"]
            if not mexivel[i] or w - nw > 1.5 or nw < min(w, 3.5 if h in ("service", "pedestrian", "track") else 5.5): break
            novas_[i] = nw
        else:
            for i, nw in novas_.items(): cede[i] = min(nw, cede.get(i, 99))
    for i, nw in cede.items(): W[i] = min(W[i], nw)
    alisa()
    # um pedaço por (largura de meio metro, calçada)
    por = defaultdict(list)
    for i, s in enumerate(S): por[s[0]].append(i)
    def enxuga(nos):
        if len(nos) < 3: return nos
        a, b = Q[nos[0]], Q[nos[-1]]; l = math.dist(a, b) or 1
        d_ = [abs((Q[n][0] - a[0]) * (b[1] - a[1]) - (Q[n][1] - a[1]) * (b[0] - a[0])) / l for n in nos[1:-1]]; k = max(range(len(d_)), key=d_.__getitem__) + 1
        return [nos[0], nos[-1]] if d_[k - 1] < .12 else enxuga(nos[:k + 1])[:-1] + enxuga(nos[k:])
    def limpa(nos):
        saida_, ini = [nos[0]], 0
        for i in range(1, len(nos)):
            if nos[i] >= 0 or i == len(nos) - 1: saida_ += enxuga(nos[ini:i + 1])[1:]; ini = i
        return saida_
    saida, feitas = [], set()
    for e, nos, w, cal in vs0:
        if e["id"] not in alvo: saida.append((e, nos, w, cal)); continue
        if e["id"] in feitas: continue
        feitas.add(e["id"]); l = por[e["id"]]; h = e["tags"]["highway"]
        ws = [math.floor(W[i] * 2 + .5) / 2 for i in l]
        cs = [C[i] for i in l]; cs = [statistics.median_low(cs[max(0, k - 5):k + 6]) for k in range(len(cs))]
        if h == "service": cs = [0] * len(cs)
        elif h in ("primary", "secondary", "tertiary", "residential", "unclassified", "living_street"): cs = [1.0 if v <= 5 and c < .8 else c for c, v in zip(cs, ws)]
        pedacos = []
        for i, v, c in zip(l, ws, cs):
            a, b = S[i][2], S[i][3]
            if pedacos and pedacos[-1][1] == v and pedacos[-1][2] == c and pedacos[-1][0][-1] == a: pedacos[-1][0].append(b)
            else: pedacos.append([[a, b], v, c])
        saida += [(e, limpa(nos_), v, c) for nos_, v, c in pedacos]
    # o que sobrou de degrau depois de enxugar os pontos: o pedaço mais largo cede
    Sb_ = trechos(P, vs0); de_base = []
    for i, j, _ in vizinhos(P, Sb_):
        if abs(Sb_[i][4] - Sb_[j][4]) > 1.5: de_base.append(P[({Sb_[i][2], Sb_[i][3]} & {Sb_[j][2], Sb_[j][3]}).pop()])
    for _ in range(20):
        F = []
        for k, (e, nos, w, cal) in enumerate(saida): F += [t_ + [k] for t_ in trechos(Q, [(e, nos, w, cal)])]
        mudou = False
        for i, j, _lim in vizinhos(Q, F):
            if F[i][4] < F[j][4]: i, j = j, i
            if F[i][4] - F[j][4] <= 1.5: continue
            n = ({F[i][2], F[i][3]} & {F[j][2], F[j][3]}).pop()
            if any(math.dist(Q[n], q) <= 15 for q in de_base): continue
            for quem, v in ((F[i], F[j][4] + 1.5), (F[j], F[i][4] - 1.5)):
                if quem[0] in alvo and not parada(quem[1]["tags"]):
                    e, nos, w, cal = saida[quem[5]]; saida[quem[5]] = (e, nos, v, cal); mudou = True; break
        if not mudou: break
    return Q, saida

def ajusta(P, saida, tipos):
    """acertos pontuais vistos na ortofoto: estreita ou desloca uma via perto de um ponto ([via ou lista de vias, x, y, raio, largura, dx, dy]; na lista o nó comum anda uma vez só) e acrescenta as que faltam no mapa"""
    novo = -10 ** 9
    for via, x, y, r, larg, dx, dy, _ in COR.get("ajustes", []):
        mexidos = set(); fim = []; vias = via if isinstance(via, list) else [via]
        for e, nos, w, cal in saida:
            if e["id"] not in vias or all(math.dist((x, y), perto_seg((x, y), P[a], P[b])) >= r for a, b in zip(nos, nos[1:])): fim.append((e, nos, w, cal)); continue
            d_ = [nos[0]]
            for a, b in zip(nos, nos[1:]):
                k = max(1, math.ceil(math.dist(P[a], P[b]) / 3)) if math.dist((x, y), perto_seg((x, y), P[a], P[b])) < r else 1      # só os trechos ao alcance do ajuste
                for j in range(1, k): P[novo] = (P[a][0] + (P[b][0] - P[a][0]) * j / k, P[a][1] + (P[b][1] - P[a][1]) * j / k); d_.append(novo); novo -= 1
                d_.append(b)
            pedacos = []
            for a, b in zip(d_, d_[1:]):
                dist = math.dist((x, y), ((P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2)); v = w
                if larg and dist < r: v = min(larg_de(e, w), math.floor((larg + max(0, dist - r / 2) * .5) * 2) / 2)
                if pedacos and pedacos[-1][1] == v: pedacos[-1][0].append(b)
                else: pedacos.append([[a, b], v])
            mexidos.update(d_); fim += [(e, n_, v, cal) for n_, v in pedacos]
        saida = fim
        for n in mexidos:
            f = max(0, min(1, (r - math.dist((x, y), P[n])) / (r / 2)))
            if f: P[n] = (P[n][0] + dx * f, P[n][1] + dy * f)
    def enxuga(nos):      # dos pontos que o ajuste acrescentou só ficam os que dobram a rua em mais de 6 cm; os do mapa ficam todos
        if len(nos) < 3: return nos
        a, b = P[nos[0]], P[nos[-1]]
        i = next((i for i in range(1, len(nos) - 1) if nos[i] > -10 ** 9), None) or max(range(1, len(nos) - 1), key=lambda i: math.dist(P[nos[i]], perto_seg(P[nos[i]], a, b)))
        if nos[i] <= -10 ** 9 and math.dist(P[nos[i]], perto_seg(P[nos[i]], a, b)) < .06: return [nos[0], nos[-1]]
        return enxuga(nos[:i + 1])[:-1] + enxuga(nos[i:])
    saida = [(e, enxuga(nos), w, cal) for e, nos, w, cal in saida]
    for k, (h, larg, pts, _) in enumerate(COR.get("novas", [])):
        if h not in tipos: continue
        nos = []
        for q in pts: P[novo] = tuple(q); nos.append(novo); novo -= 1
        for fim in (0, -1):      # a ponta que chega a menos de 6 m do eixo de outra rua se liga a ele, com um nó comum
            p = P[nos[fim]]; perto = min(((math.dist(p, perto_seg(p, P[a], P[b])), j, i) for j, (e, n_, *_) in enumerate(saida) if not parada(e["tags"]) and e["tags"]["highway"] not in ("service", "track") for i, (a, b) in enumerate(zip(n_, n_[1:]))), default=(99,))
            if perto[0] > 6: continue
            _, j, i = perto; e, n_, w, cal = saida[j]; P[novo] = perto_seg(p, P[n_[i]], P[n_[i + 1]]); saida[j] = (e, [*n_[:i + 1], novo, *n_[i + 1:]], w, cal)
            nos = [novo, *nos] if fim == 0 else [*nos, novo]; novo -= 1
        saida.append(({"type": "way", "id": -1 - k, "tags": {"highway": h}, "nodes": nos}, nos, larg, 0))
    return P, saida

def fixa(P, saida):
    """avenidas cujo eixo ruas_cru calcula pela parede mais próxima: qualquer prédio mexido as deslocava. COR["fixas"] guarda o traçado conferido: {via: [[largura, calçada, [[nó ou 0, x, y]...]]...]}"""
    fx = COR.get("fixas", {}); novo = -2 * 10 ** 9; feito = set(); fim = []
    for v in saida:
        k = str(v[0]["id"])
        if k not in fx: fim.append(v); continue
        if k in feito: continue
        feito.add(k); ant = None
        for w, cal, pts in fx[k]:
            nos = []
            for i, (n, x, y) in enumerate(pts):
                if not n and not i and ant: n = ant      # o ponto novo em que um pedaço acaba é o mesmo em que o outro começa
                elif not n: n = novo; novo -= 1
                P[n] = (x, y); nos.append(n)
            ant = nos[-1]; fim.append((v[0], nos, w, cal))
    return P, fim

ANTES = []      # (P, vias) de antes do passo foto22
def foto22(P, saida):
    """desvio medido contra a ortofoto de 2022, por último: COR["foto22"] = {via: [[x, y, desvio para a esquerda]...]}, pontos na ordem da via; entre eles o desvio varia em linha reta, fora deles não muda nada.
    COR["larg22"] = {via: [[x0, y0, x1, y1, largura ou null, calçada ou null]...]}: largura constante no intervalo. As duas saem de uma conta só, que alisa o desvio ao longo da rua inteira.
    COR["ponte22"] = {via: [[x, y], [x, y]]}: extremos do tabuleiro medidos na foto; a ponte inteira vai para a reta entre eles.
    Ponte, túnel, elevado e rotatória (`parada`) não entram nas outras duas nem que estejam na tabela, e os nós deles não se movem. O nó comum anda uma vez só, para onde satisfaz as duas ruas; a que cruza apenas estica ou encurta no próprio rumo."""
    tab, larg = COR.get("foto22", {}), COR.get("larg22", {}); novo = -3 * 10 ** 9; pede = defaultdict(list); fim = []; viz = defaultdict(list); preso = {n for e, nos, *_ in saida if parada(e["tags"]) for n in nos}
    ANTES.clear(); ANTES.append((dict(P), list(saida)))      # a conferência compara com isto
    por = defaultdict(list); reta = {}
    for v in saida: por[v[0]["id"]].append(v)
    for wid, (a, b) in COR.get("ponte22", {}).items():
        nos = [n for _, ns, *_ in por.get(int(wid), []) for n in ns]; nos = [n for i, n in enumerate(nos) if not i or n != nos[i - 1]]; s = [0]
        for p, q in zip(nos, nos[1:]): s.append(s[-1] + math.dist(P[p], P[q]))
        for n, x in zip(nos, s): f = x / s[-1]; reta[n] = (a[0] + (b[0] - a[0]) * f - P[n][0], a[1] + (b[1] - a[1]) * f - P[n][1])
    for wid, l in por.items():
        T, Z = tab.get(str(wid), []), larg.get(str(wid), [])
        if not T and not Z or parada(l[0][0]["tags"]):
            fim += l
            for _, nos, *_ in l:
                for a, b in zip(nos, nos[1:]): viz[a].append((a, b)); viz[b].append((a, b))
            continue
        S = [(a, b) for _, nos, *_ in l for a, b in zip(nos, nos[1:])]; ac = [0]
        for a, b in S: ac.append(ac[-1] + math.dist(P[a], P[b]))
        def onde(q):
            m = min(range(len(S)), key=lambda i: math.dist(q, perto_seg(q, P[S[i][0]], P[S[i][1]]))); return ac[m] + math.dist(P[S[m][0]], perto_seg(q, P[S[m][0]], P[S[m][1]]))
        C = sorted((onde(t[:2]), t[2]) for t in T); F = [(*sorted((onde(z[:2]), onde(z[2:4]))), z[4], z[5]) for z in Z]; corte = sorted({q for z in F for q in z[:2]})
        def vale(s):
            if not C or s < C[0][0] - .6 or s > C[-1][0] + .6: return 0
            s = min(max(s, C[0][0]), C[-1][0]); return next((a[1] + (b[1] - a[1]) * (s - a[0]) / max(b[0] - a[0], .01) for a, b in zip(C, C[1:]) if s <= b[0] + .01), C[-1][1])
        i = 0
        for e, nos, w, cal in l:
            ped = []; w = larg_de(e, w)
            for a, b in zip(nos, nos[1:]):
                s0, s1 = ac[i], ac[i + 1]; i += 1; L = s1 - s0; k = max(1, math.ceil(L / 5)) if C and s1 > C[0][0] - 5 and s0 < C[-1][0] + 5 else 1; ant = a
                n_ = (-(P[b][1] - P[a][1]) / (L or 1), (P[b][0] - P[a][0]) / (L or 1)); A, B = P[a], P[b]
                q = [s0 + L * j / k for j in range(k + 1)]; q = q[:1] + sorted([x for x in q[1:-1] if all(abs(x - c) > 1.5 for c in corte)] + [c for c in corte if s0 + 1 < c < s1 - 1]) + q[-1:]
                for j in range(1, len(q)):
                    n = b if j == len(q) - 1 else novo
                    if n != b: t = (q[j] - s0) / (L or 1); P[n] = (A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t); novo -= 1
                    for no, s in ((ant, q[j - 1]), (n, q[j])): pede[no].append((n_, vale(s)))
                    m = (q[j - 1] + q[j]) / 2; z = next((z for z in F if z[0] <= m <= z[1]), None); nw = z[2] if z and z[2] is not None else w; nc = z[3] if z and z[3] is not None else cal
                    if ped and ped[-1][1:] == [nw, nc]: ped[-1][0].append(n)
                    else: ped.append([[ant, n], nw, nc])
                    ant = n
            fim += [(e, n, v, c) for n, v, c in ped]
    anda = {}
    for no, l in pede.items():
        if no in preso or not any(d for _, d in l): continue
        for a, b in viz.get(no, ()):      # a rua fora da tabela segura o nó de lado
            L = math.dist(P[a], P[b])
            if L > .05: l.append(((-(P[b][1] - P[a][1]) / L, (P[b][0] - P[a][0]) / L), 0))
        M = np.zeros((2, 2)); v = np.zeros(2)
        for n_, d in l: M += np.outer(n_, n_); v += np.array(n_) * d
        q, U = np.linalg.eigh(M); anda[no] = U @ (U.T @ v * q / (q * q + .04))      # ruas quase no mesmo rumo não dizem nada do quanto andar ao longo delas
    anda.update(reta)
    for no, t in anda.items(): P[no] = (P[no][0] + float(t[0]), P[no][1] + float(t[1]))
    def enxuga(nos):
        if len(nos) < 3: return nos
        a, b = P[nos[0]], P[nos[-1]]; i = next((i for i in range(1, len(nos) - 1) if nos[i] > -3 * 10 ** 9), None) or max(range(1, len(nos) - 1), key=lambda i: math.dist(P[nos[i]], perto_seg(P[nos[i]], a, b)))
        if nos[i] <= -3 * 10 ** 9 and math.dist(P[nos[i]], perto_seg(P[nos[i]], a, b)) < .06: return [nos[0], nos[-1]]
        return enxuga(nos[:i + 1])[:-1] + enxuga(nos[i:])
    def folga(nos):      # ponto acrescentado a menos de 3 m de um nó do mapa faria uma dobra curta no encontro
        return [n for k, n in enumerate(nos) if k in (0, len(nos) - 1) or n > -3 * 10 ** 9 or all(m <= -3 * 10 ** 9 or math.dist(P[n], P[m]) > 3 for m in (nos[max(0, k - 2):k] + nos[k + 1:k + 3]))]
    sai = []
    for e, nos, w, cal in fim:
        if str(e["id"]) not in tab or parada(e["tags"]): sai.append((e, nos, w, cal)); continue
        if sai and sai[-1][0] is e and sai[-1][1][-1] == nos[0] < 0 and len(sai[-1][1]) == 2 and math.dist(*(P[n] for n in sai[-1][1])) < 1.5 and abs(larg_de(e, sai[-1][2]) - larg_de(e, w)) < .6: nos = [sai.pop()[1][0]] + nos[1:]      # pedaço de menos de 1,5 m fica com a largura do seguinte
        sai.append((e, enxuga(folga(nos)), w, cal))
    return P, afunila(P, sai)

def meio_da_quadra(vs):
    """{nó: [(índice do pedaço, 0 começo ou -1 fim), (idem)]} onde só dois pedaços se encontram, ponta com ponta: a rua continua, sem cruzamento"""
    usa, at = defaultdict(int), defaultdict(list)
    for k, (e, nos, *_) in enumerate(vs):
        for n in set(nos): usa[n] += 1
        if len(nos) > 1 and nos[0] != nos[-1]: at[nos[0]].append((k, 0)); at[nos[-1]].append((k, -1))
    return {n: l for n, l in at.items() if len(l) == 2 and usa[n] == 2}

def afunila(P, vs):
    """largura que muda 1,5 m ou mais no meio da quadra vira funil: a partir do degrau, o lado largo ganha 0,5 m a cada 5 m (1 m, se o degrau passa de 2 m), atravessando os pedaços curtos; se o largo é ponte, é o estreito que abre"""
    vs = [list(v) for v in vs]; novo = -4 * 10 ** 9; preso = lambda k: parada(vs[k][0]["tags"]) or "width" in vs[k][0]["tags"]
    for _ in range(400):
        M = meio_da_quadra(vs); W = lambda k: larg_de(vs[k][0], vs[k][2]); feito = False
        for n, l in M.items():
            (a, fa), (b, fb) = l
            if abs(W(a) - W(b)) < 1.45: continue
            if W(a) < W(b): (a, fa), (b, fb) = (b, fb), (a, fa)      # a = largo, b = estreito
            abre = preso(a)
            if abre and preso(b): continue
            k, fim, w0, passo = (b, fb, W(a), .5) if abre else (a, fa, W(b), .5 if W(a) - W(b) < 2.25 else 1); passo = -passo if abre else passo; v = w0 + passo; no = n; s = 0
            while True:      # anda pela rua, cortando de 5 em 5 m
                e, nos, w, cal = vs[k]; w = W(k)
                if preso(k) or (w >= v if abre else w <= v): break
                q = nos if fim == 0 else nos[::-1]; peca = [q[0]]; resto = None
                for x, y in zip(q, q[1:]):
                    L = math.dist(P[x], P[y])
                    if s + L >= 5 - 1e-6:
                        if s + L - 5 < 1: peca.append(y); resto = q[q.index(y, 1):]
                        elif 5 - s < 1 and len(peca) > 1: resto = q[q.index(x, 1):]
                        else: f = (5 - s) / L; A, B = P[x], P[y]; P[novo] = (A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f); peca.append(novo); resto = [novo] + q[q.index(y, 1):]; novo -= 1
                        break
                    s += L; peca.append(y)
                if resto is None or len(resto) < 2:      # o pedaço acabou: segue no seguinte, se a rua continua
                    vs[k][2] = v; fimno = q[-1]
                    if resto is not None: v += passo; s = 0
                    m = M.get(fimno)
                    if not m or fimno == n: break
                    k, fim = next((t for t in m if t[0] != k), (None, 0))
                    if k is None: break
                    continue
                r = [e, resto if fim == 0 else resto[::-1], vs[k][2], cal]; vs[k] = [e, peca if fim == 0 else peca[::-1], v, cal]; vs.insert(k + 1 if fim == 0 else k, r); k = k + 1 if fim == 0 else k; v += passo; s = 0
                M = {}      # os índices mudaram: o resto fica para a próxima volta
            feito = True; break
        if not feito: break
    return [tuple(v) for v in vs]

FEITO = []
def ruas_osm(tipos):
    if not COR.get("tracado"): return ajusta(*ruas_cru(tipos), tipos)
    if not FEITO: FEITO.append(regras())
    Q, saida = FEITO[0]
    return foto22(*fixa(*ajusta(dict(Q), [v for v in saida if v[0]["tags"]["highway"] in tipos], tipos)))

def ruas_cru(tipos):
    """vias do OSM com as correções: ({nó: (x, y)}, [(elemento, [nós], largura medida ou None)]).
    As avenidas largas não são simétricas em volta do eixo do mapa: cada meia pista para a 1,5 m da parede mais próxima (o eixo se desloca; faltando espaço, estreita)."""
    from rasterio.warp import transform
    bruto = json.load(open(FONTE / "osm.json", encoding="utf8"))["elements"] + json.load(open(Path(__file__).with_name("osm_borda.json"), encoding="utf8"))["elements"]
    vs = [e for e in bruto if e["type"] == "way" and e.get("tags", {}).get("highway") in tipos and e["tags"].get("area") != "yes" and e["id"] not in FORA]
    ids, pos = [], {}
    for e in vs:
        for i, q in zip(e["nodes"], e["geometry"]):
            if i not in pos: pos[i] = (q["lon"], q["lat"]); ids.append(i)
    X, Y = transform("EPSG:4326", "EPSG:32722", [pos[i][0] for i in ids], [pos[i][1] for i in ids])
    pos = {i: (a - CX, b - CY) for i, a, b in zip(ids, X, Y)}
    solto = -5 * 10 ** 8
    for e in vs:      # via que o mapa desenha fora do lugar: os pontos vêm da tabela "mapa" (nó do OSM, ou 0 para ponto novo)
        m = COR.get("mapa", {}).get(str(e["id"]))
        if m:
            e["nodes"] = []
            for no, x, y in m[1]:
                if not no: no = solto; solto -= 1
                pos[no] = (x, y); e["nodes"].append(no)
    for e in vs:      # acesso que acaba dentro de um prédio: a ponta recua
        m = COR.get("aparar", {}).get(str(e["id"]))
        if m:
            a, b = pos[e["nodes"][-2]], pos[e["nodes"][-1]]; f = max(0, 1 - m / math.dist(a, b)); pos[e["nodes"][-1]] = (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
    TRAC = COR.get("tracado", {})
    raio = fachadas(); desvio = defaultdict(list); largas = {}; novo = -1
    for e in vs:
        t = e["tags"]
        if str(e["id"]) in TRAC or t.get("name") not in COR["largura"]["nomes"] or t.get("lanes") not in COR["largura"]["por_faixas"] or t.get("bridge", "no") != "no" or t.get("tunnel", "no") != "no": continue
        W_ = largura(t, 10)
        nos = [e["nodes"][0]]
        for a, b in zip(e["nodes"], e["nodes"][1:]):
            pa, pb = pos[a], pos[b]; k = max(1, math.ceil(math.dist(pa, pb) / 5))
            for j in range(1, k): pos[novo] = (pa[0] + (pb[0] - pa[0]) * j / k, pa[1] + (pb[1] - pa[1]) * j / k); nos.append(novo); novo -= 1
            nos.append(b)
        lim, nor = [], []
        for i, no in enumerate(nos):
            a, b = pos[nos[max(0, i - 1)]], pos[nos[min(len(nos) - 1, i + 1)]]; l = math.dist(a, b) or 1; u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); n = (-u[1], u[0]); c = pos[no]
            d = []
            for s_ in (1, -1):
                m = min(raio((c[0] + u[0] * f, c[1] + u[1] * f), (n[0] * s_, n[1] * s_)) for f in (-2, 0, 2))
                d.append(m if m >= 2.5 else 14)      # parede em cima do eixo é erro do contorno, não da rua
            lim.append((d[0] - 1.5, d[1] - 1.5)); nor.append(n)
        def cabe(i, v):
            hl, hr = lim[i]
            return min(max(v, W_ / 2 - hr), hl - W_ / 2) if hl + hr >= W_ else (hl - hr) / 2
        corta = lambda v: max(-3.5, min(3.5, v))
        d_ = [corta(cabe(i, 0)) for i in range(len(nos))]
        for _ in range(3): d_ = [corta(cabe(i, sum(d_[max(0, i - 2):i + 3]) / len(d_[max(0, i - 2):i + 3]))) for i in range(len(nos))]
        larg = [max(7.5, min(W_, 2 * min(lim[i][0] - d_[i], lim[i][1] + d_[i]))) for i in range(len(nos))]
        for i, no in enumerate(nos): desvio[no].append((nor[i][0] * d_[i], nor[i][1] * d_[i]))
        largas[e["id"]] = (nos, larg)
    for no, l in desvio.items(): pos[no] = (pos[no][0] + sum(v[0] for v in l) / len(l), pos[no][1] + sum(v[1] for v in l) / len(l))
    def enxuga(nos):      # tira os pontos acrescentados que não mudam o traçado em mais de 25 cm (o montaRuas não põe carro em trecho curto)
        if len(nos) < 3: return nos
        a, b = pos[nos[0]], pos[nos[-1]]; l = math.dist(a, b) or 1
        longe = max(range(1, len(nos) - 1), key=lambda i: abs((pos[nos[i]][0] - a[0]) * (b[1] - a[1]) - (pos[nos[i]][1] - a[1]) * (b[0] - a[0])) / l)
        if abs((pos[nos[longe]][0] - a[0]) * (b[1] - a[1]) - (pos[nos[longe]][1] - a[1]) * (b[0] - a[0])) / l < .25: return [nos[0], nos[-1]]
        return enxuga(nos[:longe + 1])[:-1] + enxuga(nos[longe:])
    def limpa(nos):      # os nós do mapa ficam (são cruzamentos e curvas); só os acrescentados podem sair
        saida_, ini = [nos[0]], 0
        for i in range(1, len(nos)):
            if nos[i] >= 0 or i == len(nos) - 1: saida_ += enxuga(nos[ini:i + 1])[1:]; ini = i
        return saida_
    saida = []
    for e in vs:
        if str(e["id"]) in TRAC:      # traçado, largura e calçada medidos na faixa pública (entre as quadras da prefeitura)
            for w_, cal, pts in TRAC[str(e["id"])]:
                nos = []
                for no, x, y in pts:
                    if not no: no = novo; novo -= 1
                    pos[no] = (x, y); nos.append(no)
                saida.append((e, nos, w_, 0 if e["tags"]["highway"] == "service" else cal))      # acesso e pátio não têm calçada
            continue
        if e["id"] not in largas: saida.append((e, e["nodes"], None, 0)); continue
        nos, larg = largas[e["id"]]; pedacos = []      # um pedaço por largura (meio metro); pedaço com menos de 15 m se junta ao vizinho, na menor largura
        for i in range(len(nos) - 1):
            w_ = math.floor(min(larg[i], larg[i + 1]) * 2) / 2; l = math.dist(pos[nos[i]], pos[nos[i + 1]])
            if pedacos and (pedacos[-1][2] == w_ or pedacos[-1][3] < 15 and abs(pedacos[-1][2] - w_) <= 1.5): q = pedacos[-1]; q[1] = i + 1; q[2] = min(q[2], w_); q[3] += l
            else: pedacos.append([i, i + 1, w_, l])
        while len(pedacos) > 1 and pedacos[-1][3] < 15 and abs(pedacos[-1][2] - pedacos[-2][2]) <= 1.5: f = pedacos.pop(); q = pedacos[-1]; q[1] = f[1]; q[2] = min(q[2], f[2]); q[3] += f[3]
        for i, j, w_, _ in pedacos: saida.append((e, limpa(nos[i:j + 1]), w_, 0))
    return pos, saida

def grava(nome, *partes):
    b = b"".join(np.ascontiguousarray(p).tobytes() for p in partes); z = gzip.compress(b, 9); (D / nome).write_bytes(z); print(f"{nome}: {len(b)/1e6:.2f} MB -> {len(z)/1e6:.2f} MB")
def planos(a):
    """uint16 -> diferença na linha, bytes altos e baixos separados (comprime muito melhor)"""
    a = a.astype(np.uint16); d = np.diff(a, axis=-1, prepend=0).astype(np.uint16); return np.stack([(d >> 8).astype(np.uint8), (d & 255).astype(np.uint8)])

if fazer & {"relevo", "entorno"}:
    mdt = np.load(FONTE / "sc" / "MDT-2012.npy"); n = len(mdt); ruim = mdt < 100; mdt[ruim] = np.median(mdt[~ruim]); z0 = float(mdt[n // 2 - 5:n // 2 + 5, n // 2 - 5:n // 2 + 5].mean()); mdt -= z0
    g8 = np.arange(-R, R + 1, 8, dtype=np.float32); X, Y = np.meshgrid(g8, g8)     # linha 0 = sul
    z8 = map_coordinates(gaussian_filter(mdt, 1.6), [(R - Y) / 2 - .5, (X + R) / 2 - .5], order=1, mode="nearest"); print("z", z8.min(), z8.max(), "z0", z0)
    if "relevo" in fazer:
        import relevo_sul; sobe = relevo_sul.calcula(z8); relevo_sul.guarda(sobe); print("margem sul do Jardim América: sobe", round((sobe > .1).sum() * .0064, 1), "ha, no máximo", round(sobe.max(), 1), "m")
        grava("relevo.bin", planos(np.round((z8 + 50) * 50) + np.round(sobe * 50)))    # 2 cm

if "entorno" in fazer:   # relevo real em volta (Terrain Tiles, z11), só para o horizonte
    from rasterio.warp import transform
    L, P = 24000, 200; g = np.arange(-L, L + 1, P, dtype=np.float64); X, Y = np.meshgrid(g, g); lon, lat = transform("EPSG:32722", "EPSG:4326", list(X.ravel() + CX), list(Y.ravel() + CY))
    Z = 11; m = 2 ** Z; tx = (np.array(lon) + 180) / 360 * m; ty = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * m; x0, y0 = int(tx.min()), int(ty.min()); nx, ny = int(tx.max()) - x0 + 1, int(ty.max()) - y0 + 1; mos = np.zeros((ny * 256, nx * 256))
    for i in range(nx):
        for j in range(ny):
            f = CACHE / f"t{Z}_{x0+i}_{y0+j}.png"
            if not f.exists(): f.write_bytes(urllib.request.urlopen(urllib.request.Request(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x0+i}/{y0+j}.png", headers={"User-Agent": "terrain-study/1.0"}), timeout=60).read())
            a = np.asarray(Image.open(f).convert("RGB")).astype(float); mos[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    z = map_coordinates(mos, [(ty - y0) * 256 - .5, (tx - x0) * 256 - .5], order=1, mode="nearest").reshape(X.shape) - z0
    cx_, cy_ = np.clip(X, -R, R), np.clip(Y, -R, R); dentro = map_coordinates(z8, [(cy_ + R) / 8, (cx_ + R) / 8], order=1); aqui = map_coordinates(z, [(cy_ + L) / P, (cx_ + L) / P], order=1)
    fora = np.hypot(X - cx_, Y - cy_); z = z + (dentro - aqui) * np.exp(-fora / 1500)     # emenda com o relevo de SC na borda
    z = np.where((abs(X) < R) & (abs(Y) < R), z8.min() - 40, z); print("entorno", z.min(), z.max()); grava("entorno.bin", planos(np.round((z + 300) * 20)))

if "predios" in fazer:
    c = np.load(FONTE / "foto.npz"); n_ = c["n"]; P_ = c["P"]; N = len(n_); off = np.r_[0, np.cumsum(n_)[:-1]]; cen = np.add.reduceat(P_, off) / n_[:, None]
    # agrupa por quadrante de 800 m (o site monta uma malha por quadrante)
    qd = (np.clip((cen[:, 1] + R) // 800, 0, 12) * 13 + np.clip((cen[:, 0] + R) // 800, 0, 12)).astype(int); o = np.argsort(qd, kind="stable")
    base = np.round((c["zmin"][o] - 1 + 50) * 50); alt = np.round((c["h"][o] + c["zmed"][o] - c["zmin"][o] + 1) * 100)
    import predios_ajustes, relevo_sul; z1 = predios_ajustes.chao(P_); z0_ = z1 - relevo_sul.subiu(P_[:, 0], P_[:, 1]); f_ = (np.minimum.reduceat(z1, off) - np.minimum.reduceat(z0_, off))[o]      # onde o chão subiu (relevo_sul.py), a base sobe e o telhado, medido na superfície, fica (com 2,4 m de parede no mínimo)
    alto1, alto0 = (np.maximum.reduceat(v, off)[o] for v in (z1, z0_)); antes = base / 50 - 50 + alt / 100 - alto0; base += np.round(f_ * 50); sobra = base / 50 - 50 + alt / 100 - f_ - alto1      # parede do lado em que o chão é mais alto
    alt = np.where(f_ > 0, np.round(alt - (f_ - np.maximum(np.minimum(antes, 2.4) - sobra, 0)) * 100), alt)
    fl = (c["tel"][o] | (c["existia"][o].astype(int) << 2) | ((c["uni"][o] + 1) << 3)).astype(np.uint8); pts = np.concatenate([P_[off[k]:off[k] + n_[k]] for k in o]); pts = np.round(pts * 5).astype(np.int16)
    print("prédios", N, "pontos", len(pts), "alt máx", alt.max() / 100)
    grava("predios.bin", np.array([N, len(pts)], np.uint32), qd[o].astype(np.uint8), n_[o].astype(np.uint8), fl, np.round(c["andar"][o] * 10).astype(np.uint8), *[planos(v[None]) for v in (base, alt)], *[planos((pts[:, i].astype(np.int32) + 32768)[None]) for i in (0, 1)])

if "arvores" in fazer:
    t = np.load(FONTE / "v2" / "arvores2.npz"); x, y = t["x"], t["y"]; ok = (abs(x) < R - 4) & (abs(y) < R - 4); x, y, h, r, cor = x[ok], y[ok], t["h"][ok], t["r"][ok], t["cor"][ok]
    import arvores; x, y, h, r, cor, conta = arvores.corrige(x, y, h, r, cor); print("árvores corrigidas:", {k: int(v.sum()) for k, v in conta.items()})     # água, pista, prédio, sombra de torre
    (D / "malha" / "sem_arvore.json").write_text("[]", encoding="utf8")     # nenhuma na pista; o passo malha refaz a lista se as ruas mudarem
    qd = ((y + R) // 200).astype(int) * 52 + ((x + R) // 200).astype(int); o = np.lexsort((x, qd)); x, y, h, r, cor, qd = x[o], y[o], h[o], r[o], cor[o], qd[o]
    ini = np.searchsorted(qd, np.arange(2705)).astype(np.uint32); grava("arvores.bin", np.array([len(x)], np.uint32), ini, planos(np.round((x + R) * 6)[None]), planos(np.round((y + R) * 6)[None]), np.round(np.clip(h, 0, 50) * 5).astype(np.uint8), np.round(r * 30).astype(np.uint8), cor[:, 0], cor[:, 1], cor[:, 2]); print("árvores", len(x))

if "agua" in fazer:
    from PIL import ImageDraw, ImageFilter
    a = Image.open(FONTE / "v2" / "agua.png").convert("L"); k = a.width / 10400; tira = Image.new("L", a.size); d = ImageDraw.Draw(tira)
    for r in ([(15, -95), (95, -95), (110, -160), (85, -245), (25, -245), (15, -190)], [(335, -245), (430, -225), (440, -262), (420, -310), (335, -300)]):   # terra e asfalto que a máscara leu como água
        d.polygon([((x + 5200) * k, (5200 - y) * k) for x, y in r], fill=255)
    a.paste(0, mask=tira); ImageDraw.Draw(a).polygon([((x + 5200) * k, (5200 - y) * k) for x, y in [(402, -392), (440, -371), (472, -378), (502, -402), (484, -434), (476, -444), (440, -418)]], fill=255)   # rio embaixo do Elevado José Thomé
    a.save(D / "agua.webp", quality=80, method=6)
    subprocess.run([sys.executable, "-X", "utf8", str(Path(__file__).with_name("agua.py"))], check=True)     # tira a água falsa da cidade toda

if "fachada" in fazer:
    Image.open(FONTE / "v2" / "fachada_cor.png").save(D / "fachada_cor.webp", quality=88, method=6); Image.open(FONTE / "v2" / "fachada_mapa.png").save(D / "fachada_mapa.webp", quality=92, method=6)

if "ruas" in fazer:   # nome da rua embaixo do drone + lugares
    from rasterio.warp import transform
    el = json.loads((FONTE / "osm.json").read_text(encoding="utf-8"))["elements"]; ruas = {}
    for e in el:
        t = e.get("tags", {}); g = e.get("geometry")
        if t.get("highway") and t.get("name") and g and t["highway"] not in ("footway", "path", "steps"):
            x, y = transform("EPSG:4326", "EPSG:32722", [p["lon"] for p in g], [p["lat"] for p in g]); q = [[round(a - CX), round(b - CY)] for a, b in zip(x, y)]
            if any(abs(a) < R and abs(b) < R for a, b in q): ruas.setdefault(t["name"], []).append([v for p in q for v in p])
    (D / "ruas.json").write_text("[\n" + ",\n".join(json.dumps([k, v], ensure_ascii=False, separators=(",", ":")) for k, v in sorted(ruas.items())) + "\n]", encoding="utf-8"); print("ruas", len(ruas))

if "fotos" in fazer:
    # foto do Estado (2012): 13x13 quadrantes de 800 m com 16 m de sobra em cada lado; os que tocam uma unidade usam a foto de 0,3 m/px
    G = Image.new("RGB", (13000, 13000))
    for r_ in (0, 1):
        for c_ in (0, 1): G.paste(Image.open(FONTE / "v2" / f"tex_cidade_q{r_}{c_}.png").convert("RGB"), (c_ * 6500, r_ * 6500))
    def sombra(im):
        """levanta um pouco a sombra quase preta e azulada da foto; o resto fica igual"""
        a = np.asarray(im).astype(np.float32) / 255; L = a @ np.array([.3, .59, .11], np.float32); w = np.clip(1 - L / .30, 0, 1)[..., None] ** 1.2; alvo = L[..., None] * np.array([1.0, 1.03, .92], np.float32) * 1.25 + np.array([.075, .085, .07], np.float32)
        return Image.fromarray((np.clip(a * (1 - w * .8) + alvo * w * .8, 0, 1) * 255).astype(np.uint8))
    U = {u: Image.open(FONTE / "v2" / f"tex_{u}.png").convert("RGB") for u in UNI}; tot = 0
    borda = Image.fromarray((np.clip(np.minimum.outer(*[np.minimum(np.arange(2666), np.arange(2666)[::-1])] * 2) / 60., 0, 1) * 255).astype(np.uint8))
    for j in range(13):          # j = 0 no sul
        for i in range(13):
            x0, y1 = -R + i * 800 - 16, -R + (j + 1) * 800 + 16; perto = [u for u, (x, y) in UNI.items() if x0 < x + 400 and x0 + 832 > x - 400 and y1 > y - 400 and y1 - 832 < y + 400]; lado = 2048 if perto else 1024
            px = lambda x: (x + R) / .8
            cx0, cy0 = px(x0), (R - y1) / .8; q = Image.new("RGB", (1040, 1040)); a = np.asarray(G.crop((max(0, int(cx0)), max(0, int(cy0)), min(13000, int(cx0) + 1040), min(13000, int(cy0) + 1040)))); pe = max(0, -int(cx0)); pc = max(0, -int(cy0)); a = np.pad(a, ((pc, 1040 - pc - a.shape[0]), (pe, 1040 - pe - a.shape[1]), (0, 0)), mode="edge")
            q = Image.fromarray(a).resize((lado, lado), Image.LANCZOS)
            for u in perto:
                x, y = UNI[u]; k = lado / 832; w = round(800 * k); q.paste(U[u].resize((w, w), Image.LANCZOS), (round((x - 400 - x0) * k), round((y1 - y - 400) * k)), borda.resize((w, w)))
            f = F / f"{i}_{j}.webp"; sombra(q).save(f, quality=72 if perto else 70, method=5); tot += f.stat().st_size
    sombra(G.resize((2048, 2048), Image.LANCZOS)).save(F / "base.webp", quality=74, method=6); print("fotos MB", tot / 1e6, "base", (F / "base.webp").stat().st_size / 1e6)

if "horizonte" in fazer:   # foto das montanhas (48 x 48 km): Sentinel-2 aberto na AWS, com a cor igualada à foto de dentro
    from rasterio.transform import from_origin
    from rasterio.warp import reproject, Resampling
    from scipy.ndimage import binary_dilation
    L, N = 24000, 2400; tr = from_origin(CX - L, CY + L, 20, 20)
    def cena(data, banda):      # as duas folhas (JFR e JFQ) coladas, 20 m por pixel
        f = CACHE / f"s2_{data}_{banda}.npy"
        if f.exists(): return np.load(f)
        a, m, d = np.zeros((N, N), np.uint16), int(data[5:7]), data.replace("-", "")
        sat = "2B" if data == "2026-01-03" else "2A"
        for folha in ("FR", "FQ"):
            url = f"/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/22/J/{folha}/{data[:4]}/{m}/S{sat}_22J{folha}_{d}_0_L2A/{banda}.tif"
            with rasterio.Env(AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(url, **({} if banda == "SCL" else {"OVERVIEW_LEVEL": 0})) as s:
                t = np.zeros((N, N), np.uint16); reproject(rasterio.band(s, 1), t, dst_transform=tr, dst_crs="EPSG:32722", resampling=Resampling.nearest if banda == "SCL" else Resampling.bilinear, src_nodata=0, dst_nodata=0); a = np.where(a == 0, t, a)
        np.save(f, a); return a
    import rasterio
    base = F.parent / "fotos22" / "base.webp"; base = base if base.exists() else F / "base.webp"     # a que o site mostra (orto2022.py)
    base = np.array(Image.open(base).convert("RGB").resize((520, 520), Image.BOX)).astype(np.float32)
    M = np.array([[.299, .587, .114], [-.1687, -.3313, .5], [.5, -.4187, -.0813]], np.float32); t = np.einsum("ij,hwj->ihw", M, base); dentro = slice((N - 520) // 2, (N + 520) // 2)
    def igualada(data):         # luz por quantis e cor por média e desvio (ganho limitado, senão terra nua vira roxo), medidos nos 10,4 km
        a = np.stack([cena(data, b) for b in ("B04", "B03", "B02")]); y = np.einsum("ij,jhw->ihw", M, np.clip(a.astype(np.float32) / 3200, 0, 1) ** (1 / 1.7) * 255)
        c = y[:, dentro, dentro]; val = (a[:, dentro, dentro] > 0).all(0) & (base.max(2) < 250) & (c[0] < np.percentile(c[0], 99)); q = np.linspace(0, 100, 65); o = np.empty_like(y)
        o[0] = np.interp(y[0], np.r_[0, np.percentile(c[0][val], q), 255], np.r_[0, np.percentile(t[0][val], q), 255])
        for k in (1, 2): o[k] = (y[k] - c[k][val].mean()) * min(t[k][val].std() / c[k][val].std(), 1.15) + t[k][val].mean()
        return np.clip(np.einsum("ij,jhw->ihw", np.linalg.inv(M), o), 0, 255)
    verao = igualada("2026-01-03"); inverno = igualada("2026-07-19")     # o verão é o verde da foto de dentro; o inverno só tapa as nuvens dele
    nuvem = gaussian_filter(binary_dilation(np.isin(cena("2026-01-03", "SCL"), [3, 8, 9, 10]), iterations=6).astype(np.float32), 3)
    I = Image.fromarray(np.moveaxis(verao * (1 - nuvem) + inverno * nuvem, 0, -1).astype(np.uint8))
    # o miolo (coberto pelo relevo de dentro) vai borrado, para pesar menos; a margem de 400 m fica nítida para a emenda
    m0, m1 = (N - 520) // 2 + 20, (N + 520) // 2 - 20; I.paste(I.crop((m0, m0, m1, m1)).resize((24, 24), Image.BOX).resize((m1 - m0, m1 - m0), Image.BILINEAR), (m0, m0))
    for nome, lado, q in (("entorno.webp", 2400, 62), ("entorno_p.webp", 1200, 68)):
        (I if lado == N else I.resize((lado, lado), Image.LANCZOS)).save(F / nome, quality=q, method=6); print(nome, (F / nome).stat().st_size // 1000, "kB; nuvem tapada", round(float(nuvem.mean()), 3))

if "vias" in fazer:      # ruas com largura em volta dos pontos marcados: o site pinta asfalto, calçada e faixas por cima da foto
    from rasterio.warp import transform
    AREAS = dict(centro=(640, -940, 210), terminal=(940, -910, 105), urbana=(1095, -525, 120), tecnologica=(-590, -455, 130), sede=(-1010, 2660, 260), skate=(15, -185, 110), estadio=(140, -775, 130), parque=(372, -376, 172), elevado=(75, -335, 150), tunel=(-85, -215, 80), boaesp=(-285, -20, 196), america_oeste=(810, -420, 165), america_leste=(1400, -400, 185), america_norte=(1095, -285, 120), america_sul=(855, -705, 120))
    LARG = dict(trunk=11, primary=10, secondary=10, tertiary=9, unclassified=7.5, residential=7.5, service=4.5, pedestrian=5, footway=1.8, path=1.4, trunk_link=6, primary_link=6, secondary_link=6.5, tertiary_link=6)
    sai = {}
    POS, vs = ruas_osm(LARG); PISO = pisos(vs); vs = [v for v in vs if "bridge" not in v[0]["tags"]]
    for nome, (cx, cy, m) in AREAS.items():
        l = []
        for e, nos_, medida, _ in vs:
            t = e["tags"]; X = np.array([POS[i][0] for i in nos_]); Y = np.array([POS[i][1] for i in nos_])
            if X.max() < cx - m or X.min() > cx + m or Y.max() < cy - m or Y.min() > cy + m: continue
            l.append([t["highway"], medida or largura(t, LARG[t["highway"]]), PISO[e["id"]], int(t.get("oneway") == "yes"), [round(float(v), 1) for p in zip(X, Y) for v in p]])
        if nome == "sede":   # vias internas do campus, traçadas em metros sobre a ortofoto (não estão no mapa)
            for w, q in ((5, "-986,2680 -997,2658 -1011,2636 -1018,2620 -1019,2600 -1016,2562 -1020,2550 -1038,2528 -1049,2516 -1066,2496 -1090,2489 -1150,2472 -1220,2456 -1260,2445"), (5, "-1066,2496 -1050,2487 -1020,2480 -994,2474 -980,2475 -954,2483 -928,2500 -910,2522 -884,2550 -862,2574 -850,2587 -810,2587.6 -792,2600"), (4.6, "-987,2474 -985,2440 -983,2400"), (4, "-994,2657 -960,2652 -920,2642 -898,2630 -872,2608 -852,2590"), (4.4, "-827,2587 -826,2566 -814,2554 -770,2522 -738,2500"), (4, "-1154,2860 -1156,2810 -1162,2790 -1174,2766 -1198,2736 -1212,2720 -1222,2706 -1240,2701 -1254,2707 -1259,2720 -1260,2764"), (3.6, "-1212,2722 -1160,2745 -1142,2758 -1122,2750")):
                l.append(["service", w, 1, 0, [float(v) for a in q.split() for v in a.split(",")]])
        sai[nome] = dict(c=[cx, cy, m], v=l); print(nome, len(l))
    (D / "vias.json").write_text(json.dumps(sai, separators=(",", ":")), encoding="utf8")
    import encontros; encontros.grava(encontros.das_vias())      # quem fica por cima onde o piso muda

if "malha" in fazer:  # ruas e sinalização da cidade inteira, em blocos de 400 m baixados sob demanda (site/malha.js)
    import re
    from collections import defaultdict
    from rasterio.warp import transform
    LM = 400
    LARGM = dict(trunk=11, primary=10, secondary=10, tertiary=9, unclassified=7.5, residential=7.5, living_street=7.5, service=4.5, pedestrian=5, track=3, trunk_link=6, primary_link=6, secondary_link=6.5, tertiary_link=6)
    TIPOS = list(LARGM); GRANDE = ("trunk", "primary", "secondary", "tertiary")
    pos, vs = ruas_osm(LARGM); PISO = pisos(vs)
    W = []
    for e, nos_, medida, cal in vs:
        t = e["tags"]; h = t["highway"]; piso = PISO[e["id"]]
        larg = medida or largura(t, LARGM[h])
        try: larg = min(14, max(3, float(t["width"])))
        except (KeyError, ValueError): pass
        mao = 0      # 0 = mão dupla; na mão única, o número de faixas (o site pinta as divisas)
        if t.get("oneway") == "yes" or t.get("junction") == "roundabout":
            try: mao = max(1, min(5, int(t["lanes"])))
            except (KeyError, ValueError): mao = 2 if h in GRANDE[:3] and larg >= 9 else 1
        W.append(dict(id=e["id"], n=nos_, p=[pos[i] for i in nos_], cal=cal, h=h, w=larg, piso=piso, mao=mao, nome=t.get("name"), ar=1 if ("bridge" in t and t["bridge"] != "no") or ("tunnel" in t and t["tunnel"] != "no") else 0, rot=t.get("junction") == "roundabout"))
    braços = defaultdict(list)          # nó -> [(via, índice, vizinho)]
    for k, w in enumerate(W):
        for i, no in enumerate(w["n"]):
            for j in (i - 1, i + 1):
                if 0 <= j < len(w["n"]): braços[no].append((k, i, j))
    cruz = {no for no, l in braços.items() if len(l) >= 3} | {n for n in COR["esquinas"]["nos"] if n in braços}
    # área urbana: pelo menos 3 prédios a menos de 60 m
    from scipy.spatial import cKDTree
    c_ = np.load(FONTE / "foto.npz"); n_ = c_["n"]; off = np.r_[0, np.cumsum(n_)[:-1]]; cen = np.add.reduceat(c_["P"], off) / n_[:, None]; arv = cKDTree(cen)
    urbano = lambda a, b: len(arv.query_ball_point(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 60)) >= 3
    tab_ = COR.pop("tracado", {}); pos0, vs0 = ruas_osm(LARGM); COR["tracado"] = tab_
    urbanos = defaultdict(list)
    for e, nos_, *_ in vs0:
        if str(e["id"]) not in tab_: continue
        for i, j in zip(nos_, nos_[1:]):
            a, b = pos0[i], pos0[j]
            if urbano(a, b): urbanos[e["id"]].append((((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), math.dist(a, b) / 2 + 8))
    def direcao(a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dx, dy) or 1; return dx / d, dy / d
    def anda(k, i, passo, dist):
        """ponto a `dist` metros do vértice i da via k, andando no sentido `passo`; devolve ponto, direção e quanto andou"""
        p = W[k]["p"]; feito = 0; u = (1, 0); a = p[i]
        while 0 <= i + passo < len(p):
            a, b = p[i], p[i + passo]; d = math.dist(a, b); u = direcao(a, b) if d > .01 else u
            if feito + d >= dist: return (a[0] + u[0] * (dist - feito), a[1] + u[1] * (dist - feito)), u, dist
            feito += d; i += passo
        return p[i], u, feito
    def ate_cruz(k, i, passo):
        p = W[k]["p"]; n = W[k]["n"]; feito = 0
        while 0 <= i + passo < len(p):
            feito += math.dist(p[i], p[i + passo]); i += passo
            if n[i] in cruz: return feito, n[i]
        return 1e9, None
    def meia_outra(no, k):
        u = None
        for a, i, j in braços[no]:
            if a == k: u = direcao(W[a]["p"][i], W[a]["p"][j])
        r = 0
        for a, i, j in braços[no]:
            v = direcao(W[a]["p"][i], W[a]["p"][j])
            if u is None or abs(u[0] * v[0] + u[1] * v[1]) < .8: r = max(r, W[a]["w"] / 2)
        return r or 3.75
    # nomes e esquinas (cruzamentos agrupados a 18 m com dois ou mais nomes)
    # placa só com nome de rua: via `service` costuma levar nome de estacionamento ou de estabelecimento
    DE_RUA = re.compile(r"(rua|beco|travessa|servidão|ladeira|alameda|estrada|avenida|rodovia|praça|largo)\b", re.I)     # via de serviço só leva placa se o nome for de logradouro
    for w in W: w["rua"] = w["nome"] if w["nome"] and (w["h"] not in ("service", "track") or DE_RUA.match(w["nome"])) and "estacionamento" not in w["nome"].lower() else None
    nomes = sorted({w["nome"] for w in W if w["nome"]}); nid = {n: i for i, n in enumerate(nomes)}
    grupos = []; gg = defaultdict(list)
    for no in sorted(cruz):
        x, y = pos[no]; achou = None
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for g in gg[(int(x // 40) + a, int(y // 40) + b)]:
                    if not achou and math.dist((x, y), grupos[g][0]) < 18: achou = g
        if achou is None: gg[(int(x // 40), int(y // 40))].append(len(grupos)); grupos.append([(x, y), [no]])
        else: grupos[achou][1].append(no)
    esquinas, juntas = [], []
    viz = defaultdict(list)
    for no in cruz: viz[(int(pos[no][0] // 20), int(pos[no][1] // 20))].append(no)
    for _, nos_ in grupos:
        quais = {}; meia = 0; multi = []
        for no in nos_:
            aqui = set()
            for k, i, j in braços[no]:
                w = W[k]; meia = max(meia, w["w"] / 2)
                if w["rua"]:
                    aqui.add(w["rua"]); u = direcao(w["p"][i], w["p"][j]); quais.setdefault(w["rua"], round(math.degrees(math.atan2(u[1], u[0])) % 180))
            if len(aqui) >= 2: multi.append(no)
        x = sum(pos[n][0] for n in nos_) / len(nos_); y = sum(pos[n][1] for n in nos_) / len(nos_)
        juntas.append((x, y, meia + max(math.dist((x, y), pos[n]) for n in nos_)))
        # rua que passa colada no cruzamento mas caiu em outro grupo (cruzamento largo ou desencontrado): o nome dela entra na placa
        for no in nos_:
            for gx in (-1, 0, 1):
                for gy in (-1, 0, 1):
                    for o_ in viz.get((int(pos[no][0] // 20) + gx, int(pos[no][1] // 20) + gy), ()):
                        k, i, j = braços[o_][0]
                        if math.dist(pos[no], pos[o_]) < 14:
                            for k, i, j in braços[o_]:
                                w = W[k]
                                if w["rua"] and len(quais) >= 1: u = direcao(w["p"][i], w["p"][j]); quais.setdefault(w["rua"], round(math.degrees(math.atan2(u[1], u[0])) % 180))
        if len(quais) >= 2 and not all(W[k]["ar"] for no in nos_ for k, _, _ in braços[no]):
            q = multi[0] if multi else nos_[0]
            esquinas.append((pos[q][0], pos[q][1], list(quais.items())[:4]))
    unicas = []          # mesmos nomes a menos de 35 m: uma placa só
    for e in sorted(esquinas, key=lambda e: -len(e[2])):
        n_ = {n for n, _ in e[2]}
        if not any(n_ <= {n for n, _ in f[2]} and math.dist(e[:2], f[:2]) < 35 for f in unicas): unicas.append(e)
    esquinas = unicas
    # pontos de sinalização (nós do OSM) -> geometria pronta: onde fica na rua, para onde vai quem lê, meia largura
    nos = json.load(open(next(p for p in (CACHE / "cidade" / "nos.json", AQUI.parent / "cidade" / "nos.json") if p.exists()), encoding="utf8"))
    seg = [(k, i) for k, w in enumerate(W) if not w["ar"] for i in range(len(w["p"]) - 1)]
    cel = defaultdict(list)
    for k, i in seg:
        a, b = W[k]["p"][i], W[k]["p"][i + 1]
        for gx in range(int(min(a[0], b[0]) // 50), int(max(a[0], b[0]) // 50) + 1):
            for gy in range(int(min(a[1], b[1]) // 50), int(max(a[1], b[1]) // 50) + 1): cel[(gx, gy)].append((k, i))
    def perto(x, y, raio, serve=lambda w: True):
        m = None
        for gx in range(int((x - raio) // 50), int((x + raio) // 50) + 1):
            for gy in range(int((y - raio) // 50), int((y + raio) // 50) + 1):
                for k, i in cel.get((gx, gy), ()):
                    if not serve(W[k]): continue
                    a, b = W[k]["p"][i], W[k]["p"][i + 1]; dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
                    d = math.dist((x, y), (a[0] + dx * t, a[1] + dy * t))
                    if d < raio and (not m or d < m[0]): m = (d, k, i, t, (a[0] + dx * t, a[1] + dy * t), direcao(a, b))
        return m
    ang = lambda u: round(math.degrees(math.atan2(u[1], u[0])) % 360)
    PLACA = {"stop": 1, "give_way": 2, "traffic_signals": 3}
    postes, faixas, lombadas, onibus = [], [], [], []   # postes: (x, y, rumo de quem lê, meia largura, tipo)
    pontes = [(w["p"][i], w["p"][i + 1]) for w in W if w["ar"] for i in range(len(w["p"]) - 1)]
    def na_ponte(x, y):
        for a, b in pontes:
            dx, dy = b[0] - a[0], b[1] - a[1]; f = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
            if math.dist((x, y), (a[0] + dx * f, a[1] + dy * f)) < 5: return True
        return False
    def poe_poste(x, y, u, meia, tipo):
        if any(na_ponte(x - u[0] * d_, y - u[1] * d_) for d_ in range(0, 36, 5)): return      # a ponte não existe no site: nada de sinal virado para o rio
        a = ang(u)
        for q in postes:
            if q[4] == tipo and math.dist((x, y), q[:2]) < (9 if tipo == 3 else 7) and abs((q[2] - a + 180) % 360 - 180) < 40: return
        postes.append((x, y, a, meia, tipo))
    for p in nos:
        t = p["t"]; hw = t.get("highway"); tipo = PLACA.get(hw)
        if tipo:
            m = perto(p["x"], p["y"], 6)
            if not m: continue
            _, k, i, f, q, u = m; w = W[k]
            if tipo == 3 and p["id"] in cruz:      # semáforo no meio do cruzamento: um por aproximação
                for a, i0, j in braços[p["id"]]:
                    v = W[a]
                    if v["mao"] and j > i0: continue      # braço de saída de mão única
                    meio = meia_outra(p["id"], a); pt, d_, andou = anda(a, i0, j - i0, meio + 2)
                    if andou < 3 or v["ar"]: continue
                    poe_poste(pt[0], pt[1], (-d_[0], -d_[1]), v["w"] / 2, 3)
                continue
            i0 = i if f < .5 else i + 1
            def lado(passo):
                d, no = ate_cruz(k, i0, passo); return d
            dirt = t.get("direction") or t.get("traffic_signals:direction")
            if w["mao"]: sent = [1]
            elif dirt == "forward": sent = [1]
            elif dirt == "backward": sent = [-1]
            else:
                a_, b_ = lado(1), lado(-1)
                sent = [1, -1] if tipo == 3 and min(a_, b_) > 40 else [1 if a_ <= b_ else -1]
            for s in sent: poe_poste(q[0], q[1], (u[0] * s, u[1] * s), w["w"] / 2, tipo)
        elif hw == "crossing":
            if t.get("crossing") in ("unmarked", "no") or t.get("crossing:markings") == "no": continue
            m = perto(p["x"], p["y"], 5)
            if m: faixas.append((m[4][0], m[4][1], ang(m[5]), W[m[1]]["w"] / 2, 1 if t.get("traffic_calming") == "table" else 0, 0))
        elif "traffic_calming" in t:
            m = perto(p["x"], p["y"], 5)
            if m: lombadas.append((m[4][0], m[4][1], ang(m[5]), W[m[1]]["w"] / 2, 1 if t["traffic_calming"] == "table" else 0))
    fora = 0      # faixas lidas na ortofoto de 2022 (avenidas): encaixadas no eixo da rua; a lida vale mais que a do OSM a menos de 9 m
    for x, y, mesa in COR.get("faixas", []):
        m = perto(x, y, 9, lambda w: w["h"] not in ("service", "track"))
        if not m: fora += 1; continue
        pt = (m[4][0], m[4][1]); faixas[:] = [f for f in faixas if math.dist(pt, f[:2]) >= 9]; faixas.append((pt[0], pt[1], ang(m[5]), W[m[1]]["w"] / 2, mesa, 0))
    print("faixas lidas na ortofoto:", len(COR.get("faixas", [])) - fora, "sem rua perto:", fora)
    n_osm = len(faixas)
    for no in sorted(cruz):     # faixas nos cruzamentos principais (ilustrativas): dois ou mais braços de via grande
        if sum(W[k]["h"] in GRANDE[1:] for k, _, _ in braços[no]) < 3: continue
        for k, i, j in braços[no]:
            w = W[k]
            if w["ar"] or w["h"] not in GRANDE[1:] or w["rot"]: continue
            meio = meia_outra(no, k); d0 = meio + 3.4; pt, u, andou = anda(k, i, j - i, d0); resto, _ = ate_cruz(k, i, j - i)
            if andou < d0 or resto < d0 + 5: continue
            if any(math.dist(pt, f[:2]) < 16 for f in faixas) or any(math.dist(pt, pos[c]) < meio + 1.5 for c in cruz if abs(pos[c][0] - pt[0]) < 12 and abs(pos[c][1] - pt[1]) < 12 and c != no): continue
            faixas.append((pt[0], pt[1], ang(u), w["w"] / 2, 0, 1))
    faixas = [f for f in faixas if all(math.dist(f[:2], q) > 3 for q in COR.get("faixas_fora", []))]      # a ortofoto de 2022 mostra o asfalto sem pintura
    for p in sorted(nos, key=lambda p: p["t"].get("highway") != "bus_stop"):
        t = p["t"]
        if not (t.get("highway") == "bus_stop" or t.get("public_transport") == "platform"): continue
        m = perto(p["x"], p["y"], 18, lambda w: w["h"] not in ("service", "track", "pedestrian"))
        if not m: continue
        d, k, i, f, q, u = m; lado = 1 if d < 1 else (1 if u[0] * (p["y"] - q[1]) - u[1] * (p["x"] - q[0]) > 0 else -1)
        if d < 1: lado = -1        # ponto marcado no eixo: fica à direita do sentido da via
        if any(math.dist(q, o[:2]) < 22 and o[4] == lado for o in onibus): continue
        onibus.append((q[0], q[1], ang(u), W[k]["w"] / 2, lado, 0 if t.get("shelter") == "no" else 1))
    # o que as áreas feitas à mão já puseram (para não duplicar)
    am = json.loads(re.search(r"const D = (\{.*\});", (AQUI / "site" / "america.js").read_text(encoding="utf8")).group(1))
    # blocos
    blocos = defaultdict(lambda: dict(n=[], v=[], e=[], j=[], s=[], f=[], l=[], o=[], p=[]))
    onde = lambda x, y: (int(x // LM), int(y // LM))
    def nome_local(b, n):
        if n not in b["n"]: b["n"].append(n)
        return b["n"].index(n)
    d = lambda v: int(round(v * 10))
    for w in W:
        p = w["p"]; segs = []
        for i in range(len(p) - 1):
            a, b = p[i], p[i + 1]; meio = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            # com a tabela de traçado os segmentos são outros: onde a via original era urbana (e tinha calçada), continua sendo
            urb = 1 if urbano(a, b) or any(math.dist(meio, m) <= r for m, r in urbanos.get(w["id"], ())) else 0
            for gx in range(int((min(a[0], b[0]) - 30) // LM), int((max(a[0], b[0]) + 30) // LM) + 1):
                for gy in range(int((min(a[1], b[1]) - 30) // LM), int((max(a[1], b[1]) + 30) // LM) + 1): segs.append(((gx, gy), urb, i))
        por = defaultdict(list)
        for ch, urb, i in segs: por[ch].append((i, urb))
        for (gx, gy), l in por.items():
            corrida = []
            def fecha():
                if corrida: blocos[(gx, gy)]["v"].append([TIPOS.index(w["h"]), d(w["w"]), w["piso"], w["mao"], w["ar"] | corrida[0][1] << 1 | round(w["cal"] * 5) << 2] + [c for q in p[corrida[0][0]:corrida[-1][0] + 2] for c in (d(q[0] - gx * LM), d(q[1] - gy * LM))])
            for i, urb in l:
                if corrida and (i != corrida[-1][0] + 1 or urb != corrida[-1][1]): fecha(); corrida = []
                corrida.append((i, urb))
            fecha()
    def rel(x, y):
        gx, gy = onde(x, y); return blocos[(gx, gy)], d(x - gx * LM), d(y - gy * LM)
    for x, y, l in esquinas:
        b, a, c = rel(x, y); b["e"].append([a, c] + [v for n, g in l for v in (nome_local(b, n), g)])
    def invade(x, y):
        """a pista em que o ponto mais entra, com 0,3 m de folga: (quanto falta, para onde sair)"""
        pior = None
        for gx in range(int((x - 12) // 50), int((x + 12) // 50) + 1):
            for gy in range(int((y - 12) // 50), int((y + 12) // 50) + 1):
                for k, i in cel.get((gx, gy), ()):
                    if W[k]["h"] == "pedestrian": continue
                    q = perto_seg((x, y), W[k]["p"][i], W[k]["p"][i + 1]); e = math.dist((x, y), q); falta = W[k]["w"] / 2 + .3 - e
                    if falta > 0 and (not pior or falta > pior[0]): pior = (falta, ((x - q[0]) / e, (y - q[1]) / e) if e > .05 else (0, 1))
        return pior
    # postes reais (camada de iluminação pública da prefeitura) que ficam na beira de uma rua: empurrados para fora da pista, braço virado para ela
    reais = 0
    for x, y in COR.get("postes", []):
        m = perto(x, y, 14, lambda w: w["h"] not in ("service", "track", "pedestrian"))
        if not m: continue
        d_, k, i, f, c, u = m; meia = W[k]["w"] / 2
        if d_ < meia + .4:
            if d_ < .2: continue
            x, y = c[0] + (x - c[0]) / d_ * (meia + .5), c[1] + (y - c[1]) / d_ * (meia + .5)
        for _ in range(12):      # na esquina, sair de uma pista pode pôr o poste na outra
            v = invade(x, y)
            if not v: break
            x, y = x + v[1][0] * (v[0] + .05), y + v[1][1] * (v[0] + .05)
        if invade(x, y): continue
        b, a, c_ = rel(x, y); b["p"] += [a, c_, ang((c[0] - x, c[1] - y))]; reais += 1
    for (gx, gy), b in (blocos.items() if reais else ()):      # onde há poste real, o site não inventa poste
        if AREA_REAL[0] <= gx * LM and (gx + 1) * LM <= AREA_REAL[1] and AREA_REAL[2] <= gy * LM and (gy + 1) * LM <= AREA_REAL[3]: b["pr"] = 1
    print("postes reais na beira das ruas:", reais)
    for x, y, r in juntas:
        b, a, c = rel(x, y); b["j"] += [a, c, d(r)]
    for x, y, g, m, tipo in postes:
        b, a, c = rel(x, y); b["s"] += [a, c, g, d(m), tipo]
    for x, y, g, m, mesa, extra in faixas:
        b, a, c = rel(x, y); b["f"] += [a, c, g, d(m), mesa, extra]
    for x, y, g, m, mesa in lombadas:
        b, a, c = rel(x, y); b["l"] += [a, c, g, d(m), mesa]
    for x, y, g, m, lado, abrigo in onibus:
        b, a, c = rel(x, y); b["o"] += [a, c, g, d(m), lado, abrigo]
    saida = D / "malha"; saida.mkdir(exist_ok=True)
    for f in saida.glob("*.json"): f.unlink()
    tot = maior = 0; lista = []
    for (gx, gy), b in sorted(blocos.items()):
        if not b["v"]: continue
        s = json.dumps(b, ensure_ascii=False, separators=(",", ":")); (saida / f"{gx}_{gy}.json").write_text(s, encoding="utf8"); n = len(s.encode()); tot += n; maior = max(maior, n); lista.append(f"{gx}_{gy}")
    b = gzip.decompress((D / "arvores.bin").read_bytes()); na = int(np.frombuffer(b, np.uint32, 1)[0]); o_ = 4 + 2705 * 4
    def le_(o):
        h = np.frombuffer(b, np.uint8, na, o).astype(np.uint32); l = np.frombuffer(b, np.uint8, na, o + na).astype(np.uint32); return (np.cumsum((h << 8) | l) & 65535) / 6 - R
    ax, ay = le_(o_), le_(o_ + 2 * na); sem = []
    for k, w in enumerate(W):      # nem árvore atravessando tabuleiro
        if w["ar"]:
            for i in range(len(w["p"]) - 1):
                a, b_ = w["p"][i], w["p"][i + 1]
                for gx in range(int(min(a[0], b_[0]) // 50), int(max(a[0], b_[0]) // 50) + 1):
                    for gy in range(int(min(a[1], b_[1]) // 50), int(max(a[1], b_[1]) // 50) + 1): cel[(gx, gy)].append((k, i))
    for x, y in zip(ax.tolist(), ay.tolist()):
        achou = False
        for gx in range(int((x - 9) // 50), int((x + 9) // 50) + 1):
            for gy in range(int((y - 9) // 50), int((y + 9) // 50) + 1):
                for k, i in cel.get((gx, gy), ()):
                    a, c_ = W[k]["p"][i], W[k]["p"][i + 1]; dx, dy = c_[0] - a[0], c_[1] - a[1]; f = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
                    if math.hypot(x - a[0] - dx * f, y - a[1] - dy * f) < W[k]["w"] / 2 + (3.5 if W[k]["ar"] else .8): achou = True; break
                if achou: break
            if achou: break
        if achou: sem += [round(x, 1), round(y, 1)]
    (saida / "sem_arvore.json").write_text(json.dumps(sem, separators=(",", ":")), encoding="utf8"); print("árvores na pista ou a menos de 0,8 m:", len(sem) // 2, "de", na)
    ja = dict(placas=[[round(v[0], 1), round(v[1], 1)] for v in am["placas"]], onibus=[[round(v[0], 1), round(v[1], 1)] for v in am["onib"]])
    # pontes sem módulo próprio: o site faz um tabuleiro simples (site/malha.js). Trechos seguidos de mesmo nome viram uma peça só
    PT = COR["pontes"]; pt = []
    for (e, nos_, _, _), w_ in zip(vs, W):
        t = e["tags"]
        if t.get("bridge", "no") == "no" or t.get("tunnel", "no") != "no" or t.get("name") in PT["de_modulo"]: continue
        pt.append(dict(n=t.get("name"), nos=list(nos_), w=w_["w"], ids=[str(e["id"])]))
    junto = True
    while junto:
        junto = False
        for a in pt:
            for b in pt:
                if a is b or a["n"] != b["n"] or not a["n"]: continue
                if a["nos"][-1] == b["nos"][0]: a["nos"] += b["nos"][1:]
                elif a["nos"][-1] == b["nos"][-1]: a["nos"] += b["nos"][::-1][1:]
                elif a["nos"][0] == b["nos"][0]: a["nos"] = a["nos"][::-1] + b["nos"][1:]
                else: continue
                a["w"] = max(a["w"], b["w"]); a["ids"] += b["ids"]; pt.remove(b); junto = True; break
            if junto: break
    def cruza(a, b, c, d_):
        r = (b[0] - a[0], b[1] - a[1]); q = (d_[0] - c[0], d_[1] - c[1]); den = r[0] * q[1] - r[1] * q[0]
        if abs(den) < 1e-9: return None
        u = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den; v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
        return (a[0] + r[0] * u, a[1] + r[1] * u) if 0 <= u <= 1 and 0 <= v <= 1 else None
    pontes_ = []
    for b in pt:
        p = [pos[i] for i in b["nos"]]; sobre = []      # pontos em que ela passa por cima de outra rua: com pouca altura ali, o site não faz o tabuleiro
        for w in W:
            if w["ar"] or set(w["n"]) & set(b["nos"]): continue
            for i in range(len(p) - 1):
                for j in range(len(w["p"]) - 1):
                    x = cruza(p[i], p[i + 1], w["p"][j], w["p"][j + 1])
                    if x: sobre += [round(x[0], 1), round(x[1], 1)]
        pensil = "Pênsil" in (b["n"] or "")
        dono = next((PT["de_zona"][k] for k in [b["n"], *b["ids"]] if k in PT["de_zona"]), "")      # pelo nome ou pelo número da via no OSM
        pontes_.append(dict(n=b["n"] or "", w=3 if pensil else PT["largura"].get(b["n"], b["w"]), s=1 if pensil else 0, d=dono, c=sobre, p=[round(v, 1) for q in p for v in q]))
    (saida / "indice.json").write_text(json.dumps(dict(lado=LM, blocos=lista, ja=ja, pontes=pontes_), ensure_ascii=False, separators=(",", ":")), encoding="utf8"); print("pontes com tabuleiro genérico:", len(pontes_), [b["n"] for b in pontes_ if b["c"]], "passam sobre rua")
    print(f"malha: {len(lista)} blocos, {tot/1e6:.2f} MB, maior {maior/1e3:.0f} kB; esquinas {len(esquinas)}, postes de sinal {len(postes)} (pare/preferência/semáforo {[sum(p[4]==i for p in postes) for i in (1,2,3)]}), faixas {n_osm} do OSM + {len(faixas)-n_osm}, lombadas {len(lombadas)}, ônibus {len(onibus)}")
    import encontros; print("encontros de pisos diferentes:", encontros.grava(encontros.da_malha()), "blocos com remendo")
    if confere(ruas_osm(LARGM)): sys.exit("ERRO: o traçado não passou na conferência")
