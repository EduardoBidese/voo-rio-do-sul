"""Encontro de ruas de pisos diferentes: a principal passa inteira e a secundária acaba na borda dela, com a junção reta.
  python -X utf8 _scripts/encontros.py             refaz a lista `r` de cada bloco de site/dados/malha e de cada área de site/dados/vias.json
  python -X utf8 _scripts/encontros.py --check     só confere; sai com 1 se alguma está velha
  python -X utf8 _scripts/encontros.py --mede      mede as manchas de cada encontro, sem e com os remendos (conta feita na geometria, sem navegador)
As faixas de pedestre (lista `f`) que caem em cima de outra rua andam pela própria rua até sair dela; a ilustrativa que não acha lugar em 8 m sai.
A placa de pare (lista `s`) com a linha de retenção dentro de outra rua, ou em cima de uma faixa, recua do mesmo jeito; sem lugar em 20 m, sai.
O exportar.py chama `grava()` no fim dos passos vias e malha. Não muda eixo nem largura: `r` só diz ao desenho (malha.js e centro.js) quem fica por cima.

Quem é a principal: entre os braços do mesmo piso, o par que segue mais reto; se dois pisos passam, vale a classe da via, depois o piso (asfalto, pedra, terra) e a largura.

Item de `r`: [tipo, x, y, x, y...], polígono convexo anti-horário em decímetros, relativo ao bloco (em vias.json, em metros). Tipos, na ordem em que são pintados:
  4 terra na quina de fora da curva    9 apaga asfalto e calçada (a terra de baixo aparece)    5 pedra na quina e na ponta
  6 asfalto da principal por cima da pedra    7 terra da principal por cima da pedra
Em vias.json o tipo é o piso da principal (0, 1 ou 2)."""
import json, math, sys
from collections import defaultdict
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "site" / "dados"
LM = 400
TIPOS = ["trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "pedestrian", "track", "trunk_link", "primary_link", "secondary_link", "tertiary_link"]
CLASSE = dict(trunk=0, trunk_link=0, primary=1, primary_link=1, secondary=2, secondary_link=2, tertiary=3, tertiary_link=3, unclassified=4, residential=4, living_street=4, service=5, pedestrian=5, track=6)
RETO = math.cos(math.radians(50))      # até este desvio o par de braços "passa" pelo cruzamento


class Trecho:
    """trecho reto da malha: largura, piso e quanto a calçada passa da borda (0 = sem calçada)"""
    def __init__(s, tipo, w, piso, cal): s.tipo, s.w, s.piso, s.cal = tipo, w, piso, cal


def sem(a, b): return a[0] - b[0], a[1] - b[1]
def uni(v): d = math.hypot(*v) or 1; return v[0] / d, v[1] / d
def cruz(a, b): return a[0] * b[1] - a[1] * b[0]
def esc(a, b): return a[0] * b[0] + a[1] * b[1]
def anti(p):
    """no sentido anti-horário, sem ponto repetido"""
    p = [q for i, q in enumerate(p) if math.dist(q, p[i - 1]) > .02]
    return p if sum(cruz(a, b) for a, b in zip(p, p[1:] + p[:1])) > 0 else p[::-1]


def casco(p):
    """envoltória convexa, anti-horária: no cotovelo apertado o quadrilátero se cruzava"""
    p = sorted(set(p)); o = []
    for l in (p, p[::-1]):
        k = len(o)
        for q in l:
            while len(o) - k > 1 and cruz(sem(o[-1], o[-2]), sem(q, o[-1])) <= 1e-9: o.pop()
            o.append(q)
        o.pop()
    return o


def faixa(P, v0, v1):
    """a linha P com a largura de v0 a v1 (para a esquerda), em quadriláteros emendados em meia-esquadria"""
    U = [uni(sem(b, a)) for a, b in zip(P, P[1:])]; L = []
    for i, p in enumerate(P):
        a, b = U[max(0, i - 1)], U[min(len(U) - 1, i)]; m = uni((a[0] + b[0], a[1] + b[1])) if esc(a, b) > -.9 else a; k = min(2, 1 / max(.3, esc(m, a)))
        L.append([(p[0] - m[1] * v * k, p[1] + m[0] * v * k) for v in (v0, v1)])
    return [q for q in (casco([a[0], b[0], b[1], a[1]]) for a, b in zip(L, L[1:])) if len(q) > 2 and area(q) > .02]


class Rede:
    def __init__(s, segs):
        """segs: {(a, b): Trecho}, pontos em metros"""
        s.N = defaultdict(list)
        for (a, b), t in segs.items(): s.N[a].append((b, t)); s.N[b].append((a, t))

    def anda(s, no, viz, t, dist):
        """segue a rua de `no` para `viz` por `dist` metros, sempre no mesmo piso e pelo braço mais reto; para onde ela acaba"""
        P = [no]; a, b = no, viz
        while True:
            d = math.dist(a, b)
            if d >= dist and (d - dist > 12 or s.margem(b, a, t) is None): u = uni(sem(b, a)); P.append((a[0] + u[0] * dist, a[1] + u[1] * dist)); return P
            u = uni(sem(b, a)); f = s.margem(b, a, t)
            if f is not None:      # ali quem passa é outra: para na borda dela
                k = max(0, d - f); P.append((a[0] + u[0] * k, a[1] + u[1] * k)); return P
            P.append(b); dist -= d
            l = [(esc(u, uni(sem(c, b))), c, q) for c, q in s.N[b] if c != a and q.piso == t.piso]
            if not l: return P
            e, c, t = max(l, key=lambda v: v[0])
            if e < 0: return P
            a, b = b, c

    def margem(s, no, viz, t):
        """distância do nó `no` até a borda da rua que passa nele, para quem chega de `viz`; None se quem passa é a própria"""
        if len({q.piso for _, q in s.N[no]}) < 2: return None
        par = s.principal(no)
        if not par or par[0][1].piso == t.piso: return None
        u = uni(sem(viz, no)); return max((q.w / 2 + t.w / 2 * esc(u, v)) / max(.3, abs(cruz(u, v))) if esc(u, v) > 0 else q.w / 2 for b, q in par for v in [uni(sem(b, no))]) + .1

    def principal(s, no):
        """os dois braços da rua que passa no encontro, ou None se é só uma troca de piso no meio da rua"""
        l = [(b, t, uni(sem(b, no))) for b, t in s.N[no]]; pares = []
        for i, (b, t, u) in enumerate(l):
            for c, q, v in l[i + 1:]:
                if t.piso != q.piso: continue
                reto = -esc(u, v); pares.append((reto < RETO, max(CLASSE[t.tipo], CLASSE[q.tipo]), t.piso, -min(t.w, q.w), -reto, (b, t), (c, q)))
        if not pares: return None
        m = min(pares, key=lambda p: p[:5])
        return m[5:] if m[4] < .2 else None      # dobrada sobre si mesma não é rua que passa

    def mistos(s): return [n for n, l in s.N.items() if len({t.piso for _, t in l}) > 1]

    def alcance(s, no, viz, t, com_calcada):
        """até onde, ao longo da principal, chega a ponta das outras"""
        u = uni(sem(viz, no)); r = 0
        for b, q in s.N[no]:
            if q.piso == t.piso: continue
            v = uni(sem(b, no)); sn = max(.3, abs(cruz(u, v))); r = max(r, (q.w / 2 + (q.cal if com_calcada else 0) + .6 + t.w / 2 * abs(esc(u, v))) / sn)
        return min(24, r)

    def caminho(s, no, par, com_calcada=False):
        (b, t), (c, q) = par
        return s.anda(no, b, t, s.alcance(no, b, t, com_calcada))[::-1] + s.anda(no, c, q, s.alcance(no, c, q, com_calcada))[1:]

    def arremate(s, no, par):
        """onde o pavimento acaba (o piso muda no meio da rua, ou ele se abre em dois do lado de lá), a terra começa numa linha reta, sem a ponta redonda por cima"""
        l = [(uni(sem(b, no)), t) for b, t in s.N[no]]; terra = [(u, t) for u, t in l if t.piso == 2]; duro = [(u, t) for u, t in l if t.piso != 2]; o = []
        if not terra or not duro or par and (par[0][1].piso == 2 or -esc(uni(sem(par[0][0], no)), uni(sem(par[1][0], no))) > .8): return o
        for u, t in terra:
            if len(terra) == 1 and len(duro) == 1: u = uni(sem(u, duro[0][0]))      # meio-termo entre as duas direções
            if any(esc(u, v) > .2 for v, _ in duro): continue
            de = max(q.w / 2 * abs(cruz(u, v)) if esc(u, v) > -.7 else 0 for v, q in duro); r = max(q.w / 2 + q.cal for _, q in duro) + .8; r1 = r if all(esc(u, v) < -.7 for v, _ in duro) else t.w / 2 + .1
            o.append((9, anti([(no[0] + u[0] * a - u[1] * b, no[1] + u[1] * a + u[0] * b) for a, b in ((de, -r1), (de + r, -r1), (de + r, r1), (de, r1))])))
        return o

    def remendos(s):
        """[(tipo, polígono)] da malha"""
        o = []
        for no in sorted(s.mistos()):
            par = s.principal(no); l = s.N[no]
            o += s.arremate(no, par)
            if not par: continue
            piso = par[0][1].piso; h = min(par[0][1].w, par[1][1].w) / 2; outros = [(b, t) for b, t in l if t.piso != piso]
            if piso == 0 and any(t.piso == 1 for _, t in outros): o += [(6, q) for q in faixa(s.caminho(no, par), -h, h)]
            if piso == 2:
                P = s.caminho(no, par, True); o += [(9, q) for q in faixa(P, -h, h)]
                if any(t.piso == 1 for _, t in outros): o += [(7, q) for q in faixa(s.caminho(no, par), -h, h)]
                # a ponta redonda da secundária passa do outro lado da principal: sai, se não há outra rua pavimentada ali
                k = P.index(no); U, V = uni(sem(P[k], P[k - 1])), uni(sem(P[k + 1], P[k]))
                lado = lambda b: 1 if (cruz(U, sem(b, no)) + cruz(V, sem(b, no))) > 0 else -1
                for e in (-1, 1):
                    aqui = [t for b, t in outros if lado(b) == e]; la = [t for b, t in outros if lado(b) == -e]
                    r = max((t.w / 2 + t.cal + .6 for t in aqui), default=0)
                    if r > h and not la: o += [(9, q) for q in faixa(s.anda(no, par[0][0], par[0][1], r)[::-1] + s.anda(no, par[1][0], par[1][1], r)[1:], *sorted((-e * (h - .3), -e * r)))]
        # quina de fora da curva e ponta: os retângulos de terra e de pedra não se encostam ali, e o asfalto de baixo (ou a foto) aparecia na fresta
        for no in sorted(s.N):
            for piso in (1, 2):
                l = [(b, t, uni(sem(b, no))) for b, t in s.N[no] if t.piso == piso]
                if len(l) == 1 and len(s.N[no]) == 1 and piso == 1:
                    b, t, u = l[0]; a0 = math.atan2(-u[1], -u[0]); o.append((5, [(no[0] + t.w / 2 * math.cos(a0 + g * math.pi / 10), no[1] + t.w / 2 * math.sin(a0 + g * math.pi / 10)) for g in range(-5, 6)]))
                if len(l) != 2: continue
                (b, t, u), (c, q, v) = l; reto = -esc(u, v)
                if reto > math.cos(math.radians(8)) or reto < -.94: continue
                e = 1 if cruz((-u[0], -u[1]), v) < 0 else -1; h = min(t.w, q.w) / 2      # curva para a direita abre a fresta à esquerda
                n0, n1 = (u[1] * e, -u[0] * e), (-v[1] * e, v[0] * e); m = uni((n0[0] + n1[0], n0[1] + n1[1]))
                o.append((6 - piso if piso == 2 else 5, anti([no] + [(no[0] + n[0] * h, no[1] + n[1] * h) for n in (n0, m, n1)])))
        return o


def corta(pol, x0, y0, x1, y1):
    """polígono convexo recortado pelo retângulo"""
    for eixo, lim, s in ((0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1)):
        o = []
        for a, b in zip(pol, pol[1:] + pol[:1]):
            da, db = (a[eixo] - lim) * s, (b[eixo] - lim) * s
            if da >= 0: o.append(a)
            if da * db < 0: k = da / (da - db); o.append((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k))
        pol = o
        if len(pol) < 3: return []
    return pol


def area(p): return sum(cruz(a, b) for a, b in zip(p, p[1:] + p[:1])) / 2


def calcada(tipo, w, piso, urb, cal): return (cal or 2.3) if urb and (w > 5 or cal) and not tipo.startswith("trunk") and piso != 2 else 0


def le_malha():
    B = {f.stem: json.loads(f.read_text(encoding="utf8")) for f in (D / "malha").glob("*_*.json") if f.stem != "sem_arvore"}; segs = {}
    for nome, b in B.items():
        i, j = map(int, nome.split("_"))
        for t, w, piso, mao, fl, *c in b["v"]:
            if fl & 1: continue      # ponte e túnel não são pintados
            p = [((i * LM * 10 + c[n]) / 10, (j * LM * 10 + c[n + 1]) / 10) for n in range(0, len(c), 2)]
            for a, q in zip(p, p[1:]):
                if a == q: continue
                segs[min(a, q), max(a, q)] = Trecho(TIPOS[t], w / 10, piso, calcada(TIPOS[t], w / 10, piso, fl >> 1 & 1, (fl >> 2) / 5)); segs[min(a, q), max(a, q)].mao = mao
    return B, segs


def livra_faixas(B, segs):
    """faixa de pedestre em cima de outra rua: a menor mudança ao longo da própria rua que a tira de lá; devolve as do mapa que não acharam lugar"""
    cel = defaultdict(set); fica = []
    for (a, b), t in segs.items():
        for i in range(int((min(a[0], b[0]) - 20) // 40), int((max(a[0], b[0]) + 20) // 40) + 1):
            for j in range(int((min(a[1], b[1]) - 20) // 40), int((max(a[1], b[1]) + 20) // 40) + 1): cel[i, j].add((a, b))
    def dist(p, a, b):
        u = uni(sem(b, a)); l = math.dist(a, b); return abs(cruz(u, sem(p, a))), esc(u, sem(p, a)), l, u
    def em_outra(x, y, u, m):
        """quantos dos pontos da faixa estão na pista de uma rua que cruza a dela"""
        n = 0; pts = [(x + u[0] * a - u[1] * m * c, y + u[1] * a + u[0] * m * c) for a in (-1.5, 0, 1.5) for c in (-.8, -.4, 0, .4, .8)]; viz = cel[int(x // 40), int(y // 40)]
        for p in pts: n += any(d < segs[k].w / 2 and 0 < s < l and abs(esc(u, v)) < .8 for k in viz for d, s, l, v in [dist(p, *k)])
        return n
    def na_rua(x, y, u): return any(d < .5 and -.1 <= s <= l + .1 and abs(esc(u, v)) > .9 for k in cel[int(x // 40), int(y // 40)] for d, s, l, v in [dist((x, y), *k)])
    muda = []
    for nome, b in B.items():
        i, j = map(int, nome.split("_")); f = b["f"]; novo = []
        for n in range(0, len(f), 6):
            q = f[n:n + 6]; x, y = i * LM + q[0] / 10, j * LM + q[1] / 10; g = math.radians(q[2]); u = (math.cos(g), math.sin(g)); m = q[3] / 10; k0 = em_outra(x, y, u, m)
            if k0 < 2: novo += q; continue
            op = [(abs(s), s) for s in (v * e / 2 for v in range(1, 17) for e in (1, -1)) if na_rua(x + u[0] * s, y + u[1] * s, u) and em_outra(x + u[0] * s, y + u[1] * s, u, m) == 0]
            if not op:
                if not q[5]: novo += q; fica.append((round(x), round(y)))
                continue
            s = min(op)[1]; x += u[0] * s; y += u[1] * s; c = f"{int(x // LM)}_{int(y // LM)}"; muda.append((c if c in B else nome, x, y, q[2:]))
        b["f"] = novo
    for c, x, y, q in muda:
        i, j = map(int, c.split("_")); B[c]["f"] += [round((x - i * LM) * 10), round((y - j * LM) * 10), *q]
    return fica


def recua_retencoes(B, segs):
    """linha de retenção (placa de pare) dentro de outra rua ou em cima de faixa de pedestre: placa e linha voltam pela própria rua até ficarem antes delas"""
    K = [(a, b, uni(sem(b, a)), math.dist(a, b), t.w) for (a, b), t in segs.items()]; unica = {a + b for (a, b), t in segs.items() if t.mao}; F = []; muda = []; fica = []
    for nome, b in B.items():
        i, j = map(int, nome.split("_")); f = b["f"]
        F += [(i * LM + f[n] / 10, j * LM + f[n + 1] / 10, math.radians(f[n + 2]), f[n + 3] / 10) for n in range(0, len(f), 6)]
    def presa(x, y, u, m, viz, folga=-.2, pega=1):
        pts = [(x - u[1] * c, y + u[0] * c) for c in (-m + .2 + (m - .35) * q / 4 for q in range(5))]
        if sum(any(abs(cruz(v, sem(p, a))) < w / 2 + folga and 0 < esc(v, sem(p, a)) < l and abs(esc(u, v)) < .8 for a, b, v, l, w in viz) for p in pts) > pega: return True
        return any(abs(esc(u, sem((x, y), f[:2]))) < 2.3 and abs(cruz(u, sem((x, y), f[:2]))) < f[3] and abs(math.cos(f[2]) * u[0] + math.sin(f[2]) * u[1]) > .8 for f in F if math.dist(f[:2], (x, y)) < 8)
    for nome, b in B.items():
        i, j = map(int, nome.split("_")); s = b["s"]; novo = []
        for n in range(0, len(s), 5):
            q = s[n:n + 5]; x, y = i * LM + q[0] / 10, j * LM + q[1] / 10; g = math.radians(q[2]); u = (math.cos(g), math.sin(g)); m = q[3] / 10
            viz = [k for k in K if min(k[0][0], k[1][0]) - 30 < x < max(k[0][0], k[1][0]) + 30 and min(k[0][1], k[1][1]) - 30 < y < max(k[0][1], k[1][1]) + 30] if q[4] == 1 else []
            if q[4] != 1 or not presa(x, y, u, m, viz): novo += q; continue
            so = any(k[0] + k[1] in unica and abs(cruz(k[2], sem((x, y), k[0]))) < .5 and -.3 < esc(k[2], sem((x, y), k[0])) < k[3] + .3 for k in viz); op = []      # (x, y, sentido): no sentido lido no mapa; se por ele a placa atravessa o cruzamento, o mapa a deu virada e vale o contrário
            for e, folga, ate in ((1, 2.5, 40), (-1, 2.5, 24), (1, .5, 40), (-1, .5, 24)):
                if e < 0 and so: continue      # mão única não vira
                a_, b_, v = x, y, (u[0] * e, u[1] * e)
                for k in range(ate):      # meio metro por vez, sempre no eixo da rua
                    a_, b_ = a_ - v[0] * .5, b_ - v[1] * .5
                    p = min(((abs(cruz(w_, sem((a_, b_), a))), a, w_ if esc(v, w_) > 0 else (-w_[0], -w_[1])) for a, _, w_, l, w in viz if -.3 < esc(w_, sem((a_, b_), a)) < l + .3 and abs(esc(v, w_)) > .8), default=None)
                    if not p or p[0] > 1.5: break
                    d = cruz(p[2], sem((a_, b_), p[1])); v = p[2]; a_, b_ = a_ + v[1] * d, b_ - v[0] * d
                    if not presa(a_, b_, v, m, viz, folga, 0): op.append((a_, b_, v)); break
                if op: break
            if not op: fica.append((round(x), round(y))); continue      # nenhum lugar serve: sai
            x, y, u = op[0]; c = f"{int(x // LM)}_{int(y // LM)}"; muda.append((c if c in B else nome, x, y, round(math.degrees(math.atan2(u[1], u[0])) % 360), q[3:]))
        b["s"] = novo
    for c, x, y, g, q in muda:
        i, j = map(int, c.split("_")); B[c]["s"] += [round((x - i * LM) * 10), round((y - j * LM) * 10), g, *q]
    return muda, fica


def da_malha():
    B, segs = le_malha(); por = defaultdict(list); livra_faixas(B, segs); recua_retencoes(B, segs)
    for tipo, p in Rede(segs).remendos():
        X, Y = [q[0] for q in p], [q[1] for q in p]; m = 6 if tipo == 9 else 0      # o que apaga vale também na margem da textura do vizinho
        for i in range(int((min(X) - m) // LM), int((max(X) + m) // LM) + 1):
            for j in range(int((min(Y) - m) // LM), int((max(Y) + m) // LM) + 1):
                c = corta(p, i * LM - m, j * LM - m, (i + 1) * LM + m, (j + 1) * LM + m)
                q = [(round((x - i * LM) * 10), round((y - j * LM) * 10)) for x, y in c]; q = [a for n, a in enumerate(q) if a != q[n - 1]]
                if len(q) > 2 and area(q) > 5: por[f"{i}_{j}"].append([tipo] + [v for a in q for v in a])
    for nome, b in B.items():
        b.pop("r", None)
        if por.get(nome): b["r"] = sorted(por[nome], key=lambda r: "49567".index(str(r[0])))
    return {D / "malha" / f"{n}.json": json.dumps(b, ensure_ascii=False, separators=(",", ":")) for n, b in B.items()}


def segs_area(a):
    segs = {}
    for t, w, piso, mao, c in a["v"]:
        if t in ("footway", "path", "pedestrian"): continue
        p = [(c[n], c[n + 1]) for n in range(0, len(c), 2)]
        for x, y in zip(p, p[1:]):
            if x != y: segs[min(x, y), max(x, y)] = Trecho(t, w, piso, 2.3 if w > 5 and not t.startswith("trunk") else 0)
    return segs


def das_vias():
    V = json.loads((D / "vias.json").read_text(encoding="utf8"))
    for a in V.values():
        R = Rede(segs_area(a)); o = []; cx, cy, m = a["c"]
        for no in sorted(R.mistos()):
            par = R.principal(no)
            if par and abs(no[0] - cx) < m + 10 and abs(no[1] - cy) < m + 10:
                h = min(par[0][1].w, par[1][1].w) / 2; o += [[par[0][1].piso] + [round(v, 1) for p in q for v in p] for q in faixa(R.caminho(no, par), -h, h)]
        a.pop("r", None)
        if o: a["r"] = o
    return {D / "vias.json": json.dumps(V, separators=(",", ":"))}


def grava(o):
    n = 0
    for f, t in o.items():
        if f.read_text(encoding="utf8") != t: f.write_text(t, encoding="utf8"); n += 1
    return n


def mede():
    """área das manchas em cada encontro, na geometria: antes (sem remendo) e depois"""
    from shapely.geometry import LineString, Point, Polygon
    from shapely.ops import unary_union as une
    from shapely.strtree import STRtree
    B, segs = le_malha(); R = Rede(segs); K = list(segs); S = [segs[k] for k in K]; L = [LineString(k) for k in K]; T = STRtree(L); rem = []
    for nome, b in B.items():
        i, j = map(int, nome.split("_"))
        for t, *c in b.get("r", []): rem.append((t, Polygon([(i * LM + c[n] / 10, j * LM + c[n + 1] / 10) for n in range(0, len(c), 2)])))
    TR = STRtree([p for _, p in rem]); casos = []
    def ret(k, w, sobra=0):
        a, b = K[k]; u = uni(sem(b, a)); return LineString([(a[0] - u[0] * sobra, a[1] - u[1] * sobra), (b[0] + u[0] * sobra, b[1] + u[1] * sobra)]).buffer(w / 2, cap_style=2)
    def pinta(jan, com):
        ks = [int(k) for k in T.query(jan)]; r = [rem[int(k)] for k in TR.query(jan)] if com else []; g = lambda t: une([p.buffer(.02) for q, p in r if q == t])
        terra = une([ret(k, S[k].w, .4) for k in ks if S[k].piso == 2] + [g(4)]); duro = [k for k in ks if S[k].piso != 2]
        cal = une([L[k].buffer(S[k].w / 2 + S[k].cal) for k in duro if S[k].cal]); asf = une([L[k].buffer(S[k].w / 2 + (.6 if S[k].tipo.startswith("trunk") else 0)) for k in duro])
        if com: cal = cal.difference(une([ret(k, S[k].w) for k in ks if S[k].piso == 2]))
        cal, asf = cal.difference(g(9)), asf.difference(g(9)); pedra = une([ret(k, S[k].w, .4) for k in ks if S[k].piso == 1] + [g(5)]).difference(une([g(6), g(7)]))
        asf = une([asf.difference(pedra), g(6)]).difference(g(7)); cal = cal.difference(une([asf, pedra, g(7)])); terra = une([terra.difference(une([asf, pedra, cal])), g(7)]); return asf, pedra, terra, cal
    for no in sorted(R.mistos()):
        par = R.principal(no); jan = Point(no).buffer(30); ks = [int(k) for k in T.query(jan)]; linha = {}
        reta = une([ret(k, S[k].w + (1.2 if S[k].tipo.startswith("trunk") else 0)) for k in ks if S[k].piso != 2] + [Point(n).buffer(max(t.w for t in d) / 2) for n in {n for k in ks for n in K[k]} for d in [[t for _, t in R.N[n] if t.piso != 2]] if len(d) > 1]).buffer(.05)      # a curva arredondada do próprio asfalto não é mancha
        for quando in (0, 1):
            pt = pinta(jan, quando); v = dict(lingua=0, ponta=0, calcada=0)
            if par:
                h = min(par[0][1].w, par[1][1].w) / 2 - .15; alvo = une([Polygon(q) for q in faixa(R.caminho(no, par), -h, h)]); v["lingua"] = alvo.difference(pt[par[0][1].piso].buffer(.03)).area
            perto = Point(no).buffer(max(t.w / 2 + t.cal for _, t in R.N[no]) + 1.5)
            if any(t.piso == 2 for _, t in R.N[no]):      # ponta redonda de pavimento fora de qualquer rua pavimentada, sobre a terra
                v["ponta"] = pt[0].intersection(perto).difference(reta).intersection(une([ret(k, S[k].w + 5) for k in ks if S[k].piso == 2])).area
            v["calcada"] = pt[3].intersection(perto).intersection(une([ret(k, S[k].w - .3) for k in ks])).area
            linha[quando] = v
        casos.append((no, "".join(sorted(str(t.piso) for _, t in R.N[no])), linha))
    return casos


if __name__ == "__main__":
    if "--mede" in sys.argv:
        C = mede()
        for q in (0, 1):
            ruins = [c for c in C if max(c[2][q].values()) > .5]
            print(["antes ", "depois"][q], "encontros", len(C), "com mancha", len(ruins), {k: (sum(c[2][q][k] > .5 for c in C), round(sum(c[2][q][k] for c in C))) for k in C[0][2][q]})
        for c in sorted(C, key=lambda c: -max(c[2][1].values())):
            if max(c[2][1].values()) > .5: print(" sobra", c[0], c[1], {k: round(v, 1) for k, v in c[2][1].items()})
        if "--json" in sys.argv: Path(sys.argv[sys.argv.index("--json") + 1]).write_text(json.dumps(C), encoding="utf8")
        sys.exit()
    o = {**da_malha(), **das_vias()}
    if "--check" in sys.argv:
        velhos = [f.name for f, t in o.items() if f.read_text(encoding="utf8") != t]; print("encontros em dia" if not velhos else f"encontros velhos em {len(velhos)} arquivos"); sys.exit(1 if velhos else 0)
    print("encontros:", grava(o), "arquivos reescritos")
