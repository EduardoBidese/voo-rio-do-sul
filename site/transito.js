// Fila do Elevado José Thomé: carros instanciados que andam e param, com luz de freio e semáforo no fim. Um desenho por tipo de carro, não um por carro.
import * as THREE from './vendor/three.min.js';
import { Obra } from './marcos.js';
import { carro } from './centro.js';

const TINTAS = [[236, 238, 240], [236, 238, 240], [226, 228, 230], [186, 190, 196], [128, 132, 138], [34, 36, 40], [34, 36, 40], [168, 32, 34], [34, 66, 120], [92, 30, 34], [206, 200, 186]], MARCA = [255, 0, 255];
const SOMBRA = O => { O.p.push(-2.4, .012, 1.05, 2.4, .012, 1.05, 2.4, .012, -1.05, -2.4, .012, 1.05, 2.4, .012, -1.05, -2.4, .012, -1.05); for (let i = 0; i < 6; i++) { O.n.push(0, 127, 0, 0); O.k.push(40, 40, 41, 0); } };
function modelo(tipo) {
  const O = new Obra(0, 0, 0, 0); if (tipo < 3) { carro(O, 0, 0, 0, 0, 0, { tipo, cor: MARCA }); SOMBRA(O); return [O, tipo === 2 ? 4.8 : 4.1]; }
  const c = [240, 240, 236]; for (const e of [-1, 1]) for (const f of [-3.4, 3.2]) O.par(f - .45, e * 1.2, 1, 0).caixa(0, .9, .02, .9, -.1, .1, [26, 27, 29]);   // ônibus urbano
  O.caixa(-5, 5, -1.22, 1.22, .45, 3.05, c); O.caixa(-5.02, 5.02, -1.24, 1.24, .75, 1.2, MARCA); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) O.par(-4.6 + i * 1.5, e * 1.23, 1, 0).caixa(0, 1.35, 1.5, 2.5, -.02, .02, [28, 34, 40], 1); O.caixa(4.98, 5.04, -1.1, 1.1, 1.3, 2.75, [28, 34, 40], 1); for (const e of [-.9, .9]) { O.caixa(5, 5.06, e - .16, e + .16, .6, .8, [240, 242, 236]); O.caixa(-5.06, -5, e - .14, e + .14, .8, 1.15, [170, 24, 26]); } SOMBRA(O); return [O, 10.4];
}

function longeDele(tipo) {               // versão de poucas faces, para carro a mais de 180 m
  const O = new Obra(0, 0, 0, 0), l = [4.1, 4.1, 4.8, 10.4][tipo], X = l / 2, on = tipo === 3; O.caixa(-X, X, -.85, .85, .16, .32, [26, 27, 29]); if (on) { O.caixa(-X, X, -1.22, 1.22, .32, 3.05, [240, 240, 236]); O.caixa(-X - .02, X + .02, -1.24, 1.24, .75, 1.2, MARCA); O.caixa(-X + .3, X + .03, -1.25, 1.25, 1.5, 2.5, [28, 34, 40], 1); }
  else { O.caixa(-X, X, -.86, .86, .3, .88, MARCA); O.frusto([tipo === 2 ? -.7 : -X + .1, X - 1.1, -.76, .76], .88, [tipo === 2 ? -.5 : -X + .3, X - 1.8, -.6, .6], 1.42, [26, 32, 38], 1, MARCA, 0); } O.caixa(-X - .03, -X, -.8, .8, .62, .8, [170, 24, 26]); SOMBRA(O); return [O, l];
}
/** linha = [[x, y, z]...] do fundo da fila até o semáforo; devolve { passo(dt), n } */
export function criaFila({ remendo, cena, linha, semaforo = [15, 24], para, semente = 41, ao = 0 }) {   // para = onde fica a linha de parada, quando não é no fim; ao = início do ciclo
  let s = semente; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647), C = [0]; for (let i = 1; i < linha.length; i++) C.push(C[i - 1] + Math.hypot(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])); const tot = C.at(-1);
  const em = (d, o) => { let a = 1, b = C.length - 1; while (a < b) { const m = (a + b) >> 1; if (C[m] < d) a = m + 1; else b = m; } const t = Math.max(0, Math.min(1, (d - C[a - 1]) / (C[a] - C[a - 1]))), p = linha[a - 1], q = linha[a]; for (let k = 0; k < 3; k++) o[k] = p[k] + (q[k] - p[k]) * t; return o; };
  para ??= tot; const T = [0, 1, 2, 3, 4, 5, 6, 7].map(t => { const [O, comp] = t < 4 ? modelo(t) : longeDele(t - 4); return { O, comp }; }), sorteia = () => { const r = rn(); return r < .48 ? 0 : r < .74 ? 1 : r < .97 ? 2 : 3; };
  const carros = []; for (let d = para - .5; d > 4;) { const t = sorteia(), l = T[t].comp; d -= l / 2; carros.push({ t, l, d, v: 0, f: 1, cor: TINTAS[(rn() * TINTAS.length) | 0], reage: .75 + rn() * .5 }); d -= l / 2 + 1.5 + rn() * 1.3; }
  const mat = remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'fila', {}, { vCab: 'attribute vec4 aCor, iPos, iCor; attribute vec2 iInc; varying vec3 vCorM; flat varying float vMat; flat varying float vFreio;',
    vNormal: 'objectNormal = vec3(objectNormal.x * iPos.w + objectNormal.z * iInc.y, objectNormal.y, -objectNormal.x * iInc.y + objectNormal.z * iPos.w);',
    vPos: 'vec3 c0 = aCor.rgb / 255.; bool tinta = c0.r > .95 && c0.g < .05 && c0.b > .95; vFreio = c0.r > .6 && c0.r < .7 && c0.g < .12 && c0.b < .12 ? iCor.a : 0.; vCorM = tinta ? iCor.rgb : c0; vMat = aCor.a; transformed = vec3(position.x * iPos.w + position.z * iInc.y, position.y + position.x * iInc.x, -position.x * iInc.y + position.z * iPos.w) + iPos.xyz;',
    fCab: 'varying vec3 vCorM; flat varying float vMat; flat varying float vFreio;', fCor: 'diffuseColor.rgb = pow(vCorM, vec3(2.2));',
    fLuz: 'if (vMat > .5) { vec3 V = normalize(vWP - cameraPosition), nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), rf = reflect(V, nW); outgoingLight = mix(outgoingLight, pow(ceu(vec3(rf.x, abs(rf.y), rf.z)), vec3(2.2)), .14 + .7 * pow(1. - abs(dot(V, nW)), 4.)); } outgoingLight = mix(outgoingLight, vec3(1.6, .05, .03), vFreio);' });
  const X = linha.map(p => p[0]), Y = linha.map(p => p[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2, raio = Math.hypot(Math.max(...X) - cx, Math.max(...Y) - cy) + 20;
  for (const t of T) { const max = Math.ceil(carros.length * (t.comp > 9 ? .12 : .75)) + 4, g = new THREE.InstancedBufferGeometry(), b = t.O.malha(mat).geometry; for (const k of ['position', 'normal', 'aCor']) g.setAttribute(k, b.attributes[k]); for (const [k, n] of [['iPos', 4], ['iInc', 2], ['iCor', 4]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, t[k] = a); } g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 10, -cy), raio); t.max = max; t.g = g; const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; cena.add(m); t.m = m; delete t.O; }
  let rel = ao, solto = false; const A = [0, 0, 0], B = [0, 0, 0], ciclo = semaforo[0] + semaforo[1];
  const anda = dt => {
    rel = (rel + dt) % ciclo; const verde = solto || rel < semaforo[0], teto = solto ? 8 : 3.6;
    for (let i = 0; i < carros.length; i++) { const c = carros[i], f = carros[i - 1], frente = c.d + c.l / 2, livre = Math.min(f ? f.d - f.l / 2 - 1.4 : 1e9, !verde && frente < para + .2 ? para : 1e9) - frente, quer = Math.max(0, Math.min(teto, (livre - .4) * .6)), a = quer > c.v ? (solto ? 4 : 1.7) * c.reage : -5; const v = Math.max(0, a > 0 ? Math.min(quer, c.v + a * dt) : Math.max(quer, c.v + a * dt)); c.f += ((v < .25 || v < c.v - .01 ? 1 : 0) - c.f) * Math.min(1, dt * 9); c.v = v < .05 && quer < .05 ? 0 : v; c.d += Math.min(c.v * dt, Math.max(0, livre + 1)); }
    while (carros[0].d > tot - 1) { carros.shift(); }
    for (let u = carros.at(-1); u.d - u.l / 2 > 6;) { const t = sorteia(), l = T[t].comp; if (u.d - u.l / 2 - 2.2 - l < 0) break; carros.push(u = { t, l, d: Math.max(l / 2 - 1, u.d - u.l / 2 - 2 - l / 2 - rn() * 2), v: 2, f: 0, cor: TINTAS[(rn() * TINTAS.length) | 0], reage: .75 + rn() * .5 }); }
  };
  const desenha = (ox = 0, oy = 0) => { for (const t of T) t.n = 0; for (const c of carros) { em(c.d - c.l * .32, A); em(c.d + c.l * .32, B); const t = T[(A[0] - ox) ** 2 + (A[1] - oy) ** 2 < 32400 ? c.t : c.t + 4]; if (t.n >= t.max) continue; const i = t.n++; const x = B[0] - A[0], y = B[1] - A[1], l = Math.hypot(x, y) || 1; t.iPos.array.set([(A[0] + B[0]) / 2, (A[2] + B[2]) / 2 + .03, -(A[1] + B[1]) / 2, x / l], i * 4); t.iInc.array.set([(B[2] - A[2]) / l, y / l], i * 2); t.iCor.array.set([c.cor[0] / 255, c.cor[1] / 255, c.cor[2] / 255, c.f], i * 4); } for (const t of T) { t.g.instanceCount = t.n; for (const k of ['iPos', 'iInc', 'iCor']) t[k].needsUpdate = true; } };
  anda(.03); desenha();
  return { carros, comprimento: tot, set solto(v) { solto = v; },     // solto: no modo chão, com a pessoa dirigindo na fila, ela escoa
    verde: () => rel < semaforo[0], passo(dt, longe, x, y) { if (dt <= 0) return; anda(dt); if (!longe) desenha(x, y); } };
}
