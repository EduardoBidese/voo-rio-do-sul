"""Grade da enchente: a partir de que nível da régua cada ponto alaga. Uma grade só serve para todos os anos.
    python -X utf8 _scripts/enchente.py      rodar de novo quando mudar o relevo.bin, a máscara de água ou o enchente_perfil.json
    python -X utf8 _scripts/enchente.py --curvas subida.json      só a subida hora a hora de cada ano (leituras da ANA, estação 83300200) para o enchentes.json

  relevo   o mesmo relevo.bin que o site mostra (levantamento SIGSC de 2012, 8 m, chão sem prédio nem ponte), para a borda da água bater com o chão desenhado
  perfil   enchente_perfil.json: em pontos ao longo dos rios, a altura (0 = centro da cena) que a água teria com a régua em zero. Água de cheia = perfil + nível: desce com o rio.
           É calibração nossa, estimada comparando o relevo com cotas de inundação publicadas; NÃO é o zero oficial da régua e não se mostra na tela
  ligação  de cada ponto até o rio, o caminho que obriga o menor nível (reconstrução morfológica): buraco sem ligação só alaga quando a água passa a borda.
           Nos ribeirões do OpenStreetMap a travessia de aterro de rua (bueiro) fica aberta: passa a cota do leito dos dois lados
  afundado na margem sul do Jardim América o terreno de 2012 traz nível de rio dentro de ruas e quadras. Só ali (`AFUNDADO`), quem decide a partir de que nível alaga é a altura das ruas
           na superfície do mesmo levantamento (`falta`). O chão desenhado continua o do relevo.bin: ali o navegador rebaixa a água na chegada, para a fundura ser a de verdade, e a leva ao nível do rio nos 2,5 m seguintes
Simplificações: a mesma forma de linha d'água em todos os níveis, sem velocidade, sem tempo, sem chuva local e sem rede de drenagem."""
import gzip, json, sys
from datetime import datetime
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, label, map_coordinates, maximum_filter1d, minimum_filter, minimum_filter1d
AQUI = Path(__file__).resolve().parent.parent; D = AQUI / "site" / "dados"; R, N, P, MAIOR = 5200, 1301, 8, 20
FONTE = next(p / "Instagram inova" for p in AQUI.parents if (p / "Instagram inova").is_dir()) / "reels_2027-01" / "mapa-3d-rio-do-sul" / "dados"
Image.MAX_IMAGE_PIXELS = None

def relevo():
    """altura do chão do site em metros (0 = centro da cena), linha 0 = sul"""
    b = np.frombuffer(gzip.decompress((D / "relevo.bin").read_bytes()), np.uint8).astype(np.uint32); k = N * N
    return (np.cumsum(((b[:k] << 8) | b[k:2 * k]).reshape(N, N), axis=1) & 65535) / 50. - 50

def ribeiroes():
    from rasterio.warp import transform
    o = []
    for e in json.loads((FONTE / "osm.json").read_text(encoding="utf8"))["elements"]:
        if e.get("tags", {}).get("waterway") in ("stream", "river") and e.get("geometry"):
            x, y = transform("EPSG:4326", "EPSG:32722", [p["lon"] for p in e["geometry"]], [p["lat"] for p in e["geometry"]]); q = np.c_[np.array(x) - 633603, np.array(y) - 6989862]
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; t = np.arange(0, s[-1], 4.); o.append(np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])])
    return o

def campo(pontos):
    """perfil [x, y, altura] -> grade: alisa ao longo do leito (300 m); cada ponto da cidade segue o rio mais próximo, com passagem suave nas divisas"""
    p = np.array(pontos, float); W = np.zeros((N, N)); S = np.zeros((N, N)); i, j = np.round((p[:, 1] + R) / P).astype(int), np.round((p[:, 0] + R) / P).astype(int); W[i, j] = 1; S[i, j] = p[:, 2]
    s = gaussian_filter(S, 300 / P) / np.maximum(gaussian_filter(W, 300 / P), 1e-12); _, (a, b) = edt(W == 0, return_indices=True); return gaussian_filter(s[a, b], 200 / P)

def rio():
    g = np.arange(-R, R + 1, P); X, Y = np.meshgrid(g, g); m = np.asarray(Image.open(AQUI / "site" / "fotos22" / "agua.webp").convert("L").resize((R // 2, R // 2), Image.BOX)).astype(float) / 255
    L, _ = label(map_coordinates(m, [(R - Y) / 4 - .5, (X + R) / 4 - .5], order=1, mode="nearest") > .6, np.ones((3, 3))); t = np.bincount(L.ravel()); t[0] = 0; return t[L] * 64 > 3e4     # os dois trechos grandes; lagoa não é rio

AFUNDADO = (690, 2640, -430, 40)      # x e y da margem sul do Jardim América; fora desta caixa nada muda

def falta(d, rio):
    """quantos metros o relevo está abaixo da rua de verdade, na caixa AFUNDADO: superfície menos terreno de 2012 nos pontos de rua lisos (sem copa, telhado nem carro), mediana em 30 m,
    interpolada entre eles; só onde a maior parte da rua em volta (60 m) está afundada e o terreno fica abaixo de 9,5 m na régua, a menos de 90 m dessa rua, e some no barranco, de 32 a 8 m do rio"""
    from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
    from scipy.spatial import cKDTree
    M, S = (np.load(FONTE / "sc" / f"{n}-2012.npy", mmap_mode="r") for n in ("MDT", "MDS")); a0, a1, b0, b1 = AFUNDADO; q = []
    for nome, linhas in json.loads((D / "ruas.json").read_text(encoding="utf8")):
        if "Ponte" in nome or "Elevado" in nome: continue
        for l in linhas:
            p = np.array(l, float).reshape(-1, 2); u = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; w = np.arange(0, u[-1] + 1, 4)
            for x, y in zip(np.interp(w, u, p[:, 0]), np.interp(w, u, p[:, 1])):
                if not (a0 - 60 < x < a1 + 60 and b0 - 60 < y < b1) or rio[round((y + R) / P), round((x + R) / P)]: continue
                i, j = int((R - y) / 2), int((x + R) / 2); v = np.sort(np.asarray(S[i - 2:i + 3, j - 2:j + 3]).ravel())
                if v[15] - v[3] < .8: q.append((x, y, v[6] - M[i, j]))      # rua lisa: metade do meio da janela de 10 m quase plana
    q = np.array(q); pt = q[:, :2]; viz = cKDTree(pt).query_ball_point(pt, 30); k = np.array([len(v) >= 5 for v in viz]); e = np.array([np.median(q[v, 2]) for v in viz])[k]; pt = pt[k]; viz = cKDTree(pt).query_ball_point(pt, 60); e = np.where([e[n] > .4 and len(v) >= 12 and (e[v] > .7).mean() >= .5 for n, v in enumerate(viz)], e, 0)      # rua sozinha com beiral ou caminhão não conta
    g = np.arange(-R, R + 1, P); X, Y = np.meshgrid(g, g); c = (X >= a0) & (X <= a1) & (Y >= b0) & (Y <= b1); xy = np.c_[X[c], Y[c]]; f = LinearNDInterpolator(pt, e)(xy); f = np.where(np.isnan(f), NearestNDInterpolator(pt, e)(xy), f)
    f = f * np.clip((90 - cKDTree(pt[e > .7]).query(xy)[0]) / 40, 0, 1); o = np.zeros((N, N)); o[c] = f; b = np.clip((edt(~rio) * P - 8) / 24, 0, 1); o = gaussian_filter(o, 1) * b * b * (3 - 2 * b); o *= np.clip((9.5 - d) / .5, 0, 1); o[~c | (o < .15)] = 0; return o

def liga(d, rio):
    """nível mínimo da régua que leva água do rio a cada ponto; d = chão menos o perfil"""
    from skimage.morphology import reconstruction
    c = d.copy()
    for q in ribeiroes():      # bueiro: ao longo do ribeirão, um aterro de até ~80 m não segura a água
        i, j = np.round((q[:, 1] + R) / P).astype(int), np.round((q[:, 0] + R) / P).astype(int); k = (i > 0) & (j > 0) & (i < N - 1) & (j < N - 1); i, j = i[k], j[k]
        if len(i) < 3: continue
        aberto = maximum_filter1d(minimum_filter1d(minimum_filter(c, 3)[i, j], 21, mode="nearest"), 21, mode="nearest"); c[i, j] = np.minimum(c[i, j], aberto)
    # borda leste: o vale do ribeirão a nordeste sai do recorte e encontra o rio logo adiante, então a cheia também entra por ali
    s = np.where(rio, c, 1e3); g = np.arange(-R, R + 1, P); k = (g > 1900) & (g < 4000); s[k, -1] = c[k, -1]; return reconstruction(s, c, method="erosion", footprint=np.ones((3, 3)))

def aumenta(s):
    """131 x 131 (80 m) -> 1301 x 1301, com a mesma conta que o navegador faz"""
    k = np.minimum(np.arange(N) / 10, 129.9999); i = k.astype(int); f = k - i; a = s[i] * (1 - f)[:, None] + s[i + 1] * f[:, None]; return a[:, i] * (1 - f) + a[:, i + 1] * f

def bacias(d, t):
    """baixadas atrás de uma barreira: a ligação com o rio abre num nível só (`passa`) e o fundo já está abaixo dele. O navegador enche cada uma aos poucos, a partir da passagem.
    Devolve o número de cada bacia por ponto (0 = nenhuma), a distância até a passagem andando por dentro dela (0 a 255, parte da maior), o nível que abre e a maior distância (m)"""
    from scipy.ndimage import find_objects, minimum_filter
    from skimage.graph import MCP_Geometric
    from skimage.measure import label as rotula
    m = t < 14.2; L = rotula(np.where(m,      # mesmo nível e encostados = mesma bacia, com a soleira da passagem junto
         np.unique(t, return_inverse=True)[1].reshape(t.shape) + 1, 0), connectivity=2, background=0)
    fora = minimum_filter(t, 3) < t - 1e-9; I = np.zeros((N, N), np.uint16); W = np.zeros((N, N), np.uint8); passa, longe = [], []
    for n, q in enumerate(find_objects(L), 1):
        k = L[q] == n; p = t[q][k][0]; f = p - d[q][k]
        if f.max() < .05 or ((f > .05).sum() < 3 and f.max() < .3): continue
        b = k & fora[q]; b = b if b.any() else k; c = MCP_Geometric(np.where(k, 1., np.inf)).find_costs(np.argwhere(b))[0]; g = np.where(k & np.isfinite(c), c, 0); a = max(g.max(), 1)
        passa.append(p); longe.append(a * P); I[q][k] = len(passa); W[q][k] = np.round(g[k] / a * 255)
    return I, W, np.array(passa), np.array(longe)

def grava():
    """enchente.bin (gzip): perfil de 80 em 80 m (131 x 131, cm + 5000, uint16); na grade do relevo, quanto o ponto espera além da própria altura (uint8, 5 cm, 255 = nunca),
    o número da bacia (uint16) a distância até a passagem (uint8) e quanto o chão desenhado está afundado (uint8, 5 cm); por bacia, o nível que abre (cm, uint16) e o comprimento (m, uint16). uint16 = todos os bytes altos, depois os baixos.
    O navegador soma: alaga em chão - perfil + espera. Quase tudo é zero, por isso o arquivo é pequeno"""
    s = np.round(campo(json.loads((AQUI / "_scripts" / "enchente_perfil.json").read_text(encoding="utf8"))["pontos"])[::10, ::10] * 100 + 5000).astype(np.uint16)
    r = rio(); d = relevo() - aumenta(s / 100. - 50); f = np.round(falta(d, r) / .05); alto = d + f * .05; t = liga(alto, r); e = np.clip(np.round((t - d) / .05), 0, 254); e[e < 2] = 0; e[d > MAIOR] = 0; e[(t > MAIOR) & (d <= MAIOR)] = 255
    I, W, passa, longe = bacias(alto, t); I[f > 0] = 0; W[f > 0] = 0;      # no afundado quem enche aos poucos é a superfície, que começa no chão desenhado
    e[I > 0] = 0; dois = lambda v: (np.asarray(v, np.uint16) >> 8).astype(np.uint8).tobytes() + (np.asarray(v, np.uint16) & 255).astype(np.uint8).tobytes()
    b = gzip.compress(dois(s) + e.astype(np.uint8).tobytes() + dois(I) + W.tobytes() + f.astype(np.uint8).tobytes() + dois(np.round(passa * 100)) + dois(np.round(longe)), 9, mtime=0); (D / "enchente.bin").write_bytes(b)
    print("enchente.bin", len(b) // 1024, "KB;", len(passa), "bacias, a mais comprida", round(longe.max()), "m; sobram", round(((t - d > .05) & (t < 14.2) & (I == 0)).sum() * 64 / 1e4, 1), "ha de poças miúdas"); return d, t

def curvas(arq):
    """da primeira leitura de 7 m do trecho do pico até o pico: [hora, nível, hora, nível...], só onde há leitura de hora em hora. O pico oficial é outro (Defesa Civil): quem ajusta é o navegador"""
    E = json.loads((D / "enchentes.json").read_text(encoding="utf8")); mes = dict(zip("janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(), range(1, 13)))
    S = {e["enchente"]: [(datetime.fromisoformat(q[0]), q[1]) for q in e["leituras"]] for e in json.loads(Path(arq).read_text(encoding="utf8"))["enchentes"]}
    for e in E["eventos"]:
        e.pop("curva", None); l = S[f"{e['ano']}-{next(n for m, n in mes.items() if m in e['data']):02d}"]; k = max(range(len(l)), key=lambda i: l[i][1]); a = k
        while a and l[a - 1][1] >= 7: a -= 1
        q = l[a:k + 1]; h = [(x - q[0][0]).total_seconds() / 3600 for x, _ in q]; v = [y for _, y in q]
        if len(q) < 20 or abs(v[-1] - e["nivel"]) > .5: print(e["data"], "sem curva:", len(q), "leituras, pico", v[-1]); continue
        assert max(np.abs(np.diff(v))) < 1.2 and min(v) >= 7 and max(v) < 14, "leitura estranha"
        print(e["data"], len(q), "leituras,", round(h[-1]), "h, começa em", v[0], "pico", v[-1], "oficial", e["nivel"], "maior falha", max(np.diff(h)), "h, maior salto", round(max(np.abs(np.diff(v))), 2), "m")
        e["curva"] = [round(x, 2) if x % 1 else int(x) for p in zip(h, v) for x in p]
    E["fonteCurva"] = "ANA, estação 83300200, Rio do Sul - Novo"; ev = E.pop("eventos"); t = json.dumps(E, ensure_ascii=False, indent=2)[:-2] + ',\n  "eventos": [\n    ' + ",\n    ".join(json.dumps(e, ensure_ascii=False) for e in ev) + "\n  ]\n}\n"; (D / "enchentes.json").write_text(t, encoding="utf8", newline="\n")

if __name__ == "__main__":
    if "--curvas" in sys.argv: curvas(sys.argv[-1]); sys.exit()
    d, t = grava(); r = rio()
    for h in range(7, 15): print(h, "m na régua:", round(((t <= h) & ~r).sum() * 64 / 1e4), "ha alagados fora do rio;", round(((d <= h) & (t > h)).sum() * 64 / 1e4, 1), "ha baixos sem ligação")
