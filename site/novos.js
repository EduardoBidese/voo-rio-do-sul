// Loteamentos e galpões novos, que o levantamento de 2012 não viu: um grupo por parte (PARTES), carregado quando a câmera chega perto.
// Contornos e alturas são os do predios.bin (Overture/OSM e Google Open Buildings), em novos_dados.js (_scripts/novos.py).
// Telhados, janelas, portas, cores, muros, pátios, carros e o que há nos quintais (novos_extras.js) são ilustrativos, sorteados pela posição de cada prédio.
import * as THREE from './vendor/three.min.js';
import { Obra, TINTA, VIDRO, TELHA, METAL, PISO, GRAMA } from './marcos.js';
import { atacarejoCanoas } from './mercados.js';
import { patio } from './patio.js';
import { assentando } from './assenta.js';
import { criaNaPista, anotaCasas, anotaMuros } from './pista.js';
import { carro } from './centro.js';
import { DADOS } from './novos_dados.js';
import { quintal as enfeita, barreira, arco, serra, patioGalpao } from './novos_extras.js';

export const PARTES = DADOS.length;

const PORTA = [112, 76, 50], ALVO = [232, 230, 222], CONC = [150, 147, 139], LAJOTA = [142, 122, 106], ESCURO = [52, 56, 60];
const PAREDE = [[226, 220, 204], [214, 190, 142], [208, 209, 205], [196, 176, 142], [160, 176, 186], [232, 230, 224], [186, 138, 112], [206, 196, 150], [166, 182, 160], [214, 178, 164], [236, 236, 238], [182, 164, 140]];
const BARROS = [[166, 90, 62], [150, 80, 56], [178, 104, 72], [134, 76, 60], [170, 112, 84]];
const CIMENTO = [[152, 152, 146], [132, 133, 130], [112, 106, 100]], METALICO = [[196, 200, 200], [166, 174, 178], [132, 76, 66], [96, 108, 118]];
const CHAPAS = [[[186, 190, 190], [170, 175, 176]], [[208, 204, 192], [192, 188, 176]], [[138, 156, 170], [124, 142, 158]], [[160, 164, 158], [146, 150, 145]]];
const CARROS = [[232, 234, 236], [190, 194, 200], [36, 38, 42], [150, 34, 34], [38, 68, 118], [112, 116, 122], [212, 208, 196], [56, 100, 90]];
const MUROS = [[222, 218, 206], [196, 188, 170], [172, 168, 160], [210, 184, 150], [150, 92, 70]];

const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const area2 = r => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
const sorteio = (x, y) => { let s = (Math.imul(Math.round(x * 5), 73856093) ^ Math.imul(Math.round(y * 5), 19349663)) >>> 0; const f = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); f(); f(); return f; };

// prédios e ruas de cada parte, e uma grade de 12 m para "tem prédio aqui?"
const PARTE = [];
export function parte(i) {
  if (PARTE[i]) return PARTE[i];
  const d = DADOS[i], grade = new Map(), poe = c => { for (let gx = Math.floor((c.x0 - 6) / 12); gx <= Math.floor((c.x1 + 6) / 12); gx++) for (let gy = Math.floor((c.y0 - 6) / 12); gy <= Math.floor((c.y1 + 6) / 12); gy++) { const q = gx * 65536 + gy; (grade.get(q) || grade.set(q, []).get(q)).push(c); } }, casas = d.p.map(([id, z0, zt, ...v]) => {
    const r = []; for (let k = 0; k < v.length; k += 2) r.push([v[k], v[k + 1]]); if (area2(r) < 0) r.reverse();
    const X = r.map(q => q[0]), Y = r.map(q => q[1]), c = { id, z0, zt, r, a: area2(r), cx: X.reduce((a, b) => a + b) / r.length, cy: Y.reduce((a, b) => a + b) / r.length, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) };
    poe(c); return c;
  });
  for (const [zt, ...v] of d.o) {
    const r = []; for (let k = 0; k < v.length; k += 2) r.push([v[k], v[k + 1]]);
    const X = r.map(q => q[0]), Y = r.map(q => q[1]); poe({ alheia: true, zt, r, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) });
  }
  const perto = (x, y) => grade.get(Math.floor(x / 12) * 65536 + Math.floor(y / 12)) || [];
  const emCasa = (x, y, m = 0, minhas) => perto(x, y).some(c => !(minhas && c.alheia) && x > c.x0 - m && x < c.x1 + m && y > c.y0 - m && y < c.y1 + m && (dentro(c.r, x, y) || m > 0 && [[m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => dentro(c.r, x + a, y + b))));
  // vão até o vizinho mais próximo: o beiral não passa dele
  const ateLado = (p, r) => r.reduce((m, a, k) => { const b = r[(k + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.min(m, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)); }, 1e9);
  for (const c of casas) {
    c.vao = 2; const viz = new Set(); for (const p of [...c.r, [c.cx, c.cy]]) for (const o of perto(...p)) if (o !== c && o.x0 < c.x1 + 1 && o.x1 > c.x0 - 1 && o.y0 < c.y1 + 1 && o.y1 > c.y0 - 1) viz.add(o);
    for (const o of viz) { for (const p of c.r) c.vao = Math.min(c.vao, ateLado(p, o.r)); for (const p of o.r) c.vao = Math.min(c.vao, ateLado(p, c.r)); }
    for (const p of beira(c.r)) for (const q of d.r) { const ux = q[2] - q[0], uy = q[3] - q[1], t = Math.max(0, Math.min(1, ((p[0] - q[0]) * ux + (p[1] - q[1]) * uy) / (ux * ux + uy * uy || 1))); c.vao = Math.min(c.vao, Math.max(0, Math.hypot(p[0] - q[0] - ux * t, p[1] - q[1] - uy * t) - q[4] / 2)); }      // nem sobre a rua
  }
  return PARTE[i] = { casas, emCasa, perto, ruas: d.r, naPista: criaNaPista(d.r) };
}
const daParte = (so, x, y, m) => (so === undefined ? DADOS.map((_, i) => i) : [so]).some(i => parte(i).emCasa(x, y, m, true));
export const livreNovos = (x, y, so) => daParte(so, x, y, 1.8);
export const semCarroNovos = (x, y, so) => daParte(so, x, y, .6);
export function pintaNovos() {}

// ---------- forma: o contorno vira de um a cinco retângulos no eixo do prédio, um telhado em cada ----------
const aoAnel = (p, r) => r.reduce((m, a, k) => { const b = r[(k + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.min(m, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)); }, 1e9);
const beira = r => r.flatMap((a, i) => { const b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .6) || 1; return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
// quanto as paredes da forma se afastam do contorno do mapa (que é o que o drone e o carro batem), para fora e para dentro
const segue = (c, aneis, naPista) => aneis.every(an => beira(an).every(p => (dentro(c.r, ...p) || aoAnel(p, c.r) < .8) && !naPista(...p, -.25))) && beira(c.r).every(p => aneis.some(an => dentro(an, ...p)) || aneis.some(an => aoAnel(p, an) < 1.2));
export function formaDe(c, naPista) { for (const tol of [1.3, .8, .45]) { const f = retangulos(c, tol); if (f && segue(c, f.aneis, naPista)) return f; } return null; }
function retangulos(c, fina) {
  let ang = 0, maior = 1e18;                       // o eixo do menor retângulo envolvente
  c.r.forEach((a, i) => {
    const b = c.r[(i + 1) % c.r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) return;
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), co = Math.cos(t), se = Math.sin(t), U = c.r.map(p => p[0] * co + p[1] * se), V = c.r.map(p => -p[0] * se + p[1] * co);
    const A = (Math.max(...U) - Math.min(...U)) * (Math.max(...V) - Math.min(...V)); if (A < maior - .5) { maior = A; ang = t; }
  });
  const co = Math.cos(ang), se = Math.sin(ang), P = c.r.map(p => [p[0] * co + p[1] * se, -p[0] * se + p[1] * co]);
  const cortes = (k, tol = fina) => { const v = P.map(p => p[k]).sort((a, b) => a - b), g = [[v[0]]]; for (const x of v.slice(1)) x - g.at(-1)[0] < tol ? g.at(-1).push(x) : g.push([x]); return g.length > 9 ? cortes(k, tol * 1.6) : g.map((q, i) => i === 0 ? q[0] : i === g.length - 1 ? q.at(-1) : q.reduce((a, b) => a + b) / q.length); };      // no máximo 8 faixas: a busca cresce com a quarta potência
  const U = cortes(0), V = cortes(1), nu = U.length - 1, nv = V.length - 1;
  if (nu < 1 || nv < 1) return null;
  const cheia = []; let tot = 0;
  for (let i = 0; i < nu; i++) { cheia.push([]); for (let j = 0; j < nv; j++) { const f = dentro(P, (U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2); cheia[i].push(f); if (f) tot += (U[i + 1] - U[i]) * (V[j + 1] - V[j]); } }
  if (tot < c.a * .78 || tot > c.a * 1.2) return null;
  const falta = cheia.map(l => l.slice()), rets = [];
  for (let n = 0; n < 7; n++) {
    let m = null;
    for (let i0 = 0; i0 < nu; i0++) for (let j0 = 0; j0 < nv; j0++) for (let i1 = i0; i1 < nu; i1++) for (let j1 = j0; j1 < nv; j1++) {
      let ok = true, novo = 0; for (let i = i0; i <= i1 && ok; i++) for (let j = j0; j <= j1; j++) { if (!cheia[i][j]) { ok = false; break; } if (falta[i][j]) novo += (U[i + 1] - U[i]) * (V[j + 1] - V[j]); }
      const A = (U[i1 + 1] - U[i0]) * (V[j1 + 1] - V[j0]); if (ok && novo > 6 && (!m || novo + A * .05 > m.p)) m = { p: novo + A * .05, i0, j0, i1, j1 };
    }
    if (!m) break;
    for (let i = m.i0; i <= m.i1; i++) for (let j = m.j0; j <= m.j1; j++) falta[i][j] = false;
    rets.push([U[m.i0], U[m.i1 + 1], V[m.j0], V[m.j1 + 1]]);
  }
  if (!rets.length) return null;
  // o contorno das células cheias (paredes): arestas de borda, no sentido anti-horário, ligadas em anéis
  const sai = new Map(), no = (i, j) => i * 1000 + j, poe = (a, b) => (sai.get(no(...a)) || sai.set(no(...a), []).get(no(...a))).push(b), f = (i, j) => i >= 0 && j >= 0 && i < nu && j < nv && cheia[i][j];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (cheia[i][j]) { if (!f(i, j - 1)) poe([i, j], [i + 1, j]); if (!f(i + 1, j)) poe([i + 1, j], [i + 1, j + 1]); if (!f(i, j + 1)) poe([i + 1, j + 1], [i, j + 1]); if (!f(i - 1, j)) poe([i, j + 1], [i, j]); }
  const mundo = (u, v) => [u * co - v * se, u * se + v * co], aneis = [];
  for (const [k0, l] of sai) while (l.length) {
    const anel = []; let at = [Math.floor(k0 / 1000), k0 % 1000];
    for (let g = 0; g < 200; g++) { anel.push(at); const s = sai.get(no(...at)); if (!s?.length) break; at = s.pop(); if (no(...at) === k0) break; }
    const r = anel.filter((q, i) => { const a = anel[(i + anel.length - 1) % anel.length], b = anel[(i + 1) % anel.length]; return !(a[0] === q[0] && q[0] === b[0] || a[1] === q[1] && q[1] === b[1]); });
    if (r.length >= 4) aneis.push(r.map(([i, j]) => mundo(U[i], V[j])));
  }
  return { ang, rets, aneis, mundo, co, se };
}

// telhado de um retângulo, em G (Obra girada no eixo do prédio): duas ou quatro águas, com beiral, testeira e cumeeira
function telhado(G, [u0, u1, v0, v1], z, incl, cor, m, bei, quatro, oitao) {
  const aoLongo = u1 - u0 >= v1 - v0, P = aoLongo ? (a, b, h) => [a, b, h] : (a, b, h) => [b, a, h];
  const [a0, a1, b0, b1] = aoLongo ? [u0, u1, v0, v1] : [v0, v1, u0, u1], meia = (b1 - b0) / 2, bm = (b0 + b1) / 2, h = meia * incl, ze = z - bei * incl;
  const A = a0 - bei, B = a1 + bei, C = b0 - bei, D = b1 + bei, zc = z + h, escuro = cor.map(c => c * .72), pol = (ps, c, mat) => G.pol(aoLongo ? ps : ps.reverse(), c, mat);
  if (quatro) {
    const s = Math.min((D - C) / 2, (B - A) / 2) * .999, e = A + s, f = B - s;
    pol([P(A, C, ze), P(B, C, ze), P(f, bm, zc), P(e, bm, zc)], cor, m); pol([P(B, D, ze), P(A, D, ze), P(e, bm, zc), P(f, bm, zc)], cor, m);
    pol([P(B, C, ze), P(B, D, ze), P(f, bm, zc)], cor, m); pol([P(A, D, ze), P(A, C, ze), P(e, bm, zc)], cor, m);
    if (f - e > .5) G.pol([P(e, bm - .14, zc + .03), P(f, bm - .14, zc + .03), P(f, bm + .14, zc + .03), P(e, bm + .14, zc + .03)], escuro, TINTA);
  } else {
    pol([P(A, C, ze), P(B, C, ze), P(B, bm, zc), P(A, bm, zc)], cor, m); pol([P(B, D, ze), P(A, D, ze), P(A, bm, zc), P(B, bm, zc)], cor, m);
    pol([P(a0, b1, z), P(a0, b0, z), P(a0, bm, zc)], oitao, TINTA); pol([P(a1, b0, z), P(a1, b1, z), P(a1, bm, zc)], oitao, TINTA);
    G.pol([P(A, bm - .14, zc + .03), P(B, bm - .14, zc + .03), P(B, bm + .14, zc + .03), P(A, bm + .14, zc + .03)], escuro, TINTA);
  }
  // testeira: a espessura do telhado vista na beirada
  const q = [[A, C], [B, C], [B, D], [A, D]];
  for (let i = 0; i < 4; i++) { if (!quatro && i % 2) continue; const p = q[i], r = q[(i + 1) % 4]; pol([P(...p, ze - .18), P(...r, ze - .18), P(...r, ze), P(...p, ze)], ALVO, TINTA); }
  return { zc, P, a0, a1, b0, b1, bm, h, meia };
}
// nos oitões: óculo envidraçado e, nas casas de enxaimel, o madeiramento escuro sobre reboco claro
function oitoes(O, t, r, z, enxaimel, rn) {
  const longo = r[1] - r[0] >= r[3] - r[2], alt = t.h - .12, oculo = !enxaimel && rn() < .45;
  if (!enxaimel && !oculo) return;
  for (const [a, s] of [[t.a0, -1], [t.a1, 1]]) {
    const plano = (b0, z0, b1, z1, b2, z2, b3, z3, fora, cor, m = TINTA) => { const ps = [[b0, z0], [b1, z1], [b2, z2], [b3, z3]].map(([b, h]) => t.P(a + s * fora, t.bm + b, z + h)); if ((s > 0) !== longo) ps.reverse(); O.pol(ps, cor, m); };
    const quad = (b0, b1, z0, z1, fora, cor, m) => plano(b0, z0, b1, z0, b1, z1, b0, z1, fora, cor, m);
    if (oculo) { const h = alt * .34; quad(-.45, .45, h - .06, h + .66, .025, ALVO); quad(-.37, .37, h, h + .6, .035, [62, 84, 100], VIDRO); quad(-.03, .03, h, h + .6, .045, ALVO); continue; }
    const mad = [92, 62, 44], m = t.meia * .94;
    plano(-m, .04, m, .04, .05, alt * .97, -.05, alt * .97, .02, [236, 232, 220]);
    quad(-m, m, .04, .2, .035, mad); quad(-.07, .07, .04, alt * .96, .035, mad); quad(-m * .5, m * .5, alt * .46, alt * .46 + .13, .035, mad);
    for (const q of [-.5, .5]) quad(m * q - .06, m * q + .06, .04, alt * .48, .035, mad);
    for (const q of [-1, 1]) plano(q * m * .5, .2, q * m * .5 + .14, .2, q * .07 + .14, alt * .46, q * .07, alt * .46, .04, mad);
  }
}
// laje com platibanda no contorno
function laje(G, anel, zt, cor, borda) {
  for (const t of THREE.ShapeUtils.triangulateShape(anel.map(p => new THREE.Vector2(...p)), [])) G.pol(t.map(i => [...anel[i], zt + .02]), cor, TINTA);
  anel.forEach((a, i) => { const b = anel[(i + 1) % anel.length]; G.pol([[...a, zt], [...b, zt], [...b, zt + .55], [...a, zt + .55]], borda, TINTA); });
}

// a face que dá para a rua mais próxima: índice da aresta do anel, ponto do meio, rumo e normal
function frente(anel, ruas) {
  let m = null;
  anel.forEach((a, i) => {
    const b = anel[(i + 1) % anel.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 2.4) return;
    const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, nx = dy / l, ny = -dx / l; let d = 80, dr = 80;
    for (const s of ruas) { const ux = s[2] - s[0], uy = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ux + (y - s[1]) * uy) / (ux * ux + uy * uy || 1))), px = s[0] + ux * t - x, py = s[1] + uy * t - y, q = Math.hypot(px, py); if (q < dr && (px * nx + py * ny) / (q || 1) > .35) { dr = q; d = q - s[4] / 2; } }
    const nota = d - Math.min(l, 14) * .35; if (!m || nota < m.nota) m = { nota, i, a, b, l, x, y, ux: dx / l, uy: dy / l, nx, ny, d };
  });
  return m;
}
// retângulo na parede: u ao longo (do meio), z, d para fora
const naParede = (G, f, u0, u1, z0, z1, d, cor, m = TINTA) => { const p = (u, z) => [f.x + f.ux * u + f.nx * d, f.y + f.uy * u + f.ny * d, z]; G.pol([p(u0, z0), p(u1, z0), p(u1, z1), p(u0, z1)], cor, m); };
// tábua ou laje saindo da parede
let pista = () => false;      // a da parte que está sendo montada
const avanca = (f, u0, u1, d) => [u0, (u0 + u1) / 2, u1].some(u => pista(f.x + f.ux * u + f.nx * d, f.y + f.uy * u + f.ny * d, -.4));
// aba, toldo ou laje fina que passaria do meio-fio não sai
const saliencia = (G, f, u0, u1, z0, z1, d0, d1, cor, m = TINTA) => { if (d1 > .2 && z1 - z0 < 1.1 && avanca(f, u0, u1, d1)) return; const p = (u, d) => [f.x + f.ux * u + f.nx * d, f.y + f.uy * u + f.ny * d]; G.prisma([p(u0, d0), p(u0, d1), p(u1, d1), p(u1, d0)], z0, z1, cor, m); };

function muro(G, chao, a, b, alt, cor, grade, livre, tipo, bate) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / 2.4)), px = -dy / l * .09, py = dx / l * .09;
  for (let i = 0; i < n; i++) {
    const p = [a[0] + dx * i / n, a[1] + dy * i / n], q = [a[0] + dx * (i + 1) / n, a[1] + dy * (i + 1) / n]; if (![0, .2, .4, .6, .8, 1].every(s => livre(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s))) continue;      // o trecho inteiro fora de casa e da pista
    const q0 = q;
    bate.poe(p, q, Math.max(chao(...p), chao(...q)) + alt);
    const zp = chao(...p), zq = chao(...q), z = Math.max(zp, zq), base = Math.min(zp, zq) - .4, v = [[p[0] - px, p[1] - py], [q[0] - px, q[1] - py], [q[0] + px, q[1] + py], [p[0] + px, p[1] + py]];
    if (tipo === 'viva') { const h = Math.min(alt, 1.35), e = 2.6, w = v.map(([x, y], j) => [x + (j < 2 ? -px : px) * e, y + (j < 2 ? -py : py) * e]); if (w.every(q => livre(...q))) { G.prisma(w, base, z + h - .18 + (i % 3) * .07, [[64, 104, 48], [76, 116, 52], [58, 94, 46]][i % 3]); continue; } }
    if (tipo === 'ripa') { const m = 9, ex = dx / l * .09, ey = dy / l * .09, madeira = [156, 116, 76]; for (let q = 0; q < m; q++) { const x = p[0] + (q + .5) / m * (q0[0] - p[0]), y = p[1] + (q + .5) / m * (q0[1] - p[1]); G.pol([[x - ex, y - ey, base], [x + ex, y + ey, base], [x + ex, y + ey, z + alt - .12], [x, y, z + alt], [x - ex, y - ey, z + alt - .12]], q % 3 ? madeira : madeira.map(c => c * .86)); } G.pol([[...p, z + alt * .65], [...q0, z + alt * .65], [...q0, z + alt * .65 + .09], [...p, z + alt * .65 + .09]], [110, 80, 54]); continue; }
    if (grade) { G.prisma(v, base, z + .45, cor); const m = 6, ex = dx / l * .03, ey = dy / l * .03; for (let k = 0; k <= m; k++) { const x = p[0] + (q[0] - p[0]) * k / m, y = p[1] + (q[1] - p[1]) * k / m; G.pol([[x - ex, y - ey, z + .4], [x + ex, y + ey, z + .4], [x + ex, y + ey, z + alt], [x - ex, y - ey, z + alt]], ESCURO); } G.pol([[...p, z + alt - .12], [...q, z + alt - .12], [...q, z + alt - .04], [...p, z + alt - .04]], ESCURO); }
    else { G.prisma(v, base, z + alt, cor); G.prisma(v, z + alt, z + alt + .08, ALVO); }
  }
}

function casa(c, forma, f, rn, k, ctx) {
  const { G, T, chao, P } = ctx, piso = c.piso, H = c.zt - piso, andares = Math.max(1, Math.round(H / 3));
  const cor = PAREDE[rn() * PAREDE.length | 0], tr = rn(), barro = tr < .68, cob = barro ? BARROS[rn() * BARROS.length | 0] : tr < .83 ? CIMENTO[rn() * CIMENTO.length | 0] : METALICO[rn() * METALICO.length | 0], mat = barro ? TELHA : METAL;
  const aneis = forma ? forma.aneis : [c.r], sem = Math.round(c.cx * 13 + c.cy * 7), estilo = andares >= 4 ? 1 : rn() < .55 ? 0 : 2;
  for (const anel of aneis) k.parede(anel, c.z0, c.zt - c.z0, { cor, semente: sem, andares, estilo, terreno: true, vizinhos: ctx.vizinhos(c) });
  let topo = c.zt;
  const rv = sorteio(c.cy, c.cx), v = rv(), moderna = andares <= 2 && c.a > 65 && c.a < 280 && v < .12, enxaimel = !moderna && andares <= 2 && barro && v > .93;
  if (forma && !moderna) {
    const O = new Obra(0, 0, forma.ang, 0), incl = enxaimel ? .62 : barro ? .34 + rn() * .14 : .18 + rn() * .12, quatro = rn() < .42 && !enxaimel, bei = Math.max(.12, Math.min(.35 + rn() * .25, c.vao + .1));
    forma.rets.forEach((r, n) => { const t = telhado(O, r, c.zt - n * .035, incl, cob, mat, bei, quatro && r[1] - r[0] < (r[3] - r[2]) * 2.2 && r[3] - r[2] < (r[1] - r[0]) * 2.2, cor.map(v => v * .97)); topo = Math.max(topo, t.zc);
      if (n === 0 && !quatro && t.h > 1) oitoes(O, t, r, c.zt - n * .035, enxaimel, rv); });
    // caixa d'água, chaminé da churrasqueira e placa solar
    const [u0, u1, v0, v1] = forma.rets[0];
    if (rn() < .34) { const u = u0 + (u1 - u0) * (.2 + .6 * rn()), v = v0 + (v1 - v0) * (.3 + .4 * rn()); O.caixa(u - .65, u + .65, v - .65, v + .65, c.zt, topo + .25, cor.map(x => x * .9)); O.tronco(u, v, .62, .55, topo + .25, topo + 1.05, 8, [70, 118, 190]); O.tronco(u, v, .58, .1, topo + 1.05, topo + 1.22, 8, [52, 92, 160]); }
    else if (rn() < .35) { const u = u0 + .8, v = v0 + (v1 - v0) * (.25 + .5 * rn()); O.caixa(u - .28, u + .28, v - .28, v + .28, c.zt, topo + .5, [168, 100, 78]); O.caixa(u - .36, u + .36, v - .36, v + .36, topo + .5, topo + .62, CONC); }
    if (rn() < .1 && u1 - u0 > 5 && v1 - v0 > 5) { const lado = u1 - u0 >= v1 - v0, meia = (lado ? v1 - v0 : u1 - u0) / 2, m2 = lado ? (v0 + v1) / 2 : (u0 + u1) / 2, a = lado ? (u0 + u1) / 2 : (v0 + v1) / 2, s = lado ? -1 : 1, z = q => c.zt + meia * incl * (1 - q) + .1;
      const P4 = (x, q) => lado ? [x, m2 + s * meia * q, z(q)] : [m2 + s * meia * q, x, z(q)]; const ps = [P4(a - 1.6, .78), P4(a + 1.6, .78), P4(a + 1.6, .18), P4(a - 1.6, .18)]; O.pol(lado ? ps : ps.reverse(), [30, 42, 70], 3); }
    G.junta(O);
  } else if (moderna) {
    // casa de platibanda: laje, faixa escura no alto, painel de madeira na frente e placas na laje
    for (const anel of aneis) { laje(G, anel, c.zt, [176, 174, 168], cor); anel.forEach((a, i) => { const b = anel[(i + 1) % anel.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; naParede(G, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ux: dx / l, uy: dy / l, nx: dy / l, ny: -dx / l }, -l / 2 - .06, l / 2 + .06, c.zt + .38, c.zt + .6, .07, ESCURO); }); }
    topo = c.zt + .6;
    if (f && f.l > 4.5) { const w = Math.min(2.2, f.l * .3), s = rv() < .5 ? -1 : 1, u0 = s * (f.l / 2 - .2), u1 = u0 - s * w, a = Math.min(u0, u1), b = a + w, madeira = [168, 122, 80]; saliencia(G, f, a, b, piso - .5, c.zt + .72, 0, .16, madeira); for (let u = a + .18; u < b - .1; u += .26) naParede(G, f, u, u + .05, piso - .2, c.zt + .66, .175, madeira.map(q => q * .7)); }
    const O = new Obra(0, 0, forma ? forma.ang : 0, 0), r = forma?.rets[0];
    if (r && rv() < .65) for (let u = r[0] + .9; u + 1.1 < r[1] - .5 && u < r[0] + 6; u += 1.35) O.pol([[u, r[2] + .8, c.zt + .1], [u + 1.1, r[2] + .8, c.zt + .1], [u + 1.1, r[2] + 2.7, c.zt + .5], [u, r[2] + 2.7, c.zt + .5]], [30, 42, 70], 3);
    G.junta(O);
  } else laje(G, c.r, c.zt, [168, 166, 158], cor.map(v => v * .92));

  if (f) {
    // porta, toldo ou varanda, degrau e, nos sobrados, sacada
    const larg = Math.min(f.l, 16), u = (rn() < .5 ? -1 : 1) * Math.max(0, larg / 2 - 1.2) * (.3 + .6 * rn()), zs = chao(f.x + f.ux * u + f.nx * .4, f.y + f.uy * u + f.ny * .4), zp = Math.max(c.z0, Math.min(zs, c.zt - 2.4));
    naParede(G, f, u - .56, u + .56, zp, zp + 2.28, .09, ALVO); naParede(G, f, u - .46, u + .46, zp, zp + 2.18, .12, PORTA); naParede(G, f, u + .24, u + .32, zp + 1.02, zp + 1.1, .14, [200, 180, 110], METAL);
    const varanda = rn() < .42 && f.l > 5 && f.d > 2.2 && !avanca(f, u - 2.2, u + 2.2, Math.min(1.9, f.d - .8));
    if (varanda) {
      const a = Math.max(-f.l / 2 + .15, u - 2.2), b = Math.min(f.l / 2 - .15, u + 2.2), prof = Math.min(1.9, f.d - .8);
      saliencia(G, f, a, b, zp + 2.5, zp + 2.66, 0, prof, cob, mat); for (const q of [a + .12, b - .12]) saliencia(G, f, q - .08, q + .08, zp - .2, zp + 2.5, prof - .2, prof - .04, ALVO); saliencia(G, f, a, b, zp - .6, zp + .04, 0, prof, CONC);
    } else { saliencia(G, f, u - .85, u + .85, zp + 2.36, zp + 2.46, 0, .7, cob, mat); saliencia(G, f, u - .7, u + .7, zp - .6, zp + .03, 0, .45, CONC); }
    if (andares >= 2 && andares <= 3 && f.l > 4.5 && rn() < .5) { const w = Math.min(f.l - .6, 3.4 + rn() * 3), z = piso + 2.95, a = -w / 2 + u * .3; saliencia(G, f, a, a + w, z - .14, z + .02, 0, 1, cor.map(v => v * .86)); saliencia(G, f, a, a + w, z + .02, z + 1, .94, 1, rn() < .5 ? [120, 150, 160] : ALVO, rn() < .5 ? VIDRO : TINTA); saliencia(G, f, a, a + w, z + 1, z + 1.08, .9, 1.04, ESCURO); }
    // garagem: portão na frente da casa larga
    const gar = -Math.sign(u || 1) * (larg / 2 - 1.8);
    if (f.l > 7.5 && Math.abs(gar - u) > 2.4 && rn() < .6) {
      const zg = Math.max(c.z0, Math.min(chao(f.x + f.ux * gar + f.nx * .4, f.y + f.uy * gar + f.ny * .4), c.zt - 2.4)), cg = rn() < .5 ? [206, 208, 206] : [96, 98, 102];
      if (rv() < .3 && f.d > 5.5) {      // pergolado sobre a entrada da garagem
        const prof = Math.min(4.6, f.d - 1.2), livre = [gar - 1.55, gar + 1.55].every(s => { const x = f.x + f.ux * s + f.nx * prof, y = f.y + f.uy * s + f.ny * prof; return !P.emCasa(x, y, .3) && !P.naPista(x, y, .8); });
        if (livre) { const mad = [132, 94, 62]; for (const s of [-1.55, 1.47]) { saliencia(G, f, gar + s, gar + s + .08, zg - .6, zg + 2.55, prof - .14, prof - .06, mad); saliencia(G, f, gar + s, gar + s + .1, zg + 2.45, zg + 2.6, 0, prof, mad); } for (let d = .5; d < prof; d += .55) saliencia(G, f, gar - 1.65, gar + 1.65, zg + 2.6, zg + 2.68, d, d + .12, mad); }
      }
      naParede(G, f, gar - 1.35, gar + 1.35, zg - .3, zg + 2.3, .07, cg, METAL); for (let i = 1; i < 6; i++) naParede(G, f, gar - 1.35, gar + 1.35, zg + i * .37, zg + i * .37 + .04, .085, cg.map(v => v * .75));
      if (rn() < .45 && f.d > 5.5) { const x = f.x + f.ux * gar + f.nx * 3.1, y = f.y + f.uy * gar + f.ny * 3.1; if (!P.emCasa(x, y, 1) && !P.naPista(x, y, 2.6)) carro(T, x, y, Math.atan2(f.ny, f.nx) + (rn() < .5 ? Math.PI : 0), chao(x, y) + .1, 0, { tipo: rn() * 3 | 0, cor: CARROS[rn() * CARROS.length | 0] }); }
    }
  }
  return topo;
}

function predio(c, forma, f, rn, k, ctx) {       // três andares ou mais e planta grande: laje, platibanda, casa de máquinas e térreo
  const { G } = ctx, piso = c.piso, andares = Math.max(3, Math.round((c.zt - piso) / 3)), cor = PAREDE[rn() * PAREDE.length | 0];
  for (const anel of forma ? forma.aneis : [c.r]) { k.parede(anel, c.z0, c.zt - c.z0, { cor, andares, estilo: 1, terreno: true, semente: Math.round(c.cx + c.cy), vizinhos: ctx.vizinhos(c) }); laje(G, anel, c.zt, [150, 149, 144], cor.map(v => v * .86));
    anel.forEach((a, i) => { const b = anel[(i + 1) % anel.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, g = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ux: dx / l, uy: dy / l, nx: dy / l, ny: -dx / l }; naParede(G, g, -l / 2, l / 2, c.zt + .4, c.zt + .62, .08, ALVO); if (l > 3) naParede(G, g, -l / 2, l / 2, piso + 2.9, piso + 3.08, .07, cor.map(v => v * .7)); }); }
  { const O = new Obra(0, 0, forma ? forma.ang : 0, 0), r = forma?.rets[0], u = r ? (r[0] + r[1]) / 2 : c.cx, v = r ? (r[2] + r[3]) / 2 : c.cy;
    O.caixa(u - 1.6, u + 1.6, v - 1.4, v + 1.4, c.zt, c.zt + 2.2, cor.map(x => x * .9)); O.caixa(u - 1.75, u + 1.75, v - 1.55, v + 1.55, c.zt + 2.2, c.zt + 2.34, CONC); O.tronco(u + 2.8, v, .7, .62, c.zt, c.zt + 1.1, 8, [70, 118, 190]); G.junta(O); }
  if (f) { const u = 0, zp = Math.max(c.z0, ctx.chao(f.x + f.nx * .4, f.y + f.ny * .4)); naParede(G, f, u - 1.1, u + 1.1, zp, zp + 2.5, .1, ALVO); naParede(G, f, u - .95, u + .95, zp, zp + 2.4, .13, [56, 70, 82], VIDRO); naParede(G, f, u - .03, u + .03, zp, zp + 2.4, .15, ALVO); saliencia(G, f, u - 1.6, u + 1.6, zp + 2.65, zp + 2.82, 0, 1.3, cor.map(v => v * .75)); }
  return c.zt + .55;
}

function galpao(c, forma, f, rn, k, ctx) {       // paredes de chapa sobre rodapé de concreto, cobertura metálica de duas águas, portões, escritório
  const { G, T, chao, P } = ctx, [c1, c2] = CHAPAS[rn() * CHAPAS.length | 0], cob = rn() < .5 ? [178, 182, 182] : rn() < .6 ? [146, 154, 160] : [190, 182, 166], fx = [[40, 92, 130], [150, 52, 44], [60, 104, 74], [70, 74, 82], [186, 128, 40]][rn() * 5 | 0];
  const piso = c.piso, zt = Math.max(c.zt, piso + 4.2), aneis = forma ? forma.aneis : [c.r];
  for (const anel of aneis) anel.forEach((a, i) => {
    const b = anel[(i + 1) % anel.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < .3) return;
    const g = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ux: dx / l, uy: dy / l, nx: dy / l, ny: -dx / l }, n = Math.max(1, Math.round(l / 1.6)), w = l / n;
    naParede(G, g, -l / 2, l / 2, c.z0 - .3, piso + 1.1, 0, CONC);
    for (let q = 0; q < n; q++) naParede(G, g, -l / 2 + q * w, -l / 2 + (q + 1) * w, piso + 1.1, zt, 0, q % 2 ? c2 : c1, METAL);
    naParede(G, g, -l / 2, l / 2, zt - .75, zt - .3, .05, fx);
    for (let u = -l / 2 + 3; u < l / 2 - 3; u += 6.5) { naParede(G, g, u, u + 2.6, zt - 1.95, zt - 1.05, .05, ALVO); naParede(G, g, u + .08, u + 2.52, zt - 1.87, zt - 1.13, .08, [70, 92, 110], VIDRO); }
    for (let u = -l / 2 + .15; u < l / 2; u += 12) naParede(G, g, u - .06, u + .06, piso, zt, .1, [110, 114, 118], METAL);      // condutores
  });
  let topo = zt;
  const rv = sorteio(c.cy, c.cx), v = rv(), tipo = v < .22 ? arco : v < .36 && c.a > 600 && forma?.rets.length === 1 ? serra : null;
  if (forma && tipo) {
    const O = new Obra(0, 0, forma.ang, 0);
    forma.rets.forEach((r, n) => { topo = Math.max(topo, tipo(O, r, zt - n * .04, cob, c1)); });
    G.junta(O);
  } else if (forma) {
    const O = new Obra(0, 0, forma.ang, 0);
    forma.rets.forEach((r, n) => {
      const t = telhado(O, r, zt - n * .04, .16, cob, METAL, Math.max(.12, Math.min(.35, c.vao + .1)), false, c1); topo = Math.max(topo, t.zc);
      const alt = (q, s) => [q, t.bm + s * t.meia, t.zc - Math.abs(s) * t.h + .07], luz = [214, 226, 224];
      for (let a = t.a0 + 3.5; n === 0 && a < t.a1 - 3; a += 7) for (const s of [-1, 1]) { const ps = [t.P(...alt(a, s * .85)), t.P(...alt(a + 1.1, s * .85)), t.P(...alt(a + 1.1, s * .2)), t.P(...alt(a, s * .2))], aoLongo = r[1] - r[0] >= r[3] - r[2]; if ((s > 0) === aoLongo) ps.reverse(); O.pol(ps, luz, TINTA); }      // telhas translúcidas
      for (let a = t.a0 + 5; n === 0 && a < t.a1 - 3; a += 9) { const [x, y] = t.P(a, t.bm, 0); O.tronco(x, y, .3, .3, t.zc - .1, t.zc + .25, 8, [160, 164, 166], METAL); O.tronco(x, y, .46, .06, t.zc + .25, t.zc + .62, 8, [206, 210, 212], METAL); }      // exaustores
    });
    G.junta(O);
  } else { laje(G, c.r, zt, cob, c2); }
  if (f && f.l > 5) {
    // escritório à frente (um ou dois pavimentos envidraçados) e portões de enrolar
    const eL = Math.min(9, f.l * .34), e0 = -f.l / 2 + .2, zp = Math.max(c.z0, Math.min(chao(f.x + f.nx, f.y + f.ny), piso + .4)), alto = Math.min(zt - zp - .5, f.l > 16 ? 6.2 : 3.4), prof = f.d > 6 ? 1.6 : .25, cor = PAREDE[rn() * PAREDE.length | 0];
    saliencia(G, f, e0, e0 + eL, zp - .6, zp + alto, 0, prof, cor); saliencia(G, f, e0 - .08, e0 + eL + .08, zp + alto, zp + alto + .3, 0, prof + .08, fx);
    for (let z = zp + .9; z + 1.5 < zp + alto + .1; z += 2.9) { naParede(G, f, e0 + .5, e0 + eL - .5, z - .08, z + 1.48, prof + .03, ALVO); naParede(G, f, e0 + .6, e0 + eL - .6, z, z + 1.4, prof + .06, [58, 82, 100], VIDRO); for (let u = e0 + 1.7; u < e0 + eL - .8; u += 1.15) naParede(G, f, u, u + .06, z, z + 1.4, prof + .08, ALVO); }
    naParede(G, f, e0 + eL - 1.9, e0 + eL - .8, zp, zp + 2.3, prof + .1, PORTA);
    const livre = f.l / 2 - (e0 + eL), np = Math.max(1, Math.min(4, Math.floor((f.l - eL) / 6.5)));
    for (let i = 0; i < np; i++) {
      const um = e0 + eL + (f.l - eL - .4) * (i + .5) / np, w = Math.min(4.4, (f.l - eL) / np - .8); if (w < 2 || livre < 0) continue;
      const zg = Math.max(c.z0, Math.min(chao(f.x + f.ux * um + f.nx, f.y + f.uy * um + f.ny), piso + .4)), h = Math.min(4, zt - zg - .9);
      naParede(G, f, um - w / 2 - .18, um + w / 2 + .18, zg - .4, zg + h + .18, .07, ESCURO); naParede(G, f, um - w / 2, um + w / 2, zg - .4, zg + h, .1, [172, 176, 178], METAL);
      for (let z = zg + .4; z < zg + h - .2; z += .42) naParede(G, f, um - w / 2, um + w / 2, z, z + .05, .12, [126, 130, 134]);
      saliencia(G, f, um - w / 2 - .5, um + w / 2 + .5, zg + h + .35, zg + h + .47, 0, 1.5, fx, METAL);
      if (f.d > 9 && rn() < .45) { const x = f.x + f.ux * um + f.nx * 4.6, y = f.y + f.uy * um + f.ny * 4.6; if (!P.emCasa(x, y, 2) && !P.naPista(x, y, 3.5)) caminhao(T, x, y, Math.atan2(f.ny, f.nx), chao(x, y) + .1, rn); }
    }
    // placa sem nome sobre o escritório
    naParede(G, f, e0 + .6, e0 + eL - .6, zp + alto - .75, zp + alto - .2, prof + .07, fx);
  }
  return topo;
}
function caminhao(G, x, y, a, z, rn) {
  const O = new Obra(x, y, a, z), cab = CARROS[rn() * CARROS.length | 0];
  O.caixa(1.3, 2.9, -1.1, 1.1, .7, 2.5, cab); O.caixa(2.88, 2.93, -.95, .95, 1.65, 2.3, [28, 36, 44], VIDRO); O.caixa(-3.6, 1.1, -1.2, 1.2, 1, 3.3, [224, 224, 218]); O.caixa(-3.6, 2.9, -.55, .55, .55, .9, ESCURO);
  for (const s of [-1, 1]) for (const u of [-2.8, -1.7, 2.1]) { const w = O.par(u, s * 1.05, 1, 0); w.disco(0, .5, .5, .12, [24, 25, 27], TINTA, 10); w.disco(0, .5, .5, -.12, [24, 25, 27], TINTA, 10); w.disco(0, .5, .22, s > 0 ? -.14 : .14, [170, 174, 178], METAL, 8); }
  G.junta(O.frio());
}

export const montaNovos = ({ chao, so }) => function* (k) {
  for (const i of so === undefined ? DADOS.map((_, n) => n) : [so]) {
    const P = parte(i), T = new Obra(0, 0, 0, 0), pisos = new Obra(0, 0, 0, 0); pista = P.naPista;
    let G = new Obra(0, 0, 0, 0);
    const vizinhos = c => P.perto(c.cx, c.cy).filter(o => o !== c && o.x0 < c.x1 + 2 && o.x1 > c.x0 - 2 && o.y0 < c.y1 + 2 && o.y1 > c.y0 - 2).map(o => ({ r: o.r, topo: o.zt }));
    const ctx = { G, T, chao, P, vizinhos };
    let t = performance.now(), n = 0; anotaCasas(P.casas.map(c => c.r));
    const muros = [], ocupado = []; Object.assign(ctx, { muros, ocupado });
    for (const c of P.casas) {
      const rn = sorteio(...c.r[0]), H = c.r.map(p => chao(...p)).sort((a, b) => a - b);
      c.piso = Math.max(c.z0, Math.min(H[H.length >> 1], c.zt - 2.6));
      const forma = formaDe(c, P.naPista), aneis = forma ? forma.aneis : [c.r], f = frente(aneis.reduce((a, b) => Math.abs(area2(b)) > Math.abs(area2(a)) ? b : a), P.ruas);
      const andares = Math.round((c.zt - c.piso) / 3), grande = c.a >= 420 && c.zt - c.piso < 10.5 || c.a >= 1100;
      // o que o drone bate é o contorno do mapa (e é ele que tira o prédio genérico do mesmo lugar)
      const topo = c.id === 16948 ? atacarejoCanoas(G, c.r, chao) : grande ? galpao(c, forma, f, rn, k, ctx) : andares >= 3 && c.a > 190 ? predio(c, forma, f, rn, k, ctx) : casa(c, forma, f, rn, k, ctx);
      k.bateP(c.r, topo);
      const mx = c.r.reduce((s, p) => s + p[0], 0) / c.r.length, my = c.r.reduce((s, p) => s + p[1], 0) / c.r.length;
      if (!dentro(c.r, mx, my)) k.bateP([[mx - .2, my - .2], [mx + .2, my - .2], [mx + .2, my + .2], [mx - .2, my + .2]], -1e9);      // contorno em L: o meio fica fora dele, e é pelo meio que o genérico sai

      // o lote: grama ou piso em volta (a foto do chão aqui é de antes da obra), muro na frente e árvore no fundo
      const fora = (x, y) => P.naPista(x, y, 1.4), m = grande ? 5.5 : 2.6 + rn() * 1.6;
      const O = forma || { co: 1, se: 0, mundo: (u, v) => [u, v] }, U = c.r.map(p => p[0] * O.co + p[1] * O.se), V = c.r.map(p => -p[0] * O.se + p[1] * O.co);
      const u0 = Math.min(...U) - m, u1 = Math.max(...U) + m, v0 = Math.min(...V) - m, v1 = Math.max(...V) + m, lote = [O.mundo(u0, v0), O.mundo(u1, v0), O.mundo(u1, v1), O.mundo(u0, v1)];
      const quintal = grande ? [[146, 144, 137], [132, 130, 126]][n % 2] : [[94, 116, 58], [106, 122, 64], [86, 108, 56], [148, 140, 124], [132, 112, 98]][rn() * 5 | 0];
      yield* patio(pisos, chao, lote, quintal, { mat: grande || quintal[0] > 120 ? PISO : GRAMA, sobe: (grande ? .09 : .05) + (n % 7) * .007, fora, borda: 0 });
      if (f) {
        // entrada da calçada à porta ou ao portão
        const longe = Math.min(f.d, m + 5);
        if (longe > .8 && longe < 14) { const w = grande ? Math.min(f.l, 14) / 2 : 1.3, p = (u, d) => [f.x + f.ux * u + f.nx * d, f.y + f.uy * u + f.ny * d]; yield* patio(pisos, chao, [p(-w, 0), p(w, 0), p(w, longe), p(-w, longe)], grande ? CONC : [164, 158, 146], { sobe: .11 + (n % 7) * .006, fora, borda: 0 }); }
        if (grande && f.d > 8) for (let u = -Math.min(f.l, 20) / 2; u < Math.min(f.l, 20) / 2; u += 2.6) { const x = f.x + f.ux * u + f.nx * (f.d - 2.6), y = f.y + f.uy * u + f.ny * (f.d - 2.6); if (!fora(x, y) && !P.emCasa(x, y, 1)) { const z = chao(x, y) + .2; pisos.pol([[x, y, z], [x + f.ux * .12, y + f.uy * .12, z], [x + f.ux * .12 + f.nx * 2.2, y + f.uy * .12 + f.ny * 2.2, chao(x + f.nx * 2.2, y + f.ny * 2.2) + .2], [x + f.nx * 2.2, y + f.ny * 2.2, chao(x + f.nx * 2.2, y + f.ny * 2.2) + .2]].reverse(), ALVO); } }
      }
      const rx = sorteio(c.cx + 991, c.cy - 577);
      if (grande) yield* patioGalpao(c, f, rx, k, ctx, pisos, lote); else enfeita(c, f, rx, k, ctx);
      // muro do lote: a frente (com vão para entrar) e um dos lados
      if (!grande && rn() < .62) {
        const cor = MUROS[rn() * MUROS.length | 0], grade = rn() < .4, alt = grade ? 1.7 : 1.1 + rn() * .9, livre = (x, y) => !P.emCasa(x, y, .25) && !P.naPista(x, y, 1.5);
        const qt = rx(), tipo = qt < .16 ? 'viva' : qt < .28 ? 'ripa' : null;
        const lados = lote.map((a, j) => [a, lote[(j + 1) % 4]]);
        const dist = ([a, b]) => f ? ((a[0] + b[0]) / 2 - f.x) * f.nx + ((a[1] + b[1]) / 2 - f.y) * f.ny : 0, fr = lados.reduce((a, b) => dist(b) > dist(a) ? b : a), j = lados.indexOf(fr), L = Math.hypot(fr[1][0] - fr[0][0], fr[1][1] - fr[0][1]);
        const em = s => [fr[0][0] + (fr[1][0] - fr[0][0]) * s, fr[0][1] + (fr[1][1] - fr[0][1]) * s], vao = Math.min(.34, 1.7 / L), meio = .5 + (rn() - .5) * .3;
        for (const [a, b] of [[fr[0], em(meio - vao)], [em(meio + vao), fr[1]], lados[(j + 1) % 4]]) { if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .8) continue; const bate = barreira(k, tipo === 'viva' ? .24 : .1); muro(G, chao, a, b, alt, cor, grade, livre, tipo, bate); bate.fecha(); muros.push([a[0], a[1], b[0], b[1], .2]); }
      }
      if (!grande) for (let a = 0, na = rn() * 3.6 | 0; a < na; a++) {
        const [x, y] = O.mundo(u0 + 1 + (u1 - u0 - 2) * rn(), v0 + 1 + (v1 - v0 - 2) * rn());
        if (![0, 1, 2, 3, 4, 5, 6, 7].some(q => P.emCasa(x + Math.cos(q * Math.PI / 4) * 2.2, y + Math.sin(q * Math.PI / 4) * 2.2, .3)) && !P.naPista(x, y, 2.5) && !ocupado.some(([a, b, r]) => Math.hypot(x - a, y - b) < r + 1)) k.arvore(x, y, { altura: 3.4 + rn() * 3.6, cor: [[62, 92, 44], [78, 108, 48], [54, 82, 42], [96, 116, 50]][rn() * 4 | 0], leve: true });
      }
      n++;
      if (n % 40 === 0) { yield; yield* assentando(G, chao, k.bateP); yield; k.poe(G); G = ctx.G = new Obra(0, 0, 0, 0); yield; }      // em pedaços: a obra inteira de uma vez segura o quadro
      if (performance.now() - t > 7) { yield; t = performance.now(); }
    }
    anotaMuros(muros);
    yield* assentando(G, chao, k.bateP); yield; k.poe(G); yield;
    if (T.p.length) { k.poe(T); yield; }
    k.poe(pisos); yield;
  }
  k.acaba();
};
export function* vidaNovos() { return { passo() {} }; }
