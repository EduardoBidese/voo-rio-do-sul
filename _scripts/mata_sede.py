"""Mata em volta da Unidade Sede: sorteia copas onde a ortofoto mostra vegetação fechada. Saída: site/dados/mata_sede.json (x, y, altura, raio, r, g, b)."""
import json, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
random.seed(4); RAIZ = Path(__file__).resolve().parents[1]; R, X0, X1, Y0, Y1, K = 5200, -1310, -710, 2240, 2860, 2048 / 832   # cada foto cobre 800 m mais 16 m de sobra por lado
im = Image.new("RGB", (X1 - X0, Y1 - Y0))
for i in range((X0 + R) // 800, (X1 + R) // 800 + 1):
    for j in range((Y0 + R) // 800, (Y1 + R) // 800 + 1):
        t = Image.open(RAIZ / f"site/fotos/{i}_{j}.webp").convert("RGB").crop([round(16 * K)] * 2 + [round(816 * K)] * 2).resize((800, 800)); im.paste(t, (i * 800 - R - X0, Y1 - (j * 800 - R) - 800))
bl = np.asarray(im.filter(ImageFilter.GaussianBlur(4))).astype(float); lum = bl.mean(2); esc = ((np.asarray(im.convert("L")) < 96) * 255).astype("uint8")
den = np.asarray(Image.fromarray(esc).filter(ImageFilter.GaussianBlur(6))).astype(float) / 255; P = []
for _ in range(90000):
    x, y = random.uniform(X0 + 2, X1 - 2), random.uniform(Y0 + 2, Y1 - 2); i, j = int(Y1 - y), int(x - X0); buraco = ((x + 828) / 95) ** 2 + ((y - 2745) / 78) ** 2 < 1   # trecho que a foto original traz borrado
    if not (den[i, j] > .36 and lum[i, j] < 116 or buraco): continue
    d = 9 if buraco else 6.6
    if any((x - p[0]) ** 2 + (y - p[1]) ** 2 < d * d for p in P): continue
    k = random.uniform(.85, 1.2); c = np.array([.25, .35, .17]) * k * .6 + bl[i, j] / 255 * np.array([.95, 1.12, .85]) * .45
    P.append([round(x, 1), round(y, 1), round(random.uniform(7, 14), 1), round(random.uniform(3.2, 5.2), 1), *[round(float(v), 2) for v in c]])
(RAIZ / "site/dados/mata_sede.json").write_text(json.dumps(P, separators=(",", ":")), encoding="utf8"); print(len(P), "copas")
