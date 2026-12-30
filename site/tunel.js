// Túnel do Fundo Canoas: Estrada Boa Esperança por baixo da BR-470. Arco de chapa corrugada, muros amarelos, altura máxima de 3,30 m. Formas e cores vistas em fotos de notícia (só referência).
// O relevo é uma grade de 8 m: escava() abre a passagem nele e montaTunel() refaz o aterro da rodovia por cima.
import * as THREE from './vendor/three.min.js';
import { Obra } from './marcos.js';
import { tubo, matObjeto, contorna } from './centro.js';
import { uNoite } from './noite.js';
import { lampadas } from './lampadas.js';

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

const sv = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, asa = a => VAO + .55 + Math.max(0, Math.abs(a) - MEIO) * .42;
// eixo da BR-470 por cima do túnel (a no eixo do túnel, em função de b), pelo traçado de dados/vias.json: a rodovia faz curva ali; perto das bocas fica reto
const EIXO_BR = [[-45, 16.5], [-31, 9.6], [-16, 4.6], [-6, 2.2], [0, 1], [9, -.1], [26, -.2], [40, 1], [52, 3]];
const eixoBR = b => { let i = 1; while (i < EIXO_BR.length - 1 && EIXO_BR[i][0] < b) i++; const [p, q] = EIXO_BR[i - 1], [r, t] = EIXO_BR[i]; return (q + (t - q) * (b - p) / (r - p)) * sv((Math.abs(b) - 5) / 9); };
const COROA = 7.6, sup = (a, b) => { const u = a - eixoBR(b), fora = Math.max(0, Math.abs(u) - COROA), t = antes(...doTunel(a, b)), t0 = antes(...doTunel(a - Math.max(-COROA, Math.min(COROA, u)), b)),     // a coroa é plana de lado a lado, na cota do eixo
  e = BR + .25 - fora * (Math.abs(u) > MEIO ? .92 : .22) + (Math.abs(u) > MEIO ? .92 * 2.4 - .22 * 2.4 : 0), f = sv((38 - Math.abs(b)) / 28); return Math.max(t + .06, t0 + (e - t0) * f); };
const ruido = (x, y) => .5 + .22 * Math.sin(x * .55 + y * .31) + .18 * Math.sin(y * .47 - x * .23 + 2) + .1 * Math.sin(x * 1.7 + y * 1.3 + 1);

/** capim, moitas e árvores da encosta, para a mesma copa instanciada da cidade: [x, y, altura, raio, r, g, b, z]; posições ilustrativas */
export function arvoresTunel(chao) {
  let s = 7; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647), l = [], VERDES = [[66, 92, 40], [82, 104, 44], [58, 82, 38], [104, 112, 52]];
  const poe = (a, b, h, r) => { const [x, y] = doTunel(a, b), v = VERDES[rn() * 4 | 0], z = Math.abs(a) <= 20 && Math.abs(b) <= 38 ? Math.max(sup(a, b), chao(x, y) - .4) : chao(x, y); l.push([x, y, h, r, ...v.map(c => c / 255), z - h * .12]); };
  // moitas nas quatro encostas, mais juntas no pé e longe das bocas, dos muros e das pistas
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    for (let i = 0; i < 15; i++) { const a = e * (10.8 + rn() * 8), b = f * (asa(a) + 1.8 + rn() ** 1.4 * 20); poe(a, b, .8 + rn() * 1, .7 + rn() * .65); }
    for (let i = 0; i < 4; i++) poe(e * (8.3 + rn() * 1.2), f * (12 + i * 5.4 + rn() * 2), .7 + rn() * .5, .5 + rn() * .35);
  }
  // copas maiores onde a imagem atual mostra mata ao lado das bocas
  for (const [a, b, n, d] of [[-24, -18, 9, 7], [-16, -27, 5, 5], [13, 21, 5, 5], [15, 29, 4, 4], [22, -16, 4, 4], [-15, 25, 3, 4]]) for (let i = 0; i < n; i++) poe(a + (rn() - .5) * d * 1.6, b + (rn() - .5) * d * 1.6, 4 + rn() * 3.5, 1.7 + rn() * 1.3);
  // sem as que cairiam sobre alguma pista (índices conferidos contra dados/vias.json e os caminhos das filas; refazer se as moitas mudarem)
  const NA_PISTA = new Set([19, 20, 23, 24, 25, 27, 29, 32, 41, 43, 49, 53, 54, 55, 56, 77, 82, 84, 85, 88, 103, 104]);
  return l.filter((_, i) => !NA_PISTA.has(i));
}

/** pintura do piso da passagem e do que sobrou da foto em volta */
export function pintaTunel(g) {
  const p = r => { g.beginPath(); r.map(q => doTunel(...q)).forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
  g.fillStyle = '#6d7a41'; p([[-19, -20], [19, -20], [19, 20], [-19, 20]]);
  { let s = 5; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647); for (let i = 0; i < 1100; i++) { const [x, y] = doTunel((rn() - .5) * 37, (rn() - .5) * 39); g.fillStyle = ['#5d6d35', '#7d8747', '#8d8753', '#64753a', '#8a7450'][rn() * 5 | 0]; g.beginPath(); g.ellipse(x, y, .3 + rn() * 1.1, .2 + rn() * .7, rn() * 3, 0, 7); g.fill(); } }
  g.fillStyle = '#a7a195'; p([[-24, -6], [24, -6], [24, 6], [-24, 6]]); g.fillStyle = '#6b6a67'; p([[-27, -4.6], [27, -4.6], [27, 4.6], [-27, 4.6]]);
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
  const T = new Obra(CX, CY, ANG, 0); let s = 19; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const chapa = [150, 142, 124], chapa2 = [106, 100, 88], AM = [216, 168, 44], CONC = [170, 166, 156];
  // aterro: miolo sobre o arco e taludes dos quatro cantos, com capim, palha seca e terra
  const VP = [], VN = [], VC = [], sup2 = (a, b) => Math.max(sup(a, b), chao(...doTunel(a, b)) - .4);
  const corta = (a, b, z) => { const n = ruido(a * 1.3, b * 1.3), m = ruido(b * .5 + 9, a * .5), terra = sv((m - .68) * 4) + sv(1 - (z - antes(...doTunel(a, b))) / .7) * .5, k = sv((n - .3) * 2);
    let c = [84 + 46 * k, 108 + 20 * k, 50 + 22 * k]; const t = Math.min(.85, terra); c = [c[0] + (140 - c[0]) * t, c[1] + (116 - c[1]) * t, c[2] + (84 - c[2]) * t]; const j = (rn() - .5) * 14; return c.map(v => v + j); };
  const grade = (na, nb, P, h, vira) => {   // P(i, j) = [a, b] local; h = altura
    const V = []; for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const [a, b] = P(i, j), z = h(a, b), da = (h(a + .6, b) - h(a - .6, b)) / 1.2, db = (h(a, b + .6) - h(a, b - .6)) / 1.2, nx = -(da * C - db * S), ny = -(da * S + db * C), l = Math.hypot(nx, ny, 1), [x, y] = doTunel(a, b); V.push([[x, z, -y], [nx / l, 1 / l, -ny / l], corta(a, b, z)]); }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const q = j * (na + 1) + i; for (const k of vira ? [q, q + na + 2, q + 1, q, q + na + 1, q + na + 2] : [q, q + 1, q + na + 2, q, q + na + 2, q + na + 1]) { VP.push(...V[k][0]); VN.push(...V[k][1]); VC.push(...V[k][2]); } } };
  grade(20, 76, (i, j) => [i - 10, j - 38], sup);
  for (const e of [-1, 1]) for (const f of [-1, 1]) grade(10, 18, (i, j) => { const a = e * (MEIO + i), w = asa(a); return [a, f * (w + (38 - w) * (j / 18) ** 1.3)]; }, sup2, e * f < 0);
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(VP), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(VN), 3)); g.setAttribute('aCor', new THREE.BufferAttribute(new Uint8Array(VC), 3, true)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'malha-chao', {}, { vCab: 'attribute vec3 aCor; varying vec3 vCorM;', vPos: 'vCorM = aCor;', fCab: 'varying vec3 vCorM;',
      fCor: 'float perto = 1. - smoothstep(25., 110., distance(vWP, cameraPosition)); float n = .62 + .46 * ru3(vWP * .75) + .3 * ru3(vWP * 2.6) * perto + .28 * (ru3(vWP * 9.) - .5) * perto * perto; diffuseColor.rgb = pow(vCorM * mix(1., n, .75), vec3(2.2));' })); m.receiveShadow = true; m.matrixAutoUpdate = false; cena.add(m); }
  // pista da BR por cima, com faixas e defensas, na curva da rodovia
  for (let j = -19; j < 19; j++) { const b = j * 2, c0 = eixoBR(b), c1 = eixoBR(b + 2), P = (x, c, y, d) => [c + x, y, sup(c + x, y) + d], f = (x0, x1, d, c) => T.pol([P(x0, c0, b, d), P(x1, c0, b, d), P(x1, c1, b + 2, d), P(x0, c1, b + 2, d)], c); f(-7, 7, .05, [120, 116, 108]); f(-5.6, 5.6, .08, [98, 97, 95]); for (const x of [-4.9, 4.9]) f(x - .09, x + .09, .11, [236, 236, 230]); for (const x of [-.18, .18]) f(x - .07, x + .07, .11, [226, 180, 54]);
    for (const x of [-7.2, 7.2]) { if (Math.abs(b) < 30) { const p = P(x, c0, b, 0), q = P(x, c1, b + 2, 0); T.caixa(p[0] - .06, p[0] + .06, b - .06, b + .06, p[2] - .3, p[2] + .72, [150, 152, 154]); for (const h of [.42, .58]) tubo(T, [p[0], b, p[2] + h], [q[0], b + 2, q[2] + h], .07, .07, [196, 198, 200], 4);
      registra([[p[0] - .14, b], [p[0] + .14, b], [q[0] + .14, b + 2], [q[0] - .14, b + 2]].map(v => doTunel(...v)), Math.max(p[2], q[2]) + .8, Math.min(p[2], q[2]) - .5); } } }
  // arco corrugado: anéis claros e escuros, e o vão nas duas bocas
  const N = 18, arco = (r = 0) => Array.from({ length: N + 1 }, (_, i) => { const t = Math.PI * i / N; return [(VAO + r) * Math.cos(t), (ALT + r) * Math.sin(t) ** .8]; }), A0 = arco(), A1 = arco(-.1);
  for (let k = 0; k < 50; k++) { const a = -MEIO + k * .4, b = a + .4, P = k % 2 ? A0 : A1, Q = k % 2 ? A1 : A0, z0 = piso(a), z1 = piso(b); for (let i = 0; i < N; i++) T.pol([[a, P[i][0], z0 + P[i][1]], [a, P[i + 1][0], z0 + P[i + 1][1]], [b, Q[i + 1][0], z1 + Q[i + 1][1]], [b, Q[i][0], z1 + Q[i][1]]], k % 2 ? chapa : chapa2); }
  const CAPA = [196, 192, 182], SOMBRA = [112, 109, 100], tom = (c, k) => c.map(v => v * k);
  for (const e of [-1, 1]) { const a = e * MEIO, z = piso(a), topo = b => Math.max(sup(a, b), z + ALT + .35), B = arco(.55), D = a + e * .1;
    for (let i = 0; i < N; i++) { const q = (d, p) => [d, p[0], z + p[1]], k = i % 2 ? 1 : .9;
      T.pol([q(D, A0[i]), q(D, A0[i + 1]), q(D, B[i + 1]), q(D, B[i])], tom([188, 183, 170], k)); T.pol([q(D, B[i]), q(D, B[i + 1]), q(a, B[i + 1]), q(a, B[i])], SOMBRA); T.pol([q(D, A0[i]), q(D, A0[i + 1]), q(a - e * .1, A0[i + 1]), q(a - e * .1, A0[i])], SOMBRA);
      const h = [B[i], B[i + 1]].map(p => [p[0], z + p[1]]); T.pol([[a, h[0][0], h[0][1]], [a, h[1][0], h[1][1]], [a, h[1][0], topo(h[1][0])], [a, h[0][0], topo(h[0][0])]], tom(CONC, .9 + (i % 3) * .04)); }
    // capeamento da testa, com pingadeira escura, e a junta de concretagem
    for (let i = 0; i < 12; i++) { const b0 = -6.1 + i * 12.2 / 12, b1 = b0 + 12.2 / 12 - .03, h = Math.max(topo(b0), topo(b1)); T.caixa(Math.min(a - e * .15, a + e * .28), Math.max(a - e * .15, a + e * .28), b0, b1, h - .06, h + .2, CAPA); T.caixa(Math.min(a, a + e * .1), Math.max(a, a + e * .1), b0, b1, h - .2, h - .06, SOMBRA); }
    for (const f of [-1, 1]) {
      // pilastra entre o arco e o muro
      const x = [a - e * .1, a + e * .2], y = [f * 5.35, f * 6.05], h = topo(f * 5.6); T.caixa(Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y), z - .8, h + .12, tom(CONC, 1.06)); T.caixa(Math.min(...x) - .08, Math.max(...x) + .08, Math.min(...y) - .08, Math.max(...y) + .08, h + .12, h + .36, CAPA);
    }
    for (const f of [-1, 1]) {          // muro lateral amarelo, que abre e acompanha o talude até a rua
      for (let i = 0; i < 16; i++) { const x = e * (MEIO + i * .65), p = doTunel(x, f * (asa(x) + .2)); contorna(...p, .4, piso(x) - 1, 5); }
      const no = i => { const x = e * (MEIO + i * 2); return Math.max(piso(x) + .45, sup2(x, f * asa(x)) + .12); };
      for (let i = 0; i < 10; i++) { const x0 = e * (MEIO + i), x1 = e * (MEIO + i + 1), y0 = f * asa(x0), y1 = f * asa(x1), k = i >> 1, alt = t => no(k) + (no(k + 1) - no(k)) * t, h0 = alt((i % 2) / 2), h1 = alt((i % 2 + 1) / 2), d = f * .38, g0 = piso(x0) - .8, g1 = piso(x1) - .8;
        T.pol([[x0, y0, g0], [x1, y1, g1], [x1, y1, h1], [x0, y0, h0]], tom(AM, i % 2 ? 1 : .96)); T.pol([[x0, y0 + d, g0], [x1, y1 + d, g1], [x1, y1 + d, h1], [x0, y0 + d, h0]], CONC);
        // capeamento de concreto, rodapé e juntas
        const c0 = y0 - f * .07, c1 = y1 - f * .07; T.pol([[x0, c0, h0 + .16], [x1, c1, h1 + .16], [x1, y1 + d, h1 + .16], [x0, y0 + d, h0 + .16]], CAPA); T.pol([[x0, c0, h0 - .04], [x1, c1, h1 - .04], [x1, c1, h1 + .16], [x0, c0, h0 + .16]], tom(CAPA, .86));
        const r0 = y0 - f * .05, r1 = y1 - f * .05; T.pol([[x0, r0, g0], [x1, r1, g1], [x1, r1, piso(x1) + .34], [x0, r0, piso(x0) + .34]], tom(CONC, .82)); T.pol([[x0, r0, piso(x0) + .34], [x1, r1, piso(x1) + .34], [x1, y1, piso(x1) + .34], [x0, y0, piso(x0) + .34]], CONC);
        if (i % 2 === 0) { const q = y0 - f * .025; T.pol([[x0 - .02, q, piso(x0) + .34], [x0 + .02, q, piso(x0) + .34], [x0 + .02, q, h0 - .05], [x0 - .02, q, h0 - .05]], [150, 112, 28]); }
        else if (h0 - piso(x0) > 1.4) { const q = y0 - f * .03; T.pol([[x0 - .09, q, piso(x0) + .72], [x0 + .09, q, piso(x0) + .72], [x0 + .09, q, piso(x0) + .9], [x0 - .09, q, piso(x0) + .9]], [46, 40, 30]); T.pol([[x0 - .07, q, piso(x0) + .34], [x0 + .07, q, piso(x0) + .34], [x0 + .03, q, piso(x0) + .72], [x0 - .03, q, piso(x0) + .72]], [172, 134, 42]); } }
      { const x = e * (MEIO + 10), y = f * asa(x); T.caixa(x - .22, x + .22, y - .22 + f * .15, y + .22 + f * .15, piso(x) - .8, no(5) + .34, CAPA); }
      T.caixa(Math.min(a, a - e * MEIO), Math.max(a, a - e * MEIO), f > 0 ? VAO - .5 : -VAO, f > 0 ? VAO : .5 - VAO, piso(0) - .5, piso(0) + .22, CONC);
      for (let i = 0; i < 7; i++) { const x = e * (MEIO + 11 + i * 1.6), y = f * 5; T.caixa(x - .8, x + .8, y - .12, y + .12, piso(x) - .3, piso(x) + .17, i % 2 ? AM : [232, 230, 222]); } }
    const az = ANG + (e > 0 ? 0 : Math.PI), W = (x, y, zz, l, h, c) => sinais.poe(...doTunel(x, y), zz, az, l, h, c); for (const f of [-1, 1]) { W(a + e * .5, f * 5.9, z + ALT * .84, .95, .95, [0, 0]); W(a + e * .42, f * (VAO + .1), z + 2, .5, 2.2, [3, 0]); }
    { const x = e * 19, y = e * 5.6; T.tronco(x, y, .05, .05, piso(x) - .3, piso(x) + 2.7, 6, [186, 188, 190]); W(x + e * .08, y, piso(x) + 2.5, .8, .8, [2, 0]); }
    { const x = e * 27, zc = chao(...doTunel(x, 0)); for (const y of [-6, 6]) T.tronco(x, y, .13, .11, zc - 1.2, zc + 5.6, 8, [172, 174, 176]); tubo(T, [x, -6, zc + 5.4], [x, 6, zc + 5.4], .1, .1, [172, 174, 176], 6); for (const y of [-2.4, 2.4]) W(x + e * .14, y, zc + 4.7, 3, 1.5, [0, 1, 2, 1]); for (let i = -9; i <= 9; i++) if (i % 2) { tubo(T, [x, i * .5, zc + 3.95], [x, i * .5, zc + 3.35], .05, .05, i % 4 === 1 ? [230, 180, 40] : [30, 30, 32], 4); } } }
  { // luminárias em duas fileiras, sempre acesas; de noite o clarão delas no arco e no piso (soma de cor, sem luz de verdade do three.js)
    const L = new Obra(CX, CY, ANG, 0), mundo = (a, b, z) => { const [x, y] = doTunel(a, b); return [x, z, -y]; }, GP = [], GC = [], claro = (a, b) => { let m = 0; for (let i = -4; i <= 4; i++) m = Math.max(m, 1 - Math.hypot((a - i * 2.3) / 1.9, b / 7)); return m; };
    for (let i = -4; i <= 4; i++) for (const e of [-1, 1]) { const a = i * 2.3, b = e * 1.7, z = piso(a) + ALT * Math.sin(Math.acos(b / VAO)) ** .8 - .2; L.caixa(a - .55, a + .55, b - .13, b + .13, z, z + .1, [255, 240, 196]); }
    const quad = (p, c) => { for (const k of [0, 1, 2, 0, 2, 3]) { GP.push(...mundo(...p[k])); GC.push(...c[k]); } }, A = arco(-.16);
    for (let i = 0; i < 20; i++) { const a = -MEIO + i, b = a + 1; for (let j = 0; j < N; j++) { const q = [[a, j], [a, j + 1], [b, j + 1], [b, j]]; quad(q.map(([x, k]) => [x, A[k][0], piso(x) + A[k][1]]), q.map(([x, k]) => { const v = .07 + .22 * claro(x, A[k][0] * .5) * (.35 + .65 * A[k][1] / ALT); return [v, v * .66, v * .3]; })); } }
    for (let i = 0; i < 28; i++) for (let j = 0; j < 6; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [u - 14, -4.8 + v * 1.6]); quad(q.map(([a, b]) => [a, b, piso(a) + .09]), q.map(([a, b]) => { const v = .2 * sv((14 - Math.abs(a)) / 6) * (1 - (b / 5.4) ** 4) * (.75 + .25 * claro(a, b)); return [v, v * .66, v * .3]; })); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(GP, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(GC, 3));
    const gm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 });
    gm.onBeforeCompile = sh => { sh.uniforms.uNoite = uNoite.uNoite; sh.vertexShader = 'uniform float uNoite;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nif (uNoite < .35) gl_Position = vec4(2., 2., 2., 1.);'); sh.fragmentShader = 'uniform float uNoite;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= smoothstep(.35, .92, uNoite);\n#include <opaque_fragment>'); }; gm.customProgramCacheKey = () => 'tunel-clarao';
    const gl = new THREE.Mesh(g, gm); gl.matrixAutoUpdate = false; const lm = L.malha(new THREE.MeshBasicMaterial({ color: 0xfff0c4, side: THREE.DoubleSide })); lm.castShadow = lm.receiveShadow = false; cena.add(gl, lm);
  }
  // postes das bocas (ilustrativos): entre a pista e o muro; a lâmpada acende e faz poça no chão pelo noite.js
  for (const e of [-1, 1]) for (const f of [-1, 1]) { const x = e * 15.5, y = f * 6.5, z = piso(x), P = [160, 163, 166]; T.tronco(x, y, .11, .08, z - .3, z + 6.2, 7, P); tubo(T, [x, y, z + 6.1], [x, y - f * 1.3, z + 6.35], .05, .05, P, 5); T.caixa(x - .18, x + .18, y - f * 1.65 - .28, y - f * 1.65 + .28, z + 6.24, z + 6.42, [120, 122, 126]); contorna(...doTunel(x, y), .2, z - 1, 6); lampadas.push([...doTunel(x, y - f * 1.65), z + 6.22]); }
  for (const a of [-6, 6]) lampadas.push([...doTunel(a, 0), piso(a) + ALT - .5, .5]);
  const mat = matObjeto(remendo); cena.add(T.malha(mat));
  // o que bate. Embaixo: o arco livre no meio e o aterro cheio dos lados, sempre abaixo do asfalto. Por cima: o tabuleiro em rampas contínuas
  // na curva da BR (o mesmo formato dos elevados), que o carro sobe sem degrau
  for (let j = -19; j < 19; j++) { const b = j * 2, c0 = eixoBR(b), c1 = eixoBR(b + 2), vao = b >= -4 && b < 4 ? piso(0) + (Math.abs(b + 1) < 3 ? ALT - .15 : ALT - 1.3) : undefined;
    const baixo = Math.min(...[-MEIO, -5, 0, 5, MEIO].flatMap(a => [sup(a, b), sup(a, b + 1), sup(a, b + 2)])) - .2;
    registra([[-MEIO, b], [MEIO, b], [MEIO, b + 2], [-MEIO, b + 2]].map(q => doTunel(...q)), vao === undefined ? baixo : Math.max(baixo, vao + .1), vao);
    const z0 = sup(c0, b) + .08, z1 = sup(c1, b + 2) + .08;
    registra(Object.assign([[c0 - COROA, b], [c0 + COROA, b], [c1 + COROA, b + 2], [c1 - COROA, b + 2]].map(q => doTunel(...q)), { rampa: { a: doTunel(c0, b), b: doTunel(c1, b + 2), z0, z1, lado: COROA } }), Math.max(z0, z1), vao); }
}
