// Porta acima do chão (assenta.js acha; aqui se resolve). Até ALTO m: patamar e degraus na cor da parede, para a frente ou para um lado, onde couber sem
// entrar na calçada, na pista, em muro, pilar ou vizinho. Mais alto, ou sem lugar: troca de vão com uma janela do mesmo prédio cujo chão esteja perto do piso;
// não havendo, o vão da porta vira janela, copiada de outra da casa.
import { TINTA, VIDRO, TELHA, METAL } from './marcos.js';
import { emCasa, emMuro, emPista } from './pista.js';

const ALTO = 1.9, LARGA = 1.4, CALCADA = 2.3, ESP = .18, PISA = .28, MEIA = .7, PAT = .9, LAJE = [172, 168, 160];

export function* resolve(O, chao, ar, jan, grupo, fora, conta, registra) {
  const { p, n, k } = O, novos = [];
  // o que há em volta de cada porta ou janela: triângulos por célula de 4 m. Só entram os vãos de prédio com porta a resolver
  const pisos = new Set(ar.map(a => Math.round(a.z0 * 1000))); jan = jan.filter(j => pisos.has(Math.round((j.z0 - .95) * 1000)));
  const cel = new Map(), chave = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4), nt = p.length / 9;
  for (const a of ar.concat(jan)) for (let i = -4; i < 5; i += 4) for (let j = -4; j < 5; j += 4) { const c = chave(X(a, a.um, 0) + i, Z(a, a.um, 0) + j); if (!cel.has(c)) cel.set(c, []); }
  for (let t = 0, i = 0; t < nt; t++, i += 9) {
    let x0 = p[i], x1 = x0, z0 = p[i + 2], z1 = z0; for (let j = i + 3; j < i + 9; j += 3) { const x = p[j], z = p[j + 2]; if (x < x0) x0 = x; else if (x > x1) x1 = x; if (z < z0) z0 = z; else if (z > z1) z1 = z; }
    x0 = Math.floor(x0 / 4); x1 = Math.floor(x1 / 4); z0 = Math.floor(z0 / 4); z1 = Math.floor(z1 / 4); for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) cel.get(a * 100003 + b)?.push(t);
  }
  // [triângulo, caixa dele nos eixos da parede]: u ao longo, a partir do meio do vão; q para fora
  const caixa = (a, t) => { let u0 = 1e9, u1 = -1e9, q0 = 1e9, q1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = t * 9; i < t * 9 + 9; i += 3) { const x = p[i], y = p[i + 2], z = p[i + 1], u = x * a.nz - y * a.nx - a.um, q = x * a.nx + y * a.nz - a.d; if (u < u0) u0 = u; if (u > u1) u1 = u; if (q < q0) q0 = q; if (q > q1) q1 = q; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [u0, u1, q0, q1, z0, z1]; };
  const perto = a => { if (a.perto) return a.perto; const s = new Set(), l = []; for (const i of [-4, 0, 4]) for (const j of [-4, 0, 4]) for (const t of cel.get(chave(X(a, a.um, 0) + i, Z(a, a.um, 0) + j)) || []) s.add(t); for (const t of s) { const c = caixa(a, t); if (c[0] < 6 && c[1] > -6 && c[3] > -.3 && c[2] < 8 && c[5] > a.g - 1 && c[4] < a.g + 9) l.push([t, c]); } return a.perto = l; };
  const solo = (a, u, q) => chao(X(a, a.um + u, q), -Z(a, a.um + u, q));
  // caixas do prédio e do muro que atravessam o volume [u0,u1]×[q0,q1] entre o chão e z1; rente à parede só o portão atrapalha, e a janela de porão coberta sai
  const cabe = (a, u0, u1, q1, z1, tira) => {
    for (const [t, [a0, a1, b0, b1, c0, c1]] of perto(a)) {
      if (a1 < u0 + .02 || a0 > u1 - .02 || b1 < .03 || b0 > q1 || c0 > z1 || fora.has(t)) continue;
      if (c1 < solo(a, Math.max(u0, Math.min(u1, (a0 + a1) / 2)), Math.max(0, Math.min(q1, (b0 + b1) / 2))) + .15) continue;
      if (b1 < .2) { if (c1 > a.z0 + .2) continue; if (k[t * 12 + 3] === METAL) return false; if (k[t * 12 + 3] === VIDRO && tira) tira.add(t); continue; }
      return false;
    } return true;
  };
  const naRua = (a, u, q) => { const x = X(a, a.um + u, q), y = -Z(a, a.um + u, q); return emPista(x, y, CALCADA) || emMuro(x, y, .25) || emCasa(x, y); };
  // a escada que cabe: [direção, degraus] ou nada
  const escada = a => {
    if (a.z0 - a.g > (a.larg > 1.6 ? LARGA : ALTO) + .001) return null; let m = null;
    for (const dir of [0, 1, -1]) {
      const at = i => dir ? [dir * (a.meio + (i + .5) * PISA), PAT / 2] : [0, PAT + (i + .5) * PISA], alt = a.z0 - solo(a, dir * a.meio, dir ? PAT / 2 : PAT); let q = Math.max(1, Math.ceil(alt / ESP)), z = [];
      for (let i = 0; i < 15; i++) { const g = Math.min(...[-1, 1].map(s => solo(a, ...(dir ? [at(i)[0], PAT / 2 + s * PAT / 2] : [s * a.meio, at(i)[1]])))), t = a.z0 - (i + 1) * ESP; if (t - g < .06) break; z.push([t, g]); }
      if (z.length > 14 || alt < 0) continue; const l = z.length * PISA, u0 = dir < 0 ? -a.meio - l : -a.meio, u1 = dir > 0 ? a.meio + l : a.meio, q1 = dir ? PAT : PAT + l, tira = new Set();
      if (m && m.z.length <= z.length + (dir ? 2 : 0)) continue;
      const nu = Math.ceil((u1 - u0) / .7), nq = Math.ceil(q1 / .7); let bate = false; for (let i = 0; i <= nu && !bate; i++) for (let j = 0; j <= nq && !bate; j++) bate = naRua(a, u0 + (u1 - u0) * i / nu, Math.max(.3, q1 * j / nq)); if (bate) continue;
      if (!cabe(a, -a.meio, a.meio, PAT, a.z0 + 2, tira) || z.length && !(dir ? cabe(a, dir > 0 ? a.meio : u0, dir > 0 ? u1 : -a.meio, PAT, a.z0 + 1.7, tira) : cabe(a, u0, u1, q1, a.z0 + 1.7, tira))) continue;
      // chão que sobe de lado não pode passar do degrau, e a ponta tem de encostar na parede do próprio prédio
      if (dir && !paredeAte(a, dir > 0 ? u1 : u0)) continue;
      m = { dir, z, u0, u1, q1, tira };
    } return m;
  };
  const paredeAte = (a, u) => perto(a).some(([t, c]) => { if (Math.abs(n[t * 12 + 1]) > 38 || n[t * 12] * a.nx + n[t * 12 + 2] * a.nz < 120) return false; return c[3] < .05 && c[2] > -.25 && c[0] < u + .05 && c[1] > u - .05; });
  const pinta = a => { let m = 0, cor = null; for (const [t, c] of perto(a)) { if (k[t * 12 + 3] !== TINTA || Math.abs(n[t * 12 + 1]) > 38 || n[t * 12] * a.nx + n[t * 12 + 2] * a.nz < 120) continue; const s = (c[1] - c[0]) * (c[5] - c[4]); if (c[3] < .01 && c[2] > -.25 && c[0] < .3 && c[1] > -.3 && c[5] > a.z0 + .5 && s > m) { m = s; cor = [k[t * 12], k[t * 12 + 1], k[t * 12 + 2]]; } } return cor || LAJE; };
  const cerca = (a, u0, u1, q0, q1, z) => registra?.([[u0, q0], [u1, q0], [u1, q1], [u0, q1]].map(([u, q]) => [X(a, a.um + u, q), -Z(a, a.um + u, q)]), z);
  const faz = (a, e) => {
    const cor = pinta(a).map(v => v * .9 | 0), pol = (qs, c) => novos.push([qs.map(([u, q, z]) => [X(a, a.um + u, q), z, Z(a, a.um + u, q)]), c]);
    const bloco = (u0, u1, q0, q1, z0, z1, lados) => { pol([[u0, q1, z0], [u1, q1, z0], [u1, q1, z1], [u0, q1, z1]], cor); if (lados !== -1) pol([[u1, q1, z0], [u1, q0, z0], [u1, q0, z1], [u1, q1, z1]], cor); if (lados !== 1) pol([[u0, q0, z0], [u0, q1, z0], [u0, q1, z1], [u0, q0, z1]], cor); pol([[u0, q1, z1], [u1, q1, z1], [u1, q0, z1], [u0, q0, z1]], LAJE); };
    const pe = Math.min(...[[-a.meio, 0], [a.meio, 0], [-a.meio, PAT], [a.meio, PAT]].map(q => solo(a, ...q))) - .25; bloco(-a.meio, a.meio, -.05, PAT, pe, a.z0, 0);
    e.z.forEach(([t, g], i) => { const b = i * PISA; e.dir > 0 ? bloco(a.meio + b, a.meio + b + PISA, -.05, PAT, g - .3, t, 1) : e.dir < 0 ? bloco(-a.meio - b - PISA, -a.meio - b, -.05, PAT, g - .3, t, -1) : bloco(-a.meio, a.meio, PAT + b, PAT + b + PISA, g - .3, t, 0); });
    cerca(a, -a.meio, a.meio, 0, PAT, a.z0); if (e.z.length > 1) { const z = (e.z[0][0] + e.z.at(-1)[0]) / 2; e.dir ? cerca(a, e.dir > 0 ? a.meio : e.u0, e.dir > 0 ? e.u1 : -a.meio, 0, PAT, z) : cerca(a, -a.meio, a.meio, PAT, e.q1, z); }
    // janela de porão atrás da escada sai inteira
    for (const t of e.tira) { const c = caixa(a, t); for (const [o, b] of perto(a)) if (b[2] > -.02 && b[3] < .2 && b[0] > c[0] - .3 && b[1] < c[1] + .3 && b[4] > c[4] - .3 && b[5] < c[5] + .2 && Math.abs(n[o * 12 + 1]) < 100) fora.add(o); }
    for (const t of a.pano || []) fora.add(t); conta.escadas = (conta.escadas || 0) + 1;
  };
  // leva as peças de um vão para outro (parede de mesmo prédio, talvez virada para outro lado)
  const leva = (ts, a, b, dz = 0) => { const c = a.nx * b.nx + a.nz * b.nz, s = a.nz * b.nx - a.nx * b.nz; for (const t of ts) { for (let i = t * 9; i < t * 9 + 9; i += 3) { const u = p[i] * a.nz - p[i + 2] * a.nx - a.um, q = p[i] * a.nx + p[i + 2] * a.nz - a.d; p[i] = X(b, b.um + u, q); p[i + 2] = Z(b, b.um + u, q); p[i + 1] += dz; } for (let i = t * 12; i < t * 12 + 12; i += 4) { const x = n[i], z = n[i + 2]; n[i] = x * c + z * s; n[i + 2] = z * c - x * s; } } };
  const irmas = a => jan.filter(j => !j.usada && Math.abs(j.z0 - a.z0 - .95) < 1e-6 && Math.hypot(X(j, j.um, 0) - X(a, a.um, 0), Z(j, j.um, 0) - Z(a, a.um, 0)) < 40);
  // face encostada em outro prédio: a primeira parede à frente está de costas
  const dentroDeOutro = b => { let m = 1e9, costas = false; for (const [t, c] of perto(b)) { const s = n[t * 12] * b.nx + n[t * 12 + 2] * b.nz; if (Math.abs(n[t * 12 + 1]) > 38 || Math.abs(s) < 12) continue; if (c[0] > 0 || c[1] < 0 || c[4] > b.z0 + 1.2 || c[5] < b.z0 + 1.2 || c[2] < .12 || c[2] > m) continue; m = c[2]; costas = s > 0; } return costas; };
  const livre = (b, ate = 1.1) => { for (const [t, c] of perto(b)) { if (c[1] < -.5 || c[0] > .5 || c[3] < .2 || c[2] > ate || c[4] > b.z0 + 1.9 || c[5] < b.g + .25 || fora.has(t)) continue; return false; } return !dentroDeOutro(b) && !emPista(X(b, b.um, .5), -Z(b, b.um, .5), .3); };
  const feitas = []; yield;
  for (const a of ar) {
    yield;
    a.meio = a.larg > 1.6 ? a.larg / 2 + .25 : MEIA; if (feitas.some(b => Math.abs(b.z0 - a.z0) < .05 && Math.abs(b.d - a.d) < .1 && Math.abs(b.um - a.um) < .3)) continue;      // moldura e porta da mesma abertura
    if (perto(a).filter(([, c]) => c[1] - c[0] < .12 && c[3] > 0 && c[3] < .15 && c[0] > -.6 && c[1] < .6 && c[4] < a.z0 + .35 && c[5] > a.z0 + .6 && c[5] < a.z0 + 1.4).length > 3) continue;      // guarda-corpo rente à parede: é sacada
    const ap = perto(a).find(([t, c]) => n[t * 12 + 1] > 90 && c[5] > a.z0 - .35 && c[5] < a.z0 + .15 && c[3] > .15 && c[2] < .4 && c[0] < .3 && c[1] > -.3);
    if (ap) { if (ap[1][3] < .35) { const m = Math.ceil((a.z0 - a.g) / .24) * .14; cerca(a, -a.meio, a.meio, 0, m, a.z0); cerca(a, -a.meio, a.meio, m, 2 * m, (a.z0 + a.g) / 2); } continue; }      // já tem varanda, sacada ou os degraus da própria zona (que ganham a colisão)
    a.pano = a.pano.filter(t => { const c = caixa(a, t); return c[5] > a.z0 - .06 && c[0] < -.4 && c[1] > .4; });
    const e = escada(a); if (e) { faz(a, e); feitas.push(a); continue; } if (a.larg > 1.6) continue;      // porta larga (igreja, salão) só ganha escada
    let m = null; const vis = irmas(a);
    for (const j of vis) { const h = a.z0 - j.g; if (h < -.15 || h > ALTO) continue; const b = { ...j, z0: a.z0, meio: MEIA, larg: a.larg, perto: perto(j) }; if (!livre(b)) continue; const s = h > .35 ? escada(b) : null; if (h > .35 && !s) continue; const v = (s ? 40 + 3 * s.z.length : 0) + (b.nx * a.nx + b.nz * a.nz > .97 ? 0 : 100) + (livre(b, 3) ? 0 : 25) + Math.hypot(X(b, b.um, 0) - X(a, a.um, 0), Z(b, b.um, 0) - Z(a, a.um, 0)); if (!m || v < m.v) m = { v, j, b, s }; }
    const porta = a.pecas.filter(t => !fora.has(t) && !a.pano.includes(t) && Math.max(p[t * 9 + 1], p[t * 9 + 4], p[t * 9 + 7]) > a.z0 + .5); for (const t of a.pano) fora.add(t);
    if (m) { const J = grupo(m.j), h = m.s ? 0 : m.b.g + .02 - a.z0; m.j.usada = true; leva(J, m.j, a); leva(porta, a, m.b, h); if (m.s) faz(m.b, m.s); conta.muda = (conta.muda || 0) + 1; continue; }
    if (vis.length) { const j = vis.sort((x, y) => Math.abs(x.larg - 1.35) - Math.abs(y.larg - 1.35))[0], J = grupo(j), i0 = p.length / 9; for (const t of J) { for (let i = 0; i < 9; i++) p.push(p[t * 9 + i]); for (let i = 0; i < 12; i++) { n.push(n[t * 12 + i]); k.push(k[t * 12 + i]); } } leva(J.map((_, i) => i0 + i), j, a); for (const t of porta) fora.add(t); conta.janela = (conta.janela || 0) + 1; continue; }
    // casa sem outra janela igual: uma simples no lugar
    for (const t of porta) fora.add(t); const q = (u, z0, z1, d, cor, mt) => novos.push([[[-u, d, z0], [u, d, z0], [u, d, z1], [-u, d, z1]].map(([x, y, z]) => [X(a, a.um + x, y - .06), a.z0 + z, Z(a, a.um + x, y - .06)]), cor, mt]);
    q(.64, .86, 2.24, .04, [236, 235, 229]); q(.55, .95, 2.15, .07, [52, 68, 82], VIDRO); q(.03, .95, 2.15, .085, [236, 235, 229]); q(.69, .78, .86, .1, [168, 166, 158]); conta.janela = (conta.janela || 0) + 1;
  }
  for (const [w, cor, m = TINTA] of novos) {
    const [A, B, C] = w, u = B.map((e, i) => e - A[i]), t = C.map((e, i) => e - A[i]); let v = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; const l = Math.hypot(...v) || 1; v = v.map(e => e / l * 127);
    for (let i = 2; i < w.length; i++) for (const q of [w[0], w[i - 1], w[i]]) { p.push(...q); n.push(...v, 0); k.push(cor[0], cor[1], cor[2], m); }
  }
}
const X = (a, u, q) => u * a.nz + (a.d + q) * a.nx, Z = (a, u, q) => (a.d + q) * a.nz - u * a.nx;
