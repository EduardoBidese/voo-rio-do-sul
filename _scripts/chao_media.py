# Gera site/dados/chao_media.webp, usado pelo sombreador do chão para aparar os extremos da foto (branco estourado, turquesa e preto
# de sombra). RGB: cor média da vizinhança, sem os extremos (células de 20 m). Alfa: quanto o claro pode mudar; zero onde o claro é
# de verdade (caminhos, quadras, campo, praia do parque). Rodar de novo quando a foto da base mudar: python -X utf8 _scripts/chao_media.py
from pathlib import Path
import numpy as np
from PIL import Image

SITE = Path(__file__).resolve().parent.parent / 'site'
R, N, B = 5200, 520, 4                      # meia cidade (m), lado da saída, pontos da foto por célula
CLARO_DE_VERDADE = [                        # x, y, raio (m): os mesmos lugares de LUGARES e de dados/vias.json
    (-975, 2620, 200),                      # Sede
    (1038, -386, 110),                      # clube
    (150, -797, 120),                       # estádio
    (372, -376, 175),                       # parque e quadras
    (15, -185, 90),                         # pista de skate e quadras de areia
    (-585, -462, 60),                       # pátio da Unidade Tecnológica
]

a = np.asarray(Image.open(SITE / 'fotos22' / 'base.webp').convert('RGB').resize((N * B, N * B), Image.LANCZOS), np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
lum = r * .3 + g * .59 + b * .11
peso = np.where((lum > 185) | (lum < 38) | (np.minimum(g, b) - r > 18), .02, 1.)     # extremo quase não conta
soma = np.dstack([a * peso[..., None], peso]).reshape(N, B, N, B, 4).sum(axis=(1, 3))

def borra(v, raio=4):
    for eixo in (0, 1):
        p = np.pad(v, [(raio, raio) if e == eixo else (0, 0) for e in range(3)], 'edge')
        v = sum(np.take(p, range(i, i + v.shape[eixo]), axis=eixo) for i in range(2 * raio + 1))
    return v

soma = borra(borra(soma))
media = soma[..., :3] / soma[..., 3:]

passo = 2 * R / N
x = -R + (np.arange(N) + .5) * passo
X, Y = np.meshgrid(x, -x)                   # linha 0 = norte
livre = np.ones((N, N))
for cx, cy, raio in CLARO_DE_VERDADE:
    livre = np.minimum(livre, np.clip((np.hypot(X - cx, Y - cy) - raio) / 30, 0, 1))

saida = np.dstack([media, livre * 255]).round().astype(np.uint8)
Image.fromarray(saida, 'RGBA').save(SITE / 'dados' / 'chao_media.webp', lossless=True, exact=True, method=6)
print('chao_media.webp', (SITE / 'dados' / 'chao_media.webp').stat().st_size, 'bytes')
