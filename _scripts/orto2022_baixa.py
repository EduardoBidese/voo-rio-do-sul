"""Baixa a ortofoto 2022 da Prefeitura (WMS público do CIGA Geo) para cache/cidade/orto2022/ da pasta principal.
python -X utf8 _scripts/orto2022_baixa.py      (um pedido por vez, com pausa; o que já existe não é pedido de novo)
Primeiro a máscara da cobertura (5,2 m/px); depois só os blocos de 384 m que tocam a cobertura, já a 0,25 m/px.
Para se o servidor reclamar ou ficar lento."""
import gzip, io, sys, time, urllib.parse, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
AQUI = Path(__file__).resolve().parent.parent
RAIZ = next((p for p in (AQUI, *AQUI.parents) if (p / "cache" / "cidade").is_dir()), AQUI)
SAI = RAIZ / "cache" / "cidade" / "orto2022"; (SAI / "blocos").mkdir(parents=True, exist_ok=True)
R, CX, CY = 5200, 633603, 6989862
BLOCO, PXB = 384, 1536                                    # 0,25 m/px; o servidor recusa imagens acima de 2048 px
def pede(x0, y0, lado, px, formato):
    u = "https://maps.geo.ciga.sc.gov.br/portal/riodosul/wms?" + urllib.parse.urlencode(dict(service="WMS", version="1.1.1", request="GetMap", layers="riodosul:ortofoto_2022_cog", styles="", srs="EPSG:31982",
        bbox=f"{CX+x0},{CY+y0},{CX+x0+lado},{CY+y0+lado}", width=px, height=px, format=formato, transparent="true"))
    r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "map-reference/1.0"}), timeout=60); b = r.read()
    if b[:2] == b"\x1f\x8b": b = gzip.decompress(b)
    tipo = r.headers.get_content_type()
    if not tipo.startswith("image/"): sys.exit("PAROU: o servidor respondeu " + tipo + " " + b[:600].decode("utf8", "replace"))
    return b, tipo
if __name__ == "__main__":
    m = SAI / "mascara.png"
    if not m.exists(): m.write_bytes(pede(-R, -R, 2 * R, 2000, "image/png")[0])
    a = np.asarray(Image.open(m).convert("RGBA"))[..., 3] > 0                           # linha 0 = norte
    n = -(-2 * R // BLOCO); lista = []; cheio = {}
    for j in range(n):
        for i in range(n):
            esc = len(a) / (2 * R); c0, c1 = int(i * BLOCO * esc) - 1, int((i + 1) * BLOCO * esc) + 2; l0, l1 = int((2 * R - (j + 1) * BLOCO) * esc) - 1, int((2 * R - j * BLOCO) * esc) + 2
            q = a[max(0, l0):max(0, l1), max(0, c0):c1]
            if q.any(): lista.append((i, j)); cheio[(i, j)] = bool(q.all()) and i * BLOCO + BLOCO <= 2 * R and j * BLOCO + BLOCO <= 2 * R
    falta = [(i, j) for i, j in lista if not list((SAI / "blocos").glob(f"{i}_{j}.*"))]
    print("blocos com cobertura", len(lista), "a baixar", len(falta), flush=True); lentos = 0
    for k, (i, j) in enumerate(falta):
        t = time.time(); b, tipo = pede(-R + i * BLOCO, -R + j * BLOCO, BLOCO, PXB, "image/jpeg" if cheio[(i, j)] else "image/png"); dt = time.time() - t      # JPEG só onde a máscara cobre tudo: a borda precisa da transparência
        (SAI / "blocos" / f"{i}_{j}.{'jpg' if tipo == 'image/jpeg' else 'png'}").write_bytes(b)
        if k % 15 == 0 or dt > 8: print(f"{k+1}/{len(falta)} {tipo} {len(b)/1e6:.2f} MB {dt:.1f} s", flush=True)
        lentos = lentos + 1 if dt > 15 else 0
        if lentos >= 3: sys.exit("PAROU: servidor lento (3 pedidos seguidos acima de 15 s)")
        time.sleep(1.2)
    print("FIM", flush=True)
