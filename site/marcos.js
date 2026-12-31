// Marcos detalhados: Catedral São João Batista, as três unidades do IFC e o drone. Tudo é geometria gerada aqui, sem arquivo de modelo.
// Cada obra tem um sistema próprio: x = para dentro do prédio (a frente fica em x = 0, virada para -x), y = esquerda de quem entra, z = altura. Metros.
import { ferramentasFachada } from './fachadas.js';
import { assenta, assentando } from './assenta.js';
import * as THREE from './vendor/three.min.js';

export const TINTA = 0, VIDRO = 1, TELHA = 2, SOLAR = 3, METAL = 4, PISO = 5, GRAMA = 6;
export const BR = [238, 236, 229], BS = [214, 211, 203], ESC = [30, 35, 44], BARRO = [160, 94, 68], VERDE = [70, 160, 110], LIMA = [122, 186, 58], CINZA = [150, 152, 150], CHAPA = [206, 208, 205], PORTA = [74, 44, 28];

// Peça mais fina que meio ponto da tela não aparece: só acende e apaga conforme a câmera anda. Eram dois terços dos triângulos das zonas detalhadas.
// Cada malha guarda onde termina cada largura (m); vale a distância até a beira dela, então de perto nada sai. A sombra acompanha (um quadro depois).
const LARGURAS = [.35, .28, .22, .17, .13, .1, .07, .045], cEsf = new THREE.Vector3();
function semFiapo(render, cena, cam) {
  const g = this.geometry; let f = LARGURAS.length;
  if (cam.isPerspectiveCamera) { const s = g.boundingSphere, d = cEsf.copy(s.center).applyMatrix4(this.matrixWorld).distanceTo(cam.position) - s.radius, meio = d / (cam.projectionMatrix.elements[5] * render.domElement.height); while (f > 0 && LARGURAS[f - 1] < meio) f--; }
  g.setDrawRange(0, this.fim[f] * 3);
}
// o raio (cocô do pombo) vê a peça inteira, mesmo a que não está desenhada
function raioInteiro(raio, achados) { const d = this.geometry.drawRange, n = d.count; d.count = Infinity; THREE.Mesh.prototype.raycast.call(this, raio, achados); d.count = n; }
/** Caixilho, friso, beirada e corrimão vão para o fim da malha, do mais largo para o mais fino: de longe desenha-se só o começo (`semFiapo`).
 *  Gerador, em passos de menos de 1 ms: zonas.js roda nas fatias da montagem, antes de a malha subir para a placa. Uma passada para medir e uma para mudar de lugar. */
export function* afina(malhas) {
  const nf = LARGURAS.length, LQ = LARGURAS.map(l => l * l), PASSO = 1500;
  for (const m of malhas) {
    if (!m.fino) continue;
    const g = m.geometry, { position, normal, aCor } = g.attributes, F = position.array, n = normal.array, k = aCor.array, nt = F.length / 9 | 0, faixa = new Uint8Array(nt), fim = new Uint32Array(nf + 1);
    for (let t = 0; t < nt; t++) {
      const i = t * 9, c = t * 12 + 3, x0 = F[i], y0 = F[i + 1], z0 = F[i + 2], ax = F[i + 3] - x0, ay = F[i + 4] - y0, az = F[i + 5] - z0, bx = F[i + 6] - x0, by = F[i + 7] - y0, bz = F[i + 8] - z0, cx = bx - ax, cy = by - ay, cz = bz - az, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const l = Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz), h = x * x + y * y + z * z;      // h / l = altura do triângulo sobre o lado maior, ao quadrado
      let f = 0; if (h < LQ[0] * l && (k[c] & 127) !== GRAMA && !n[c]) for (f = 1; f < nf && h < LQ[f] * l;) f++;
      faixa[t] = f; fim[f]++; if (t % PASSO === PASSO - 1) yield;
    }
    if (fim[0] === nt) continue;
    for (let f = 1; f <= nf; f++) fim[f] += fim[f - 1];
    yield; const U = a => new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2), P0 = U(F), N0 = U(n), K0 = U(k), P = new Uint32Array(P0.length), N = new Uint32Array(N0.length), K = new Uint32Array(K0.length), vai = [0, ...fim];
    for (let t = 0; t < nt; t++) {
      const a = t * 9, c = t * 3, d = vai[faixa[t]]++, b = d * 9, e = d * 3;
      for (let i = 0; i < 9; i++) P[b + i] = P0[a + i]; for (let i = 0; i < 3; i++) { N[e + i] = N0[c + i]; K[e + i] = K0[c + i]; }
      if (t % PASSO === PASSO - 1) yield;
    }
    g.dispose();      // a malha já subiu uma vez, para assar a sombra (`troca`): sai da placa e volta em buffers novos, na ordem nova
    for (const [nome, v, x] of [['position', position, new Float32Array(P.buffer)], ['normal', normal, new Int8Array(N.buffer)], ['aCor', aCor, new Uint8Array(K.buffer)]]) g.setAttribute(nome, new THREE.BufferAttribute(x, v.itemSize, v.normalized));
    g.computeBoundingSphere(); m.fim = fim; m.onBeforeRender = semFiapo; m.raycast = raioInteiro; yield;
  }
}
// Poste, pilar, pé de cobertura e tronco de árvore (caixa em pé mais alta que EM_PE, em metros; tronco e tubo, que vêm em pedaços, mais altos que GOMO) nunca saem: sem eles, o que está em cima ficava no ar.
export const EM_PE = 1.2, GOMO = .5;
export class Obra {
  constructor(ox, oy, ang, z0) { Object.assign(this, { ox, oy, c: Math.cos(ang), s: Math.sin(ang), z0, p: [], n: [], k: [] }); }
  mundo(x, y) { return [this.ox + x * this.c - y * this.s, this.oy + x * this.s + y * this.c]; }
  v(q) { const [a, b] = this.mundo(q[0], q[1]); return [a, this.z0 + q[2], -b]; }
  pol(ps, cor, m = TINTA) {               // polígono plano convexo
    const w = ps.map(q => this.v(q)), [A, B, C] = w, u = B.map((e, i) => e - A[i]), t = C.map((e, i) => e - A[i]); let n = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; const l = Math.hypot(...n) || 1; n = n.map(e => e / l * 127);
    for (let i = 2; i < w.length; i++) for (const q of [w[0], w[i - 1], w[i]]) { this.p.push(...q); this.n.push(n[0], n[1], n[2], 0); this.k.push(cor[0], cor[1], cor[2], m); }
  }
  prisma(r, z0, z1, cor, m = TINTA, ct = cor, mt = m) { for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; this.pol([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], cor, m); } this.pol(r.map(q => [...q, z1]), ct, mt); }
  caixa(x0, x1, y0, y1, z0, z1, cor = BR, m = TINTA, ct, mt) { const de = this.n.length, r = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; this.prisma(r, z0, z1, cor, m, ct, mt); if (z0 > .5) this.pol(r.map(q => [...q, z0]).reverse(), cor, m); if (z1 - z0 > EM_PE && x1 - x0 < .36 && y1 - y0 < .36) this.inteira(de); }
  moldura(x0, x1, y0, y1, z, h, e, cor = BR) { this.caixa(x0 - e * .55, x1 + e * .55, y0 - e * .55, y1 + e * .55, z, z + h * .5, cor); this.caixa(x0 - e, x1 + e, y0 - e, y1 + e, z + h * .5, z + h, cor); }   // cornija em dois degraus
  tronco(x, y, r0, r1, z0, z1, n, cor = BR, m = TINTA, rot = 0) { const de = this.n.length, c = (r, z) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(rot + i * 2 * Math.PI / n), y + r * Math.sin(rot + i * 2 * Math.PI / n), z]), a = c(r0, z0), b = c(r1, z1); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.pol(r1 > .001 ? [a[i], a[j], b[j], b[i]] : [a[i], a[j], b[i]], cor, m); } if (r1 > .02) this.pol(b, cor, m); if (z1 - z0 > GOMO) this.inteira(de); }
  esfera(x, y, z, r, cor = BR, ez = 1) { for (let j = 0; j < 5; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, b = a + Math.PI / 5; this.tronco(x, y, r * Math.cos(a) + .001, r * Math.cos(b) + .001, z + r * ez * Math.sin(a), z + r * ez * Math.sin(b), 8, cor); } }
  cruz(x, y, z, h, e = .16, cor = BR) { this.caixa(x - e, x + e, y - e, y + e, z, z + h, cor); this.caixa(x - e, x + e, y - h * .28, y + h * .28, z + h * .6, z + h * .6 + 2 * e, cor); }
  aguas2(x0, x1, y0, y1, z, h, cor = BARRO, m = TELHA, bei = .6, oit = BR, solar) {   // cumeeira ao longo de x
    const a = x0 - bei, b = x1 + bei, k = h / ((y1 - y0) / 2), ym = (y0 + y1) / 2, ze = z - bei * k, c = y0 - bei, d = y1 + bei;
    this.pol([[a, c, ze], [b, c, ze], [b, ym, z + h], [a, ym, z + h]], cor, m); this.pol([[b, d, ze], [a, d, ze], [a, ym, z + h], [b, ym, z + h]], cor, m);
    this.pol([[x0, y1, z], [x0, y0, z], [x0, ym, z + h]], oit); this.pol([[x1, y0, z], [x1, y1, z], [x1, ym, z + h]], oit);
    if (solar) { const [s0, s1, lado, f0 = .14, f1 = .86] = solar, yb = lado > 0 ? y1 : y0, P = (x, f) => [x, yb + (ym - yb) * f, z + h * f + .14]; this.pol(lado > 0 ? [P(s1, f0), P(s0, f0), P(s0, f1), P(s1, f1)] : [P(s0, f0), P(s1, f0), P(s1, f1), P(s0, f1)], [28, 38, 66], SOLAR); }
  }
  aguas4(x0, x1, y0, y1, z, h, cor = BARRO, bei = .6, m = TELHA) { const a = x0 - bei, b = x1 + bei, c = y0 - bei, d = y1 + bei, s = Math.min((d - c) / 2, (b - a) / 2) * .999, e = [a + s, (c + d) / 2, z + h], f = [b - s, (c + d) / 2, z + h], q = [[a, c, z], [b, c, z], [b, d, z], [a, d, z]]; this.pol([q[0], q[1], f, e], cor, m); this.pol([q[2], q[3], e, f], cor, m); this.pol([q[1], q[2], f], cor, m); this.pol([q[3], q[0], e], cor, m); }
  frusto(a, z0, b, z1, cor, m = TINTA, ct = cor, mt = m) { const r = ([x0, x1, y0, y1], z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], p = r(a, z0), q = r(b, z1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.pol([p[i], p[j], q[j], q[i]], cor, m); } this.pol(q, ct, mt); }   // caixa que afina para cima
  liso(S, cor, { n = 16, a0, m = TINTA, tampa = 1 } = {}) {     // corpo arredondado: seções [x, y, z, rx, ry] de baixo para cima; a0(j) = meia abertura na frente (+x), para casaco
    const P = S.map(([x, y, z, rx, ry], j) => { const a = a0 ? a0(j) : 0, t = a0 ? (Math.PI * 2 - 2 * a) / n : Math.PI * 2 / n; return Array.from({ length: n + 1 }, (_, i) => { const g = a + i * t; return [x + rx * Math.cos(g), y + ry * Math.sin(g), z, g, rx, ry]; }); });
    const N = P.map((l, j) => l.map((p, i) => { const a = P[Math.max(0, j - 1)][i], b = P[Math.min(P.length - 1, j + 1)][i], s = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = [-p[4] * Math.sin(p[3]), p[5] * Math.cos(p[3])]; const v = [t[1] * s[2], -t[0] * s[2], t[0] * s[1] - t[1] * s[0]], k = 127 / (Math.hypot(...v) || 1); return [(v[0] * this.c - v[1] * this.s) * k, v[2] * k, -(v[0] * this.s + v[1] * this.c) * k]; }));
    const poe = (j, i) => { this.p.push(...this.v(P[j][i])); this.n.push(...N[j][i], 0); this.k.push(cor[0], cor[1], cor[2], m); };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) { poe(j, i); poe(j, i + 1); poe(j + 1, i + 1); poe(j, i); poe(j + 1, i + 1); poe(j + 1, i); }
    if (tampa) { const t = P[P.length - 1].slice(0, n).map(p => p.slice(0, 3)); this.pol(t, cor, m); this.pol(P[0].slice(0, n).map(p => p.slice(0, 3)).reverse(), cor, m); }
  }
  frio() { for (let i = 3; i < this.k.length; i += 4) if (this.k[i] === VIDRO) this.k[i] += 128; return this; }   // vidro que não é de parede de prédio: não acende de noite (noite.js)
  junta(o) { for (const k of ['p', 'n', 'k']) for (const v of o[k]) this[k].push(v); }
  inteira(de = 0) { for (let i = de + 3; i < this.n.length; i += 4) this.n[i] = 1; }      // ponte, cabo e treliça são só peça fina: o que já está na obra não some de longe (4º byte da normal, livre)
  par(x, y, ux, uy) { return new Parede(this, x, y, ux, uy); }
  faces(x0, x1, y0, y1) { return [[this.par(x0, y1, 0, -1), y1 - y0], [this.par(x0, y0, 1, 0), x1 - x0], [this.par(x1, y0, 0, 1), y1 - y0], [this.par(x1, y1, -1, 0), x1 - x0]]; }   // frente, direita, fundo, esquerda
  malha(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('aCor', new THREE.BufferAttribute(new Uint8Array(this.k), 4)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}
class Parede {                            // u = ao longo da parede, z = altura, d = para fora
  constructor(o, x, y, ux, uy) { Object.assign(this, { o, x, y, ux, uy }); }
  p(u, z, d = 0) { return [this.x + this.ux * u + this.uy * d, this.y + this.uy * u - this.ux * d, z]; }
  placa(u0, u1, z0, z1, d, cor, m) { this.o.pol([this.p(u0, z0, d), this.p(u1, z0, d), this.p(u1, z1, d), this.p(u0, z1, d)], cor, m); }
  perfil(a, d0, d1, cor, m) { const f = a.map(([u, z]) => this.p(u, z, d1)); this.o.pol(f, cor, m); for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length]; this.o.pol([this.p(...p, d0), this.p(...q, d0), this.p(...q, d1), this.p(...p, d1)], cor, m); } }
  caixa(u0, u1, z0, z1, d0, d1, cor = BR, m) { this.perfil([[u0, z0], [u1, z0], [u1, z1], [u0, z1]], d0, d1, cor, m); }
  barra(u0, z0, u1, z1, l, d0, d1, cor = BR) { const e = Math.hypot(u1 - u0, z1 - z0), a = -(z1 - z0) / e * l / 2, b = (u1 - u0) / e * l / 2; this.perfil([[u0 - a, z0 - b], [u1 - a, z1 - b], [u1 + a, z1 + b], [u0 + a, z0 + b]], d0, d1, cor); }
  curvaArco(uc, w, z0, h, n = 8) { const r = w / 2, a = [[uc - r, z0], [uc + r, z0]]; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; a.push([uc + r * Math.cos(t), z0 + h - r + r * Math.sin(t)]); } return a; }
  arco(uc, w, z0, h, { cor = ESC, m = VIDRO, e = .16, d = .16, base = 1, folha } = {}) {      // janela ou porta em arco com moldura
    this.o.pol(this.curvaArco(uc, w, z0, h).map(q => this.p(...q, .05)), cor, m); const f = this.curvaArco(uc, w, z0, h), g = this.curvaArco(uc, w + 2 * e, z0, h + e); for (let i = 1; i < f.length; i++) { const j = (i + 1) % f.length; if (j === 0) { this.faixa([f[i], g[i], g[0], f[0]], d); break; } this.faixa([f[i], g[i], g[j], f[j]], d); }
    if (base) this.caixa(uc - w / 2 - e * 1.6, uc + w / 2 + e * 1.6, z0 - .22, z0, 0, d + .1); if (folha) { this.caixa(uc - .03, uc + .03, z0, z0 + h - .1, .05, .11, BS); for (let z = z0 + .8; z < z0 + h - w / 2; z += .8) this.caixa(uc - w / 2, uc + w / 2, z, z + .05, .05, .1, BS); }
  }
  faixa(q, d, cor = BR) { this.o.pol(q.map(e => this.p(...e, d)), cor); for (const [a, b] of [[0, 3], [1, 2]]) this.o.pol([this.p(...q[a], 0), this.p(...q[b], 0), this.p(...q[b], d), this.p(...q[a], d)], cor); }
  disco(uc, zc, r, d, cor, m, n = 28) { this.o.pol(Array.from({ length: n }, (_, i) => this.p(uc + r * Math.cos(i * 2 * Math.PI / n), zc + r * Math.sin(i * 2 * Math.PI / n), d)), cor, m); }
  anel(uc, zc, r0, r1, d, cor = BR, n = 28) { for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, b = a + 2 * Math.PI / n, P = (r, t) => [uc + r * Math.cos(t), zc + r * Math.sin(t)]; this.faixa([P(r0, a), P(r1, a), P(r1, b), P(r0, b)], d, cor); } }
  empena(u0, u1, z, h, d0, d1, cor = BR) { this.perfil([[u0, z], [u1, z], [(u0 + u1) / 2, z + h]], d0, d1, cor); this.barra(u0, z + .1, (u0 + u1) / 2, z + h + .1, .3, d0, d1 + .22, cor); this.barra(u1, z + .1, (u0 + u1) / 2, z + h + .1, .3, d0, d1 + .22, cor); }
  pilastras(us, l, z0, z1, d = .2) { for (const u of us) { this.caixa(u - l / 2, u + l / 2, z0, z1, 0, d); this.caixa(u - l / 2 - .09, u + l / 2 + .09, z1 - .45, z1, 0, d + .1); this.caixa(u - l / 2 - .09, u + l / 2 + .09, z0, z0 + .5, 0, d + .1); } }
  guarda(u0, u1, z, h = 1.05, d = 0, cor = BR) { const L = u1 - u0, np = Math.max(1, Math.round(L / 2.9)); this.caixa(u0, u1, z, z + .16, d - .18, d + .18, cor); this.caixa(u0, u1, z + h - .16, z + h, d - .2, d + .2, cor); for (let i = 0; i <= np; i++) { const u = u0 + .25 + (L - .5) * i / np; this.caixa(u - .25, u + .25, z, z + h + .14, d - .25, d + .25, cor); if (i < np) { const w = (L - .5) / np, k = Math.max(1, Math.round((w - .5) / .42)); for (let j = 0; j < k; j++) { const c = u + .25 + (w - .5) * (j + .5) / k; this.caixa(c - .085, c + .085, z + .16, z + h - .16, d - .085, d + .085, cor); } } } }   // balaustrada
  fita(u0, u1, z0, z1, passo, { cor = ESC, quadro = [226, 228, 226], div = .4, e = .07 } = {}) {   // janela corrida com caixilhos
    this.placa(u0, u1, z0, z1, .05, cor, VIDRO); const n = Math.max(1, Math.round((u1 - u0) / passo)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; this.caixa(u - e / 2, u + e / 2, z0, z1, .02, .13, quadro); }
    for (const z of div ? [z0, z1, z0 + (z1 - z0) * (1 - div)] : [z0, z1]) this.caixa(u0, u1, z - e / 2, z + e / 2, .02, .13, quadro); this.caixa(u0 - .1, u1 + .1, z0 - .16, z0 - .05, 0, .2, BS);
  }
  ar(u, z) { this.caixa(u - .42, u + .42, z, z + .62, .12, .46, [232, 232, 230]); this.disco(u - .1, z + .31, .24, .48, [92, 94, 96], TINTA, 12); this.caixa(u - .3, u + .3, z - .08, z, 0, .4, CINZA); }     // condensadora
}

// ---------- Catedral São João Batista ----------
function catedral(O) {
  const nt = [-10.35, 10.35];
  O.caixa(-3.4, 59.5, -14.8, 14.8, -3, .05, [168, 160, 146]); O.caixa(-3.4, 8, -14.6, 14.6, -3, .8, BS); for (let i = 0; i < 4; i++) O.caixa(-5 + i * .4, -3.3, -6.5, 6.5, -3, .2 + i * .2, [150, 96, 78]);
  // corpo central e torres
  O.caixa(.6, 8.1, -6.8, 6.8, -3, 20.4);
  for (const yc of nt) {
    const xc = 4.25, H = (h, z0, z1) => O.caixa(xc - h, xc + h, yc - h, yc + h, z0, z1), M = (h, z, a, e) => O.moldura(xc - h, xc + h, yc - h, yc + h, z, a, e), F = h => O.faces(xc - h, xc + h, yc - h, yc + h);
    H(3.95, -3, 18.6); M(3.95, .8, .7, .18); M(3.95, 10.9, 1.2, .45); M(3.95, 17.6, 1.3, .55);
    F(3.95).forEach(([w, L], i) => {
      w.pilastras([.55, 1.35, L - 1.35, L - .55], .5, 1.5, 10.9); w.pilastras([.5, 1.15, 2.05, L - 2.05, L - 1.15, L - .5], .4, 12.2, 17.6);
      w.arco(L / 2, .9, 13.1, 3.1, { folha: 1 }); for (const s of [-.62, .62]) w.arco(L / 2 + s, .62, 6.6, 2.1); w.disco(L / 2, 3.5, .75, .05, ESC, VIDRO); w.anel(L / 2, 3.5, .75, 1.0, .18);
    });
    H(3.2, 18.6, 27.4); M(3.2, 18.9, .6, .2); M(3.2, 26.6, 1.0, .45);
    for (const [w, L] of F(3.2)) { w.pilastras([.4, 1.05, L - 1.05, L - .4], .42, 19.5, 26.6); for (const s of [-.72, .72]) { w.arco(L / 2 + s, .82, 20.6, 4.7, { m: TINTA, cor: [70, 72, 74] }); for (let z = 20.9; z < 24.6; z += .42) w.caixa(L / 2 + s - .38, L / 2 + s + .38, z, z + .1, .05, .14, BS); } w.empena(-.35, L + .35, 27.6, 1.65, -.3, .4); }
    H(2.55, 27.4, 35.8); M(2.55, 35.0, 1.1, .42);
    for (const [w, L] of F(2.55)) { w.pilastras([.28, L - .28], .4, 29.2, 35); for (let i = -2; i <= 2; i++) { w.caixa(L / 2 + i * .8 - .2, L / 2 + i * .8 + .2, 29.9, 34.5, .03, .06, [62, 64, 68]); w.caixa(L / 2 + i * .8 - .34, L / 2 + i * .8 - .2, 29.7, 34.7, 0, .2); w.caixa(L / 2 + i * .8 + .2, L / 2 + i * .8 + .34, 29.7, 34.7, 0, .2); } }
    H(2.05, 35.8, 38.7); M(2.05, 38.5, .5, .25);
    for (const [w, L] of F(2.05)) {        // relógio nas quatro faces, dentro de um frontão curvo
      const c = L / 2, a = w.curvaArco(c, 3.1, 36.1, 3.7, 12); w.perfil(a, -.4, .22, BR); w.disco(c, 37.75, 1.12, .26, [250, 249, 244]); w.anel(c, 37.75, 1.12, 1.34, .34); for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; w.barra(c + .86 * Math.sin(t), 37.75 + .86 * Math.cos(t), c + 1.04 * Math.sin(t), 37.75 + 1.04 * Math.cos(t), i % 3 ? .06 : .12, .26, .3, [30, 30, 32]); }
      w.barra(c, 37.75, c + .5, 38.05, .12, .27, .33, [25, 25, 28]); w.barra(c, 37.75, c - .5, 38.5, .08, .27, .34, [25, 25, 28]);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { O.tronco(xc + a * 2.05, yc + b * 2.05, .3, .3, 38.7, 39.3, 6); O.tronco(xc + a * 2.05, yc + b * 2.05, .26, .02, 39.3, 40.7, 6); }
    O.tronco(xc, yc, 2.0, 1.55, 38.9, 40.2, 8, BR, TINTA, Math.PI / 8); O.tronco(xc, yc, 1.55, .1, 40.2, 49.6, 8, BR, TINTA, Math.PI / 8); O.esfera(xc, yc, 49.8, .28); O.cruz(xc, yc, 50, 2.2, .07, [205, 200, 186]);
  }
  // fachada entre as torres: portas, óculo, rosácea, frontão com a imagem
  const f = O.par(.6, 6.8, 0, -1), C = 6.8;
  f.arco(C, 3, .8, 5.2, { cor: PORTA, m: TINTA, e: .3, d: .3, base: 0 }); f.caixa(C - .04, C + .04, .8, 4.6, .05, .12, [48, 28, 18]); for (const s of [-1, 1]) { f.arco(C + s * 4.9, 1.7, .8, 3.9, { cor: PORTA, m: TINTA, base: 0 }); f.arco(C + s * 4.9, 1.5, 6.3, 3.1, { folha: 1 }); for (const k of [4.05, 4.85, 5.65]) f.arco(C + s * k, .52, 13.4, 2.5); f.pilastras([C + s * 3.35, C + s * 6.35], .42, 12.2, 19.2); }
  f.disco(C, 8.1, 1.3, .05, ESC, VIDRO); f.anel(C, 8.1, 1.3, 1.65, .25);
  const zr = 16.5; f.disco(C, zr, 2.55, .05, [36, 40, 58], VIDRO, 40); f.anel(C, zr, 2.5, 2.95, .4, BR, 40); f.anel(C, zr, 1.5, 1.64, .2, BR, 36); f.anel(C, zr, .42, .66, .24, BR, 20); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, b = a + Math.PI / 12; f.barra(C + .6 * Math.cos(a), zr + .6 * Math.sin(a), C + 1.55 * Math.cos(a), zr + 1.55 * Math.sin(a), .13, .05, .2); f.anel(C + 2.05 * Math.cos(b), zr + 2.05 * Math.sin(b), .36, .5, .22, BR, 12); }
  O.moldura(.6, 8, -6.8, 6.8, 19.4, .9, .35); f.empena(-.2, 13.8, 20.3, 3.7, -1.2, .45); for (let i = 1; i < 15; i++) { const u = i * .92 - .1, z = 20.3 + 3.7 * (1 - Math.abs(u - C) / 7); f.caixa(u - .17, u + .17, z - .95, z - .4, .4, .62); }
  for (const s of [-1, 1]) { O.caixa(1.2, 7.6, s * 3 - 1.4, s * 3 + 1.4, 20.3, 22.2); f.guarda(C + s * 4.1 - 1.9, C + s * 4.1 + 1.9, 22.2, 1, -1); } O.caixa(1, 2.6, -.9, .9, 23, 25, BR); O.moldura(1, 2.6, -.9, .9, 24.8, .4, .2); O.tronco(1.8, 0, .55, .42, 25.2, 26.6, 10); O.tronco(1.8, 0, .46, .26, 26.6, 27.6, 10); O.esfera(1.8, 0, 27.95, .3);
  // pórtico
  for (const y of [2.45, 3.7, 6.75, 7.95, 9.15].flatMap(v => [v, -v])) { O.caixa(-3.15, -2.05, y - .52, y + .52, .8, 1.35); O.tronco(-2.6, y, .5, .5, 1.35, 1.6, 14); O.tronco(-2.6, y, .43, .36, 1.6, 9.5, 14); O.tronco(-2.6, y, .36, .54, 9.5, 9.9, 14); O.caixa(-3.15, -2.05, y - .54, y + .54, 9.9, 10.2); }
  O.caixa(-3.2, .6, -9.8, 9.8, 10.2, 11.4); O.moldura(-3.2, .6, -9.8, 9.8, 11.4, .8, .4); for (let y = -9.6; y <= 9.6; y += .6) O.caixa(-3.42, -3.18, y - .12, y + .12, 11.05, 11.4); O.par(-3.2, 9.9, 0, -1).guarda(0, 19.8, 12.2, 1.15); for (const y of [-9.8, 9.8]) O.par(-3.1, y, 1, 0).guarda(.2, 3.4, 12.2, 1.15);
  // nave, com clerestório
  O.caixa(8, 49.2, -7.5, 7.5, -3, 17.4); O.moldura(8, 49.2, -7.5, 7.5, 16.9, .9, .4); O.aguas2(7.9, 49.4, -7.7, 7.7, 17.85, 3.5, BARRO, TELHA, .35);
  for (const sg of [1, -1]) {
    const lado = (x0, x1, y) => sg > 0 ? [O.par(x1, y, -1, 0), x1 - x0] : [O.par(x0, -y, 1, 0), x1 - x0], cx = (x0, x1, a, b, z0, z1, c) => O.caixa(x0, x1, Math.min(a * sg, b * sg), Math.max(a * sg, b * sg), z0, z1, c), mo = (x0, x1, a, b, z, h, e) => O.moldura(x0, x1, Math.min(a * sg, b * sg), Math.max(a * sg, b * sg), z, h, e);
    for (const [x0, x1] of [[8.2, 16.7], [31.8, 41.3]]) {   // naves laterais baixas, com balaustrada
      cx(x0, x1, 7, 12.6, -3, 8); mo(x0, x1, 7, 12.6, 7.3, .8, .3); const [w, L] = lado(x0, x1, 12.6), [n] = lado(x0, x1, 7.5); w.guarda(.1, L - .1, 8.1, 1.05, -.1); for (const u of [L * .28, L * .72]) { w.arco(u, 1.25, 2.4, 3.9, { folha: 1 }); n.arco(u, 1.1, 10.6, 4.2, { folha: 1 }); } w.pilastras([.4, L / 2, L - .4], .55, .3, 7.3); n.pilastras([.4, L / 2, L - .4], .5, 9.3, 16.9);
    }
    for (const [x0, x1, zt, np] of [[16.7, 31.8, 15.2, 4], [41.3, 49.1, 13.2, 2]]) {   // braços altos
      cx(x0, x1, 7, 14.25, -3, zt); mo(x0, x1, 7, 14.25, 8.2, .8, .3); mo(x0, x1, 7, 14.25, zt - .7, 1, .45); const [w, L] = lado(x0, x1, 14.25), xm = (x0 + x1) / 2; for (let i = 0; i < np; i++) { const u = L * (i + .5) / np; w.arco(u, 1.35, 2.3, 4.4, { folha: 1 }); w.arco(u, 1.2, 10, 3.2, { folha: 1 }); } w.pilastras(Array.from({ length: np + 1 }, (_, i) => .4 + (L - .8) * i / np), .6, .3, 8.2); w.pilastras(Array.from({ length: np + 1 }, (_, i) => .4 + (L - .8) * i / np), .55, 9, zt - .7);
      for (const [w2, L2, d] of [[O.par(x0, sg > 0 ? 14.25 : -7.5, 0, -1), 6.75, 0], [O.par(x1, sg > 0 ? 7.5 : -14.25, 0, 1), 6.75, 0]]) { w2.arco(L2 / 2 + (sg * w2.uy > 0 ? 1.9 : -1.9) * .6, 1, 10, 3, { folha: 1 }); w2.guarda(.2, L2, zt + .3, 1.05, -.2); }
      const g = np > 2 ? 2.9 : 1.9; w.guarda(.2, L / 2 - g, zt + .3, 1.05, -.2); w.guarda(L / 2 + g, L - .2, zt + .3, 1.05, -.2); w.caixa(L / 2 - g, L / 2 + g, zt + .3, zt + 2.5, -1.1, .1); w.pilastras([L / 2 - g + .4, L / 2 + g - .4], .45, zt + .3, zt + 2.5, .3); w.arco(L / 2, 1.1, zt + .5, 1.7); w.empena(L / 2 - g - .3, L / 2 + g + .3, zt + 2.5, 1.5, -1.2, .35); const [qx, qy] = w.p(L / 2, 0, -.4); O.caixa(qx - .3, qx + .3, qy - .3, qy + .3, zt + 3.9, zt + 4.5); { const e = .13, z = zt + 4.5; O.caixa(qx - e, qx + e, qy - e, qy + e, z, z + 2.4); O.caixa(qx - .7, qx + .7, qy - e, qy + e, z + 1.4, z + 1.7); }
      const a = 7.4 * sg, b = 13.2 * sg, zr2 = zt + .25, h = (x1 - x0 - 1.2) / 2 * .34; O.pol([[x0 + .6, a, zr2], [xm, a, zr2 + h], [xm, b, zr2 + h], [x0 + .6, b, zr2]], BARRO, TELHA); O.pol([[x1 - .6, b, zr2], [xm, b, zr2 + h], [xm, a, zr2 + h], [x1 - .6, a, zr2]], BARRO, TELHA);
    }
  }
  // abside redonda com deambulatório
  const X = 49.1, arc = (r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / n; return [X + r * Math.cos(t), r * Math.sin(t)]; });
  const tubo = (r, z0, z1, c = BR, m) => { const a = arc(r); for (let i = 0; i < 14; i++) O.pol([[...a[i], z0], [...a[i + 1], z0], [...a[i + 1], z1], [...a[i], z1]], c, m); }, casca = (r0, z0, r1, z1, c = BR, m) => { const a = arc(r0), b = arc(r1); for (let i = 0; i < 14; i++) O.pol(r1 > .01 ? [[...a[i], z0], [...a[i + 1], z0], [...b[i + 1], z1], [...b[i], z1]] : [[...a[i], z0], [...a[i + 1], z0], [X, 0, z1]], c, m); };
  tubo(10.4, -3, 8); for (const [r, z] of [[10.4, 7.4], [7.5, 16.4]]) { tubo(r + .4, z, z + .8); casca(r, z, r + .4, z); casca(r + .4, z + .8, r - .3, z + .8); } tubo(7.5, 8, 17.2);
  // platibandas brancas no lugar das águas de telha, e o tambor de cima com arcos cegos (visto em foto de licença livre)
  tubo(10.45, 8.2, 9.35); tubo(10.15, 8.2, 9.35); casca(10.6, 9.35, 10, 9.35); casca(10.15, 8.45, 7.5, 8.45, [176, 174, 168]);
  tubo(7.35, 17.2, 21.1); tubo(7.6, 20.55, 20.8); tubo(7.55, 21.1, 21.4); casca(7.6, 20.8, 7.35, 20.8); casca(7.55, 21.4, 7, 21.4); casca(7.55, 21.1, 7.35, 21.1); casca(7.35, 20.9, 0, 20.9, [176, 174, 168]);
  { const a = arc(7.35); for (let i = 0; i < 14; i++) { const [p, q] = [a[i], a[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), P = O.par(p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l); P.caixa(-.12, .12, 17.9, 20.55, 0, .16); P.perfil([[l / 2 - .45, 18.1], [l / 2 + .45, 18.1], [l / 2 + .45, 19.7], [l / 2 + .25, 20.05], [l / 2, 20.17], [l / 2 - .25, 20.05], [l / 2 - .45, 19.7]], 0, .025, [214, 213, 206]); } }
  for (const [r, z, h, w] of [[10.4, 2.4, 3.8, .95], [7.5, 11, 4, .8]]) { const a = arc(r); for (let i = 0; i < 14; i++) { const [p, q] = [a[i], a[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), P = O.par(p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l); P.arco(l / 2, w, z, h); P.caixa(-.16, .16, z - 1.6, z + h + .9, 0, .2); } }
  // palmeiras do pátio
  for (let i = 0; i < 8; i++) palmeira(O, ...local(O, 722 + i * 5.6, -921.5 + i * 3.35), 8.5 + (i * 37 % 5) * .5, i); for (const i of [0, 1, 6, 7]) palmeira(O, ...local(O, 699.5 + i * 2.6, -868 - i * 5.6), 8 + (i * 23 % 4) * .6, i + 9);
}
export const local = (O, x, y) => { const a = x - O.ox, b = y - O.oy; return [a * O.c + b * O.s, -a * O.s + b * O.c]; };
function palmeira(O, x, y, h, k) {
  O.tronco(x, y, .3, .2, -1, h * .55, 7, [150, 140, 122]); O.tronco(x, y, .2, .16, h * .55, h, 7, [160, 150, 132]); O.tronco(x, y, .2, .13, h, h + 1.1, 7, [96, 132, 58]);
  for (let i = 0; i < 24; i++) { const a = i * 2.39996 + k, e = .95 - (i % 6) * .3, c = Math.cos(a), s = Math.sin(a), L = 3.1; let r = .1, z = h + 1, t = e; for (let j = 0; j < 4; j++) { const r1 = r + L / 4 * Math.cos(t), z1 = z + L / 4 * Math.sin(t), w = [.1, .27, .3, .2][j], v = [.27, .3, .2, .02][j], P = (R, Zz, W, q) => [x + R * c - W * q * s, y + R * s + W * q * c, Zz - W * .35]; for (const q of [1, -1]) O.pol([[x + r * c, y + r * s, z], P(r, z, w, q), P(r1, z1, v, q), [x + r1 * c, y + r1 * s, z1]], [74 + i % 3 * 10, 98 + i % 4 * 8, 50]); r = r1; z = z1; t -= .42; } }
}

// ---------- IFC Unidade Urbana ----------
function urbana(O, placas) {
  const andar = i => 3.3 + i * 3.55, PR = [228, 228, 224];
  const bloco = (x0, x1, y0, y1, frente) => {
    O.caixa(x0, x1, y0, y1, 3.3, 18, PR); O.caixa(x0 - .12, x1 + .12, y0 - .12, y1 + .12, 18, 18.35, [240, 240, 236]); O.aguas2(x0 + .5, x1 - .5, y0 + .5, y1 - .5, 18.3, .8, CHAPA, METAL, 0);
    O.faces(x0, x1, y0, y1).forEach(([w, L], i) => { for (let a = 0; a < 4; a++) { const z = andar(a) + 1.05; w.caixa(0, L, andar(a) - .08, andar(a) + .06, 0, .05, BS);
      if (i === 0 && frente) for (const [u, s] of [[.9, 1], [L - 5, -1]]) { w.fita(u, u + 4.1, z, z + 1.45, 1.02, { cor: s > 0 ? [18, 20, 24] : [58, 66, 66], quadro: [120, 124, 122] }); w.ar(s > 0 ? u + 4.75 : u - .7, z + .2); w.fita(s > 0 ? 7.2 : L - 8, s > 0 ? 8 : L - 7.2, z + 1.6, z + 2.1, .4, { div: 0 }); }
      else { const n = Math.max(1, Math.round(L / 6.2)), k = L / n; for (let j = 0; j < n; j++) { w.fita(j * k + .5, (j + 1) * k - .5, z, z + 1.45, 1.05, { cor: [48, 56, 60], quadro: [120, 124, 122] }); if ((j + a) % 2 === 0) w.ar(j * k + .1 + (j ? 0 : .8), z - .85); } } } });
    for (let x = x0 + .4; x <= x1; x += (x1 - x0 - .8) / 3) for (let y = y0 + .4; y <= y1; y += (y1 - y0 - .8) / 5) O.caixa(x - .22, x + .22, y - .22, y + .22, -3, 3.3, PR);
  };
  bloco(0, 14.2, -12.6, 12.6, 1); bloco(21.4, 34.6, -11.8, 12.6, 0); O.caixa(1.6, 13, -4, 12.2, -3, 3.3, [206, 222, 212]); O.caixa(23, 33.4, -3, 12, -3, 3.3, PR); O.caixa(14.2, 21.4, 8.6, 12.2, 3.3, 14.2, PR); for (let a = 0; a < 3; a++) for (const y of [8.6, 12.2]) (y > 10 ? O.par(21.4, y, -1, 0) : O.par(14.2, y, 1, 0)).fita(.7, 6.5, andar(a) + 1, andar(a) + 2.5, .97);
  // torre da escada, na frente
  O.caixa(-7.4, .2, -4.3, 4.3, -3, 23.6, [234, 234, 230]); O.moldura(-7.4, .2, -4.3, 4.3, 23.4, .4, .12);
  O.faces(-7.4, 0, -4.3, 4.3).forEach(([w, L], i) => { if (i === 2) return; for (let a = 0; a < 6; a++) for (const s of [0, 1]) { const u = i ? L * (.26 + .46 * s) : L * (.2 + .6 * s), z = 5.4 + a * 2.6 + (i ? s * 1.1 : 0); if (z > 19.6 || (i === 0 && s && a < 2)) continue; w.caixa(u - .5, u + .5, z, z + .62, 0, .05, [70, 74, 78]); for (let k = 0; k <= 4; k++) w.caixa(u - .5 + k * .25 - .03, u - .5 + k * .25 + .03, z, z + .62, .05, .1, [225, 225, 222]); w.caixa(u - .5, u + .5, z + .29, z + .34, .05, .1, [225, 225, 222]); } });
  const [fr, dr, , es] = O.faces(-7.4, 0, -4.3, 4.3).map(e => e[0]); placas.push([fr, .35, 8.25, 20.6, 23.1, 'faixa'], [dr, .35, 7.05, 21.0, 22.9, 'faixa'], [es, .35, 7.05, 21.0, 22.9, 'faixa'], [fr, 4.3, 8.2, 6.4, 7.5, 'logo'], [dr, 1.4, 6.2, 5.6, 6.95, 'logo']); O.tronco(-3.6, 0, .05, .02, 23.8, 28, 5, CINZA);
  // cobertura verde da entrada
  const v = [66, 150, 128], q = [[-12.2, 11], [-12.2, -11], [0, -11], [0, 11]], z = 3.25; O.pol([[-12.2, 11, z], [-12.2, -11, z], [-7.4, -4.3, 4.9], [-7.4, 4.3, 4.9]], v, METAL); O.pol([[-12.2, -11, z], [0, -11, z], [0, -4.3, 4.9], [-7.4, -4.3, 4.9]], v, METAL); O.pol([[0, 11, z], [-12.2, 11, z], [-7.4, 4.3, 4.9], [0, 4.3, 4.9]], v, METAL);
  const b = O.par(-12.2, 11, 0, -1), c1 = O.par(-12.2, -11, 1, 0), c2 = O.par(0, 11, -1, 0); for (const [w, L] of [[b, 22], [c1, 12.2], [c2, 12.2]]) { w.caixa(0, L, z - .12, z, -.12, .06); w.caixa(0, L, z - .55, z - .45, -.1, .02); for (let u = 0; u < L; u += 1) w.barra(u, z - .5, u + .5, z - .06, .05, -.06, 0); }
  for (const [x, y] of [[-12, 10.8], [-12, 3.6], [-12, -3.6], [-12, -10.8], [-5, -10.8], [-5, 10.8]]) O.caixa(x - .09, x + .09, y - .09, y + .09, -3, z - .1);
  O.par(-7.4, 4.3, 0, -1).fita(2.6, 6, .1, 2.6, .85, { cor: [24, 28, 32] });
  const g = O.par(-15.5, 13, 0, -1); for (const [a, e] of [[0, 8.5], [14, 26]]) { for (const k of [.25, 1.35]) g.caixa(a, e, k, k + .07, -.03, .03); for (let u = a; u <= e; u += .28) g.caixa(u - .025, u + .025, 0, 1.4, -.02, .02); }
}

// ---------- IFC Unidade Tecnológica ----------
function tecnologica(O, placas) {
  const W = 20.1, P = 47.4, VM = [78, 34, 32], ze = 8.5, cum = 2.2, VC = [92, 190, 146];
  O.caixa(0, P, -W, W, -4, ze); O.aguas2(0, P, -W, W, ze + .05, cum, [216, 217, 212], METAL, 1.35); const F = O.faces(0, P, -W, W);
  F.forEach(([w, L], i) => {
    const fim = i % 2 === 0; w.caixa(0, L, -4, .35, 0, .06, [196, 194, 186]);
    if (fim) { const k = cum / W; for (const s of [-1, 1]) { w.barra(L / 2 + s * (W + 1.35), ze - 1.35 * k + .02, L / 2, ze + cum + .02, .95, 1.25, 1.45, VC); } } else w.caixa(-1.35, L + 1.35, ze - .62, ze + .25, 1.25, 1.45, VC);
    const vaos = fim ? (i ? [[.8, 9.8], [10.6, 19.6], [20.6, 29.6], [30.4, 39.4]] : [[.8, 6.8], [7.6, 13.6], [26.6, 32.6], [33.4, 39.4]]) : Array.from({ length: 5 }, (_, k) => [.8 + k * 9.3, .8 + k * 9.3 + 8.5]);
    vaos.forEach(([a, b], k) => { w.fita(a, b, 1.45, 3.9, 1.06, { cor: fim ? VM : [58, 40, 42], quadro: [240, 240, 238], e: .1 }); w.fita(a, b, 6, 7.6, 1.06, { cor: fim ? VM : [50, 42, 46], quadro: [240, 240, 238], div: 0, e: .1 }); if (!fim) { w.ar(a + 2.6, 5.05); w.ar(a + 2.6, 4.2); if (k % 2) { w.ar(a + 7, 5.05); } } });
  });
  // corpo curvo envidraçado sobre a entrada
  const h = 5.7, fl = 2.8, R = (h * h + fl * fl) / (2 * fl), t0 = Math.asin(h / R), n = 12, A = r => Array.from({ length: n + 1 }, (_, i) => { const t = -t0 + 2 * t0 * i / n; return [R - fl - r * Math.cos(t), -r * Math.sin(t)]; });
  const cinta = (r, z0, z1, c, m) => { const a = A(r); for (let i = 0; i < n; i++) O.pol([[...a[i], z0], [...a[i + 1], z0], [...a[i + 1], z1], [...a[i], z1]], c, m); O.pol(a.map(e => [...e, z1]), c, m); O.pol(a.map(e => [...e, z0]), c === VC ? BR : c, 0); };
  cinta(R + .28, 4.15, 4.7, VC); cinta(R, 4.7, 8, VM, VIDRO); cinta(R + .28, 7.95, 9.15, VC); { const a = A(R + .06); a.forEach(e => O.caixa(e[0] - .06, e[0] + .06, e[1] - .06, e[1] + .06, 4.7, 8)); for (const z of [5.75, 6.85]) for (let i = 0; i < n; i++) { const p = a[i], q = a[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); O.par(p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l).caixa(0, l, z, z + .09, -.05, .05); } }
  // entrada: duas portas de vidro com placa, bandeiras, bancos, guarda-corpo
  const f = F[0][0]; for (const c of [W - 3.3, W + 3.3]) { f.fita(c - 1.95, c + 1.95, .1, 2.75, .65, { cor: [32, 38, 40], quadro: [236, 236, 234], div: .55 }); placas.push([f, c - 2.1, c + 2.1, 2.85, 3.95, 'tec']); }
  [[36, 60, 140], [30, 132, 64], [188, 40, 44], [240, 240, 236]].forEach((c, i) => { const u = W - .75 + i * .5; f.barra(W + (u - W) * .4, 1.3, u, 3.6, .05, .3, .36, CINZA); const s = u + .06; O.pol([f.p(s - .05, 3.55, .4), f.p(s + .34, 3.05, .55), f.p(s + .26, 2.1, .45), f.p(s - .1, 2.25, .38)], c); });
  for (const u of [8.4, 10.9]) { f.caixa(u, u + 1.9, .42, .52, .4, .95, [226, 226, 222]); f.caixa(u, u + 1.9, .5, 1.05, .3, .42, [226, 226, 222]); for (const e of [.25, 1.45]) f.caixa(u + e, u + e + .2, -.5, .42, .45, .9, [214, 214, 210]); }
  O.caixa(-6, 0, -9.5, 7, -4, .08, [138, 132, 124]); const g = O.par(-5.8, -4, 0, -1); for (const k of [.35, .7, 1.05]) g.caixa(0, 5.4, k, k + .05, -.03, .03); for (let u = 0; u <= 5.4; u += 1.35) g.caixa(u - .03, u + .03, 0, 1.1, -.03, .03);
  O.caixa(12.9, 18.4, -12, -3.5, ze, 13.1, [226, 226, 220], TINTA, CHAPA, METAL); O.moldura(12.9, 18.4, -12, -3.5, 12.9, .35, .15);
}

// ---------- IFC Sede ----------
function pavilhao(O, L, W, ze, h, { solar, janelas = [1, 3], passo = 4.2 } = {}) {     // bloco térreo, cumeeira ao longo de x, centrado em (0, 0)
  O.caixa(-L / 2, L / 2, -W / 2, W / 2, -3, ze); O.aguas2(-L / 2, L / 2, -W / 2, W / 2, ze + .05, h, [150, 86, 64], TELHA, .9, BR, solar);
  O.faces(-L / 2, L / 2, -W / 2, W / 2).forEach(([w, l], i) => { w.caixa(0, l, ze - .42, ze - .05, 0, .1, LIMA); w.caixa(0, l, -3, .4, 0, .05, [188, 190, 184]); if (i % 2) w.caixa(-.9, l + .9, ze - .5, ze - .2, .8, .95, BR); if (!janelas.includes(i)) return; const n = Math.floor((l - 1.2) / passo), m = (l - n * passo) / 2; for (let k = 0; k < n; k++) { const u = m + k * passo + .6; w.fita(u, u + passo - 1.2, 1.15, 2.95, .75, { cor: [44, 50, 54], quadro: [96, 100, 98] }); if (k % 3 === 1) w.ar(u + passo - .6, 1.2); } });
}
function sedeFrente(O, placas) {                   // bloco comprido da entrada; aqui a frente é y = -W/2
  const L = 57.6, W = 14.6; pavilhao(O, L, W, 4, 2.5); const y = -W / 2, a = 3.7, p = 3.1;
  O.pol([[-a - .6, y - p - .4, 3.55], [0, y - p - .4, 6.05], [0, y + 6.4, 6.05], [-a - .6, y + 2, 3.55]], [150, 86, 64], TELHA); O.pol([[0, y - p - .4, 6.05], [a + .6, y - p - .4, 3.55], [a + .6, y + 2, 3.55], [0, y + 6.4, 6.05]], [150, 86, 64], TELHA);
  const w = O.par(-a, y - p, 1, 0); w.empena(0, 2 * a, 3.75, 2.15, -.2, 0, BR); for (const s of [-1, 1]) { w.barra(a + s * (a + .55), 3.5, a, 6, .42, -.15, .22, LIMA); O.caixa(s * a - .22, s * a + .22, y - p - .1, y - p + .34, -3, 3.8, LIMA); O.caixa(s * 1.6 - .18, s * 1.6 + .18, y - p, y - p + .34, -3, 3.4, LIMA); } placas.push([w, a - 1.45, a + 1.45, 3.98, 4.8, 'logo']);
  w.caixa(0, 2 * a, 3.4, 3.75, -.2, .05, LIMA); O.caixa(-a - .5, a + .5, y - p - 1, y, -3, .12, [172, 168, 158]); O.par(-2.2, y, 1, 0).fita(0, 4.4, .12, 2.9, .73, { cor: [30, 36, 40] });
}
function caixaDagua(O, h, placas) { const e = 2.6; O.caixa(-e, e, -e, e, -3, h, BR); O.aguas4(-e, e, -e, e, h, .9, [186, 190, 188], .25, METAL); O.faces(-e, e, -e, e).forEach(([w, L], i) => { w.caixa(0, L, h * .55, h * .55 + .55, 0, .06, LIMA); w.caixa(0, L, h - .35, h, 0, .08, LIMA); if (placas && !(i % 2)) placas.push([w, .45, L - .45, h * .55 + 1.1, h * .55 + 2.32, 'logo']); }); }
function passarela(O, L, tel) { O.caixa(0, L, -1.35, 1.35, 2.75, 2.95, tel ? BARRO : [214, 216, 212], tel ? TELHA : METAL); O.caixa(0, L, -1.1, 1.1, -3, .1, [176, 172, 162]); for (let x = .4; x < L; x += 3.6) for (const y of [-1.1, 1.1]) O.caixa(x - .09, x + .09, y - .09, y + .09, -3, 2.8); }
function alojamento(O, A, B) {             // x ao longo do lado da escada (A), y para dentro (B)
  const z = 6.1, AZ = [205, 218, 226], VD = [64, 132, 92]; O.caixa(0, A, 0, B, -4, z, AZ); O.aguas4(0, A, 0, B, z + .02, 1.9, [148, 88, 68], .75);
  O.faces(0, A, 0, B).forEach(([w, L], i) => { w.caixa(0, L, -4, .25, 0, .06, [150, 156, 156]); w.caixa(0, L, 2.85, 3.2, 0, .07, VD); w.caixa(0, L, z - .28, z, 0, .1, VD); w.caixa(L - 1.9, L, .25, z, 0, .05, VD); const us = i === 1 ? [1.6, 5] : [1.3, L / 2 + .2]; for (const zb of [1.15, 4.2]) for (const u of us) w.fita(u, u + 2.1, zb, zb + 1.15, .7, { div: 0, cor: [40, 48, 56], quadro: [236, 238, 238] }); });
  const w = O.par(0, 0, 1, 0), u = A - 2.2; w.caixa(u, u + 1.05, 3.2, 5.35, .05, .1, [92, 62, 44]); w.caixa(u, u + 1.05, .25, 2.4, .05, .1, [92, 62, 44]); w.caixa(u - .4, u + 1.5, 3.02, 3.16, 0, 1.5, BR); for (let i = 0; i < 13; i++) w.caixa(u - .1, u + 1.2, 2.95 - i * .24 - .3, 2.95 - i * .24, 1.5 + i * .3, 1.82 + i * .3, BR); for (const s of [u - .15, u + 1.22]) { O.pol([w.p(s, 4.05, 1.5), w.p(s, 1.1, 5.4), w.p(s, .75, 5.4), w.p(s, 3.7, 1.5)], BR); w.caixa(s, s + .05, 3.16, 4.05, 1.4, 1.5, BR); }
}
function ginasio(O, L, W) {                // cobertura em arco ao longo de x, centrada em (0, 0)
  const n = 22, zb = 5.2, alt = 6.6, a = Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * i / n; return [-W / 2 * Math.cos(t), zb + alt * Math.sin(t) ** .9]; }), AZ = [206, 220, 228];
  O.caixa(-L / 2, L / 2, -W / 2, W / 2, -5, zb, AZ, TINTA, BS); for (let i = 0; i < n; i++) { const [y0, z0] = a[i], [y1, z1] = a[i + 1]; O.pol([[-L / 2 - .8, y0, z0], [L / 2 + .8, y0, z0], [L / 2 + .8, y1, z1], [-L / 2 - .8, y1, z1]], [236, 238, 238], METAL); for (const s of [-1, 1]) O.pol([[s * L / 2, y0, zb], [s * L / 2, y1, zb], [s * L / 2, y1, z1], [s * L / 2, y0, z0]], AZ); }
  O.faces(-L / 2, L / 2, -W / 2, W / 2).forEach(([w, l], i) => { w.caixa(0, l, zb - .5, zb - .1, 0, .1, VERDE); w.caixa(0, l, -5, .4, 0, .06, CINZA); if (i % 2) { const k = Math.round(l / 6.5); for (let j = 0; j < k; j++) { const u = l * j / k; w.caixa(u, u + .5, -3, zb, 0, .5, BR); w.fita(u + 1.2, u + l / k - .6, 2.9, 4.4, 1, { div: 0 }); } } else { for (let j = 0; j < n; j++) w.barra(a[j][0] + l / 2, a[j][1] - .2, a[j + 1][0] + l / 2, a[j + 1][1] - .2, .5, 0, .14, VERDE); for (const s of [-1, 0, 1]) w.fita(l / 2 + s * 9 - 3, l / 2 + s * 9 + 3, 6.6, 8.2, 1, { cor: [58, 70, 80] }); w.fita(l / 2 - 2.6, l / 2 + 2.6, .1, 3.2, 1.3, { cor: [54, 96, 74] }); } });
}

const ALOJ = [[-1067.4, 2796.4, -1075.6, 2803.5, -1083.2, 2794.6], [-1080.6, 2807.3, -1088.8, 2814.3, -1096.4, 2805.4], [-1098.7, 2829.6, -1101.7, 2841.1, -1112.3, 2838.2], [-1120.6, 2804.6, -1123.7, 2815.5, -1133.9, 2812.6], [-1125.6, 2822.2, -1128.2, 2833.3, -1139, 2830.7], [-1103.4, 2847.2, -1106.4, 2858.5, -1117, 2855.7], [-1107.6, 2863.8, -1110.7, 2875, -1121.2, 2872.1], [-1133.4, 2852.5, -1136, 2863.3, -1146.8, 2860.6], [-1129.6, 2837.1, -1132.2, 2848.2, -1142.8, 2845.7], [-1110.4, 2792.4, -1119, 2799.9, -1125.8, 2792], [-1091.8, 2781, -1100.4, 2788.6, -1107.3, 2780.6], [-1079.2, 2770.1, -1087.4, 2777.1, -1094.2, 2769.1]];

export function montaMarcos({ cena, chao, remendo, registra, logo, aniso, render, ladoOc, taps, extra }) {
  // luz difusa do céu do lado oposto ao sol, com sombra própria calculada uma vez por obra: dá relevo às fachadas que ficam na sombra
  const CEU2 = new THREE.Vector3(-.62, .52, .59).normalize(), vazio = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); vazio.needsUpdate = true;
  const material = () => { const u = { uOc: { value: vazio }, uOcM: { value: new THREE.Matrix4() }, uOcR: { value: new THREE.Vector2() }, uOcG: { value: new THREE.Vector2() }, uOcB: { value: 1 } }, m = remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'marco', u, {
    vCab: 'attribute vec4 aCor; attribute vec2 aJan; varying vec3 vCorM; varying vec2 vJan; flat varying float vMat;', vPos: 'vCorM = aCor.rgb / 255.; vMat = aCor.a; vJan = aJan;', fCab: 'varying vec3 vCorM; varying vec2 vJan; flat varying float vMat; float gVid; uniform sampler2D uOc; uniform mat4 uOcM; uniform vec2 uOcR, uOcG; uniform float uOcB;',
    fCor: `
      vec3 c = pow(vCorM, vec3(2.2)); float dC = distance(vWP, cameraPosition), pt = 1. - smoothstep(25., 160., dC);
      vec2 lJ = max(fwidth(vJan), 1e-4); gVid = vMat > .5 && vMat < 1.5 || vMat > 2.5 && vMat < 3.5 ? 1. : 0.;
      if (vMat > 6.5) {   // zona leve (_scripts/leves.mjs): o vidro da parede em padrão regular; estilo na tabela uOc (cor, tamanho no vão, quantos vãos e andares).
        ivec2 iE = ivec2(int(vMat - 6.5), 0); vec4 e0 = texelFetch(uOc, iE, 0), e1 = texelFetch(uOc, iE + ivec2(0, 1), 0) * 255.; vec2 f = vec2(e0.a, e1.r / 255.);
        vec2 a = vJan - lJ * .5, b = vJan + lJ * .5, m = (floor(b) - floor(a)) * f + clamp(fract(b) - .5 + f * .5, vec2(0.), f) - clamp(fract(a) - .5 + f * .5, vec2(0.), f);   // média do padrão no tamanho do ponto da tela: não pisca nem serrilha
        m = clamp(m / lJ, 0., 1.) * step(vec2(0.), vJan) * step(vJan, vec2(e1.g, e1.b)); gVid = m.x * m.y;
        c = mix(c * (.90 + .10 * ru3(vWP * vec3(.5, .16, .5))), pow(e0.rgb, vec3(2.2)), gVid);
      }
      else if (vMat < .5) c *= .90 + .10 * ru3(vWP * vec3(.5, .16, .5)) + pt * .06 * (ru3(vWP * 5.) - .5);
      else if (vMat < 1.5) c *= .7 + .6 * h31(floor(vWP * .8));
      else if (vMat < 2.5) { vec3 nn = normalize(cross(dFdx(vWP), dFdy(vWP))); vec2 q = abs(nn.x) > abs(nn.z) ? vWP.zx : vWP.xz, lq = fwidth(q) * vec2(3.6, 2.4); float r = fract(q.x * 3.6), l = fract(q.y * 2.4); c *= .74 + .34 * ru3(vWP * 1.1) + .18 * mix(h21(floor(vec2(q.x * 3.6, q.y * 2.4))), .5, smoothstep(.35, 1.2, max(lq.x, lq.y))); c *= mix(1., (.62 + .55 * sin(r * 3.1416)) * (.72 + .36 * smoothstep(0., .22, l)), pt); }
      else if (vMat < 3.5) { vec2 g = abs(fract(vWP.xz * vec2(.95, .55)) - .5) * 2.; c = mix(c, vec3(.42), step(.93, max(g.x, g.y)) * (1. - smoothstep(120., 500., dC)) * .8); }
      else if (vMat > 5.5) c *= .62 + .5 * ru3(vWP * 1.3) + pt * .5 * (h31(floor(vWP * 14.)) - .4);
      else if (vMat > 4.5) { vec2 g = vWP.xz * 1.6; g.x += .5 * mod(floor(g.y), 2.); vec2 f = abs(fract(g) - .5) * 2.; c *= .9 + .2 * h21(floor(g)); c *= 1. - .3 * pt * smoothstep(.88, .98, max(f.x, f.y)); }
      else { float s = abs(fract(vWP.x * .9 + vWP.z * .4) - .5) * 2.; c *= .93 + .07 * mix(1., smoothstep(0., .3, s), pt); }
      diffuseColor.rgb = c;`,
    fLuz: `{ vec3 nO = normalize((vec4(normal, 0.) * viewMatrix).xyz); const vec3 C2 = vec3(${CEU2.toArray().map(v => v.toFixed(4))}); float vis = 1., nl = max(dot(nO, C2), 0.);
        if (uOcR.x > 0.) { vec4 q = uOcM * vec4(vWP + (nO * .07 + C2 * .05) * uOcB, 1.); vec2 pl = (mat3(uOcM) * nO).xy * uOcG / max(nl, .15); int nt = dC < 220. ? ${taps} : 3; vis = 0.; for (int i = 0; i < nt; i++) { float a = float(i) * 2.4, r = sqrt(float(i) + .5); vec2 o = r * uOcR * vec2(cos(a), sin(a)); vis += step(q.z + dot(pl, o), texture2D(uOc, q.xy + o).r); }   // pl: a leitura ao lado compara com o plano da própria face, senão ela se mancha de sombra
        vis /= float(nt); }
        outgoingLight *= mix(.80, 1., vis); outgoingLight += diffuseColor.rgb * (.03 + .50 * nl * vis); }
      if (gVid > .004) { vec3 V = normalize(vWP - cameraPosition), nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), rf = reflect(V, nW); float fr = .12 + .75 * pow(1. - abs(dot(V, nW)), 4.); outgoingLight = mix(outgoingLight, pow(ceu(vec3(rf.x, abs(rf.y), rf.z)), vec3(2.2)), fr * gVid); }`,
  }); m.userData.oc = u; return m; };
  const basico = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  // O quadro do mapa é o tamanho real do grupo visto da direção da luz, medido ponto a ponto: nada fica de fora (era o que faltava com raio fixo).
  // Visto dali o grupo é mais largo que alto (perto de 2 por 1): o mapa acompanha a proporção com a mesma quantidade de pontos, e cada ponto cobre menos chão.
  // O raio da sombra suave nunca é menor que 1,2 ponto do mapa, senão a borda fica serrilhada; o afastamento da superfície cresce junto (senão pontilha)
  const OC_X = new THREE.Vector3(0, 1, 0).cross(CEU2).normalize(), OC_Y = CEU2.clone().cross(OC_X);
  const assa = (mat, ms) => {
    const e = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], E = [OC_X, OC_Y, CEU2].flatMap(v => v.toArray());
    for (const m of ms) { const P = m.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = x * E[0] + y * E[1] + z * E[2], b = x * E[3] + y * E[4] + z * E[5], c = x * E[6] + y * E[7] + z * E[8]; if (a < e[0]) e[0] = a; if (a > e[1]) e[1] = a; if (b < e[2]) e[2] = b; if (b > e[3]) e[3] = b; if (c < e[4]) e[4] = c; if (c > e[5]) e[5] = c; } }
    const w = (e[1] - e[0]) / 2 + 1, h = (e[3] - e[2]) / 2 + 1, prop = Math.min(4, Math.max(.25, w / h)), L = Math.round(ladoOc * Math.sqrt(prop)), A = Math.round(ladoOc / Math.sqrt(prop)), ponto = 2 * Math.max(w / L, h / A), D = Math.max(200, (e[5] - e[4]) / 2 + 2);
    const k = new THREE.OrthographicCamera(-w, w, h, -h, 1, 2 * D), cn = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(L, A, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(L, A, THREE.UnsignedShortType) });   // a cor não é lida (1 byte por ponto); 16 bits dão 6 mm em 400 m. O fundo (2 D) cobre o grupo inteiro: o que passava de 400 m ficava todo na sombra (a igreja da Z29 saía cinza)
    k.position.set(0, 0, 0).addScaledVector(OC_X, (e[0] + e[1]) / 2).addScaledVector(OC_Y, (e[2] + e[3]) / 2).addScaledVector(CEU2, (e[4] + e[5]) / 2 + D); k.lookAt(k.position.clone().sub(CEU2)); k.updateMatrixWorld(); for (const m of ms) { const e = new THREE.Mesh(m.geometry, basico); cn.add(e); } const at = render.shadowMap.enabled; render.shadowMap.enabled = false; render.setRenderTarget(rt); render.clear(); render.render(cn, k); render.setRenderTarget(null); render.shadowMap.enabled = at;
    const u = mat.userData.oc, raio = Math.max(.16, 1.2 * ponto); u.uOc.value = rt.depthTexture; u.uOcR.value.set(raio / (2 * w), raio / (2 * h)); u.uOcG.value.set(4 * w * w, 4 * h * h).divideScalar(2 * D - 1); u.uOcB.value = Math.max(1, ponto / .12); u.uOcM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    return rt;
  };
  // ferramentas de construção: as da partida e, depois, um jogo por zona (zonas.js), que guarda os mapas de sombra para soltar
  const kit = (cena, registra, placas = [], marcos = false) => {      // marcos: a catedral e os outros da partida ficam inteiros de longe (o rendilhado dos sinos é todo de peça fina)
    let mat = material(), grupo = []; const sombras = [];
    const troca = () => { sombras.push(assa(mat, grupo)); mat = material(); grupo = []; };
    const poe = O => { assenta(O, chao, registra); const m = O.malha(mat); m.fino = !marcos; cena.add(m); grupo.push(m); return O; }, obra = (x, y, ang, zx = 0, zy = 0) => { const O = new Obra(x, y, ang, 0), [a, b] = O.mundo(zx, zy); O.z0 = chao(a, b); return O; };
    const bate = (O, x0, x1, y0, y1, z) => registra([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => O.mundo(...q)), O.z0 + z);
    return { obra, poe, assenta: O => assentando(O, chao, registra), bate, bateP: (r, zTopo, zBaixo) => registra(r, zTopo, zBaixo), troca, placas, cena, sombras, ...ferramentasFachada(cena, chao), solta: () => { mat = material(); grupo = []; } };
  };
  const placas = [], K = kit(cena, registra, placas, true), { obra, poe, bate, troca } = K;

  let O = obra(726.7, -879.8, Math.atan2(.4319, .9019), 25, 0); catedral(O); poe(O); bate(O, -3.4, 8.2, -14.3, 14.3, 20); bate(O, 8, 50, -7.6, 7.6, 21); bate(O, 8, 49, -14.3, 14.3, 15.5); bate(O, 49, 59.5, -9, 9, 10); bate(O, 49, 56, -6, 6, 20); for (const y of [-10.35, 10.35]) { bate(O, 1, 7.5, y - 3.2, y + 3.2, 28); bate(O, 1.7, 6.8, y - 2.5, y + 2.5, 40); bate(O, 3.3, 5.2, y - .9, y + .9, 50); } troca(46);
  O = obra(1077.7, -527.2, Math.atan2(.428, .904), 5, 0); urbana(O, placas); poe(O); bate(O, 0, 14.2, -12.6, 12.6, 19); bate(O, 21.4, 34.6, -11.8, 12.6, 19); bate(O, 14.2, 21.4, 8.6, 12.2, 14); bate(O, -7.4, .2, -4.3, 4.3, 23.8); bate(O, -12.2, 0, -11, 11, 4.9); troca(32);
  O = obra(-614.8, -462, Math.atan2(-.316, .949), -4, 0); tecnologica(O, placas); poe(O); bate(O, -1.3, 48.7, -21.4, 21.4, 10.9); bate(O, -3, 0, -5.7, 5.7, 9.2); bate(O, 12.9, 18.4, -12, -3.5, 13.2); troca(36);
  // Sede
  const S = Math.atan2(-.997, .074); O = obra(-921.3, 2578.8, S + Math.PI); sedeFrente(O, placas); poe(O); bate(O, -29, 29, -7.8, 7.8, 6.6); bate(O, -4.3, 4.3, -11, -7, 6.1);
  O = obra(-952.6, 2615, .048); pavilhao(O, 42, 21.8, 4.1, 3, { solar: [-20, 19.5, 1] }); poe(O); bate(O, -21.5, 21.5, -11.5, 11.5, 7); O = obra(-947.2, 2541.8, .06); pavilhao(O, 42.8, 15.3, 4, 2.5, { solar: [-20.6, 20.6, 1] }); poe(O); bate(O, -22, 22, -8.2, 8.2, 6.4);
  O = obra(-970.2, 2574.8, .05); pavilhao(O, 27.4, 31.6, 4.2, 3.9, { solar: [-12.8, 12.8, 1, .1, .8] }); O.caixa(-26.5, -13.7, -15.6, 15.6, -3, 4.3, BR, TINTA, CHAPA, METAL); O.moldura(-26.5, -13.7, -15.6, 15.6, 4.1, .35, .3, [196, 198, 196]); O.par(-26.5, 15.6, 0, -1).fita(2, 29, 1.2, 3, 1.1, { cor: [44, 50, 54] }); poe(O); bate(O, -27, 14.5, -16.4, 16.4, 8);
  for (const [x, y, h, p] of [[-921.6, 2612.4, 10.2, 1], [-915.9, 2543.6, 10.2, 1], [-978.8, 2614.2, 7.4], [-972.6, 2538.8, 7.4]]) { O = obra(x, y, S + Math.PI / 2); caixaDagua(O, h, p && placas); poe(O); bate(O, -2.8, 2.8, -2.8, 2.8, h + .8); }
  for (const [x0, y0, x1, y1, t] of [[-951.5, 2604.5, -947.2, 2550, 0], [-956.8, 2577.6, -948.6, 2577.2, 0], [-1015.5, 2570.2, -997, 2573.2, 1]]) { const l = Math.hypot(x1 - x0, y1 - y0); O = obra(x0, y0, Math.atan2(y1 - y0, x1 - x0), l / 2, 0); passarela(O, l, t); poe(O); }
  troca(62);
  { const G = new Obra(0, 0, 0, 0); for (const [a, b, c, d, e, f] of ALOJ) { const A = Math.hypot(c - a, d - b), B = Math.hypot(e - c, f - d); O = obra(a + 1.2, b - 1.2, Math.atan2(d - b, c - a), A / 2, B / 2); alojamento(O, A, B); for (const k of ['p', 'n', 'k']) for (const v of O[k]) G[k].push(v); bate(O, -.7, A + .7, -.7, B + .7, 8); } poe(G); troca(70); }
  O = obra(-1063.3, 2741.2, Math.atan2(.699, .716)); ginasio(O, 52.5, 39); poe(O); bate(O, -27, 27, -19.5, 19.5, 8); bate(O, -27, 27, -13, 13, 12);

  // Centro, praça, pista de skate e rua em volta dos pontos (centro.js)
  const maisPlacas = extra(K);

  // placas com o logo oficial do IFC
  const LOGO = logo.width / logo.height, tex = t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }, tela = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return tex(new THREE.CanvasTexture(c)); };
  const cola = (g, x, y, h) => g.drawImage(logo, x, y, h * LOGO, h), fonte = '"Barlow Semi Condensed","Arial Narrow",sans-serif';
  const T = {
    logo: tela(1024, 290, g => cola(g, 1, 0, 289)), faixa: tela(1024, 320, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 320); g.fillStyle = '#349a46'; g.fillRect(0, 292, 1024, 28); cola(g, 56, 16, 258); }),
    tec: tela(1024, 268, g => { g.fillStyle = '#349a46'; g.fillRect(0, 0, 1024, 268); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(12, 12, 1000, 182, 18); g.fill(); cola(g, 200, 18, 170); g.fillStyle = '#fff'; g.font = `700 46px ${fonte}`; g.textBaseline = 'middle'; g.fillText('UNIDADE TECNOLÓGICA', 26, 233); }),
  };
  Object.assign(T, maisPlacas(tela, fonte)); const VAZADA = new Set(['logo', 'pref', 'brasao', 'eu']);
  const M = {}; for (const k in T) M[k] = remendo(new THREE.MeshLambertMaterial({ map: T[k], transparent: VAZADA.has(k), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'placa', {}, { fCor: '#include <map_fragment>', fLuz: 'outgoingLight += diffuseColor.rgb * .30 * (1. - smoothstep(.35, .8, max(outgoingLight.r, outgoingLight.g)));' });
  for (let [w, u0, u1, z0, z1, k] of placas) {
    if (k === 'logo') { const h = (u1 - u0) / (1024 / 290); z1 = z0 + h; } const g = new THREE.BufferGeometry(), q = [w.p(u0, z0, .1), w.p(u1, z0, .1), w.p(u1, z1, .1), w.p(u0, z1, .1)].map(e => w.o.v(e)); if (!VAZADA.has(k)) { w.caixa(u0, u1, z0, z1, 0, .08); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q.flat()), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const m = new THREE.Mesh(g, M[k]); m.receiveShadow = true; m.renderOrder = 1; cena.add(m);
  }
  kit.material = material;   // zonas.js: as versões leves usam o mesmo sombreador (mesma cor e mesma luz); nelas uOc leva a tabela de janelas (uOcR fica 0)
  return kit;
}

// ---------- drone ----------
export function criaDrone(remendo) {
  const G = new THREE.Group(), corpo = new THREE.Group(); G.add(corpo); const mt = (cor, o = {}) => remendo(new THREE.MeshPhongMaterial({ color: cor, specular: 0x666666, shininess: 60, ...o }), 'drone', {}, { fCor: '#include <map_fragment>' });
  const br = mt(0xf1f2f2), es = mt(0x2b2e31), pr = mt(0x9aa0a4), add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0, pai = corpo) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; pai.add(o); return o; };
  const casco = new THREE.SphereGeometry(.3, 28, 18); casco.scale(.78, .42, 1.02); add(casco, br, 0, 0, 0); const tampa = new THREE.SphereGeometry(.2, 20, 12); tampa.scale(.75, .4, 1.1); add(tampa, pr, 0, .075, .03); add(new THREE.BoxGeometry(.2, .1, .16), es, 0, 0, .24); add(new THREE.CylinderGeometry(.018, .018, .03, 10), es, -.06, 0, -.3, Math.PI / 2); add(new THREE.CylinderGeometry(.018, .018, .03, 10), es, .06, 0, -.3, Math.PI / 2);
  const helices = []; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const L = .62, a = Math.atan2(sx, sz), b = new THREE.CylinderGeometry(.034, .062, L, 12); b.rotateX(Math.PI / 2); add(b, br, sx * .235, .0, sz * .235, 0, a, 0); const X = sx * .45, Zz = sz * .45; add(new THREE.CylinderGeometry(.062, .055, .13, 16), br, X, .015, Zz); add(new THREE.CylinderGeometry(.05, .05, .055, 16), pr, X, .105, Zz);
    const h = new THREE.Group(); h.position.set(X, .145, Zz); const pa = new THREE.BoxGeometry(.62, .008, .05); add(pa, es, 0, 0, 0, 0, 0, 0, h); add(new THREE.CylinderGeometry(.022, .026, .035, 10), sz < 0 ? es : pr, 0, .008, 0, 0, 0, 0, h); corpo.add(h); helices.push(h);
    const d = new THREE.Mesh(new THREE.CircleGeometry(.32, 32), new THREE.MeshBasicMaterial({ color: 0x20262b, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.set(X, .15, Zz); corpo.add(d);
    const luz = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), new THREE.MeshBasicMaterial({ color: sz < 0 ? 0xff3126 : 0x39ff6a })); luz.position.set(X, -.06, Zz); luz.userData.pisca = sz > 0; corpo.add(luz); helices.push(luz);
  }
  for (const s of [-1, 1]) { const t = new THREE.CylinderGeometry(.014, .014, .3, 8); for (const z of [-.13, .13]) add(t, br, s * .185, -.21, z, 0, 0, s * .32); add(new THREE.CylinderGeometry(.014, .014, .4, 8), br, s * .232, -.35, 0, Math.PI / 2); }
  const cam = new THREE.Group(); cam.position.set(0, -.19, -.13); add(new THREE.BoxGeometry(.09, .06, .05), pr, 0, .05, .05, 0, 0, 0, cam); add(new THREE.BoxGeometry(.1, .09, .09), pr, 0, -.02, 0, 0, 0, 0, cam); add(new THREE.CylinderGeometry(.036, .036, .05, 16), es, 0, -.02, -.06, Math.PI / 2, 0, 0, cam); corpo.add(cam);
  G.scale.setScalar(1.75); let gira = 0;
  return { G, move(dt, t, { x, y, z, rumo, arf, rol, tilt }) { G.position.set(x, z, -y); G.rotation.set(0, rumo, 0); corpo.rotation.set(arf, 0, rol, 'YXZ'); cam.rotation.x = Math.max(-1.5, tilt) - arf; gira += dt * 31; helices.forEach((h, i) => { if (h.isGroup) h.rotation.y = gira * (i % 4 ? 1 : -1) + i; else h.visible = !h.userData.pisca || t % 1 < .55; }); } };
}
