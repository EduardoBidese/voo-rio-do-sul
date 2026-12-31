// Mercados: o Mercado Público (chamado pela z03) e os supermercados grandes, desenhados sobre o contorno que já existe.
// Volume, telhado, vidraças e estacionamento vêm de fotos públicas (prefeitura, notícias, instaladora de painéis), só olhadas: nada delas está aqui.
// Sem logotipo, nome de loja nem cores de marca: letreiros genéricos. Carros, bancos e alturas são estimados.
// Também é um módulo de zona próprio, só para o atacarejo da BR-470, que o levantamento deixava como galpão genérico.
import * as THREE from './vendor/three.min.js';
import { Obra, VIDRO, METAL, PISO, TINTA } from './marcos.js';
import { carro } from './centro.js';

const BR = [236, 236, 232], ESC = [34, 38, 44], MAD = [112, 72, 44], VID = [96, 122, 140], ASF = [92, 92, 94];
// letras de 5 x 7, uma linha por número (bit 4 = esquerda)
const LETRAS = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14] };
// P(u, v) dá o ponto 3D; o texto fica centrado em u = 0, da linha v = 0 até v = h
function escreve(G, P, t, h, cor = BR) {
  const e = h / 7, larg = t.length * 6 * e - e; let u = -larg / 2;
  for (const c of t) {
    const l = LETRAS[c === 'Ú' ? 'U' : c];
    if (l) l.forEach((bits, j) => { for (let i = 0; i < 5; i++) { if (!(bits & 16 >> i)) continue; let f = i; while (f < 4 && bits & 16 >> (f + 1)) f++; const v1 = h - j * e, v0 = v1 - e; G.pol([P(u + i * e, v0), P(u + (f + 1) * e, v0), P(u + (f + 1) * e, v1), P(u + i * e, v1)], cor); i = f; } });
    if (c === 'Ú') G.pol([P(u + 2 * e, h + .4 * e), P(u + 3 * e, h + .4 * e), P(u + 4 * e, h + 1.6 * e), P(u + 3 * e, h + 1.6 * e)], cor);
    u += 6 * e;
  }
}
const naParede = (G, w, uc, z, t, h, d, cor) => escreve(G, (u, v) => w.p(uc + u, z + v, d), t, h, cor);
// a parede de cada lado de um contorno anti-horário (d positivo = para fora)
const lados = (G, r) => r.map((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { w: G.par(a[0], a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L), L, a, b }; });
const teto = (G, r, z, cor) => {                  // o contorno pode ser côncavo: triângulos, todos com a face para cima
  for (const t of THREE.ShapeUtils.triangulateShape(r.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    const [a, b, c] = t.map(i => r[i]), q = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [a, c, b];
    G.pol(q.map(([x, y]) => [x, y, z]), cor, METAL);
  }
};
// nervuras da telha metálica: linhas na direção do lado i, cortadas no contorno
function nervuras(G, r, z, i, passo, cor) {
  const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const q = r.map(([x, y]) => [(x - a[0]) * ux + (y - a[1]) * uy, (y - a[1]) * ux - (x - a[0]) * uy]);
  const v1 = Math.max(...q.map(p => p[1])), volta = (u, v) => [a[0] + u * ux - v * uy, a[1] + u * uy + v * ux, z];
  for (let v = Math.min(...q.map(p => p[1])) + passo / 2; v < v1; v += passo) {
    const X = [];
    q.forEach((p, k) => { const s = q[(k + 1) % q.length]; if ((p[1] > v) !== (s[1] > v)) X.push(p[0] + (v - p[1]) / (s[1] - p[1]) * (s[0] - p[0])); });
    X.sort((m, n) => m - n);
    for (let k = 0; k + 1 < X.length; k += 2) G.pol([volta(X[k], v - .12), volta(X[k + 1], v - .12), volta(X[k + 1], v + .12), volta(X[k], v + .12)], cor);
  }
}
// vidraça com montantes
function vidraca(w, u0, u1, z0, z1, du = 2.2, dz = 2.4, d = .12, quadro = BR) {
  w.placa(u0, u1, z0, z1, d, VID, VIDRO);
  const n = Math.max(1, Math.round((u1 - u0) / du)), m = Math.max(1, Math.round((z1 - z0) / dz));
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; w.placa(u - .06, u + .06, z0, z1, d + .03, quadro); }
  for (let j = 0; j <= m; j++) { const z = z0 + (z1 - z0) * j / m; w.placa(u0, u1, z - .06, z + .06, d + .04, quadro); }
}
function banco(G, x, y, ang, z) {
  const O = new Obra(x, y, ang, z);
  O.caixa(-.8, .8, -.25, .25, .4, .5, [168, 112, 62]); O.caixa(-.8, .8, .2, .28, .55, .95, [168, 112, 62]);
  for (const u of [-.65, .65]) O.caixa(u - .06, u + .06, -.25, .28, 0, .42, ESC);
  G.junta(O);
}

// ---------- Mercado Público: galpão de duas águas verde, oitões de madeira, bloco aparente e pérgola na entrada leste ----------
export const CONTORNO_MP = [[97.8, -309.8], [123, -309.8], [123, -297], [97.8, -297]];   // medido na ortofoto de 2022 da Prefeitura
export function mercadoPublico(G, chao, bateP) {
  const [x0, y0] = CONTORNO_MP[0], [x1, y1] = CONTORNO_MP[2], ym = (y0 + y1) / 2, base = chao((x0 + x1) / 2, ym) + .1, H = base + 3.8, T = H + 3.4;
  const BLOCO = [176, 174, 167], PAINEL = [98, 98, 100], TABUA = [134, 80, 46], PRETO = [44, 38, 36], VERDE = [44, 134, 72], VERDE2 = [34, 112, 60], PRATA = [190, 194, 196];
  const [S, L, N, O] = lados(G, CONTORNO_MP), zz = base - 1.5;
  const ripas = (w, C, z0, z1) => { for (let u = .4; u < C; u += .4) w.placa(u - .02, u + .02, z0, z1, .06, [92, 54, 30]); };
  const fiadas = (w, C, z1) => { for (let z = base + .4; z < z1; z += .4) w.placa(0, C, z - .012, z + .012, .015, [146, 144, 138]); };
  const pilares = (w, C, n, alto) => { for (let i = 0; i <= n; i++) w.caixa(i * C / n - .13, i * C / n + .13, zz, alto, 0, .2, MAD); };
  // sul (para o estacionamento): painéis cinza entre os pilares
  S.w.placa(0, S.L, zz, H, 0, PAINEL);
  for (let u = S.L / 8; u < S.L - 1; u += S.L / 8) S.w.placa(u - 1.4, u - .1, base, base + 2.9, .03, [84, 84, 88]);
  S.w.placa(S.L - 5.6, S.L - 2.4, base + 1.4, base + 2.9, .08, BR); S.w.placa(S.L - 7.4, S.L - 6.9, base + 1.9, base + 2.4, .08, [180, 44, 36]);
  pilares(S.w, S.L, 8, H);
  // norte: bloco embaixo, tábuas em cima
  N.w.placa(0, N.L, zz, base + 2.4, 0, BLOCO); fiadas(N.w, N.L, base + 2.4); N.w.placa(0, N.L, base + 2.4, H, .03, TABUA); ripas(N.w, N.L, base + 2.4, H); pilares(N.w, N.L, 8, H);
  // oitões: bloco, tábuas e chapas escuras até a cumeeira
  for (const [{ w, L: C }, leste] of [[L, true], [O, false]]) {
    w.placa(0, C, zz, base + 2.7, 0, BLOCO); fiadas(w, C, base + 2.7);
    w.placa(0, C, base + 2.7, H + .5, .04, TABUA); ripas(w, C, base + 2.7, H + .5);
    w.o.pol([w.p(0, H, .01), w.p(C, H, .01), w.p(C / 2, T, .01)], PRETO);
    pilares(w, C, 4, H + .4);
    if (leste) { w.placa(C / 2 - 2, C / 2 + 2, base, base + 2.8, .07, ESC); w.placa(C / 2 - 2, C / 2 - 1.4, base, base + 2.6, .09, [40, 66, 150]); w.placa(1, 1.5, base + 1.7, base + 2.2, .08, [180, 44, 36]); }
    else for (const u of [1, 4.6, 8.4]) { vidraca(w, u, u + 3, base + 2, base + 3.2, 3, 1.2, .1); for (let v = u + .25; v < u + 3; v += .25) w.placa(v - .02, v + .02, base + 2, base + 3.2, .15, BR); }
  }
  // duas águas verdes com beiral, forro prateado, nervuras e caibros
  const a = x0 - 1.4, b = x1 + 1.4, k = 3.4 / (ym - y0), B = 1.5, ze = H - B * k;
  for (const [ye, s] of [[y0 - B, 1], [y1 + B, -1]]) {
    const P = (x, f, dz = 0) => [x, ye + (ym - ye) * f, ze + (T - ze) * f + dz];
    const face = (q, cor, m, cima) => G.pol(cima === (s > 0) ? q : q.slice().reverse(), cor, m);
    face([P(a, 0, .1), P(b, 0, .1), P(b, 1, .1), P(a, 1, .1)], VERDE, METAL, true);
    face([P(a, 0, .04), P(b, 0, .04), P(b, 1, .04), P(a, 1, .04)], PRATA, METAL, false);
    for (let x = a + .5; x < b; x += .75) face([P(x, 0, .13), P(x + .14, 0, .13), P(x + .14, 1, .13), P(x, 1, .13)], VERDE2, METAL, true);
    for (let x = x0; x <= x1 + .1; x += (x1 - x0) / 8) face([P(x - .09, 0, -.08), P(x + .09, 0, -.08), P(x + .09, .3, -.08), P(x - .09, .3, -.08)], MAD, TINTA, false);
  }
  // lanternim junto à cumeeira, do lado sul
  { const c = x1 - 4.5, ya = ym - 1.5, za = T - 1.5 * k + .1, zt = T + .55;
    G.pol([[a, ya, zt - .35], [c, ya, zt - .35], [c, ym, zt], [a, ym, zt]], [120, 186, 128], METAL); G.pol([[a, ya, za], [c, ya, za], [c, ya, zt - .35], [a, ya, zt - .35]], [72, 140, 88], METAL); G.pol([[c, ya, za], [c, ym, T], [c, ym, zt], [c, ya, zt - .35]], [72, 140, 88]); }
  // nome pintado na água sul
  { const ye = y0 - B, comp = Math.hypot(ym - ye, T - ze), P = (u, v) => { const f = (1.1 + v) / comp; return [(x0 + x1) / 2 + u, ye + (ym - ye) * f, ze + (T - ze) * f + .17]; }; escreve(G, P, 'MERCADO PÚBLICO', 1.55); }
  // pérgola de telha translúcida na entrada leste
  { const ya = y0 + 2.2, yb = y1 - 3.6, xf = x1 + 4.2, z0 = base + 3.7, z1 = base + 3.15;
    for (const y of [ya + .3, yb - .3]) for (const x of [xf - .4, x1 + .4]) { G.tronco(x, y, .15, .15, base - .6, x > x1 + 1 ? z1 : z0, 7, MAD); bateP([[x - .2, y - .2], [x + .2, y - .2], [x + .2, y + .2], [x - .2, y + .2]], base + 3.3); }
    const q = [[x1, ya, z0 + .14], [xf, ya, z1 + .14], [xf, yb, z1 + .14], [x1, yb, z0 + .14]];
    G.pol(q, [212, 220, 224], METAL); G.pol(q.slice().reverse(), [196, 204, 208]);
    for (let y = ya; y <= yb + .01; y += (yb - ya) / 6) { G.pol([[x1, y - .08, z0 + .17], [xf, y - .08, z1 + .17], [xf, y + .08, z1 + .17], [x1, y + .08, z0 + .17]], MAD); G.pol([[x1, y + .08, z0], [xf, y + .08, z1], [xf, y - .08, z1], [x1, y - .08, z0]], MAD); }
    for (const [x, z] of [[x1 + .4, z0], [xf - .4, z1]]) G.caixa(x - .09, x + .09, ya, yb, z - .12, z + .06, MAD); }
  // bancos e placa de cardápio
  for (const [x, y, g] of [[x0 + 5, y0 - .9, 0], [x0 + 19, y0 - .9, 0], [x1 + 6.2, ym - 1, Math.PI / 2], [x1 + 6.2, ym + 2, Math.PI / 2]]) banco(G, x, y, g, chao(x, y) + .08);
  { const O2 = new Obra(x1 + 3.4, y1 - 2.4, .5, base); O2.caixa(-.04, .04, -.5, .5, .2, 1.4, MAD); O2.caixa(.04, .07, -.4, .4, .45, 1.3, [52, 60, 56]); G.junta(O2); }
  return T + .6;
}

// ---------- atacarejo da BR-470: galpão de chapa clara, marquise em pilares, faixa na platibanda e pátio de estacionamento ----------
const R_BR = [[1871.4, 939.6], [1812, 885.8], [1858, 835.6], [1850.2, 828.4], [1867.2, 809.8], [1934.6, 870.8]];
const PATIOS = [[1, 3, 34, 2, 66], [4, 2, 14, 79, 90]];   // [lado do contorno, de, até (para fora), u0, u1]; o segundo começa depois do laço da via de serviço (que vai até u 78)
const TOTEM = [1853, 807];
const noPatio = (x, y) => PATIOS.some(([i, d0, d1, u0, u1]) => { const a = R_BR[i], b = R_BR[(i + 1) % 6], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, u = (x - a[0]) * ux + (y - a[1]) * uy, d = (x - a[0]) * uy - (y - a[1]) * ux; return u > u0 - 1 && u < u1 + 1 && d > d0 - 3 && d < d1 + 1; });
const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };

export const noContorno = (r, x, y) => dentro(r, x, y);

function* atacarejoBR(G, chao, bateP) {
  const r = R_BR, base = chao(1868, 845) + .2, zz = Math.min(...r.map(q => chao(...q))) - 1.2, H = base + 8.6, PAREDE = [206, 208, 204], FAIXA = [66, 78, 98];
  const R = 4.5;   // recuo sob a marquise, no lado da rodovia
  for (const [i, { w, L }] of lados(G, r).entries()) {
    if (i === 4) {
      w.placa(0, L, zz, base + 5.6, -R, PAREDE); w.placa(0, L, base + 5.6, H, 0, PAREDE);
      w.o.pol([w.p(0, base + 5.6, -R), w.p(L, base + 5.6, -R), w.p(L, base + 5.6, 0), w.p(0, base + 5.6, 0)], [188, 190, 188]);
      w.o.pol([w.p(0, base + .02, -R), w.p(0, base + .02, 0), w.p(L, base + .02, 0), w.p(L, base + .02, -R)], [150, 148, 142], PISO);
      for (let u = .4; u < L; u += (L - .8) / 11) w.caixa(u - .22, u + .22, zz, base + 5.6, -.55, -.12, BR);
      vidraca(w, L * .34, L * .66, base, base + 3.6, 2, 1.8, -R + .1);
      for (const u of [7, 16, L - 18, L - 9]) w.placa(u - 3, u + 3, base + 1.1, base + 3.2, -R + .08, [120, 130, 142]);
    } else {
      w.placa(0, L, zz, H, 0, PAREDE);
      for (let u = 3; u < L - 1; u += 6) w.placa(u - .08, u + .08, base, H - 2.2, .04, [176, 178, 176]);
      if (i === 1) { vidraca(w, L - 20, L - 4, base, base + 3.4, 2, 1.7); w.caixa(L - 22, L - 2, base + 3.7, base + 4, 0, 2.2, [120, 126, 134]); }
    }
    w.caixa(0, L, H, H + .9, -.25, .02, PAREDE);
    if (i === 1 || i === 4) { w.placa(0, L, H - 2, H + .9, .06, FAIXA); naParede(G, w, L * (i === 4 ? .5 : .62), H - 1.45, 'ATACAREJO', 1.6, .12); }
    yield;
  }
  teto(G, r, H + .1, [218, 220, 218]); nervuras(G, r, H + .13, 4, 3.4, [180, 184, 186]);
  for (const [x, y] of [[1848, 880], [1884, 905], [1900, 868]]) G.caixa(x - 1.4, x + 1.4, y - 1, y + 1, H, H + 1.1, [168, 172, 176]);
  yield;
  // pátios: asfalto no relevo, vagas pintadas e carros
  let s = 4711; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const CORES = [[236, 238, 240], [196, 200, 204], [120, 124, 130], [34, 36, 40], [168, 32, 34], [34, 66, 120]];
  for (const [i, d0, d1, u0, u1] of PATIOS) {
    const a = r[i], b = r[(i + 1) % 6], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    const P = (u, d, h) => { const x = a[0] + ux * u + uy * d, y = a[1] + uy * u - ux * d; return [x, y, chao(x, y) + h]; };
    const manta = (ua, ub, da, db, h, cor, m) => G.pol([P(ua, da, h), P(ua, db, h), P(ub, db, h), P(ub, da, h)], cor, m);
    const nu = Math.ceil((u1 - u0) / 4), nd = Math.ceil((d1 - d0) / 4);
    for (let p = 0; p < nu; p++) for (let q = 0; q < nd; q++) manta(u0 + (u1 - u0) * p / nu, u0 + (u1 - u0) * (p + 1) / nu, d0 + (d1 - d0) * q / nd, d0 + (d1 - d0) * (q + 1) / nd, .12, ASF, PISO);
    const filas = d1 > 20 ? [[5, 10], [17, 22], [22.1, 27]] : [[7, 12]];
    for (const [fa, fb] of filas) for (let u = u0 + 2; u < u1 - 3; u += 2.7) {
      manta(u - .06, u + .06, fa, fb, .15, BR, TINTA);
      if (rn() < .34) { const [x, y, z] = P(u + 1.35, (fa + fb) / 2, .14); carro(G, x, y, Math.atan2(-ux, uy) + (rn() < .5 ? Math.PI : 0), z, 0, { tipo: 0, cor: CORES[rn() * CORES.length | 0] }); }
    }
    yield;
  }
  // totem na entrada
  const [tx, ty] = TOTEM, zt = chao(tx, ty), O = new Obra(tx, ty, .73, zt);
  O.caixa(-.35, .35, -.35, .35, -.5, 10, [190, 192, 190]); O.caixa(-3.2, 3.2, -.5, .5, 10, 13.6, FAIXA);
  for (const [w, C] of [[O.par(-3.2, -.5, 1, 0), 6.4], [O.par(3.2, .5, -1, 0), 6.4]]) naParede(O, w, C / 2, 11.4, 'ATACAREJO', .8, .06);
  G.junta(O); bateP([[tx - .6, ty - .6], [tx + .6, ty - .6], [tx + .6, ty + .6], [tx - .6, ty + .6]], zt + 13.6);
  bateP(r, H + 1.2);
}

export const livreMercados = (x, y) => noPatio(x, y) || dentro(R_BR, x, y) || Math.hypot(x - TOTEM[0], y - TOTEM[1]) < 4;
export const semCarroMercados = (x, y) => noPatio(x, y) || dentro(R_BR, x, y);
export function pintaMercados() {}
export const montaMercados = ({ chao }) => function* ({ poe, bateP, solta }) {
  const G = new Obra(0, 0, 0, 0);
  yield* atacarejoBR(G, chao, bateP); poe(G); solta(); yield;
};
export function* vidaMercados() { return { passo() {} }; }

// ---------- os que são desenhados pela zona onde estão ----------
// atacarejo do Fundo Canoas: chapa azul-acinzentada, caixa clara avançando na quina e três panos de vidro
export function atacarejoCanoas(G, r, chao) {
  const base = chao(-160, -138) + .2, zz = Math.min(...r.map(q => chao(...q))) - 1.2, H = base + 12;
  for (const { w, L } of lados(G, r)) {
    w.placa(0, L, zz, base + 3.4, 0, [172, 172, 166]); w.placa(0, L, base + 3.4, H + .7, 0, [90, 106, 130]);
    for (let u = 1; u < L; u += 1.8) w.placa(u - .07, u + .07, base + 3.4, H + .7, .03, [74, 88, 110]);
    w.caixa(0, L, H + .7, H + .95, -.2, .08, [200, 202, 200]);
  }
  teto(G, r, H + .1, [184, 186, 184]); nervuras(G, r, H + .13, 3, 3.8, [152, 156, 158]);
  const [a, b] = r, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, w = G.par(a[0], a[1], ux, uy), CL = [204, 200, 188];
  w.caixa(0, 19, base + 6.2, H + 2.2, -10, .15, CL);
  for (let u = .5; u < 19; u += .9) w.placa(u - .03, u + .03, base + 6.2, H + 2.2, .18, [180, 176, 166]);
  naParede(G, w, 9.5, base + 8.6, 'ATACAREJO', 1.7, .25, [52, 66, 96]);
  vidraca(w, 3, 16, base, base + 5.8, 1.6, 1.9);
  for (let i = 0; i < 3; i++) vidraca(w, 21.5 + i * 7.6, 28 + i * 7.6, base + 4, base + 9.2, 1.3, 1.3);
  for (const [x, y] of [[-222, -84], [-190, -122]]) G.caixa(x - 1.6, x + 1.6, y - 1.2, y + 1.2, H, H + 1.3, [160, 164, 168]);
  return H + 2.2;
}
// supermercado da Rua Dom Bosco: fachada de vidro, coroamento branco, painéis escuros, brises e pilares inclinados
export function superDomBosco(G, r, chao) {
  const base = chao(1735, -274) + .2, zz = Math.min(...r.map(q => chao(...q))) - 1.2, H = base + 11.4, PAR = [202, 202, 196], CINZA = [80, 88, 94];
  for (const [i, { w, L }] of lados(G, r).entries()) {
    w.placa(0, L, zz, H, 0, PAR);
    if (i === 3) {                                   // Rua Dom Bosco
      vidraca(w, 7, L - 11, base + .3, H - .4);
      for (const [u0, u1] of [[0, 7], [L - 11, L]]) w.caixa(u0, u1, zz, H - 1.6, 0, .5, CINZA);
      for (const z of [3, 5.2, 7.4]) w.caixa(L - 30, L - 11, base + z, base + z + .45, .1, .8, ESC);
      for (const u of [5, L - 27]) w.barra(u + 3, base, u, H + .2, .75, .2, .9, BR);
      w.placa(L - 7.5, L - 4.5, base, base + 2.8, .56, ESC);
      naParede(G, w, L * .34, base + 6.2, 'SUPERMERCADO', 1.7, .3, [30, 40, 52]);
      w.caixa(0, L, H - .4, H + 1.5, -.3, .8, BR);
    } else if (i === 4) {                            // lateral da rua: vitrine na esquina e janelas altas
      vidraca(w, 1, 22, base + .3, H - .4);
      for (let u = 27; u < L - 4; u += 8) vidraca(w, u, u + 4.5, base + 6.8, base + 9, 1.5, 2.2, .08);
      w.caixa(0, 24, H - .4, H + 1.5, -.3, .8, BR); w.caixa(24, L, H, H + .8, -.2, .1, BR);
    } else w.caixa(0, L, H, H + .8, -.2, .05, PAR);
  }
  teto(G, r, H + .1, [190, 192, 190]); nervuras(G, r, H + .13, 3, 4.2, [160, 164, 164]);
  const [, , , a, b] = r, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), O = new Obra(a[0], a[1], ang, H);
  O.caixa(12, L - 14, 8, 24, 0, 3.6, [222, 222, 218]); for (const [w, C] of O.faces(12, L - 14, 8, 24)) w.fita(1.5, C - 1.5, 1.4, 2.4, 3);
  G.junta(O);
  return H + 3.6;
}
// atacarejo do Budag: piso elevado com escada na frente, pilares, faixa alta escura e telhado de chapa escura
export function atacarejoBudag(G, r, chao) {
  const base = chao(64, -1568) + .15, zz = Math.min(...r.map(q => chao(...q))) - 1.2, H = base + 7.6, CZ = [146, 150, 152], FAIXA = [70, 74, 84], piso = base + 1.9;
  for (const [i, { w, L }] of lados(G, r).entries()) {
    if (i !== 1) { w.placa(0, L, zz, H, 0, CZ); for (let u = 4; u < L - 1; u += 7) w.placa(u - 1.2, u + 1.2, base + 4.4, base + 5.8, .04, VID, VIDRO); w.caixa(0, L, H, H + .4, -.2, .05, FAIXA); continue; }
    w.placa(0, L, zz, piso, -3.6, [52, 54, 58]); w.placa(0, L, piso, base + 4.8, -3.6, [190, 190, 186]);
    w.o.pol([w.p(0, piso, -3.6), w.p(L, piso, -3.6), w.p(L, piso, 0), w.p(0, piso, 0)], [160, 158, 152], PISO);
    w.caixa(0, 9, piso - .35, piso, -.4, 0, BR); w.caixa(16, L, piso - .35, piso, -.4, 0, BR);
    for (let k = 0; k < 10; k++) w.caixa(9, 16, base - .5, piso - k * .19, -.4 - 3.2 + k * .34, -.4 - 3.2 + (k + 1) * .34, [208, 208, 202]);
    for (const u of [.3, 8.8, 16.2, 22.8, L - .3]) w.caixa(u - .18, u + .18, zz, base + 4.8, -.4, -.05, [200, 200, 196]);
    for (let u = .5; u < 8.5; u += .3) w.placa(u - .025, u + .025, piso, piso + 1, -.1, CZ);
    vidraca(w, 9.5, 19, piso, base + 4.5, 1.6, 2.5, -3.5); vidraca(w, 20.5, L - 1, piso + .7, base + 4.2, 1.8, 2, -3.5);
    w.placa(1.5, 7.5, piso + .6, base + 4, -3.5, [60, 90, 150]);
    w.caixa(-.2, L + .2, base + 4.8, H + .6, -1, .25, FAIXA); naParede(G, w, L / 2, base + 5.5, 'ATACAREJO', 1.6, .3);
  }
  teto(G, r, H + .1, [96, 94, 94]); nervuras(G, r, H + .13, 0, 2.6, [122, 122, 124]);
  return H + .6;
}
// por cima do galpão que a zona já desenha: frente branca com marquise e vitrines nos lados voltados para a rodovia
// lado voltado para a rodovia (sudeste), que a frente nova cobre: a zona não põe ali as vitrines e toldos do galpão
export const ladoDaFrente = (ux, uy, L) => L > 7 && ux > .55 && uy > .55;
export function frenteCooperativa(G, r, chao, bateP) {
  const frentes = lados(G, r).filter(({ w, L }) => ladoDaFrente(w.ux, w.uy, L));
  const maior = frentes.reduce((m, f) => !m || f.L > m.L ? f : m, null);
  for (const f of frentes) {
    const { w, L, a, b } = f, base = Math.max(chao(...a), chao(...b)) + .15, zz = Math.min(chao(...a), chao(...b)) - .6;
    w.placa(0, L, zz, base + 9.1, .14, [228, 228, 222]);
    vidraca(w, .8, L - .8, base, base + 3, 2, 1.5, .2);
    w.caixa(0, L, base + 3.3, base + 3.8, .1, 2, [92, 104, 112]);
    for (let u = .3; u < L; u += 5) w.caixa(u - .09, u + .09, zz, base + 3.3, 1.75, 1.93, BR);
    for (let u = 2.5; u < L - 3; u += 4.5) vidraca(w, u, u + 2.6, base + 7, base + 8.4, 1.3, 1.4, .2);
    const q = (u, d) => w.p(u, 0, d).slice(0, 2); bateP([q(0, 0), q(0, 2), q(L, 2), q(L, 0)].reverse(), base + 3.8);
  }
  if (maior && maior.L > 19) naParede(G, maior.w, maior.L / 2, Math.max(chao(...maior.a), chao(...maior.b)) + 4.6, 'SUPERMERCADO', Math.min(1.7, maior.L / 45), .22, [44, 82, 62]);
}
// supermercado da Estrada Blumenau: pilares na frente, faixa de frutas e o letreiro genérico
export function frenteEstrada(G, chao) {
  const a = [2314.8, -213.6], b = [2277, -234], L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = G.par(a[0], a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L), base = Math.max(chao(...a), chao(...b)) + .15, zz = Math.min(chao(...a), chao(...b)) - .8;
  w.placa(0, L, zz, base + 3.6, .12, [58, 62, 70]); vidraca(w, 1, L - 1, base, base + 3.1, 2.4, 1.6, .18);
  for (let u = .3; u < L; u += (L - .6) / 8) w.caixa(u - .2, u + .2, zz, base + 3.6, .12, .6, BR);
  w.caixa(0, L, base + 3.6, base + 5.9, .05, .45, [232, 232, 226]);
  const F = [[190, 52, 40], [232, 150, 40], [96, 140, 56], [240, 204, 60], [120, 60, 100]];
  for (let u = .4, i = 0; u < L - .9; u += .75, i++) for (let j = 0; j < 2; j++) w.disco(u + .3 + (j ? .3 : 0), base + 5 + j * .42, .28, .48 + j * .01, F[(i * 3 + j * 2) % 5], TINTA, 6);
  naParede(G, w, L / 2, base + 3.9, 'SUPERMERCADO', .85, .5, [34, 42, 58]);
}
