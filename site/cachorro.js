// Bull terrier marrom e branco, em tamanho real (~0,52 m de cernelha). Olha para -z, y para cima, x para a direita dele; pés em y = 0.
// Cabeça em ovo (perfil curvo, sem degrau), olhos triangulares, orelhas finas juntas, pescoço forte, corpo curto e musculoso, rabo curto que afina.
import * as THREE from './vendor/three.min.js';
import { Massa, material } from './bonecos.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ruido = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
const cr = (a, b, c, d, t) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
/** perfil [[x, v1, v2...], ...] interpolado em curva suave */
const ip = (K, x) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)], t = clamp((x - p1[0]) / (p2[0] - p1[0]), 0, 1); return p1.slice(1).map((_, j) => cr(p0[j + 1], p1[j + 1], p2[j + 1], p3[j + 1], t)); };
const oval = (c, s, H, W) => 1 / Math.sqrt((c / H) ** 2 + (s / W) ** 2);
const M4 = (p, q, a = 1, b = 1, c = 1) => new THREE.Matrix4().compose(p, q, V(a, b, c));
const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const pivo = (pai, x, y, z, ...ms) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(...ms); pai.add(g); return g; };

const MARROM = 0x7c4a26, BRANCO = 0xf1ede2, NARIZ = 0x151110, ROSA = 0xd7a090;
const branco = new THREE.Color(BRANCO);
const cabo = (k, x, y, z) => k.multiplyScalar(.9 + .2 * ruido(Math.round(x * 80), Math.round(y * 80), Math.round(z * 80)));
const claro = (k, w, x, y, z) => { if (w > .01) k.lerp(branco.clone().multiplyScalar(.94 + .08 * ruido(Math.round(x * 80), Math.round(y * 80), Math.round(z * 80))), Math.min(1, w)); };

// cernelha 0,52; peito fundo, barriga recolhida, garupa arredondada → [z, topo, base, meia largura]
const TRONCO = [[-.27, .40, .30, .05], [-.22, .465, .2, .11], [-.12, .52, .175, .13], [0, .505, .2, .13], [.1, .5, .26, .12], [.2, .49, .27, .127], [.29, .45, .32, .092], [.325, .425, .35, .04]];
const YC = .37, Z0 = -.27, Z1 = .325;
// cabeça (u de 0 na nuca a 1 no nariz) → [u, meia largura, altura acima do eixo, altura abaixo]
const OVO = [[0, .044, .05, .044], [.1, .06, .072, .06], [.28, .066, .082, .07], [.5, .06, .074, .066], [.7, .052, .062, .056], [.88, .045, .05, .047], [1, .036, .038, .036]];
const CAB = [V(0, .016, .045), V(0, .008, -.03), V(0, -.012, -.095), V(0, -.045, -.15), V(0, -.077, -.19)];

export function criaCachorro(remendo, x, y, z, az) {
  const G = new THREE.Group(), mt = material(remendo, { specular: 0x3d3a36, shininess: 46 }); G.position.set(x, z, -y); G.rotation.y = -az * PI / 180;
  let tri = 0; const fim = m => { tri += m.i.length / 3; return m.malha(mt); };
  // ---- corpo: tronco, pescoço, patas, ombros e coxas, numa malha só
  const A = V(0, .44, -.2), B = V(0, .565, -.38), D = B.clone().sub(A), D2 = D.lengthSq();
  const pintaCorpo = (k, X, Y, Z, ny) => {
    cabo(k, X, Y, Z); const r = ruido(Math.round(X * 60), Math.round(Y * 60), Math.round(Z * 60)), ax = Math.abs(X);
    let w = 1 - ss(.72, 1.05, Math.hypot(X / .14, (Y - .31) / .18, (Z + .2) / .14) + (r - .5) * .22);                 // peito
    const s = ((Y - A.y) * D.y + (Z - A.z) * D.z) / D2;
    if (ax < .12 && Z < -.18) w = Math.max(w, ss(.1, .17, s + (r - .5) * .05) * (1 - ss(.24, .32, s + (r - .5) * .05)));   // colar
    const sk = (Z > 0 ? .17 : .16) + (r - .5) * .05; w = Math.max(w, 1 - ss(sk - .014, sk + .014, Y));                  // meias
    if (ny < -.3 && Y > .2 && Y < .3 && Z > -.1) w = Math.max(w, .35 * (1 - ss(.25, .3, Y)));
    claro(k, w, X, Y, Z);
  };
  const co = new Massa();
  co.tubo([V(0, YC, Z0), V(0, YC, (Z0 + Z1) / 2), V(0, YC, Z1)].map(p => p.toArray()), (u, g) => { const [top, bas, W] = ip(TRONCO, Z0 + u * (Z1 - Z0)), c = Math.cos(g), s = Math.sin(g); return oval(c, s, Math.max(.012, c >= 0 ? top - YC : YC - bas), W); }, MARROM, { n: 22, m: 26, ref: [0, 1, 0], pinta: pintaCorpo });
  co.tubo([[0, .41, -.15], [0, .49, -.24], [0, .54, -.31], [0, .565, -.345]], (u, g) => oval(Math.cos(g), Math.sin(g), ip([[0, .075], [.3, .103], [.65, .092], [1, .076]], u)[0], ip([[0, .088], [.3, .106], [.65, .092], [1, .074]], u)[0]), MARROM, { n: 18, m: 12, ref: [0, 1, 0], pinta: pintaCorpo });
  for (const s of [-1, 1]) {
    co.bola(s * .106, .35, -.175, .058, .1, .105, MARROM, { n: 12, m: 8, pinta: pintaCorpo });                                      // ombro
    co.tubo([[s * .104, .4, -.17], [s * .1, .26, -.172], [s * .097, .13, -.185], [s * .094, .04, -.198]], u => ip([[0, .062], [.25, .056], [.5, .046], [.78, .036], [1, .033]], u)[0], MARROM, { n: 10, m: 10, pinta: pintaCorpo });
    co.bola(s * .094, .022, -.208, .033, .024, .05, MARROM, { n: 10, m: 7, pinta: pintaCorpo });                                      // pata da frente
    co.bola(s * .113, .295, .225, .066, .115, .115, MARROM, { n: 12, m: 9, pinta: pintaCorpo, rx: .2 });                               // coxa
    co.tubo([[s * .105, .39, .2], [s * .11, .24, .17], [s * .097, .15, .315], [s * .093, .04, .295]], u => ip([[0, .068], [.3, .064], [.55, .045], [.75, .037], [1, .032]], u)[0], MARROM, { n: 10, m: 14, pinta: pintaCorpo });
    co.bola(s * .093, .022, .275, .033, .024, .05, MARROM, { n: 10, m: 7, pinta: pintaCorpo });                                       // pata de trás
  }
  const corpo = fim(co); G.add(corpo);
  // ---- cabeça em ovo, com olhos triangulares, focinho e nariz
  const cv = new THREE.CatmullRomCurve3(CAB, false, 'centripetal'), REF = V(0, 1, 0);
  const sup = (u, g) => { const c = cv.getPointAt(u), t = cv.getTangentAt(u), a = REF.clone().addScaledVector(t, -REF.dot(t)).normalize(), b = t.clone().cross(a), [W, Hu, Hd] = ip(OVO, u), co = Math.cos(g), si = Math.sin(g), k = oval(co, si, co >= 0 ? Hu : Hd, W), d = a.clone().multiplyScalar(co).add(b.clone().multiplyScalar(si)); return { p: c.clone().addScaledVector(a, co * k).addScaledVector(b, si * k), n: d, a, b, t, c }; };
  const pintaCab = (k, X, Y, Z) => {
    cabo(k, X, Y, Z); const r = ruido(Math.round(X * 70), Math.round(Y * 70), Math.round(Z * 70));
    let w = 1 - ss(-.13, -.085, Z + (r - .5) * .03 + Math.abs(X) * .1);                                                   // focinho branco
    w = Math.max(w, (1 - ss(.012, .026, Math.abs(X) + .006 * Math.sin(Z * 70))) * (1 - ss(-.01, .02, Z)));   // faixa subindo pela testa
    claro(k, w, X, Y, Z);
  };
  const ca = new Massa();
  ca.tubo(CAB.map(p => p.toArray()), (u, g) => { const [W, Hu, Hd] = ip(OVO, u), c = Math.cos(g); return oval(c, Math.sin(g), c >= 0 ? Hu : Hd, W); }, MARROM, { n: 24, m: 18, ref: [0, 1, 0], pinta: pintaCab });
  ca.bola(0, -.079, -.195, .035, .027, .029, NARIZ, { n: 14, m: 10, rx: -.5 });                                              // nariz preto
  for (const s of [-1, 1]) {
                                                    // narinas
    const e = sup(.4, s * .8), nq = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), e.n.clone().normalize()), roll = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), s * .35 + PI / 2 + .1);
    ca.poe(new THREE.ConeGeometry(1, .22, 3, 1).rotateX(PI / 2), 0x050403, M4(e.p.clone().addScaledVector(e.n, -.0004), nq.clone().multiply(roll), .0175, .0135, .09));        // olho triangular, pequeno e oblíquo
    
    const l0 = sup(.6, s * 2.05).p, l1 = sup(.76, s * 2.0).p, l2 = sup(.9, s * 1.95).p, l3 = sup(.98, s * 1.9).p;
    ca.tubo([l0, l1, l2, l3].map(p => p.toArray()), .0035, 0x2a1a16, { n: 5, m: 8 });                                         // linha da boca
  }
  const cab = pivo(G, 0, .565, -.355, fim(ca));
  // ---- orelhas finas e em pé, juntas no alto do crânio
  const orelhas = [-1, 1].map(s => {
    const o = new Massa(), tri = (h, w, d) => { const sh = new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w * .12, h)]); const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: .003, bevelThickness: .0025, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return g; };
    o.poe(tri(.092, .031, .006), MARROM, undefined, (k, X, Y, Z) => cabo(k, X, Y, Z)).poe(tri(.072, .024, .003), ROSA, M4(V(0, .006, -.0048), new THREE.Quaternion()));
    const b = sup(.13, s * .36).p, g = pivo(cab, b.x * 1, b.y - .008, b.z, fim(o)); g.rotation.set(-.14, s * -.06, s * -.09); g.userData.b = g.rotation.clone(); return g;
  });
  // ---- rabo curto, grosso na base, afinando em ponta; ponta branca
  const ra = new Massa();
  ra.tubo([[0, .004, -.03], [0, .006, .05], [0, .012, .13], [0, .01, .2]], u => .033 * (1 - u) ** .85 + .004, MARROM, { n: 10, m: 10, ref: [0, 1, 0], pinta: (k, X, Y, Z) => { cabo(k, X, Y, Z); claro(k, ss(.15, .18, Z + (ruido(Math.round(Z * 90), 1, 2) - .5) * .02), X, Y, Z); } });
  const rabo = pivo(G, 0, .415, .285, fim(ra)); rabo.rotation.x = -.04;

  let t = 0, prox = 2, yaw0 = 0, pit0 = 0, rol0 = 0, yaw = 0, pit = 0, rol = 0, orel = [99, 99], flick = [0, 0];
  return { G, tri, passo(dt, longe, cx, cy) {
    if (longe || Math.hypot(cx - x, cy - y) > 150) return; t += dt;
    const r = Math.sin(t * 2.1 + .6), amp = .35 + .65 * ss(-.4, .6, Math.sin(t * .43));
    corpo.scale.set(1 + .005 * r, 1 + .011 * r, 1 + .004 * r); cab.position.y = .565 * (1 + .011 * r); rabo.position.y = .415 * (1 + .011 * r);
    rabo.rotation.y = Math.sin(t * 9.5) * .6 * amp + Math.sin(t * 4.1) * .08; rabo.rotation.x = -.04 + Math.sin(t * 9.5 + 1) * .04 * amp;
    if (t > prox) { prox = t + 3 + Math.random() * 6; yaw0 = (Math.random() - .5) * 1.5; pit0 = (Math.random() - .35) * .35; rol0 = Math.random() < .35 ? (Math.random() - .5) * .35 : 0; }
    const k = 1 - Math.exp(-dt * 3); yaw += (yaw0 - yaw) * k; pit += (pit0 - pit) * k; rol += (rol0 - rol) * k;
    cab.rotation.set(pit + Math.sin(t * 1.9) * .012, yaw, rol, 'YXZ');
    orelhas.forEach((o, i) => { orel[i] -= dt; if (orel[i] < 0) { flick[i] = 1; orel[i] = 4 + Math.random() * 8; } flick[i] = Math.max(0, flick[i] - dt * 3.2); const f = Math.sin(flick[i] * PI) * flick[i], b = o.userData.b, s = i ? 1 : -1; o.rotation.set(b.x + Math.sin(t * 1.4 + i) * .015 + f * .28, b.y - s * f * .1, b.z + s * f * .22); });
  } };
}
