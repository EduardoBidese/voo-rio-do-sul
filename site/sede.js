// Entorno da Unidade Sede: casas, galpões, passarela coberta, quadras, campo, painéis solares, cercas e mata. Posições medidas na ortofoto pública; paredes e janelas são aproximadas.
import { Obra, BARRO, VIDRO, METAL, TELHA, SOLAR, TINTA } from './marcos.js';
import { carro, tubo } from './centro.js';

const FER = [142, 84, 66], LAR = [206, 108, 62], SAL = [222, 170, 124], CZ = [168, 170, 168], ALV = [232, 232, 226], MAR = [122, 82, 66], CR = [228, 220, 200], BRA = [236, 234, 227], AMR = [226, 208, 164], VD = [198, 210, 190];
// x, y, ângulo, comprimento, largura, pé-direito, cumeeira, águas (2, 4, 0 = chapa plana), telhado, parede, tipo (c casa, g galpão, b baia aberta)
const CASAS = [
  [-869.5, 2627.5, -.7, 48, 22, 7, 3.2, 2, SAL, CR, 'c'], [-1012.5, 2503.6, -1.85, 25.8, 11.4, 5.2, 2.6, 2, MAR, BRA, 'g'], [-998.1, 2499.5, -1.86, 25.7, 17.3, 5, .1, 0, LAR, BRA, 'o'], [-1034.5, 2499.8, -.24, 11.5, 7.2, 3, 1.7, 2, LAR, BRA, 'c'],
  [-1117, 2496, .23, 9.6, 9.6, 5.6, 2, 4, LAR, BRA, 'c'], [-1095.4, 2501, .22, 9.6, 9.6, 5.6, 2, 4, LAR, BRA, 'c'], [-1077, 2508.6, -.75, 10.6, 10.2, 5.6, 2.1, 4, FER, BRA, 'c'], [-908.6, 2510.4, .8, 26.4, 6.8, 3.4, 1.2, 2, SAL, CR, 'g'],
  [-807.4, 2580, 0, 11.6, 5, 3, 1.4, 4, FER, BRA, 'c'], [-785, 2552.6, -.65, 14.6, 8.4, 3.1, 1.9, 2, FER, BRA, 'c'], [-771, 2543.6, -.62, 9, 8.4, 3, 1.8, 4, LAR, AMR, 'c'],
  [-780.9, 2510, -.58, 18.6, 11, 3, 2.5, 4, FER, BRA, 'c'], [-760.6, 2498, -.58, 18.6, 10, 3, 2.4, 4, FER, AMR, 'c'], [-741.7, 2485.4, -.58, 18.6, 10, 3, 2.4, 4, FER, VD, 'c'], [-722.6, 2473, -.6, 18.6, 10, 3, 2.4, 4, FER, BRA, 'c'], [-734.6, 2516.2, -.58, 19, 11, 3, 2.5, 4, FER, CR, 'c'], [-717, 2504.5, -.58, 19, 11, 3, 2.5, 4, FER, BRA, 'c'],
  [-915, 2650.2, -.42, 10.4, 8.1, 3.2, .2, 0, CZ, BRA, 'g'], [-715.6, 2681.7, 0, 15, 14, 3.2, 2.6, 4, FER, CR, 'c'], [-842.4, 2706.1, -.32, 23, 8.6, 3.4, 1.8, 2, MAR, BRA, 'g'],
  [-1279.5, 2760.3, 0, 32, 11, 3, 2.2, 2, MAR, BRA, 'b'], [-1279.2, 2727.5, 0, 32, 10.6, 3, 2.2, 2, FER, BRA, 'b'], [-1231.5, 2761.2, 0, 32, 11, 3, 2.2, 2, LAR, BRA, 'b'], [-1229.6, 2728.6, 0, 32, 10, 3, 2, 2, MAR, BRA, 'b'], [-1236, 2718.6, 0, 13, 7.6, 2.8, .9, 2, LAR, BRA, 'c'], [-1305.5, 2709, -.22, 47, 10, 3, 2, 2, MAR, BRA, 'b'], [-1322.3, 2733.6, 0, 32, 11, 3, 2.2, 2, MAR, BRA, 'b'], [-1318.8, 2762.7, 0, 31, 11, 3, 2.2, 2, MAR, BRA, 'b'],
  [-1191.4, 2765.6, -.9, 15, 11.4, 3.2, 2, 2, LAR, BRA, 'c'], [-1270.4, 2413.1, -.4, 8.2, 7.2, 3, 1.6, 4, LAR, BRA, 'c'], [-1194.6, 2437, -1.4, 22, 16, 4, 2.7, 2, MAR, BRA, 'g'],
  [-1019.6, 2310.6, .36, 48, 14, 5, 2.6, 2, CZ, BRA, 'g'], [-974.7, 2293.9, -1.27, 19.9, 9.6, 4.4, .9, 2, ALV, BRA, 'g'], [-933.4, 2267, .22, 14, 9, 4, .9, 2, ALV, BRA, 'g'], [-947, 2262.4, .26, 12, 8, 3.2, .7, 2, CZ, BRA, 'g'],
  [-965.6, 2360, -.28, 14.6, 16, 4.8, 2.4, 4, LAR, CR, 'c'], [-952.8, 2357.8, -.28, 8.6, 7, 3, 1, 2, LAR, CR, 'c'], [-970.5, 2346, -.24, 21, 6, 2.9, .5, 2, CZ, BRA, 'g'], [-1058, 2400.4, .55, 8, 6.6, 2.9, 1.3, 2, CZ, BRA, 'c']];
const PASS = [[[-1088, 2824], [-1078, 2817], [-1052, 2794]], [[-1044, 2786], [-1032, 2777], [-1024, 2764], [-1017, 2752]], [[-1030, 2771.5], [-1040, 2765]], [[-1008, 2738], [-1002.6, 2726], [-994.6, 2703], [-991, 2692], [-993, 2679], [-1002, 2658], [-1018, 2633], [-1023.6, 2618], [-1025, 2600], [-1023.2, 2562], [-1025, 2552], [-1038, 2534], [-1050, 2520.6], [-1063, 2507]]], COB = [[-802, 2576.6], [-797, 2566.5], [-787.5, 2558.4]];
const CAMPO = [-1291.6, 2306.8, Math.atan2(47.5, 23.5), 52.6, 33], SOL = [[-1073.5, 2421], [-1069.7, 2426.6], [-1066.6, 2432.3]], CAMPINHO = [[-1134, 2709], [-1108, 2676], [-1085, 2696], [-1111, 2729]], QUADRAS = [[-1238.4, 2372, -.28, 30, 16.5, 1], [-1262, 2381.4, 1.27, 20, 10.4, 0], [-1240.8, 2419.7, -1.36, 19.8, 9.6, 0]];
const VAGAS = [[-897, 2524], [-840, 2577]];      // faixa de vagas ao longo da via de acesso
const den = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
const rel = (x, y, [a, b, t]) => { const c = Math.cos(t), s = Math.sin(t), u = x - a, v = y - b; return [u * c + v * s, -u * s + v * c]; }, noRet = (x, y, r, m) => { const [u, v] = rel(x, y, r); return Math.abs(u) < r[3] / 2 + m && Math.abs(v) < r[4] / 2 + m; };
const ate = (L, x, y) => { let d = 1e9; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], ux = L[i][0] - a, uy = L[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy))); d = Math.min(d, Math.hypot(x - a - ux * t, y - b - uy * t)); } return d; };

/** região em que as casas genéricas dão lugar às daqui */
export const naSede = (x, y) => x > -1340 && x < -690 && y > 2245 && y < 2872;
export const livreSede = (x, y) => naSede(x, y) && (CASAS.some(r => noRet(x, y, r, 3)) || PASS.some(p => ate(p, x, y) < 3.4) || ate(VAGAS, x, y) < 9 || noRet(x, y, CAMPO, 3) || QUADRAS.some(q => noRet(x, y, q, 2.5)) || den(CAMPINHO, x, y) || SOL.some(([a, b]) => noRet(x, y, [a, b, -.06, 46, 6], 4)));

export function pintaSede(g, nome) {
  g.save(); g.lineCap = 'butt'; g.lineJoin = 'miter';
  if (nome === 'sede') {
    const [a, b] = VAGAS, L = Math.hypot(b[0] - a[0], b[1] - a[1]); g.translate(...a); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.fillStyle = '#9b968a'; g.fillRect(0, -11.6, L, 9.4); g.strokeStyle = '#ecebe4'; g.lineWidth = .14; g.beginPath(); for (let i = 1.5; i < L - 3; i += 3) { g.moveTo(i, -3.2); g.lineTo(i + 2.6, -8.4); } g.stroke();
  } else {
    const [x, y, t, L, W] = CAMPO; g.save(); g.translate(x, y); g.rotate(t); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(96,140,58,.5)' : 'rgba(116,158,72,.5)'; g.fillRect(-L / 2 + i * L / 8, -W / 2, L / 8, W); } g.strokeStyle = 'rgba(244,244,238,.85)'; g.lineWidth = .14; g.strokeRect(-L / 2, -W / 2, L, W); g.beginPath(); g.moveTo(0, -W / 2); g.lineTo(0, W / 2); g.stroke(); g.beginPath(); g.arc(0, 0, 5, 0, 7); g.stroke(); for (const s of [-1, 1]) g.strokeRect(s > 0 ? L / 2 - 8 : -L / 2, -9, 8, 18); g.restore();
    for (const [a, b, r, l, w, gr] of QUADRAS) { g.save(); g.translate(a, b); g.rotate(r); g.fillStyle = gr ? '#8b8a84' : '#94908a'; g.fillRect(-l / 2, -w / 2, l, w); g.strokeStyle = '#e9e7df'; g.lineWidth = .1; g.strokeRect(-l / 2 + 1, -w / 2 + 1, l - 2, w - 2); g.beginPath(); g.moveTo(0, 1 - w / 2); g.lineTo(0, w / 2 - 1); g.stroke(); if (gr) { g.beginPath(); g.arc(0, 0, 2.4, 0, 7); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * (l / 2 - 1), 0, 5, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); } } else for (const s of [-3, 3]) { g.beginPath(); g.moveTo(s, 1 - w / 2); g.lineTo(s, w / 2 - 1); g.stroke(); } g.restore(); }
  }
  g.restore();
}

function casa(O, [, , , L, W, h, cum, ag, ct, cp, tp]) {
  const X = L / 2, Y = W / 2, F = O.faces(-X, X, -Y, Y), JA = [46, 56, 66], QD = [240, 240, 236];
  if (tp === 'b') {                     // baia: mureta, pilares e vão aberto
    O.caixa(-X, X, -Y, Y, -4, .1, [172, 166, 154]); for (const s of [-1, 1]) { O.caixa(-X, X, s > 0 ? Y - .16 : -Y, s > 0 ? Y : .16 - Y, 0, 1.1, cp); for (let x = -X; x <= X + .01; x += L / Math.round(L / 4)) O.caixa(x - .12, x + .12, s * (Y - .1) - .12, s * (Y - .1) + .12, 0, h, cp); O.caixa(s > 0 ? X - .18 : -X, s > 0 ? X : .18 - X, -Y, Y, 0, h, cp); } O.caixa(-X * .5, -X * .5 + .15, -Y, Y, 0, h - .3, cp); O.caixa(X * .4, X * .4 + .15, -Y, Y, 0, h - .3, cp);
  } else {
    O.caixa(-X, X, -Y, Y, -4, h, cp); for (const [w, l] of F) w.caixa(0, l, -4, .4, 0, .05, tp === 'c' ? [176, 160, 140] : [160, 158, 152]);
    F.forEach(([w, l], i) => {
      const porta = i === 1 || i === 3 && L > 20;
      if (tp === 'g' || tp === 'o') { const n = Math.max(1, Math.round(l / 5.2)); for (let k = 0; k < n; k++) { const u = l * (k + .5) / n; if (porta && k % 2 === 0) { w.placa(u - 1.7, u + 1.7, 0, Math.min(3.4, h - .5), .06, [120, 132, 128], METAL); w.caixa(u - 1.85, u + 1.85, Math.min(3.4, h - .5), Math.min(3.4, h - .5) + .14, 0, .12, QD); } else w.fita(u - 1.5, u + 1.5, h - 1.5, h - .6, 1, { cor: JA, quadro: QD, div: 0 }); } return; }
      const n = Math.max(1, Math.round(l / 3.6)), an = h > 5 ? [1, h / 2 + 1] : [1]; for (const z of an) for (let k = 0; k < n; k++) { const u = l * (k + .5) / n; if (porta && z === 1 && k === n >> 1) { w.placa(u - .48, u + .48, .05, 2.15, .06, [106, 66, 42], TINTA); w.caixa(u - .58, u + .58, 2.15, 2.27, 0, .1, QD); w.caixa(u - .8, u + .8, -.4, .06, 0, .9, [170, 164, 152]); } else w.fita(u - .75, u + .75, z, z + 1.15, .75, { cor: JA, quadro: QD, div: 0 }); }
    });
  }
  const mt = ct === CZ || ct === ALV || tp === 'o' ? METAL : TELHA, bei = tp === 'c' ? .7 : .5;
  if (ag === 2) O.aguas2(-X, X, -Y, Y, h, cum, ct, mt, bei, cp); else if (ag === 4) O.aguas4(-X, X, -Y, Y, h, cum, ct, bei, mt);
  else if (tp === 'o') for (let k = 0; k < 4; k++) { const a = -X - .4 + k * (L + .8) / 4, b = a + (L + .8) / 4, m = b - 1.4; O.pol([[a, -Y - .5, h], [m, -Y - .5, h + 1.1], [m, Y + .5, h + 1.1], [a, Y + .5, h]], ct, mt); O.pol([[m, -Y - .5, h + 1.1], [b, -Y - .5, h], [b, Y + .5, h], [m, Y + .5, h + 1.1]], [228, 220, 206], mt); for (const y of [-Y, Y]) O.pol([[a, y, h], [b, y, h], [m, y, h + 1.1]], cp); }
  else O.caixa(-X - .5, X + .5, -Y - .5, Y + .5, h, h + .22, ct, mt);
}

/** entra no montador dos marcos, para usar o mesmo material de telha, vidro e chapa */
export const montaSede = ({ chao, vagasCarros = 1 }) => ({ obra, poe, bate, solta }) => {
  const G = new Obra(0, 0, 0, 0);
  for (const r of CASAS) {
    const [x, y, a, L, W, h, cum, , ct] = r, O = obra(x, y, a); O.z0 = Math.max(O.z0, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => chao(...O.mundo(u * L / 2, v * W / 2)) - .9)); casa(O, r);
    if (ct === SAL && L > 40) { for (const s of [-1, 1]) { O.caixa(-3.6, 3.6, s > 0 ? W / 2 : -W / 2 - 5, s > 0 ? W / 2 + 5 : -W / 2, h - .5, h, r[9]); for (const x2 of [-3.3, 3.3]) O.caixa(x2 - .2, x2 + .2, s * (W / 2 + 4.6) - .2, s * (W / 2 + 4.6) + .2, -4, h - .5, r[9]); O.pol([[-4, s * (W / 2 + 5.5), h], [0, s * (W / 2 + 5.5), h + 1.7], [0, s * 5, h + 1.7], [-4, s * 5, h]], SAL, TELHA); O.pol([[0, s * (W / 2 + 5.5), h + 1.7], [4, s * (W / 2 + 5.5), h], [4, s * 5, h], [0, s * 5, h + 1.7]], SAL, TELHA); O.pol([[-3.6, s * (W / 2 + 5), h], [3.6, s * (W / 2 + 5), h], [0, s * (W / 2 + 5), h + 1.55]], r[9]); } }
    G.junta(O); bate(O, -L / 2 - .4, L / 2 + .4, -W / 2 - .4, W / 2 + .4, h + cum * .8);
  }
  // passarelas cobertas: pilares e telhadinho de duas águas que acompanham o terreno
  const passa = (P, l, ct, mt) => { for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], D = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(D / 4)), ux = (b[0] - a[0]) / D, uy = (b[1] - a[1]) / D; for (let k = 0; k < n; k++) { const p = [a[0] + ux * D * k / n, a[1] + uy * D * k / n], q = [a[0] + ux * D * (k + 1) / n, a[1] + uy * D * (k + 1) / n], zp = chao(...p), zq = chao(...q), V = (c, e, z, f = 0) => [c[0] - uy * e + ux * f, c[1] + ux * e + uy * f, z];
    for (const s of [-1, 1]) { const m = [V(p, s * (l + .4), zp + 2.5, -.1), V(q, s * (l + .4), zq + 2.5, .1), V(q, 0, zq + 3.15, .1), V(p, 0, zp + 3.15, -.1)]; G.pol(s > 0 ? m.reverse() : m, ct, mt); const c = V(p, s * l, 0); G.caixa(c[0] - .09, c[0] + .09, c[1] - .09, c[1] + .09, zp - .6, zp + 2.6, [236, 234, 228]); }
    G.pol([V(p, -l, zp + .1), V(q, -l, zq + .1), V(q, l, zq + .1), V(p, l, zp + .1)], [176, 170, 158]); } } };
  for (const p of PASS) passa(p, 1.25, LAR, TELHA); passa(COB, 1.9, CZ, METAL);
  // painéis solares em três fileiras inclinadas para o norte
  for (const [x, y] of SOL) { const O = obra(x, y, -.06); for (let k = -11; k < 11; k++) { const a = k * 2.04, z = u => chao(...O.mundo(u, 0)) - O.z0, z0 = z(a + 1); O.pol([[a, 1.9, z0 + .7], [a + 2, 1.9, z0 + .7], [a + 2, -1.9, z0 + 2.2], [a, -1.9, z0 + 2.2]].reverse(), [28, 38, 66], SOLAR); O.pol([[a, 1.9, z0 + .66], [a + 2, 1.9, z0 + .66], [a + 2, -1.9, z0 + 2.16], [a, -1.9, z0 + 2.16]], [186, 188, 190]); if (k % 2) for (const [v, h] of [[1.4, .85], [-1.4, 1.95]]) O.caixa(a - .05, a + .05, v - .05, v + .05, z0 - 1, z0 + h, [170, 172, 174]); } G.junta(O); }
  // traves, tabelas, redes, alambrados e cercas
  const vara = (x0, y0, z0, x1, y1, z1, r, c) => tubo(G, [x0, y0, z0], [x1, y1, z1], r, r, c, 4), trave = (x, y, a, l, h) => { const c = Math.cos(a), s = Math.sin(a), P = (u, v, z) => { const X = x + u * c - v * s, Y = y + u * s + v * c; return [X, Y, chao(x, y) + z]; }, T = (p, q, r = .06, k = [244, 244, 240]) => tubo(G, p, q, r, r, k, 5); for (const v of [-l / 2, l / 2]) { T(P(0, v, -.3), P(0, v, h)); T(P(0, v, h), P(1.1, v, h * .9), .03); T(P(1.1, v, h * .9), P(1.8, v, 0), .03); } T(P(0, -l / 2, h), P(0, l / 2, h)); for (let i = 0; i <= 12; i++) { const v = -l / 2 + l * i / 12; T(P(1.1, v, h * .9), P(1.8, v, 0), .012, [226, 228, 226]); } for (const k of [.2, .5, .8]) T(P(1.8 - .7 * k, -l / 2, h * .9 * k), P(1.8 - .7 * k, l / 2, h * .9 * k), .012, [226, 228, 226]); };
  { const [x, y, t, L] = CAMPO, c = Math.cos(t), s = Math.sin(t); for (const e of [-1, 1]) trave(x + e * c * L / 2, y + e * s * L / 2, t + (e > 0 ? 0 : Math.PI), 6.4, 2.3); }
  trave(-1121, 2692.5, Math.atan2(-22, -28), 4, 2); trave(-1098, 2712.5, Math.atan2(22, 28), 4, 2);
  const cerca = (P, h, passo, fios, c, fecha) => { const Q = fecha ? [...P, P[0]] : P; for (let i = 1; i < Q.length; i++) { const [a, b] = [Q[i - 1], Q[i]], D = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(D / passo)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, X = a[0] + (b[0] - a[0]) * (k + 1) / n, Y = a[1] + (b[1] - a[1]) * (k + 1) / n, z = chao(x, y), Z = chao(X, Y); vara(x, y, z - .4, x, y, z + h, .06, c); for (let f = 1; f <= fios; f++) vara(x, y, z + h * f / fios - .05, X, Y, Z + h * f / fios - .05, .014, [168, 170, 168]); } } };
  cerca(CAMPINHO, 3.6, 5, 6, [176, 180, 180], 1); for (const [a, b, r, l, w] of QUADRAS) { const c = Math.cos(r), s = Math.sin(r), P = (u, v) => [a + u * c - v * s, b + u * s + v * c]; cerca([P(-l / 2 - 1.4, -w / 2 - 1.4), P(l / 2 + 1.4, -w / 2 - 1.4), P(l / 2 + 1.4, w / 2 + 1.4), P(-l / 2 - 1.4, w / 2 + 1.4)], 3, 5.5, 5, [176, 180, 180], 1); }
  cerca([[-1297, 2752], [-1264, 2752], [-1264, 2735], [-1297, 2735]], 1.3, 3.3, 3, [150, 128, 102], 1); cerca([[-1249, 2753], [-1216, 2753], [-1216, 2736], [-1249, 2736]], 1.3, 3.3, 3, [150, 128, 102], 1); cerca([[-1250, 2341], [-1262, 2318], [-1272, 2296], [-1284, 2268], [-1290, 2252]], 1.3, 3.5, 3, [150, 128, 102]); cerca([[-986, 2462], [-985, 2440], [-984, 2400], [-986, 2376]], 1.3, 3.5, 3, [150, 128, 102]);
  { const [a, b, r, l] = QUADRAS[0], c = Math.cos(r), s = Math.sin(r); for (const e of [-1, 1]) { const x = a + e * c * (l / 2 - .3), y = b + e * s * (l / 2 - .3), z = chao(x, y); vara(x, y, z - .4, x, y, z + 3.2, .08, [90, 96, 104]); const B = new Obra(x - e * c * .8, y - e * s * .8, r, z); B.caixa(-.03, .03, -.9, .9, 2.7, 3.75, [242, 242, 238]); G.junta(B); vara(x, y, z + 3.1, x - e * c * .8, y - e * s * .8, z + 3.1, .05, [90, 96, 104]); for (let i = 0; i < 10; i++) { const t = i * .628, u = t + .628, X = x - e * c * 1.1, Y = y - e * s * 1.1; vara(X + .23 * Math.cos(t), Y + .23 * Math.sin(t), z + 3.05, X + .23 * Math.cos(u), Y + .23 * Math.sin(u), z + 3.05, .02, [214, 88, 36]); } } }
  for (const [a, b, r, , w] of QUADRAS.slice(1)) { const s = Math.sin(r), c = Math.cos(r), p = [a + s * w / 2, b - c * w / 2], q = [a - s * w / 2, b + c * w / 2], z = chao(a, b); for (const e of [p, q]) vara(...e, z - .3, ...e, z + 2.5, .05, [90, 96, 104]); for (const h of [1.5, 1.75, 2, 2.4]) vara(...p, z + h, ...q, z + h, h > 2.3 ? .03 : .012, [238, 238, 234]); }
  // madeira empilhada no pátio da Agroecologia
  for (let i = 0; i < 5; i++) { const O = obra(-1226 + i * 4.2, 2436 - i * 5.4, -1.36); for (let k = 0; k < 4; k++) for (let j = 0; j < 5 - k; j++) O.par(-2.2, -.9 + j * .45 + k * .22, 1, 0).caixa(0, 4.4, k * .36, k * .36 + .34, -.17, .17, [168 - k * 8, 134 - k * 6, 92]); G.junta(O); }
  // carros: vagas inclinadas, pátio sul e fundos do bloco
  let s = 5; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647), cor = () => [[236, 238, 240], [34, 36, 40], [150, 154, 158], [168, 32, 34], [34, 66, 120], [214, 214, 208]][rn() * 6 | 0], C = new Obra(0, 0, 0, 0), para = (x, y, a) => carro(C, x, y, a, chao(x, y) + .04, 0, { tipo: rn() * 3 | 0, cor: cor() });
  if (vagasCarros) { const [a, b] = VAGAS, L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), sn = Math.sin(t); for (let i = 4.3; i < L - 5; i += 3) if (rn() < .62) para(a[0] + i * c + 5.8 * sn, a[1] + i * sn - 5.8 * c, t - 1.107);
    for (let x = -978; x < -940; x += 2.9) if (rn() < .6) para(x, 2508.5, Math.PI / 2 * (rn() < .5 ? 1 : -1)); for (let x = -977; x < -956; x += 2.8) if (rn() < .75) para(x, 2530.6, Math.PI / 2); }
  G.junta(C); poe(G); solta(); window.sede3d = { tri: G.p.length / 9 };
};
/** mata: pontos tirados da ortofoto (dados/mata_sede.json: x, y, altura, raio, cor) */
export const arvoresSede = L => L.filter(([x, y]) => !livreSede(x, y));
