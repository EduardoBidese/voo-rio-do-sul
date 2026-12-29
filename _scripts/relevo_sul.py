"""Ruas que o terreno de 2012 afunda. Margem sul do Jardim América: o terreno do levantamento de 2012 (MDT) traz ali nível de rio dentro de ruas e quadras; a superfície do mesmo levantamento (MDS) mostra as ruas de 1 a 3 m acima.
O passo `relevo` do exportar.py soma `calcula()` ao terreno antes de gravar o relevo.bin e guarda o que somou em relevo_sul.bin, que os outros passos leem com `subiu()`:
o telhado e a copa foram medidos na superfície, então o topo fica onde estava e quem encurta é a altura acima do chão.
  altura    a das ruas lisas da superfície de 2012 (sem copa, telhado nem carro), mediana em 30 m, interpolada entre elas; nunca sobe mais do que a falta medida nessas ruas
  onde      em volta de rua afundada (a maior parte dela, em 60 m, mais de 0,7 m abaixo), até 50 m dela, sumindo aos 120 m; some também entre 9 e 10,5 m na régua (pé do morro)
  barranco  nada muda até 8 m do rio; de 8 a 32 m sobe aos poucos (a superfície ali é copa de árvore: estimado). O leito e o lado norte não mudam
Fora da margem sul, o mesmo método em dois trechos (`BAIXOS`): uma rua ao longo do rio e as quadras ao norte de um vale de ribeirão.
  vale      onde há ribeirão o leito e o barranco não mudam: nada sobe ao sul da linha de fundo nem a menos de 16 m ao norte dela; a rua que atravessa continua descendo até ele. Sem a trava do pé do morro, e basta um quarto da rua em volta afundada
Miolo de quadra é interpolado, não medido. Depois de mudar: exportar.py relevo predios arvores, predios_ajustes.py, enchente.py, zonas.mjs, frentes.mjs."""
import gzip, json
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, map_coordinates
R, N, P = 5200, 1301, 8; ARQ = Path(__file__).with_name("relevo_sul.bin")
CAIXA = (640, 2690, -600, 40); SUL = -20      # x e y da área; rua com y acima de SUL é da outra margem
VALE = ((40, -622), (100, -627), (165, -632), (190, -634), (215, -643), (250, -650), (290, -665))      # fundo do vale, do morro ao rio (lido no terreno)
BAIXOS = (((-750, -300, -1585, -1400), None), ((0, 300, -660, -480), VALE))      # (caixa, linha de fundo)

def calcula(z):
    """z = terreno em metros (0 = centro da cena), linha 0 = sul, de 8 em 8 m -> quantos metros cada ponto sobe"""
    o = _trecho(z, CAIXA, SUL, -430, 10.5)
    for caixa, vale in BAIXOS: o = np.maximum(o, _trecho(z, caixa, caixa[3], caixa[2], 99, vale))
    return o

def _trecho(z, caixa, sul, funda_y, teto, vale=None):      # teto = altura na régua do pé do morro, só na margem sul
    import enchente as E
    from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
    from scipy.spatial import cKDTree
    M, S = (np.load(E.FONTE / "sc" / f"{n}-2012.npy", mmap_mode="r") for n in ("MDT", "MDS")); m = len(M) // 2; z0 = float(M[m - 5:m + 5, m - 5:m + 5].mean())
    s = E.aumenta(np.round(E.campo(json.loads((E.AQUI / "_scripts" / "enchente_perfil.json").read_text(encoding="utf8"))["pontos"])[::10, ::10] * 100 + 5000) / 100 - 50)
    rio = E.rio(); d = z - s; a0, a1, b0, b1 = caixa; q = []
    norte = lambda x, y: y - np.interp(x, *np.array(vale, float).T)      # quanto o ponto está ao norte do fundo do vale
    for nome, linhas in json.loads((E.D / "ruas.json").read_text(encoding="utf8")):
        if "Ponte" in nome or "Elevado" in nome: continue
        for l in linhas:
            p = np.array(l, float).reshape(-1, 2); u = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; w = np.arange(0, u[-1] + 1, 4)
            for x, y in zip(np.interp(w, u, p[:, 0]), np.interp(w, u, p[:, 1])):
                a, b = round((y + R) / P), round((x + R) / P)
                if not (a0 - 10 < x < a1 + 10 and b0 < y < sul) or rio[a, b] or (vale and norte(x, y) < 25): continue
                i, j = int((R - y) / 2), int((x + R) / 2); v = np.sort(np.asarray(S[i - 2:i + 3, j - 2:j + 3]).ravel())
                if v[15] - v[3] < .8: q.append((x, y, v[6] - M[i, j], v[6] - z0 - s[a, b]))      # rua lisa: metade do meio da janela de 10 m quase plana
    q = np.array(q); viz = cKDTree(q[:, :2]).query_ball_point(q[:, :2], 30); k = np.array([len(v) >= 5 for v in viz]); e, t = (np.array([np.median(q[v, c]) for v in viz])[k] for c in (2, 3)); p = q[k, :2]      # e = quanto falta, t = altura da rua na régua
    viz = cKDTree(p).query_ball_point(p, 60); e = np.where([e[n] > .4 and len(v) >= 12 and (e[v] > .7).mean() >= (.25 if vale else .5) for n, v in enumerate(viz)], e, 0)      # rua sozinha com beiral ou caminhão não conta
    funda = p[(e > .7) & (map_coordinates(d, [(p[:, 1] + R) / P, (p[:, 0] + R) / P], order=1) < teto - 1) & (p[:, 1] > funda_y)]
    g = np.arange(-R, R + 1, P); X, Y = np.meshgrid(g, g); c = (X >= a0) & (X <= a1) & (Y >= b0) & (Y <= b1); xy = np.c_[X[c], Y[c]]; macio = lambda v: (lambda u: u * u * (3 - 2 * u))(np.clip(v, 0, 1))
    def entre(v): f = LinearNDInterpolator(p, v)(xy); return np.where(np.isnan(f), NearestNDInterpolator(p, v)(xy), f)
    o = np.zeros((N, N)); o[c] = np.minimum(np.maximum(entre(t) - d[c], 0), entre(e)) * macio((120 - cKDTree(funda).query(xy)[0]) / 70)
    o = gaussian_filter(o, 1.5) * macio((edt(~rio) * P - 8) / 24) * np.clip((teto - d) / 1.5, 0, 1)
    if vale: o *= macio((norte(X, Y) - 16) / 24)
    o[(o < .02) | (Y > b1)] = 0; return np.round(o * 50) / 50

def guarda(o): ARQ.write_bytes(gzip.compress(np.round(o * 50).astype(np.uint8).tobytes(), 9, mtime=0))      # de 2 em 2 cm

def subiu(x, y):
    """metros que o chão subiu em cada ponto"""
    o = np.frombuffer(gzip.decompress(ARQ.read_bytes()), np.uint8).reshape(N, N) / 50.; return map_coordinates(o, [(np.asarray(y, float) + R) / P, (np.asarray(x, float) + R) / P], order=1, mode="nearest")
