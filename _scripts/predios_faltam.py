"""Construções que aparecem na ortofoto de 2022 da prefeitura e que o levantamento de 2012 (predios.bin) não trazia:
acrescenta, no FIM do predios.bin, os contornos de predios_faltam.json (traçados sobre a ortofoto; altura do levantamento de 2012).
    python -X utf8 _scripts/predios_faltam.py       repetível; roda sozinho no fim do predios_ajustes.py
Os índices anteriores não mudam. O json traz n0 (quantos o arquivo tinha antes) e, por construção, c (contorno em metros), h (altura acima do
chão), tel (1 = duas águas, 0 = plano) e, quando se sabe, pav (andares: 1 = casa térrea) e
est (1 = altura estimada pelo tamanho e pela sombra na ortofoto, não medida: o prédio não aparece no levantamento de 2012). O app.js junta os acrescentados à malha da quadra deles. Depois: _scripts/zonas.mjs."""
import gzip, json
from pathlib import Path
import numpy as np
import shapely
from predios_ajustes import chao
from relevo_sul import subiu

AQUI = Path(__file__).resolve().parent
BIN = AQUI.parent / "site/dados/predios.bin"
R = 5200
SOBRA = 2      # m2 sobre prédio existente, ou sobre outra peça da lista, a partir dos quais a peça é recusada

def planos(v):
    d = np.diff(v.astype(np.uint16), prepend=0).astype(np.uint16); return (d >> 8).astype(np.uint8).tobytes() + (d & 255).astype(np.uint8).tobytes()

def grava():
    d = json.loads((AQUI / "predios_faltam.json").read_text(encoding="utf-8")); n0, novos = d["n0"], d["p"]
    b = gzip.decompress(BIN.read_bytes()); N, T = map(int, np.frombuffer(b, np.uint32, 2))
    assert N >= n0 and len(b) == 8 + 8 * N + 4 * T, "formato do predios.bin mudou"
    u8 = [np.frombuffer(b, np.uint8, N, 8 + i * N)[:n0] for i in range(4)]
    def le(o, m):
        a = np.frombuffer(b, np.uint8, m, o).astype(np.int64); c = np.frombuffer(b, np.uint8, m, o + m); return np.cumsum((a << 8) | c) & 65535
    base, alt = le(8 + 4 * N, N)[:n0], le(8 + 6 * N, N)[:n0]
    t0 = int(u8[1].astype(int).sum()); o = 8 + 8 * N; px, py = le(o, T)[:t0], le(o + 2 * T, T)[:t0]
    # nenhuma cai sobre prédio do levantamento: vale o arquivo inteiro, inclusive os que uma zona substitui (de longe é o genérico que aparece)
    xy = (np.c_[px, py] - 32768) / 5; off = np.r_[0, np.cumsum(u8[1].astype(int))]
    velhos = shapely.make_valid(np.array([shapely.Polygon(xy[off[k]:off[k + 1]]) for k in range(n0) if u8[1][k] > 2], object)); arv = shapely.STRtree(velhos)
    q, postas = [], []
    for i, p in enumerate(novos):
        P = np.array(p["c"], float); G = shapely.make_valid(shapely.Polygon(P))
        sobre = sum(G.intersection(velhos[k]).area for k in arv.query(G))
        if sobre > SOBRA:
            print(f"recusada a peça {i} ({P.mean(0)[0]:.0f}, {P.mean(0)[1]:.0f}): {sobre:.0f} m2 sobre prédio existente"); continue
        outra = next((k for k, g in postas if G.intersection(g).area > SOBRA), None)      # nem entre si: vale a primeira da lista
        if outra is not None:
            print(f"recusada a peça {i} ({P.mean(0)[0]:.0f}, {P.mean(0)[1]:.0f}): sobre a peça {outra}"); continue
        postas.append((i, G))
        z = chao(P); cx, cy = P.mean(0)
        quad = int(np.clip((cy + R) // 800, 0, 12) * 13 + np.clip((cx + R) // 800, 0, 12))
        # o relevo do site é uma malha de 8 m: em barranco, o telhado sobe o bastante para o chão não engolir a casa no lado de cima
        alto = chao(np.concatenate([P + (np.roll(P, -1, 0) - P) * t for t in (0, .25, .5, .75)])).max()
        h = p["h"] if p.get("est") else max(min(p["h"], 2.4), p["h"] - float(np.median(subiu(P[:, 0], P[:, 1]))))      # medida contra o terreno de 2012: onde o relevo_sul.py levantou o chão, o telhado fica
        h = max(h, alto - np.median(z) + 1.8)
        zmin = z.min(); parede = h + np.median(z) - zmin
        andar = min(255, max(30, int(np.ceil(parede * 10 / p["pav"])))) if p.get("pav") else 30      # altura do andar em dm: em barranco a parede cresce, os andares não
        q.append((quad, len(P), p["tel"] | 4, andar, int(round((zmin - 1 + 50) * 50)), int(round((parede + 1) * 100)), P))
    q.sort(key=lambda t: t[0])                                  # quadra por quadra, como o resto do arquivo
    col = lambda i, a: np.r_[a, [t[i] for t in q]]
    pts = np.round(np.concatenate([t[6] for t in q]) * 5).astype(np.int64) + 32768
    novo = (np.array([n0 + len(q), t0 + len(pts)], np.uint32).tobytes()
            + b"".join(col(i, u8[i]).astype(np.uint8).tobytes() for i in range(4))
            + planos(col(4, base)) + planos(col(5, alt)) + planos(np.r_[px, pts[:, 0]]) + planos(np.r_[py, pts[:, 1]]))
    if novo != b: BIN.write_bytes(gzip.compress(novo, 9, mtime=0))
    print(f"predios.bin: {n0} do levantamento + {len(q)} da ortofoto de 2022" + ("" if novo != b else " (já estava)"))

if __name__ == "__main__":
    grava()
