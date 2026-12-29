// Pilotos além do drone (capivara de mochila a jato e pombo), o músico sentado na praça, o som e as marcas do pombo.
// Todo boneco olha para -z, com y para cima e x para a direita dele. Medidas em metros.
import * as THREE from './vendor/three.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), CIMA = V(0, 1, 0), PI = Math.PI;
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, a = 1, b = 1, c = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(a, b, c));
export class Massa {                       // junta várias formas numa malha só, com cor por vértice
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  poe(g, cor, m, pinta) {
    g = g.clone(); if (m) g.applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3, k = new THREE.Color(), base = new THREE.Color(cor);
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); k.copy(base); if (pinta) pinta(k, P.getX(i), P.getY(i), P.getZ(i), N.getY(i)); this.c.push(k.r, k.g, k.b); }
    if (g.index) for (const v of g.index.array) this.i.push(b + v); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
    return this;
  }
  bola(x, y, z, a, b, c, cor, o = {}) { return this.poe(new THREE.SphereGeometry(1, o.n || 22, o.m || 16), cor, M4(x, y, z, o.rx, o.ry, o.rz, a, b, c), o.pinta); }
  caixa(x, y, z, a, b, c, cor, rx, ry, rz) { return this.poe(new THREE.BoxGeometry(a, b, c), cor, M4(x, y, z, rx, ry, rz)); }
  osso(a, b, r1, r2, cor, o = {}) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length();
    this.poe(new THREE.CylinderGeometry(r2, r1, L, o.n || 14, 1, !!o.aberto), cor, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(CIMA, d.normalize()), V(1, 1, 1)), o.pinta);
    if (!o.reto) { this.bola(...a, r1, r1, r1, cor, { n: 12, m: 8, pinta: o.pinta }); this.bola(...b, r2, r2, r2, cor, { n: 12, m: 8, pinta: o.pinta }); }
    return this;
  }
  tubo(pts, raio, cor, o = {}) {             // raio(u, ângulo) em metros; ref diz para onde aponta o ângulo zero
    const cv = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), n = o.n || 28, m = o.m || 24, P = [], I = [], ref = V(...(o.ref || [0, 0, -1])), f = typeof raio === 'function' ? raio : () => raio;
    for (let i = 0; i <= m; i++) { const u = i / m, c = cv.getPointAt(u), t = cv.getTangentAt(u), a = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(), b = t.clone().cross(a); for (let j = 0; j < n; j++) { const g = j / n * 2 * PI, k = f(u, g); P.push(...c.clone().addScaledVector(a, Math.cos(g) * k).addScaledVector(b, Math.sin(g) * k).toArray()); } }
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
    if (!o.aberto) for (const [i, u, w] of [[0, 0, 1], [m, 1, 0]]) { const c = cv.getPointAt(u), k = P.length / 3; P.push(c.x, c.y, c.z); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; w ? I.push(k, b, a) : I.push(k, a, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.poe(g, cor, undefined, o.pinta);
  }
  malha(mat) {
    const g = new THREE.BufferGeometry(), f = (n, a) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); f('position', this.p); f('normal', this.n); f('color', this.c); g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  }
}
export const material = (remendo, o = {}) => remendo(new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x333333, shininess: 25, side: THREE.DoubleSide, ...o }), 'drone', {}, { fCor: '#include <map_fragment>' });
const pivo = (pai, x, y, z, ...ms) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(...ms); pai.add(g); return g; };
const ruido = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
class Shape8 {                       // contorno de violão, com ou sem recorte
  constructor(c, rec) { const s = this.s = new THREE.Shape(); for (let i = 0; i <= 72; i++) { const a = i / 72 * 2 * PI, X = Math.cos(a), w = c * X, k = rec && X < -.35 && Math.sin(a) > 0 ? 1 - .62 * Math.min(1, (-X - .35) * 2.6) * (X > -.93 ? 1 : 0) : 1, Y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .82 * (X > 0 ? .19 : .148) * (c / .25) * (1 - .25 * Math.exp(-((X + .1) ** 2) / .04)) * k; i ? s.lineTo(w, Y) : s.moveTo(w, Y); } }
  g(d, bv) { const g = new THREE.ExtrudeGeometry(this.s, { depth: d, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 3 }); g.translate(0, 0, -d / 2); return g; }
}
const entre = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- capivara ----------
export function criaCapivara(remendo) {
  const G = new THREE.Group(), corpo = new THREE.Group(), mt = material(remendo), PELO = 0xb87a44, ESC = 0x4a2f1d, LAR = 0xff5a1f; G.add(corpo);
  const pinta = (k, x, y, z, ny) => k.multiplyScalar((.8 + .34 * ruido(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90))) * (ny < -.2 ? 1.22 : 1)), P = { pinta };
  const c = new Massa(); c.bola(0, 0, .16, .34, .33, .52, PELO, { pinta, n: 34, m: 24 }).bola(0, .01, -.26, .29, .29, .38, PELO, { pinta, n: 30, m: 20 }).bola(0, -.02, .52, .27, .26, .24, PELO, P);
  for (const s of [-1, 1]) c.osso([s * .2, -.1, .5], [s * .23, -.24, .76], .12, .075, PELO, P).osso([s * .23, -.24, .76], [s * .23, -.28, .98], .065, .05, ESC).bola(s * .23, -.31, 1.03, .065, .04, .1, ESC);
  // alças e mochila a jato
  for (const s of [-1, 1]) c.poe(new THREE.TorusGeometry(1, .06, 8, 36), 0x22282c, M4(0, 0, s < 0 ? -.2 : .2, 0, 0, 0, s < 0 ? .29 : .338, s < 0 ? .3 : .328, .5));
  c.caixa(0, .36, .06, .3, .1, .56, 0x2b3136);
  for (const s of [-1, 1]) { const x = s * .16, y = .46; c.osso([x, y, -.26], [x, y, .34], .13, .13, 0xd8dcdf, { n: 22 }).osso([x, y, -.44], [x, y, -.3], .02, .13, LAR, { n: 22, reto: 1 }).osso([x, y, .1], [x, y, .16], .136, .136, LAR, { n: 22, reto: 1 }).osso([x, y, .4], [x, y, .56], .07, .12, 0x4a5055, { n: 20, reto: 1, aberto: 1 }); }
  corpo.add(c.malha(mt));
  // cabeça: focinho alto e quadrado, dentes, orelhas pequenas e óculos escuros
  const h = new Massa(); h.osso([0, 0, .1], [0, .1, -.12], .24, .2, PELO, P).bola(0, .14, -.2, .2, .2, .25, PELO, { pinta, n: 28, m: 20 }).poe(new THREE.CapsuleGeometry(.15, .16, 8, 22), PELO, M4(0, .07, -.42, PI / 2, 0, 0, 1.02, 1, 1.16), pinta).bola(0, .12, -.625, .12, .1, .05, ESC).bola(0, -.03, -.56, .1, .05, .09, 0x5a3a22);
  for (const s of [-1, 1]) h.bola(s * .15, .32, -.1, .05, .065, .03, PELO, { pinta, rz: -s * .4 }).bola(s * .15, .32, -.122, .03, .042, .02, ESC, { rz: -s * .4 }).bola(s * .05, .14, -.668, .018, .024, .012, 0x120b08).caixa(s * .023, -.035, -.655, .038, .075, .018, 0xfff6e0)
    .caixa(s * .1, .235, -.4, .17, .1, .03, 0x101418, -.3, 0, -s * .06).caixa(s * .1, .285, -.385, .19, .022, .04, LAR, -.3, 0, -s * .06).caixa(s * .2, .26, -.25, .018, .03, .3, LAR);
  h.caixa(0, .26, -.395, .05, .025, .03, LAR);
  const cab = pivo(corpo, 0, .06, -.52, h.malha(mt));
  const braco = [-1, 1].map(s => { const b = new Massa(); b.osso([0, 0, 0], [s * .04, -.16, -.1], .095, .065, PELO, P).osso([s * .04, -.16, -.1], [s * .03, -.2, -.3], .06, .045, ESC).bola(s * .03, -.2, -.35, .055, .035, .075, ESC); return pivo(corpo, s * .2, -.12, -.36, b.malha(mt)); });
  const chama = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(s * .16, .46, .55);
    for (const [r, L, cor, op] of [[.12, 1, 0xff6a12, .55], [.075, .66, 0xffd25a, .85], [.04, .36, 0xffffff, .95]]) { const q = new THREE.ConeGeometry(r, L, 16, 1, true); q.rotateX(PI / 2); q.translate(0, 0, L / 2); g.add(new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }))); }
    corpo.add(g); return g;
  });
  G.scale.setScalar(1.35); let pose = .8;
  return { G, som: 'jato', move(dt, t, { x, y, z, rumo, arf, rol, tilt, jato = 0 }) {
    G.position.set(x, z + Math.sin(t * 2.1) * .06, -y); G.rotation.set(0, rumo, 0);
    const v = entre(-arf / .3, 0, 1); pose += ((1 - v) * .85 + .02 - pose) * (1 - Math.exp(-dt * 4));   // parada fica quase em pé; voando, deita
    corpo.rotation.set(pose, 0, rol * 1.5, 'YXZ'); cab.rotation.set(-pose * .8 + entre(tilt, -.3, .3) * .5, -rol * .5, Math.sin(t * 1.3) * .05); braco.forEach((b, i) => { b.rotation.x = Math.sin(t * 3 + i * 2) * .14 + v * .9; });
    chama.forEach((g, i) => { g.scale.set((1 + .1 * Math.sin(t * 60 + i)) * (1 + jato * .45), 1 + jato * .45, (.55 + v * .75 + .16 * Math.sin(t * 47 + i * 2) + .1 * Math.sin(t * 81)) * (1 + jato * 1.15)); });
  } };
}

// ---------- aves ----------
const chapa = (l, d, dy) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(l.map(p => new THREE.Vector2(...p))), { depth: d, bevelEnabled: false }); g.rotateX(PI / 2); g.translate(0, dy, 0); return g; };
function ave(mt, corpoM, cabM, { cab: [cy, cz], raiz: [rx, ry, rz], meio, dentro: fd, fora: ff, corAsa, corPonta, escala, ritmo, abre }) {
  const G = new THREE.Group(), corpo = new THREE.Group(); G.add(corpo); corpo.add(corpoM.malha(mt)); const cab = pivo(corpo, 0, cy, cz, cabM.malha(mt));
  const asa = (s, forma, faixas) => { const e = l => l.map(([x, z]) => [s * x, z]), M = new Massa(); M.poe(chapa(e(forma), .016, 0), corAsa); for (const f of faixas) M.poe(chapa(e(f), .024, .004), corPonta); return M.malha(mt); };
  const lados = [-1, 1].map(s => { const dentro = pivo(corpo, s * rx, ry, rz, asa(s, ...fd)), fora = pivo(dentro, s * meio, 0, 0, asa(s, ...ff)); return { s, dentro, fora }; });
  G.scale.setScalar(escala); let fase = 0, aperta = 0;
  return { G, som: 'asa', solta() { aperta = 1; }, fase: () => fase, move(dt, t, { x, y, z, rumo, arf, rol, tilt, sobe = 0 }) {
    const v = entre(-arf / .3, 0, 1), plana = v > .8 && sobe < .5 && t % 7 > 7 - abre, A = plana ? .06 : .75; fase += dt * (plana ? 3 : (15 - v * 4 + sobe * 4) * ritmo); const b = Math.sin(fase); aperta = Math.max(0, aperta - dt * 4);
    G.position.set(x, z - b * .05 * A, -y); G.rotation.set(0, rumo, 0); corpo.rotation.set((1 - v) * .32 + arf * .25 + aperta * .35, 0, rol * 1.6, 'YXZ'); cab.rotation.set(-(1 - v) * .3 + entre(tilt, -.4, .3) * .5, Math.sin(t * .9) * .25 * (1 - v), 0);
    for (const l of lados) { l.dentro.rotation.z = l.s * (.12 + b * A); l.fora.rotation.z = l.s * (-.1 + Math.sin(fase - .9) * A * .8); }
  } };
}
export function criaPombo(remendo) {
  const mt = material(remendo, { specular: 0x555566, shininess: 40 }), CZ = 0x8d99a6, ESC = 0x39424c, AZ = 0x5d6f86, PE = 0xd4524a, cAz = new THREE.Color(AZ), cRoxo = new THREE.Color(0x7a4a94);
  const c = new Massa(); c.bola(0, 0, .04, .17, .165, .34, CZ, { n: 28, m: 20, rx: .1, pinta: (k, x, y, z) => { if (z < -.12) k.lerp(cAz, Math.min(1, (-z - .12) * 5)); } });
  c.osso([0, .03, -.2], [0, .16, -.34], .135, .085, 0x2f8a63, { n: 22, pinta: (k, x, y, z) => k.lerp(cRoxo, (Math.sin(y * 34 + z * 16) * .5 + .5) * .75) });   // pescoço verde e roxo
  for (let i = -3; i <= 3; i++) { const a = i * .15, y = .01 - Math.abs(i) * .006; c.caixa(Math.sin(a) * .5, y, .28 + Math.cos(a) * .24, .085, .012, .4, i % 2 ? 0x7f8b98 : CZ, 0, a, 0).caixa(Math.sin(a) * .66, y + .002, .28 + Math.cos(a) * .4, .087, .014, .08, ESC, 0, a, 0); }
  for (const s of [-1, 1]) { c.osso([s * .06, -.13, .1], [s * .06, -.17, .28], .018, .014, PE); for (const q of [-.03, 0, .03]) c.osso([s * .06, -.17, .28], [s * .06 + q, -.185, .37], .011, .006, PE, { n: 6 }); }
  const h = new Massa(); h.bola(0, .03, -.03, .088, .09, .1, AZ).osso([0, .015, -.11], [0, -.012, -.2], .026, .008, 0x3b3a3c, { n: 10 }).bola(0, .03, -.128, .024, .016, .024, 0xf0eee8);
  for (const s of [-1, 1]) h.bola(s * .073, .045, -.06, .02, .024, .024, 0xf08a24, { n: 12 }).bola(s * .086, .045, -.064, .011, .013, .013, 0x0c0c0c, { n: 10 });
  return ave(mt, c, h, { cab: [.19, -.37], raiz: [.12, .09, -.08], meio: .4, corAsa: 0xb9c2cb, corPonta: ESC, escala: 1.35, ritmo: 1, abre: 2.4,
    dentro: [[[0, -.12], [.4, -.2], [.42, .24], [0, .26]], [[[.02, .1], [.42, .06], [.42, .1], [.02, .14]], [[.02, .18], [.42, .15], [.42, .19], [.02, .22]]]],
    fora: [[[0, -.2], [.22, -.17], [.52, .02], [.6, .16], [.44, .16], [.42, .22], [.3, .2], [.26, .26], [.14, .23], [0, .24]], [[[.4, -.055], [.52, .02], [.6, .16], [.44, .16]]]] });
}
// jacuguaçu (Penelope obscura): bronze bem escuro, pescoço e peito riscados de branco, barbela vermelha, pernas escuras
export function criaJacu(remendo) {
  const mt = material(remendo, { specular: 0x4a5a40, shininess: 45 }), COR = 0x4a4230, ESC = 0x2c2a20, PELE = 0x4d5a68, VERM = 0xd3202a, PE = 0x3a3638, claro = new THREE.Color(0xe8e4d6), verde = new THREE.Color(0x3c4a34);
  const risca = (k, x, y, z) => { const a = Math.atan2(x, y) * 13 + Math.floor(z * 24) * 1.7; k.lerp(verde, Math.max(0, y * 2)); if (z < .02 && Math.sin(a) > .8 && Math.sin(z * 150) > -.35 && y < .3) k.lerp(claro, .8); };
  const c = new Massa(); c.bola(0, 0, .02, .19, .19, .38, COR, { n: 56, m: 44, rx: .06, pinta: risca }).tubo([[0, .02, -.24], [0, .1, -.38], [0, .24, -.49], [0, .36, -.56]], u => .135 - .075 * Math.min(1, u * 1.25), COR, { n: 48, m: 40, ref: [0, 1, 0], pinta: risca });
  for (let i = -4; i <= 4; i++) { const a = i * .085, y = .02 - Math.abs(i) * .01, L = .82 - Math.abs(i) * .035; c.caixa(Math.sin(a) * (.26 + L / 2), y, .26 + Math.cos(a) * L / 2, .1, .014, L, i % 2 ? COR : ESC, 0, a, 0).bola(Math.sin(a) * (.26 + L), y, .26 + Math.cos(a) * L, .05, .007, .05, i % 2 ? COR : ESC, { n: 10, m: 6 }); }   // cauda comprida e larga
  for (const s of [-1, 1]) { c.osso([s * .08, -.14, .12], [s * .08, -.21, .34], .045, .022, COR).osso([s * .08, -.21, .34], [s * .08, -.22, .52], .018, .015, PE); for (const q of [-.045, 0, .045]) c.osso([s * .08, -.22, .52], [s * .08 + q, -.24, .63], .012, .007, PE, { n: 6 }); }
  const h = new Massa(); h.bola(0, .02, -.02, .068, .07, .09, COR, { pinta: risca }).bola(0, .01, -.06, .062, .052, .062, PELE).osso([0, .008, -.11], [0, -.018, -.185], .024, .009, 0x26262a, { n: 10 });
  for (let i = 0; i < 5; i++) h.osso([0, .075 - i * .004, -.04 + i * .025], [0, .125 - i * .012, .03 + i * .035], .014, .004, ESC, { n: 6 });       // topete curto
  h.bola(0, -.075, -.035, .03, .062, .042, VERM, { n: 18 }); for (const s of [-1, 1]) h.bola(s * .052, .028, -.055, .014, .017, .017, 0xc0392b, { n: 12 }).bola(s * .061, .028, -.058, .008, .01, .01, 0x0a0a0a, { n: 10 });
  return ave(mt, c, h, { cab: [.39, -.57], raiz: [.13, .1, -.1], meio: .4, corAsa: 0x544a36, corPonta: ESC, escala: 1.4, ritmo: .8, abre: 3.6,
    dentro: [[[0, -.14], [.4, -.2], [.42, .3], [0, .32]], [[[.02, .2], [.42, .18], [.42, .3], [.02, .32]]]],
    fora: [[[0, -.2], [.2, -.17], [.42, -.04], [.52, .12], [.42, .15], [.45, .24], [.32, .23], [.32, .31], [.18, .28], [.14, .33], [0, .3]], [[[.2, -.02], [.42, -.04], [.52, .12], [.42, .15], [.45, .24], [.32, .23], [.32, .31], [.18, .28], [.14, .33], [0, .3], [0, .2]]]] });
}

// ---------- músico da praça: homenagem, figura genérica (não copia o rosto nem a voz de ninguém) ----------
export function criaMusico(remendo, x, y, z, az) {
  const G = new THREE.Group(), mt = material(remendo), PELE = 0xb98562, LAR = 0xf2701d, AZUL = 0x27315a, MAD = 0xdc8a2c, BONE = 0x1b2136, CABELO = 0x2c241f, MARROM = 0x4a2418, CAPA = 0x26304e; G.position.set(x, z, -y); G.rotation.y = -az * PI / 180;
  const poeira = (k, X, Y, Z) => k.multiplyScalar(.93 + .12 * ruido(Math.round(X * 150), Math.round(Y * 150), Math.round(Z * 150))), creme = new THREE.Color(0xf6e6d2), sombra = new THREE.Color(0x8f5f45);
  // ---- parte parada: bermuda, pernas, tênis e a capa do violão em pé, encostada na mureta
  const b = new Massa(), dobra = (u, a, f = 9) => .006 * Math.sin(u * f + a * 2) + .004 * Math.sin(u * 23 + a * 3), pe = new Massa();
  b.tubo([[0, .47, .1], [0, .53, .06], [0, .62, .05]], (u, a) => .155 + .03 * Math.abs(Math.sin(a)), AZUL, { pinta: poeira });
  for (const s of [-1, 1]) {
    b.tubo([[s * .08, .555, .08], [s * .13, .565, -.1], [s * .19, .575, -.27], [s * .215, .57, -.36]], (u, a) => .092 + .018 * u + dobra(u, a, 14), AZUL, { m: 34, pinta: poeira }).tubo([[s * .208, .572, -.335], [s * .217, .57, -.366]], (u, a) => .113 + dobra(1, a, 14), 0x35407a, { m: 3 });
    b.tubo([[s * .18, .565, -.25], [s * .225, .57, -.41]], u => .068 - .004 * u, PELE);
    const M = s > 0 ? pe : b, o = s > 0 ? [.23, .1, -.4] : [0, 0, 0], q = (X, Y, Z) => [X - o[0], Y - o[1], Z - o[2]];
    b.bola(s * .227, .562, -.435, .064, .066, .062, PELE);
    M.tubo([q(s * .227, .56, -.44), q(s * .232, .42, -.445), q(s * .232, .28, -.42), q(s * .23, .12, -.4)], (u, a) => .06 - .022 * u + .012 * Math.sin(Math.min(1, u * 1.7) * PI) * (1 - .8 * Math.cos(a)) * .7, PELE, { m: 30 });
    M.tubo([q(s * .23, .17, -.405), q(s * .23, .09, -.4)], (u, a) => .043 + .003 * Math.sin(u * 40), 0xe9e9e6, { m: 14 });
    M.tubo([q(s * .23, .075, -.345), q(s * .232, .08, -.42), q(s * .238, .062, -.52), q(s * .243, .05, -.6)], (u, a) => (u < .5 ? .05 : .05 - .02 * (u - .5) * 2) * (Math.abs(Math.sin(a)) * .1 + .95), 0x2b2f3a, { m: 20 }).bola(...q(s * .243, .05, -.6), .042, .036, .035, 0xe4e4e0).caixa(...q(s * .237, .014, -.47), .096, .028, .29, 0xf2f2ee, 0, -s * .04).caixa(...q(s * .237, .001, -.47), .098, .006, .294, 0x3a3a3a, 0, -s * .04);
    for (let i = 0; i < 4; i++) M.caixa(...q(s * (.234 + i * .002), .122 - i * .009, -.43 - i * .026), .05, .006, .008, 0xf2f2ee, .3, 0, 0); M.caixa(...q(s * .283, .06, -.45), .006, .02, .1, 0xf2701d, 0, -s * .05);
  }
  const cp = (d, f = 0) => [1.0, .3 + .95 * d + .31 * f, -.3 + .31 * d - .95 * f], IN = .315; b.poe(new Shape8(.27, 0).g(.11, .02), CAPA, M4(...cp(0), IN, 0, -PI / 2)).tubo([cp(.2), cp(.4), cp(.68), cp(.76)], (u, a) => (.082 - .012 * u) * (.75 + .3 * Math.sin(a) ** 2), CAPA, { m: 14 }).caixa(...cp(.36, .068), .014, .6, .008, 0x8a90a4, IN).caixa(...cp(-.02, .08), .2, .2, .02, 0x1f2742, IN).caixa(...cp(.02, .092), .16, .008, .006, 0x8a90a4, IN);
  b.tubo([cp(.14, .07), cp(.18, .13), cp(.3, .13), cp(.34, .07)], .012, 0x10141f, { m: 14, n: 10 });
  G.add(b.malha(mt)); const bate = pivo(G, .23, .1, -.4, pe.malha(mt));
  // ---- tronco: camiseta com caimento, estampa clara, mangas soltas
  const estampa = (k, X, Y, Z) => { poeira(k, X, Y, Z); if (Z < -.05 && Math.abs(Y - .33 - .12 * X) < .022 + .014 * Math.sin(X * 90) && Math.abs(X) < .09) k.lerp(creme, .85); if (Z < -.05 && Math.hypot(X + .06, (Y - .385) * 1.2) < .022) k.lerp(creme, .85); };
  const t = new Massa(); t.tubo([[0, -.03, .02], [0, .1, .015], [0, .24, 0], [0, .37, -.01], [0, .455, -.005], [0, .5, 0]], (u, a) => { const w = u < .6 ? .165 + .035 * u : u < .85 ? .186 - (u - .6) * .1 : .161 - (u - .85) * .62; return w * (.8 + .32 * Math.sin(a) ** 2) + (u < .75 ? .007 * Math.sin(a * 5 + u * 11) * (1 - u) + .005 * Math.sin(u * 30 + a * 2) * (1 - u) : 0); }, LAR, { n: 72, m: 60, pinta: estampa });
  t.poe(new THREE.TorusGeometry(.066, .011, 10, 28), 0xd95c10, M4(0, .505, -.004, PI / 2 - .12, 0, 0, 1.05, 1, 1)).tubo([[0, .46, .005], [0, .54, 0], [0, .6, -.012]], (u, a) => .053 + .006 * (1 - u) + (Math.abs(a - 0) < .5 || a > 5.8 ? .004 * Math.sin(u * PI) : 0), PELE);
  // violão: corpo recortado, boca com roseta, cavalete, cordas, trastes e tarraxas
  const vm = new THREE.Group(); vm.position.set(.12, .14, -.235); vm.rotation.set(-.16, -.1, -.1); vm.updateMatrix(); const noViolao = (X, Y, Z) => V(X, Y, Z).applyMatrix4(vm.matrix).toArray();
  const vio = new Massa(), F = -.056; vio.poe(new Shape8(.25, 1).g(.095, .007), MAD, undefined, (k, X, Y, Z) => { if (Math.abs(Z) < .04) k.multiplyScalar(.42); else k.multiplyScalar(.93 + .1 * Math.sin(Y * 260 + Math.sin(X * 9) * 2)); });
  vio.poe(new THREE.CircleGeometry(.049, 32), 0x0d0806, M4(-.045, 0, F, 0, PI, 0)); for (const [r1, r2, c] of [[.05, .054, 0x2a120a], [.055, .06, 0xe6c78a], [.061, .066, 0x2a120a]]) vio.poe(new THREE.RingGeometry(r1, r2, 40), c, M4(-.045, 0, F, 0, PI, 0));
  vio.caixa(.115, 0, F - .004, .028, .17, .011, 0x35160c).caixa(.108, 0, F - .011, .004, .075, .005, 0xf0ead8).caixa(-.28, 0, F + .004, .39, .054, .014, 0x24120c).osso([-.24, 0, -.028], [-.56, 0, -.034], .027, .023, MARROM, { n: 16 }).caixa(-.655, 0, -.03, .16, .078, .02, 0x6a2a1c, 0, -.12, 0).caixa(-.572, 0, F + .001, .006, .054, .018, 0xf0ead8);
  for (let i = 0; i < 6; i++) vio.osso([.108, (i - 2.5) * .0105, F - .0135], [-.572, (i - 2.5) * .0082, F - .009], .0011, .0011, i < 3 ? 0xf4efe0 : 0xc9b27a, { n: 5, reto: 1 }); for (let i = 0; i < 15; i++) vio.caixa(-.572 + .65 * (1 - 2 ** (-(i + 1) / 12)), 0, F - .004, .0022, .052, .003, 0xd9dcde); for (const X of [-.42, -.36, -.27]) vio.bola(X, 0, F - .0035, .004, .004, .001, 0xf4efe0, { n: 8, m: 6 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) vio.osso([-.61 - i * .042, s * .036, -.034], [-.61 - i * .042, s * .056, -.034], .0035, .0035, 0xd9dcde, { n: 6 }).bola(-.61 - i * .042, s * .062, -.034, .011, .008, .012, 0xf4f0e6, { n: 10, m: 8 }); vm.add(vio.malha(mt));
  // alça larga: sai do corpo do violão, cruza o peito, passa no ombro e volta pelas costas
  { const cv = new THREE.CatmullRomCurve3([noViolao(.235, .04, 0), [.235, .13, .09], [.13, .25, .172], [-.02, .4, .15], [-.1, .482, .06], [-.118, .488, -.03], [-.09, .42, -.125], [-.03, .31, -.168], noViolao(-.17, .06, .03)].map(p => V(...p)), false, 'centripetal'), n = 70, P = [], I = []; for (let i = 0; i <= n; i++) { const c = cv.getPointAt(i / n), d = cv.getTangentAt(i / n), fora = V(c.x * .7, Math.max(0, c.y - .43) * 6, c.z * 1.4).normalize(), l = d.clone().cross(fora).normalize(); fora.copy(l).cross(d).normalize(); for (const [a, h] of [[-.024, .004], [.024, .004], [.024, -.003], [-.024, -.003]]) P.push(...c.clone().addScaledVector(l, a).addScaledVector(fora, h).toArray()); if (i < n) for (let j = 0; j < 4; j++) { const a = i * 4 + j, e = i * 4 + (j + 1) % 4; I.push(a, e, a + 4, e, e + 4, a + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); t.poe(g, BONE); }
  const manga = (M, s, cot) => { const o = [s * .165, .425, -.005], e = cot, m = o.map((v, i) => v + (e[i] - v) * .62); M.tubo([[s * .11, .44, 0], o, m], (u, a) => .073 + .014 * u + .006 * Math.sin(a * 4 + u * 12) * u, LAR, { m: 26, n: 40, pinta: poeira }).tubo([o, e], u => .05 - .008 * u, PELE).bola(...e, .042, .042, .042, PELE); };
  const dedo = (M, pts) => M.tubo(pts, u => .0098 - .0025 * u, PELE, { n: 10, m: 10 }).bola(...pts[pts.length - 1], .0076, .0076, .0076, PELE, { n: 10, m: 8 });
  // braço esquerdo: mão no braço do violão, dedos apertando as cordas
  const pulso = noViolao(-.47, -.075, .02), cotE = [-.36, .14, -.1]; manga(t, -1, cotE); t.tubo([cotE, cotE.map((v, i) => (v + pulso[i]) / 2 + (i === 1 ? -.012 : 0)), pulso], u => .042 - .015 * u, PELE); t.bola(...noViolao(-.475, -.045, .012), .042, .034, .024, PELE, { rz: .2 });
  for (let i = 0; i < 4; i++) { const X = -.448 - i * .02, y1 = [.012, .004, -.006, .012][i]; dedo(t, [noViolao(X, -.05, 0), noViolao(X - .004, -.052, -.05), noViolao(X - .004, -.03, -.088), noViolao(X - .002, y1, F - .014)]); } dedo(t, [noViolao(-.45, -.045, .02), noViolao(-.44, 0, .018), noViolao(-.445, .035, .0)]);
  const cotD = [.37, .2, -.1]; manga(t, 1, cotD); const tr = pivo(G, 0, .56, .06, t.malha(mt)); tr.add(vm);
  // braço direito dedilhando, preso no cotovelo
  const a = new Massa(), alvo = noViolao(-.0, .045, F - .03).map((v, i) => v - cotD[i]), pd = alvo.map(v => v * .86), L = (dx, dy, dz) => [alvo[0] + dx, alvo[1] + dy, alvo[2] + dz]; a.tubo([[0, 0, 0], pd.map((v, i) => v * .5 + (i === 1 ? .01 : 0)), pd], u => .042 - .015 * u, PELE).tubo([pd, L(-.01, .004, -.006), L(-.035, -.008, -.004)], (u, g) => .026 + .012 * Math.sin(u * PI) * Math.abs(Math.cos(g)), PELE, { m: 16, ref: [0, 1, 0] });
  for (let i = 0; i < 4; i++) dedo(a, [L(-.03, .018 - i * .015, -.004), L(-.056, .012 - i * .016, -.012), L(-.068, -.008 - i * .014, .002), L(-.06, -.024 - i * .011, .018)]); dedo(a, [L(-.012, .02, -.012), L(-.035, .038, -.016), L(-.06, .032, -.004)]); const mao = pivo(tr, ...cotD, a.malha(mt));
  // cabeça genérica de boné
  const h = new Massa(), pele = (k, X, Y, Z) => { if (Y < .075 && Z < .03) k.lerp(sombra, .18); poeira(k, X, Y, Z); };
  h.bola(0, .115, 0, .083, .112, .1, PELE, { n: 40, m: 30, pinta: pele }).bola(0, .055, -.028, .064, .058, .068, PELE, { n: 32, m: 24, pinta: pele }).tubo([[0, .135, -.092], [0, .108, -.112], [0, .09, -.12]], u => .008 + .005 * u, PELE, { n: 14, m: 10 }).bola(0, .092, -.113, .0145, .012, .013, PELE); for (const s of [-1, 1]) {
    h.bola(s * .011, .088, -.108, .009, .008, .011, PELE).bola(s * .034, .124, -.086, .0165, .0095, .012, 0xf1ece4).bola(s * .034, .123, -.0955, .0068, .0072, .004, 0x2a1a10, { n: 12 }).tubo([[s * .016, .13, -.095], [s * .034, .136, -.098], [s * .052, .128, -.089]], .0042, PELE, { n: 8, m: 10 }).tubo([[s * .015, .141, -.093], [s * .036, .1445, -.092], [s * .054, .138, -.082]], .004, CABELO, { n: 8, m: 10 });
    h.bola(s * .084, .112, .008, .012, .03, .019, PELE).bola(s * .09, .112, .004, .006, .02, .011, 0xa06e4e).bola(s * .072, .135, .03, .02, .04, .05, CABELO); } h.bola(0, .125, .045, .078, .075, .06, CABELO).tubo([[-.026, .054, -.09], [0, .0585, -.0985], [.026, .054, -.09]], .0048, 0x9c5a4a, { n: 8, m: 12 });
  const ang = Array.from({ length: 15 }, (_, i) => (i / 14 - .5) * 2.1), gomo = (k, X, Y, Z) => { if (Math.abs(Math.sin(Math.atan2(X, Z) * 3)) < .045) k.multiplyScalar(.55); }; h.poe(new THREE.LatheGeometry([[.001, .247], [.03, .244], [.062, .23], [.084, .205], [.093, .175], [.094, .148]].map(p => new THREE.Vector2(...p)), 60), BONE, M4(0, 0, .004, 0, 0, 0, 1, 1, 1.1), gomo).bola(0, .248, .004, .008, .005, .008, BONE);
  { const P = [], I = []; for (const dy of [0, -.006]) for (let j = 0; j <= 5; j++) for (const g of ang) { const r = .092 + j / 5 * .068 * Math.cos(g * .72); P.push(Math.sin(g) * r * (1 - .1 * j / 5), .153 + dy - .02 * j / 5 - .016 * Math.sin(g) ** 2 * (j / 5), -Math.cos(g) * r * 1.08); } for (const o of [0, 90]) for (let j = 0; j < 5; j++) for (let i = 0; i < 14; i++) { const q = o + j * 15 + i; I.push(q, q + 1, q + 15, q + 1, q + 16, q + 15); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); h.poe(g, BONE); }
  const cab = pivo(tr, 0, .55, -.018, h.malha(mt)), boca = new Massa().bola(0, 0, 0, .02, .013, .008, 0x35100e).bola(0, .007, -.003, .014, .0035, .006, 0xf2ece2).malha(mt); boca.position.set(0, .043, -.0905); cab.add(boca);
  // notas musicais subindo
  const notas = ['♪', '♫', '♩'].map(s => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '700 54px system-ui,"Segoe UI Symbol",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = 'rgba(20,28,34,.8)'; g.strokeText(s, 32, 34); g.fillStyle = '#fff'; g.fillText(s, 32, 34); return new THREE.CanvasTexture(c); });
  const soltas = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: notas[i % 3], transparent: true, depthWrite: false })); G.add(m); return m; });
  return { G, move(s, dist, canto) {
    G.visible = dist < 700; if (dist > 200) return; const k = s * 104 / 60;
    tr.rotation.set(Math.sin(k * PI / 2) * .02, Math.sin(k * PI / 4) * .05, Math.sin(k * PI / 2) * .035); cab.rotation.set(-.12 + Math.sin(k * PI) * .035, .12 * Math.sin(k * PI / 8), Math.sin(k * PI / 2) * .06); mao.rotation.x = Math.sin(k * 2 * PI) * .2; bate.rotation.x = Math.max(0, Math.sin(k * 2 * PI)) * .1;
    const ab = canto === undefined ? Math.max(0, Math.sin(k * PI * 1.5)) : canto; boca.scale.set(1 - ab * .15, .25 + ab * 1.1, 1);
    soltas.forEach((m, i) => { const u = (s * .22 + i / 6) % 1; m.position.set(-.35 + Math.sin(u * 7 + i * 2) * .25 - u * .5, 1.35 + u * 1.9, -.2); m.scale.setScalar((.17 + .05 * (i % 2)) * Math.min(1, u * 6)); m.material.opacity = Math.min(1, (1 - u) * 2.2); });
  } };
}

// ---------- marcas do pombo: ficam na cidade (e neste aparelho, para a próxima visita) ----------
const MAX = 300, GOMOS = 28, NV = 1 + GOMOS * 2, CHAVE = 'voo-rds-marcas';
export function criaMarcas({ remendo, cena, chao, topo, alvos, aoCair }) {
  const nova = () => new THREE.BufferAttribute(new Float32Array(MAX * NV * 3), 3), pos = nova(), nor = nova(), cor = nova(), idx = [];
  for (let k = 0; k < MAX; k++) for (let i = 0; i < GOMOS; i++) { const b = k * NV, a = b + 1 + i, c = b + 1 + (i + 1) % GOMOS; idx.push(b, a, c, a, a + GOMOS, c + GOMOS, a, c + GOMOS, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('color', cor); g.setIndex(idx);
  const malha = new THREE.Mesh(g, material(remendo, { specular: 0x888888, shininess: 60, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); malha.frustumCulled = false; malha.receiveShadow = true; cena.add(malha);
  const lista = [], raio = new THREE.Raycaster(), ocultas = new Set(); let prox = 0, total = 0;   // ocultas: em zona não montada; continuam na lista e guardadas
  function desenha([x, y, z, nx, ny, nz, r, s]) {                       // mancha irregular colada na superfície; na parede escorre
    const k = prox++ % MAX, N = V(nx, ny, nz), parede = Math.abs(ny) < .5, lado = V(0, 1, 0).cross(N); if (lado.lengthSq() < 1e-4) lado.set(1, 0, 0); lado.normalize(); const alto = N.clone().cross(lado), q = V(0, 0, 0);
    const poe = (i, a, d, h, c) => { let v = Math.sin(a) * d; if (parede && v < 0) v *= 1 + 2.2 * ruido(i, s, 5); q.set(x, y, z).addScaledVector(lado, Math.cos(a) * d).addScaledVector(alto, v).addScaledVector(N, h); const j = k * NV + i; pos.setXYZ(j, q.x, q.y, q.z); nor.setXYZ(j, nx, ny, nz); cor.setXYZ(j, ...c); };
    poe(0, 0, 0, .07, [.12, .14, .07]);
    for (let i = 0; i < GOMOS; i++) { const a = i / GOMOS * 2 * PI, e = .5 + .27 * Math.sin(a * 2 + s) + .23 * Math.sin(a * 5 + s * 2.3); poe(1 + i, a, r * (.24 + .12 * ruido(i, s, 2)), .06, [.86, .87, .8]); poe(1 + GOMOS + i, a, r * (.7 + .55 * e), .012, [.93, .93, .88]); }
    pos.needsUpdate = nor.needsUpdate = cor.needsUpdate = true;
  }
  const grava = () => { try { localStorage.setItem(CHAVE, JSON.stringify({ total, l: lista })); } catch { } };
  try { const s = JSON.parse(localStorage.getItem(CHAVE)); if (Array.isArray(s?.l)) { for (const q of s.l.slice(-MAX)) if (Array.isArray(q) && q.length === 8 && q.every(Number.isFinite)) { lista.push(q); desenha(q); } total = Math.max(lista.length, Number.isInteger(s.total) ? s.total : 0); } } catch { }
  const mt = material(remendo), gotas = [], gota = new Massa().bola(0, 0, 0, .09, .13, .09, 0xf2f1e6, { n: 12, m: 10 }).bola(0, .08, 0, .05, .06, .05, 0x59604a, { n: 10, m: 8 }).malha(mt); let semente = Date.now() % 9973;
  function cai(p) {
    const d = p.v.clone().normalize(), o = p.m.position; raio.set(o.clone().addScaledVector(d, -4), d); raio.near = 0; raio.far = 9; let P = null, n = null;
    for (const h of raio.intersectObjects(alvos(), false)) { if (!h.face) continue; n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.dot(d) > 0) continue; P = h.point.clone(); break; }
    if (!P) { const X = o.x, Y = -o.z, e = 1.5, zt = topo(X, Y, o.y), zc = chao(X, Y); P = V(X, Math.max(zc, zt) + .06, -Y); n = zt > zc ? V(0, 1, 0) : V(chao(X - e, Y) - chao(X + e, Y), 2 * e, chao(X, Y + e) - chao(X, Y - e)).normalize(); }
    P.addScaledVector(n, .03); const q = [P.x, P.y, P.z, n.x, n.y, n.z, .42 + .3 * ruido(++semente, 1, 2), semente].map(a => Math.round(a * 1000) / 1000); lista.push(q); if (lista.length > MAX) lista.shift(); total++; desenha(q); grava(); aoCair?.(P, total);
  }
  const redesenha = () => { prox = 0; pos.array.fill(0); pos.needsUpdate = true; for (const q of lista) if (!ocultas.has(q)) desenha(q); };
  return {
    get total() { return total; }, lista, ocultas,
    solta(x, y, z, vx, vy, vz) { const m = gota.clone(); m.position.set(x, z, -y); cena.add(m); gotas.push({ m, v: V(vx, vz - 1, -vy), t: 0 }); },
    passo(dt) {
      for (let i = gotas.length - 1; i >= 0; i--) {
        const p = gotas[i], n = Math.max(1, Math.ceil(p.v.length() * dt / .8)), d = dt / n; let fim = false;
        for (let j = 0; j < n && !fim; j++) { p.v.y -= 9.81 * d; p.m.position.addScaledVector(p.v, d); const X = p.m.position.x, Y = -p.m.position.z; if (p.m.position.y <= Math.max(chao(X, Y), topo(X, Y, p.m.position.y + .6))) { cai(p); fim = true; } }
        p.t += dt; if (fim || p.t > 25) { cena.remove(p.m); gotas.splice(i, 1); }
      }
    },
    limpa() { lista.length = 0; ocultas.clear(); total = prox = 0; pos.array.fill(0); pos.needsUpdate = true; grava(); },
    esconde(qs) { for (const q of qs) ocultas.add(q); redesenha(); }, mostra(qs) { for (const q of qs) ocultas.delete(q); redesenha(); }
  };
}

// ---------- som: tudo sintetizado aqui; o refrão do violão é próprio e só instrumental (sem voz) ----------
const hz = n => 440 * 2 ** ((n - 69) / 12), BPM = 96, PASSO = 60 / BPM / 2, PASSOS = 32, suave = x => x * x * (3 - 2 * x);
// quatro compassos em sol maior (sol, mi menor, dó, ré) que voltam ao sol sem emenda; b = baixo (raiz, quinta), c = cordas da batida
const ACORDES = [{ b: [43, 50], c: [55, 59, 62, 67] }, { b: [40, 47], c: [52, 55, 59, 64] }, { b: [48, 43], c: [52, 55, 60, 64] }, { b: [50, 45], c: [54, 57, 62, 66] }];
// melodia dedilhada: [colcheia (0 a 31), nota MIDI, duração em colcheias, força]
const MELODIA = [[0, 74, 2, .8], [2, 71, 1, .6], [3, 74, 1, .65], [4, 79, 2, .85], [6, 78, 1, .6], [7, 76, 1, .6],
  [8, 76, 2, .8], [10, 71, 1, .6], [11, 76, 1, .65], [12, 74, 1, .7], [13, 71, 1, .6], [14, 67, 2, .7],
  [16, 72, 2, .8], [18, 76, 1, .62], [19, 79, 1, .7], [20, 76, 2, .75], [22, 74, 1, .6], [23, 72, 1, .6],
  [24, 69, 1, .65], [25, 74, 1, .65], [26, 78, 2, .85], [28, 78, 1, .6], [29, 76, 1, .6], [30, 69, 1, .6], [31, 71, 1, .65]];
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// filtro de duas passadas: a primeira só prepara o estado, assim o fim do trecho emenda com o começo
function roda(a, c, st) {
  const [b0, b1, b2, a1, a2] = c; let x1 = st[0], x2 = st[1], y1 = st[2], y2 = st[3];
  for (let n = 0; n < a.length; n++) { const v = a[n], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; a[n] = y; }
  st[0] = x1; st[1] = x2; st[2] = y1; st[3] = y2;
}
function biquad(x, tipo, f0, Q, dB, sr) {
  const A = 10 ** (dB / 40), w = 2 * Math.PI * f0 / sr, c = Math.cos(w), al = Math.sin(w) / (2 * Q); let b0, b1, b2, a0, a1, a2;
  if (tipo === 'hp' || tipo === 'lp') { const m = tipo === 'hp' ? 1 : -1; b0 = (1 + m * c) / 2; b1 = -m * (1 + m * c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
  const k = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0], st = new Float64Array(4); roda(x.slice(), k, st); roda(x, k, st);
}
const eco = (x, atraso, fb) => { const N = x.length, y = new Float32Array(N); for (let p = 0; p < 4; p++) { for (let n = 0; n < atraso; n++) y[n] = x[n] + fb * y[n - atraso + N]; for (let n = atraso; n < N; n++) y[n] = x[n] + fb * y[n - atraso]; } return y; };
// uma corda dedilhada (Karplus-Strong com afinação fracionária); escreve em out de forma circular
function corda(out, y, sr, rnd, ini, nota, forca, t60) {
  const N = out.length, D = sr / hz(nota), w1 = .4, L = Math.floor(D - w1 - .5), fr = D - w1 - L, c = (1 - fr) / (1 + fr), g = 10 ** (-3 * D / (sr * t60)), len = Math.min(y.length, Math.round(sr * t60)), al = .12 + .26 * forca;
  let p = 0, pico = 0, med = 0;
  for (let i = 0; i <= L; i++) { p += (rnd() * 2 - 1 - p) * al; y[i] = p; }
  const k = Math.max(1, Math.round(L * .14)); for (let i = L; i >= k; i--) y[i] -= y[i - k];          // posição da palheta
  for (let i = 0; i <= L; i++) med += y[i]; med /= L + 1; for (let i = 0; i <= L; i++) { y[i] -= med; pico = Math.max(pico, Math.abs(y[i])); }
  const e = forca * .9 / pico; for (let i = 0; i <= L; i++) y[i] *= e;
  let ap = 0, vp = 0; for (let n = L + 1; n < len; n++) { const v = g * ((1 - w1) * y[n - L] + w1 * y[n - L - 1]), a = c * (v - ap) + vp; vp = v; ap = a; y[n] = a; }
  for (let n = 0, j = ini; n < len; n++, j++) { if (j >= N) j -= N; out[j] += n < 24 ? y[n] * n / 24 : len - n < 480 ? y[n] * (len - n) / 480 : y[n]; }
}
// refrão de 10 s (4 compassos a 96 bpm), mono, pico em 0,85; as notas que passam do fim voltam ao começo
export function sintetizaRefrao(sr) {
  const N = Math.round(sr * PASSO * PASSOS), out = new Float32Array(N), y = new Float32Array(Math.ceil(sr * 3)), rnd = mulberry32(2026);
  const quando = s => s * PASSO + (s % 2 ? .012 : 0) + (rnd() - .5) * .008;
  const toca = (t, nota, f, t60) => corda(out, y, sr, rnd, (Math.round(t * sr) % N + N) % N, nota, f * (.92 + .16 * rnd()), t60);
  const bate = (t, cs, desce, f) => (desce ? cs : cs.slice(1).reverse()).forEach((n, i) => toca(t + i * (desce ? .012 : .008), n, f * (1 - .05 * i), .9));
  ACORDES.forEach((a, c) => { for (let s = 0; s < 8; s++) { const t = quando(c * 8 + s);
    if (s === 0) toca(t, a.b[0], .95, 2.6); else if (s === 4) toca(t, a.b[1], .8, 2.4); else if (s === 2 || s === 6) bate(t, a.c, true, s === 2 ? .42 : .36); else if (s === 3 || s === 7) bate(t, a.c, false, .24); } });
  for (const [g, n, d, f] of MELODIA) toca(quando(g) + .006, n, f, 1.7 + .12 * d);
  biquad(out, 'hp', 70, .7, 0, sr); biquad(out, 'pk', 105, 1.4, 5, sr); biquad(out, 'pk', 210, 1.5, 3, sr); biquad(out, 'pk', 420, 1.2, 2, sr); biquad(out, 'pk', 2800, .9, 2, sr); biquad(out, 'lp', 6500, .7, 0, sr);   // corpo do violão
  const e1 = eco(out, Math.round(sr * .031), .3), e2 = eco(out, Math.round(sr * .043), .3), e3 = eco(out, Math.round(sr * .057), .3);
  for (let n = 0; n < N; n++) out[n] += .09 * (e1[n] + e2[n] + e3[n] - 3 * out[n]);
  let pico = 0; for (let n = 0; n < N; n++) pico = Math.max(pico, Math.abs(out[n]));
  for (let n = 0; n < N; n++) out[n] = Math.tanh(1.4 * out[n] / pico) / Math.tanh(1.4) * .85;
  return out;
}
export function criaSom() {
  let A = null, geral, mestre, mus, ar, pan, refrao = null, fonte = null, zero = 0, vozAte = 0, chiado, motorG, motorF, ligado = true, calado = false;
  const NIVEL = .8, volume = d => d < 15 ? 1 : d < 60 ? 1 - .45 * suave((d - 15) / 45) : d < 130 ? .55 * (1 - (d - 60) / 70) ** 1.5 : 0;
  function abre() {
    if (A) { if (A.state !== 'running' && ligado && !document.hidden) A.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C();
    // mestre: liga/desliga tudo; o violão vai direto para ele (a distância precisa soar), os efeitos passam pelo compressor
    mestre = A.createGain(); mestre.gain.value = ligado ? 1 : 0; const lim = A.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; mestre.connect(lim).connect(A.destination);
    geral = A.createGain(); geral.gain.value = .9; geral.connect(A.createDynamicsCompressor()).connect(mestre);
    mus = A.createGain(); mus.gain.value = 0; ar = A.createBiquadFilter(); ar.type = 'lowpass'; ar.frequency.value = 12000; pan = A.createStereoPanner ? A.createStereoPanner() : A.createGain(); mus.connect(ar).connect(pan).connect(mestre);
    const sr = A.sampleRate; chiado = A.createBuffer(1, sr * 2, sr); const r = chiado.getChannelData(0); for (let i = 0; i < r.length; i++) r[i] = Math.random() * 2 - 1;
    const motor = A.createBufferSource(); motor.buffer = chiado; motor.loop = true; motorF = A.createBiquadFilter(); motorF.type = 'lowpass'; motorF.frequency.value = 400; motorG = A.createGain(); motorG.gain.value = 0; motor.connect(motorF).connect(motorG).connect(geral); motor.start();
    setTimeout(() => { try { if (!A) return; const s = sintetizaRefrao(A.sampleRate); refrao = A.createBuffer(1, s.length, A.sampleRate); refrao.getChannelData(0).set(s); } catch { } }, 30);   // fora do toque, para não travar o Decolar
  }
  const inicia = t => { fonte = A.createBufferSource(); fonte.buffer = refrao; fonte.loop = true; fonte.connect(mus); fonte.start(t); };
  const sopro = (dur, f0, f1, g) => { if (!A || !ligado) return; const t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), v = A.createGain(); s.buffer = chiado; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(v).connect(geral); s.start(t, Math.random()); s.stop(t + dur); };
  const pronto = () => A && ligado && A.state === 'running';
  // um som de fundo/tom com envelope: osc -> (tremor) -> envelope -> saída
  const tom = (saida, tipo, t, d, f0, f1, f2, v, tremHz, tremProf) => {
    const o = A.createOscillator(), e = A.createGain(), tr = A.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + d * .45); o.frequency.linearRampToValueAtTime(f2, t + d);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + Math.min(.04, d * .25)); e.gain.setValueAtTime(v, t + d * .6); e.gain.linearRampToValueAtTime(0, t + d);
    tr.gain.value = 1 - tremProf; if (tremHz) { const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = tremHz; lg.gain.value = tremProf; l.connect(lg).connect(tr.gain); l.start(t); l.stop(t + d + .02); }
    o.connect(tr).connect(e).connect(saida); o.start(t); o.stop(t + d + .02);
  };
  const ruido = (saida, t, d, tipo, f, Q, v) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), e = A.createGain(); s.buffer = chiado; b.type = tipo; b.frequency.value = f; b.Q.value = Q; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + Math.min(.02, d / 3)); e.gain.linearRampToValueAtTime(0, t + d); s.connect(b).connect(e).connect(saida); s.start(t, Math.random()); s.stop(t + d + .02); };
  document.addEventListener('visibilitychange', () => { if (!A) return; if (document.hidden) A.suspend().catch(() => {}); else if (ligado) A.resume().catch(() => {}); });
  return {
    abre, get ligado() { return ligado; }, estado: () => A && [A.state, mus.gain.value, fonte ? 1 : 0],
    alterna() { ligado = !ligado; abre(); if (A) mestre.gain.setTargetAtTime(ligado ? 1 : 0, A.currentTime, .05); return ligado; },
    splash(d) { sopro(.16, 1500, 200, .55 / (1 + d / 25)); }, asa() { sopro(.13, 700, 180, .11); },
    solta() { if (!A || !ligado) return; const t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(170, t + .14); g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .15); o.connect(g).connect(geral); o.start(t); o.stop(t + .16); },
    saida: () => pronto() ? [A, geral, chiado] : null,      // para o motor do carro (chaofirme.js); null com o som desligado
    boca() { return 0; },
    cala(v) { calado = !!v; },
    // rajada de 3 s: arranque forte, sustenta e apaga
    jato() {
      if (!pronto()) return; const t = A.currentTime, T = 3, s = A.createBufferSource(), f = A.createBiquadFilter(), v = A.createGain(), r = A.createOscillator(), rf = A.createBiquadFilter(), rv = A.createGain();
      s.buffer = chiado; s.loop = true; f.type = 'lowpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3200, t + .25); f.frequency.exponentialRampToValueAtTime(1500, t + 1.2); f.frequency.exponentialRampToValueAtTime(700, t + T);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.3, t + .1); v.gain.linearRampToValueAtTime(.17, t + .5); v.gain.linearRampToValueAtTime(.15, t + T - .5); v.gain.linearRampToValueAtTime(0, t + T);
      r.type = 'sawtooth'; r.frequency.setValueAtTime(55, t); r.frequency.linearRampToValueAtTime(95, t + .4); r.frequency.linearRampToValueAtTime(80, t + T); rf.type = 'lowpass'; rf.frequency.value = 240;
      rv.gain.setValueAtTime(0, t); rv.gain.linearRampToValueAtTime(.12, t + .12); rv.gain.linearRampToValueAtTime(.07, t + .6); rv.gain.linearRampToValueAtTime(.06, t + T - .5); rv.gain.linearRampToValueAtTime(0, t + T);
      s.connect(f).connect(v).connect(geral); r.connect(rf).connect(rv).connect(geral); s.start(t, Math.random()); s.stop(t + T + .05); r.start(t); r.stop(t + T + .05);
    },
    // voz dos bichos, sintetizada; id desconhecido não faz nada; se o anterior ainda soa, ignora
    bicho(id) {
      if (!pronto() || (id !== 'pombo' && id !== 'jacu') || A.currentTime < vozAte) return;
      const t0 = A.currentTime + .01, k = 1 + (Math.random() - .5) * .14, q = 1 + (Math.random() - .5) * .16, saida = A.createGain(), fl = A.createBiquadFilter(); saida.gain.value = id === 'pombo' ? .45 : .9; fl.type = 'lowpass'; saida.connect(fl).connect(mestre);   // direto no mestre: o compressor do geral deixaria os dois com o mesmo volume
      if (id === 'pombo') {        // gru-gruuu-gru: três sílabas redondas e graves, com tremor de garganta
        fl.frequency.value = 1300;
        for (const [a, d, f0, f1, f2, v] of [[0, .2, 300, 350, 280, .5], [.27, .62, 290, 400, 300, .7], [.97, .23, 320, 345, 270, .45]]) { const t = t0 + a * q, D = d * q; tom(saida, 'triangle', t, D, f0 * k, f1 * k, f2 * k, v, 26 + 4 * Math.random(), .5); tom(saida, 'sine', t, D, f0 * k, f1 * k, f2 * k, v * .8, 0, 0); }
        vozAte = t0 + 1.25 * q;
      } else {                     // jacu: de 3 a 5 grasnados roucos e batida de asas
        fl.frequency.value = 3400; const n = 3 + Math.floor(Math.random() * 3), P = .28 * q;
        for (let i = 0; i < n; i++) { const t = t0 + i * P, d = .2 * q, c = (1 - i * .04) * k; tom(saida, 'sawtooth', t, d, 560 * c, 500 * c, 400 * c, .4, 68, .6); ruido(saida, t, d, 'bandpass', 1500, 1.1, .45); }
        const fim = n * P + .1; for (let t = 0; t < fim; t += .085 + .02 * Math.random()) ruido(saida, t0 + t, .06, 'lowpass', 650, .8, .35);
        vozAte = t0 + fim + .05;
      }
      setTimeout(() => { try { saida.disconnect(); } catch { } }, (vozAte - A.currentTime + .3) * 1000);
    },
    passo(dist, lado, tipo, forca) {
      if (!A || A.state !== 'running') return; const t = A.currentTime, f = Math.min(1.6, Math.max(0, forca || 0)), vol = calado || !ligado ? 0 : volume(dist);
      mus.gain.setTargetAtTime(vol * NIVEL, t, vol ? .12 : .15); ar.frequency.setTargetAtTime(Math.max(1800, 12000 - 10200 * Math.min(1, Math.max(0, (dist - 15) / 95))), t, .15); if (pan.pan) pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, lado * .7)), t, .1);
      motorG.gain.setTargetAtTime(tipo === 'jato' ? .08 + .11 * f : 0, t, .15); motorF.frequency.setTargetAtTime(320 + 700 * f, t, .2);
      if (vol > .002) { zero = 0; if (!fonte && refrao) inicia(t + .02); }
      else if (fonte) { zero = zero || t; if (t - zero > 1.6) { try { fonte.stop(); fonte.disconnect(); } catch { } fonte = null; zero = 0; } }
    }
  };
}
