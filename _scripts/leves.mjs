// Versão leve das zonas (o que se vê de longe): só paredes, telhados e volumes, na cor certa, num arquivo pequeno por zona.
// Roda o montaX de cada zona com ferramentas de mentira, guarda os polígonos grandes e altos e grava site/dados/leves/<zona>.bin (gzip)
// e o índice site/dados/leves/indice.json, que zonas.js lê (triângulos de cada uma).
//   node _scripts/leves.mjs              todas as zonas com 12 mil triângulos ou mais (as que mudaram)
//   node _scripts/leves.mjs z02 z05      só essas        --tudo refaz mesmo sem mudança
//   node _scripts/leves.mjs --check      não grava; sai com erro se alguma estiver faltando ou velha
// O zonas.mjs já roda este no fim (e no --check): sozinho só para refazer leves sem mexer no zonas.json.
// Janelas: a parede de k.parede leva o mesmo sombreador da completa (vãos vizinhos juntos); na parede de Obra o vidro vira um padrão gravado
// por parede (vão, andar, tamanho e cor medidos nos vidros dela: marcos.js, vMat >= 7). Parede sem vidro na completa fica cega aqui também.
// Pontes, elevados e passarelas ficam de fora: a genérica da malha continua no lugar até a completa montar (com as duas eram dois tabuleiros), e a
// colisão deles só nasce no vidaX. Cobertura baixa que a leve desenha e cuja colisão também só nasce no vidaX leva essa colisão junto (`daVida`).
// Arquivo (gzip): Int32 [cx, cz, y0, polígonos, vértices, estilos, faces, bytes do texto]; por polígono, u8 em planos: nº de vértices, r, g, b, tipo;
// por vértice, int16 em diferença para o anterior (byte alto e baixo separados): x, y, z em 5 cm; e, só nos polígonos com padrão, u e v em 1/256 de vão;
// estilos, 8 bytes cada (r, g, b, largura, altura, vãos, andares); faces de k.parede, int16 idem: ax, az, bx, bz, base, topo, vãos/64, v da base e do topo/256, e u8: tom, estilo, andares, número do primeiro vão (o sorteio de janela e portão é por ele: igual ao da completa); texto: colisão.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

const site = new URL('../site/', import.meta.url);
const bin = n => { let b = readFileSync(new URL('dados/' + n, site)); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); return new Uint8Array(b); };
const nada = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = nada()), apply: () => nada() });
const contexto = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : () => k === 'getImageData' || k === 'createImageData' ? { data: new Uint8ClampedArray(4) } : nada(), set: (t, k, v) => (t[k] = v, true) });
globalThis.window = globalThis;
globalThis.document = { createElement: () => { const c = { width: 0, height: 0 }; c.getContext = () => contexto(); return c; } };

const { MODULOS } = await import(new URL('bairros.js', site));
const { Obra, TINTA, VIDRO } = await import(new URL('marcos.js', site));
const { escava } = await import(new URL('tunel.js', site));
const { assenta } = await import(new URL('assenta.js', site));
const THREE = await import(new URL('vendor/three.min.js', site));
const { ferramentasFachada } = await import(new URL('fachadas.js', site));
const ALVO = 9000;      // triângulos por zona

function planos(b, o, lin, col) { const n = lin * col, a = new Uint16Array(n); for (let l = 0, k = 0; l < lin; l++) for (let c = 0, v = 0; c < col; c++, k++) a[k] = v = (v + ((b[o + k] << 8) | b[o + n + k])) & 65535; return a; }
const Z = planos(bin('relevo.bin'), 0, 1301, 1301); escava(Z, -50);
function chao(x, y) { const c = v => Math.min(1299.999, Math.max(0, (v + 5200) / 8)), a = c(x), b = c(y), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * 1301 + i; return ((Z[k] * (1 - f) + Z[k + 1] * f) * (1 - g) + (Z[k + 1301] * (1 - f) + Z[k + 1302] * f) * g) / 50 - 50; }

// os triângulos da obra voltam a ser polígonos: um leque de mesma cor e mesma face (é como Obra.pol grava; serve também a quem escreve direto em p/n/k)
function poligonos(O) {
  const l = []; let u = null;
  const v = i => [O.p[i * 3], O.p[i * 3 + 1], O.p[i * 3 + 2]], igual = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-3;
  for (let i = 0; i < O.p.length / 3; i += 3) {
    const a = v(i), b = v(i + 1), c = v(i + 2), cor = [O.k[i * 4], O.k[i * 4 + 1], O.k[i * 4 + 2]], m = O.k[i * 4 + 3] & 127, n = [O.n[i * 4], O.n[i * 4 + 1], O.n[i * 4 + 2]];
    if (u && u.m === m && u.cor.join() === cor.join() && u.nn.join() === n.join() && igual(u.w[0], a) && igual(u.w.at(-1), b)) u.w.push(c);
    else l.push(u = { w: [a, b, c], cor, m, nn: n });
  }
  return l;
}

// portão com moldura (a placa de trás aparece 10 cm em volta): vira uma placa só, da cor do portão. Sem isto ficava a moldura e sumia o portão, mais baixo
function portoes(l) {
  return l.filter((p, i) => {
    const m = l[i - 1]; if (!m || p.w.length !== 4 || m.w.length !== 4 || p.nn.some((v, k) => Math.abs(v - m.nn[k]) > .5) || Math.abs(p.nn[1]) > 3) return true;
    const h = p.w.map(q => q[1]), H = m.w.map(q => q[1]), a = Math.max(...h) - Math.min(...h); if (a < 1.8 || a > 3.2 || Math.min(...h) < Math.min(...H) - .01 || Math.max(...h) > Math.max(...H) + .01) return true;
    const perto = p.w.every(q => m.w.some(o => Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < .2)); if (!perto || p.cor.join() === m.cor.join()) return true;
    m.cor = p.cor; return false;
  });
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function medidas(w) {      // normal (Newell), área, maior lado
  let n = [0, 0, 0], lado = 0;
  for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); lado = Math.max(lado, Math.hypot(...sub(a, b))); }
  const l = Math.hypot(...n) || 1; return { n: n.map(v => v / l), area: l / 2, lado };
}
// o que fica: alto o bastante para ser prédio e largo o bastante para aparecer de longe
function fica(p, corte) {
  const top = Math.max(...p.w.map(q => q[1] - chao(q[0], -q[2]))), { n, area, lado } = medidas(p.w);
  if (p.f?.est > 15 && top > .1) return true;                                        // embasamento e as janelas em cima dele vão em panos separados: sem um dos dois fica buraco
  if (top < corte.alto || n[1] < -.7) return false;                                 // rente ao chão, ou virado para baixo
  if (p.m === VIDRO && Math.abs(n[1]) < .3) return true;                            // vidraça grande que sobrou de `janelas`
  if (n[1] > .35) return area >= Math.min(corte.telhado, 2);                        // telhado e laje: tudo o que tiver área (as fatias de um recorte também)
  if (area >= 5 && Math.max(...p.w.map(q => q[1])) - Math.min(...p.w.map(q => q[1])) >= 2 || p.w.length === 3 && area >= 2.5) return true;   // parede de um andar e oitão nunca saem: sem eles fica buraco
  return area >= corte.area && area / lado >= corte.fino;                           // parede: sem moldura, pilar e mureta
}

const mediana = l => l.slice().sort((a, b) => a - b)[l.length >> 1], ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const grupos = (l, tol) => { const s = l.slice().sort((a, b) => a - b), r = []; for (const v of s) { const u = r.at(-1); if (u && v - u.at(-1) < tol) u.push(v); else r.push([v]); } return r.map(g => g.reduce((a, b) => a + b, 0) / g.length); };

// o vidro de cada parede: acha a parede atrás dele e troca os vidros dela por um padrão regular (o passo, o tamanho e a cor medidos); devolve o vidro que fica como geometria
const VITRINE = 8;      // m²: vidraça assim fica como é
function janelas(todos) {
  const cel = new Map(), paredes = [], fica = [];
  for (const p of todos) {
    if (p.m !== TINTA) continue; const { n, area } = medidas(p.w); if (Math.abs(n[1]) > .2 || area < 3) continue;
    const l = Math.hypot(n[0], n[2]), P = { p, n: [n[0] / l, 0, n[2] / l], area, vidros: [] }; P.t = [P.n[2], 0, -P.n[0]]; P.q = p.w.map(q => [ponto(sub(q, p.w[0]), P.t), q[1]]); P.u = [Math.min(...P.q.map(q => q[0])), Math.max(...P.q.map(q => q[0]))]; P.h = [Math.min(...P.q.map(q => q[1])), Math.max(...P.q.map(q => q[1]))];
    if (P.h[1] - P.h[0] < 1.5) continue; paredes.push(P);
    const xs = p.w.map(q => q[0]), zs = p.w.map(q => q[2]);
    for (let i = Math.floor((Math.min(...xs) - 1) / 8); i <= Math.floor((Math.max(...xs) + 1) / 8); i++) for (let j = Math.floor((Math.min(...zs) - 1) / 8); j <= Math.floor((Math.max(...zs) + 1) / 8); j++) { const k = i + ',' + j; (cel.get(k) || cel.set(k, []).get(k)).push(P); }
  }
  for (const g of todos) {
    if (g.m !== VIDRO) continue; const { n, area } = medidas(g.w); if (Math.abs(n[1]) > .3) { fica.push(g); continue; }
    if (area < .3) continue;
    if (area >= VITRINE) { fica.push({ ...g, w: g.w.map(q => q.map((v, i) => v + n[i] * .12)) }); continue; }      // um pouco mais para fora: a posição é arredondada em 5 cm
    const c = [0, 1, 2].map(i => g.w.reduce((a, q) => a + q[i], 0) / g.w.length); let m = null, dm = 1e9; const tras = [];
    for (const P of cel.get(Math.floor(c[0] / 8) + ',' + Math.floor(c[2] / 8)) || []) {
      if (Math.abs(ponto(P.n, n)) < .97) continue; const r = sub(c, P.p.w[0]), d = ponto(r, n), u = ponto(r, P.t);
      if (d < -.06 || d > .8 || u < P.u[0] - .2 || u > P.u[1] + .2 || c[1] < P.h[0] - .2 || c[1] > P.h[1] + .2) continue;
      tras.push(P); const nota = Math.abs(d) - Math.min(.3, P.area * .002); if (nota < dm) { dm = nota; m = [P, u, c[1]]; }
    }
    if (!m) { if (area >= 3) fica.push(g); continue; }
    for (const P of tras) if (P !== m[0] && P.area < 2.2 * area && P.area < m[0].area * .6) P.p.sai = true;      // a chapa do caixilho, atrás do vidro, taparia o padrão
    const us = g.w.map(q => ponto(sub(q, m[0].p.w[0]), m[0].t)), hs = g.w.map(q => q[1]);
    m[0].vidros.push({ u: m[1], h: m[2], w: Math.max(...us) - Math.min(...us), a: Math.max(...hs) - Math.min(...hs), area, cor: g.cor });
  }
  for (const P of paredes) {
    const V = P.vidros; if (!V.length) continue;
    const eixo = (l, tam, folga) => {      // centros parecidos numa grade: primeiro, passo e quantos
      const g = grupos(l, folga); if (g.length < 2) return [g[0], tam * 2, 1];
      const d = g.slice(1).map((v, i) => v - g[i]), m = Math.max(tam * 1.08, mediana(d)), n = Math.max(1, Math.round((g.at(-1) - g[0]) / m)); return [g[0], (g.at(-1) - g[0]) / n, n + 1];
    };
    const w = mediana(V.map(v => v.w)), a = mediana(V.map(v => v.a)), [h0, ph, nh] = eixo(V.map(v => v.h), a, Math.max(.5, a * .6)), linha = grupos(V.map(v => v.h), Math.max(.5, a * .6)).map(h => V.filter(v => Math.abs(v.h - h) < Math.max(.5, a * .6))).sort((x, y) => y.length - x.length)[0];
    const [u0, pu, nu] = eixo((linha || V).map(v => v.u), w, Math.max(.4, w * .5));
    let fu = Math.min(.96, w / pu), fv = Math.min(.96, a / ph); const vidro = V.reduce((s, v) => s + v.area, 0), k = Math.sqrt(Math.min(1.25, Math.max(.2, vidro / (fu * pu * nu * fv * ph * nh)))); fu = Math.min(.96, fu * k); fv = Math.min(.96, fv * k);      // o mesmo tanto de vidro
    const cor = [0, 1, 2].map(i => Math.round(V.reduce((s, v) => s + v.cor[i] * v.area, 0) / vidro));
    P.p.jan = P.q.map(([u, h]) => [(u - u0) / pu + .5, (h - h0) / ph + .5]);
    const cabe = (x, n, f) => x > n + .5 - f / 2 ? n : 255;      // só se limita a conta quando a parede tem lugar para uma janela que não existe
    P.p.estilo = [...cor.map(v => Math.round(v / 6) * 6), Math.round(fu * 32) * 8 - 1, Math.round(fv * 32) * 8 - 1, cabe(Math.max(...P.p.jan.map(q => q[0])), nu, fu), cabe(Math.max(...P.p.jan.map(q => q[1])), nh, fv), 0].map(v => Math.min(255, Math.max(0, v)));
  }
  return fica;
}

// até 240 estilos por zona: os mais raros vão para o mais parecido
function tabela(l) {
  const c = new Map(); for (const p of l) if (p.estilo) { const k = p.estilo.join(); c.set(k, (c.get(k) || 0) + 1); }
  const t = [...c].sort((a, b) => b[1] - a[1]).map(([k]) => k.split(',').map(Number)), T = t.slice(0, 240), perto = e => { let m = 0, d = 1e18; T.forEach((q, i) => { const s = q.reduce((n, v, j) => n + (v - e[j]) ** 2 * (j > 4 ? 40 : 1), 0); if (s < d) { d = s; m = i; } }); return m; };
  const indice = new Map(t.map(e => [e.join(), perto(e)])); return { T, qual: p => indice.get(p.estilo.join()), sobra: Math.max(0, t.length - 240) };
}

// faces de k.parede: a faixa lisa de baixo se junta à de janelas, e os vãos vizinhos iguais viram uma face só (a janela enterrada ou atrás do vizinho não aparece)
function juntaFaces(F) {
  const perto = (a, b, t) => Math.abs(a - b) < t, de = new Map(), ch = (x, z) => Math.round(x * 5) + ',' + Math.round(z * 5), saida = [];
  // parede solta feita com um triângulo fino (Z18): os dois lados de dentro nunca aparecem
  const sai = new Set(), por = new Map(); for (const f of F) { const k = ch(f.ax, f.az); (por.get(k) || por.set(k, []).get(k)).push(f); }
  for (const f of F) for (const g of por.get(ch(f.bx, f.bz)) || []) if (g.lisa) for (const h of por.get(ch(g.bx, g.bz)) || []) if (h.lisa && ch(h.bx, h.bz) === ch(f.ax, f.az)) {
    const L = Math.hypot(f.bx - f.ax, f.bz - f.az); if (L > 1.2 && Math.abs((f.bx - f.ax) * (g.bz - f.az) - (f.bz - f.az) * (g.bx - f.ax)) / L < .6) { sai.add(g); sai.add(h); }
  }
  F = F.filter(f => !sai.has(f));
  const cols = new Map(); for (const f of F) { const k = ch(f.ax, f.az) + '/' + ch(f.bx, f.bz); (cols.get(k) || cols.set(k, []).get(k)).push(f); }
  const l = [];
  for (const c of cols.values()) {
    c.sort((a, b) => a.zb - b.zb);
    for (const f of c) {
      const u = l.at(-1);
      if (u && c.includes(u) === false && u.col !== c || !u || !u.lisa || u.col !== c || f.lisa || u.est > 15 || !perto(u.zt, f.zb, .02) || u.tom !== f.tom) { const n = { ...f, col: c }; if (!n.lisa) n.ini = n.zb; l.push(n); continue; }
      const zb = u.zb; Object.assign(u, f, { zb, ini: f.zb });
    }
  }
  for (const f of l) if (!f.lisa) { const k = Math.round((f.ini - f.pf) / f.hf); if (k > 0) { f.pf += k * f.hf; f.an -= k; f.est &= 7; } }      // andares encobertos: a conta começa no primeiro que aparece
  for (const f of l) { const k = ch(f.ax, f.az); (de.get(k) || de.set(k, []).get(k)).push(f); }
  const feito = new Set(), chega = new Set(l.map(f => ch(f.bx, f.bz)));
  const segue = f => (de.get(ch(f.bx, f.bz)) || []).find(g => {
    if (feito.has(g) || g.lisa !== f.lisa || g.tom !== f.tom || g.est !== f.est || !perto(g.zt, f.zt, .12)) return false;
    const a = Math.hypot(f.bx - f.ax, f.bz - f.az), b = Math.hypot(g.bx - g.ax, g.bz - g.az); if (((f.bx - f.ax) * (g.bx - g.ax) + (f.bz - f.az) * (g.bz - g.az)) / (a * b) < .9995) return false;
    if (f.lisa && f.est < 16) return true; if (f.est > 15 && g.vao !== f.vao + f.nb) return false; const d = (g.pf - f.pf) / f.hf; return perto(g.hf, f.hf, f.hf * .03) && perto(d, f.est > 15 ? 0 : Math.round(d), .06);      // embasamento: só junta com o piso na mesma altura e os vãos em sequência, para o sorteio ser o da completa
  });
  const corre = f0 => { const f = { ...f0 }; feito.add(f0); for (let g; g = segue(f);) { feito.add(g); f.bx = g.bx; f.bz = g.bz; f.zb = Math.min(f.zb, g.zb); f.nb += g.nb; if (!f.lisa && g.pf < f.pf - .1) { f.an = Math.max(f.an, g.an); f.pf = g.pf; } } saida.push(f); };
  for (const f of l) if (!feito.has(f) && !chega.has(ch(f.ax, f.az))) corre(f);
  for (const f of l) if (!feito.has(f)) corre(f);
  return saida;
}

// superfícies coladas (muro de arrimo a 2 cm da parede, laje sob laje): com a posição em 5 cm as duas caem no mesmo plano e cintilam de longe.
// A da frente vai para 12 cm à frente da de trás, na ordem em que a completa as empilha; a toda escondida atrás de outra sai do arquivo.
const FOLGA = .12;
function descola(l) {
  const G = l.map((p, i) => { const { n, area } = medidas(p.w); return { p, i, n, area, off: 0, cor: p.f ? 'f' + p.f.tom + '/' + p.f.est + '/' + p.f.an : p.cor.join() + '/' + (p.estilo || p.m) }; }).filter(g => g.area >= .3).sort((a, b) => b.area - a.area || a.i - b.i), cel = new Map(), sai = new Set(), pares = [];
  const area2 = P => { let s = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; }); return s / 2; }, lado = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const corta = (P, a, b) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], s = lado(a, b, p), t = lado(a, b, q), k = s / (s - t), r = s >= 0 ? [p] : []; if (s * t < 0) r.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); return r; });
  for (const g of G) {
    const xs = g.p.w.map(q => q[0]), zs = g.p.w.map(q => q[2]), viz = new Set(), ks = [];
    for (let i = Math.floor((Math.min(...xs) - .2) / 8); i <= Math.floor((Math.max(...xs) + .2) / 8); i++) for (let j = Math.floor((Math.min(...zs) - .2) / 8); j <= Math.floor((Math.max(...zs) + .2) / 8); j++) { const k = i + ',' + j; ks.push(k); for (const a of cel.get(k) || []) viz.add(a); }
    for (const a of [...viz].sort((a, b) => a.i - b.i)) {
      if (a.cor === g.cor || ponto(a.n, g.n) < .998) continue;
      const D = g.p.w.map(q => ponto(sub(q, a.p.w[0]), a.n)), d = D.reduce((s, v) => s + v, 0) / D.length; if (Math.max(...D) - Math.min(...D) > .06 || Math.abs(d) > FOLGA - .02) continue;
      const r = Math.abs(a.n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = ponto(r, a.n), u0 = r.map((v, i) => v - a.n[i] * c), m = Math.hypot(...u0), u = u0.map(v => v / m), v = [a.n[1] * u[2] - a.n[2] * u[1], a.n[2] * u[0] - a.n[0] * u[2], a.n[0] * u[1] - a.n[1] * u[0]];
      const plano = w => { const P = w.map(q => [ponto(q, u), ponto(q, v)]); return area2(P) < 0 ? P.reverse() : P; }, A = plano(a.p.w), convexa = A.every((q, i) => lado(q, A[(i + 1) % A.length], A[(i + 2) % A.length]) > -1e-3);
      let P = plano(g.p.w); const cobre = Q => { let r = P; for (let i = 0; i < Q.length && r.length; i++) r = corta(r, Q[i], Q[(i + 1) % Q.length]); return r.length > 2 ? Math.abs(area2(r)) : 0; };
      const s = convexa ? cobre(A) : A.slice(2).reduce((t, q, i) => { const T = [A[0], A[i + 1], q]; return t + (area2(T) > 0 ? cobre(T) : 0); }, 0); if (s < .2) continue;
      if (d < -.004 && convexa && s > g.area * .98 && !(g.p.f?.est > 15)) { sai.add(g.p); break; }
      pares.push(d < -.004 ? [g, a, -d] : [a, g, d]);      // [de trás, da frente, distância]
    }
    if (sai.has(g.p)) continue; for (const k of ks) (cel.get(k) || cel.set(k, []).get(k)).push(g);
  }
  for (let v = 0, mexeu = true; mexeu && v < 6; v++) { mexeu = false; for (const [t, f, d] of pares) { const o = Math.min(.45, t.off + FOLGA - d); if (!sai.has(t.p) && o > f.off + .001) { f.off = o; mexeu = true; } } }
  let moveu = 0; for (const g of G) if (g.off && !sai.has(g.p)) { moveu++; const e = g.n.map(v => v * g.off), f = g.p.f; if (f) { f.ax += e[0]; f.bx += e[0]; f.az += e[2]; f.bz += e[2]; } else g.p.w = g.p.w.map(q => q.map((v, i) => v + e[i])); }
  return [l.filter(p => !sai.has(p)), moveu, sai.size];
}

const drena = r => { if (typeof r?.next !== 'function') return r; for (;;) { const v = r.next(); if (v.done) return v.value; } };
const sha = (...b) => { const h = createHash('sha1'); for (const x of b) h.update(x).update('|'); return h.digest('hex').slice(0, 16); };
const familia = (n, v = new Map()) => { if (v.has(n)) return v; const b = readFileSync(new URL(n, site), 'utf8').replace(/\r\n/g, '\n'); v.set(n, b); for (const m of b.matchAll(/(?:from|import)\s*\(?\s*['"]\.\/([^'"]+)['"]/g)) familia(m[1], v); return v; };
const pontesMalha = JSON.parse(readFileSync(new URL('dados/malha/indice.json', site), 'utf8')).pontes.filter(p => p.d), comum = sha(readFileSync(new URL(import.meta.url), 'utf8').replace(/\r\n/g, '\n'), bin('relevo.bin'), JSON.stringify(pontesMalha));

const zonas = JSON.parse(readFileSync(new URL('dados/zonas.json', site), 'utf8')).z;
const args = process.argv.slice(2), pedidas = args.filter(a => !a.startsWith('--')), check = args.includes('--check'), tudo = args.includes('--tudo');
const pasta = new URL('dados/leves/', site), arqIndice = new URL('indice.json', pasta);
let indice = {}; try { indice = JSON.parse(readFileSync(arqIndice, 'utf8')); } catch {}
if (!check) mkdirSync(pasta, { recursive: true });
const validas = zonas.filter(z => z.t >= 12000);
let velhas = 0;
const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const meio = w => { const c = [0, 1, 2].map(i => w.reduce((a, q) => a + q[i], 0) / w.length); return [c[0], -c[2], c[1]]; };      // x, y, altura
const cobre = (regs, w) => { const [x, y, z] = meio(w); return regs.find(q => q.zt > z - 1.6 && dentro(q.r, x, y)); };      // contorno que segura esta superfície
// dentro do corredor de uma ponte da malha (eixo e meia largura, com 1,5 m de folga)
const naPonte = (w, p) => w.every(([x, , z]) => { for (let i = 0; i + 3 < p.p.length; i += 2) { const [ax, ay, bx, by] = p.p.slice(i, i + 4), dx = bx - ax, dy = by - ay, t = ((x - ax) * dx + (-z - ay) * dy) / (dx * dx + dy * dy); if (t > -.02 && t < 1.02 && Math.hypot(x - ax - dx * t, -z - ay - dy * t) < p.w / 2 + 1.5) return true; } return false; });
for (const z of validas) {
  if (pedidas.length && !pedidas.includes(z.id)) continue;
  const chave = z.m, id = z.id, hash = sha(comum, chave, String(z.so ?? 0), ...[...familia(chave + '.js'), ...familia('marcos.js'), ...familia('tunel.js'), ...familia('fachadas.js')].map(([n, b]) => n + b));
  if (!tudo && indice[id]?.h === hash && existsSync(new URL(id + '.bin', pasta))) continue;
  if (check) { console.log(id, 'DESATUALIZADA'); velhas++; continue; }
  const t0 = Date.now(), [nome, importa] = MODULOS[chave], mod = await importa(), colisao = [], firmes = [], vidas = []; let obras = [];
  const reg = (r, zt, zb) => { if (zt > -1e8) firmes.push({ r, zt, zb }); if (zt > -1e8) colisao.push([Math.round(zt * 10), zb === undefined ? null : Math.round(zb * 10), ...r.flatMap(q => [Math.round(q[0] * 10), Math.round(q[1] * 10)])]); };
  const cena = new THREE.Group(), k = {
    obra: (x, y, ang, zx = 0, zy = 0) => { const O = new Obra(x, y, ang, 0), [a, b] = O.mundo(zx, zy); O.z0 = chao(a, b); return O; }, poe: O => (assenta(O, chao, reg), obras.push(O), O),
    bate: (O, x0, x1, y0, y1, z) => reg([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => O.mundo(...q)), O.z0 + z), bateP: reg, troca() {}, solta() {}, placas: [], cena, ...ferramentasFachada(cena, chao),
  };
  drena(mod['monta' + nome]({ chao, so: z.so })(k));
  // colisão que só nasce na vida: diz quais obras são ponte (tabuleiro com vão embaixo) e completa a das coberturas
  const topo = (x, y) => firmes.concat(vidas).reduce((t, f) => f.zt > t && dentro(f.r, x, y) ? f.zt : t, -1e9);
  drena(mod['vida' + nome]({ chao, so: z.so, cena: new THREE.Group(), remendo: m => m, registra: (r, zt, zb) => { if (zt > -1e8) vidas.push({ r: r.map(q => [q[0], q[1]]), zt, zb }); return {}; }, topoPredio: topo, toque: false }));
  const doca = pontesMalha.filter(p => p.d === chave);
  obras = obras.filter(O => {
    let vao = 0, tot = 0, firme = 0; for (const p of poligonos(O)) { const { n, area } = medidas(p.w); if (n[1] < .35 || area < 1) continue; const [x, y, h] = meio(p.w); if (h - chao(x, y) < 1) continue; tot += area; if (cobre(firmes, p.w)) firme += area; else if (cobre(vidas, p.w)?.zb !== undefined) vao += area; }
    if (vao < 60 || firme > tot * .05) return true;      // prédio com marquise vazada continua: quase tudo nele tem colisão da monta
    console.log(id, 'ponte fora da leve:', Math.round(vao), 'de', Math.round(tot), 'm2 com vão embaixo, em', meio(poligonos(O).flatMap(p => p.w)).map(Math.round).join()); return false;
  });
  // o que a zona não quer na leve (patamar com escada: o corte deixaria uma tira de laje solta): peça toda dentro do trecho e afastada da parede
  const fora = mod.semLeve?.() || [], solta = p => fora.some(([w, u0, u1, z]) => { let d = 0; for (const q of p.w) { const x = q[0] - w.x, y = -q[2] - w.y, u = x * w.ux + y * w.uy, e = x * w.uy - y * w.ux; if (u < u0 - .15 || u > u1 + .15 || q[1] > z || e < -.1 || e > 1.5) return false; d = Math.max(d, e); } return d > .13; });
  let todos = obras.flatMap(O => portoes(poligonos(O).filter(p => !solta(p)))); if (doca.length) { const n = todos.length; todos = todos.filter(p => !doca.some(q => naPonte(p.w, q))); if (todos.length < n) console.log(id, 'no corredor de ponte da malha:', n - todos.length, 'polígonos fora'); }
  // paredes de k.parede (fachadas.js): quatro vértices por face (a e b embaixo, b e a em cima)
  let outros = 0, faces = [];
  cena.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, inf = g.attributes.aInf;
    if (!inf) { outros += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : g.instanceCount > 0 && g.instanceCount < 1e9 ? g.instanceCount : 1); return; }
    const a = g.attributes.position.array, U = g.attributes.aUV.array;
    for (let i = 0; i + 3 < inf.count; i += 4) {
      const [ax, zb, az] = a.slice(i * 3, i * 3 + 3), [bx, , bz] = a.slice(i * 3 + 3, i * 3 + 6), zt = a[i * 3 + 7], v0 = U[i * 2 + 1], v1 = U[i * 2 + 5], hf = (zt - zb) / (v1 - v0), an = inf.array[i * 4 + 3];
      faces.push({ ax, az, bx, bz, zb, zt, hf, pf: zb - v0 * hf, nb: U[i * 2 + 2] - U[i * 2], vao: U[i * 2], est: inf.array[i * 4 + 1], tom: inf.array[i * 4 + 2], an, lisa: !an });
    }
  });
  const nf = faces.length, tris = l => l.reduce((n, p) => n + p.w.length - 2, 0); faces = juntaFaces(faces);
  const vidraca = janelas(todos); todos = todos.filter(p => p.m !== VIDRO && !p.sai).concat(vidraca);
  // aperta o filtro até caber no alvo
  const comoPol = f => ({ f, m: TINTA, w: [[f.ax, f.zb, f.az], [f.bx, f.zb, f.bz], [f.bx, f.zt, f.bz], [f.ax, f.zt, f.az]] }); todos = todos.concat(faces.map(comoPol));
  let corte = { alto: 2.3, area: 3, fino: .7, telhado: .8 }, l = todos.filter(p => fica(p, corte));
  while (tris(l) > ALVO && corte.area < 16) { corte = { alto: corte.alto, area: corte.area * 1.2, fino: corte.fino * 1.05, telhado: corte.telhado * 1.25 }; l = todos.filter(p => fica(p, corte)); }
  let moveu, tapadas; [l, moveu, tapadas] = descola(l);
  // cobertura à mostra sem colisão da monta: leva a da vida
  const daVida = new Set(); for (const p of l) if (!p.f && medidas(p.w).n[1] > .35 && !cobre(firmes, p.w)) { const q = cobre(vidas, p.w); if (q) daVida.add(q); }
  for (const q of daVida) reg(q.r, q.zt, q.zb);

  const xs = l.flatMap(p => p.w.map(q => q[0])), zs = l.flatMap(p => p.w.map(q => q[2])), ys = l.flatMap(p => p.w.map(q => q[1]));
  const cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2), cz = Math.round((Math.min(...zs) + Math.max(...zs)) / 2), y0 = Math.floor(Math.min(...ys));
  const pol = l.filter(p => !p.f), par = l.filter(p => p.f).map(p => p.f), { T, qual, sobra } = tabela(pol);
  const i16 = v => { const r = Math.round(v); if (r < -32768 || r > 32767) throw new Error(id + ': fora de int16: ' + v); return r; }, x5 = v => i16((v - cx) * 20), y5 = v => i16((v - y0) * 20), z5 = v => i16((v - cz) * 20);
  // cada coluna em diferença para o anterior, byte alto e baixo separados: comprime bem melhor
  const plano = col => { const n = col.length, b = Buffer.alloc(n * 2); let a = 0; col.forEach((v, i) => { const d = (v - a) & 65535; a = v; b[i] = d >> 8; b[n + i] = d & 255; }); return b; };
  const verts = pol.flatMap(p => p.w), jan = pol.filter(p => p.estilo).flatMap(p => p.jan), grampo = v => Math.max(-32768, Math.min(32767, Math.round(v * 256)));
  for (const p of pol) if (!p.estilo && p.m > 6) throw new Error(id + ': material ' + p.m + ' não cabe no formato (acima de 6 é fachada com desenho)');
  const texto = Buffer.from(JSON.stringify(colisao)), nv = verts.length;
  const partes = [Buffer.from(new Int32Array([cx, cz, y0, pol.length, nv, T.length, par.length, texto.length]).buffer),
    Buffer.from(pol.map(p => p.w.length)), ...[0, 1, 2].map(i => Buffer.from(pol.map(p => p.cor[i]))), Buffer.from(pol.map(p => p.estilo ? 7 + qual(p) : p.m)),
    plano(verts.map(q => x5(q[0]))), plano(verts.map(q => y5(q[1]))), plano(verts.map(q => z5(q[2]))), plano(jan.map(q => grampo(q[0]))), plano(jan.map(q => grampo(q[1]))), Buffer.from(T.flat())];
  const v = (f, z) => (z - f.pf) / f.hf, colunas = [f => x5(f.ax), f => z5(f.az), f => x5(f.bx), f => z5(f.bz), f => y5(f.zb), f => y5(f.zt), f => Math.max(1, i16(f.nb * 64)), f => i16(v(f, f.zb) * 256), f => i16(v(f, f.zt) * 256)];
  for (const c of colunas) partes.push(plano(par.map(c)));
  partes.push(Buffer.from(par.map(f => f.tom)), Buffer.from(par.map(f => f.est)), Buffer.from(par.map(f => f.an)), Buffer.from(par.map(f => f.vao & 255)), texto);
  const cru = Buffer.concat(partes), gz = gzipSync(cru, { level: 9 }), nt = tris(l);
  writeFileSync(new URL(id + '.bin', pasta), gz);
  const cheio = obras.reduce((n, O) => n + O.p.length / 9, 0) + nf * 2;
  indice[id] = { h: hash, t: nt, b: gz.length };
  console.log(id.padEnd(15), 'tri', Math.round(cheio), '->', nt, '| paredes com padrão', pol.filter(p => p.estilo).length, 'cegas', pol.filter(p => !p.estilo && p.m === TINTA && Math.abs(medidas(p.w).n[1]) < .2).length, 'vidraças', vidraca.length, 'estilos', T.length, sobra ? '(+' + sobra + ')' : '', '| faces', nf, '->', par.length, '| vértices', nv + par.length * 4, '| cru', cru.length, 'gzip', gz.length, '| colisão', colisao.length, '(da vida', daVida.size + ')', '| corte área', corte.area.toFixed(1), '| descoladas', moveu, 'tapadas', tapadas, '|', Date.now() - t0, 'ms');
}
if (check) { console.log(velhas ? `${velhas} leve(s) desatualizada(s): rode node _scripts/leves.mjs` : 'leves em dia'); process.exit(velhas ? 1 : 0); }
writeFileSync(arqIndice, JSON.stringify(Object.fromEntries(validas.filter(z => indice[z.id]).map(z => [z.id, indice[z.id]]))));
