"""Tira a água falsa de site/dados/agua.webp na cidade toda.

    python -X utf8 _scripts/agua.py [--confere]

Só fica água onde há rio no OpenStreetMap (polígonos do Itajaí-Açu, do Sul e do Oeste, e lagos) ou lago no mapa de hidrografia da
Prefeitura de Rio do Sul (CIGA Geo), mais o que tem cor de água na foto a até 30 m do rio. Lê e grava o mesmo arquivo (rodar de novo
não muda nada de vista); o `exportar.py agua` chama isto depois de gerar a máscara. --confere grava a folha com as maiores manchas
tiradas, sobre a foto, e a lista completa em cache/cidade/orto2022/agua/.
"""
import json, sys, time, urllib.parse, urllib.request, gzip
from pathlib import Path

import cv2, numpy as np
from PIL import Image, ImageDraw
from rasterio.warp import transform
from scipy.ndimage import binary_fill_holes

Image.MAX_IMAGE_PIXELS = None
RAIZ = Path(__file__).resolve().parents[1]; SITE = RAIZ / "site"; R = 5200
PRINCIPAL = next(p for p in [RAIZ, *RAIZ.parents] if p.name == "voo-rio-do-sul")
CACHE = PRINCIPAL / "cache/cidade/orto2022/agua"
OSM = PRINCIPAL.parent / "Instagram inova/reels_2027-01/mapa-3d-rio-do-sul/dados/osm.json"
N = 5200                                       # trabalho a 2 m/px; a máscara sai com 2600 (4 m/px)


def hidrografia():
    """Mapa de hidrografia da Prefeitura, 2 m/px, um pedido por vez."""
    CACHE.mkdir(parents=True, exist_ok=True); m = Image.new("RGBA", (N, N))
    for i in range(4):
        for j in range(4):
            f = CACHE / f"h_{i}_{j}.png"
            if not f.exists():
                x0, y0 = 633603 - R + i * 2600, 6989862 - R + j * 2600
                u = "https://maps.geo.ciga.sc.gov.br/portal/riodosul/wms?" + urllib.parse.urlencode(dict(
                    service="WMS", version="1.1.1", request="GetMap", layers="riodosul:hidrografia", styles="", srs="EPSG:31982",
                    bbox=f"{x0},{y0},{x0 + 2600},{y0 + 2600}", width=1300, height=1300, format="image/png", transparent="true"))
                r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "map-reference/1.0"}), timeout=60); b = r.read()
                if b[:2] == b"\x1f\x8b": b = gzip.decompress(b)
                if not r.headers.get_content_type().startswith("image/"): sys.exit("o servidor reclamou: " + b[:300].decode("utf8", "replace"))
                f.write_bytes(b); time.sleep(1.5)
            m.paste(Image.open(f).convert("RGBA"), (i * 1300, (3 - j) * 1300))
    return np.asarray(m)


def px(g):
    X, Y = transform("EPSG:4326", "EPSG:32722", [p["lon"] for p in g], [p["lat"] for p in g])
    return (np.array([[x - 633603 + R, R - (y - 6989862)] for x, y in zip(X, Y)]) / 2).round().astype(np.int32)


def aneis(vias):
    """Junta os pedaços de uma relação em anéis, ponta com ponta."""
    soltos = [[(p["lat"], p["lon"]) for p in v] for v in vias]; saida = []
    while soltos:
        a = soltos.pop()
        while a[0] != a[-1]:
            for k, b in enumerate(soltos):
                if b[0] == a[-1]: a += b[1:]
                elif b[-1] == a[-1]: a += b[::-1][1:]
                elif b[-1] == a[0]: a = b[:-1] + a
                elif b[0] == a[0]: a = b[::-1][:-1] + a
                else: continue
                soltos.pop(k); break
            else: break                       # anel aberto (a relação sai da área)
        if len(a) > 3: saida.append(px([{"lat": y, "lon": x} for y, x in a]))
    return saida


def permitido():
    el = json.loads(OSM.read_text(encoding="utf8"))["elements"]
    rio = np.zeros((N, N), np.uint8); lago = np.zeros((N, N), np.uint8)
    for e in el:
        t = e.get("tags", {})
        if t.get("natural") != "water" and t.get("waterway") != "riverbank": continue
        if e["type"] == "way" and len(e.get("geometry") or []) > 3:
            cv2.fillPoly(lago, [px(e["geometry"])], 1)
        elif e["type"] == "relation":
            um = np.zeros((N, N), np.uint8)
            for papel, cor in (("outer", 1), ("inner", 0)):
                for a in aneis([m["geometry"] for m in e["members"] if m.get("geometry") and m.get("role") == papel]):
                    cv2.fillPoly(um, [a], cor)
            rio |= um
    h = hidrografia().astype(int); r, g, b, a = (h[..., k] for k in range(4))
    azul = ((a > 60) & (b > 170) & (r < 80) & (g > 90) & (g < 170)).astype(np.uint8)        # contorno de lago e açude
    cheio = binary_fill_holes(cv2.morphologyEx(azul, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))).astype(np.uint8)
    cheio = cv2.morphologyEx(cheio, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))              # some com as linhas, fica o miolo
    return rio, lago | cheio


def cor_de_agua():
    """Barro liso na foto de 2012 (2 m/px): o rio cheio passa um pouco do polígono do mapa."""
    m = Image.new("RGB", (N, N))
    for f in (SITE / "fotos").glob("*_*.webp"):
        ij = f.stem.split("_")
        if not all(v.isdigit() for v in ij): continue
        i, j = map(int, ij); m.paste(Image.open(f).convert("RGB").resize((416, 416), Image.BOX), ((i * 800 - 16) // 2, N - ((j + 1) * 800 + 16) // 2))
    a = np.asarray(m).astype(np.float32); p0, p1 = np.array((104, 92, 62), np.float32), np.array((154, 141, 104), np.float32); v = p1 - p0
    d = np.linalg.norm(a - p0 - np.clip((a - p0) @ v / (v @ v), 0, 1)[..., None] * v, axis=2)
    g = a @ np.array([.3, .59, .11], np.float32); dp = np.sqrt(np.maximum(cv2.blur(g * g, (5, 5)) - cv2.blur(g, (5, 5)) ** 2, 0))
    return cv2.morphologyEx(((d < 17) & (dp < 7) & (a[..., 0] - a[..., 1] > 4)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))


def limpa():
    velha = np.asarray(Image.open(SITE / "dados/agua.webp").convert("L").resize((N, N), Image.BILINEAR))
    rio, lago = permitido()
    disco = lambda m: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * round(m / 2) + 1,) * 2)
    pode = cv2.dilate(rio, disco(8)) | cv2.dilate(lago, disco(6)) | (cor_de_agua() & cv2.dilate(rio, disco(30)))
    nova = np.where(pode > 0, velha, 0).astype(np.uint8)
    nova[cv2.erode(rio, disco(8)) > 0] = 255          # o miolo do rio é sempre água (sob pontes inclusive)
    return velha, nova, rio, lago, pode


def confere(velha, nova, rio, lago, pode):
    saiu = ((velha > 127) & (nova <= 127)).astype(np.uint8)
    n, lb, st, c = cv2.connectedComponentsWithStats(saiu, connectivity=8)
    L = sorted(((int(st[k, 4] * 4), int(c[k, 0] * 2 - R), int(R - c[k, 1] * 2), k) for k in range(1, n) if st[k, 4] * 4 >= 100), reverse=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    (CACHE / "saiu.txt").write_text("área m2\tx\ty\n" + "".join(f"{a}\t{x}\t{y}\n" for a, x, y, _ in L), encoding="utf8")
    print(f"água antes {(velha > 127).sum() * 4 / 1e4:.1f} ha, depois {(nova > 127).sum() * 4 / 1e4:.1f} ha; saíram {saiu.sum() * 4 / 1e4:.1f} ha, "
          f"{len(L)} manchas de 100 m2 ou mais")
    foto = {}
    def pedaco(x, y, lado):
        im = Image.new("RGB", (round(lado / .8),) * 2)
        for i in range(int((x - lado / 2 + R) // 800), int((x + lado / 2 + R) // 800) + 1):
            for j in range(int((y - lado / 2 + R) // 800), int((y + lado / 2 + R) // 800) + 1):
                f = SITE / "fotos" / f"{i}_{j}.webp"
                if not f.exists(): continue
                if f not in foto: foto[f] = Image.open(f).convert("RGB").resize((1040, 1040), Image.BOX)
                im.paste(foto[f], (round((i * 800 - 16 - R - (x - lado / 2)) / .8), round(((y + lado / 2) - ((j + 1) * 800 + 16 - R)) / .8)))
        return im
    folha = Image.new("RGB", (6 * 300, 6 * 318), "white"); d = ImageDraw.Draw(folha)
    for k, (a, x, y, comp) in enumerate(L[:36]):
        lado = float(np.clip(2 * max(st[comp, 2], st[comp, 3]) * 1.6, 90, 600))
        im = pedaco(x, y, lado).resize((300, 300), Image.BICUBIC); q = np.asarray(im).copy()
        u = ((np.arange(300) + .5) / 300 * lado + x - lado / 2 + R) / 2; v = (R - (y + lado / 2 - (np.arange(300) + .5) / 300 * lado)) / 2
        m = saiu[np.clip(v.astype(int), 0, N - 1)][:, np.clip(u.astype(int), 0, N - 1)]
        q[cv2.morphologyEx(m, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0] = (255, 0, 0)
        folha.paste(Image.fromarray(q), ((k % 6) * 300, (k // 6) * 318 + 18)); d.text(((k % 6) * 300 + 3, (k // 6) * 318 + 4), f"{k + 1}: {a} m2 ({x}, {y})", fill="black")
    folha.save(CACHE / "saiu.jpg", quality=88)
    v = np.zeros((N, N, 3), np.uint8); v[velha > 127] = (255, 60, 60); v[nova > 127] = (60, 140, 255)
    v[(cv2.morphologyEx(pode, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0)] = (255, 255, 255)
    Image.fromarray(v).resize((1300, 1300), Image.BOX).save(CACHE / "cidade.png")


if __name__ == "__main__":
    velha, nova, rio, lago, pode = limpa()
    if "--confere" in sys.argv: confere(velha, nova, rio, lago, pode)
    a = Image.fromarray(nova).resize((2600, 2600), Image.BOX)
    a.save(SITE / "dados/agua.webp", quality=80, method=6); print("agua.webp", (SITE / "dados/agua.webp").stat().st_size, "bytes")
