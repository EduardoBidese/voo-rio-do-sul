// Para onde cada prédio genérico dá frente: grava site/dados/frentes.bin, que o montaPredios (app.js) lê para pôr garagem, portão e vitrine só na parede da rua.
//   node _scripts/frentes.mjs            grava
//   node _scripts/frentes.mjs --check    não grava; sai com 1 se o arquivo estiver velho
// Rodar de novo sempre que mudar dados/predios.bin ou a malha de ruas (exportar.py malha). Sem isso o app avisa no console e volta ao sorteio sem rua.
// Parede de rua: olha para uma pista a até ALCANCE metros do meio-fio, sem outro prédio no caminho. Vale a rua mais próxima e, na esquina, também a outra (FOLGA).
// Estacionamento, acesso interno e estrada de terra só contam quando não há rua. Sem parede de rua é casa de fundos: marca só a que mais se volta para a rua mais próxima.
// Formato (gzip): resumo dos contornos u32 (resumoPredios), T u32, T bytes na ordem dos vértices do predios.bin; o byte é o da parede que sai do vértice:
// 0 fundo ou lado, 1 rua, 2 rua principal, 3 parede da porta de uma casa de fundos.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { gunzipSync, gzipSync } from 'node:zlib';
const DADOS = new URL('../site/dados/', import.meta.url), ALCANCE = 30, ALCANCE_GALPAO = 70, FOLGA = 6, LONGE = 150;
export function planos(b, o, n) { const a = new Uint16Array(n); for (let i = 0, v = 0; i < n; i++) a[i] = v = (v + ((b[o + i] << 8) | b[o + n + i])) & 65535; return a; }
export function resumoPredios(px, py) { let h = px.length; for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i] ^ py[i] << 16, 16777619) ^ h >>> 15; return h >>> 0; }      // o mesmo do app.js
export function lePredios(pasta = DADOS) {
  const b = new Uint8Array(gunzipSync(readFileSync(new URL('predios.bin', pasta)))), [N, T] = new Uint32Array(b.slice(0, 8).buffer), nn = b.subarray(8 + N, 8 + 2 * N), o = 8 + 8 * N;
  const px = planos(b, o, T), py = planos(b, o + 2 * T, T), P = [], ini = [0]; for (let k = 0, i = 0; k < N; k++) { const r = []; for (let e = i + nn[k]; i < e; i++) r.push([(px[i] - 32768) / 5, (py[i] - 32768) / 5]); P.push(r); ini.push(i); }
  return { b, N, T, px, py, P, ini };
}
export function leRuas(pasta = DADOS) {      // malha que a página desenha: [ax, ay, bx, by, meia largura, secundária], sem ponte nem elevado
  const S = new Map();
  for (const f of readdirSync(new URL('malha/', pasta))) { const m = /^(-?\d+)_(-?\d+)\.json$/.exec(f); if (!m) continue; const [i, j] = [m[1] * 400, m[2] * 400];
    for (const [t, w, , , fl, ...c] of JSON.parse(readFileSync(new URL('malha/' + f, pasta), 'utf8')).v) { if (fl & 1) continue;
      for (let k = 0; k + 3 < c.length; k += 2) { const s = [i + c[k] / 10, j + c[k + 1] / 10, i + c[k + 2] / 10, j + c[k + 3] / 10].map(v => Math.round(v * 10) / 10); if (Math.hypot(s[2] - s[0], s[3] - s[1]) > .05) S.set(s.join(), [...s, w / 20, t === 7 || t === 9 ? 1 : 0]); } } }
  return [...S.values()];
}
function grade(L, lado, caixa) { const G = new Map(); for (const s of L) { const [x0, y0, x1, y1] = caixa(s); for (let i = Math.floor(x0 / lado); i <= Math.floor(x1 / lado); i++) for (let j = Math.floor(y0 / lado); j <= Math.floor(y1 / lado); j++) { const c = i * 4096 + j; (G.get(c) || G.set(c, []).get(c)).push(s); } } return G; }
const caixaSeg = s => [Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])];
const cruza = (a, b, s) => { const f = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), c = [s[0], s[1]], d = [s[2], s[3]]; return f(a, b, c) * f(a, b, d) < 0 && f(c, d, a) * f(c, d, b) < 0; };
export function frentes({ N, T, P, ini }, ruas) {
  const area2 = r => r.reduce((t, a, i) => { const c = r[(i + 1) % r.length]; return t + a[0] * c[1] - a[1] * c[0]; }, 0), sai = new Uint8Array(T), conta = { rua: 0, fundos: 0, esquina: 0, isolado: 0 };
  const GR = grade(ruas, 50, caixaSeg), par = []; P.forEach((r, k) => { if (Math.abs(area2(r)) > 24) r.forEach((a, i) => { const c = r[(i + 1) % r.length]; par.push([a[0], a[1], c[0], c[1], k]); }); }); const GP = grade(par, 15, caixaSeg);
  const tampado = (k, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), vistos = new Set(); for (let t = 0; t <= l; t += 7) { const x = Math.floor((a[0] + (b[0] - a[0]) * t / l) / 15), y = Math.floor((a[1] + (b[1] - a[1]) * t / l) / 15); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) vistos.add((x + i) * 4096 + y + j); } for (const c of vistos) for (const s of GP.get(c) || []) if (s[4] !== k && cruza(a, b, s)) return true; return false; };
  for (let k = 0; k < N; k++) {
    const r = P[k], m = r.length, A = area2(r); if (Math.abs(A) < 6) continue; const vira = Math.sign(A), alcance = Math.abs(A) / 2 >= 300 ? ALCANCE_GALPAO : ALCANCE;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const faces = r.map((a, i) => { const c = r[(i + 1) % m], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); return { i, a, dx, dy, l, nx: dy / l * vira, ny: -dx / l * vira }; }).filter(f => f.l >= 1.6); if (!faces.length) continue;
    // de cada parede à pista mais próxima à frente dela: distância ao meio-fio, livre ou com prédio no caminho
    const olha = R => { const perto = new Set(); for (let i = Math.floor((x0 - R) / 50); i <= Math.floor((x1 + R) / 50); i++) for (let j = Math.floor((y0 - R) / 50); j <= Math.floor((y1 + R) / 50); j++) for (const s of GR.get(i * 4096 + j) || []) perto.add(s);
      const l = []; for (const f of faces) for (const sec of [0, 1]) { const ds = [], pts = f.l < 6 ? [.5] : [.2, .5, .8]; let melhor = null;
        for (const t of pts) { const p = [f.a[0] + f.dx * t + f.nx * .4, f.a[1] + f.dy * t + f.ny * .4]; let d = R, q = null;
          for (const [ax, ay, bx, by, w, se] of perto) { if (se !== sec) continue; const ux = bx - ax, uy = by - ay, v = Math.max(0, Math.min(1, ((p[0] - ax) * ux + (p[1] - ay) * uy) / (ux * ux + uy * uy))), ex = ax + ux * v - p[0], ey = ay + uy * v - p[1], D = Math.hypot(ex, ey); if (D - w < d && (ex * f.nx + ey * f.ny) >= .6 * D) { d = D - w; q = [p[0] + ex, p[1] + ey]; } }
          if (q) ds.push([d, p, q]); }
        if (!ds.length) continue; ds.sort((a, b) => a[0] - b[0]); melhor = ds[0][0]; l.push({ f, sec, d: melhor, ds }); } return l; };
    let l = olha(alcance).filter(v => v.d <= alcance); for (const v of l) v.livre = v.ds.filter(([, p, q]) => !tampado(k, p, q)).length * 2 >= v.ds.length;
    let de = l.filter(v => v.livre && !v.sec); if (!de.length) de = l.filter(v => v.livre && v.sec);
    if (de.length) { const d0 = Math.min(...de.map(v => v.d)); de = de.filter(v => v.d <= d0 + FOLGA).sort((a, b) => a.d + 40 / Math.min(a.f.l, 12) - b.d - 40 / Math.min(b.f.l, 12));      // a principal: perto da rua e larga
      de.forEach((v, n) => { sai[ini[k] + v.f.i] = n ? 1 : 2; }); conta.rua++; if (de.some(v => Math.abs(v.f.nx * de[0].f.nx + v.f.ny * de[0].f.ny) < .5)) conta.esquina++; continue; }
    if (!l.length) l = olha(LONGE); const v = l.sort((a, b) => a.sec - b.sec || a.d - b.d + (a.f.l < 2.4) * 20 - (b.f.l < 2.4) * 20)[0], f = v?.f || faces.reduce((a, c) => c.l > a.l ? c : a); conta.fundos++; if (!v) conta.isolado++; sai[ini[k] + f.i] = 3;
  } return { sai, conta };
}
if (process.argv[1]?.endsWith("frentes.mjs")) {
  const D = lePredios(), { sai, conta } = frentes(D, leRuas()), b = new Uint8Array(8 + D.T); new DataView(b.buffer).setUint32(0, resumoPredios(D.px, D.py), true); new DataView(b.buffer).setUint32(4, D.T, true); b.set(sai, 8);
  const alvo = new URL('frentes.bin', DADOS); let atual = null; try { atual = gunzipSync(readFileSync(alvo)); } catch {}
  const igual = atual && Buffer.compare(atual, Buffer.from(b)) === 0; console.log(`${D.N} prédios: ${conta.rua} de frente para a rua (${conta.esquina} de esquina), ${conta.fundos} de fundos (${conta.isolado} sem rua a ${LONGE} m)`);
  if (process.argv.includes('--check')) { console.log(igual ? 'frentes.bin em dia' : 'frentes.bin VELHO: rode node _scripts/frentes.mjs'); process.exit(igual ? 0 : 1); }
  if (!igual) { const z = gzipSync(b, { level: 9 }); writeFileSync(alvo, z); console.log('frentes.bin gravado,', z.length, 'bytes'); } else console.log('frentes.bin já estava em dia');
}
