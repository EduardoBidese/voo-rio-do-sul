// O miúdo dos loteamentos novos (usado por novos.js): quintais (piscina, edícula, horta, varal, guarda-sol, cama elástica, casinha,
// paiol), lixeira e canteiros na frente, telhados e pátios dos galpões. Tudo ilustrativo, sorteado pela posição de cada prédio, e só
// onde cabe: fora de casa (a sua e a dos vizinhos), fora da pista e sem um objeto em cima do outro.
import { TINTA, VIDRO, METAL, PISO } from './marcos.js';
import { patio } from './patio.js';
import { carro } from './centro.js';

const MADEIRA = [[150, 110, 72], [128, 92, 62], [168, 132, 90]], ALVO = [232, 230, 222], CONC = [150, 147, 139], ESCURO = [52, 56, 60];
const PANOS = [[226, 228, 230], [180, 60, 56], [62, 110, 170], [230, 196, 80], [96, 150, 100], [208, 140, 170]];
const qualquer = (l, rn) => l[rn() * l.length | 0];
const ret = (x, y, ux, uy, a, b) => [[x - ux * a + uy * b, y - uy * a - ux * b], [x + ux * a + uy * b, y + uy * a - ux * b], [x + ux * a - uy * b, y + uy * a + ux * b], [x - ux * a - uy * b, y - uy * a + ux * b]];

// há lugar para um círculo de raio r? devolve [cota do ponto mais baixo, do mais alto] ou null
function cabe(ctx, x, y, r, degrau = .7) {
  const { P, chao, ocupado } = ctx;
  if (P.naPista(x, y, r + .7) || ocupado.some(([a, b, s]) => Math.hypot(x - a, y - b) < r + s)) return null;
  let lo = 1e9, hi = -1e9;
  for (let i = -1; i < 8; i++) {
    const a = i * Math.PI / 4, px = i < 0 ? x : x + Math.cos(a) * r, py = i < 0 ? y : y + Math.sin(a) * r;
    if (P.emCasa(px, py, .45)) return null;
    const z = chao(px, py); lo = Math.min(lo, z); hi = Math.max(hi, z);
  }
  return hi - lo > degrau ? null : [lo, hi];
}
// um lugar livre atrás ou ao lado da construção (lado: direção (dx, dy) em que se procura, a partir do meio dela)
function vaga(c, ctx, r, dx, dy, rn, degrau) {
  const fundo = Math.max(...c.r.map(p => (p[0] - c.cx) * dx + (p[1] - c.cy) * dy)), meio = (rn() - .5) * 5;
  for (const [d, t] of [[.7, meio], [.7, -meio], [1.8, meio], [.7, 3.5], [.7, -3.5], [3.2, 0]]) {
    const x = c.cx + dx * (fundo + r + d) - dy * t, y = c.cy + dy * (fundo + r + d) + dx * t, z = cabe(ctx, x, y, r, degrau);
    if (z) { ctx.ocupado.push([x, y, r]); return { x, y, z0: z[0], z1: z[1] }; }
  }
  return null;
}

// colisão dos muros e cercas: um contorno fino a cada até três trechos seguidos na mesma cota (um por trecho pesaria à toa)
export function barreira(k, meia) {
  let c = null;
  const fecha = () => {
    if (!c) return; const [ax, ay] = c.a, [bx, by] = c.b, l = Math.hypot(bx - ax, by - ay) || 1, px = -(by - ay) / l * meia, py = (bx - ax) / l * meia;
    k.bateP([[ax - px, ay - py], [bx - px, by - py], [bx + px, by + py], [ax + px, ay + py]], c.z); c = null;
  };
  return {
    fecha,
    poe(a, b, z) {
      k.muro?.(a, b);      // só a conferência (_scripts/novos_check.cjs) escuta
      if (c && (c.n >= 3 || Math.hypot(a[0] - c.b[0], a[1] - c.b[1]) > .05 || Math.abs(z - c.z) > .35)) fecha();
      if (!c) c = { a, b, z, n: 1 }; else { c.b = b; c.z = Math.max(c.z, z); c.n++; }
    },
  };
}

// prisma de duas águas sobre um retângulo alinhado a (ux, uy): paredes, oitões e telhado
function chale(G, x, y, ux, uy, a, b, z0, z1, h, parede, cob, mat) {
  const q = ret(x, y, ux, uy, a, b), e = ret(x, y, ux, uy, a + .25, b + .3), m = (p, s) => [(p[0] + s[0]) / 2, (p[1] + s[1]) / 2];
  G.prisma(q, z0, z1, parede);
  const c0 = m(e[0], e[3]), c1 = m(e[1], e[2]), z = z1 - .12;
  G.pol([[...e[0], z], [...e[1], z], [...c1, z1 + h], [...c0, z1 + h]], cob, mat); G.pol([[...e[2], z], [...e[3], z], [...c0, z1 + h], [...c1, z1 + h]], cob, mat);
  G.pol([[...q[1], z1], [...q[2], z1], [...m(q[1], q[2]), z1 + h - .1]], parede); G.pol([[...q[3], z1], [...q[0], z1], [...m(q[3], q[0]), z1 + h - .1]], parede);
}

const piscina = (G, v, u, rn) => {
  const { x, y, z0, z1 } = v, a = 1.6 + rn() * .7, b = 1 + rn() * .35, t = z1 + .16;
  G.prisma(ret(x, y, ...u, a + .45, b + .45), z0 - .25, t, [206, 198, 180], PISO);
  G.pol(ret(x, y, ...u, a, b).map(p => [...p, t + .015]), [72, 176, 206]);
  G.pol(ret(x + u[0] * (a - .45), y + u[1] * (a - .45), ...u, .4, b - .1).map(p => [...p, t + .025]), [132, 210, 228]);
  for (const s of [-.22, .22]) { const px = x - u[0] * a + u[1] * s, py = y - u[1] * a - u[0] * s; G.prisma(ret(px, py, ...u, .03, .03), t, t + .65, [198, 204, 208], METAL); }
};
const edicula = (G, v, u, rn, k) => {
  const { x, y, z0, z1 } = v, cor = qualquer([[214, 196, 160], [226, 222, 210], [184, 120, 92]], rn), t = z1 + 2.35, q = ret(x, y, ...u, 1.6, 1.25);
  chale(G, x, y, ...u, 1.6, 1.25, z0 - .25, t, .55, cor, [160, 86, 60], 2);
  const n = [u[1], -u[0]], face = (a, b, za, zb, c, m) => G.pol([[x + u[0] * a + n[0] * 1.27, y + u[1] * a + n[1] * 1.27, za], [x + u[0] * b + n[0] * 1.27, y + u[1] * b + n[1] * 1.27, za], [x + u[0] * b + n[0] * 1.27, y + u[1] * b + n[1] * 1.27, zb], [x + u[0] * a + n[0] * 1.27, y + u[1] * a + n[1] * 1.27, zb]], c, m);
  face(-1.25, -.35, z1, z1 + 2.05, [96, 70, 48]); face(.15, 1.3, z1 + .95, z1 + 1.95, [62, 82, 96], TINTA);
  G.prisma(ret(x + u[0] * 1.15, y + u[1] * 1.15, ...u, .28, .28), t, t + 1.35, [168, 100, 78]); G.prisma(ret(x + u[0] * 1.15, y + u[1] * 1.15, ...u, .36, .36), t + 1.35, t + 1.48, CONC);
  k.bateP(q, t + .55);
};
const horta = (G, v, u, rn, chao) => {
  const { x, y } = v;
  for (let i = -2; i <= 2; i++) {
    const cx = x - u[1] * i * .62, cy = y + u[0] * i * .62, z = chao(cx, cy), folha = qualquer([[78, 132, 52], [112, 156, 60], [62, 104, 56], [142, 92, 70]], rn);
    G.prisma(ret(cx, cy, ...u, 1.35, .22), z - .2, z + .16, [116, 84, 58]);
    for (let s = -1.1; s <= 1.1; s += .44) G.tronco(cx + u[0] * s, cy + u[1] * s, .15, .03, z + .15, z + .34 + rn() * .12, 5, folha);
  }
};
const varal = (G, v, u, rn) => {
  const { x, y, z0, z1 } = v, t = z1 + 1.85;
  for (const s of [-1.8, 1.8]) G.prisma(ret(x + u[0] * s, y + u[1] * s, ...u, .05, .05), z0 - .2, t + .08, [120, 122, 126], METAL);
  G.pol([[x - u[0] * 1.8, y - u[1] * 1.8, t], [x + u[0] * 1.8, y + u[1] * 1.8, t], [x + u[0] * 1.8, y + u[1] * 1.8, t + .025], [x - u[0] * 1.8, y - u[1] * 1.8, t + .025]], ESCURO);
  for (let s = -1.6; s < 1.4;) { const w = .3 + rn() * .5, h = .4 + rn() * .6; G.pol([[x + u[0] * s, y + u[1] * s, t - h], [x + u[0] * (s + w), y + u[1] * (s + w), t - h], [x + u[0] * (s + w), y + u[1] * (s + w), t], [x + u[0] * s, y + u[1] * s, t]], qualquer(PANOS, rn)); s += w + .1 + rn() * .25; }
};
const guardaSol = (G, v, u, rn) => {
  const { x, y, z0, z1 } = v, cor = qualquer(PANOS, rn);
  G.tronco(x, y, .05, .05, z0, z1 + 2.2, 6, [190, 192, 196], METAL); G.tronco(x, y, 1.15, .06, z1 + 1.95, z1 + 2.4, 8, cor); G.tronco(x, y, .55, .55, z1 + .68, z1 + .74, 8, ALVO);
  for (const s of [-.9, .9]) G.prisma(ret(x + u[0] * s, y + u[1] * s, ...u, .2, .2), z0 - .1, z1 + .46, [224, 224, 218]);
};
const elastica = (G, v) => {
  const { x, y, z0, z1 } = v;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; G.tronco(x + Math.cos(a) * 1.3, y + Math.sin(a) * 1.3, .04, .04, z0 - .1, z1 + 1.8, 5, [110, 116, 124], METAL); }
  G.tronco(x, y, 1.4, 1.4, z1 + .68, z1 + .8, 12, [44, 92, 170]); G.tronco(x, y, 1.1, 1.1, z1 + .8, z1 + .815, 12, [40, 42, 46]); G.tronco(x, y, 1.4, 1.4, z1 + 1.72, z1 + 1.8, 12, [60, 64, 72]);
};
const casinha = (G, v, u, rn) => chale(G, v.x, v.y, ...u, .5, .38, v.z0 - .1, v.z1 + .55, .32, qualquer(MADEIRA, rn), qualquer([[160, 70, 58], [72, 100, 130], [90, 92, 96]], rn), TINTA);
const paiol = (G, v, u, rn, k) => {
  const { x, y, z0, z1 } = v, cor = qualquer(MADEIRA, rn), t = z1 + 2.5;
  chale(G, x, y, ...u, 2, 1.5, z0 - .25, t, .85, cor, qualquer([[150, 154, 156], [132, 82, 66], [160, 90, 62]], rn), METAL);
  const n = [u[1], -u[0]];
  for (let s = -1.7; s <= 1.71; s += .425) { const px = x + u[0] * s + n[0] * 1.52, py = y + u[1] * s + n[1] * 1.52; G.pol([[px - u[0] * .02, py - u[1] * .02, z1], [px + u[0] * .02, py + u[1] * .02, z1], [px + u[0] * .02, py + u[1] * .02, t], [px - u[0] * .02, py - u[1] * .02, t]], cor.map(c => c * .65)); }
  G.prisma(ret(x + n[0] * 1.52, y + n[1] * 1.52, ...u, .75, .03), z1, z1 + 2, cor.map(c => c * .5));
  k.bateP(ret(x, y, ...u, 2, 1.5), t + .85);
};

/** quintal e frente de uma casa: até duas coisas atrás, lixeira e canteiros na frente */
export function quintal(c, f, rn, k, ctx) {
  const { G, chao, P } = ctx, dx = f ? -f.nx : 0, dy = f ? -f.ny : 1, u = [-dy, dx];
  const rural = new Set([...P.perto(c.cx - 14, c.cy), ...P.perto(c.cx + 14, c.cy), ...P.perto(c.cx, c.cy - 14), ...P.perto(c.cx, c.cy + 14)]).size < 4;
  let n = rn() < .25 ? 2 : rn() < .6 ? 1 : 0;
  if (rural && rn() < .3) { const v = vaga(c, ctx, 2.6, dx, dy, rn, 1.1); if (v) paiol(G, v, u, rn, k); }
  for (let tent = 0; tent < 5 && n > 0; tent++) {
    const q = rn(), [faz, r, degrau] = q < .15 ? [piscina, 2.7, .45] : q < .33 ? [edicula, 2.1, .7] : q < .47 ? [horta, 1.8, .6] : q < .66 ? [varal, 1.9, .6] : q < .78 ? [guardaSol, 1.4, .5] : q < .87 ? [elastica, 1.6, .4] : [casinha, .75, .5];
    const v = vaga(c, ctx, r, dx, dy, rn, degrau); if (!v) continue;
    if (faz === horta) horta(G, v, u, rn, chao); else faz(G, v, u, rn, k);
    n--;
  }
  if (!f) return;
  // lixeira na calçada, no alto de um poste (como é comum por aqui)
  if (f.d > 1.6 && f.d < 13 && rn() < .28) {
    const s = (rn() < .5 ? -1 : 1) * Math.min(f.l / 2, 3.5), x = f.x + f.ux * s + f.nx * (f.d - .45), y = f.y + f.uy * s + f.ny * (f.d - .45);
    if (!P.emCasa(x, y, .5) && !P.naPista(x, y, .25)) { const z = chao(x, y); G.tronco(x, y, .04, .04, z - .2, z + .95, 5, ESCURO); G.prisma(ret(x, y, f.ux, f.uy, .42, .26), z + .95, z + 1.3, [46, 50, 52]); G.prisma(ret(x, y, f.ux, f.uy, .3, .18), z + 1.3, z + 1.45, rn() < .5 ? [40, 96, 66] : [210, 210, 204]); }
  }
  // canteiro com flores ao pé da fachada
  if (f.l > 3.5 && f.d > 1.5 && rn() < .24) {
    const lado = rn() < .5 ? -1 : 1, flor = qualquer([[214, 70, 84], [236, 190, 60], [178, 96, 190], [240, 240, 232], [232, 124, 60]], rn);
    for (let s = f.l / 2 - .4; s > Math.max(1, f.l / 2 - 2.6); s -= .42) {
      const x = f.x + f.ux * s * lado + f.nx * .45, y = f.y + f.uy * s * lado + f.ny * .45; if (P.emCasa(x, y, .2) || P.naPista(x, y, .5)) continue;
      const z = chao(x, y); G.tronco(x, y, .24, .08, z - .1, z + .3, 6, [70, 112, 50]); G.tronco(x, y, .13, .02, z + .27, z + .42 + rn() * .1, 5, flor);
    }
  }
}

/** cobertura em arco sobre um retângulo [u0, u1, v0, v1] da Obra girada O; devolve a cota do alto */
export function arco(O, [u0, u1, v0, v1], z, cor, oitao) {
  const longo = u1 - u0 >= v1 - v0, [a0, a1, b0, b1] = longo ? [u0, u1, v0, v1] : [v0, v1, u0, u1], P = longo ? (a, b, h) => [a, b, h] : (a, b, h) => [b, a, h];
  const n = 8, bm = (b0 + b1) / 2, meia = (b1 - b0) / 2 + .12, h = Math.min(3.2, meia * .42), perfil = Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * i / n; return [bm - meia * Math.cos(t), z + h * Math.sin(t)]; });
  const pol = (ps, c, m) => O.pol(longo ? ps : ps.reverse(), c, m);
  for (let i = 0; i < n; i++) { const [p, zp] = perfil[i], [q, zq] = perfil[i + 1], c = cor.map(v => v * (i % 2 ? .93 : 1)); pol([P(a0 - .15, p, zp), P(a1 + .15, p, zp), P(a1 + .15, q, zq), P(a0 - .15, q, zq)], c, METAL); }
  for (const [a, s] of [[a0, 1], [a1, 0]]) { const l = perfil.map(([b, zz]) => P(a, b, zz)); if (s) l.reverse(); pol(l, oitao, TINTA); }
  return z + h;
}
/** dentes de serra: águas inclinadas com a face alta envidraçada */
export function serra(O, [u0, u1, v0, v1], z, cor, oitao) {
  const longo = u1 - u0 >= v1 - v0, [a0, a1, b0, b1] = longo ? [u0, u1, v0, v1] : [v0, v1, u0, u1], P = longo ? (a, b, h) => [a, b, h] : (a, b, h) => [b, a, h];
  const n = Math.max(2, Math.round((a1 - a0) / 7)), w = (a1 - a0) / n, h = 1.5, pol = (ps, c, m) => O.pol(longo ? ps : ps.reverse(), c, m);
  for (let i = 0; i < n; i++) {
    const p = a0 + i * w, q = p + w;
    pol([P(p, b0, z + .05), P(q, b0, z + h), P(q, b1, z + h), P(p, b1, z + .05)], cor, METAL);
    pol([P(q, b0, z), P(q, b1, z), P(q, b1, z + h), P(q, b0, z + h)], [78, 104, 122], VIDRO);
    pol([P(p, b0, z), P(q, b0, z), P(q, b0, z + h)], oitao, TINTA); pol([P(q, b1, z), P(p, b1, z), P(q, b1, z + h)], oitao, TINTA);
  }
  return z + h;
}

/** pátio de galpão: carros nas vagas, silo ou caixa d'água, contêiner, paletes e cerca */
export function* patioGalpao(c, f, rn, k, ctx, pisos, lote) {
  const cerca = barreira(k, .1);
  const { G, T, chao, P } = ctx, dx = f ? -f.nx : 0, dy = f ? -f.ny : 1, u = [-dy, dx], cores = [[232, 234, 236], [190, 194, 200], [36, 38, 42], [150, 34, 34], [38, 68, 118]];
  if (f && f.d > 8) for (let s = -Math.min(f.l, 30) / 2 + 1.3; s < Math.min(f.l, 30) / 2; s += 2.6) {
    const x = f.x + f.ux * s + f.nx * (f.d - 2.6 + 1.1), y = f.y + f.uy * s + f.ny * (f.d - 2.6 + 1.1);
    if (rn() < .38 && cabe(ctx, x - f.nx * 1.2, y - f.ny * 1.2, 1.2, 1.2) && !P.naPista(x, y, 2.3) && !P.emCasa(x + f.nx * 1.8, y + f.ny * 1.8, .5)) carro(T, x - f.nx * 1.1, y - f.ny * 1.1, Math.atan2(f.ny, f.nx), chao(x - f.nx * 1.1, y - f.ny * 1.1) + .15, 0, { tipo: rn() * 3 | 0, cor: qualquer(cores, rn) });
  }
  const lados = [[dx, dy], u, [-u[0], -u[1]]];
  for (let n = 0, tent = 0; tent < 8 && n < 3; tent++) {
    const [ax, ay] = lados[tent % 3], q = rn(), r = q < .25 ? 2.1 : q < .45 ? 2.2 : q < .75 ? 3.3 : 1.6, v = vaga(c, ctx, r, ax, ay, rn, 1); if (!v) continue;
    const { x, y, z0, z1 } = v, t = [-ay, ax]; n++;
    if (q < .25) {                                  // silo
      const h = z1 + 5 + rn() * 3; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; G.tronco(x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2, .09, .09, z0 - .2, z1 + 1.7, 5, ESCURO, METAL); }
      G.tronco(x, y, .25, 1.5, z1 + .9, z1 + 2.2, 10, [176, 182, 186], METAL); G.tronco(x, y, 1.5, 1.5, z1 + 2.2, h, 10, [200, 204, 206], METAL); G.tronco(x, y, 1.6, .15, h, h + .8, 10, [160, 166, 172], METAL);
      for (let z = z1 + 3.2; z < h; z += 1.1) G.tronco(x, y, 1.53, 1.53, z, z + .07, 10, [150, 156, 160], METAL);
      k.bateP(ret(x, y, 1, 0, 1.5, 1.5), h + .8);
    } else if (q < .45) {                           // caixa d'água sobre torre
      const h = z1 + 7 + rn() * 3; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; G.tronco(x + Math.cos(a) * 1.25, y + Math.sin(a) * 1.25, .1, .1, z0 - .2, h, 5, [140, 144, 148], METAL); }
      for (let z = z1 + 2.3; z < h; z += 2.3) G.tronco(x, y, 1.33, 1.33, z, z + .1, 4, [140, 144, 148], METAL, .78);
      G.tronco(x, y, 1.45, 1.45, h, h + 2, 12, rn() < .5 ? [70, 118, 190] : [214, 214, 206]); G.tronco(x, y, 1.5, .2, h + 2, h + 2.5, 12, ESCURO);
      k.bateP(ret(x, y, 1, 0, 1.45, 1.45), h + 2.5);
    } else if (q < .75) {                           // contêiner, às vezes dois empilhados
      const e = rn() < .3 ? 2 : 1;
      for (let i = 0; i < e; i++) { const cor = qualquer([[156, 66, 46], [44, 92, 132], [62, 112, 80], [190, 150, 60], [176, 178, 180]], rn), z = z1 + i * 2.6, b = i ? z : z0 - .2; G.prisma(ret(x, y, ...t, 3, 1.2), b, z + 2.6, cor, METAL); for (let s = -2.7; s <= 2.7; s += .6) for (const l of [-1.22, 1.22]) { const px = x + t[0] * s + t[1] * l, py = y + t[1] * s - t[0] * l; G.pol([[px - t[0] * .06, py - t[1] * .06, z + .12], [px + t[0] * .06, py + t[1] * .06, z + .12], [px + t[0] * .06, py + t[1] * .06, z + 2.48], [px - t[0] * .06, py - t[1] * .06, z + 2.48]], cor.map(w => w * .72), METAL); } }
      k.bateP(ret(x, y, ...t, 3, 1.2), z1 + e * 2.6);
    } else {                                        // paletes com carga e tambores
      for (const [s, l] of [[-.75, -.5], [.75, -.5], [-.3, .65]]) { const px = x + t[0] * s + ax * l, py = y + t[1] * s + ay * l, h = .4 + rn() * 1.1; G.prisma(ret(px, py, ...t, .6, .5), z0 - .1, z1 + .15, MADEIRA[0]); G.prisma(ret(px, py, ...t, .52, .44), z1 + .15, z1 + .15 + h, qualquer([[196, 170, 126], [150, 176, 196], [212, 212, 208]], rn)); }
      for (const s of [.55, 1.15]) G.tronco(x + t[0] * s + ax * .65, y + t[1] * s + ay * .65, .28, .28, z0, z1 + .9, 8, qualquer([[44, 92, 150], [170, 60, 44], [80, 84, 88]], rn), METAL);
    }
  }
  // cerca de tela nos fundos e num lado
  const perto = l => ((l[0][0] + l[1][0]) / 2 - c.cx) * dx + ((l[0][1] + l[1][1]) / 2 - c.cy) * dy, lados4 = lote.map((a, j) => [a, lote[(j + 1) % 4]]), fundo = lados4.reduce((a, b) => perto(b) > perto(a) ? b : a), j = lados4.indexOf(fundo);
  if (rn() < .7) for (const [a, b] of [fundo, lados4[(j + 1) % 4]]) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.5)); let ant = null;
    for (let i = 0; i <= n; i++) {
      const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n;
      if (P.emCasa(x, y, .3) || P.naPista(x, y, 1.2)) { ant = null; continue; }
      const z = chao(x, y); G.tronco(x, y, .05, .05, z - .2, z + 1.9, 5, [120, 126, 130], METAL);
      if (ant && [.25, .5, .75].every(s => { const a = x + (ant[0] - x) * s, b = y + (ant[1] - y) * s; return !P.emCasa(a, b, .3) && !P.naPista(a, b, 1.2); })) {
        cerca.poe([ant[0], ant[1]], [x, y], Math.max(z, ant[2]) + 1.86);
        for (const h of [.4, .9, 1.4, 1.82]) G.pol([[ant[0], ant[1], ant[2] + h], [x, y, z + h], [x, y, z + h + .04], [ant[0], ant[1], ant[2] + h + .04]], [132, 138, 142], METAL);
      }
      ant = [x, y, z];
    }
    cerca.fecha();
    ctx.muros.push([a[0], a[1], b[0], b[1], .15]);
  }
}
