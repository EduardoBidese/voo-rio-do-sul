// Iluminação ILUSTRATIVA da noite nos lugares onde o cadastro público não tem poste (parques, áreas de esporte, pontes,
// jardins, pátios): posições escolhidas olhando o próprio modelo, não são levantamento. Só o noite.js usa; de dia nada disto
// aparece. Coordenadas do mapa (x leste, y norte).

// postes baixos de caminho: [altura, [x, y, x, y, ...]]
const CAMINHOS = [
  [4.2, [414, -253, 340, -245, 329, -264, 336, -300, 333, -333, 325, -372, 319, -420, 300, -442, 278, -466, 278, -499, 300, -509, 322, -477, 346, -445, 365, -411, 385, -376, 400, -349]],   // pista do parque Harry Hobus
  [4, [402, -2562, 422, -2558, 404, -2585, 423, -2585, 441, -2595, 455, -2601, 405, -2606, 423, -2607, 438, -2617, 455, -2621, 404, -2638, 423, -2640, 440, -2638, 455, -2645, 422, -2662, 447, -2662]],   // parque do Sumaré
  [4, [948, -874, 961, -868, 973, -862, 1002, -851, 1014, -846]],   // jardim do museu
  [5, [-1003, 2545, -985, 2527, -952, 2510, -920, 2505, -939, 2592, -939, 2558, -897, 2600, -880, 2624, -871, 2562, -892, 2540, -1011, 2620, -982, 2664, -932, 2661, -994, 2497, -964, 2497, -940, 2476]],   // pátios e estacionamento da Sede
  [5, [555, -1036, 567, -1048, 560, -1060, 571, -1072, 563, -1086, 572, -1098, 566, -1112, 564, -1125]],   // calçadão
];
// refletores em mastro: [altura, [x, y, ...]]
const REFLETORES = [
  [18, [112, -742, 201, -743, 111, -866, 202, -862]],   // estádio
  [10, [-182, -1605, -135, -1601, -92, -1609, -189, -1640, -140, -1651, -96, -1652]],   // bicicross
  [11, [2228, 154, 2324, 162, 2232, 78, 2328, 84]],   // campo do colégio
  [9, [1015, -428, 1048, -412, 1090, -387, 1127, -376, 1033, -461, 1070, -443, 1108, -424, 1077, -352]],   // quadras do clube
  [8, [484, -2607, 503, -2638]],   // quadra ao lado do parque do Sumaré
];
// luminárias que o parque.js já desenha (as mesmas posições e alturas de lá; repetidas aqui para não envelhecer as versões leves)
const DESENHADAS = [
  [11, [343.5, -281, 366.5, -281, 343.5, -250, 388, -300, 404, -312, 356, -362, 330, -374, 372, -392, 309, -470]],   // mastros
  [3.7, [331, -362, 326.6, -386, 323.6, -412, 391, -370.6, 360.5, -427, 347, -451.5, 318.5, -447, 285, -436]],   // globos
];
// claridade dos refletores no chão: [força 0..1, [x, y, ...] do contorno]
export const AREAS = [
  [.75, [108, -722, 160, -716, 204, -738, 214, -765, 206, -872, 180, -888, 118, -882, 106, -852]],   // gramado e pista do estádio
  [.65, [-192, -1606, -92, -1607, -90, -1650, -112, -1655, -114, -1636, -150, -1641, -190, -1642]],   // bicicross (sem os telhados)
  [.55, [2228, 152, 2320, 161, 2327, 86, 2233, 80]],   // campo do colégio
  [.85, [1014, -429, 1061, -406, 1091, -388, 1127, -376, 1128, -416, 1079, -440, 1032, -463]],   // quadras de saibro
  [.65, [1076, -354, 1094, -354, 1100, -383, 1081, -384]],
  [.6, [485, -2607, 503, -2607, 503, -2638, 485, -2638]],
  [.3, [402, -2560, 440, -2558, 446, -2592, 456, -2598, 456, -2662, 422, -2662, 404, -2640]],   // gramados dos parques: só um resto de claridade
  [.25, [336, -346, 366, -350, 394, -362, 381, -383, 346, -447, 321, -437, 325, -392, 331, -354]],
  [.25, [338, -247, 366, -243, 371, -331, 340, -331]],
];
// Ponte dos Arcos (pista a 6,2 m) e pênsil (pista entre as duas margens): globos sem poça no chão
const PENSIL = [[184, -942], [333, -949]];

export function lugares(chao) {
  const postes = [], refletores = [], soltas = [];       // [x, y, z, altura do mastro]
  for (const [L, para] of [[CAMINHOS, postes], [REFLETORES, refletores]]) for (const [h, p] of L) for (let i = 0; i < p.length; i += 2) para.push([p[i], p[i + 1], chao(p[i], p[i + 1]) + h, h]);
  const [a, b] = PENSIL, za = chao(...a), zb = chao(...b);
  for (let i = 1; i < 8; i++) { const t = i / 8; soltas.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 1.3, za + (zb - za) * t + 2.6]); }
  for (let x = 334; x <= 432; x += 16) for (const e of [-5, 5]) soltas.push([x, -1643.3 + e, 10]);
  const acesas = []; for (const [h, p] of DESENHADAS) for (let i = 0; i < p.length; i += 2) acesas.push([p[i], p[i + 1], chao(p[i], p[i + 1]) + h]);
  return { postes, refletores, soltas, acesas };
}
