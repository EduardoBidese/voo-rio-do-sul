// Iluminação ILUSTRATIVA da noite nos lugares onde o cadastro público não tem poste (parques, áreas de esporte, pontes,
// jardins, pátios): posições escolhidas olhando o próprio modelo, não são levantamento. Só o noite.js usa; de dia nada disto
// aparece. Coordenadas do mapa (x leste, y norte).

// postes baixos de caminho: [altura, [x, y, x, y, ...], força da poça no chão (1 se faltar)]
const CAMINHOS = [
  [4.2, [414, -253, 340, -245, 329, -264, 336, -300, 334, -330, 325, -372, 319, -420, 300, -442, 278, -466, 278, -499, 300, -509, 322, -477, 346, -445, 365, -411, 385, -376, 400, -349]],   // pista do parque Harry Hobus
  [4, [402, -2562, 422, -2558, 404, -2585, 423, -2585, 441, -2595, 455, -2601, 405, -2606, 423, -2607, 438, -2617, 455, -2621, 405, -2638, 423, -2640, 440, -2638, 455, -2645, 422, -2662, 447, -2662]],   // parque do Sumaré
  [4, [948, -874, 961, -868, 973, -862, 1001, -850.5, 1014, -846]],   // jardim do museu
  [5, [-1003, 2545, -985, 2527, -950, 2510, -919.5, 2506, -939, 2592, -939, 2558, -897, 2600, -883.5, 2622.5, -870, 2562, -890, 2540, -1011, 2620, -982, 2664, -932, 2661, -988, 2497, -964, 2497, -940, 2476], .3],   // pátios e estacionamento da Sede
  [5, [555, -1035, 566, -1048.5, 560, -1059, 570.5, -1071, 563, -1086, 569, -1095, 566, -1112, 564, -1125]],   // calçadão
];
// refletores em mastro: [altura, [x, y, ...]]
const REFLETORES = [
  [18, [112, -742, 201, -743, 111, -866, 202, -862]],   // estádio
  [10, [-178, -1613, -135, -1609, -101, -1614, -180, -1640, -133, -1654, -97, -1652]],   // bicicross
  [11, [2227, 151, 2324, 160, 2232, 78, 2328, 84]],   // campo do colégio
  [9, [1015, -429, 1048, -412, 1090, -387, 1128, -376, 1033, -461, 1070, -443, 1108, -424, 1077.5, -351.5]],   // quadras do clube
  [8, [485, -2607, 503, -2638]],   // quadra ao lado do parque do Sumaré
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
  [.24, [2228, 152, 2320, 161, 2327, 86, 2233, 80]],   // campo do colégio
  [.42, [1032, -465, 1109, -426, 1092, -392, 1015, -430]],   // quadras de saibro abertas, a oeste da coberta
  [.42, [1131, -415, 1157, -402, 1140, -368, 1114, -381]],   // e a leste
  [.65, [1076, -354, 1094, -354, 1100, -383, 1081, -384]],
  [.6, [485, -2607, 503, -2607, 503, -2638, 485, -2638]],
  [.3, [402, -2560, 440, -2558, 446, -2592, 456, -2598, 456, -2662, 422, -2662, 404, -2640]],   // gramados dos parques: só um resto de claridade
  [.25, [336, -346, 366, -350, 394, -362, 381, -383, 346, -447, 321, -437, 325, -392, 331, -354]],
  [.25, [338, -247, 366, -243, 371, -331, 340, -331]],
  // piso claro sob a cobertura dos postos (cob de postos.js, com 1 m de folga)
  ...[[32,-1366,40,-1349,26,-1343,18,-1359],[148,-1428,138,-1437,148,-1447,158,-1438],[-200,-1720,-187,-1718,-191,-1697,-203,-1699],[2355,1122,2370,1136,2355,1152,2340,1138],[1021,-812,1036,-805,1029,-791,1014,-799],[-1861,-3019,-1847,-3009,-1857,-2995,-1871,-3005],[1758,545,1772,558,1753,578,1740,565],[1981,366,1986,352,2003,357,1998,371],[1698,-423,1679,-429,1684,-443,1703,-437],[1440,-624,1453,-618,1441,-593,1428,-599],[2253,-272,2274,-269,2271,-248,2250,-251],[434,-2430,434,-2448,452,-2448,452,-2430],[-629,301,-640,307,-651,288,-640,282],[2012,-339,2021,-335,2011,-313,2002,-317],[-2006,-2738,-1995,-2726,-2015,-2706,-2026,-2718],[583,-976,568,-979,571,-990,585,-987],[566,-3209,569,-3218,578,-3215,574,-3206],[1793,-222,1778,-229,1783,-241,1798,-234],[270,-1327,258,-1315,249,-1323,261,-1336],[-3718,-3882,-3704,-3872,-3718,-3851,-3732,-3861]].map(p => [.55, p]),
];
// telhados dentro das áreas acima: o refletor do chão não os acende
export const COBERTOS = [[1110, -427, 1131, -417, 1111, -376, 1090, -387]];   // a quadra coberta do clube
// Ponte dos Arcos (pista a 6,2 m) e pênsil (pista entre as duas margens): globos sem poça no chão
const PENSIL = [[184, -942], [333, -949]];

export function lugares(chao) {
  const postes = [], refletores = [], soltas = [];       // [x, y, z, altura do mastro]
  for (const [L, para] of [[CAMINHOS, postes], [REFLETORES, refletores]]) for (const [h, p, forca] of L) for (let i = 0; i < p.length; i += 2) para.push([p[i], p[i + 1], chao(p[i], p[i + 1]) + h, h, forca]);
  const [a, b] = PENSIL, za = chao(...a), zb = chao(...b);
  for (let i = 1; i < 8; i++) { const t = i / 8; soltas.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 1.3, za + (zb - za) * t + 2.6]); }
  for (let x = 334; x <= 432; x += 16) for (const e of [-5, 5]) soltas.push([x, -1643.3 + e, 10]);
  const acesas = []; for (const [h, p] of DESENHADAS) for (let i = 0; i < p.length; i += 2) acesas.push([p[i], p[i + 1], chao(p[i], p[i + 1]) + h]);
  return { postes, refletores, soltas, acesas };
}
