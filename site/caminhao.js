// Caminhão-baú entalado no túnel do Fundo Canoas, sentido bairro → centro: o baú tem 3,95 m e o arco, na faixa dele, uns 3,7 m. Cena ilustrativa, sem marca nem placa.
import * as THREE from './vendor/three.min.js';
import { Obra } from './marcos.js';
import { tubo, matObjeto, contorna } from './centro.js';
import { doTunel } from './tunel.js';

const A0 = -7.4, B0 = -2.15, X1 = -1.3, X0 = -7.5, PORTAL = -2.65, H = 3.95;   // eixo da frente em a = A0; o baú vai de X0 a X1; PORTAL = boca do túnel, tudo medido a partir do eixo
/** onde para o primeiro carro atrás dele (a, no eixo do túnel) */
export const FIM_FILA = -20.2;
export function montaCaminhao({ cena, chao, remendo, registra }) {
  const [ox, oy] = doTunel(A0, B0), [cx, cy] = doTunel(A0 - 5.2, B0), z0 = chao(ox, oy) + .1, cai = (z0 - chao(cx, cy) - .1) / 5.2, rumo = Math.atan2(-14, 26), T = new Obra(ox, oy, rumo, z0);
  const AZUL = [38, 84, 150], BAU = [226, 226, 218], BAU2 = [206, 207, 200], PRETO = [28, 29, 31], FERRO = [70, 72, 76], VID = [26, 32, 38];
  // chassi, para-choques, tanque e rodas
  for (const y of [-.45, .45]) T.caixa(-7.4, 1, y - .08, y + .08, .62, .86, FERRO); T.caixa(-7.62, -7.45, -1.15, 1.15, .42, .6, [214, 214, 208]); for (let i = 0; i < 6; i++) T.caixa(-7.64, -7.61, -1.15 + i * .383, -1.15 + (i + 1) * .383, .43, .59, i % 2 ? [240, 240, 236] : [190, 30, 30]); T.caixa(-3, -1.9, .55, 1.1, .5, 1, [150, 152, 156]);
  const roda = (x, y, l) => { const n = 14, f = Math.sign(y), P = (i, r, yy) => [x + r * Math.cos(i * 6.2832 / n), yy, .5 + r * Math.sin(i * 6.2832 / n)]; for (let i = 0; i < n; i++) T.pol([P(i, .5, y), P(i + 1, .5, y), P(i + 1, .5, y - f * l), P(i, .5, y - f * l)], PRETO); for (const [r, d, c] of [[.5, 0, PRETO], [.3, .012, [176, 178, 182]], [.12, .03, FERRO]]) { const q = Array.from({ length: n }, (_, i) => P(i, r, y + f * d)); T.pol(f > 0 ? q.reverse() : q, c); } };
  for (const e of [-1, 1]) { roda(0, e * 1.18, .3); roda(-5.2, e * 1.2, .62); T.caixa(-5.85, -4.55, e * 1.0 - .22, e * 1.0 + .22, 1.03, 1.07, PRETO); }
  // cabine avançada
  T.caixa(-.95, 1.25, -1.12, 1.12, .55, 1.42, AZUL); T.frusto([-.95, 1.25, -1.12, 1.12], 1.42, [-.95, .98, -1.02, 1.02], 2.45, AZUL); T.caixa(-.95, .98, -1.02, 1.02, 2.45, 2.6, AZUL); T.caixa(1.2, 1.36, -1.14, 1.14, .4, .78, [58, 60, 64]); T.pol([[1.22, -.98, 1.53], [1.22, .98, 1.53], [1.02, .9, 2.38], [1.02, -.9, 2.38]], VID, 1); T.caixa(1.24, 1.28, -.7, .7, .86, 1.24, PRETO); for (let i = 0; i < 3; i++) T.caixa(1.27, 1.3, -.68, .68, .92 + i * .11, .95 + i * .11, [170, 172, 176]);
  for (const e of [-1, 1]) { const y = z => e * (1.13 - (z - 1.42) * .097); T.pol([[-.15, y(1.55), 1.55], [.95, y(1.55), 1.55], [.82, y(2.3), 2.3], [-.15, y(2.3), 2.3]], VID, 1); T.caixa(1.24, 1.3, e * .88 - .16, e * .88 + .16, .88, 1.1, [244, 244, 236]); tubo(T, [.95, e * 1.08, 2.1], [1.1, e * 1.36, 2.05], .02, .02, PRETO, 4); T.caixa(1.05, 1.13, e * 1.4 - .1, e * 1.4 + .1, 1.6, 2.1, PRETO); T.caixa(-.2, .5, e * 1.12 - .06, e * 1.12 + .06, .42, .5, FERRO); }
  // baú: inteiro até a boca do túnel; dali para dentro o canto de cima cedeu contra o arco
  const Y = 1.25, zb = .98, sec = (x, [e, d, m]) => [[x, -Y, zb], [x, Y, zb], [x, Y - d[0], d[1]], [x, m[0], m[1]], [x, -Y + e[0], e[1]]];
  const N = [[0, H], [0, H], [0, H]], CORTES = [[X0, N], [PORTAL - 1.5, N], [PORTAL - .75, [[.02, 3.93], [0, H], [-.1, 4.0]]], [PORTAL - .22, [[-.1, 4.02], [-.02, H + .04], [-.2, 4.2]]], [PORTAL + .1, [[.22, 3.38], [.02, H], [-.3, 3.9]]], [PORTAL + .55, [[.3, 3.22], [.04, 3.92], [-.45, 3.62]]], [X1, [[.26, 3.3], [.03, 3.92], [-.4, 3.72]]]];
  for (let i = 1; i < CORTES.length; i++) { const a = sec(...CORTES[i - 1]), b = sec(...CORTES[i]); for (let j = 0; j < 5; j++) { const k = (j + 1) % 5, c = j === 0 ? FERRO : i % 2 ? BAU : BAU2; T.pol([a[j], b[j], b[k]], c); T.pol([a[j], b[k], a[k]], c); } }
  T.pol(sec(...CORTES.at(-1)), BAU2); T.pol(sec(...CORTES[0]), BAU);
  for (const e of [-1, 1]) { for (let x = X0 + .35; x < PORTAL - .8; x += .62) T.caixa(x, x + .035, e * Y - .02, e * Y + .02, 1.05, 3.88, [198, 199, 192]); T.caixa(X0, X1, e * Y - .03, e * Y + .03, zb, 1.07, [120, 122, 126]); for (let i = 0; i < 9; i++) T.caixa(X0 + .2 + i * .66, X0 + .5 + i * .66, e * Y - .035, e * Y + .035, 1.1, 1.17, i % 2 ? [240, 240, 236] : [196, 30, 30]); }
  for (const [x, y, z, a, b, c] of [[PORTAL - .1, -.95, 4.0, .5, .55, .32], [PORTAL - .25, -.35, 4.12, .42, .5, .3], [PORTAL + .02, .1, 3.98, .3, .35, .2]]) T.pol([[x, y - b / 2, z], [x, y + b / 2, z + .03], [x - a, y + b * .35, z + c], [x - a * .8, y - b * .3, z + c * .7]], [184, 186, 184]);   // chapa rasgada
  // portas de trás e lanternas
  T.caixa(X0 - .03, X0, -1.18, -.02, 1.08, 3.86, BAU2); T.caixa(X0 - .03, X0, .02, 1.18, 1.08, 3.86, BAU2); for (const y of [-.75, -.25, .25, .75]) T.caixa(X0 - .07, X0 - .03, y - .02, y + .02, 1.1, 3.8, [150, 152, 156]); for (const y of [-.5, .5]) T.caixa(X0 - .09, X0 - .03, y - .22, y + .22, 1.7, 1.75, [110, 112, 116]);
  for (const e of [-1, 1]) { T.caixa(X0 - .08, X0, e * .95 - .18, e * .95 + .18, .7, .9, [150, 22, 24]); T.caixa(X0 - .05, X0 - .02, e * .8 - .3, e * .8 + .3, 1.12, 1.2, [196, 30, 30]); }
  const assenta = O => { for (let i = 0; i < O.p.length; i += 3) { const x = (O.p[i] - ox) * Math.cos(rumo) + (-O.p[i + 2] - oy) * Math.sin(rumo); O.p[i + 1] += cai * x; } return O; };   // acompanha a descida da rua
  assenta(T);
  // triângulo e motorista de mãos na cabeça, no chão de verdade
  const G = new Obra(0, 0, 0, 0), noChao = (a, b) => { const [x, y] = doTunel(a, b); return [x, y, chao(x, y) + .1]; };
  { const [x, y, z] = noChao(-18, B0 + .1), R = new Obra(x, y, rumo, z), q = [[-.32, .06], [.32, .06], [0, .62]]; for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3]; tubo(R, [0, ...a], [0, ...b], .045, .045, [220, 34, 28], 5); } R.caixa(-.14, .14, -.3, .3, 0, .04, PRETO); G.junta(R.frio()); }
  { const [x, y, z] = noChao(-16.1, -3.75); contorna(x, y, .4, z, 1.8); const M = new Obra(x, y, rumo + .25, z), PELE = [196, 142, 110], CAL = [52, 60, 86], CAM = [222, 150, 48]; for (const e of [-1, 1]) { tubo(M, [0, e * .12, .86], [.02, e * .14, .45], .085, .07, CAL, 7); tubo(M, [.02, e * .14, .45], [0, e * .14, .08], .07, .055, CAL, 7); M.caixa(-.08, .19, e * .14 - .055, e * .14 + .055, 0, .1, PRETO); tubo(M, [0, e * .2, 1.42], [.02, e * .42, 1.6], .06, .05, CAM, 6); tubo(M, [.02, e * .42, 1.6], [.02, e * .13, 1.83], .045, .035, PELE, 6); M.esfera(.02, e * .12, 1.83, .05, PELE); } tubo(M, [0, 0, .84], [0, 0, 1.2], .17, .18, CAM, 9); tubo(M, [0, 0, 1.2], [0, 0, 1.47], .18, .15, CAM, 9); tubo(M, [0, 0, 1.45], [0, 0, 1.58], .06, .06, PELE, 7); M.esfera(.01, 0, 1.68, .115, PELE, 1.15); M.esfera(-.01, 0, 1.74, .12, [58, 42, 34], .8); G.junta(M.frio()); }
  const mat = matObjeto(remendo); cena.add(T.malha(mat), G.malha(mat));
  // pisca-alerta: acende e apaga os quatro cantos
  const L = new Obra(ox, oy, rumo, z0); for (const e of [-1, 1]) { L.caixa(1.25, 1.33, e * 1.06 - .08, e * 1.06 + .08, .88, 1.1, [255, 170, 30]); L.caixa(X0 - .12, X0 - .06, e * 1.1 - .1, e * 1.1 + .1, .68, .92, [255, 170, 30]); L.caixa(X0 - .06, X0, e * 1.1 - .07, e * 1.1 + .07, 3.7, 3.8, [255, 170, 30]); }
  const luz = new THREE.Mesh(assenta(L).malha(mat).geometry, new THREE.MeshBasicMaterial({ color: 0xffa51e, side: THREE.DoubleSide })); luz.matrixAutoUpdate = false; cena.add(luz);
  registra([[X0, -Y], [X1, -Y], [X1, Y], [X0, Y]].map(q => T.mundo(...q)), z0 + H + cai * (X0 + X1) / 2); registra([[X1, -1.1], [1.3, -1.1], [1.3, 1.1], [X1, 1.1]].map(q => T.mundo(...q)), z0 + 2.6);
  let t = 0; return { passo(dt) { t = (t + dt) % .8; luz.visible = t < .42; } };
}
