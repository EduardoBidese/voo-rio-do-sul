// Quadras do Centro em volta da praça e da Catedral. Contornos e alturas: levantamento de dados/predios.bin; onde há lote ou telhado novo, o mapa
// público da prefeitura (satélite de 2025), que dá a forma dos telhados; a cor deles é da ortofoto (2022; 2012 onde ela não cobre).
// Com foto aberta (Wikimedia Commons, série "Centro de Rio do Sul - 05.06.2021", CC BY-SA, só para olhar; número = fim do nome do arquivo):
// 17 prédio branco de faixa azul na praça (71); 20 prédio bege de telhado escuro com placas solares (70); 48 escola de telha vermelha (50, 71);
// 52 galeria atrás da abside (63); 53 colégio: fachada antiga (56), alas do pátio e torre de vidro (57, 59); Cristo, gradil e palmeiras do adro (50).
// Todos os outros prédios são estimados (andares pela altura de 2012 quando há), e janelas, térreos, letreiros de tipo, carros, mobiliário,
// placas e pessoas são ilustrativos.
import * as THREE from './vendor/three.min.js';
import { Obra, TINTA, VIDRO, METAL, PISO } from './marcos.js';
import { laje, carro, tubo } from './centro.js';
import { AVENIDAS, foraAvenida, foraCaminho, naAvenida } from './avenidas.js';

// cotas [topo, contorno x,y,...] em metros
const P = {3:[15.7,[630,-903.2,616,-904.4,618.2,-928.2,621.8,-927.2,636.8,-957,652.2,-949.4]], 6:[14.7,[628.8,-941.2,614,-942.8,625.8,-968.2,639,-961.6]], 15:[13.3,[662.8,-1052.2,680.6,-1040,667.6,-1020.2,679.6,-1011.2,668.6,-992.2,643.6,-1002.2,632.8,-983.2,621.2,-989.2,630.8,-1008.8,617.2,-1016.2,616,-1023.8,633.8,-1043.2,648.8,-1033.4]], 16:[8.4,[657.8,-984.8,655,-978.8,643.2,-984,645.8,-990]], 17:[16,[658.4,-970.4,682.8,-1014.8,696.8,-1007.2,672.6,-963.2]], 20:[16.7,[716.8,-1031.2,726,-1042.8,741.8,-1019.4,739.2,-1015]], 21:[10.4,[683.8,-1024,688.4,-1037,699.2,-1033.2,694.6,-1020.2]], 22:[8.5,[696.2,-1014.2,691.8,-1017,701.2,-1031,705.4,-1028.2]], 23:[12,[699.8,-1043.2,711.8,-1060.6,717.8,-1052.2,707.6,-1037.8]], 24:[12.9,[717.8,-1052.2,726,-1042.8,716.8,-1031.2,707.6,-1037.8]], 30:[23.3,[794,-1007,814,-1016,817,-1010,825,-1013,835.5,-1012.5,835.5,-1025,832,-1023,830,-1028,826,-1036,821,-1036,818,-1027,802,-1028,795,-1024.5,790,-1022.5]], 32:[15.7,[808.8,-979.2,801.4,-987.2,801.8,-989.6,819.6,-998.2,820.2,-988.4]], 33:[16.8,[808.8,-979.2,820.2,-988.4,820.2,-984,820.6,-970]], 44:[14.4,[795,-909.2,789.2,-912,803.2,-940.2,809,-937.4]], 45:[10.7,[796.6,-931,790,-934.6,797,-947.6,803.6,-944.2]], 46:[14.2,[800.6,-906.4,795,-909.2,808.2,-936,813.8,-933.4]], 48:[12.2,[642.4,-911.4,659.8,-946.8,676.2,-938.8,668.8,-923,676,-919.6,679,-925.4,693.8,-918.4,681.4,-893.6,675.2,-895.8]], 49:[13.1,[651.6,-847.8,629,-864.6,650.2,-907.8,675.2,-895.8]], 51:[20,[794,-821.8,818.2,-870.6,833.8,-863,809.6,-814,801,-818.4]], 52:[19.3,[789.4,-822.4,776,-828.8,801.6,-880.4,815,-873.8]], 53:[18.8,[690.4,-807.4,695.8,-818.4,698.6,-817,706.4,-833,703.8,-834.2,710.2,-847.2,717.6,-843.8,718.8,-846.2,724.4,-843.4,723.2,-841,730.8,-837.4,716.4,-808.4,767.8,-783.4,772.2,-792.4,785.4,-786,781,-776.8,806.4,-764.6,801,-753.6]], 55:[12.9,[696.2,-753.4,706.4,-775.2,726.2,-766.2,716,-744.4]], 56:[9.3,[681,-785.4,694.6,-778.8,685.2,-758,671,-764.2,674.2,-771.4]], 57:[8.8,[652.2,-774,661.8,-794.4,681,-785.4,674.2,-771.4,664.8,-775.4,661.8,-769.4]], 58:[11.1,[643,-763.2,647.2,-773.4,669,-764.4,665,-755]], 62:[15,[605.4,-846.8,631,-900.2,636.4,-897.4,622.6,-867.6,629,-864.6,651.6,-847.8,652,-847.4,651,-844.8,654.6,-843,656.4,-846,661.8,-843.4,651.6,-823,646.6,-825.6,647.6,-827.8,641.8,-830.6,641,-829.4]], 65:[18.5,[848.4,-828.8,858.8,-850.4,909.8,-826.2,899.4,-804.6]], 66:[10.5,[856.8,-860.8,855.6,-856.4,849.6,-858,851,-862.4]], 67:[13.1,[847.6,-864.2,841,-850.8,832.2,-855.2,838.8,-868.6]], 70:[12.6,[853,-925,856,-930.8,926.2,-894.8,923.2,-889]], 105:[9,[692.2,-1048.4,706.2,-1068.6,711.8,-1060.6,699.8,-1043.2]], 106:[11.6,[683,-1054.6,698.4,-1076.2,706.2,-1068.6,692.2,-1048.4]], 107:[15.1,[667.4,-1065.4,682.8,-1087.2,698.4,-1076.2,683,-1054.6]], 110:[12.4,[661.6,-1057,655.6,-1048.8,642.4,-1058.6,648.4,-1066.8]], 87:[16.6,[820.6,-970,820.2,-984,831,-983.6,830,-963.6]], 111:[13.7,[645.6,-1068.6,638,-1057.8,625.4,-1067,633.2,-1077.6]]};
// -------- cadastro: [estilo, cor da parede, opções] por contorno (número = ordem no recorte de predios.bin usado para levantar) --------
const rgb = h => [h >> 16, h >> 8 & 255, h & 255], BR = [236, 234, 228], CZ = rgb(0x8e918f), ESC = [30, 35, 44], PED = [190, 186, 176], AZM = [34, 46, 88], TIJ = [156, 76, 62], VINHO = [122, 62, 52], TEL = [176, 94, 62], TELM = [120, 82, 66], VID = [44, 56, 68], LAJ = [150, 148, 142];
const ret = (cx, cy, a, L, W) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [cx + s * L / 2 * Math.cos(a) - t * W / 2 * Math.sin(a), cy + s * L / 2 * Math.sin(a) + t * W / 2 * Math.cos(a)]);
const poli = id => { const a = P[id][1], r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
const COR = { creme: rgb(0xd9cba8), branco: rgb(0xe4e1d8), areia: rgb(0xc6b08c), terra: rgb(0xa06a52), salmao: rgb(0xd29a80), cinza: rgb(0xb4b4ae), verde: rgb(0xb3c2a4), azul: rgb(0x9fb3c6), ocre: rgb(0xc99c58), gelo: rgb(0xd6d9da), rosa: rgb(0xd8b7ab) };
// grupo, id, estilo, cor
const CAD = [
  ['oeste', 48, 'esc', COR.creme], ['oeste', 49, 'esc', COR.creme], ['oeste', 62, 'gin', COR.gelo], ['oeste', 3, 'gin', COR.gelo], ['oeste', 6, 'com', COR.branco],
  ['praca', 15, 'com', COR.areia], ['praca', 16, 'com', COR.ocre], ['praca', 17, 'fita', COR.branco], ['praca', 21, 'com', COR.salmao], ['praca', 22, 'com', COR.creme],
  ['gomes', 20, 'com', COR.areia], ['gomes', 24, 'com', COR.verde], ['gomes', 23, 'com', COR.branco], ['gomes', 105, 'com', COR.ocre], ['gomes', 106, 'com', COR.azul], ['gomes', 107, 'fita', COR.areia], ['gomes', 110, 'com', COR.terra], ['gomes', 111, 'com', COR.branco],
  ['leste', 'A248', 'com', COR.areia], ['leste', 'A261', 'com', COR.creme], ['leste', 'A273', 'com', COR.branco], ['leste', 'A302', 'res', COR.gelo], ['leste', 'A314', 'com', COR.cinza], ['leste', 'A327', 'com', COR.creme], ['leste', 'A341', 'com', COR.branco], ['leste', 'A353', 'com', COR.gelo],
  ['leste', 44, 'com', COR.gelo], ['leste', 45, 'com', COR.areia], ['leste', 46, 'com', COR.creme],
  ['alameda', 'B378', 'com', COR.cinza], ['alameda', 'B391', 'com', COR.branco], ['alameda', 'B401', 'com', COR.creme], ['alameda', 'B411', 'com', COR.gelo], ['alameda', 'B424', 'com', COR.areia], ['alameda', 'B437', 'com', COR.branco], ['alameda', 'B462', 'com', COR.creme], ['alameda', 'B474', 'res', COR.areia], ['alameda', 65, 'fita', COR.gelo], ['alameda', 66, 'casa', COR.branco], ['alameda', 67, 'casa', COR.salmao],
  ['salesiano', 53, 'col', BR], ['salesiano', 51, 'aud', COR.branco], ['salesiano', 52, 'lojas', COR.gelo],
  ['dombosco', 55, 'com', COR.cinza], ['dombosco', 56, 'casa', COR.creme], ['dombosco', 57, 'com', COR.branco], ['dombosco', 58, 'casa', COR.azul], ['dombosco', 'D1', 'casa', COR.branco],
  ['sul', 30, 'fita', COR.branco], ['sul', 32, 'com', COR.ocre], ['sul', 33, 'com', COR.gelo], ['sul', 'MA', 'mitra', COR.creme], ['sul', 'MB', 'mitra', COR.creme],
  ['salesiano', 'AN', 'com', COR.gelo], ['praca', 'G5', 'com', COR.creme], ['sul', 'G6', 'com', COR.gelo], ['sul', 87, 'com', COR.terra]];
const EXTRA = { MA: [8.2, [[795, -1045.5], [807, -1041.5], [810.5, -1051], [825, -1048.5], [829.5, -1051], [831.5, -1058], [818.5, -1062], [817.5, -1059], [796.5, -1066], [794.5, -1059.5], [799, -1058]]], MB: [7.4, [[790, -1075.5], [839, -1057.5], [841, -1064.6], [792, -1084.6]]],
  AN: [7, [[817.9, -827.1], [837.9, -816.5], [832.5, -804.3], [810.4, -813.8]]], G5: [6.4, [[670.5, -1023.5], [678, -1020], [689.4, -1035.4], [682, -1040.5]]], G6: [6, [[801.5, -1031], [818, -1030], [818, -1034.5], [802, -1036]]],
  D1: [6, [[687, -762.5], [697.6, -762.7], [705, -782], [694.8, -786.8], [695.2, -778.5]]],
  // quadra entre a Alameda Aristiliano, a rua do terminal e a praça: um contorno por lote do mapa da prefeitura (forma do telhado pelo satélite de 2025)
  A248: [10.3, [[748.8, -973.6], [762, -967.3], [767.8, -975.2], [757.8, -983.8], [753.3, -983.3]]], A261: [9.5, [[742.9, -961.5], [763, -951.5], [773.2, -972.8], [767.8, -975.2], [762, -967.3], [748.8, -973.6]]],
  A273: [6.5, [[737.4, -951.1], [752, -943.4], [758.4, -953.2], [742, -961.8]]], A302: [26.5, [[730.6, -938.6], [745, -932], [752, -943.4], [736.6, -951.4]]],
  A314: [8.9, [[746, -933], [756.5, -927.7], [767.5, -949.8], [763, -951.5], [760, -944.7], [754.5, -947], [752, -943.4]]], A327: [7.4, [[756.5, -927.7], [767.4, -921.9], [785.8, -960.6], [778.8, -967.7], [769.8, -954.6], [767.5, -949.8]]],
  A341: [8.2, [[767.4, -921.9], [779.2, -916.5], [795.8, -949.5], [785.8, -960.6]]], A353: [7, [[779.2, -915.4], [788.8, -911.4], [797.6, -929.4], [788.5, -934.3]]],
  B378: [9.5, [[801.5, -904.5], [812.8, -898.7], [827.8, -927.5], [816.3, -934.5]]], B391: [11, [[812.8, -898.7], [825.2, -892.5], [839.3, -920.7], [827.8, -927.5]]], B401: [10.4, [[825.2, -892.5], [833.6, -887.9], [847.8, -916.2], [839.3, -920.7]]],
  B411: [10, [[833.6, -887.9], [842.6, -883.3], [857, -911.4], [847.8, -916.2]]], B424: [10.9, [[842.6, -883.3], [854.6, -877.4], [868, -905.5], [857, -911.4]]], B437: [12.7, [[854.6, -877.4], [866.3, -872.3], [878.7, -898.6], [868, -905.5]]],
  B462: [11.5, [[866.3, -872.3], [887.5, -862], [893, -876.5], [897.5, -888.5], [878.7, -898.6]]], B474: [14, [[888.3, -861.6], [899.8, -856], [903, -862.6], [901.3, -864], [901, -868], [893.6, -873]]] };
// cor do telhado (ortofoto de 2022 ou 2012 da prefeitura), prédio a prédio; sem entrada: laje cinza
const ESC_T = [78, 82, 88], CINZA_T = [142, 144, 146], CLARO_T = [206, 205, 198], BEGE_T = [190, 176, 154], MARROM_T = [112, 88, 76];
const TETO = { 3: [140, 153, 161], 6: [133, 132, 132], 15: [126, 123, 121], 16: [102, 103, 108], 17: [107, 99, 97], 20: [183, 184, 164], 21: [76, 62, 60], 22: [130, 98, 68], 23: [113, 104, 96], 24: [96, 95, 110], 105: [48, 42, 46], 106: [136, 132, 114], 107: [144, 141, 139], 110: [134, 132, 130], 111: [171, 177, 186], G5: [208, 210, 208], G6: [110, 74, 58], 30: [120, 109, 99], 32: [133, 122, 98], 33: [179, 160, 115], 87: [132, 122, 102], AN: [176, 96, 60],
  A248: [64, 59, 59], A261: [107, 87, 82], A273: [83, 75, 62], A302: [105, 105, 111], A314: [115, 109, 100], A327: [180, 183, 171], A341: [106, 103, 105], A353: [134, 130, 122], 44: [186, 188, 173], 45: [119, 116, 101], 46: [157, 154, 136],
  B378: [176, 96, 60], B391: [110, 74, 58], B401: [144, 142, 137], B411: [115, 112, 103], B424: [49, 57, 73], B437: [108, 102, 100], B462: [208, 210, 208], B474: [115, 112, 104], 65: [118, 110, 100], 55: [114, 104, 96], 57: [154, 147, 124] };
const AGUAS = { 3: 1, 6: 1, 44: 1, 46: 1, B391: 1, 20: 1 };   // galpões e telhados de duas águas vistos no satélite
// telhados de telha (quatro águas) por retângulo [x, y, ângulo, comprimento, largura, cor]
const naSal = (u, v) => [750 + u * .8991 - v * .4377, -800 + u * .4377 + v * .8991];
const TELHADOS = { 48: [[...[677.3, -925.4], .457, 0, 0]], 49: [[651, -877.9, -1.114, 53.5, 27.7, TEL]], 51: [[813.9, -842.4, -1.112, 54.7, 17.4, [86, 82, 82]]], 52: [[795.5, -851.3, -1.11, 57.6, 14.9, TELM]], 53: [[...naSal(4.7, 13.3), .453, 123, 12.2, TELM], [...naSal(-43.5, -9), .453 + Math.PI / 2, 32, 19.6, TELM]], 56: [[682.9, -771.7, -1.146, 23.4, 15.5, TEL]], D1: [[695.4, -775.8, -1.146, 18, 12, TEL]], 58: [[656, -763.8, .392, 23.6, 11, TELM]], 66: [[853.2, -859.4, .266, 6.2, 4.6, TEL]], 67: [[839.9, -859.7, -1.113, 15, 9.8, TEL]], MA: [[812.5, -1054.5, .3, 26, 12, TELM]], MB: [[815.8, -1072.5, .34, 48, 10.5, TEL]] };
{ const R = (u0, u1, v0, v1) => [750 + (u0 + u1) / 2 * .8969 - (v0 + v1) / 2 * .4423, -800 + (u0 + u1) / 2 * .4423 + (v0 + v1) / 2 * .8969]; TELHADOS[48] = [[...R(-145.7, -127.2, -92, -52.5), .457 + Math.PI / 2, 39.5, 18.5, TEL], [...R(-127.2, -102.8, -81.3, -53.7), .457, 24.4, 27.6, TEL]]; }

// ruas do trecho (eixo e largura), copiadas de dados/vias.json
const RUAS = [[7.5,[[660,-809.6],[671.8,-834.5],[714.5,-923.2],[719.6,-934],[735.8,-966.1],[745,-982.6]]],[9,[[745.1,-982.7],[746.5,-993.4],[744.4,-1006.9]]],[9,[[745.1,-982.7],[749.3,-987],[754.1,-989.3],[766.7,-991.8],[773.1,-992.6],[777.7,-994],[781.9,-996.9]]],[13,[[573.6,-1005.3],[621.6,-981.2],[660.7,-961.9],[719.5,-933.8],[754.1,-916.9],[771.8,-907.6],[796.4,-896.2],[813.7,-887.2],[827.9,-880.3],[857,-866.4],[877.2,-856.1],[887.8,-850.9],[902,-844.1],[919.8,-835.9],[961.4,-815.5]]],[9,[[744.2,-1007],[731.1,-1014.7],[711.8,-1026.9],[683.2,-1048.5],[660.4,-1065],[609.4,-1101.3]]],[6,[[766.5,-991.8],[766.5,-987.9],[767.7,-985.1],[775,-976.2],[777.4,-973.6],[785,-966.2],[790.5,-961.3],[798.2,-955.3],[804.9,-950.8],[814.3,-942.6],[823.5,-936.1],[826.6,-934.1],[849,-920.9],[890.7,-899.9],[904.7,-893.1],[926.2,-884],[940.3,-877.7]]],[12,[[781.8,-997.1],[784.4,-994],[789.7,-988.2],[794.5,-982.5],[802.3,-974.3],[812.4,-966],[821.4,-960.1],[825.8,-957.5],[830.8,-956.1],[844.6,-950.4],[848.2,-948.7],[862.8,-942.6],[894.3,-927.9],[925.1,-911.9],[938.4,-905.4],[944.6,-901.8],[952.9,-895.4],[961.6,-889.2]]],[4.5,[[766.6,-991.7],[780.4,-982.1],[802.2,-963.8],[810.7,-959.1],[826.5,-951.6],[857.4,-936.4],[939.8,-894],[945.5,-889.4],[948.1,-886]]],[9,[[574.4,-852.8],[660.3,-809.6],[773.9,-754.1],[788,-746.9],[859.9,-712],[934.1,-675.2],[941,-671.7]]],[7.5,[[825.2,-1006],[822,-1005.2],[802,-996.7],[793.4,-999.1],[788.2,-1002.8],[784,-1006.9],[782.2,-1025.7],[781.8,-1042],[783.2,-1058.4],[787.9,-1092.6]]]];
const dSeg = (x, y, a, b) => { const ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy))); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t); };
const naRua = (x, y, m = 0) => RUAS.some(([w, p]) => p.some((b, i) => i && dSeg(x, y, p[i - 1], b) < w / 2 + m));
const PISTAS = [[7.5,[[619.4,-728.3],[631.7,-753],[647.4,-785],[660,-809.6]]],[5.5,[[974.5,-1000],[963.8,-1000.9],[935.5,-1002],[911.9,-1003.1],[892.2,-1003.9],[825.2,-1006],[822,-1005.2],[802,-996.7],[793.4,-999.1],[788.2,-1002.8],[784,-1006.9]]],[7.5,[[781.9,-997.1],[784,-1007.1],[782.2,-1025.7],[781.8,-1042],[783.2,-1058.4],[787.9,-1093],[789.9,-1124.9]]],[7.5,[[787.9,-1093],[806.2,-1086.5],[817.3,-1082.3],[828.2,-1077.8],[838.9,-1072.7]]],[9,[[744.2,-1007],[731.1,-1014.7],[711.8,-1026.9],[683.2,-1048.5],[660.7,-1064.8]]],[5,[[766.6,-991.7],[753.7,-1000.3],[744.2,-1007]]],[9,[[660.3,-809.6],[773.9,-754.1],[788,-746.9],[814.4,-734.1]]],[9,[[660.7,-1064.8],[609.2,-1101.4],[597.5,-1110.3],[582.4,-1120.9]]],[5,[[801.9,-996.7],[798.3,-993],[795.8,-987.1],[794.7,-982.8]]],[9,[[766.7,-991.9],[773.2,-992.8],[777.7,-994.2],[781.8,-997.1]]],[4.5,[[948.3,-885.9],[945.6,-889.4],[939.9,-894],[857.4,-936.4],[826.5,-951.6],[810.7,-959.1],[802.2,-963.8],[780.3,-981.9],[766.7,-991.9]]],[9,[[745.1,-982.7],[749.3,-987],[754.1,-989.3],[766.7,-991.8]]],[4.5,[[631.8,-1131.8],[663,-1108.9],[681.1,-1094.8]]],[7.5,[[787.9,-746.7],[786.3,-743.4]]],[6,[[766.5,-991.8],[766.5,-988],[767.7,-985.1],[775,-976.2],[777.4,-973.6],[785,-966.2],[790.3,-961.4],[798.2,-955.3],[804.9,-950.8],[814.3,-942.6],[823.5,-936.1],[826.6,-934.1],[849,-920.9],[890.7,-899.9],[904.7,-893.1],[926.2,-884],[940.3,-877.7]]],[4.5,[[609.2,-1101.4],[617.8,-1113.6],[631.5,-1132]]],[12,[[781.8,-997.1],[784.4,-994],[789.7,-988.2],[794.5,-982.5],[802.3,-974.3],[812.4,-966],[821.4,-960.1],[825.8,-957.5],[830.8,-956.1],[844.6,-950.4],[848.2,-948.7],[862.8,-942.6],[894.3,-927.9],[925.1,-911.9],[938.4,-905.4],[944.6,-901.8],[952.9,-895.4],[961.4,-889.3]]],[6.5,[[794.5,-982.5],[799.7,-971.2],[802.2,-963.8],[804.9,-950.8]]],[9,[[745.1,-982.7],[746.5,-993.4],[744.4,-1006.9]]],[11.5,[[719.6,-933.7],[660.7,-961.9],[617.5,-983.2],[573.6,-1005.3]]],[9,[[719.6,-934],[735.8,-966.1],[745,-982.6]]],[5,[[697.2,-1117.2],[681.1,-1094.8],[672.1,-1082.5],[665.7,-1073.2],[660.4,-1065]]],[3,[[631.9,-753],[682.1,-741.5]]],[12,[[697.3,-1117.4],[703.3,-1108.4],[716.7,-1087.6],[725.2,-1075],[764.5,-1018.5],[767.6,-1014.7],[773.4,-1006.7],[781.8,-997.1]]],[7.5,[[660,-809.6],[671.8,-834.5],[714.5,-923.2],[719.6,-934]]],[13,[[991.9,-800.7],[961.4,-815.5],[919.8,-835.9],[898.9,-845.6],[887.8,-850.9],[874.8,-857.3],[856.2,-866.8],[812.1,-888],[796.4,-896.2],[771.8,-907.6],[754.1,-916.9],[719.6,-933.7]]],[7.5,[[842.7,-1144.4],[838.9,-1104.7],[842.6,-1074.9],[841.3,-1073.2],[838.9,-1072.7]]],[9,[[574.4,-852.8],[660.3,-809.6]]],[4,[[935.9,-1002],[937.4,-1013.6],[939.1,-1029.1],[945.2,-1095.6],[951.9,-1165.9],[954.3,-1193.4],[955.3,-1208.9]]],[7.5,[[920.1,-836.5],[940.4,-877.9],[948.1,-886],[951.5,-887.7],[956.2,-889.1],[961.4,-889.3]]],[9,[[1002.4,-795.8],[998.9,-788.6],[963.7,-717.7],[941,-671.4]]],[14.5,[[961.6,-889.2],[970.9,-884.4]]],[12.5,[[958.4,-891.4],[952.9,-895.4],[944.6,-901.8],[942.2,-903.2]]]];   // todas as vias de carro do trecho (dados/vias.json)
const CARROS = [...PISTAS, ...AVENIDAS];
const naPista = (x, y, m = 0, vias = CARROS) => vias.some(([w, p]) => p.some((b, i) => i && dSeg(x, y, p[i - 1], b) < w / 2 + m));
// empurra o ponto para fora de todas as pistas: meia largura + folga a partir do eixo (lado: ponto que diz de que lado ficar)
function beira(x, y, m = .6, lado, vias = CARROS) {
  for (let k = 0; k < 24; k++) { let pior = null; for (const [w, p] of vias) for (let i = 1; i < p.length; i++) { const d = dSeg(x, y, p[i - 1], p[i]), falta = w / 2 + m - d; if (falta > .02 && (!pior || falta > pior.falta)) pior = { falta, a: p[i - 1], b: p[i], w }; }
    if (!pior) break; const { a, b, w } = pior, ux = b[0] - a[0], uy = b[1] - a[1], L = Math.hypot(ux, uy), t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (L * L))), qx = a[0] + ux * t, qy = a[1] + uy * t, ref = lado || [x, y], sg = (ref[0] - a[0]) * -uy + (ref[1] - a[1]) * ux < 0 ? -1 : 1, nx = -uy / L * sg, ny = ux / L * sg, alvo = w / 2 + m + .03;
    if (t > 0 && t < 1) { x = qx + nx * alvo; y = qy + ny * alvo; } else { const d = Math.hypot(x - qx, y - qy) || 1; x = qx + (x - qx) / d * alvo; y = qy + (y - qy) / d * alvo; } }
  return [x, y];
}
const den = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
// vértice ou ponto de lado a menos de 1,5 m do meio-fio volta para o lado do prédio; depois saem os vértices que só serrilhavam a face
function recua(p, meio) {
  const X = p.map(q => q[0]), Y = p.map(q => q[1]), x0 = Math.min(...X) - 14, x1 = Math.max(...X) + 14, y0 = Math.min(...Y) - 14, y1 = Math.max(...Y) + 14, V = [];
  for (const [w, l] of CARROS) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if (Math.max(a[0], b[0]) > x0 && Math.min(a[0], b[0]) < x1 && Math.max(a[1], b[1]) > y0 && Math.min(a[1], b[1]) < y1) V.push([w, [a, b]]); }
  const q = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5); q.push(beira(a[0], a[1], 1.53, meio, V)); for (let k = 1; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; if (naPista(x, y, 1.52, V)) q.push(beira(x, y, 1.53, meio, V)); } });
  for (let tirou = true; tirou && q.length > 3;) { tirou = false; for (let i = 0; i < q.length && q.length > 3; i++) { const a = q[(i + q.length - 1) % q.length], v = q[i], b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (dSeg(v[0], v[1], a, b) > (L < .05 ? .3 : .45)) continue; let livre = true; for (let d = .5; d < L; d += .5) if (naPista(a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, 1.5, V)) { livre = false; break; } if (livre) { q.splice(i, 1); tirou = true; } } }
  return q;
}
const areaS = r => r.reduce((s, q, i) => s + q[0] * r[(i + 1) % r.length][1] - q[1] * r[(i + 1) % r.length][0], 0) / 2;
// contorno simples e sempre anti-horário (a face "de fora" das paredes depende disso): tira o laço menor de cada cruzamento
function limpa(r) {
  const corta = (a, b, c, d) => { const den2 = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (!den2) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den2, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den2; return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : null; };
  for (let de = true; de && r.length > 3;) { de = false; busca: for (let i = 0; i < r.length; i++) for (let j = i + 2; j < r.length; j++) { const x = corta(r[i], r[(i + 1) % r.length], r[j], r[(j + 1) % r.length]); if (!x) continue; const A = [x, ...r.slice(i + 1, j + 1)], B = [...r.slice(0, i + 1), x, ...r.slice(j + 1)]; r = Math.abs(areaS(A)) > Math.abs(areaS(B)) ? A : B; de = true; break busca; } }
  return areaS(r) < 0 ? [...r].reverse() : r;
}
// -------- telhados dentro do contorno --------
// quanto um ponto passa do contorno (0 dentro)
const fora = (r, x, y) => den(r, x, y) ? 0 : Math.min(...r.map((a, i) => dSeg(x, y, a, r[(i + 1) % r.length])));
// encolhe o retângulo (cx, cy, ângulo, x0..x1, y0..y1) até o beiral não passar 0,55 m do contorno
function apara(r, cx, cy, a, x0, x1, y0, y1, bei) {
  const c = Math.cos(a), n = Math.sin(a), ruim = (u, v) => fora(r, cx + u * c - v * n, cy + u * n + v * c) > .55;
  const lado = (fixo, de, ate, emX) => { let k = 0; const m = Math.ceil((ate - de) / .8); for (let i = 0; i <= m; i++) { const t = de + (ate - de) * i / m; if (emX ? ruim(fixo, t) : ruim(t, fixo)) k++; } return k / (m + 1); };
  for (let it = 0; it < 220 && x1 - x0 > 1.5 && y1 - y0 > 1.5; it++) { const v = [lado(x0 - bei, y0 - bei, y1 + bei, true), lado(x1 + bei, y0 - bei, y1 + bei, true), lado(y0 - bei, x0 - bei, x1 + bei, false), lado(y1 + bei, x0 - bei, x1 + bei, false)], k = v.indexOf(Math.max(...v)); if (!v[k]) return [x0, x1, y0, y1]; if (k === 0) x0 += .25; else if (k === 1) x1 -= .25; else if (k === 2) y0 += .25; else y1 -= .25; }
  return null;
}
// maior retângulo inscrito, alinhado ao lado mais comprido (grade de 0,6 m): {a, cx, cy, L, W}
function inscrito(r) {
  let a = 0, m = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > m) { m = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  const c = Math.cos(a), n = Math.sin(a), loc = r.map(([x, y]) => [x * c + y * n, -x * n + y * c]), U = loc.map(q => q[0]), V = loc.map(q => q[1]), u0 = Math.min(...U), v0 = Math.min(...V), P2 = .6, nu = Math.floor((Math.max(...U) - u0) / P2), nv = Math.floor((Math.max(...V) - v0) / P2), h = new Array(nu).fill(0);
  let best = null, area = 0;
  for (let j = 0; j < nv; j++) { for (let i = 0; i < nu; i++) h[i] = den(loc, u0 + (i + .5) * P2, v0 + (j + .5) * P2) ? h[i] + 1 : 0; for (let i = 0; i < nu; i++) { let alt = h[i]; for (let k = i; k >= 0 && alt; k--) { alt = Math.min(alt, h[k]); const ar = alt * (i - k + 1); if (ar > area) { area = ar; best = [u0 + k * P2, u0 + (i + 1) * P2, v0 + (j - alt + 1) * P2, v0 + (j + 1) * P2]; } } } }
  if (!best) return null; const mu = (best[0] + best[1]) / 2, mv = (best[2] + best[3]) / 2;
  return { a, cx: mu * c - mv * n, cy: mu * n + mv * c, L: best[1] - best[0], W: best[3] - best[2] };
}
const umPredio = ([grupo, id, est, cor]) => { const topo = EXTRA[id] ? null : P[id][0], bruto = EXTRA[id] ? EXTRA[id][1] : poli(id), meioB = [0, 1].map(k => bruto.reduce((s, q) => s + q[k], 0) / bruto.length), r = limpa(recua(bruto, meioB)); const X = r.map(p => p[0]), Y = r.map(p => p[1]); return { grupo, id, est, cor, r, topo, alt: EXTRA[id]?.[0], bb: [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)] }; };
let PREDIOS; const predios = () => PREDIOS ||= CAD.map(umPredio);
function* prepara() { if (!PREDIOS) { const l = []; for (const c of CAD) { l.push(umPredio(c)); yield; } PREDIOS = l; } return PREDIOS; }   // o mesmo, em fatias
const dentroDeAlgum = (x, y, z = -1e9, fora) => predios().some(p => p !== fora && x >= p.bb[0] && x <= p.bb[1] && y >= p.bb[2] && y <= p.bb[3] && (p.topo ?? 1e9) > z && den(p.r, x, y));
const PRACA = [[672, -966], [719, -938], [745, -987], [747, -1003], [711, -1028], [694, -1016]];
const PATIO = [[-33.6, 7.2], [66, 7.2], [66, -10], [45, -40], [8, -32], [-33.6, -22]].map(p => naSal(...p));                     // pátio interno do colégio
const ADRO = [[696.5, -868], [715, -865], [729, -895], [741, -909], [722, -919], [718, -913]], ESTAC = [[729, -898], [782, -872], [789, -886], [733, -913]];
const FRENTE = [[-56.8, 20], [-73, 19], [-72, -26], [-57, -26]].map(p => naSal(...p));                                            // estacionamento na frente do colégio
const BAIAS = [[-24, -4.9], [-6, -4.9], [18, -4.9], [-14, 7.4]], TERM = [890.55, -911.65, .474], PONTOS = [[795, -890.4, .453 + Math.PI], [777, -914.6, .453], [684.5, -879, -1.123 + Math.PI]];   // abrigos: x, y, ângulo (frente para a rua = -y local)

export const livreQuadras = (x, y) => x > 640 && x < 935 && y > -1085 && y < -745 && (Math.hypot(x - 826, y + 867) < 7 || [[805, -1029], [825, -1027], [677, -1021], [823, -815], [829, -809]].some(([a, b]) => Math.hypot(x - a, y - b) < 5) || den(PATIO, x, y) || den(FRENTE, x, y) || den(ADRO, x, y) && Math.hypot(x - 717, y + 894) < 5 || dSeg(x, y, [852, -929], [928, -890]) < 10 || dentroDeAlgum(x, y));
export const semCarroQuadras = (x, y) => x > 640 && x < 950 && y > -1085 && y < -745 && (dSeg(x, y, [850, -926], [932, -884]) < 16 || PONTOS.some(([a, b]) => Math.hypot(x - a, y - b) < 13) || [[750, -919], [674.6, -840], [700, -790]].some(([a, b]) => Math.hypot(x - a, y - b) < 9));

export function pintaQuadras(g, nome) {
  if (nome === 'terminal') {
    const [x, y, a] = TERM; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#b4b0a6'; g.fillRect(-43, -3.7, 86, 7.4); g.strokeStyle = '#e2b63c'; g.lineWidth = .18; for (const [u, v] of BAIAS) g.strokeRect(u - 6.4, v - 1.6, 12.8, 3.2);
    g.fillStyle = '#e9e7df'; for (const [u, v0, v1] of [[5, -8, -3.7], [8, 3.7, 11]]) for (let v = v0 + .2; v < v1 - .4; v += 1) g.fillRect(u - 1.6, v, 3.2, .5); g.restore(); return;
  }
  if (nome !== 'centro') return;
  const pol = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
  const linhas = (c, l, ps) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); for (const [a, b, d, e] of ps) { g.moveTo(a, b); g.lineTo(d, e); } g.stroke(); };
  g.lineCap = 'butt';
  pol([[694, -853], [722, -843], [731, -838], [776, -815], [787, -822], [777, -829], [782, -846], [770, -851], [728, -866], [701, -868]], '#918c81'); pol([[786, -893], [848, -862.5], [845, -856], [815, -873.8], [801.6, -880.4], [789, -886]], '#b9b3a6'); pol([naSal(-72, 19), naSal(-72, -26), [689, -857], [669.5, -813]], '#6f8f45'); pol([[696, -867], [701, -867], [718, -914], [724, -920], [741, -911], [743, -914], [722, -925], [715, -919]], '#bdb6a6');
  pol([[684, -880], [703, -919], [699, -929], [678, -942], [660, -948], [642, -912], [628, -898], [625, -868], [642, -850], [655, -838], [668, -849]], '#a29c8e'); pol([[684, -882], [701, -917], [696, -920], [681, -892]], '#6f8f45'); pol([[790.4, -1068.2], [794.6, -1080.8], [840.4, -1065.8], [837, -1034.4], [803.4, -1037], [797, -1031.8], [786.4, -1035.6]], '#7f9456');
  pol(PATIO, '#b9b6ae'); pol(FRENTE, '#8f8a7f'); pol(ESTAC, '#8c877d'); pol(ADRO, '#bdb6a6');
  pol([[700, -871], [712, -869], [717, -879], [705, -883]], '#6f8f45'); pol([[709, -892], [724, -890], [728, -899], [717, -912]], '#6f8f45');
  // quadra do pátio
  g.save(); g.translate(...naSal(8, -10)); g.rotate(.453); g.fillStyle = '#a9a69d'; g.fillRect(-15, -9, 30, 18); g.strokeStyle = '#eeece4'; g.lineWidth = .12; g.strokeRect(-14, -8, 28, 16); g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 8); g.stroke(); g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 14, 0, 5.4, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); } g.restore();
  // vagas
  const vagas = []; for (let u = 4; u <= 46; u += 2.7) for (const v of [-17.6, -24.4]) { const P2 = (a, b) => [726.7 + a * .9019 - b * .4319, -879.8 + a * .4319 + b * .9019]; vagas.push([...P2(u, v), ...P2(u, v - 4.6)]); } linhas('rgba(240,238,230,.8)', .12, vagas);
  // faixas de pedestre extras
  for (const [x, y, a, w] of [[750, -919.3, .453, 10], [674.6, -840, -1.123, 9], [700, -789.6, .453, 9]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#e9e7df'; for (let s = -w / 2 + .5; s < w / 2 - .6; s += 1.05) g.fillRect(-1.6, s, 3.2, .5); g.restore(); }
  // baia amarela nos pontos de ônibus
  for (const [x, y, a] of PONTOS) { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#e2b63c'; g.lineWidth = .16; g.strokeRect(-7, -5.2, 14, 2.6); g.restore(); }
}

// -------- peças de fachada --------
function janela(w, u0, u1, z0, z1, quadro = BR) { w.placa(u0 - .09, u1 + .09, z0 - .09, z1 + .09, .035, quadro); w.placa(u0, u1, z0, z1, .075, VID, VIDRO); const c = (u0 + u1) / 2; w.placa(c - .03, c + .03, z0, z1, .09, quadro); faixa(w, u0 - .12, u1 + .12, z0 - .17, z0 - .08, .14, quadro); }
// friso: só a frente, o topo e o fundo de baixo
function faixa(w, u0, u1, z0, z1, d, cor) { w.placa(u0, u1, z0, z1, d, cor); w.o.pol([w.p(u0, z1, d), w.p(u1, z1, d), w.p(u1, z1, 0), w.p(u0, z1, 0)], cor); }
const u0c = L => (L - Math.min(1.2, L - .5)) / 2;   // margem de uma janela só, em face curta
const mundoP = (w, u, d) => { const p = w.p(u, 0, d); return [p[0], p[1]]; };
const TOLDOS = [rgb(0x55565c), rgb(0x7d766c), rgb(0x9a958a), rgb(0x46505a), rgb(0x6e625a), rgb(0xb0aa9c)];   // tons neutros, sem cor de marca

// chão e topo de cada prédio: têm de existir para todos antes de desenhar o primeiro, senão o vizinho ainda sem topo conta como infinito e a face fica cega
function cota(G, p, chao) {
  if (p.base !== undefined) return; const { r } = p; let cx = 0, cy = 0; for (const [x, y] of r) { cx += x / r.length; cy += y / r.length; }
  const zmax = Math.max(...r.map((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return chao(...mundoP(G.par(a[0], a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L), L / 2, .9)); }));
  p.base = Math.max(chao(cx, cy), zmax - .6); p.topo = Math.max(p.topo ?? p.base + p.alt, p.base + 3.4);
}
function* predio(G, p, chao, rn) {
  const { r, cor, est, base, topo } = p; const bordas = r.map((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = G.par(a[0], a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L), m = mundoP(w, L / 2, .9); return { w, L, a, b, ze: chao(...m), rua: [2.5, 6, 9].some(d => naRua(...mundoP(w, L / 2, d), 1.6) || naPista(...mundoP(w, L / 2, d), 1.6)) && !(p.id === 17 && den([[668, -990], [700, -965], [720, -1000], [696, -1015]], ...mundoP(w, L / 2, 3))) }; });
  const zmin = Math.min(...bordas.map(b => b.ze));
  const H = topo - base, nf = Math.max(1, Math.round((H - .4) / (est === 'col' || est === 'aud' || est === 'lojas' ? 4.4 : 3.2))), fh = (H - .2) / nf, telha = TELHADOS[p.id], plat = telha || est === 'gin' || est === 'casa' ? 0 : .75;
  laje(G, r, zmin - 4, topo, cor); laje(G, r, topo, topo + .04, TETO[p.id] || (telha || est === 'casa' ? MARROM_T : LAJ));
  for (const { w, L, ze, rua, a } of bordas) {
    if (L < 1.4) continue;
    yield;
    w.caixa(0, L, zmin - 1, ze + .45, 0, .05, [142, 138, 130]);
    if (plat) { w.caixa(0, L, topo, topo + plat, -.22, .02, cor); w.caixa(-.05, L + .05, topo + plat, topo + plat + .1, -.3, .1, BR); }
    const livre = (u, z) => !dentroDeAlgum(...mundoP(w, u, .7), z, p);
    const frenteCol = p.id === 53 && ((a[0] - 750) * .899 + (a[1] + 800) * .4377) < -40;
    if (frenteCol) { historico(G, w, L, ze, base, topo, livre); continue; }
    const comercial = rua && (est === 'com' || est === 'res' || est === 'fita' || est === 'lojas');
    // térreo
    if (comercial && L > 3) {
      const n = Math.max(1, Math.round(L / 4.6)), l = L / n, zt = Math.min(topo - .4, Math.max(base + 3, ze + 2.9));
      for (let i = 0; i < n; i++) { const u = i * l; if (!livre(u + l / 2, ze + 1.5)) continue; const tc = TOLDOS[rn() * TOLDOS.length | 0]; w.placa(u + .3, u + l - .3, ze + .1, zt - .25, .075, [52, 66, 74], VIDRO); for (const s of [u + .3, u + l * .62, u + l - .3]) w.placa(s - .045, s + .045, ze + .1, zt - .25, .09, [200, 202, 200], METAL); w.placa(u + .3, u + l - .3, zt - .75, zt - .68, .09, [200, 202, 200], METAL); w.caixa(u + .28, u + l - .28, ze - .2, ze + .18, 0, .14, [120, 118, 112]);
        w.caixa(u + .25, u + l - .25, zt + .12, Math.min(topo - .1, zt + .72), 0, .09, rn() < .5 ? tc : BR); if (rn() < .3 && est !== 'lojas') { const t = [w.p(u + .35, zt - .2, .08), w.p(u + l - .35, zt - .2, .08), w.p(u + l - .35, zt - .7, 1.05), w.p(u + .35, zt - .7, 1.05)]; G.pol([...t].reverse(), tc); } }
      if (H > 4.4 && ![.15, .5, .85].some(f => naPista(...mundoP(w, L * f, 1.45), .1))) { const d = est === 'lojas' ? 2.3 : 1.35; w.caixa(.05, L - .05, zt, zt + .16, 0, d, est === 'lojas' ? [210, 208, 200] : [96, 98, 102]); w.caixa(.05, L - .05, zt - .05, zt + .22, d, d + .05, BR); }
    } else if (rua && L >= 1.4 && L <= 3 && est !== 'gin') { const l = Math.min(1.6, L - .4), zt = Math.min(topo - .4, Math.max(base + 3, ze + 2.9)); if (livre(L / 2, ze + 1.5)) w.placa((L - l) / 2, (L + l) / 2, ze + .1, zt - .25, .06, [52, 66, 74], VIDRO); }
    else if (est !== 'gin') { const n = Math.floor(L / 3.4); if (!n && L >= 1.4 && livre(L / 2, ze + 1.5) && base + Math.min(2.5, fh - .3) - ze > 1.2) janela(w, u0c(L), L - u0c(L), ze + .95, ze + 2.25); for (let i = 0; i < n; i++) { const u = (i + .5) * L / n; if (!livre(u, ze + 1.5)) continue; if (i === (n >> 1) && rua) { w.placa(u - .7, u + .7, ze, ze + 2.4, .07, [96, 68, 46]); w.caixa(u - .85, u + .85, ze + 2.45, ze + 2.62, 0, .3, BR); } else if (base + Math.min(2.5, fh - .3) - ze > 1.2) janela(w, u - .7, u + .7, ze + .95, ze + 2.25); } }
    // na ladeira o térreo fica bem abaixo do primeiro piso: fileiras de janelas no meio, sem paredão cego
    if (est !== 'gin') for (let z = base - (comercial ? 3.2 : 0); z + .9 > ze + (comercial ? 3 : 2.6); z -= 3.2) { const n = Math.floor((L - .5) / 3.2); if (n) { const l = (L - .5) / n; for (let i = 0; i < n; i++) { const u = .25 + (i + .5) * l; if (livre(u, z + 1.4)) janela(w, u - .7, u + .7, z + .9, z + 2.2); } } else if (L >= 1.4 && livre(L / 2, z + 1.4)) janela(w, u0c(L), L - u0c(L), z + .9, z + 2.2); }
    // pavimentos de cima
    if (est === 'fita') for (let f = 1; f < nf; f++) { const z = base + f * fh, m = Math.max(1, Math.round(L / 6)), l = L / m; let algum = false; for (let i = 0; i < m; i++) if (l > 1.4 && livre((i + .5) * l, z + 1.5)) { algum = true; w.fita(i * l + .35, (i + 1) * l - .35, z + .9, z + 2.35, 1.5, { cor: VID, quadro: [222, 224, 222], div: 0 }); } if (algum) faixa(w, 0, L, z - .05, z + .28, .13, p.id === 17 ? [44, 112, 170] : [168, 170, 172]); }
    else if (est === 'gin') { if (rua && L > 3) { const n = Math.max(1, Math.round(L / 4.2)); for (let i = 0; i < n; i++) { const u = (i + .5) * L / n; if (!livre(u, ze + 1.5)) continue; if (i % 3 === 1) w.placa(u - .7, u + .7, ze, ze + 2.3, .06, [84, 78, 72]); else janela(w, u - 1, u + 1, ze + 1.1, ze + 2.5, [170, 174, 176]); if (topo - base > 7.5) janela(w, u - 1, u + 1, base + 4.2, base + 5.6, [170, 174, 176]); } }
      if (L > 5) { const n = Math.floor(L / 5); for (let i = 0; i < n; i++) { const u = (i + .5) * L / n; if (livre(u, topo - 2)) janela(w, u - 1.6, u + 1.6, topo - 2.4, topo - 1.3, [170, 174, 176]); w.caixa(i * L / n - .15, i * L / n + .15, ze - .5, topo - .3, 0, .18, [196, 196, 190]); } } w.caixa(0, L, topo - .5, topo + .15, 0, .12, [120, 124, 128], METAL); }
    else for (let f = 1; f < nf; f++) {
      const z = base + f * fh, passo = est === 'esc' ? 2.5 : est === 'col' ? 3.9 : est === 'aud' ? 3.2 : 3, n = Math.floor((L - .5) / passo); if (n < 1) { if (L >= 1.4 && livre(L / 2, z + 1.4)) janela(w, u0c(L), L - u0c(L), z + .95, z + 2.35); continue; } const l = (L - .5) / n;
      for (let i = 0; i < n; i++) { const u = .25 + (i + .5) * l; if (!livre(u, z + 1.4)) continue;
        if (est === 'col') { janela(w, u - 1.35, u - .2, z + 1, z + 2.9); janela(w, u + .2, u + 1.35, z + 1, z + 2.9); }
        else if (est === 'esc') janela(w, u - .75, u + .75, z + .9, z + 2.5);
        else if (est === 'aud') { janela(w, u - .65, u + .65, z + .8, z + 3.2); w.caixa(u - .85, u + .85, z + 3.35, z + 3.5, 0, .2, BR); }
        else { const sac = est === 'res' && i % 2 === 0; janela(w, u - (sac ? 1 : .75), u + (sac ? 1 : .75), z + (sac ? .15 : .95), z + 2.35); if (sac) { w.caixa(u - 1.3, u + 1.3, z - .08, z + .08, 0, 1.05, [206, 204, 196]); w.caixa(u - 1.3, u + 1.3, z + .95, z + 1.02, .98, 1.05, [60, 66, 72]); for (let k = -5; k <= 5; k++) w.placa(u + k * .26 - .02, u + k * .26 + .02, z + .08, z + .95, 1.02, [60, 66, 72]); } else if (rn() < .14) w.ar(u + .2, z + .1); } }
      if (est === 'res' || est === 'com' && rn() < .5) faixa(w, 0, L, z - .06, z + .1, .08, BR);
    }
    // colégio e auditório: pilastras azul-marinho; escola: faixa de base e beiral
    if (est === 'col') { const n = Math.max(1, Math.round((L - .5) / 3.9)); for (let i = 0; i <= n; i++) { const u = .25 + (L - .5) * i / n; if (livre(u, base + 5)) w.caixa(u - .28, u + .28, zmin - .5, topo, 0, .22, AZM); } w.caixa(0, L, topo - .35, topo + .1, 0, .3, BR); if (L > 30) w.placa(0, L, ze, base + 3.1, .03, [128, 120, 112]); }
    if (est === 'aud' || est === 'esc') { w.caixa(0, L, topo - .3, topo + .06, 0, .2, BR); w.caixa(0, L, zmin - .5, ze + 1, .03, .09, est === 'esc' ? VINHO : [150, 146, 138]); }
  }
  // cobertura: laje no contorno exato (acima) e águas só dentro dele
  if (telha) for (const [x, y, a, L, W, cr] of telha) { const bei = p.id === 53 ? .25 : .45, q = apara(r, x, y, a, -L / 2, L / 2, -W / 2, W / 2, bei); if (!q) continue; const O = new Obra(x, y, a, topo + .04), lx = q[1] - q[0], ly = q[3] - q[2]; O.aguas4(...q, .02, Math.min(3.2, Math.min(lx, ly) * .17), cr, bei); G.junta(O);
    if (p.id === 49) { O.p = []; O.n = []; O.k = []; O.caixa(q[0] + lx * .2, q[1] - lx * .14, (q[2] + q[3]) / 2 - 2.2, (q[2] + q[3]) / 2 + 2.2, 2.2, 3.9, [150, 152, 154], METAL); for (let u = q[0] + lx * .2 + 1; u < q[1] - lx * .14 - 1; u += 3.4) O.caixa(u, u + .9, (q[2] + q[3]) / 2 - 2.3, (q[2] + q[3]) / 2 + 2.3, 3.9, 3.98, [220, 222, 218]); G.junta(O); } }
  else if (est === 'casa' || AGUAS[p.id]) { const q = inscrito(r); if (q) { const O = new Obra(q.cx, q.cy, q.a, topo + .04), L = q.L, W = q.W, cr = TETO[p.id] || (est === 'casa' ? TEL : CLARO_T); if (est === 'casa') O.aguas4(-L / 2 + .15, L / 2 - .15, -W / 2 + .15, W / 2 - .15, 0, Math.min(1.6, W * .22), cr, .3); else O.aguas2(-L / 2 + .2, L / 2 - .2, -W / 2 + .2, W / 2 - .2, .1, Math.min(1.3, W * .1), cr, METAL, .15, cor, p.id === 20 && [-L * .4, L * .4, -1]); G.junta(O); } }
  else {
    const [x0, x1, y0, y1] = p.bb, a = Math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0]), postos = [];
    const sorteia = m => { for (let k = 0; k < 40; k++) { const x = x0 + rn() * (x1 - x0), y = y0 + rn() * (y1 - y0); if ([[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([s, t]) => den(r, x + s, y + t) && !dentroDeAlgum(x + s, y + t, topo, p)) && postos.every(q => Math.hypot(q[0] - x, q[1] - y) > 3.2)) { postos.push([x, y]); return new Obra(x, y, a, topo); } } };
    const area = Math.abs(r.reduce((s, q, i) => s + q[0] * r[(i + 1) % r.length][1] - q[1] * r[(i + 1) % r.length][0], 0) / 2);
    if (est === 'gin') { for (let i = 0; i < 9; i++) { const O = sorteia(1.2); if (O) { O.caixa(-.5, .5, -.9, .9, .02, .25, [224, 228, 228]); G.junta(O); } } return; }   // claraboias, como no satélite
    const E = area > 110 && sorteia(1.8); if (E) { E.caixa(-1.7, 1.7, -1.5, 1.5, 0, 2.3, cor); E.caixa(-1.9, 1.9, -1.7, 1.7, 2.3, 2.45, LAJ); G.junta(E); }
    for (let i = Math.min(4, 1 + area / 220 | 0); i--;) { const O = sorteia(1); if (!O) break; if (rn() < .55) { O.tronco(0, 0, .75, .75, .45, 1.55, 10, rn() < .5 ? [62, 116, 176] : [206, 206, 200]); O.tronco(0, 0, .8, .15, 1.55, 1.85, 10, [80, 90, 100]); for (const s of [-.5, .5]) O.caixa(s - .08, s + .08, -.6, .6, 0, .45, [110, 108, 104]); } else { O.caixa(-.6, .6, -.45, .45, .1, .75, [214, 216, 214]); O.tronco(0, 0, .3, .3, .75, .8, 8, [70, 72, 76]); O.caixa(.8, 1.9, -.3, .1, 0, .4, [190, 192, 190]); } G.junta(O); }
    if (rn() < .35) { const O = sorteia(.5); if (O) { O.tronco(0, 0, .05, .03, 0, 3.4, 5, [130, 132, 136], METAL); for (const z of [2.4, 2.9, 3.3]) O.caixa(-.5, .5, -.02, .02, z, z + .03, [130, 132, 136]); G.junta(O); } }
  }
}

// fachada antiga do colégio (vista em fotos): branco, painéis de tijolo, pilastras, balaustrada e, no meio, pórtico com sacada e frontão
function historico(G, w, L, ze, base, topo, livre) {
  const H = topo - base, z1 = base + H * .34, z2 = base + H * .67, meio = L > 15.5 && L < 21, pav = L > 9 && !meio;
  w.caixa(0, L, ze - 3, base + 1, 0, .1, [170, 166, 156]); w.caixa(0, L, z1 - .2, z1 + .1, 0, .28, BR); w.caixa(0, L, topo - .55, topo, 0, .34, BR); w.caixa(0, L, topo, topo + .22, -.2, .45, BR);
  const n = Math.max(1, Math.round(L / 2.9)), l = L / n;
  for (let i = 0; i < n; i++) { const u = (i + .5) * l, tij = pav && (i === 0 || i === n - 1) || meio && i % 2 === 0; if (tij) w.placa(u - l / 2 + .25, u + l / 2 - .25, z1 + .1, topo - .55, .025, TIJ);
    if (!livre(u, base + 5)) continue; for (const [a, b] of [[base + 1.15, z1 - .7], [z1 + .75, z2 - .3], [z2 + .5, topo - 1.1]]) janela(w, u - .55, u + .55, a, b); w.caixa(u - .75, u + .75, z2 - .2, z2, 0, .2, BR); }
  for (let i = 0; i <= n; i++) { const u = Math.max(.28, Math.min(L - .28, i * l)); w.caixa(u - .24, u + .24, base + 1, topo - .55, 0, .2, BR); }
  if (pav || meio) w.guarda(.1, L - .1, topo + .22, .95, .1, BR);
  if (meio) {
    const c = L / 2;
    for (const u of [c - 4.6, c - 3.5, c - 1.5, c + 1.5, c + 3.5, c + 4.6]) { const q = w.p(u, 0, 2.5); G.tronco(q[0], q[1], .24, .2, ze - .5, z1, 8, BR); }
    w.caixa(c - 5.1, c + 5.1, z1 - .25, z1 + .15, 0, 2.85, BR); w.caixa(c - 5.1, c + 5.1, z1 + .15, z1 + 1.1, 2.7, 2.82, BR); for (let u = c - 4.9; u < c + 5; u += .45) w.placa(u - .07, u + .07, z1 + .3, z1 + .95, 2.83, [120, 116, 108]);
    w.placa(c - 1.1, c + 1.1, ze, base + 3.1, .09, [78, 52, 36]); for (let i = 0; i < 4; i++) w.caixa(c - 5.3, c + 5.3, ze - 1, ze + .16 * (4 - i), 2.6 + i * .34, 2.94 + i * .34, [182, 176, 164]);
    w.empena(c - 5, c + 5, topo + .2, 2.7, -.3, .4, BR); w.disco(c, topo + 1.25, .55, .42, VID, VIDRO, 12);
  }
}

// -------- mobiliário --------
let PLANTAR = null;   // árvore comum (fachadas.js), posta por montaQuadras
function arvore(O, x, y, z, k, rn, s = 1) { const h = 2 + rn(), c = [[78, 116, 54], [96, 132, 58], [66, 102, 52]][k % 3]; PLANTAR(...O.mundo(x, y), { tom: .85, altura: h + 2.7, raio: 1.65 * s, cor: c.map(v => v + 8), leve: true, z: O.z0 + z }); }
function onibus(O, cor) { O.caixa(-5.6, 5.6, -1.25, 1.25, .42, 1.35, cor); O.caixa(-5.55, 5.55, -1.22, 1.22, 1.35, 2.35, [36, 48, 60], VIDRO); O.caixa(-5.6, 5.6, -1.25, 1.25, 2.35, 3, [236, 236, 232]); O.caixa(-3, 2, -.9, .9, 3, 3.25, [210, 212, 212]); for (let x = -5.5; x <= 5.5; x += 1.375) for (const s of [-1.235, 1.235]) O.caixa(x - .05, x + .05, s - .015, s + .015, 1.35, 2.35, cor); for (const x of [-3.9, 3.7]) for (const s of [-1, 1]) { const w = O.par(x, s * 1.27, s < 0 ? 1 : -1, 0); w.disco(0, .5, .5, .02, [26, 26, 28], TINTA, 12); w.disco(0, .5, .24, .04, [160, 164, 168], METAL, 8); } O.caixa(5.6, 5.64, -.9, .9, 2.45, 2.85, [30, 30, 34]); }
function abrigo(O) { for (const x of [-1.9, 1.9]) O.caixa(x - .06, x + .06, .5, .62, -.3, 2.5, [90, 96, 104], METAL); O.caixa(-2.2, 2.2, -.7, .85, 2.5, 2.62, [44, 110, 150], METAL); O.caixa(-1.85, 1.85, .56, .6, .7, 2.2, [120, 150, 170], VIDRO); O.caixa(-1.6, 1.6, .15, .5, .45, .52, [146, 98, 60]); for (const x of [-1.4, 1.4]) O.caixa(x - .04, x + .04, .2, .45, -.2, .45, [70, 72, 74]); }
function lixeira(O, x, y, z) { O.tronco(x, y, .04, .04, z - .2, z + .55, 5, [80, 82, 86]); O.tronco(x, y, .2, .26, z + .5, z + 1.05, 8, [52, 104, 66]); O.tronco(x, y, .28, .28, z + 1.05, z + 1.1, 8, [40, 42, 44]); }
function floreira(O, x, y, z, rn) { O.tronco(x, y, .42, .55, z - .1, z + .5, 8, [196, 192, 182]); O.tronco(x, y, .5, .3, z + .5, z + .72, 8, [72, 108, 50]); for (let i = 0; i < 6; i++) O.tronco(x + (rn() - .5) * .7, y + (rn() - .5) * .7, .09, .02, z + .65, z + .88, 5, [[206, 60, 90], [240, 190, 50], [236, 236, 230]][i % 3]); }
function semaforo(O) { O.tronco(0, 0, .13, .09, -.4, 5.6, 8, [70, 74, 80], METAL); O.caixa(0, 3.6, -.05, .05, 5.35, 5.46, [70, 74, 80], METAL); for (const [x, z] of [[3.4, 4.45], [0, 2.6]]) { O.caixa(x - .17, x + .17, -.14, .14, z, z + .95, [26, 28, 30]); const w = O.par(x - .17, -.14, 1, 0), k = O.par(x + .17, .14, -1, 0); for (const q of [w, k]) [[[200, 44, 36], .74], [[226, 170, 40], .46], [[50, 170, 80], .18]].forEach(([c, h]) => q.disco(.17, z + h + .03, .1, .012, c, TINTA, 8)); } }
function estatuaSimples(O, cor) { O.caixa(-1.3, 1.3, -1.3, 1.3, -.4, .22, [168, 164, 156]); O.caixa(-1, 1, -1, 1, .22, .44, [176, 172, 164]); O.caixa(-.6, .6, -.6, .6, .44, 1.9, [150, 148, 140]); O.caixa(-.7, .7, -.7, .7, 1.9, 2.05, [176, 172, 164]); O.liso([[0, 0, 2.05, .34, .42], [0, 0, 2.9, .27, .3], [0, 0, 3.45, .24, .34], [0, 0, 3.68, .12, .14]], cor, { n: 10 }); O.esfera(0, 0, 3.92, .2, cor, 1.15); }

export const montaQuadras = ({ chao }) => function* ({ poe, bate, troca, solta, arvore: plantar, acaba }) {
  PLANTAR = plantar;
  let s = 4711; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647), lista = yield* prepara(), conta = { tri: 0 }; { const G = new Obra(0, 0, 0, 0); let n = 0; for (const p of lista) { cota(G, p, chao); if (++n % 12 === 0) yield; } }
  const registraPol = p => { for (const t of THREE.ShapeUtils.triangulateShape(p.r.map(q => new THREE.Vector2(...q)), [])) { const q = t.map(i => p.r[i]), M = { z0: 0, mundo: (x, y) => q[x && !y ? 1 : y ? 2 : 0] }; bate(M, 0, 1, 0, 1, p.topo + (TELHADOS[p.id] ? 1.6 : .75)); } };
  const fecha = (G, raio) => { poe(G); conta.tri += G.p.length / 9; troca(raio); };
  for (const [grupo, raio] of [['oeste', 70], ['praca', 55], ['gomes', 62], ['leste', 52], ['alameda', 65], ['salesiano', 70], ['dombosco', 42], ['sul', 45]]) {
    const G = new Obra(0, 0, 0, 0); for (const p of lista) if (p.grupo === grupo) { yield* predio(G, p, chao, rn); registraPol(p); yield; }
    if (grupo === 'salesiano') yield* patios(G, chao, rn, bate); if (grupo === 'alameda') yield* terminal(G, chao, bate);
    yield; fecha(G, raio); yield;
  }
  const M = new Obra(0, 0, 0, 0); yield* mobiliario(M, chao, rn, bate); yield; poe(M); conta.tri += M.p.length / 9; acaba(); solta(); window.quadras3d = conta;
};
const em = (x, y, a, chao) => new Obra(x, y, a, chao(x, y));

function* terminal(G, chao, bate) {
  const [x, y, a] = TERM, O = em(x, y, a, chao), Z = u => chao(...O.mundo(u, 0)) - O.z0;
  yield; for (let u = -36; u <= 36; u += 6) { for (const v of [-2.3, 2.3]) O.caixa(u - .09, u + .09, v - .09, v + .09, Z(u) - 1, 3.45, [190, 192, 194], METAL); O.caixa(u - .06, u + .06, -3.2, 3.2, 3.35, 3.5, [150, 62, 46], METAL); if (u < 30 && u % 12 === 0) { const z = Z(u + 3); O.caixa(u + 1.6, u + 4.4, -.3, .3, z + .42, z + .5, [146, 98, 60]); O.caixa(u + 1.6, u + 4.4, -.04, .04, z + .7, z + 1, [146, 98, 60]); for (const e of [1.8, 4.2]) O.caixa(u + e - .05, u + e + .05, -.25, .25, z - .2, z + .42, [70, 72, 74]); } }
  yield; O.caixa(-39.3, 39.3, -3.3, 3.3, Z(0) - 1.5, .14, [184, 180, 170], PISO); O.aguas2(-39.2, 39.2, -3.3, 3.3, 3.5, .95, [188, 184, 176], METAL, .35, [206, 204, 198]);
  yield; for (const s of [-1, 1]) { const q = [[-39.5, 0, 4.49], [39.5, 0, 4.49], [39.5, s * 2.2, 3.5 + .95 * (1 - 2.2 / 3.3) + .03], [-39.5, s * 2.2, 3.5 + .95 * (1 - 2.2 / 3.3) + .03]]; O.pol(s < 0 ? q.reverse() : q, [156, 106, 92], METAL); }
  yield; O.caixa(31, 38.5, -2.2, 2.2, -.5, 3, [214, 210, 200]); for (const v of [-2.21, 2.21]) O.caixa(32, 37.4, v - .02, v + .02, 1, 2.2, VID, VIDRO);
  yield; G.junta(O); bate(O, -39.5, 39.5, -3.6, 3.6, 4.6);
  yield; for (const [u, v, c, inv] of [[-24, -4.9, [44, 112, 170], 0], [-6, -4.9, [232, 232, 228], 0], [18, -4.9, [44, 130, 86], 0], [-14, 7.4, [44, 112, 170], 1]]) { const [px, py] = O.mundo(u, v), B = em(px, py, a + (inv ? Math.PI : 0), chao); B.z0 += .05; onibus(B, c); G.junta(B); bate(B, -5.7, 5.7, -1.3, 1.3, 3.2); }
  yield; { const [px, py] = O.mundo(8, 7.2), B = em(px, py, a + Math.PI, chao); carro(G, px, py, a + Math.PI, B.z0 + .05, 0, { tipo: 0, cor: [236, 238, 240] }); B.caixa(-.35, .25, -.18, .18, 1.46, 1.66, [240, 196, 40]); G.junta(B); }
}

function* patios(G, chao, rn, bate) {
  const A = .453, pt = (u, v) => naSal(u, v), z = q => chao(...q);
  // carros: frente do colégio, pátio atrás da Catedral e estacionamento ao lado dela
  const cores = [[236, 238, 240], [34, 36, 40], [150, 154, 158], [168, 32, 34], [34, 66, 120], [208, 206, 196]], para = (x, y, a) => carro(G, x, y, a, chao(x, y) + .04, 0, { tipo: rn() * 3 | 0, cor: cores[rn() * cores.length | 0] });
  yield; for (let v = -22; v <= 17; v += 2.9) if (rn() < .6 && Math.abs(v + 2) > 7 && Math.abs(v + 13) > 4) para(...pt(-62.5, v), A);
  yield; for (let u = 8; u <= 45; u += 2.7) for (const v of [-19.9, -26.7]) if (rn() < .55) para(726.7 + u * .9019 - v * .4319, -879.8 + u * .4319 + v * .9019, A + Math.PI / 2 * (v < -22 ? -1 : 1));
  yield; for (let u = -18; u < 8; u += 2.8) if (rn() < .55) para(...pt(u, -26.5), A + Math.PI / 2);
  // quadra: traves de futsal e tabelas; bancos e árvores em canteiro na borda do pátio
  yield; for (const s of [-1, 1]) { const q = pt(8 + s * 14, -10), O = new Obra(...q, A + (s > 0 ? Math.PI : 0), z(q)); for (const v of [-1.5, 1.5]) { O.caixa(-.05, .05, v - .05, v + .05, -.2, 2, BR); O.caixa(-1, -.95, v - .03, v + .03, -.2, 1.5, BR); O.caixa(-1, 0, v - .02, v + .02, 1.96, 2, BR); } O.caixa(-.05, .05, -1.55, 1.55, 1.95, 2.05, BR); for (let v = -1.5; v <= 1.5; v += .3) O.caixa(-.98, -.965, v - .007, v + .007, 0, 1.6, [210, 212, 210]); O.caixa(-1.9, -1.75, -.08, .08, -.3, 3.4, [70, 80, 110]); O.par(-1.75, 0, 0, 1).barra(0, 3.4, -1.3, 3.5, .1, -.05, .05, [70, 80, 110]); O.caixa(-.45, -.39, -.9, .9, 3.05, 4.1, BR); O.tronco(-.14, 0, .23, .23, 3.05, 3.09, 10, [214, 88, 36]); G.junta(O); }
  yield; for (let i = 0; i < 7; i++) { const q = pt(-4 + i * 6.3 + (i > 3 ? 3 : 0), -23 - (i > 2 ? 6 : i)), O = new Obra(...q, A, z(q)); O.caixa(-1.1, 1.1, -1.1, 1.1, -.3, .45, [200, 198, 190]); arvore(O, 0, 0, .4, i, rn); G.junta(O); }
  yield; { const q = pt(38, 6.4), O = new Obra(...q, A, z(q)); O.caixa(-1.4, 1.4, -.6, .6, -.4, 14.2, [52, 86, 122], VIDRO); for (let h = 2.4; h < 14; h += 2.4) O.caixa(-1.45, 1.45, -.65, .65, h, h + .08, [196, 204, 208], METAL); G.junta(O); bate(O, -1.4, 1.4, -.6, .6, 14.2); }
  // gradil da frente, escultura de um santo educador (genérica) e placa
  yield; { const a = pt(-72, -24), b = pt(-72, 18), L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= L; d += .42) { if (Math.abs(d - L * .52) < 3) continue; const x = a[0] + (b[0] - a[0]) * d / L, y = a[1] + (b[1] - a[1]) * d / L, h = chao(x, y); G.caixa(x - .025, x + .025, y - .025, y + .025, h - .2, h + 1.7, [44, 52, 70]); } for (const [d0, d1] of [[0, .52 - 3 / L], [.52 + 3 / L, 1]]) for (const h of [.3, 1.55]) { const p = [a[0] + (b[0] - a[0]) * d0, a[1] + (b[1] - a[1]) * d0], q = [a[0] + (b[0] - a[0]) * d1, a[1] + (b[1] - a[1]) * d1]; tubo(G, [...p, z(p) + h], [...q, z(q) + h], .035, .035, [44, 52, 70], 4); } }
  yield; { const q = pt(-65.5, -13), O = new Obra(...q, A + Math.PI, z(q)); estatuaSimples(O, [216, 214, 204]); G.junta(O); bate(O, -1, 1, -1, 1, 4.2); }
  yield; { const q = pt(-70, 15), h = z(q); palmeiraSimples(G, ...q, h, 1); const q2 = pt(-70, -21); palmeiraSimples(G, ...q2, z(q2), 4); }
}
function palmeiraSimples(G, x, y, z, k) { G.tronco(x, y, .26, .17, z - .4, z + 7, 7, [150, 140, 122]); G.tronco(x, y, .18, .11, z + 7, z + 8, 7, [96, 132, 58]); for (let i = 0; i < 11; i++) { const a = i * 2.4 + k, c = Math.cos(a), s = Math.sin(a), e = .9 - (i % 3) * .6; let p = [x, y, z + 8], t = e; for (let j = 0; j < 3; j++) { const q = [p[0] + c * Math.cos(t), p[1] + s * Math.cos(t), p[2] + Math.sin(t)], w = [.3, .34, .04][j], w0 = [.06, .3, .34][j]; G.pol([[p[0] - s * w0, p[1] + c * w0, p[2]], [p[0] + s * w0, p[1] - c * w0, p[2]], [q[0] + s * w, q[1] - c * w, q[2]], [q[0] - s * w, q[1] + c * w, q[2]]], [78 + i % 3 * 10, 112, 52]); p = q; t -= .55; } } }

// recua o abrigo (inteiro) para fora da pista, andando para o fundo dele
function abrigoFora(x, y, a) { const c = Math.cos(a), n = Math.sin(a); for (let k = 0; k < 30 && [[-2.3, -.75], [0, -.75], [2.3, -.75], [-2.3, .9], [2.3, .9]].some(([u, v]) => naPista(x + u * c - v * n, y + u * n + v * c, .15)); k++) { x -= n * .25; y += c * .25; } return [x, y]; }
// tira da avenida alargada: o ponto vai para a calçada, sem entrar em prédio (nulo se não houver lugar)
function calcada(x, y, ms = [1, .7, .5]) { for (const m of ms) { const [a, b] = foraAvenida(x, y, m); if (!dentroDeAlgum(a, b)) return [a, b]; } return null; }
// o abrigo inteiro (os cantos) para fora da avenida alargada
function abrigoNaCalcada(x, y, a) { const c = Math.cos(a), n = Math.sin(a); for (let k = 0; k < 8; k++) { let dx = 0, dy = 0; for (const [u, v] of [[-2.3, -.75], [0, -.75], [2.3, -.75], [-2.3, .9], [2.3, .9]]) { const px = x + u * c - v * n, py = y + u * n + v * c, [fx, fy] = foraAvenida(px, py, .5); if (Math.hypot(fx - px, fy - py) > Math.hypot(dx, dy)) { dx = fx - px; dy = fy - py; } } if (!dx && !dy) break; x += dx; y += dy; } return [x, y]; }
function* mobiliario(M, chao, rn, bate) {
  const junta = (x, y, a, f, col) => { const O = em(x, y, a, chao); f(O); M.junta(O); if (col) bate(O, ...col); };
  // adro: Cristo de braços abertos sobre pedestal com degraus (visto em fotos), cruz, gradil da calçada e palmeiras
  junta(717, -894.5, Math.PI + .45, O => { O.caixa(-1.5, 1.5, -1.5, 1.5, -.4, .2, [156, 156, 146]); O.caixa(-1.15, 1.15, -1.15, 1.15, .2, .42, [162, 162, 152]); O.frusto([-.75, .75, -.75, .75], .42, [-.62, .62, -.62, .62], 2.1, [150, 152, 140]); O.caixa(-.72, .72, -.72, .72, 2.1, 2.24, [170, 170, 160]); const C = [240, 240, 236]; O.liso([[0, 0, 2.24, .36, .46], [0, 0, 3.1, .26, .32], [0, 0, 3.9, .23, .36], [0, 0, 4.15, .12, .14]], C, { n: 10 }); O.esfera(.02, 0, 4.4, .21, C, 1.15); for (const s of [-1, 1]) { O.par(0, 0, 0, 1).barra(s * .25, 3.85, s * 1.25, 3.62, .24, -.12, .12, C); O.par(0, 0, 0, 1).barra(s * .3, 3.7, s * .95, 3.35, .2, -.08, .08, C); O.esfera(.05, s * 1.36, 3.6, .09, C); } }, [-1, 1, -1, 1, 4.8]);
  yield;
  junta(722.5, -914, .45, O => { O.caixa(-.45, .45, -.45, .45, -.3, .6, [150, 148, 140]); O.cruz(0, 0, .6, 4.2, .1, [236, 236, 230]); });
  yield;
  for (const [a, b] of [[[696.6, -868], [701.4, -878]], [[705.6, -886.8], [718.6, -914]], [[722, -919], [741, -909.8]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= L; d += .5) { const x = a[0] + (b[0] - a[0]) * d / L, y = a[1] + (b[1] - a[1]) * d / L, h = chao(x, y); M.caixa(x - .025, x + .025, y - .025, y + .025, h - .2, h + 1.15, [206, 208, 204]); } for (const h of [.25, 1.05]) tubo(M, [...a, chao(...a) + h], [...b, chao(...b) + h], .035, .035, [206, 208, 204], 4); }
  yield;
  // gradil branco da escola em frente à Catedral (visto em foto)
  yield;
  for (const [a, b] of [[[668.6, -849], [684.4, -881]], [[684.4, -881], [702.6, -918.4]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= L; d += .55) { const x = a[0] + (b[0] - a[0]) * d / L, y = a[1] + (b[1] - a[1]) * d / L, h = chao(x, y); M.caixa(x - .03, x + .03, y - .03, y + .03, h - .2, h + 1.4, [232, 232, 226]); } for (const h of [.3, 1.25]) tubo(M, [...a, chao(...a) + h], [...b, chao(...b) + h], .04, .04, [232, 232, 226], 4); }
  yield;
  // árvores, lixeiras e floreiras nas calçadas
  let k = 0; for (const [ri, lado, de, ate, passo] of [[0, -1, 8, 115, 13], [0, 1, 70, 118, 14], [3, -1, 160, 320, 12.5], [3, 1, 244, 300, 14], [4, -1, 8, 100, 12], [4, 1, 45, 100, 13], [5, -1, 10, 75, 13], [8, 1, 110, 190, 14]]) {
    const [w, p] = RUAS[ri]; let ac = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      for (let d = Math.max(0, de - ac + (passo - (Math.max(0, ac - de) % passo)) % passo); d < l && ac + d < ate; d += passo) { const x = a[0] + ux * d - uy * lado * (w / 2 + 1.5), y = a[1] + uy * d + ux * lado * (w / 2 + 1.5); if (x < 618 || naPista(x, y, .8) || Math.abs(x - 826) < 10 && Math.abs(y + 869) < 10 || [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].some(([s, t]) => dentroDeAlgum(x + s, y + t)) || den(PRACA, x, y) || PONTOS.some(([u, v]) => Math.hypot(x - u, y - v) < 6)) continue;
        yield; const poda = naAvenida(x, y, 1.9), p2 = poda ? calcada(x, y, [1.7, 1.2, .6]) : [x, y]; if (!p2) continue; const [px, py] = p2, z = chao(px, py); k++; if (k % 5 === 0) floreira(M, px, py, z, rn); else if (k % 7 === 0) lixeira(M, px, py, z); else { arvore(M, px, py, z, k, rn, poda ? .86 : 1); const l2 = k % 3 === 0 && !naPista(px + ux * 2, py + uy * 2, .5) && calcada(px + ux * 2, py + uy * 2); if (l2) lixeira(M, ...l2, chao(...l2)); } } ac += l; } }
  yield;
  for (const [x, y, a] of PONTOS) junta(...abrigoNaCalcada(...abrigoFora(x, y, a), a), a, abrigo, [-2.2, 2.2, -.7, .85, 2.7]);
  yield;
  for (const [x, y, a] of [[714.5, -942.5, .45], [728.3, -923.6, .45 + Math.PI], [760.5, -983, -.3 + Math.PI], [770, -1001.5, 1.6], [737.5, -1003, 0]]) junta(...foraParede(...foraAvenida(...beira(x, y), .7)), a, semaforo);
}

// poste que ficaria dentro de parede anda para o lado da via
function foraParede(x, y) {
  for (let k = 0; k < 14 && [[0, 0], [.25, 0], [-.25, 0], [0, .25], [0, -.25]].some(([s, t]) => dentroDeAlgum(x + s, y + t)); k++) { let d = 1e9, q; for (const [, p] of CARROS) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy))), c = [a[0] + ux * t, a[1] + uy * t], e = Math.hypot(x - c[0], y - c[1]); if (e < d) { d = e; q = c; } } x += (q[0] - x) / d * .25; y += (q[1] - y) / d * .25; }
  return [x, y];
}

// -------- placas (um canvas só) e pessoas (uma malha só) --------
const POSTES = [];
const NOMES = ['Alameda Aristiliano Ramos', 'Rua São João', 'Rua Carlos Gomes', 'Rua Santos Dumont', 'Rua Dom Bosco', 'Avenida Oscar Barcelos', 'Colégio Salesiano Dom Bosco', 'Auditório Dom Bosco', 'EEB Paulo Zimmermann', 'Mitra Diocesana', 'Terminal Urbano', 'LOJA', 'LANCHONETE', 'ÓTICA', 'CALÇADOS', 'MODAS', 'ESCRITÓRIOS'];
function* placasRua(cena, chao, remendo) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64 * NOMES.length; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [i, t] of NOMES.entries()) { if (i % 3 === 0) yield; const rua = i < 6; g.fillStyle = rua ? '#1f4f9a' : i < 11 ? '#efece2' : ['#55565c', '#ddd9cf', '#7d766c'][i % 3]; g.fillRect(0, i * 64, 512, 64); g.strokeStyle = rua ? '#fff' : '#3a3f4a'; g.lineWidth = 3; g.strokeRect(5, i * 64 + 5, 502, 54); g.fillStyle = rua || i >= 11 && i % 3 !== 1 ? '#fff' : '#22283a'; g.font = '700 36px "Barlow Semi Condensed","Arial Narrow",sans-serif'; g.fillText(t, 256, i * 64 + 34, 488); }
  const P2 = [], U = [], X = [], quad = (x, y, z, a, l, h, i) => { const ux = Math.cos(a) * l / 2, uy = Math.sin(a) * l / 2, n = P2.length / 3, v1 = 1 - i / NOMES.length, v0 = 1 - (i + 1) / NOMES.length; for (const [s, t, u, v] of [[-1, 0, 0, v0], [1, 0, 1, v0], [1, 1, 1, v1], [-1, 1, 0, v1]]) { P2.push(x + s * ux, z + t * h, -(y + s * uy)); U.push(u, v); } X.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const O = new Obra(0, 0, 0, 0), poste = (px, py, i) => {
    const [x, y] = foraParede(...foraAvenida(...beira(px, py), .7)), z = chao(x, y); let d = 1e9, a = 0; for (const [, p] of PISTAS) for (let k = 1; k < p.length; k++) { const e = dSeg(x, y, p[k - 1], p[k]); if (e < d) { d = e; a = Math.atan2(p[k][1] - p[k - 1][1], p[k][0] - p[k - 1][0]); } }
    O.tronco(x, y, .05, .05, z - .3, z + 3.15, 6, [110, 114, 120], METAL); const nx = Math.sin(a) * .06, ny = -Math.cos(a) * .06; quad(x + nx, y + ny, z + 2.75, a, 2, .34, i); quad(x - nx, y - ny, z + 2.75, a + Math.PI, 2, .34, i); POSTES.push([x, y, a]);
  };
  // Alameda, São João (praça e adro), Santos Dumont, Carlos Gomes (2), Oscar Barcelos, Dom Bosco, São João (norte)
  for (const [x, y, i] of [[713.7, -942.9, 0], [729.7, -922.9, 0], [729, -961, 1], [758.5, -983, 3], [735.9, -1006.7, 2], [668.5, -1066.5, 2], [771, -1000, 5], [664.7, -801.7, 4], [655, -817, 1]]) { yield; poste(x, y, i); }
  // letreiros nas fachadas: x, y, altura acima do chão, direção, comprimento, nome
  for (const [x, y, h, a, l, i] of [[...naSal(-56.72, -1.7), 4.9, .453 - Math.PI / 2, 8.4, 6], [826.05, -866.86, 3.5, .453, 7, 7], [687.72, -905.94, 4.5, 2.034, 7, 8], [809.55, -1048, 3.6, .2 + Math.PI, 6.5, 9], [855.5, -929.7, 2.85, .474 - Math.PI / 2, 5, 10]]) { const nx = Math.sin(a) * .08, ny = -Math.cos(a) * .08; quad(x + nx, y + ny, chao(x, y) + h, a, l, l / 8, i); }
  // um letreiro por frente de rua dos contornos novos
  yield; let t2 = 0, n2 = 0; for (const p of predios()) { if (!/^[AB]\d/.test(p.id) || p.base === undefined) continue; if (++n2 % 6 === 0) yield; p.r.forEach((a, i) => { const b = p.r[(i + 1) % p.r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 7) return; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, x = (a[0] + b[0]) / 2 + uy * .13, y = (a[1] + b[1]) / 2 - ux * .13; if (!naPista(x + uy * 2.4, y - ux * 2.4, 1.6)) return; quad(x, y, Math.min(p.topo - .7, Math.max(p.base + 3, chao(x, y) + 2.9) + .16), Math.atan2(uy, ux), 4.2, .52, 11 + t2++ % 6); }); }
  yield; cena.add(O.malha(remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'quadras-fosco', {}, { vCab: 'attribute vec4 aCor; varying vec3 vCorM; flat varying float vMat;', vPos: 'vCorM = aCor.rgb / 255.; vMat = aCor.a;', fCab: 'varying vec3 vCorM; flat varying float vMat;', fCor: 'diffuseColor.rgb = pow(vCorM, vec3(2.2));' }))); yield;
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P2), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); ge.setIndex(X); ge.computeVertexNormals();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(ge, remendo(new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'placa', {}, { fCor: '#include <map_fragment>', fLuz: 'outgoingLight += diffuseColor.rgb * .30 * (1. - smoothstep(.35, .8, max(outgoingLight.r, outgoingLight.g)));' })); m.receiveShadow = true; m.userData.miudo = 1; cena.add(m);
}

export function* vidaQuadras({ cena, chao, remendo, topoPredio }) {
  POSTES.length = 0; yield* placasRua(cena, chao, remendo); yield;
  // pessoas genéricas andando nas calçadas e no adro: [de, até]
  const TR = [];
  for (const [ri, lado, de, ate, n] of [[0, -1, 20, 110, 5], [0, 1, 75, 115, 2], [3, -1, 165, 300, 7], [3, 1, 240, 300, 4], [4, -1, 10, 90, 5], [4, 1, 45, 95, 3], [5, -1, 15, 70, 3], [8, 1, 115, 180, 2]]) {
    const [w, p] = RUAS[ri]; let ac = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, d0 = Math.max(0, de - ac), d1 = Math.min(l, ate - ac); ac += l;
      if (d1 - d0 < 9) continue; const P3 = d => [a[0] + ux * d - uy * lado * (w / 2 + .75), a[1] + uy * d + ux * lado * (w / 2 + .75)], q = Math.max(1, Math.round(n * (d1 - d0) / (ate - de))); for (let k = 0; k < q; k++) TR.push([P3(d0), P3(d1)]); } }
  TR.length = Math.min(TR.length, 30);
  TR.push([[701, -874], [713, -892]], [[709, -880], [719, -873]], [[712, -900], [722, -913]], [naSal(-58, -8), naSal(-68, 4)], [naSal(-20, -2), naSal(30, -18)], [naSal(0, 2), naSal(40, -3)], [[861, -924.5], [915, -898]], [[870, -917.5], [900, -902.5]]);
  { const livre = (x, y) => !naPista(x, y, .2) && [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]].every(([s, t]) => topoPredio(x + s, y + t) < chao(x + s, y + t) + .4), boas = [];
    for (const par of TR) { const [a, b] = foraCaminho(...par, .7); yield; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / .5), P4 = i => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]; let ini = -1, m = [0, -1]; for (let i = 0; i <= n + 1; i++) { if (i % 24 === 23) yield; if (i <= n && livre(...P4(i))) { if (ini < 0) ini = i; } else if (ini >= 0) { if (i - 1 - ini > m[1] - m[0]) m = [ini, i - 1]; ini = -1; } } if ((m[1] - m[0]) * L / n >= 5) boas.push([P4(m[0]), P4(m[1])]); }
    for (let i = 0, n = boas.length; n && boas.length < 38; i++) boas.push(boas[i % n]); TR.length = 0; TR.push(...boas); window.quadrasRotas = boas; window.quadrasPostes = POSTES; }
  const ROUPA = [[182, 52, 48], [46, 92, 158], [56, 120, 84], [222, 176, 60], [230, 230, 226], [50, 52, 60], [150, 76, 140], [214, 122, 60]], PELE = [[232, 190, 156], [196, 142, 104], [134, 92, 66], [244, 208, 178]], CAB = [[40, 30, 24], [92, 62, 40], [180, 140, 80], [150, 150, 146], [24, 22, 22]];
  let s = 977; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647), O = new Obra(0, 0, 0, 0), G = [];
  for (const [a, b] of TR) {
    const Q = new Obra(0, 0, 0, 0), c = ROUPA[rn() * ROUPA.length | 0], pe = PELE[rn() * 4 | 0], h = .9 + rn() * .16, pernas = [];
    for (const l of [-1, 1]) { const i0 = Q.p.length / 3; Q.caixa(-.07, .07, l * .1 - .07, l * .1 + .07, 0, .82, [52, 56, 74]); pernas.push([i0, Q.p.length / 3, l]); }
    Q.frusto([-.11, .11, -.18, .18], .8, [-.12, .12, -.23, .23], 1.45, c); for (const l of [-1, 1]) Q.caixa(-.05, .05, l * .27 - .045, l * .27 + .045, .82, 1.42, c);
    Q.tronco(0, 0, .09, .11, 1.48, 1.62, 6, pe); Q.tronco(0, 0, .11, .11, 1.62, 1.7, 6, pe); Q.tronco(0, 0, .12, .03, 1.68, 1.8, 6, CAB[rn() * CAB.length | 0]);
    yield; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); G.push({ a, b, l, h, i0: O.p.length / 3, loc: Float32Array.from(Q.p), pernas, t: rn() * l * 2, v: .8 + rn() * .6 }); O.junta(Q);
  }
  const m = O.malha(remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'quadras-fosco', {}, { vCab: 'attribute vec4 aCor; varying vec3 vCorM; flat varying float vMat;', vPos: 'vCorM = aCor.rgb / 255.; vMat = aCor.a;', fCab: 'varying vec3 vCorM; flat varying float vMat;', fCor: 'diffuseColor.rgb = pow(vCorM, vec3(2.2));' }));
  m.castShadow = false; m.frustumCulled = false; m.userData.miudo = 1; cena.add(m);
  const at = m.geometry.attributes.position, nat = m.geometry.attributes.normal, V = at.array, N0 = nat.array.slice();
  at.setUsage(THREE.DynamicDrawUsage); nat.setUsage(THREE.DynamicDrawUsage);   // reenviados a cada quadro pelas pessoas
  // Obra guarda (leste, altura, -norte): no referencial da pessoa x local = V[0] e y local = -V[2]
  const move = (q, dt) => {
    q.t = (q.t + q.v * dt) % (2 * q.l); const ida = q.t < q.l, d = ida ? q.t : 2 * q.l - q.t, ux = (q.b[0] - q.a[0]) / q.l * (ida ? 1 : -1), uy = (q.b[1] - q.a[1]) / q.l * (ida ? 1 : -1), x = q.a[0] + (q.b[0] - q.a[0]) * d / q.l, y = q.a[1] + (q.b[1] - q.a[1]) * d / q.l, z = chao(x, y), fase = q.t * 4.2, n = q.loc.length / 3;
    for (let i = 0; i < n; i++) { let lx = q.loc[i * 3]; const lh = q.loc[i * 3 + 1], ly = -q.loc[i * 3 + 2], j = (q.i0 + i) * 3; for (const [p0, p1, lado] of q.pernas) if (i >= p0 && i < p1) lx += lado * Math.sin(fase) * .32 * (.82 - lh) / .82;
      const wx = x + lx * ux - ly * uy, wy = y + lx * uy + ly * ux; V[j] = wx; V[j + 1] = z + lh * q.h + .05; V[j + 2] = -wy;
      const k = (q.i0 + i) * 4, nx = N0[k], nz = -N0[k + 2]; nat.array[k] = nx * ux - nz * uy; nat.array[k + 2] = -(nx * uy + nz * ux); }
  };
  for (const q of G) move(q, 0); at.needsUpdate = nat.needsUpdate = true;
  window.quadrasPessoas = G.length;
  return { passo(dt, x, y) { if (Math.hypot(x - 760, y + 930) > 320) return; let mudou = false; for (const q of G) if (Math.hypot(x - q.a[0], y - q.a[1]) < 150) { move(q, Math.min(dt, .1)); mudou = true; } if (mudou) at.needsUpdate = nat.needsUpdate = true; } };
}
