// Centro de Rio do Sul: prefeitura com a estátua do fundador, Praça Ermembergo Pellizzetti, pista de skate, e a rua em volta dos pontos marcados.
// Mesmo sistema de marcos.js: cada obra tem eixo próprio, em metros. Pinturas de rua são feitas em canvas a partir de dados/vias.json.
import * as THREE from './vendor/three.min.js';
import { lampadaEm } from './lampadas.js';
import { POSTES_CADASTRO } from './postes_cadastro.js';
import { pintaParque } from './parque.js';
import { pintaSede } from './sede.js';
import { pintaTunel, naFila, livreTunel } from './tunel.js';
import { pintaBairros, semCarro } from './bairros.js';
import { GOMO, Obra, local, TINTA, VIDRO, METAL, PISO, GRAMA, BR } from './marcos.js';

const AZUL = [30, 84, 160], ALVO = [237, 238, 240], ESC = [30, 35, 44], CINZA = [150, 152, 150], CONC = [186, 184, 176], ACO = [206, 208, 210], TERRA = [92, 70, 50], VERDE = [74, 116, 46], TURQ = [62, 158, 172];
let semente = 9; const rn = () => ((semente = (semente * 16807) % 2147483647) / 2147483647), entre = (a, b) => a + (b - a) * rn();

export function laje(O, r, z0, z1, cor, m = TINTA) {          // polígono qualquer (também côncavo), com lateral
  let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - p[1] * q[0]; } if (a < 0) r = [...r].reverse();
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; O.pol([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], cor, m); }
  for (const t of THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(...p)), [])) { const [p, q, s] = t.map(i => r[i]), o = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]) > 0 ? [p, q, s] : [p, s, q]; O.pol(o.map(e => [...e, z1]), cor, m); }
}
function canteiro(O, r, z, h, borda, flores) {         // borda, terra ou grama e flores
  laje(O, r, z - .6, z + h, borda); const c = [0, 1].map(k => r.reduce((s, p) => s + p[k], 0) / r.length), d = r.map(p => p.map((v, k) => c[k] + (v - c[k]) * .9)); laje(O, d, z, z + h + .05, VERDE, GRAMA);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of d) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const den = (x, y) => { let k = false; for (let i = 0, j = d.length - 1; i < d.length; j = i++) if ((d[i][1] > y) !== (d[j][1] > y) && x < (d[j][0] - d[i][0]) * (y - d[i][1]) / (d[j][1] - d[i][1]) + d[i][0]) k = !k; return k; };
  for (let i = 0; i < flores.n; i++) { const x = entre(x0, x1), y = entre(y0, y1); if (!den(x, y)) continue; const t = entre(.09, .17), a = entre(.12, .34), cr = flores.cor[(rn() * flores.cor.length) | 0]; O.tronco(x, y, t, t * 1.15, z + h, z + h + a * .7, 5, [58, 96, 40]); O.tronco(x, y, t * 1.1, t * .4, z + h + a * .7, z + h + a, 5, cr); }
}
function corrimao(w, u0, z0, u1, z1, d = 0, cor = ACO) { const n = Math.max(1, Math.round(Math.hypot(u1 - u0, z1 - z0) / 1.1)); for (const h of [.35, .65, 1]) w.barra(u0, z0 + h, u1, z1 + h, h === 1 ? .07 : .04, d - .02, d + .03, cor); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, z = z0 + (z1 - z0) * i / n; w.caixa(u - .025, u + .025, z, z + 1, d - .025, d + .025, cor); } }
export function banco(O, x, y, a) { const B = new Obra(...O.mundo(x, y), Math.atan2(O.s, O.c) + a, O.z0 + O.zc(x, y)); for (const s of [-.62, .62]) B.caixa(-.2, .22, s - .05, s + .05, 0, .42, [70, 72, 74]); for (let i = 0; i < 3; i++) B.caixa(-.2 + i * .15, -.08 + i * .15, -.85, .85, .42, .47, [146, 98, 60]); for (const z of [.6, .76]) B.caixa(-.27, -.23, -.85, .85, z, z + .11, [146, 98, 60]); O.junta(B); }
function lampada(O, x, y, h = 6, duplo = 1) { const z = O.zc(x, y); for (const s of duplo ? [-1, 1] : [1]) lampadaEm(...O.mundo(x + s * 1.15, y), O.z0 + z + h - .08); O.tronco(x, y, .13, .07, z - .3, z + h, 8, [214, 216, 216]); for (const s of duplo ? [-1, 1] : [1]) { O.caixa(x + Math.min(0, s * 1.1), x + Math.max(0, s * 1.1), y - .03, y + .03, z + h - .1, z + h - .02, [214, 216, 216]); O.caixa(x + s * 1.15 - .28, x + s * 1.15 + .28, y - .11, y + .11, z + h - .14, z + h - .04, [236, 236, 226]); } }

// ---------- estátua de Basílio Corrêa de Negredo, fundador da cidade (homenagem de 15/04/1981) ----------
function estatua(O, placas) {               // frente para +x
  const P = [168, 126, 102], P2 = [146, 110, 88]; O.frusto([-.85, .85, -.85, .85], -.6, [-.8, .8, -.8, .8], .12, [150, 146, 138]); O.frusto([-.66, .66, -.66, .66], .1, [-.54, .54, -.54, .54], 1.55, P); O.frusto([-.38, .38, -.38, .38], 1.55, [-.35, .35, -.35, .35], 1.83, P2);
  const pl = O.par(.62, -.46, 0, 1); placas.push([pl, 0, .92, .5, 1.36, 'negredo']);
  const B = [128, 98, 72], E = [104, 78, 57], C = [146, 114, 84], k = 1.32, z0 = 1.83, L = (S, cor, o) => O.liso(S.map(([x, y, z, a, b]) => [x * k, y * k, z0 + z * k, a * k, b * k]), cor, o);
  for (const s of [-1, 1]) {
    const y = s * .115;
    L([[.055, y, 0, .15, .07], [.055, y, .04, .15, .072], [.03, y, .085, .11, .066], [-.005, y, .13, .075, .064], [-.01, y, .3, .07, .068], [-.01, y, .37, .082, .08]], E);                        // botas
    L([[-.01, y, .31, .085, .083], [-.005, y, .36, .118, .108], [.005, y, .43, .124, .112], [0, y, .52, .108, .1], [.01, y, .66, .112, .106], [.005, y * .98, .8, .126, .12], [0, y * .9, .95, .135, .13]], B);    // calça folgada, presa na bota
    L([[.09, s * .342, .765, .03, .028], [.095, s * .342, .79, .052, .04], [.088, s * .34, .84, .056, .042], [.07, s * .338, .885, .04, .036], [.06, s * .336, .92, .038, .034]], C);                                  // mãos
    L([[.06, s * .338, .885, .06, .055], [.045, s * .336, .95, .063, .057], [.02, s * .318, 1.1, .062, .058], [.002, s * .285, 1.28, .066, .06], [-.004, s * .245, 1.4, .07, .062], [-.004, s * .2, 1.475, .058, .058], [-.004, s * .155, 1.51, .035, .04]], B);
    L([[.12, s * .355, .835, .012, .012], [.115, s * .33, .87, .014, .014]], C, { n: 8 });
  }
  L([[0, 0, .84, .13, .2], [0, 0, .93, .15, .215], [0, 0, 1.03, .143, .2]], B); L([[0, 0, .99, .146, .19], [.012, 0, 1.12, .148, .182], [.018, 0, 1.28, .152, .195], [.01, 0, 1.42, .135, .19], [0, 0, 1.51, .075, .11]], C);
  const ab = j => [.78, .66, .52, .42, .36, .42, .5][j]; for (const e of [0, .014]) L([[-.012, 0, .73, .205 + e, .27 + e], [-.01, 0, .86, .195 + e, .262 + e], [-.004, 0, 1.03, .178 + e, .24 + e], [.004, 0, 1.2, .172 + e, .232 + e], [.004, 0, 1.36, .168 + e, .245 + e], [0, 0, 1.47, .13 + e, .22 + e], [0, 0, 1.54, .078 + e, .12 + e]], B, { a0: ab, n: 22, tampa: 0 });   // casaco aberto
  const Q = (x, y, z) => [x * k, y * k, z0 + z * k], F = (ps, cor) => O.pol(ps.map(p => Q(...p)), cor);
  for (const s of [-1, 1]) { const o = ps => s > 0 ? ps : [...ps].reverse(); F(o([[.176, s * .075, 1.2], [.17, s * .165, 1.3], [.128, s * .15, 1.47], [.105, s * .062, 1.5]]), C); F(o([[.178, s * .076, 1.2], [.18, s * .1, .98], [.182, s * .155, .74], [.196, s * .13, .74], [.196, s * .078, .98], [.192, s * .058, 1.2]]), E);    // lapela e barra
    O.caixa((.13) * k, (.165) * k, Math.min(s * .15, s * .23) * k, Math.max(s * .15, s * .23) * k, z0 + .93 * k, z0 + .985 * k, E); for (let i = 0; i < 4; i++) O.esfera(.186 * k, s * (.1 + i * .012) * k, z0 + (1.17 - i * .1) * k, .017 * k, E); }
  for (let i = 0; i < 6; i++) O.esfera((.158 + (i > 3 ? -.012 * (i - 3) : 0)) * k, 0, z0 + (1.05 + i * .07) * k, .0125 * k, E);
  L([[0, 0, 1.48, .066, .066], [0, 0, 1.6, .06, .06]], C); L([[.012, 0, 1.555, .05, .045], [.018, 0, 1.6, .085, .07], [.016, 0, 1.68, .1, .083], [.01, 0, 1.76, .102, .086], [0, 0, 1.82, .09, .08]], C);                                      // pescoço e cabeça
  L([[.085, 0, 1.335, .012, .02], [.09, 0, 1.38, .036, .05], [.085, 0, 1.45, .052, .073], [.075, 0, 1.53, .062, .084], [.06, 0, 1.6, .066, .09], [.03, 0, 1.665, .07, .092]], [150, 122, 94], { n: 14 }); for (let i = 0; i < 9; i++) { const y = (i - 4) * .017, f = 1 - Math.abs(i - 4) * .1; F([[.142 - Math.abs(y) * .4, y - .005, 1.38 + (1 - f) * .1], [.142 - Math.abs(y) * .4, y + .005, 1.38 + (1 - f) * .1], [.13 - Math.abs(y) * .3, y + .004, 1.58], [.13 - Math.abs(y) * .3, y - .004, 1.58]], E); }
  for (const s of [-1, 1]) { const e = O.par(.118 * k, 0, 0, 1); e.barra(0, z0 + 1.628 * k, s * .062 * k, z0 + 1.6 * k, .026 * k, 0, .03, [158, 130, 100]); e.barra(s * .02 * k, z0 + 1.722 * k, s * .06 * k, z0 + 1.722 * k, .011 * k, -.02, .006, E); O.esfera(.106 * k, s * .038 * k, z0 + 1.695 * k, .012 * k, [60, 44, 34]); O.esfera(0, s * .088 * k, z0 + 1.68 * k, .022 * k, C, 1.4); }
  O.frusto([.1 * k, .148 * k, -.019 * k, .019 * k], z0 + 1.638 * k, [.1 * k, .118 * k, -.009 * k, .009 * k], z0 + 1.72 * k, C);
  L([[0, 0, 1.752, .1, .1], [0, 0, 1.768, .2, .2], [0, 0, 1.795, .268, .262], [0, 0, 1.815, .275, .27]], E, { n: 28, tampa: 0 }); L([[0, 0, 1.8, .275, .27], [0, 0, 1.816, .275, .27]], B, { n: 28 }); L([[0, 0, 1.81, .128, .12], [0, 0, 1.845, .124, .116], [0, 0, 1.9, .116, .106], [0, 0, 1.945, .098, .086], [0, 0, 1.965, .06, .05]], B, { n: 20 }); L([[0, 0, 1.815, .133, .125], [0, 0, 1.85, .129, .121]], E, { n: 20, tampa: 0 });    // chapéu de aba larga
}

// ---------- prefeitura (Centro Administrativo Municipal) ----------
function bandeira(O, x, y, h, tipo, fase) {
  const z = O.zc(x, y); O.tronco(x, y, .06, .035, z, z + h, 8, [226, 228, 230]); O.esfera(x, y, z + h, .07, [214, 190, 96]);
  const n = 9, W = 1.75, A = 1.2, P = (i, v) => { const u = i / n; return [x + .05 + u * W * .8, y + Math.sin(u * 7 + fase) * .13 * u - u * .3, z + h - .15 - v * A - u * u * .45 - .05 * Math.sin(u * 6 + fase)]; };
  const cor = (u, v) => { const a = Math.abs(u - .5), b = Math.abs(v - .5); if (tipo === 'br') return a * a * 1.9 + b * b < .042 ? [22, 52, 128] : a / .42 + b / .42 < 1 ? [250, 208, 24] : [0, 136, 62]; if (tipo === 'sc') return a / .3 + b / .42 < 1 ? [122, 190, 92] : v < .33 || v > .67 ? [206, 32, 40] : [244, 244, 242]; return v < .5 - (u - .5) * .3 ? [28, 60, 150] : a < .12 && b < .2 ? [240, 240, 240] : [246, 204, 30]; };
  const m = 12; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const c = cor((i + .5) / n, (j + .5) / m); O.pol([P(i, (j + 1) / m), P(i + 1, (j + 1) / m), P(i + 1, j / m), P(i, j / m)], c); }
}
function prefeitura(O, placas) {            // frente x = 0 (leste); y = esquerda de quem entra = sul
  O.caixa(3.2, 41, -7.8, 9.8, -2, 3.3, ALVO); O.caixa(0, 41, -10, 1.7, 3.3, 7.1, ALVO); O.caixa(7.8, 41, 1.7, 9.9, 3.3, 8.6, ALVO); O.caixa(1.7, 7.8, 3.5, 9.8, -2, 12, AZUL); O.caixa(1.55, 7.95, 3.35, 9.95, 11.9, 12.1, [24, 66, 128]); O.caixa(3, 7, 3.7, 6.8, 12.1, 13.3, AZUL);
  O.caixa(2.8, 9, 1.2, 3.5, 3.3, 10.9, ALVO); O.caixa(1.6, 40, -7, 1.1, 7.1, 7.8, [214, 215, 216]); O.caixa(.6, 41, -7.8, 1.3, 7.75, 11.3, ALVO); O.caixa(.6, 41.1, -7.95, 1.45, 11.2, 11.42, [206, 208, 210]);
  // o volume branco da frente, em balanço e inclinado (visto em foto de licença livre): o forro sobe da faixa azul e a face do letreiro cai para a frente
  { const w = O.par(0, 0, 1, 0), a = [[.6, 7.3], [-1.5, 8.05], [-2.25, 11.3], [.6, 11.3]]; w.perfil(a, -1.3, 7.8, ALVO); w.o.pol(a.map(([u, z]) => w.p(u, z, -1.3)), ALVO); O.caixa(-2.4, .6, -7.95, 1.45, 11.28, 11.46, [206, 208, 210]); } for (const x of [12, 21, 31]) O.caixa(x, x + 2.4, -5, -2.4, 11.4, 12.5, [220, 221, 222]);
  // primeiro andar envidraçado com faixa azul
  const f = O.par(0, 1.7, 0, -1), n = O.par(0, -10, 1, 0), VD = [62, 60, 62]; f.fita(.1, 11.6, 4.75, 6.4, 1.15, { cor: VD, quadro: [150, 152, 154], div: 0, e: .05 }); n.fita(.1, 9.2, 4.75, 6.4, 1.15, { cor: VD, quadro: [150, 152, 154], div: 0, e: .05 }); for (let i = 0; i < 6; i++) { const u = 10 + i * 5.2; n.fita(u, u + 4.6, 4.75, 6.2, 1.15, { cor: [52, 60, 66], quadro: [226, 228, 230] }); if (i % 2) n.ar(u + 2.2, 3.7); }
  f.caixa(-.05, 11.8, 6.45, 7.12, 0, .14, AZUL); n.caixa(-.14, 41, 6.45, 7.12, 0, .14, AZUL);
  const s = O.par(-.7, -7.8, 1, 0), l = O.par(9.5, 1.3, -1, 0); for (let i = 0; i < 9; i++) { const u = 1 + i * 4.55; s.fita(u, u + 3.9, 8.75, 10.3, .98, { cor: [52, 60, 66], quadro: [226, 228, 230] }); if (i % 3 === 1) s.ar(u + 1.9, 8); } l.fita(3.4, 9.6, 8.2, 10.6, 1.05, { cor: ESC, quadro: [190, 192, 194] });
  { const w = O.par(-.7, 1.3, 0, -1); placas.push([{ o: w.o, p: (u, z, d) => w.p(u, z, d + .8 + (z - 8.05) * .2308) }, .55, 8.55, 8.3, 10.95, 'pref']); } for (const y of [-.4, -5.6]) { O.caixa(-2.6, -2.25, y - .16, y + .16, 7.6, 7.8, [70, 72, 74]); O.caixa(-2.4, 0, y - .03, y + .03, 7.55, 7.62, [90, 92, 94]); }
  // torre azul com o brasão
  const t = O.par(1.7, 9.8, 0, -1); placas.push([t, 2.05, 3.95, 8, 10.2, 'brasao']); for (const [u, z] of [[4.8, 9.9], [4.8, 5.6]]) { t.caixa(u, u + .8, z, z + .55, 0, .04, [196, 200, 204]); for (let i = 1; i < 6; i++) t.caixa(u + i * .133 - .012, u + i * .133 + .012, z, z + .55, .04, .06, [110, 116, 122]); for (let i = 1; i < 4; i++) t.caixa(u, u + .8, z + i * .14 - .01, z + i * .14 + .01, .04, .06, [110, 116, 122]); }
  // escada externa, patamar, toldo
  const N = 17, y0 = 10.4, y1 = 2.9; for (let i = 0; i < N; i++) { const a = y0 + (y1 - y0) * i / N, b = y0 + (y1 - y0) * (i + 1) / N, z = 3.75 * (i + 1) / N; O.caixa(-.15, 1.65, b - .06, a, z - .07, z, AZUL); }
  { const w = O.par(-.15, y0, 0, -1), h = O.par(1.6, y0, 0, -1); for (const p of [w, h]) p.perfil([[.35, -.3], [1.1, -.3], [7.5, 2.95], [7.5, 3.62], [0, .02]], -.12, 0, ALVO); corrimao(w, .1, .15, 7.5, 3.75); corrimao(w, 7.5, 3.75, 9.1, 3.75); } O.caixa(-.15, 2.8, 1.2, 2.95, 3.55, 3.75, AZUL); O.par(2.8, 3.4, 0, -1).fita(.2, 2, 3.8, 6.1, .9, { cor: ESC, quadro: [40, 90, 170] });
  { const q = Array.from({ length: 7 }, (_, i) => { const a = i / 6 * 1.35; return [2.8 - 3.1 * Math.sin(a), 6.05 + 1.0 * Math.cos(a)]; }); for (let i = 0; i < 6; i++) O.pol([[q[i][0], 3.4, q[i][1]], [q[i + 1][0], 3.4, q[i + 1][1]], [q[i + 1][0], 1.7, q[i + 1][1]], [q[i][0], 1.7, q[i][1]]], [40, 112, 190], METAL); for (const y of [1.72, 2.55, 3.38]) for (let i = 0; i < 6; i++) { const [a, b] = [q[i], q[i + 1]]; O.pol([[a[0], y, a[1] - .06], [b[0], y, b[1] - .06], [b[0], y, b[1] + .03], [a[0], y, a[1] + .03]], AZUL); } }
  // térreo recuado, colunas azuis
  const g = O.par(3.2, 1.7, 0, -1); g.fita(.2, 3.3, .05, 2.7, 1.03, { cor: ESC, quadro: [196, 198, 200], div: .3 }); g.caixa(3.8, 7, .05, 2.8, 0, .06, [188, 190, 188]); for (let z = .2; z < 2.8; z += .2) g.caixa(3.8, 7, z, z + .05, .06, .1, [156, 158, 156]); g.fita(7.3, 9.3, .05, 2.7, 1, { cor: ESC, quadro: [196, 198, 200], div: .3 });
  for (const y of [-9.6, -3.6, 1.2]) O.caixa(.25, .8, y - .28, y + .28, -1, 3.3, AZUL); for (let x = 5.6; x < 41; x += 5) { O.caixa(x, x + .5, -9.85, -9.35, -1, 3.3, AZUL); } { const w = O.par(3.2, -7.8, 1, 0); for (let i = 0; i < 7; i++) w.fita(.8 + i * 5.2, 5 + i * 5.2, .3, 2.7, 1.05, { cor: [44, 50, 54], quadro: [200, 202, 204] }); } O.caixa(-.3, 41, -10.2, 9.9, -2, .06, CONC, PISO);
  O.caixa(1.4, 1.65, 9.8, 22, -1.5, 2.3, ALVO); O.caixa(1.35, 1.7, 9.8, 22, 2.3, 2.42, [206, 208, 210]); { const w = O.par(41, 9.9, -1, 0); for (let i = 0; i < 6; i++) w.fita(1 + i * 5.4, 5.4 + i * 5.4, 5, 6.5, 1.1, { cor: [52, 60, 66], quadro: [226, 228, 230] }); }
}

// ---------- praça ----------
export function brinquedos(O, x, y) {             // parquinho com cerca colorida
  const z = O.zc(x, y), CR = [[220, 60, 50], [246, 190, 40], [44, 120, 200], [70, 160, 80]]; let k = 0;
  for (const [a, b, c, d] of [[-7, -5, 7, -5], [7, -5, 7, 5], [7, 5, -7, 5], [-7, 5, -7, -5]]) { const l = Math.hypot(c - a, d - b), n = Math.round(l / .22); for (let i = 0; i < n; i++) { const px = x + a + (c - a) * i / n, py = y + b + (d - b) * i / n; if (d === b && b < 0 && i > n * .42 && i < n * .55) continue; O.caixa(px - .04, px + .04, py - .04, py + .04, z - .3, z + .85, CR[(k++ >> 3) % 4]); } }
  const A = 2.4; for (const s of [-2.2, 2.2]) for (const t of [-1, 1]) { const w = O.par(x + s, y, 0, 1); w.barra(t * .95, z, 0, z + A, .09, -.05, .05, CR[1]); } O.caixa(x - 2.3, x + 2.3, y - .05, y + .05, z + A - .05, z + A + .05, CR[2]); for (const s of [-1.3, 0, 1.3]) { for (const t of [-.22, .22]) O.caixa(x + s + t - .012, x + s + t + .012, y - .012, y + .012, z + .5, z + A, [110, 112, 114]); O.caixa(x + s - .26, x + s + .26, y - .12, y + .12, z + .46, z + .5, CR[0]); }
  { const px = x + 4.4, py = y + 1.5; for (const a of [-.5, .5]) for (const b of [-.5, .5]) O.caixa(px + a - .05, px + a + .05, py + b - .05, py + b + .05, z, z + 2.6, CR[2]); O.caixa(px - .55, px + .55, py - .55, py + .55, z + 1.35, z + 1.43, CR[1]); O.aguas4(px - .6, px + .6, py - .6, py + .6, z + 2.6, .7, CR[0], .1, TINTA); O.pol([[px - .3, py - .55, z + 1.42], [px - .3, py - 3, z + .2], [px + .3, py - 3, z + .2], [px + .3, py - .55, z + 1.42]], CR[1]); for (const s of [-.32, .32]) O.par(px + s, py, 0, 1).perfil([[-3, .2 + z], [-.55, 1.42 + z], [-.55, 1.62 + z], [-3, .4 + z]], -.02, .02, CR[0]); }
  O.par(x - 4.6, y - 2.4, 1, 0).barra(-1.3, z + .35, 1.3, z + .75, .08, -.13, .13, CR[3]); O.caixa(x - 4.75, x - 4.45, y - 2.55, y - 2.25, z, z + .52, CR[2]);
}
function praca(O, placas) {                // x = para nordeste, a partir do prédio com marquise; y = para noroeste (lado da Catedral)
  const Z = (x, y) => O.zc(x, y);
  // marquise turquesa, em ondas, encostada no prédio
  for (const [a, b] of [[7.5, 24], [-20, -5.5]]) { const n = Math.round((b - a) / 5.5); for (let i = 0; i < n; i++) { const y0 = a + (b - a) * i / n, y1 = a + (b - a) * (i + 1) / n, z = Z(3, (y0 + y1) / 2) + 3.3, m = 6; for (let j = 0; j < m; j++) { const h = q => z + .85 * Math.sin(Math.PI * q / m), p = q => y0 + (y1 - y0) * q / m; for (const e of [0, -.08]) O.pol(e ? [[0, p(j), h(j) + e], [0, p(j + 1), h(j + 1) + e], [6, p(j + 1), h(j + 1) + e], [6, p(j), h(j) + e]] : [[0, p(j), h(j)], [6, p(j), h(j)], [6, p(j + 1), h(j + 1)], [0, p(j + 1), h(j + 1)]], TURQ, METAL); O.pol([[6, p(j), h(j) - .14], [6, p(j + 1), h(j + 1) - .14], [6, p(j + 1), h(j + 1) + .05], [6, p(j), h(j) + .05]], [40, 110, 170]); } O.caixa(5.4, 5.7, y0 - .15, y0 + .15, z - 4, z + .05, AZUL); O.caixa(0, 6, y0 - .08, y0 + .08, z - .12, z + .06, AZUL); } O.caixa(5.4, 5.7, b - .15, b + .15, Z(5, b) - .5, Z(3, b) + 3.35, AZUL); }
  // coreto: tambor azul-escuro sobre um palco redondo e a cobertura circular branca, fina e em balanço, com as vigas aparentes (visto em foto de licença livre)
  { const cx = 17.4, cy = -31, z = Math.max(Z(12, -26), Z(22, -26), Z(cx, cy)), ESCURO = [34, 56, 122], BASE = [66, 116, 176], n = 32, R = 7.6, rd = 3.7, C = (r, a, dx = 0, dy = 0) => [cx + dx + r * Math.cos(a), cy + dy + r * Math.sin(a)], roda = (r, dx = 0, dy = 0) => Array.from({ length: n }, (_, i) => C(r, i * 2 * Math.PI / n, dx, dy));
    for (let i = 0; i < 6; i++) { const [x, y] = C(5.3, i * Math.PI / 3 + .35, 0, .7); O.caixa(x - .5, x + .5, y - .5, y + .5, z - 1.5, z + .7, [172, 90, 62]); }
    laje(O, roda(5.6, 0, .7), z - 1.5, z + .9, BASE); laje(O, roda(6, 0, .7), z + .9, z + 1.1, [232, 232, 228]);
    O.tronco(cx, cy, rd, rd, z + 1.1, z + 4.6, 24, ESCURO);
    for (const a of [Math.PI / 2 - .75, Math.PI / 2 + .75, -Math.PI / 2]) { const [x, y] = C(rd + .03, a), w = O.par(x, y, -Math.sin(a), Math.cos(a)); w.placa(-.6, .6, z + 1.15, z + 3.75, .04, [222, 224, 224]); w.placa(-.5, .5, z + 1.2, z + 3.65, .06, [58, 72, 92], VIDRO); for (let u = -.34; u < .4; u += .17) w.placa(u - .018, u + .018, z + 1.2, z + 3.65, .08, [222, 224, 224]); for (let h = 1.8; h < 3.6; h += .6) w.placa(-.5, .5, z + h, z + h + .035, .085, [222, 224, 224]); }
    for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, b = a + 2 * Math.PI / n, e = [...C(R, a), z + 5.25], f = [...C(R, b), z + 5.25], g = [...C(R, a), z + 5.45], h = [...C(R, b), z + 5.45];
      O.pol([e, f, h, g], [244, 244, 240]); O.pol([g, h, [cx, cy, z + 5.65]], [228, 230, 230], METAL); O.pol([f, e, [...C(rd, a), z + 4.45], [...C(rd, b), z + 4.45]], [214, 216, 216]); }
    for (let i = 0; i < 14; i++) { const a = i * 2 * Math.PI / 14 + .1, ux = Math.cos(a), uy = Math.sin(a), w = O.par(cx, cy, ux, uy); w.perfil([[rd - .05, z + 4.05], [R - .25, z + 5.1], [R - .25, z + 5.26], [rd - .05, z + 4.5]], -.07, .07, [246, 246, 242]); }
    O.tronco(cx, cy, .09, .06, z + 5.6, z + 7, 6, [150, 154, 158], METAL); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5; tubo(O, [cx, cy, z + 6.9], [...C(R - .5, a), z + 5.45], .025, .025, [120, 124, 130], 3); }
    for (let i = 0; i < 4; i++) O.caixa(cx - 8.2 + i * .45, cx - 5.2, cy + .2, cy + 2.6, z - 1.5, z + .27 * (i + 1), CONC); }
  // cabine de táxi e banca
  { const x = 30.5, y = 17, z = Z(x, y); O.caixa(x - 1.9, x + 1.9, y - 1.6, y + 1.6, z - .5, z + 2.6, [238, 240, 242]); O.faces(x - 1.9, x + 1.9, y - 1.6, y + 1.6).forEach(([w, L]) => w.fita(.25, L - .25, z + .9, z + 2.3, .8, { cor: ESC, quadro: [238, 240, 242] })); O.caixa(x - 2.9, x + 2.9, y - 2.4, y + 2.4, z + 2.6, z + 2.8, AZUL); O.aguas4(x - 2.7, x + 2.7, y - 2.2, y + 2.2, z + 2.8, .7, [44, 116, 190], .1, METAL); }
  { const x = 33.5, y = -14.5, z = Z(x, y); O.caixa(x - 2.6, x + 2.6, y - 2, y + 2, z - .5, z + 2.9, [232, 228, 214]); O.caixa(x - 3.4, x + 2.8, y - 2.3, y + 2.3, z + 2.9, z + 3.15, AZUL); const w = O.par(x - 2.6, y + 2, 0, -1); w.fita(.3, 3.7, z + 1, z + 2.4, .7, { cor: ESC }); w.caixa(.2, 3.8, z + .1, z + .9, 0, .1, [58, 128, 190]); }
  // canteiros redondos com mureta azul em volta das árvores
  const W = (px, py) => local(O, 715 + (px - 400) * .2, -970 - (py - 400) * .2);
  for (const [a, b, r] of [[689, -965, 2.3], [693, -985, 3], [705, -987, 2.3], [717, -951, 2], [721, -975, 2.2], [727, -957, 2.6], [735, -977, 1.8], [700, -973, 1.9], [712, -967, 1.9]]) { const [x, y] = local(O, a, b), z = Z(x, y); canteiro(O, Array.from({ length: 16 }, (_, i) => [x + r * Math.cos(i * Math.PI / 8), y + r * Math.sin(i * Math.PI / 8)]), z, .45, [64, 122, 186], { n: 46, cor: [[214, 60, 70], [240, 236, 226], [236, 190, 50]] }); for (let i = 0; i < 3; i++) { const t = i * 2.1 + a; banco(O, x + (r + .75) * Math.cos(t), y + (r + .75) * Math.sin(t), t); } }
  for (const [a, b] of [[345, 370], [400, 470], [445, 520], [360, 540], [470, 350], [300, 400]]) lampada(O, ...W(a, b), 6.2);
  brinquedos(O, ...W(497, 516));
  // EU ♥ RIO DO SUL, virado para a praça, com a Catedral ao fundo
  { const [x, y] = W(385, 332), z = Z(x, y); O.caixa(x - .5, x + .5, y - 1.8, y + 1.8, z - .4, z + .25, CONC); for (let i = 0; i < 8; i++) placas.push([O.par(x - .14 + i * .04, y + 1.55, 0, -1), 0, 3.1, z + .25, z + 3.05, 'eu']); }
}

// ---------- pista de skate (traçado da foto aérea) ----------
function skate(O, placas) {
  const z = O.z0, C = [190, 192, 190], C2 = [168, 172, 172], M = [[-2, -174], [-2, -170], [1, -167], [17, -167], [28, -175], [27, -184], [3, -196], [-1, -187], [-6, -187], [-11, -184], [-12, -179], [-10, -177], [-7, -175]].map(p => local(O, ...p)); laje(O, M, -3, 0, C); void z;
  // paredão curvo em volta do bowl, na ponta oeste
  const cam = new THREE.CatmullRomCurve3([[3, -196], [.4, -190.6], [-2, -187.6], [-6, -187.4], [-10.6, -184.6], [-12, -180], [-10.4, -176.6], [-6.4, -174.6], [-2.2, -173]].map(p => { const q = local(O, ...p); return new THREE.Vector3(q[0], q[1], 0); }), false, 'centripetal'), n = 46, k = 7, R = 2, H = 1.55;
  const S = Array.from({ length: n + 1 }, (_, i) => { const p = cam.getPointAt(i / n), t = cam.getTangentAt(i / n), nx = t.y, ny = -t.x, q = []; for (let j = 0; j <= k; j++) { const a = j / k * Math.acos(1 - H / R); q.push([p.x + nx * (R * Math.sin(Math.acos(1 - H / R)) - R * Math.sin(a)), p.y + ny * (R * Math.sin(Math.acos(1 - H / R)) - R * Math.sin(a)), .02 + R * (1 - Math.cos(a))]); } for (const [d, h] of [[-.05, H + .06], [-1.15, H + .06], [-1.15, -1.5]]) q.push([p.x + nx * d, p.y + ny * d, h]); return q; });
  for (let i = 0; i < n; i++) for (let j = 0; j < S[0].length - 1; j++) O.pol([S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j]].reverse(), j < k ? (j === k - 1 ? [120, 124, 126] : C2) : j === k ? [210, 60, 44] : C);
  const LIMA = [150, 184, 40], pt = (x, y, a) => { const [u, v] = local(O, x, y); return new Obra(...O.mundo(u, v), a, O.z0); };
  for (const q of [S[0], S[n]]) O.pol(q === S[0] ? q : [...q].reverse(), LIMA);
  { const W = (x, y, h) => [...local(O, x, y), h], T = [[-2, -173], [-.6, -169.4], [2.6, -167], [17, -167]], Bx = [[1.2, -173.9], [3.4, -170.3], [17, -170.3]], h = 1.5, t = i => W(...T[i], h), b = i => W(...Bx[i], .02);     // rampas retas do lado da rodovia, com o triângulo rosa no canto
    O.pol([b(0), b(1), t(1), t(0)], C2); O.pol([b(1), t(2), t(1)], [196, 128, 134]); O.pol([b(1), b(2), t(3), t(2)], C2);
    for (let i = 0; i < 3; i++) { O.pol([W(...T[i], -2), t(i), t(i + 1), W(...T[i + 1], -2)].reverse(), C); } O.pol([W(...T[0], 0), b(0), t(0)], LIMA); O.pol([W(...T[3], 0), t(3), b(2)], LIMA); }
  { const B = pt(13.2, -179.6, -.12); B.frusto([-4.6, 4.6, -2.7, 2.7], 0, [-1.5, 1.5, -1.3, 1.3], .62, C2);          // ilha central com três caixotes verdes
    for (const [y, l] of [[1.9, 1], [.35, 1], [-1.35, 0]]) { const w = B.par(0, y, 1, 0); w.perfil(l ? [[-4.2, 0], [4.2, 0], [4.2, .42], [1.7, .98], [-1.7, .98], [-4.2, .42]] : [[-1.6, 0], [1.6, 0], [1.6, 1.02], [-1.6, 1.02]], -.17, .17, LIMA); }
    B.caixa(-3.9, -1.9, -2.2, -2.15, .72, .77, [70, 66, 62]); for (const x of [-3.7, -2.1]) B.caixa(x - .03, x + .03, -2.2, -2.15, 0, .75, [70, 66, 62]); O.junta(B); }
  { const B = pt(26.6, -179.6, -.12), h = 1.4; [[4.4, 1.5, [104, 188, 164]], [1.5, -1.5, C2], [-1.5, -4.6, C]].forEach(([y1, y0, cor], i) => { const f = i === 2 ? 1.2 : 0; B.pol([[-2.6, y0 - f, .02], [0, y0, h], [0, y1, h], [-2.6, y1, .02]].reverse(), cor); });      // três rampas do fundo: turquesa, cinza e a que morre no chão
    B.pol([[0, 4.4, -1], [0, 4.4, h], [0, -4.6, h], [0, -4.6, -1]], LIMA); B.pol([[-2.6, 4.4, 0], [0, 4.4, 0], [0, 4.4, h]], LIMA); B.pol([[-2.6, -5.8, 0], [0, -4.6, h], [0, -4.6, 0]], LIMA); B.caixa(-.06, .02, -4.6, 4.4, h - .03, h + .04, ACO); O.junta(B); }
  { const B = pt(11.5, -190.6, .4636); B.caixa(-2.6, 2.6, -.2, 1.1, 0, .34, LIMA, TINTA, C2); B.caixa(-2.6, 2.6, -1.3, -.2, 0, .55, LIMA, TINTA, C2); B.caixa(-2.6, 2.6, 1.05, 1.12, .3, .37, ACO); O.junta(B); }
  { const B = pt(4.6, -184.6, .5); B.caixa(-2.4, 2.4, -.04, .04, .5, .58, [96, 74, 62]); for (const x of [-2.1, -.7, .7, 2.1]) B.caixa(x - .03, x + .03, -.03, .03, 0, .52, [96, 74, 62]); O.junta(B); }
  { const B = pt(22, -159.6, 0); B.z0 = O.z0 + O.zc(...local(O, 22, -159.6)); B.caixa(-6.4, 6.4, -5.4, 5.4, -1, .12, CONC, PISO); B.caixa(-3.4, 3.8, -.8, 4.4, 0, 2.7, LIMA); B.par(-3.4, -.8, 1, 0).fita(.6, 4.6, 1, 2.2, 1.3, { cor: ESC, quadro: [236, 236, 230] }); B.aguas4(-6.6, 6.6, -5.6, 5.6, 2.8, 2.2, [156, 92, 60], .3); for (const x of [-6, -2, 2, 6]) for (const y of [-5, 5]) B.tronco(x, y, .09, .09, 0, 2.85, 6, [120, 92, 66]);   // quiosque
    for (const [x, y] of [[-4.5, -3.2], [-.5, -3.4], [3.6, -3.2]]) { B.caixa(x - .4, x + .4, y - .4, y + .4, .8, .86, [206, 32, 30]); B.tronco(x, y, .05, .05, .1, .8, 6, [206, 32, 30]); for (const [u, v] of [[.8, 0], [-.8, 0], [0, .8], [0, -.8]]) { B.caixa(x + u - .2, x + u + .2, y + v - .2, y + v + .2, .5, .55, [206, 32, 30]); B.caixa(x + u * 1.25 - (u ? .02 : .2), x + u * 1.25 + (u ? .02 : .2), y + v * 1.25 - (v ? .02 : .2), y + v * 1.25 + (v ? .02 : .2), .5, 1, [206, 32, 30]); } } O.junta(B); }
  // quadras de areia: alambrado, traves e rede
  { const Z = (x, y) => O.zc(x, y), P = (x, y) => local(O, x, y), cerca = [[33, -149.4], [49, -149.8], [64.6, -150.2], [63.6, -173.4], [48, -172.8], [32.4, -172.4]].map(p => P(...p)), VC = [70, 116, 96];
    const lance = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, w = O.par(a[0], a[1], ux, uy), n = Math.round(l / 2.6), h = i => Z(a[0] + ux * l * i / n, a[1] + uy * l * i / n); for (let i = 0; i <= n; i++) { const u = l * i / n, z = h(i); w.caixa(u - .04, u + .04, z - .5, z + 3.6, -.04, .04, VC); if (i < n) for (const e of [.1, 1.2, 2.4, 3.55]) w.barra(u, z + e, u + l / n, h(i + 1) + e, .045, -.02, .02, VC); if (i < n) for (let j = 1; j < 7; j++) { const f = j / 7; w.caixa(u + f * l / n - .008, u + f * l / n + .008, z + .1, z + 3.5, -.008, .008, VC); } } };
    for (let i = 0; i < 6; i++) lance(cerca[i], cerca[(i + 1) % 6]); lance(cerca[1], cerca[4]);
    for (const s of [-1, 1]) { const [x, y] = P(41 + s * .43, -161 + s * 9.6), z = Z(x, y), w = O.par(x - 2, y, 1, 0); for (const u of [0, 4]) w.caixa(u - .05, u + .05, z - .3, z + 2.2, -.05, .05, [240, 240, 238]); w.caixa(-.05, 4.05, z + 2.15, z + 2.25, -.05, .05, [240, 240, 238]); }
    { const [x, y] = P(56, -161.4), z = Z(x, y), w = O.par(x - 4.8, y, 1, 0); for (const u of [0, 9.6]) w.caixa(u - .06, u + .06, z - .3, z + 2.5, -.06, .06, [206, 60, 48]); for (const h of [1.45, 2.38]) w.caixa(0, 9.6, z + h, z + h + .06, -.015, .015, [240, 236, 220]); for (let i = 1; i < 48; i++) w.caixa(i * .2 - .006, i * .2 + .006, z + 1.45, z + 2.4, -.006, .006, [60, 60, 60]); } }
  O.zc0 = O.zc; O.zc = () => 0; void k; for (const p of [[0, -165.6], [28.6, -173], [6, -196.5], [-13.8, -182]]) { const [x, y] = local(O, ...p); lampada(O, x, y, 8); } for (const [x, y, a] of [[8, -165.4, -1.57], [14, -165.4, -1.57]]) banco(O, ...local(O, x, y), a); O.zc = O.zc0; void placas;
}

// ---------- monumento ao skatista: figura de sucata de aço, de braços abertos sobre o skate ----------
export function tubo(O, p, q, r0, r1, cor, n = 5) {      // barra entre dois pontos quaisquer; em pé, é suporte e não some de longe (GOMO)
  const de = O.n?.length, d = q.map((v, i) => v - p[i]), l = Math.hypot(...d) || 1, w = d.map(v => v / l), a = Math.abs(w[2]) < .9 ? [0, 0, 1] : [1, 0, 0], x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], u = x3(w, a), lu = Math.hypot(...u), U = u.map(v => v / lu), V = x3(w, U);
  const A = (c, r, i) => { const t = i * 2 * Math.PI / n; return c.map((v, k) => v + r * (Math.cos(t) * U[k] + Math.sin(t) * V[k])); }; for (let i = 0; i < n; i++) O.pol([A(p, r0, i), A(p, r0, i + 1), A(q, r1, i + 1), A(q, r1, i)], cor); O.pol(Array.from({ length: n }, (_, i) => A(q, r1, i)), cor); if (r0 > .03 && Math.abs(d[2]) > GOMO && Math.abs(w[2]) > .8) O.inteira?.(de);
}
function skatista(O) {                      // frente +x; braços em y
  O.frusto([-1.25, 1.25, -1.45, 1.45], -.8, [-.85, .85, -1.15, 1.15], 1.9, [152, 190, 44]); { const w = O.par(1, -.45, 0, 1); for (const [u0, u1, z0, z1] of [[.1, .55, 1.25, 1.42], [0, .7, .5, 1.05]]) w.caixa(u0, u1, z0, z1, -.02, .14 + (1.42 - z1) * .12, [44, 44, 48]); }
  const F = [[92, 96, 102], [122, 126, 132], [70, 72, 78], [146, 148, 150], [104, 88, 76]], k = 1.42, z = 1.9, Q = p => [p[0] * k, p[1] * k, z + p[2] * k], t = (p, q, r0, r1 = r0) => tubo(O, Q(p), Q(q), r0 * k, r1 * k, F[(rn() * 5) | 0]);
  const feixe = (p, q, r, m = 9) => { for (let i = 0; i < m; i++) { const a = i * 2 * Math.PI / m, e = [0, 1, 2].map(() => (rn() - .5) * .03), c = p.map((v, j) => (v + q[j]) / 2 + (j === 0 ? Math.cos(a) : (Math.abs(q[2] - p[2]) > Math.abs(q[1] - p[1]) ? j === 1 : j === 2) ? Math.sin(a) : 0) * r + e[j]), s = v => v.map((o, j) => o + (c[j] - (p[j] + q[j]) / 2) * .35); t(s(p), c, .011, .016); t(c, s(q), .016, .011); } t(p, q, .026); };
  for (const s of [-1, 1]) {
    const pe = [.02, s * .47, .16], jo = [.1, s * .36, .6], qu = [0, s * .12, 1.03], om = [0, s * .23, 1.5], co = [-.03, s * .62, 1.56 + (s > 0 ? .06 : 0)], ma = [.03, s * 1.02, 1.6 + (s > 0 ? .16 : .02)];
    feixe(pe, jo, .055); feixe(jo, qu, .085, 11); feixe(om, co, .055); feixe(co, ma, .042, 7); O.esfera(...Q(jo), .06 * k, F[1]); O.esfera(...Q(co), .045 * k, F[1]); O.esfera(...Q(om), .075 * k, F[3]); t([-.1, s * .47, .13], [.16, s * .5, .12], .05, .035); for (let i = 0; i < 5; i++) t(ma, [ma[0] + (i - 2) * .025, ma[1] + s * .13, ma[2] + (i === 0 ? .07 : .02)], .012, .007);
    for (const y of [-.09, .09]) tubo(O, Q([y - .03, s * .56, .045]), Q([y + .03, s * .56, .045]), .055, .055, F[2], 8);
  }
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, P = (r, y, h) => [Math.cos(a) * r, Math.sin(a) * y, h]; t(P(.09, .12, 1), P(.11, .13, 1.18), .014); t(P(.11, .13, 1.18), P(.15, .22, 1.4), .015); t(P(.15, .22, 1.4), P(.06, .1, 1.54), .013); } t([0, 0, .98], [0, 0, 1.66], .035); for (let i = 0; i < 5; i++) t([.14 - i * .006, -.12, 1.16 + i * .065], [.14 - i * .006, .12, 1.18 + i * .065], .012);
  O.liso([[.02, 0, 1.63, .05, .045], [.035, 0, 1.69, .085, .065], [.02, 0, 1.78, .105, .08], [.01, 0, 1.86, .1, .08], [0, 0, 1.92, .06, .05]].map(([x, y, h, a, b]) => [x * k, y * k, z + h * k, a * k, b * k]), F[1], { n: 10 }); for (const s of [-1, 1]) O.esfera(.115 * k, s * .034 * k, z + 1.79 * k, .022 * k, [24, 24, 26]); O.liso([[.02, 0, 1.845, .118, .094], [0, 0, 1.9, .1, .084], [-.01, 0, 1.945, .05, .045]].map(([x, y, h, a, b]) => [x * k, y * k, z + h * k, a * k, b * k]), F[2], { n: 10 }); O.pol([[.09, -.07, 1.85], [.21, -.05, 1.84], [.21, .05, 1.84], [.09, .07, 1.85]].map(Q), F[2]);
  O.pol([[-.12, -.82, .1], [.12, -.82, .1], [.12, .82, .1], [-.12, .82, .1]].map(Q), F[4]); O.caixa(-.14, .14, -.86, .86, z + .1, z + .15, F[4]); for (const s of [-1, 1]) O.pol([[-.11, s * .69, .12], [.11, s * .69, .12], [.09, s * .86, .19], [-.09, s * .86, .19]].map(Q), F[4]);
}

// ---------- Estádio Municipal Alfredo João Krieck ----------
function estadio(O) {                       // arquibancada coberta; x para trás, frente para o campo
  const LAR = [232, 104, 40], GRA = [66, 68, 74], G2 = [112, 114, 120], CO = [158, 156, 150], Y = 36.5, w = O.par(0, Y, 0, -1), N = 12;
  O.caixa(0, .5, -Y, Y, -2, 2.9, GRA); O.caixa(.4, 15.6, -Y, Y, -2, 2.4, GRA); w.caixa(0, 73, 2.82, 2.96, 0, .1, LAR); for (let i = 0; i < 12; i++) { const u = 3 + i * 6; if (i === 6) { w.caixa(u - .4, u + 2.6, 0, 2.5, 0, .05, [16, 17, 20]); w.moldura?.(u - .4, 0, u + 2.6, 2.5); } else w.fita(u, u + 2.4, 1.2, 2.2, .8, { cor: ESC, quadro: [170, 172, 176] }); }
  for (let i = 0; i < N; i++) { const x = .8 + i * .82, z = 2.4 + i * .42; O.caixa(x, 15.6, -Y + .4, Y - .4, z, z + .42, CO); for (let j = 0; j < 8; j++) { const a = -Y + 1.1 + j * 9.1; O.caixa(x + .1, x + .62, a, a + 7.9, z + .42, z + .52, LAR); O.caixa(x, x + .1, a, a + 7.9, z + .05, z + .52, LAR); } }
  const zt = 2.4 + N * .42; O.caixa(11.6, 15.6, -Y, Y, zt - .2, zt + 2.5, G2); O.par(11.6, Y, 0, -1).fita(5, 68, zt + .9, zt + 1.9, 1.6, { cor: ESC, quadro: [186, 188, 190] });
  for (const s of [-1, 1]) { const m = O.par(0, s * Y, 1, 0), pr = [[0, -2], [15.6, -2], [15.6, zt + 2.6], [11, zt + 2.6], [0, 2.9]]; m.perfil(pr, -.18, .18, G2); corrimao(m, 0, 2.9, 10.5, zt + 1.3, 0, [190, 60, 30]); }
  for (let i = 0; i <= 12; i++) { const y = -Y + i * 73 / 12, m = O.par(0, y, 1, 0); m.perfil([[-2.6, 11.15], [12, zt + 2.2], [15.6, zt + 2.2], [15.6, zt + 2.8], [12, zt + 2.9], [-2.6, 11.4]], -.16, .16, CO); if (i % 2 === 0 && i && i < 12) O.caixa(11.3, 11.6, y - .17, y + .17, zt, zt + 2.6, CO); }
  { const a = zt + 2.75, q = [[-3, -Y - .8, 11.4], [15.9, -Y - .8, a], [15.9, Y + .8, a], [-3, Y + .8, 11.4]]; O.pol(q.map(p => [p[0], p[1], p[2] + .22]), [92, 90, 88], METAL); O.pol([...q].reverse(), [140, 134, 124]); O.par(-3, Y + .8, 0, -1).caixa(0, 74.6, 11.35, 11.68, -.05, .06, [52, 54, 60]); }
  // bancos de reservas, alambrado e refletores
  for (const y of [13, -13]) { const x = -10.2, m = 6, P = i => { const a = i / m * Math.PI / 2; return [x + 1.5 - 1.5 * Math.sin(a) * 1.0, 0, .5 + 1.5 * Math.cos(a)]; }; for (let i = 0; i < m; i++) { const p = P(i), q = P(i + 1); O.pol([[p[0], y - 4, p[2]], [q[0], y - 4, q[2]], [q[0], y + 4, q[2]], [p[0], y + 4, p[2]]], [70, 150, 206]); } O.caixa(x + 1.45, x + 1.55, y - 4, y + 4, -.4, 2, [70, 150, 206]); O.caixa(x + .7, x + 1.2, y - 3.8, y + 3.8, .4, .48, [40, 44, 50]); }
  for (let i = 0; i <= 30; i++) { const y = -52 + i * 3.6; O.caixa(-7.05, -6.95, y - .05, y + .05, -.6, 1.6, [214, 214, 208]); if (i < 30) for (const h of [.4, .9, 1.45]) O.caixa(-7.02, -6.98, y, y + 3.6, h, h + .03, [170, 174, 176]); }
}
function refletor(G, x, y, z, a) { const O = new Obra(x, y, a, z); O.tronco(0, 0, .32, .18, -1, 21, 8, [92, 84, 76]); for (const h of [18.6, 19.8, 21]) { O.caixa(-.05, .1, -1.9, 1.9, h - .06, h + .06, [80, 82, 84]); for (const s of [-1.5, -.5, .5, 1.5]) O.frusto([.1, .3, s - .2, s + .2], h - .3, [.1, .45, s - .3, s + .3], h + .32, [214, 218, 220]); } G.junta(O); }
function campo(O) {                         // eixo x = largura, y = comprimento
  const B = [244, 244, 242]; for (const s of [-1, 1]) { const y = s * 52.4; for (const u of [-3.66, 3.66]) O.tronco(u, y, .06, .06, O.zc(u, y) - .3, O.zc(u, y) + 2.44, 8, B); const z = O.zc(0, y); O.caixa(-3.72, 3.72, y - .06, y + .06, z + 2.38, z + 2.5, B); for (let i = -12; i <= 12; i++) O.caixa(i * .3 - .008, i * .3 + .008, y + s * 1.6 - .008, y + s * 1.6 + .008, z, z + 1.9, [220, 222, 222]); for (let i = 1; i < 6; i++) O.caixa(-3.66, 3.66, y + s * 1.6 - .008, y + s * 1.6 + .008, z + i * .34, z + i * .34 + .015, [220, 222, 222]); for (const u of [-3.66, 3.66]) O.par(u, y, 0, s).barra(0, z + 2.4, 1.6, z + 1.9, .04, -.02, .02, B); for (const u of [-32.6, 32.6]) { const h = O.zc(u, y); O.tronco(u, y, .025, .02, h, h + 1.5, 5, [240, 200, 40]); O.caixa(u, u + .35, y - .01, y + .01, h + 1.2, h + 1.5, LARA); } }
}
const LARA = [232, 104, 40];

export const montaCentro = chao => ({ obra, poe, bate, troca, placas, solta }) => {
  const comChao = O => { O.zc = (x, y) => chao(...O.mundo(x, y)) - O.z0; return O; };
  let O = comChao(obra(540.6, -979.8, Math.atan2(-.073, -.997), 0, 0)); prefeitura(O, placas); const zf = O.zc(-6, 2);
  for (const r of [[[-3, -5.5], [-10.5, -7.5], [-10.5, 1.2]], [[-2.6, -1.6], [-9.6, 4], [-10.3, 8.6], [-2.6, 6]], [[-2.4, 9.2], [-10.6, 11.6], [-10.6, 19.5], [-2.4, 19.5]]]) canteiro(O, r, zf, .28, [40, 96, 170], { n: 420, cor: [[240, 176, 34], [246, 206, 60], [206, 60, 120], [240, 236, 240], [150, 60, 150]] });
  bandeira(O, -3.4, 12.3, 9.2, 'sc', 0); bandeira(O, -3.4, 13.7, 9.8, 'br', 1.3); bandeira(O, -3.4, 15.1, 9.2, 'rs', 2.6); poe(O);
  bate(O, 0, 41, -10, 1.7, 7.2); bate(O, -2.4, 41, -7.95, 1.45, 11.46); bate(O, 7.8, 41, 1.7, 9.9, 8.7); bate(O, 1.6, 7.9, 3.4, 9.9, 13.3); bate(O, -.2, 1.7, 1.2, 10.4, 4.8);
  { const [x, y] = O.mundo(-6.6, 13.4), E = obra(x, y, -.073); estatua(E, placas); E.z0 += .3; poe(E); bate(E, -.6, .6, -.6, .6, 4.6); }
  troca(34);
  O = comChao(obra(684.5, -989.5, Math.atan2(.44, .9))); praca(O, placas); poe(O); { const z = Math.max(O.zc(12, -26), O.zc(22, -26), O.zc(17.4, -31)); for (const [a, b] of [[2.9, 7.1], [5.4, 5.4], [7.1, 2.9]]) bate(O, 17.4 - a, 17.4 + a, -31 - b, -31 + b, z + 5.65); } bate(O, 28, 33.2, 14.6, 19.4, 4.2); bate(O, 30.4, 36.6, -17, -12, 3.6); for (const [a, b] of [[7.5, 24], [-20, -5.5]]) bate(O, 0, 6, a, b, 4.3); troca(40);
  O = comChao(obra(8, -181, 0)); O.z0 = Math.max(...[[-12, -180], [0, -168], [27, -176], [26, -184], [3, -195], [10, -181]].map(p => chao(...p))) + .12; skate(O, placas); { const [x, y] = local(O, 35, -190.5), M = new Obra(...O.mundo(x, y), -.95, O.z0 + O.zc(x, y)); skatista(M); O.junta(M); } poe(O); bate(O, 25.5, 28.5, -11, -8, 4.4); bate(O, 7.6, 20.4, 15.8, 26.8, 5); troca(34); solta();
  O = comChao(obra(109.6, -811, Math.atan2(.079, -.997), -8, 0)); estadio(O); for (const [x, y] of [[104, -768], [101, -857], [204, -752], [193, -862]]) refletor(O, x, y, chao(x, y), Math.atan2(-797 - y, 158 - x)); poe(O); bate(O, 0, 15.6, -36.6, 36.6, 11.4); troca(48);
  O = comChao(obra(158.2, -799.2, -.0945)); campo(O); poe(O); solta();
  return (tela, fonte) => ({
    pref: tela(1200, 400, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (const [dx, dy, c] of [[7, 8, '#8d9298'], [0, 0, '#2f7fd0']]) { g.fillStyle = c; g.font = `800 158px "Arial Black",Montserrat,${fonte}`; g.fillText('PREFEITURA', 600 + dx, 92 + dy, 900); g.fillText('DE RIO DO SUL', 600 + dx, 236 + dy, 1150); } g.fillStyle = '#4c5a68'; g.font = `700 47px ${fonte}`; g.fillText('CENTRO ADMINISTRATIVO MUNICIPAL', 600, 352, 1150); }),
    negredo: tela(768, 720, g => { g.fillStyle = '#23252a'; g.fillRect(0, 0, 768, 720); g.strokeStyle = '#a08a62'; g.lineWidth = 10; g.strokeRect(16, 16, 736, 688); g.fillStyle = '#d9c79c'; g.textAlign = 'center'; ['BASÍLIO CORRÊA DE NEGREDO', 'HOMENAGEM DA CIDADE', 'AO SEU FUNDADOR,', 'NO ANO DO CINQUENTENÁRIO', 'DE EMANCIPAÇÃO', 'POLÍTICA DO MUNICÍPIO.', 'RIO DO SUL · 15-04-81'].forEach((t, i) => { g.font = `700 ${i ? 52 : 60}px ${fonte}`; g.fillText(t, 384, 104 + i * 88 + (i ? 10 : 0), 690); }); }),
    brasao: tela(420, 486, g => { const c = () => { g.beginPath(); g.moveTo(40, 110); g.lineTo(380, 110); g.lineTo(380, 300); g.quadraticCurveTo(376, 420, 210, 476); g.quadraticCurveTo(44, 420, 40, 300); g.closePath(); }; g.fillStyle = '#f2c62e'; for (let i = 0; i < 5; i++) g.fillRect(62 + i * 64, 26, 40, 76); g.fillRect(50, 66, 320, 40); c(); g.fillStyle = '#fff'; g.fill(); g.save(); c(); g.clip(); g.fillStyle = '#2c8fd6'; g.fillRect(0, 100, 420, 130); g.fillStyle = '#3f9d4a'; g.beginPath(); g.moveTo(0, 250); g.lineTo(120, 170); g.lineTo(210, 225); g.lineTo(310, 160); g.lineTo(420, 250); g.lineTo(420, 310); g.lineTo(0, 310); g.fill(); g.fillStyle = '#f2c62e'; g.fillRect(0, 300, 420, 80); g.fillStyle = '#2c8fd6'; g.fillRect(0, 372, 420, 120); g.restore(); c(); g.lineWidth = 12; g.strokeStyle = '#123a72'; g.stroke(); }),
    eu: tela(620, 560, g => { g.fillStyle = '#f4f4f2'; g.textBaseline = 'alphabetic'; g.font = `900 200px "Arial Black",${fonte}`; g.fillText('EU', 20, 180, 270); g.fillText('SUL', 20, 545, 580); g.font = `900 180px "Arial Black",${fonte}`; g.fillText('RIO DO', 20, 362, 580); g.fillStyle = '#e02c34'; g.beginPath(); g.moveTo(450, 180); g.bezierCurveTo(250, 60, 380, -20, 450, 62); g.bezierCurveTo(520, -20, 650, 60, 450, 180); g.fill(); }),
  });
};

// ---------- rua, calçada, faixas, carros e postes em volta dos pontos ----------
const PINTA = [[236, 238, 240], [236, 238, 240], [196, 200, 204], [120, 124, 130], [34, 36, 40], [34, 36, 40], [168, 32, 34], [34, 66, 120], [208, 206, 196], [92, 30, 34]];
export const estacionados = new Map();   // onde há carro parado, para o modo chão (chaofirme.js) bater nele ou entrar
export const obstaculos = new Map();     // coisa fina ou pessoa parada que só o modo chão contorna: [x, y, raio, base, topo]
export const contorna = (x, y, r, z, h) => { obstaculos.set(Math.round(x * 5) + '_' + Math.round(y * 5), [x, y, r, z, z + h]); };
export function carro(G, x, y, a, z, inc, fixo) {   // fixo: { tipo 0 hatch, 1 utilitário, 2 picape, cor }
  const O = new Obra(x, y, a, z), c = fixo ? fixo.cor : PINTA[(rn() * PINTA.length) | 0], t = fixo ? [.3, .75, .95][fixo.tipo] : rn(), L = t < .7 ? 2 : 2.35, h = t < .62 ? 1.45 : t < .85 ? 1.7 : 1.62, cab = t < .85; void inc; if (x || y) estacionados.set(Math.round(x * 5) + '_' + Math.round(y * 5), { x, y, z, a, t: cab ? +(t > .62) : 2 });
  O.frusto([-L, L, -.84, .84], .27, [-L - .02, L + .02, -.87, .87], .55, c); O.frusto([-L - .02, L + .02, -.87, .87], .55, [-L + .06, L - .14, -.78, .78], .86, c);
  const a0 = cab ? -L + .15 : -.75, a1 = L - 1.15; O.frusto([a0, a1, -.76, .76], .86, [a0 + (cab ? .32 : .2), a1 - .72, -.6, .6], h - .06, [26, 32, 38], VIDRO); O.caixa(a0 + (cab ? .3 : .18), a1 - .7, -.61, .61, h - .07, h, c); if (!cab) { O.caixa(-L + .15, -.85, -.7, .7, .86, .89, [40, 42, 44]); }
  for (const s of [-1, 1]) { for (const e of [-L + .72, L - .74]) { const n = 10, P = (i, r, yy) => [e + r * Math.cos(i * 2 * Math.PI / n), yy, .31 + r * Math.sin(i * 2 * Math.PI / n)], q = Array.from({ length: n }, (_, i) => P(i, .31, s * .885)), k = Array.from({ length: n }, (_, i) => P(i, .17, s * .895)); O.pol(s > 0 ? q.reverse() : q, [24, 25, 27]); O.pol(s > 0 ? k.reverse() : k, [168, 172, 176]); } O.caixa(L - .1, L + .03, s * .62 - .17, s * .62 + .17, .56, .7, [240, 242, 236]); O.caixa(-L - .03, -L + .05, s * .64 - .14, s * .64 + .14, .6, .78, [170, 24, 26]); O.caixa(a1 - .3, a1 - .15, Math.min(s * .84, s * .98), Math.max(s * .84, s * .98), .88, 1, c); }
  O.caixa(L - .02, L + .035, -.4, .4, .42, .54, [40, 42, 44]); G.junta(O.frio());
}
function poste(G, x, y, a, z) { const O = new Obra(x, y, a, z), c = [158, 156, 150]; O.tronco(0, 0, .17, .1, -.5, 9, 8, c); O.caixa(-.05, .05, -1, 1, 8.3, 8.42, [110, 92, 74]); for (const s of [-.9, -.3, .4, .9]) O.tronco(0, s, .04, .04, 8.42, 8.6, 6, [210, 206, 196]); O.caixa(0, 1.9, -.03, .03, 6.9, 6.97, ACO); O.caixa(1.7, 2.35, -.13, .13, 6.84, 6.96, [224, 226, 222]); G.junta(O); lampadaEm(...O.mundo(2.02, 0), z + 6.84); }

export const tapetes = [];   // a textura de cada área só fica na placa de vídeo com a câmera perto; o canvas fica, com o que as zonas pintaram
let esperaT = 0;
/** a cada quadro: solta as texturas longe (o sombreador já não desenha além de 640 m) e devolve as que chegaram perto, uma por vez, num quadro folgado */
export function passoTapetes(render, x, y, h, dt) {
  let quer = null, melhor = 1e9;
  for (const t of tapetes) {
    const d = Math.hypot(Math.max(Math.abs(x - t.cx) - t.m, 0), Math.max(Math.abs(y - t.cy) - t.m, 0), h);
    if (t.ma.visible && d > 860) { t.ma.visible = t.tx.userData.viva = false; t.tx.dispose(); }
    else if (!t.ma.visible && d < 760 && d < melhor) { melhor = d; quer = t; }
  }
  if (!quer) { esperaT = 0; return; }
  if ((esperaT += dt) < .4 && dt > .024 && melhor > 640) return;
  esperaT = 0; render.initTexture(quer.tx); quer.ma.visible = quer.tx.userData.viva = true;
}

export const matObjeto = remendo => remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'rua3d', {}, { vCab: 'attribute vec4 aCor; varying vec3 vCorM; flat varying float vMat;', vPos: 'vCorM = aCor.rgb / 255.; vMat = aCor.a;', fCab: 'varying vec3 vCorM; flat varying float vMat;', fCor: 'diffuseColor.rgb = pow(vCorM, vec3(2.2));', fLuz: 'if (vMat > .5) { vec3 V = normalize(vWP - cameraPosition), nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), rf = reflect(V, nW); outgoingLight = mix(outgoingLight, pow(ceu(vec3(rf.x, abs(rf.y), rf.z)), vec3(2.2)), .14 + .7 * pow(1. - abs(dot(V, nW)), 4.)); }' });
// sombra pintada sob os carros no celular: preto translúcido de borda suave, assentado nos quatro cantos sobre os triângulos do relevo
function sombraCarro(lista, chao, x, y, a) {
  const alt = (x, y) => { const i = Math.floor((x + 5200) / 8) * 8 - 5200, j = Math.floor((y + 5200) / 8) * 8 - 5200, f = (x - i) / 8, g = (y - j) / 8, p = chao(i, j), q = chao(i + 8, j + 8);
    return f >= g ? p + (chao(i + 8, j) - p) * f + (q - chao(i + 8, j)) * g : p + (q - chao(i, j + 8)) * f + (chao(i, j + 8) - p) * g; };
  const c = Math.cos(a), s = Math.sin(a), v = [[-2.55, -1.25, 0, 0], [2.55, -1.25, 1, 0], [2.55, 1.25, 1, 1], [-2.55, 1.25, 0, 1]].map(([u, w, U, V]) => { const X = x + u * c - w * s, Y = y + u * s + w * c; return [X, alt(X, Y) + .05, -Y, U, V]; });
  for (const i of [0, 1, 2, 0, 2, 3]) lista.push(v[i]);
}
let matSombra = null;
function malhaSombra(v) {
  if (!matSombra) {
    const t = document.createElement('canvas'); t.width = t.height = 64; const g = t.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.filter = 'blur(5px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(8, 9, 48, 46, 12); g.fill();
    matSombra = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .38, alphaMap: new THREE.CanvasTexture(t), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 });
  }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v.flatMap(p => p.slice(0, 3))), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(v.flatMap(p => p.slice(3))), 2));
  const m = new THREE.Mesh(ge, matSombra); m.renderOrder = .7; m.matrixAutoUpdate = false; return m;
}
export function montaRuas({ vias, cena, chao, remendo, topoPredio, aniso, lado, toque }) {
  const matObj = matObjeto(remendo);
  for (const nome in vias) {
    const { c: [cx, cy, m], v, r: remendos = [] } = vias[nome], carros = v.filter(w => !['footway', 'path', 'pedestrian'].includes(w[0])), pts = w => { const a = []; for (let i = 0; i < w[4].length; i += 2) a.push([w[4][i], w[4][i + 1]]); return a; };
    // pintura
    const cv = document.createElement('canvas'); const la = Math.round(Math.min(lado, Math.max(1024, lado * m / 210))); cv.width = cv.height = la; const g = cv.getContext('2d', { willReadFrequently: true }), k = la / (2 * m); /* no processador: a zona que entra pinta por cima, e reenviar um tapete desenhado na placa travava 300 ms */ g.setTransform(k, 0, 0, -k, la / 2 - cx * k, la / 2 + cy * k); g.lineJoin = g.lineCap = 'round';
    const traco = (w, l, cor) => { g.strokeStyle = cor; g.lineWidth = l; g.beginPath(); pts(w).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }, urb = w => w[1] > 5 && !w[0].startsWith('trunk') && nome !== 'sede';
    const ASF = nome === 'sede' ? ['#7d7b76', '#a19b8e', '#86837c'] : ['#6e6d6a', '#8d877c', '#9d8a6c'];
    if (nome === 'centro') {           // piso das duas praças
      const pol = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
      pol([[672, -966], [719, -938], [745, -987], [747, -1003], [711, -1028], [694, -1016]], '#a39c90'); pol([[538, -964], [556, -966], [558, -1006], [541, -1006]], '#b7b1a5'); g.save(); g.beginPath(); for (const p of [[672, -966], [719, -938], [745, -987], [747, -1003], [711, -1028], [694, -1016]]) g.lineTo(...p); g.closePath(); g.clip(); g.lineWidth = .09; g.strokeStyle = 'rgba(70,64,56,.5)'; g.beginPath(); for (let i = -60; i < 60; i += 1.2) { g.moveTo(710 + i * .9 - 60 * -.44, -985 + i * .44 - 60 * .9); g.lineTo(710 + i * .9 + 60 * -.44, -985 + i * .44 + 60 * .9); g.moveTo(710 - i * .44 - 54, -985 + i * .9 - 26.4); g.lineTo(710 - i * .44 + 54, -985 + i * .9 + 26.4); } g.stroke(); g.restore();
      pol([[726, -990], [734, -984], [742, -996], [734, -1003]], '#cdb98c'); g.strokeStyle = '#a4553f'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(543, -984); g.lineTo(556, -976); g.moveTo(543, -984); g.lineTo(556, -989); g.moveTo(543, -986); g.lineTo(556, -996); g.stroke();
    }
    if (nome === 'estadio') {
      g.save(); g.translate(158.2, -799.2); g.rotate(-.0945); const oval = (w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(-w, -h, 2 * w, 2 * h, Math.min(w, 30)); g.fill(); }; oval(44, 73, '#b9a583'); oval(41.5, 70, '#c9b692'); g.strokeStyle = 'rgba(240,236,224,.5)'; g.lineWidth = .1; for (const e of [38, 39.2, 40.4]) { g.beginPath(); g.roundRect(-e, -e - 28.5, 2 * e, 2 * e + 57, 28); g.stroke(); }
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#5f8c38' : '#6c9a42'; g.fillRect(-34.5, -55 + i * 6.875, 69, 6.9); } g.strokeStyle = g.fillStyle = '#f2f2ea'; g.lineWidth = .14; g.strokeRect(-32.6, -52.4, 65.2, 104.8); g.beginPath(); g.moveTo(-32.6, 0); g.lineTo(32.6, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 9.15, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, .25, 0, 7); g.fill();
      for (const s of [-1, 1]) { g.strokeRect(-20.16, s > 0 ? 35.9 : -52.4, 40.32, 16.5); g.strokeRect(-9.16, s > 0 ? 46.9 : -52.4, 18.32, 5.5); g.beginPath(); g.arc(0, s * 41.4, .22, 0, 7); g.fill(); const a = Math.acos(5.5 / 9.15), m = s > 0 ? -Math.PI / 2 : Math.PI / 2; g.beginPath(); g.arc(0, s * 41.4, 9.15, m - a, m + a); g.stroke(); } g.restore();
    }
    if (nome === 'skate') {            // quadras de areia ao lado da pista
      g.lineJoin = 'miter'; g.fillStyle = '#d3bd8e'; g.beginPath(); for (const p of [[33, -149], [65, -150], [64, -174], [32, -173]]) g.lineTo(...p); g.closePath(); g.fill(); g.strokeStyle = '#2f62b0'; g.lineWidth = .14; g.save(); g.translate(41, -161); g.rotate(-.045); g.strokeRect(-6.3, -9.6, 12.6, 19.2); g.restore(); g.save(); g.translate(56, -161.4); g.rotate(-.045); g.strokeRect(-4, -8, 8, 16); g.restore(); g.lineJoin = 'round';
    }
    if (nome === 'parque') pintaParque(g, 0); if (nome === 'quadras') pintaParque(g, 'quadras'); if (nome === 'elevado') pintaParque(g, 'elevado'); if (nome === 'campo') pintaSede(g, nome);
    for (const w of v) if (urb(w)) traco(w, w[1] + 4.6, '#aaa59b'); for (const w of v) if (urb(w)) traco(w, w[1] + .5, '#d2cfc6'); for (const w of v) if (!carros.includes(w)) traco(w, w[1], '#b3ada1');
    for (const w of carros) if (w[0].startsWith('trunk')) { traco(w, w[1] + 1.2, '#7d7b76'); } for (const w of carros) traco(w, w[1], ASF[w[2]]);
    for (const [piso, ...c] of remendos) { g.fillStyle = ASF[piso]; g.beginPath(); for (let i = 0; i < c.length; i += 2) g.lineTo(c[i], c[i + 1]); g.fill(); }      // encontro de pisos diferentes: a rua principal por cima (_scripts/encontros.py)
    // cruzamentos: onde três ou mais pontas de rua se encontram
    const no = new Map(); for (const w of carros) { const p = pts(w); p.forEach((q, i) => { const c = q.join(); for (const j of [i - 1, i + 1]) if (p[j]) (no.get(c) || no.set(c, []).get(c)).push([p[j], w]); }); } const cruz = [...no].filter(([, l]) => l.length > 2).map(([c, l]) => [c.split(',').map(Number), l, Math.max(...l.map(([, w]) => w[1])) / 2 + 1]), pertoCruz = (x, y, d) => cruz.some(([q]) => (q[0] - x) ** 2 + (q[1] - y) ** 2 < d * d);
    // linha pintada não atravessa cruzamento: a linha vira os pedaços que ficam fora dele
    const risca = q => { let l = 0; g.beginPath(); for (let i = 0; i + 1 < q.length; i++) { const [a, b] = [q[i], q[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5)); for (let j = i ? 1 : 0; j <= n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n; if (cruz.some(([c, , r]) => (c[0] - x) ** 2 + (c[1] - y) ** 2 < r * r)) l = 0; else if (l) g.lineTo(x, y); else { g.moveTo(x, y); l = 1; } } } g.stroke(); };
    // meio da faixa de pedestre em cima de outra rua (que não a dela, w): essa faixa não é pintada
    const noutra = (x, y, ux, uy, w) => carros.some(o => o !== w && pts(o).some((b, i, p) => { if (!i) return false; const a = p[i - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, vx = (b[0] - a[0]) / l, vy = (b[1] - a[1]) / l, t = (x - a[0]) * vx + (y - a[1]) * vy; return Math.abs(ux * vx + uy * vy) < .8 && t > 0 && t < l && Math.abs((y - a[1]) * vx - (x - a[0]) * vy) < o[1] / 2; }));
    g.lineCap = 'butt'; for (const w of carros) { if (w[1] < 7 || w[2] || (nome === 'sede')) continue; const pista = w[0].startsWith('trunk'); if (!w[3]) { g.setLineDash(pista ? [] : [3, 3]); g.strokeStyle = 'rgba(226,182,60,.85)'; g.lineWidth = .16; risca(pts(w)); } g.setLineDash([]); if (pista) { const p = pts(w); for (const s of [-1, 1]) { g.strokeStyle = 'rgba(236,236,230,.85)'; g.lineWidth = .16; risca(p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = q[0] - (b[1] - a[1]) / l * s * (w[1] / 2 - .5), y = q[1] + (b[0] - a[0]) / l * s * (w[1] / 2 - .5); return [x, y]; })); } } }
    if (nome === 'centro' || nome === 'urbana') for (const [q, l] of cruz) for (const [p, w] of l) { if (w[1] < 7) continue; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < 13) continue; const ux = (p[0] - q[0]) / d, uy = (p[1] - q[1]) / d, a = 6.4; if (noutra(q[0] + ux * (a + 1.5), q[1] + uy * (a + 1.5), ux, uy, w)) continue; g.strokeStyle = '#e9e7df'; g.lineWidth = .42; g.beginPath(); for (let s = -w[1] / 2 + .6; s < w[1] / 2 - .3; s += .95) { g.moveTo(q[0] + ux * a - uy * s, q[1] + uy * a + ux * s); g.lineTo(q[0] + ux * (a + 3) - uy * s, q[1] + uy * (a + 3) + ux * s); } g.stroke(); }
    if (nome === 'sede') pintaSede(g, nome); if (nome === 'parque') pintaParque(g, 1); if (nome === 'tunel' || nome === 'skate' || nome === 'elevado') pintaTunel(g); pintaBairros(g, nome);
    const tx = new THREE.CanvasTexture(cv); cv.tx = tx; tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = aniso; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
    // mesma malha de 8 m do relevo, para colar sem flutuar
    const G0 = v => Math.floor((v + 5200) / 8), i0 = G0(cx - m), i1 = G0(cx + m) + 1, j0 = G0(cy - m), j1 = G0(cy + m) + 1, N = i1 - i0 + 1, P = [], X = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * 8 - 5200, y = j * 8 - 5200; P.push(x, chao(x, y) + .02, -y); } for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < i1 - i0; i++) { const a = j * N + i; X.push(a, a + 1, a + N + 1, a, a + N + 1, a + N); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setIndex(X); ge.computeVertexNormals();
    const mt = remendo(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), 'tapete', { uP: { value: tx }, uA: { value: new THREE.Vector3(cx - m, -(cy + m), 2 * m) } }, { fCab: 'uniform sampler2D uP; uniform vec3 uA;', fCor: `vec2 q = (vWP.xz - uA.xy) / uA.z; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) discard; vec4 t = texture2D(uP, q); if (t.a < .02) discard; float dC = distance(vWP, cameraPosition), pt = 1. - smoothstep(20., 140., dC);
      vec2 b = smoothstep(vec2(0.), vec2(.06), q) * smoothstep(vec2(0.), vec2(.06), 1. - q); t.rgb *= .84 + .22 * ru2(vWP.xz * .28) + .10 * ru2(vWP.xz * 1.9) + pt * .16 * (h21(floor(vWP.xz * 18.)) - .5); diffuseColor = vec4(t.rgb, t.a * b.x * b.y * (1. - smoothstep(420., 640., dC)));` });
    const ma = new THREE.Mesh(ge, mt); ma.receiveShadow = true; ma.renderOrder = nome === 'quadras' ? .6 : nome === 'tunel' ? .55 : .5; ma.matrixAutoUpdate = false; ma.visible = false; cena.add(ma); tapetes.push({ ma, tx, cx, cy, m });
    // carros estacionados e postes, só onde cabe
    const cad = POSTES_CADASTRO[nome];      // onde há lista da camada pública, o site não inventa poste
    const sombras = [], O = new Obra(0, 0, 0, 0), livre = (x, y, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => topoPredio(x + a, y + b) < -1e8), postos = []; let nc = 0;
    for (const w of carros) { if (w[0] === 'service' || w[0].includes('link') || w[0].startsWith('trunk') || w[1] < 6) continue; const p = pts(w); let falta = 8, sp = 14; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, ang = Math.atan2(uy, ux);
      for (let s = falta; s < l; s += 5.6) { for (const e of [-1, 1]) { const x = a[0] + ux * s - uy * e * (w[1] / 2 - 1.05), y = a[1] + uy * s + ux * e * (w[1] / 2 - 1.05); if (Math.abs(x - cx) > m * .93 || Math.abs(y - cy) > m * .93 || rn() > (nome === 'centro' ? .62 : nome === 'sede' ? .03 : .3) * (toque ? .7 : 1) || pertoCruz(x, y, 13) || naFila(x, y) || semCarro(x, y) || !livre(x, y, 1.6)) continue; const rumo = ang + (e > 0 && !w[3] ? Math.PI : 0); carro(O, x, y, rumo, chao(x, y) + .03); nc++;
        if (toque) sombraCarro(sombras, chao, x, y, rumo); } } falta = Math.max(3, 5.6 - (l - falta) % 5.6);
      for (; sp < l && !cad; sp += 33) { const x = a[0] + ux * sp - uy * (w[1] / 2 + .6), y = a[1] + uy * sp + ux * (w[1] / 2 + .6); if (Math.abs(x - cx) > m || Math.abs(y - cy) > m || pertoCruz(x, y, 6) || naFila(x, y, 3.6) || semCarro(x, y) || livreTunel(x, y) || Math.hypot(x + 60, y + 218) < 26 || !livre(x, y, .5) || postos.some(q => Math.hypot(q[0] - x, q[1] - y) < 18)) continue; postos.push([x, y]); poste(O, x, y, ang - Math.PI / 2, chao(x, y)); } sp -= l; } }
    for (const [x, y, a] of cad || []) if (livre(x, y, .25)) { postos.push([x, y]); poste(O, x, y, a, chao(x, y)); }
    if (O.p.length) { const ob = O.malha(matObj); if (toque) ob.castShadow = false; cena.add(ob); } /* no celular os carros e postes não projetam sombra: seriam desenhados duas vezes */ if (sombras.length) cena.add(malhaSombra(sombras)); (window.ruas3d ||= {})[nome] = [nc, postos.length, O.p.length / 9];
  }
}
