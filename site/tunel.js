// Túnel do Fundo Canoas: Estrada Boa Esperança por baixo da BR-470. Arco de chapa corrugada, muros amarelos, altura máxima de 3,30 m. Formas e cores vistas em fotos de notícia (só referência).
// O relevo é uma grade de 8 m: escava() abre a passagem nele e montaTunel() refaz o aterro da rodovia por cima.
import * as THREE from './vendor/three.min.js';
import { Obra } from './marcos.js';
import { carro, tubo, matObjeto, contorna } from './centro.js';

const CX = -85, CY = -207.3, ANG = Math.atan2(-14, 26), C = Math.cos(ANG), S = Math.sin(ANG), BR = 8.9, MEIO = 10, VAO = 5, ALT = 4.75;
export const paraTunel = (x, y) => [(x - CX) * C + (y - CY) * S, -(x - CX) * S + (y - CY) * C], doTunel = (a, b) => [CX + a * C - b * S, CY + a * S + b * C];
const piso = a => 3.45 + (a < -8 ? Math.min(1.7, (-8 - a) * .085) : a > 8 ? -Math.min(1.1, (a - 8) * .055) : 0);
const PRE = new Map();                  // relevo antes de escavar
let antes = null;
export function escava(Z, zBase) {
  for (let j = 600; j < 650; j++) for (let i = 625; i < 655; i++) PRE.set(j * 1301 + i, Z[j * 1301 + i] / 50 + zBase);
  antes = (x, y) => { const a = (x + 5200) / 8, b = (y + 5200) / 8, i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * 1301 + i, p = q => PRE.get(q) ?? 5; return (p(k) * (1 - f) + p(k + 1) * f) * (1 - g) + (p(k + 1301) * (1 - f) + p(k + 1302) * f) * g; };
  for (const k of PRE.keys()) { const [a, b] = paraTunel(k % 1301 * 8 - 5200, (k / 1301 | 0) * 8 - 5200); if (a > -30 && a < 30 && Math.abs(b) < 9.5) Z[k] = Math.round((piso(a) - zBase) * 50); else if (Math.abs(a) < 15 && Math.abs(b) < 17) Z[k] = Math.min(Z[k], Math.round((piso(a) + 1.5 - zBase) * 50)); }
}
export const livreTunel = (x, y) => { const [a, b] = paraTunel(x, y); return Math.abs(a) < 34 && Math.abs(b) < 11 || Math.abs(a) < 17 && Math.abs(b) < 40; };

// da rótula do Fundo Canoas ao elevado (LESTE) e do pé da alça do elevado até a rótula (OESTE); sentidos conferidos no OpenStreetMap
const PONTOS = [[-450.3, 106], [-421, 89.5], [-392.9, 72.4], [-376.4, 59.1], [-360.1, 38.7], [-340.4, 3.3], [-314.2, -40.6], [-289.5, -76.5], [-265.4, -105.1], [-255.7, -115.1], [-236.8, -129.8], [-209, -146], [-170, -168.4], [-150, -178.5], [-132, -190.5], [-118, -198.5], doTunel(-22, -2.3), doTunel(-10, -2.3), doTunel(0, -2.3), doTunel(10, -2.3), [-65.5, -219.6], [-57, -225.5], [-51, -231], [-46, -239], [-44, -248], [-41.6, -273.4], [-38.6, -300.6], [-35.4, -327], [-31, -337.5], [-25.5, -344.5], [-18, -348.3], [-10, -350]];
const OESTE = [[75, -258], [75.6, -247], [76, -238], [73.4, -224], [70.8, -216.6], [66.5, -210.4], [59, -205.6], [51, -203.6], [43, -203], [33, -203.8], [16, -209.7], [1, -215.6], [-8, -218.6], [-19, -221.4], [-35, -221.9], [-46, -221.4], [-56, -218], doTunel(10, 2.3), doTunel(0, 2.3), doTunel(-10, 2.3), doTunel(-20, 2.4), [-120, -188.4], [-147.3, -173.8], [-167.4, -162.1], [-198.1, -143.7], [-233.4, -124.7], [-251.1, -111.4], [-262.6, -100.5], [-275, -86.6], [-303.1, -49.1], [-318.3, -24.4], [-331.8, -1.8], [-357.3, 42.6], [-364.8, 53.7], [-382.2, 70.6], [-400.5, 83.1], [-421, 95.6], [-433.9, 105.5]], SAIDA = [[-440, 111.6], [-439.1, 116.4], [-440.6, 121.7], [-446, 126], [-452.8, 126], [-459, 122.4], [-466, 119.6], [-477.9, 121.8], [-496, 134], [-521.6, 151.8]];
const curva = L => { const c = new THREE.CatmullRomCurve3(L.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'); c.arcLengthDivisions = 1500; return c.getSpacedPoints(Math.round(c.getLength() / 1.6)).map(p => [p.x, p.y]); };
// quem vem do centro (Rua Rinaldo Mezadri, por baixo do elevado) e sobe para o elevado pela Princesa Isabel: abastece a fila de lá enquanto o caminhão tranca o túnel
const CENTRO = [[38, -353], [38, -337], [36.5, -285], [34.4, -235], [31.4, -223.5], [26, -216.6], [16.4, -212.9], [1.6, -218.8], [-7.4, -221.8], [-18.4, -225], [-27.4, -228], [-34.5, -233], [-39.5, -240]];
/** caminhos das filas no chão, [x, y] a cada ~1,6 m */
export const caminhoChao = () => curva(PONTOS), caminhoOeste = () => curva([...OESTE, ...SAIDA]), caminhoCentro = () => curva([...CENTRO, ...PONTOS.slice(PONTOS.findIndex(p => p[0] === -44))]), ROTULA = [-449.4, 116.3];
let trilha; export const naFila = (x, y, r = 5.5) => { trilha ||= [...caminhoChao(), ...caminhoOeste(), ...caminhoCentro()]; return trilha.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r); };

/** pintura do piso da passagem e do que sobrou da foto em volta */
export function pintaTunel(g) {
  const p = r => { g.beginPath(); r.map(q => doTunel(...q)).forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
  g.fillStyle = '#6d7a41'; p([[-19, -20], [19, -20], [19, 20], [-19, 20]]); g.fillStyle = '#a7a195'; p([[-24, -6], [24, -6], [24, 6], [-24, 6]]); g.fillStyle = '#6b6a67'; p([[-27, -4.6], [27, -4.6], [27, 4.6], [-27, 4.6]]);
  g.lineWidth = .16; g.lineCap = 'butt'; g.strokeStyle = '#e2b13a'; for (const d of [-.14, .14]) { g.beginPath(); g.moveTo(...doTunel(-26, d)); g.lineTo(...doTunel(24, d)); g.stroke(); } g.strokeStyle = '#ecebe4'; for (const d of [-4.3, 4.3]) { g.beginPath(); g.moveTo(...doTunel(-24, d)); g.lineTo(...doTunel(24, d)); g.stroke(); }
  g.fillStyle = '#ecebe4'; for (let i = -4; i <= 4; i++) p([[17.5, i - .28], [20.5, i - .28], [20.5, i + .28], [17.5, i + .28]]); g.lineCap = 'round';
}

export function placasTransito() {      // um canvas só: 4 x 2 células de 256
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), F = '"Barlow Semi Condensed",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const roda = (x, y, t, s, f = 104) => { g.fillStyle = '#c4231f'; g.beginPath(); g.arc(x, y, 124, 0, 7); g.fill(); g.fillStyle = '#f7f7f4'; g.beginPath(); g.arc(x, y, 98, 0, 7); g.fill(); g.fillStyle = '#141414'; g.font = `700 ${f}px ${F}`; g.fillText(t, x, y + 6); if (s) for (const e of [-1, 1]) { g.beginPath(); g.moveTo(x - 22, y + e * 88); g.lineTo(x + 22, y + e * 88); g.lineTo(x, y + e * 60); g.fill(); } };
  roda(128, 128, '3,3 m', 1, 76); roda(384, 128, '50', 0, 124); roda(640, 128, '', 0); g.lineWidth = 20; g.strokeStyle = '#141414'; g.beginPath(); g.moveTo(668, 190); g.lineTo(668, 118); g.lineTo(610, 118); g.stroke(); g.fillStyle = '#141414'; g.beginPath(); g.moveTo(616, 86); g.lineTo(616, 150); g.lineTo(572, 118); g.fill(); g.strokeStyle = '#c4231f'; g.beginPath(); g.moveTo(560, 50); g.lineTo(722, 208); g.stroke();
  g.fillStyle = '#f2f2ee'; g.fillRect(768, 0, 256, 256); g.fillStyle = '#e0a91e'; for (let i = -4; i < 8; i++) { g.save(); g.beginPath(); g.rect(768, 0, 256, 256); g.clip(); g.beginPath(); g.moveTo(768 + i * 64, 256); g.lineTo(800 + i * 64, 256); g.lineTo(1056 + i * 64, 0); g.lineTo(1024 + i * 64, 0); g.fill(); g.restore(); }
  g.fillStyle = '#e07b1c'; g.fillRect(0, 256, 512, 256); g.strokeStyle = '#1a1a1a'; g.lineWidth = 8; g.strokeRect(12, 268, 488, 232); g.fillStyle = '#141414'; g.font = `700 60px ${F}`; g.fillText('ALTURA MÁXIMA', 256, 316); g.save(); g.translate(256, 422); g.scale(.6, .6); roda(0, 0, '3,3 m', 1, 76); g.restore();
  g.fillStyle = '#0d6b3f'; g.fillRect(512, 256, 512, 256); g.strokeStyle = '#f4f4f0'; g.lineWidth = 8; g.strokeRect(524, 268, 488, 232); g.fillStyle = '#f7f7f4'; g.font = `700 92px ${F}`; g.fillText('Centro', 740, 346); g.font = `600 60px ${F}`; g.fillText('Parque Harry Hobus', 768, 446, 460); g.beginPath(); g.moveTo(930, 380); g.lineTo(930, 330); g.lineTo(912, 330); g.lineTo(942, 296); g.lineTo(972, 330); g.lineTo(954, 330); g.lineTo(954, 380); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const mat = new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide }), P = [], U = [], N = [];
  return { /** centro, para onde olha (azimute matemático), largura, altura, célula [u, v, lu, lv] em quartos e meios */
    poe(x, y, z, a, l, h, [u, v, lu = 1, lv = 1]) { const tx = -Math.sin(a) * l / 2, ty = Math.cos(a) * l / 2, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => [x + tx * e, z + f * h / 2, -(y + ty * e), (u + (e + 1) / 2 * lu) / 4, 1 - (v + (1 - f) / 2 * lv) / 2]); for (const i of [0, 1, 2, 0, 2, 3]) { P.push(q[i][0], q[i][1], q[i][2]); U.push(q[i][3], q[i][4]); N.push(Math.cos(a), 0, -Math.sin(a)); } },
    malha() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m; } };
}

export function montaTunel({ cena, chao, remendo, registra, sinais }) {
  const T = new Obra(CX, CY, ANG, 0); let s = 19; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647), sv = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const chapa = [150, 142, 124], chapa2 = [106, 100, 88], AM = [216, 168, 44], CONC = [170, 166, 156];
  const terra = (a, b) => antes(...doTunel(a, b)), sup = (a, b) => { const t = terra(a, b), e = BR + .25 - Math.max(0, Math.abs(a) - 7.6) * (Math.abs(a) > MEIO ? .92 : .22) + (Math.abs(a) > MEIO ? .92 * 2.4 - .22 * 2.4 : 0), f = sv(1.25 - Math.abs(b) / 38); return Math.max(t + .06, t + (e - t) * f); };
  const asa = a => VAO + .55 + Math.max(0, Math.abs(a) - MEIO) * .42;
  // aterro: miolo sobre o arco e taludes dos quatro cantos
  const cor = p => { const n = .5 + .25 * Math.sin(p[0] * .55 + p[1] * .31) + .25 * Math.sin(p[1] * .47 - p[0] * .23 + 2) + (rn() - .5) * .12, k = Math.max(0, Math.min(1, n)); return [96 + 26 * k, 110 + 6 * k, 58 + 14 * k]; }, tri = (...v) => { const i = T.k.length; T.pol(v, [0, 0, 0]); v.forEach((p, j) => { const c = cor(p); for (let e = 0; e < 3; e++) T.k[i + j * 4 + e] = c[e]; }); }, cel = (p, q, r, t) => { tri(p, q, r); tri(p, r, t); };
  for (let i = -5; i < 5; i++) for (let j = -19; j < 19; j++) { const a = i * 2, b = j * 2, P = (x, y) => [x, y, sup(x, y)]; cel(P(a, b), P(a + 2, b), P(a + 2, b + 2), P(a, b + 2)); }
  for (const e of [-1, 1]) for (const f of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 12; j++) { const P = (u, v) => { const a = e * (MEIO + u * 2), w = asa(a), b = f * (w + (38 - w) * (v / 12) ** 1.3); return [a, b, Math.max(sup(a, b), chao(...doTunel(a, b)) - .4)]; }, q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; cel(...(e * f > 0 ? q : q.reverse())); }
  // pista da BR por cima, com faixas e defensas
  for (let j = -19; j < 19; j++) { const b = j * 2, f = (x0, x1, d, c) => T.pol([[x0, b, sup(x0, b) + d], [x1, b, sup(x1, b) + d], [x1, b + 2, sup(x1, b + 2) + d], [x0, b + 2, sup(x0, b + 2) + d]], c); f(-7, 7, .05, [120, 116, 108]); f(-5.6, 5.6, .08, [98, 97, 95]); for (const x of [-4.9, 4.9]) f(x - .09, x + .09, .11, [236, 236, 230]); for (const x of [-.18, .18]) f(x - .07, x + .07, .11, [226, 180, 54]);
    for (const x of [-7.2, 7.2]) { if (Math.abs(b) < 30) { const z = sup(x, b), z2 = sup(x, b + 2); T.caixa(x - .06, x + .06, b - .06, b + .06, z - .3, z + .72, [150, 152, 154]); for (const h of [.42, .58]) tubo(T, [x, b, z + h], [x, b + 2, z2 + h], .07, .07, [196, 198, 200], 4); } } }
  // arco corrugado: anéis claros e escuros, e o vão nas duas bocas
  const N = 18, arco = (r = 0) => Array.from({ length: N + 1 }, (_, i) => { const t = Math.PI * i / N; return [(VAO + r) * Math.cos(t), (ALT + r) * Math.sin(t) ** .8]; }), A0 = arco(), A1 = arco(-.1);
  for (let k = 0; k < 50; k++) { const a = -MEIO + k * .4, b = a + .4, P = k % 2 ? A0 : A1, Q = k % 2 ? A1 : A0, z0 = piso(a), z1 = piso(b); for (let i = 0; i < N; i++) T.pol([[a, P[i][0], z0 + P[i][1]], [a, P[i + 1][0], z0 + P[i + 1][1]], [b, Q[i + 1][0], z1 + Q[i + 1][1]], [b, Q[i][0], z1 + Q[i][1]]], k % 2 ? chapa : chapa2); }
  for (const e of [-1, 1]) { const a = e * MEIO, z = piso(a), topo = b => Math.max(sup(a, b), z + ALT + .35), B = arco(.32);
    for (let i = 0; i < N; i++) { T.pol([[a + e * .06, A0[i][0], z + A0[i][1]], [a + e * .06, A0[i + 1][0], z + A0[i + 1][1]], [a + e * .06, B[i + 1][0], z + B[i + 1][1]], [a + e * .06, B[i][0], z + B[i][1]]], [128, 122, 108]); const h = [B[i], B[i + 1]].map(q => [q[0], z + q[1]]); T.pol([[a, h[0][0], h[0][1]], [a, h[1][0], h[1][1]], [a, h[1][0], topo(h[1][0])], [a, h[0][0], topo(h[0][0])]], [112, 112, 66]); }
    for (const f of [-1, 1]) {          // muro lateral amarelo, que abre e desce até a rua
      for (let i = 0; i < 16; i++) { const x = e * (MEIO + i * .65), p = doTunel(x, f * (asa(x) + .2)); contorna(...p, .4, piso(x) - 1, 5); }
      for (let i = 0; i < 5; i++) { const x0 = e * (MEIO + i * 2), x1 = e * (MEIO + i * 2 + 2), y0 = f * asa(x0), y1 = f * asa(x1), g0 = piso(x0) - .8, g1 = piso(x1) - .8, h0 = Math.max(piso(x0) + .5, Math.min(sup(x0, y0) + .25, z + ALT * .86 - i * .82)), h1 = Math.max(piso(x1) + .5, Math.min(sup(x1, y1) + .25, z + ALT * .86 - (i + 1) * .82)), d = f * .35; T.pol([[x0, y0, g0], [x1, y1, g1], [x1, y1, h1], [x0, y0, h0]], AM); T.pol([[x0, y0, h0], [x1, y1, h1], [x1, y1 + d, h1], [x0, y0 + d, h0]], [232, 190, 70]); T.pol([[x0, y0 + d, g0], [x1, y1 + d, g1], [x1, y1 + d, h1], [x0, y0 + d, h0]], CONC); for (let k = 0; k < 2; k++) { const x = x0 + (x1 - x0) * (k + .5) / 2, y = y0 + (y1 - y0) * (k + .5) / 2 - f * .02, h = (h0 + h1) / 2; T.pol([[x - .02, y, piso(x)], [x + .02, y, piso(x)], [x + .02, y, h - .1], [x - .02, y, h - .1]], [170, 128, 30]); } }
      T.caixa(Math.min(a, a - e * MEIO), Math.max(a, a - e * MEIO), f > 0 ? VAO - .5 : -VAO, f > 0 ? VAO : .5 - VAO, piso(0) - .5, piso(0) + .22, CONC);
      for (let i = 0; i < 7; i++) { const x = e * (MEIO + 11 + i * 1.6), y = f * 5; T.caixa(x - .8, x + .8, y - .12, y + .12, piso(x) - .3, piso(x) + .17, i % 2 ? AM : [232, 230, 222]); } }
    const az = ANG + (e > 0 ? 0 : Math.PI), W = (x, y, zz, l, h, c) => sinais.poe(...doTunel(x, y), zz, az, l, h, c); for (const f of [-1, 1]) { W(a + e * .5, f * 5.9, z + ALT * .84, .95, .95, [0, 0]); W(a + e * .42, f * (VAO + .1), z + 2, .5, 2.2, [3, 0]); }
    { const x = e * 19, y = e * 5.6; T.tronco(x, y, .05, .05, piso(x) - .3, piso(x) + 2.7, 6, [186, 188, 190]); W(x + e * .08, y, piso(x) + 2.5, .8, .8, [2, 0]); }
    { const x = e * 27, zc = chao(...doTunel(x, 0)); for (const y of [-6, 6]) T.tronco(x, y, .13, .11, zc - 1.2, zc + 5.6, 8, [172, 174, 176]); tubo(T, [x, -6, zc + 5.4], [x, 6, zc + 5.4], .1, .1, [172, 174, 176], 6); for (const y of [-2.4, 2.4]) W(x + e * .14, y, zc + 4.7, 3, 1.5, [0, 1, 2, 1]); for (let i = -9; i <= 9; i++) if (i % 2) { tubo(T, [x, i * .5, zc + 3.95], [x, i * .5, zc + 3.35], .05, .05, i % 4 === 1 ? [230, 180, 40] : [30, 30, 32], 4); } } }
  for (let i = -4; i <= 4; i++) T.caixa(i * 2.2 - .5, i * 2.2 + .5, -.12, .12, piso(i * 2.2) + ALT - .24, piso(i * 2.2) + ALT - .14, [250, 244, 214]);   // luz do teto
  const G = new Obra(0, 0, 0, 0); for (const [x, y, d, t, c] of [[2.8, -26, -1, 0, [236, 238, 240]], [2.8, 14, -1, 1, [34, 66, 120]], [-2.8, -9, 1, 2, [168, 32, 34]], [-2.8, 27, 1, 0, [34, 36, 40]]]) carro(G, ...doTunel(x, y), ANG + d * Math.PI / 2, sup(x, y) + .1, 0, { tipo: t, cor: c });
  const mat = matObjeto(remendo); cena.add(T.malha(mat), G.malha(mat));
  // o que bate: arco livre no meio, aterro cheio dos lados
  for (let j = -19; j < 19; j++) { const b = j * 2, r = [[-MEIO, b], [MEIO, b], [MEIO, b + 2], [-MEIO, b + 2]].map(q => doTunel(...q)), t = Math.max(sup(0, b), sup(0, b + 2)) + .1; registra(r, t, b >= -4 && b < 4 ? piso(0) + (Math.abs(b + 1) < 3 ? ALT - .15 : ALT - 1.3) : undefined); }
}
