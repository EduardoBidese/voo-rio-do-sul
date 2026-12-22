# Voo sobre Rio do Sul

Pilote um drone sobre Rio do Sul (SC) em 3D, direto no navegador, no computador ou no celular:
**https://eduardobidese.github.io/voo-rio-do-sul/**

Dá para trocar o drone por uma capivara a jato, um pombo ou um jacu, e ir direto aos pontos da cidade pelos atalhos.

## Rodar no computador

```
python -m http.server 8765 --directory site
```

Depois, abrir http://localhost:8765. O site é estático e não tem etapa de compilação. `_scripts/` guarda o que gera os dados de `site/dados` e `site/fotos`.

## De onde vêm os dados

- Foto aérea, relevo e alturas: levantamento do Estado de Santa Catarina (SIGSC), 2012.
- Ruas: © colaboradores do OpenStreetMap, licença ODbL.
- Contornos dos prédios: Overture Maps (Microsoft, Google e OpenStreetMap).
- Altura dos prédios mais novos: Google Open Buildings (CC BY 4.0).
- Montanhas ao fundo: Terrain Tiles.
- Motor 3D: three.js (MIT).

Fachadas, carros, semáforos e parte das alturas são ilustrativos. O site não serve para medir nem para planejar voo de verdade.
