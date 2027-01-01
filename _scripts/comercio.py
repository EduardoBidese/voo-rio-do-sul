"""Escolhe, para cada farmácia e comércio do OpenStreetMap, a parede do prédio que vira a fachada e grava site/comercio_dados.js.
  python -X utf8 _scripts/comercio.py <osm.json> [extras.json]
osm.json: resposta do Overpass (elements com lat/lon ou center). extras.json (opcional): {"mais": [elementos], "fora": [ids fechados]}.
Nenhum nome sai daqui: só o tipo, a posição da parede e as alturas. Rodar de novo se mudar predios.bin, relevo.bin, a malha ou as zonas
(depois: node _scripts/zonas.mjs e node _scripts/comercio_check.cjs)."""
import gzip, json, math, re, sys
from pathlib import Path
import numpy as np
from pyproj import Transformer

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / 'site' / 'dados'
TIPOS = {'pharmacy': 'farmacia', 'bakery': 'padaria', 'restaurant': 'restaurante', 'fast_food': 'lanchonete', 'cafe': 'cafe', 'bank': 'banco',
         'hotel': 'hotel', 'guest_house': 'hotel', 'clinic': 'clinica', 'doctors': 'clinica', 'clothes': 'roupas', 'car_repair': 'oficina',
         'tyres': 'pneus', 'car': 'revenda', 'hardware': 'ferragem', 'doityourself': 'ferragem', 'furniture': 'moveis', 'pet': 'pet'}
T = Transformer.from_crs(4326, 31982, always_xy=True)

def le_predios():
    b = gzip.decompress((DADOS / 'predios.bin').read_bytes())
    N, V = (int(v) for v in np.frombuffer(b[:8], np.uint32))
    u8 = lambda i: np.frombuffer(b, np.uint8, N, 8 + i * N)
    nn, an = u8(1), u8(3)
    def planos(o, n):
        a = np.frombuffer(b, np.uint8, 2 * n, o)
        return np.cumsum((a[:n].astype(np.uint64) << 8) | a[n:]) & 65535
    o = 8 + 4 * N
    bs, al = planos(o, N), planos(o + 2 * N, N)
    px, py = planos(o + 4 * N, V), planos(o + 4 * N + 2 * V, V)
    P, ini, i = [], [], 0
    for k in range(N):
        P.append(np.c_[(px[i:i + nn[k]].astype(float) - 32768) / 5, (py[i:i + nn[k]].astype(float) - 32768) / 5])
        ini.append(i)
        i += int(nn[k])
    return P, ini, bs.astype(float) / 50 - 50, al.astype(float) / 100, an.astype(float) / 10, V

def arred(v):
    return math.floor(v + .5)

rel = None
def chao(x, y):
    global rel
    if rel is None:
        b = gzip.decompress((DADOS / 'relevo.bin').read_bytes())
        n = 1301 * 1301
        d = ((np.frombuffer(b, np.uint8, n).astype(np.uint64) << 8) | np.frombuffer(b, np.uint8, n, n)).reshape(1301, 1301)
        rel = (np.cumsum(d, axis=1) & 65535).astype(float) / 50 - 50
    a, c = (min(1299.999, max(0, (v + 5200) / 8)) for v in (x, y))
    i, j = int(a), int(c)
    f, g = a - i, c - j
    return (rel[j, i] * (1 - f) + rel[j, i + 1] * f) * (1 - g) + (rel[j + 1, i] * (1 - f) + rel[j + 1, i + 1] * f) * g

def dentro(r, x, y):
    d = False
    j = len(r) - 1
    for i in range(len(r)):
        if (r[i][1] > y) != (r[j][1] > y) and x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]:
            d = not d
        j = i
    return d

def dist_seg(p, a, b):
    v = b - a
    t = min(1, max(0, float((p - a) @ v) / max(float(v @ v), 1e-9)))
    return float(np.hypot(*(p - a - v * t)))

def dist_anel(r, p):
    return 0 if dentro(r, *p) else min(dist_seg(p, r[i], r[(i + 1) % len(r)]) for i in range(len(r)))

def area(r):
    return float((r[:, 0] * np.roll(r[:, 1], -1) - r[:, 1] * np.roll(r[:, 0], -1)).sum()) / 2

class Grade:
    def __init__(self, aneis, lado=40):
        self.a, self.lado, self.g = aneis, lado, {}
        for k, r in aneis.items():
            (x0, y0), (x1, y1) = r.min(0), r.max(0)
            for i in range(int(x0 // lado), int(x1 // lado) + 1):
                for j in range(int(y0 // lado), int(y1 // lado) + 1):
                    self.g.setdefault((i, j), []).append(k)
    def perto(self, x, y, raio=0):
        s = set()
        for i in range(int((x - raio) // self.lado), int((x + raio) // self.lado) + 1):
            for j in range(int((y - raio) // self.lado), int((y + raio) // self.lado) + 1):
                s.update(self.g.get((i, j), ()))
        return s
    def tem(self, x, y, menos=None):
        return any(k != menos and dentro(self.a[k], x, y) for k in self.perto(x, y))

def le_ruas():
    S = []
    for f in (DADOS / 'malha').glob('*.json'):
        m = re.match(r'^(-?\d+)_(-?\d+)\.json$', f.name)
        if not m:
            continue
        i, j = int(m[1]) * 400, int(m[2]) * 400
        for t, w, _, _, fl, *c in json.loads(f.read_text(encoding='utf8'))['v']:
            if fl & 1:
                continue
            for k in range(0, len(c) - 3, 2):
                S.append((i + c[k] / 10, j + c[k + 1] / 10, i + c[k + 2] / 10, j + c[k + 3] / 10, w / 20))
    G = {}
    for s in S:
        for i in range(int(min(s[0], s[2]) // 50), int(max(s[0], s[2]) // 50) + 1):
            for j in range(int(min(s[1], s[3]) // 50), int(max(s[1], s[3]) // 50) + 1):
                G.setdefault((i, j), []).append(s)
    return G

RUAS = None
def folga_rua(x, y):
    m = 99.0
    p = np.array((x, y))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for s in RUAS.get((int(x // 50) + i, int(y // 50) + j), ()):
                m = min(m, dist_seg(p, np.array(s[:2]), np.array(s[2:4])) - s[4])
    return m

def main():
    global RUAS
    osm = json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))['elements']
    ex = json.loads(Path(sys.argv[2]).read_text(encoding='utf8')) if len(sys.argv) > 2 else {}
    osm = [e for e in osm if e.get('id') not in ex.get('fora', [])] + ex.get('mais', [])
    P, ini, z0, Ht, fh_, V = le_predios()
    N0 = json.loads((RAIZ / '_scripts' / 'predios_faltam.json').read_text(encoding='utf8'))['n0']
    fr = gzip.decompress((DADOS / 'frentes.bin').read_bytes())
    assert len(fr) == V + 8, 'frentes.bin velho: node _scripts/frentes.mjs'
    fr = fr[8:]
    zonas = json.loads((DADOS / 'zonas.json').read_text(encoding='utf8'))['z']
    trocados, ZON = set(), {}
    for z in zonas:
        if z['m'] == 'comercio':
            continue
        k = 0
        for d in z['g']:
            k += d
            trocados.add(k)
        for v in z['p']:
            r = np.cumsum(np.array(v[1:], float).reshape(-1, 2), axis=0) / 10
            if v[0] & 2 and len(r) > 2 and abs(area(r)) > 12:
                ZON[len(ZON)] = r
    gen = {k: r for k, r in enumerate(P) if len(r) > 2 and abs(area(r)) >= 6 and k not in trocados}
    GG, GZ = Grade(gen), Grade(ZON)
    RUAS = le_ruas()

    pulados = []      # (tipo, motivo, x, y)
    pontos = []
    for e in osm:
        t = e.get('tags', {})
        tipo = next((TIPOS[t[k]] for k in ('amenity', 'shop', 'tourism') if t.get(k) in TIPOS), None)
        if not tipo:
            continue
        c = e.get('center', e)
        x, y = T.transform(c['lon'], c['lat'])
        x, y = x - 633603, y - 6989862
        if max(abs(x), abs(y)) > 5100:
            pulados.append((tipo, 'fora do mapa', x, y))
        elif any(a == tipo and math.hypot(x - b, y - d) < 12 for a, b, d in pontos):
            pulados.append((tipo, 'repetido no OSM', x, y))
        else:
            pontos.append((tipo, x, y))
    pontos.sort(key=lambda p: (p[0] != 'farmacia', p[0], p[1]))

    def coberto(a, u, n, L, menos, grade_propria):
        ruins = 0
        for t in (.08, .25, .5, .75, .92):
            for d in (.35, .9):
                q = a + u * L * t + n * d
                if GG.tem(*q, menos=menos if grade_propria is GG else None) or GZ.tem(*q, menos=menos if grade_propria is GZ else None):
                    ruins += 1
                    break
        return ruins > 1

    def recuo(a, u, n, L):
        menor = 30.0
        for t in (.1, .3, .5, .7, .9):
            d = 0.0
            while d < menor:
                q = a + u * L * t + n * d
                if folga_rua(*q) <= 0 or (d > .5 and (GG.tem(*q) or GZ.tem(*q))):
                    break
                d += .2
            menor = min(menor, d)
        return menor

    GT = Grade({k: P[k] for k in trocados if k < len(P) and len(P[k]) > 2 and abs(area(P[k])) >= 40})      # o que as zonas redesenharam
    def da_rua(a, u, n, L):
        vistos = 0
        for t in (.1, .3, .5, .7, .9):
            q0 = a + u * L * t
            d = .3
            while d < 20:
                q = q0 + n * d
                if folga_rua(*q) <= 0:
                    vistos += 1
                    break
                if d > 1.2 and (GG.tem(*q) or GZ.tem(*q) or GT.tem(*q)):
                    break
                d += .4
        return vistos >= 4

    def paredes(r):
        s = 1 if area(r) > 0 else -1
        for i in range(len(r)):
            a, b = r[i], r[(i + 1) % len(r)]
            if s < 0:
                a, b = b, a
            L = float(np.hypot(*(b - a)))
            if L < 1.2:
                continue
            u = (b - a) / L
            yield i, a, b, u, np.array((u[1], -u[0])), L

    fachadas = {}     # (prédio, parede) → lista de pontos
    sinais = []
    for tipo, x, y in pontos:
        p = np.array((x, y))
        dz = sorted((dist_anel(ZON[k], p), k) for k in GZ.perto(x, y, 12))
        dg = sorted((dist_anel(gen[k], p), k) for k in GG.perto(x, y, 12))
        d_z = dz[0][0] if dz else 99
        d_g = dg[0][0] if dg else 99
        if d_g > 10 and d_z >= 8 and tipo == 'farmacia':      # prédio que a zona redesenhou sem deixar contorno de colisão: vale o contorno original
            orig = [k for k in trocados if k < len(P) and len(P[k]) > 2 and np.hypot(*(P[k][0] - p)) < 60 and dist_anel(P[k], p) < 2]
            if orig:
                k = orig[0]
                ZON[len(ZON)] = P[k]
                GZ = Grade(ZON)
                dz, d_z = [(dist_anel(P[k], p), len(ZON) - 1)], dist_anel(P[k], p)
        if d_z <= d_g + .5 and d_z < 8:                      # prédio que já tem desenho próprio numa zona
            if tipo != 'farmacia':
                pulados.append((tipo, 'prédio já desenhado por zona', x, y))
                continue
            melhor = None
            for d, k in dz:
                if d > d_z + 4 or abs(area(ZON[k])) < 30:
                    continue
                for i, a, b, u, n, L in paredes(ZON[k]):
                    if L < 3 or coberto(a, u, n, L, k, GZ) or not da_rua(a, u, n, L):
                        continue
                    rc = recuo(a, u, n, L)
                    nota = rc + dist_seg(p, a, b) * .6 + (20 if rc >= 25 else 0)
                    if rc > .8 and (melhor is None or nota < melhor[0]):
                        melhor = (nota, a, b, u, n, L, rc)
            if melhor is None:
                pulados.append((tipo, 'em zona, sem parede de rua livre', x, y))
                continue
            _, a, b, u, n, L, rc = melhor
            sinais.append((tipo, a, b, min(rc, 30), x, y))
            continue
        if d_g > 10:
            pulados.append((tipo, 'longe de prédio', x, y))
            continue
        if d_g > 0 and len(dg) > 1 and dg[1][0] - d_g < 2.5:
            pulados.append((tipo, 'ponto ambíguo entre prédios', x, y))
            continue
        k = dg[0][1]
        r = gen[k]
        cand = []
        for i, a, b, u, n, L in paredes(r):
            # byte da parede: o da aresta que sai do vértice i no arquivo
            bits = fr[ini[k] + i] >> 3 & 3
            if L < 3.4 or bits not in (1, 2) or coberto(a, u, n, L, k, GG):
                continue
            rc = recuo(a, u, n, L)
            if rc < .15 and tipo != 'farmacia':      # farmácia rente à pista: só a parede, sem toldo nem bandeira
                continue
            cand.append((dist_seg(p, a, b) + min(rc, 30) * .3 - (4 if bits == 2 else 0) - min(L, 14) * .25, i, a, b, rc))
        if not cand:
            pulados.append((tipo, 'sem parede de rua livre', x, y))
            continue
        cand.sort(key=lambda c: c[0])
        _, i, a, b, rc = cand[0]
        fachadas.setdefault((k, i), []).append((tipo, x, y, a, b, rc, cand[1:]))

    def alturas(k, i, a, b):
        r = P[k]
        zt = z0[k] + Ht[k]
        nfl = max(1, arred((Ht[k] - 1) / fh_[k]))
        fa = max(1.8, (Ht[k] - 1) / nfl)
        piso, na = 1.0, nfl
        h = zt - sum(chao(*q) for q in r) / len(r)
        if Ht[k] - h >= 2.2 and h < 12:
            piso, na = Ht[k] - h, max(1, arred(h / fh_[k]))
            fa = max(1.8, h / na)
        if k >= N0 and na == 1 and fa > 4:
            fa = max(3.2, fa * .75)
        if fr[ini[k] + i] & 7 in (5, 6):
            na, fa = 2, (Ht[k] - piso) / 2
        L = float(np.hypot(*(b - a)))
        u = (b - a) / L
        n = np.array((u[1], -u[0]))
        g = [chao(*(a + u * L * t + n * .4)) for t in np.linspace(.05, .95, 13)]
        F = float(np.median(g)) + .06
        # o forro da loja é o primeiro piso do prédio que deixa 2,45 m sobre o chão da frente (rua acima do térreo: sobe um andar)
        topo = zt
        for m in range(1, na):
            t = z0[k] + piso + m * fa + .12
            if t - F >= 2.45 and max(g) <= t - .6:
                topo = min(zt, t)
                break
        return F, float(topo), min(g) - .5, max(g)

    itens = []
    for (k, i), lista in fachadas.items():
        a, b = lista[0][3], lista[0][4]
        L = float(np.hypot(*(b - a)))
        u = (b - a) / L
        n = np.array((u[1], -u[0]))
        # ponta enfiada no prédio vizinho: encurta até sair
        for _ in range(8):
            if L > 3.4 and (GG.tem(*(a + u * .05 + n * .09), menos=k) or GZ.tem(*(a + u * .05 + n * .09))):
                a, L = a + u * .3, L - .3
            if L > 3.4 and (GG.tem(*(b - u * .05 + n * .09), menos=k) or GZ.tem(*(b - u * .05 + n * .09))):
                b, L = b - u * .3, L - .3
        F, topo, zz, gmax = alturas(k, i, a, b)
        if topo - F < 2.45 or gmax > topo - .6:
            pulados += [(q[0], 'ladeira ou pé-direito baixo no térreo', q[1], q[2]) for q in lista]
            continue
        cabe = max(1, int(L // 3.6))
        lista.sort(key=lambda q: q[0] != 'farmacia')
        pulados += [(q[0], 'sem largura na fachada', q[1], q[2]) for q in lista[cabe:]]
        lista = sorted(lista[:cabe], key=lambda q: float((np.array(q[1:3]) - a) @ u))
        for m, q in enumerate(lista):
            p0, p1 = a + u * L * m / len(lista), a + u * L * (m + 1) / len(lista)
            f, _, baixo, alto = alturas(k, i, p0, p1)
            if topo - f < 2.45:
                f = F
            itens.append((q[0], 'loja', p0, p1, f, topo, min(zz, baixo), q[5], m == 0, m == len(lista) - 1))
    cal = RAIZ / '_scripts' / 'comercio_placas.json'      # onde a parede desenhada pela zona está de fato: comercio_check.cjs --calibra
    cal = json.loads(cal.read_text(encoding='utf8')) if cal.exists() else {}
    extra = {}
    for tipo, a, b, rc, x, y in sinais:
        chave = f'{a[0]:.1f},{a[1]:.1f}'
        if chave in cal:
            if cal[chave] is None:
                pulados.append((tipo, 'em zona, sem bandeira (comercio_placas.json)', x, y))
                continue
            extra[(round(float(a[0]), 2), round(float(a[1]), 2))] = cal[chave]
        L = float(np.hypot(*(b - a)))
        u = (b - a) / L
        n = np.array((u[1], -u[0]))
        g = [chao(*(a + u * L * t + n * .4)) for t in (.1, .5, .9)]
        itens.append((tipo, 'placa', a, b, float(np.median(g)), float(np.median(g)) + 3.6, min(g) - .5, rc, True, True))

    # comércio em prédio de zona que não tinha vitrine do tipo: o trecho de parede (medido no prédio montado) que vira loja
    alturas_corte = {}
    nas_zonas = []      # meio de cada trecho que virou loja: ali a bandeira sobre a mesma parede sai
    for tipo, ax, ay, bx, by, F, Tp, zz, rc, *h in json.loads((RAIZ / '_scripts' / 'comercio_terreo.json').read_text(encoding='utf8')):
        a, b = np.array((ax, ay)), np.array((bx, by))
        itens.append((tipo, 'zona', a, b, F, Tp, zz, rc, True, True))
        nas_zonas.append((a + b) / 2)
        if h:
            alturas_corte[(ax, ay)] = h
    itens = [it for it in itens if it[1] != 'placa' or not any(np.hypot(*((it[2] + it[3]) / 2 - m)) < 2 for m in nas_zonas)]
    # uma parte (zona) por quadro de 500 m
    partes = {}
    for it in itens:
        c = (it[2] + it[3]) / 2
        partes.setdefault((int(c[0] // 500), int(c[1] // 500)), []).append(it)
    sai = []
    for chave in sorted(partes):
        linhas = []
        for tipo, modo, a, b, F, topo, zz, rc, e0, e1 in sorted(partes[chave], key=lambda v: (v[2][0], v[2][1])):
            # v: sorteio estável pela posição
            v = (int(round(a[0] * 5)) * 73856093 ^ int(round(a[1] * 5)) * 19349663) % 997
            linhas.append([tipo, modo, round(float(a[0]), 2), round(float(a[1]), 2), round(float(b[0]), 2), round(float(b[1]), 2),
                           round(float(F), 2), round(float(topo), 2), round(float(zz), 2), round(float(rc), 1), v]
                          + (extra.get((round(float(a[0]), 2), round(float(a[1]), 2)), []) if modo == 'placa' else
                             alturas_corte.get((round(float(a[0]), 2), round(float(a[1]), 2)), []) if modo == 'zona' else []))
        sai.append(linhas)
    cab = ('// Feito por _scripts/comercio.py: a parede que cada farmácia ou comércio ocupa. Sem nomes: só o tipo.\n'
           '// [tipo, "loja" (térreo inteiro), "placa" (só o letreiro, em prédio de zona) ou "zona" (loja num trecho de prédio de zona), ax, ay, bx, by, piso, topo, base, recuo até o asfalto, sorteio]\n'
           '// Posição dos pontos: OpenStreetMap (ODbL).\n')
    (RAIZ / 'site' / 'comercio_dados.js').write_text(cab + 'export const DADOS = ' + json.dumps(sai, separators=(',', ':')).replace('],[', '],\n[') + ';\n', encoding='utf8', newline='\n')

    from collections import Counter
    print('itens', len(itens), 'partes', len(sai))
    for m in ('loja', 'placa', 'zona'):
        print(m, dict(Counter(i[0] for i in itens if i[1] == m)))
    print('pulados', len(pulados), dict(Counter(p[1] for p in pulados)))
    print('farmácias puladas', [(p[1], round(p[2]), round(p[3])) for p in pulados if p[0] == 'farmacia'])
    if len(sys.argv) > 2:      # a lista dos pulados fica ao lado do extras.json, fora do repositório
        Path(sys.argv[2]).with_name('comercio_pulados.json').write_text(
            json.dumps([[a, b, round(c), round(d)] for a, b, c, d in pulados], ensure_ascii=False), encoding='utf8')

main()
