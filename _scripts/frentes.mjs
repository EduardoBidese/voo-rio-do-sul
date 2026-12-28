// Para onde cada prédio genérico dá frente: grava site/dados/frentes.bin, que o montaPredios (app.js) lê para pôr garagem, portão e vitrine só na parede da rua.
//   node _scripts/frentes.mjs                      grava (abre o site uma vez no Chrome: a porta depende do terreno, do estilo e dos vãos que o app dá a cada parede)
//   node _scripts/frentes.mjs --check              não grava nem abre navegador; sai com 1 se os contornos ou as frentes mudaram
//   node _scripts/frentes.mjs --check --portas     confere também o vão da porta, no Chrome
// Rodar de novo sempre que mudar dados/predios.bin, o relevo, a malha de ruas (exportar.py malha) ou o sorteio do montaPredios. Contorno mudado, o app avisa no console e volta ao sorteio sem rua.
// Parede de rua: olha para uma pista a até ALCANCE metros do meio-fio, sem outro prédio no caminho. Vale a rua mais próxima e, na esquina, também a outra (FOLGA).
// Estacionamento, acesso interno e estrada de terra só contam quando não há rua. Sem parede de rua é casa de fundos: marca só a que mais se volta para a rua mais próxima, entre as que não estão encostadas no vizinho.
// Formato (gzip): resumo dos contornos u32 (resumoPredios), T u32, T bytes na ordem dos vértices do predios.bin; o byte é o da parede que sai do vértice.
// Bits 3 e 4: 0 fundo ou lado, 1 rua, 2 rua principal, 3 parede da porta de uma casa de fundos. Bits 0 a 2: o `cod` do sombreador, descrito no app.js.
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
const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
/** (k, x, y) => o ponto cai dentro de outro prédio? */
function vizinho(P) { const cx = r => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; }, G = grade(P.map((_, k) => k), 20, k => cx(P[k]));
  return (k, x, y) => (G.get(Math.floor(x / 20) * 4096 + Math.floor(y / 20)) || []).some(j => j !== k && dentro(P[j], x, y)); }
const coberto = (viz, k, x, y, nx, ny) => viz(k, x + nx * .6, y + ny * .6) || viz(k, x + nx * .25, y + ny * .25);      // sem 60 cm livres, a porta não se vê
export function frentes({ N, T, P, ini }, ruas, de0 = 0, ate = N) {
  const area2 = r => r.reduce((t, a, i) => { const c = r[(i + 1) % r.length]; return t + a[0] * c[1] - a[1] * c[0]; }, 0), sai = new Uint8Array(T), conta = { rua: 0, fundos: 0, esquina: 0, isolado: 0, presa: 0 }, viz = vizinho(P);
  const GR = grade(ruas, 50, caixaSeg), par = []; P.forEach((r, k) => { if (Math.abs(area2(r)) > 24) r.forEach((a, i) => { const c = r[(i + 1) % r.length]; par.push([a[0], a[1], c[0], c[1], k]); }); }); const GP = grade(par, 15, caixaSeg);
  const tampado = (k, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), vistos = new Set(); for (let t = 0; t <= l; t += 7) { const x = Math.floor((a[0] + (b[0] - a[0]) * t / l) / 15), y = Math.floor((a[1] + (b[1] - a[1]) * t / l) / 15); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) vistos.add((x + i) * 4096 + y + j); } for (const c of vistos) for (const s of GP.get(c) || []) if (s[4] !== k && cruza(a, b, s)) return true; return false; };
  for (let k = de0; k < ate; k++) {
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
    if (!l.length) l = olha(LONGE); conta.fundos++; if (!l.length) conta.isolado++;
    for (const f of faces) f.tapa = [.2, .35, .5, .65, .8].filter(t => coberto(viz, k, f.a[0] + f.dx * t, f.a[1] + f.dy * t, f.nx, f.ny)).length;      // 4 ou 5: encostada no vizinho
    const nota = v => v.sec * 1e4 + v.d + (v.f.l < 2.4) * 20 + (v.f.tapa > 1) * 1e3, v = l.filter(v => v.f.tapa < 4).sort((a, b) => nota(a) - nota(b))[0], f = v?.f || faces.filter(f => f.tapa < 4).sort((a, b) => (a.tapa > 1) - (b.tapa > 1) || b.l - a.l)[0]; if (f) sai[ini[k] + f.i] = 3; else conta.presa++;
  } return { sai, conta };
}
const INDUSTRIAIS = [[-3368.8, -3890.3], [-3439, -3791], [-3318, -3836]];      // estruturas de pátio industrial que o contorno desenharia como prédio: galpão de chapa com um portão
function semPortas({ T, P, ini }, sai) {      // o byte sem o vão da porta: 7 onde não há rua, chapa nas industriais
  const b = new Uint8Array(T); for (let i = 0; i < T; i++) b[i] = sai[i] << 3 | (sai[i] === 1 || sai[i] === 2 ? 0 : 7);
  P.forEach((r, k) => { if (!INDUSTRIAIS.some(p => dentro(r, p[0], p[1]))) return; let falta = true; for (let i = ini[k]; i < ini[k + 1]; i++) { const porta = falta && sai[i] > 1; if (porta) falta = false; b[i] = sai[i] << 3 | (porta ? 6 : 5); } }); return b;
}
// as paredes como o app as montou, uma por linha: ax ay cx cy vão0 vão1 v0 v1 chão0 chão1 estilo tom andares
async function paredes(arq) {
  const { createRequire } = await import('node:module'), { spawn } = await import('node:child_process'), { fileURLToPath } = await import('node:url');
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'C:/Users/epuhl/source/repos/ferramentas/navegador/node_modules/playwright'), porta = process.env.PORTA || '18590';
  const srv = spawn('python', ['-m', 'http.server', porta, '--bind', '127.0.0.1', '--directory', fileURLToPath(new URL('../site', import.meta.url))], { stdio: 'ignore' }); let nav;
  try { await new Promise(r => setTimeout(r, 1500)); nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); const p = await nav.newPage({ viewport: { width: 400, height: 300 } });
    await p.route('**/frentes.bin*', r => r.fulfill({ body: Buffer.from(gzipSync(arq)), contentType: 'application/octet-stream' })); await p.goto(`http://127.0.0.1:${porta}/`, { waitUntil: 'commit', timeout: 60000 }); await p.waitForSelector('body.pronto', { timeout: 180000 });
    return JSON.parse(await p.evaluate(() => { const L = []; for (const q of voo.quadras) { const g = q.predios?.geometry; if (!g) continue; const P = g.attributes.position.array, U = g.attributes.aUV.array, I = g.attributes.aInf.array, S = g.attributes.aSolo, n = P.length / 3, d = v => Math.round(v * 10) / 10;
      for (let v = 0; v < n;) { if (I[v * 4]) { v++; continue; } L.push([d(P[v * 3]), d(-P[v * 3 + 2]), d(P[v * 3 + 3]), d(-P[v * 3 + 5]), U[v * 2], U[v * 2 + 2], U[v * 2 + 1], U[v * 2 + 5], S.getX(v), S.getX(v + 1), I[v * 4 + 1], I[v * 4 + 2], I[v * 4 + 3]]); v += 4; } } return JSON.stringify(L); }));
  } finally { await nav?.close(); srv.kill(); }
}
const resto = v => v - Math.floor(v), sorteio = (x, y) => { let a = resto(x * .1031), b = resto(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return resto((a + b) * c); };      // o h21 do sombreador
/** topo: o alto da parede, em andares; tapada(j, x): o ponto x (0 a 1) do vão j está encostado no vizinho.
 *  a parede (vãos v0 a v0 + nb, chão de sa a sc em 1/32 de andar) já mostra porta com o sorteio do sombreador? null. Senão, o vão em que cabe uma: [vão ou -1, folga]; de 2 para
 *  cima, o chão está longe do piso e a porta é desenhada à parte, da altura do chão */
function portaNaFrente(v0, nb, sa, sc, est, ter, emb, tom, na, fundos, topo, tapada) {
  let vao = -1, folga = 9; for (let j = 0; j < nb; j++) {
    const base = (sa + (sc - sa) * (j + .5) / nb) / 32, s = base + .04, x = v0 + j + tom * 3; let d = Math.abs(base) + Math.abs((j + .5) / nb - .5) * .02;
    if (tapada(j, .81) || ter && tapada(j, .26)) continue;      // onde o atlas põe a porta
    if (emb && s < -.2) { if (!fundos && base * -3 >= 2.6 && tom * .271 % 1 < .35 && sorteio(x, 5) < .3) return null; }
    else if (s <= .3) { const linha = ter ? 4 : est; if (linha === 4 || linha === 2) { const c = Math.floor(sorteio(x, linha * 7 + (est === 3 ? 0 : tom)) * 4); if (c === 1 || linha === 4 && c === 3) return null; } }
    if (s < -.2 || s >= .3) d = base + .75 > Math.min(na, topo) ? 9 : d + 2; if (d < folga) { folga = d; vao = v0 + j; } }
  return [vao, folga];
}
function poePortas({ P, ini }, sai, b, L) {
  const viz = vizinho(P);      // uma porta garantida na principal ou, se o terreno não deixa, na outra que dá para a rua; na casa de fundos, na parede marcada
  const par = new Map(), chave = (a, c) => [...a, ...c].map(v => v.toFixed(1)).join(); for (const w of L) { const c = chave([w[0], w[1]], [w[2], w[3]]); if (!par.has(c)) par.set(c, w); }
  P.forEach((r, k) => { const m = r.length, i0 = ini[k]; if ([5, 6].includes(b[i0] & 7)) return; const vira = r.reduce((t, a, i) => { const c = r[(i + 1) % m]; return t + a[0] * c[1] - a[1] * c[0]; }, 0) < 0; let alvo = null;
    for (let n = 0; n < m; n++) { const i = vira ? (2 * m - 2 - n) % m : n, f = sai[i0 + i]; if (!f) continue; const a = r[i], c = r[(i + 1) % m], l = Math.hypot(c[0] - a[0], c[1] - a[1]), w = l < 1.6 ? null : par.get(vira ? chave(c, a) : chave(a, c)); if (!w) continue;      // sem par: o app não desenha esse
      const [, , , , u0, u1, , v1, sa, sc, e, tom, na] = w, nb = Math.round(u1 - u0), dx = (w[2] - w[0]) / l, dy = (w[3] - w[1]) / l, p = portaNaFrente(Math.round(u0), nb, sa, sc, e & 3, e & 8, e & 16, tom, na, f === 3, v1, (j, x) => { const q = (j + x) / nb * l; return coberto(viz, k, w[0] + dx * q, w[1] + dy * q, dy, -dx); }); if (!p) return; const d = p[1] + (f === 1 ? .5 : 0) + (l < 2.4 ? 1 : 0); if (p[0] >= 0 && (!alvo || d < alvo.d)) alvo = { i: i0 + i, d, v: p[0] }; }
    if (alvo) b[alvo.i] = sai[alvo.i] << 3 | 1 + (alvo.v & 3); });
}
if (process.argv[1]?.endsWith('frentes.mjs')) {
  const checa = process.argv.includes('--check'), tudo = !checa || process.argv.includes('--portas'), D = lePredios(), { sai, conta } = frentes(D, leRuas()), b = new Uint8Array(8 + D.T), v = new DataView(b.buffer); v.setUint32(0, resumoPredios(D.px, D.py), true); v.setUint32(4, D.T, true); const corpo = b.subarray(8); corpo.set(semPortas(D, sai));
  console.log(`${D.N} prédios: ${conta.rua} de frente para a rua (${conta.esquina} de esquina), ${conta.fundos} de fundos (${conta.isolado} sem rua a ${LONGE} m, ${conta.presa} sem parede livre)`);
  if (tudo) { poePortas(D, sai, corpo, await paredes(b)); console.log(corpo.reduce((t, x) => t + ((x & 7) > 0 && (x & 7) < 5), 0), 'portas postas'); }
  const alvo = new URL('frentes.bin', DADOS); let atual = null; try { atual = gunzipSync(readFileSync(alvo)); } catch {}
  const porta = x => (x & 7) > 0 && (x & 7) < 5, igual = atual?.length === b.length && b.every((x, i) => x === atual[i] || !tudo && i > 7 && porta(atual[i]) && x >> 3 === atual[i] >> 3);
  if (checa) { console.log(igual ? 'frentes.bin em dia' + (tudo ? '' : ' (as portas não foram conferidas: --portas)') : 'frentes.bin VELHO: rode node _scripts/frentes.mjs'); process.exit(igual ? 0 : 1); }
  if (!igual) { const z = gzipSync(b, { level: 9 }); writeFileSync(alvo, z); console.log('frentes.bin gravado,', z.length, 'bytes'); } else console.log('frentes.bin já estava em dia');
}
