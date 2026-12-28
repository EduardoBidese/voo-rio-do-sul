// Porta acima do chão (assenta.js acha; aqui se resolve). Até ALTO m: patamar e degraus na cor da parede, para a frente ou para um lado, onde couber sem
// entrar na calçada, na pista, em muro, pilar ou vizinho. Mais alto, ou sem lugar: troca de vão com uma janela do mesmo prédio cujo chão esteja perto do piso;
// não havendo, o vão da porta vira janela, copiada de outra da casa.
// Não sai do lugar a porta debaixo de alpendre ou toldo, nem some a única porta do prédio: tenta as escadas de TENTA e, se nenhuma couber, ganha um piso com guarda-corpo.
// Quem confere, em todas as zonas e contra a main: _scripts/portas.mjs
import { TINTA, VIDRO, TELHA, METAL } from './marcos.js';
import { casaDe, emCasa, emMuro, emPista } from './pista.js';

const ALTO = 1.9, CALCADA = 2.3, MEIA = .7, PAT = .9, LAJE = [172, 168, 160], GRADE = [206, 206, 200];
// patamar: meia largura m, fundo f; degrau de esp × pisa, até max; folgas até a pista e o muro
const COMUM = { f: PAT, esp: .18, pisa: .28, max: 14, rua: CALCADA, muro: .25 };
// a porta que tem de ficar (debaixo de alpendre, ou a única do prédio): o mesmo até a linha das cercas (1,5 m da pista), em L, mais estreita, mais íngreme e, por fim, rente à parede
const FIRME = { ...COMUM, max: 17, rua: 1.6, muro: .05, firme: true }, JUSTA = { ...FIRME, m: .55, esp: .2, pisa: .25 };
const TENTA = [FIRME, { ...FIRME, L: true }, { ...FIRME, m: .55 }, JUSTA, { ...JUSTA, L: true }, { ...JUSTA, f: .75 }, { ...JUSTA, f: .6 }, { ...JUSTA, sobre: true }, { ...JUSTA, f: .6, rua: 1.5 }, { ...JUSTA, f: .5, rua: 1.5 }];

export function* resolve(O, chao, ar, jan, portas, grupo, fora, conta, registra) {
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
  const cabe = (a, u0, u1, q1, z1, tira, firme) => {
    for (const [t, [a0, a1, b0, b1, c0, c1]] of perto(a)) {
      if (firme && k[t * 12 + 3] === METAL && b1 < .2 && a1 - a0 > 1.9 && c1 - c0 > 1.6 && Math.min(a1, u1) - Math.max(a0, u0) > .5 && !fora.has(t)) return false;      // na frente do portão da garagem, não
      if (a1 < u0 + .02 || a0 > u1 - .02 || b1 < .03 || b0 > q1 || c0 > z1 || fora.has(t)) continue;
      if (c1 < solo(a, Math.max(u0, Math.min(u1, (a0 + a1) / 2)), Math.max(0, Math.min(q1, (b0 + b1) / 2))) + .15) continue;
      if (b1 < .2) { if (c1 > a.z0 + .2) continue; if (k[t * 12 + 3] === METAL) return false; if (k[t * 12 + 3] === VIDRO && tira) tira.add(t); continue; }
      return false;
    } return true;
  };
  const naRua = (a, u, q, v = COMUM, muro = true) => { const x = X(a, a.um + u, q), y = -Z(a, a.um + u, q); return emPista(x, y, v.rua) || muro && emMuro(x, y, v.muro) || emCasa(x, y); };
  // a escada que cabe, na medida v: { dir, degraus, patamar u0..u1 } ou nada. dir 0 desce para a frente, 1 e -1 ao longo da parede; em L o patamar segue de lado e ela desce para a frente
  const escada = (a, v = COMUM) => {
    if (!v.firme && a.z0 - a.g > (a.larg > 1.6 ? 2.6 : ALTO) + .001) return null; let melhor = null; const larga = a.larg > 2.9; if (larga) v = { ...v, max: 17 }; const m = v.m && a.larg < 1.3 ? v.m : a.meio, F = v.f, lados = v.L || v.sobre ? [1, -1] : [0, 1, -1];
    for (const s of lados) for (let ext = v.L || v.sobre ? .5 : 0; ext <= (v.L || v.sobre ? 3.5 : 0); ext += .5) {
      const dir = v.L ? 0 : s, p0 = s < 0 ? -m - ext : -m, p1 = s > 0 ? m + ext : m, meia = v.L ? .45 : m, c = v.L ? s * (m + ext - .45) : 0, borda = dir > 0 ? p1 : -p0;
      const at = i => dir ? [dir * (borda + (i + .5) * v.pisa), F / 2] : [c, F + (i + .5) * v.pisa], alt = a.z0 - solo(a, dir ? dir * borda : c, dir ? F / 2 : F), z = [];
      for (let i = 0; i <= v.max; i++) { const g = Math.min(...[-1, 1].map(s => solo(a, ...(dir ? [at(i)[0], F / 2 + s * F / 2] : [c + s * meia, at(i)[1]])))), t = a.z0 - (i + 1) * v.esp; if (t - g < .06) break; z.push([t, g]); }
      if (z.length > v.max || alt < 0) continue; const l = z.length * v.pisa, u0 = dir ? (dir < 0 ? p0 - l : p0) : c - meia, u1 = dir ? (dir > 0 ? p1 + l : p1) : c + meia, q1 = dir ? F : F + l, tira = new Set(), custo = z.length + ext * 3;
      if (melhor && (larga && !melhor.dir || melhor.custo <= custo + (dir ? 2 : 0))) continue;      // salão e igreja: a da frente, na largura da porta
      const bate = (u0, u1, q0, q1, muro) => { const nu = Math.ceil((u1 - u0) / .7), nq = Math.ceil((q1 - q0) / .7); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nq; j++) if (naRua(a, u0 + (u1 - u0) * i / nu, Math.max(.3, q0 + (q1 - q0) * j / nq), v, muro)) return true; return false; };
      // por cima do muro baixo só passa o patamar, e bem acima dele
      if (v.sobre) { if ([p0, p1].some(u => a.z0 - solo(a, u, F) < 1.25) || bate(p0, p1, 0, F, false) || bate(dir > 0 ? p1 : u0, dir > 0 ? u1 : p0, 0, F, true)) continue; }
      else if (v.L ? bate(p0, p1, 0, F, true) || bate(u0, u1, F, q1, true) : bate(Math.min(u0, p0), Math.max(u1, p1), 0, q1, true)) continue;
      if (!cabe(a, p0, p1, F, a.z0 + 2, tira, v.firme) || z.length && !(dir ? cabe(a, dir > 0 ? p1 : u0, dir > 0 ? u1 : p0, F, a.z0 + 1.7, tira, v.firme) : cabe(a, u0, u1, q1, a.z0 + 1.7, tira, v.firme))) continue;
      // chão que sobe de lado não pode passar do degrau, e a ponta tem de encostar na parede do próprio prédio
      if (dir && !paredeAte(a, dir > 0 ? u1 : u0) || v.L && !paredeAte(a, s > 0 ? p1 : p0)) continue;
      melhor = { ...v, dir, z, u0, u1, q1, p0, p1, tira, custo };
    } return melhor;
  };
  const firme = a => { for (const v of TENTA) { const e = escada(a, v); if (e) return e; } return null; };
  const paredeAte = (a, u) => perto(a).some(([t, c]) => { if (Math.abs(n[t * 12 + 1]) > 38 || n[t * 12] * a.nx + n[t * 12 + 2] * a.nz < 120) return false; return c[3] < .05 && c[2] > -.25 && c[0] < u + .05 && c[1] > u - .05; });
  const pinta = a => { let m = 0, cor = null; for (const [t, c] of perto(a)) { if (k[t * 12 + 3] !== TINTA || Math.abs(n[t * 12 + 1]) > 38 || n[t * 12] * a.nx + n[t * 12 + 2] * a.nz < 120) continue; const s = (c[1] - c[0]) * (c[5] - c[4]); if (c[3] < .01 && c[2] > -.25 && c[0] < .3 && c[1] > -.3 && c[5] > a.z0 + .5 && s > m) { m = s; cor = [k[t * 12], k[t * 12 + 1], k[t * 12 + 2]]; } } return cor || LAJE; };
  const cerca = (a, u0, u1, q0, q1, z) => registra?.([[u0, q0], [u1, q0], [u1, q1], [u0, q1]].map(([u, q]) => [X(a, a.um + u, q), -Z(a, a.um + u, q)]), z);
  const faz = (a, e) => {
    const cor = pinta(a).map(v => v * .9 | 0), pol = (qs, c) => novos.push([qs.map(([u, q, z]) => [X(a, a.um + u, q), z, Z(a, a.um + u, q)]), c]);
    const bloco = (u0, u1, q0, q1, z0, z1, lados) => { pol([[u0, q1, z0], [u1, q1, z0], [u1, q1, z1], [u0, q1, z1]], cor); if (lados !== -1) pol([[u1, q1, z0], [u1, q0, z0], [u1, q0, z1], [u1, q1, z1]], cor); if (lados !== 1) pol([[u0, q0, z0], [u0, q1, z0], [u0, q1, z1], [u0, q0, z1]], cor); pol([[u0, q1, z1], [u1, q1, z1], [u1, q0, z1], [u0, q0, z1]], LAJE); };
    const { p0, p1, f: F, pisa, dir } = e, pe = Math.min(...[[p0, 0], [p1, 0], [p0, F], [p1, F]].map(q => solo(a, ...q))) - .25; bloco(p0, p1, -.05, F, e.laje ? a.z0 - .16 : pe, a.z0, 0); if (e.laje) pol([[p0, 0, a.z0 - .16], [p1, 0, a.z0 - .16], [p1, F, a.z0 - .16], [p0, F, a.z0 - .16]], cor);
    e.z.forEach(([t, g], i) => { const b = i * pisa; dir > 0 ? bloco(p1 + b, p1 + b + pisa, -.05, F, g - .3, t, 1) : dir < 0 ? bloco(p0 - b - pisa, p0 - b, -.05, F, g - .3, t, -1) : bloco(e.u0, e.u1, F + b, F + b + pisa, g - .3, t, 0); });
    cerca(a, p0, p1, 0, F, a.z0); if (e.z.length > 1) { const z = (e.z[0][0] + e.z.at(-1)[0]) / 2; dir ? cerca(a, dir > 0 ? p1 : e.u0, dir > 0 ? e.u1 : p0, 0, F, z) : cerca(a, e.u0, e.u1, F, e.q1, z); }
    // guarda-corpo do patamar comprido ou alto: montantes e corrimão, também ao longo da escada
    if (e.firme && (p1 - p0 > 1.5 || a.z0 - a.g > 1.4)) {
      const vara = (u0, q0, u1, q1, z0, z1, za, zb) => { const c = .025, du = u1 - u0 ? 0 : c, dq = u1 - u0 ? c : 0, A = [[u0 - du, q0 - dq], [u1 - du, q1 - dq], [u1 + du, q1 + dq], [u0 + du, q0 + dq]]; for (const i of [0, 1, 2, 3]) { const [P, Q] = [A[i], A[(i + 1) % 4]], zP = i % 3 ? [z1, zb] : [z0, za], zQ = (i + 1) % 4 % 3 ? [z1, zb] : [z0, za]; pol([[...Q, zQ[0]], [...P, zP[0]], [...P, zP[1]], [...Q, zQ[1]]], GRADE); } pol([[...A[3], za], [...A[2], zb], [...A[1], zb], [...A[0], za]], GRADE); };
      const trecho = (u0, q0, u1, q1, z0, z1) => { const l = Math.hypot(u1 - u0, q1 - q0); if (l < .3) return; const n = Math.max(1, Math.round(l / .45)); vara(u0, q0, u1, q1, z0 + .86, z1 + .86, z0 + .92, z1 + .92); for (let i = 0; i <= n; i++) { const t = i / n, u = u0 + (u1 - u0) * t, q = q0 + (q1 - q0) * t, z = z0 + (z1 - z0) * t; vara(u - .02, q, u + .02, q, z - .1, z - .1, z + .88, z + .88); } };
      const b = F - .05, zf = e.z.length ? e.z.at(-1)[0] : a.z0, C = [[dir > 0 ? 0 : 1, p1 - .05], [dir < 0 ? 0 : 1, p0 + .05]];
      if (dir || !e.z.length) trecho(p0, b, p1, b, a.z0, a.z0); else { trecho(p0, b, e.u0, b, a.z0, a.z0); trecho(e.u1, b, p1, b, a.z0, a.z0); }
      for (const [tem, u] of C) if (tem) trecho(u, .05, u, b, a.z0, a.z0);
      if (e.z.length > 1) dir ? trecho(dir > 0 ? p1 : p0, b, dir > 0 ? e.u1 : e.u0, b, a.z0, zf) : [e.u0 + .05, e.u1 - .05].forEach(u => trecho(u, F, u, e.q1, a.z0, zf));
    }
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
  // telhadinho, toldo ou marquise logo acima do vão: a porta não sai dali
  const coberta = a => perto(a).some(([t, c]) => c[4] > a.z0 + 2.05 && c[4] < a.z0 + 2.75 && c[3] > .7 && c[3] < 3 && c[2] < .3 && c[0] < .3 && c[1] > -.3 && Math.abs(n[t * 12 + 1]) > 60);
  // piso debaixo do alpendre, com guarda-corpo e sem escada: só quando nenhuma cabe. Com a cerca rente à parede ou o portão da garagem embaixo, uma laje que passa por cima
  const piso = a => {
    for (const [f, laje] of [[1.2], [.9], [.6], [.9, true], [.45, true]]) for (const m of [1.6, 1.1, .6]) {
      let bate = false; for (let i = 0; i <= 4 && !bate; i++) bate = naRua(a, m * (i / 2 - 1), f, { rua: 1.4 }, false); const tira = new Set();
      if (!bate && (laje ? !perto(a).some(([, c]) => c[1] > -m && c[0] < m && c[3] > .2 && c[2] < f && c[5] > a.z0 - .02 && c[4] < a.z0 + 2) : cabe(a, -m, m, f, a.z0 + 2, tira, true))) return { ...FIRME, f, laje, dir: 0, z: [], u0: -m, u1: m, q1: f, p0: -m, p1: m, tira };
    } return null;
  };
  // porta no pavimento de baixo, junto ao chão, onde a parede estiver lisa
  const terreo = a => { for (const u of [0, 1.4, -1.4, 1.9, -1.9, 2.4, -2.4, 3, -3, 3.6, -3.6]) { const g = solo(a, u, .3); if (a.z0 - g < 2.3 || Math.abs(solo(a, u - .6, .3) - solo(a, u + .6, .3)) > .35 || !paredeAte(a, u - .65) || !paredeAte(a, u + .65) || naRua(a, u, .5, { rua: .3, muro: 0 })) continue; if (perto(a).some(([t, c]) => c[1] > u - .7 && c[0] < u + .7 && c[3] > (k[t * 12 + 3] === METAL ? -.05 : .03) && c[2] < 1 && c[5] > g + .2 && c[4] < g + 2.3 && !fora.has(t) && !a.pecas.includes(t) && !a.pano.includes(t))) continue; return { ...a, um: a.um + u, g }; } return null; };
  const casa = a => a.casa === undefined ? a.casa = casaDe(X(a, a.um, -.3), -Z(a, a.um, -.3)) || null : a.casa, vivas = new Map(); for (const a of portas) { const c = casa(a); if (c) { const l = vivas.get(c) || []; if (!l.some(b => Math.abs(b.z0 - a.z0) < .05 && Math.abs(b.d - a.d) < .1 && Math.abs(b.um - a.um) < .3)) l.push(a); vivas.set(c, l); } }
  // no prédio com duas portas a resolver, a mais alta primeiro: se só uma ficar, é a de menor desnível
  { const g = new Map(); ar.forEach((a, i) => { const c = casa(a); if (c) (g.get(c) || g.set(c, []).get(c)).push(i); }); for (const l of g.values()) if (l.length > 1) { const o = l.map(i => ar[i]).sort((a, b) => b.z0 - b.g - a.z0 + a.g); l.forEach((i, j) => { ar[i] = o[j]; }); } }
  const feitas = []; yield;
  for (const a of ar) {
    yield;
    a.meio = a.larg > 1.6 ? a.larg / 2 + .25 : MEIA; if (feitas.some(b => Math.abs(b.z0 - a.z0) < .05 && Math.abs(b.d - a.d) < .1 && Math.abs(b.um - a.um) < .3)) continue;      // moldura e porta da mesma abertura
    if (perto(a).filter(([, c]) => c[1] - c[0] < .12 && c[3] > 0 && c[3] < .15 && c[0] > -.6 && c[1] < .6 && c[4] < a.z0 + .35 && c[5] > a.z0 + .6 && c[5] < a.z0 + 1.4).length > 3) continue;      // guarda-corpo rente à parede: é sacada
    const ap = perto(a).find(([t, c]) => n[t * 12 + 1] > 90 && c[5] > a.z0 - .35 && c[5] < a.z0 + .15 && c[3] > .15 && c[2] < .4 && c[0] < .3 && c[1] > -.3);
    if (ap) { if (ap[1][3] < .35) { const m = Math.ceil((a.z0 - a.g) / .24) * .14; cerca(a, -a.meio, a.meio, 0, m, a.z0); cerca(a, -a.meio, a.meio, m, 2 * m, (a.z0 + a.g) / 2); } continue; }      // já tem varanda, sacada ou os degraus da própria zona (que ganham a colisão)
    a.pano = a.pano.filter(t => { const c = caixa(a, t); return c[5] > a.z0 - .06 && c[0] < -.4 && c[1] > .4; });
    // desnível de até 35 cm: o degrau que couber; com o muro rente, a porta desce
    let e = escada(a), fica = false; if (!e && a.z0 - a.g < .35) { if ((e = firme(a))) faz(a, e); else { for (const t of a.pano) fora.add(t); for (const t of a.pecas) for (let i = t * 9; i < t * 9 + 9; i += 3) p[i + 1] += a.g + .02 - a.z0; } feitas.push(a); continue; } if (!e && a.larg < 1.6 && coberta(a)) { fica = true; e = firme(a) || piso(a); }
    if (e) { faz(a, e); feitas.push(a); if (fica) conta.cobertas = (conta.cobertas || 0) + 1; continue; } if (a.larg > 1.6 || fica) continue;      // porta larga (igreja, salão) só ganha escada
    let m = null, baixa = null; const vis = irmas(a), l = casa(a) && vivas.get(casa(a)), so = l && l.length < 2;
    const busca = v => { for (const j of vis) { if (so && casa(j) !== casa(a)) continue; const h = a.z0 - j.g; if (h < (v ? -.45 : -.15) || h > (v ? 3 : ALTO)) continue; const b = { ...j, z0: a.z0, meio: MEIA, larg: a.larg, perto: perto(j) }; if (!livre(b)) continue; const s = h > .35 ? v ? firme(b) : escada(b) : null; if (h > .35 && !s) continue; const w = (s ? 40 + 3 * s.z.length : 0) + (b.nx * a.nx + b.nz * a.nz > .97 ? 0 : 100) + (livre(b, 3) ? 0 : 25) + Math.hypot(X(b, b.um, 0) - X(a, a.um, 0), Z(b, b.um, 0) - Z(a, a.um, 0)); if (!m || w < m.w) m = { w, j, b, s }; } };
    // a única porta do prédio não vira janela: a escada que couber, no vão dela ou em outro, ou a porta no pavimento de baixo
    busca(false); if (!m && so) { if ((e = firme(a))) { faz(a, e); feitas.push(a); conta.unicas = (conta.unicas || 0) + 1; continue; } busca(true); if (!m && !(baixa = terreo(a))) { if ((e = piso(a))) faz(a, e); conta.unicas = (conta.unicas || 0) + 1; continue; } }
    if (!m && l) l.splice(l.findIndex(b => Math.abs(b.um - a.um) < .3 && Math.abs(b.d - a.d) < .1 && Math.abs(b.z0 - a.z0) < .05), 1);
    const porta = a.pecas.filter(t => !fora.has(t) && !a.pano.includes(t) && Math.max(p[t * 9 + 1], p[t * 9 + 4], p[t * 9 + 7]) > a.z0 + .5); for (const t of a.pano) fora.add(t);
    if (m) { const J = grupo(m.j), h = m.s ? 0 : m.b.g + .02 - a.z0; m.j.usada = true; leva(J, m.j, a); leva(porta, a, m.b, h); if (m.s) faz(m.b, m.s); conta.muda = (conta.muda || 0) + 1; continue; }
    if (baixa) { const i0 = p.length / 9; for (const t of porta) { for (let i = 0; i < 9; i++) p.push(p[t * 9 + i]); for (let i = 0; i < 12; i++) { n.push(n[t * 12 + i]); k.push(k[t * 12 + i]); } } leva(porta.map((_, i) => i0 + i), a, baixa, baixa.g + .02 - a.z0); conta.unicas = (conta.unicas || 0) + 1; }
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
