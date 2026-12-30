// Confere os loteamentos novos (site/novos.js) grupo a grupo, no navegador, com o chão de verdade:
//   1 genérico que uma zona "novos" tira e ninguém desenha no lugar     2 parede mais de 1 m fora do contorno de colisão
//   3 colisão mais de 2 m longe de qualquer parede                      4 trecho de muro ou cerca sem colisão
//   5 alguma coisa mais de 0,5 m sobre o asfalto, entre 0,35 e 2,4 m de altura
//   node _scripts/novos_check.cjs [--check] [--so=3,14] [saida.json]    --check: sai com erro se algum item não der zero
// Rodar depois de _scripts/novos.py e zonas.mjs. Precisa do Chrome com placa de vídeo e do playwright.
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'C:/Users/epuhl/source/repos/ferramentas/navegador/node_modules/playwright');
const site = path.join(__dirname, '../site'), porta = process.env.PORTA || '8975', checa = process.argv.includes('--check'), saida = process.argv.slice(2).find(a => a.endsWith('.json'));
const so = (process.argv.find(a => a.startsWith('--so=')) || '').slice(5).split(',').filter(Boolean).map(Number);
const zonas = JSON.parse(fs.readFileSync(path.join(site, 'dados/zonas.json'), 'utf8')).z.filter(z => z.m === 'novos').map(z => { let k = 0; return { so: z.so, g: z.g.map(d => k += d) }; });
const srv = require('child_process').spawn('python', ['-m', 'http.server', porta, '--bind', '127.0.0.1', '--directory', site], { stdio: 'ignore' });

// roda na página
async function confere({ g, tirados }) {
  const { montaNovos, parte, formaDe } = await import('./novos.js'), { DADOS } = await import('./novos_dados.js'), chao = window.voo.chao;
  const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
  const dseg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
  const borda = (r, x, y) => Math.min(...r.map((a, i) => dseg(x, y, a, r[(i + 1) % r.length])));
  const beira = r => r.flatMap((a, i) => { const b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .4) || 1; return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
  const d = DADOS[g], paredes = [], col = [], obras = [], muros = [];
  const k = { parede(anel, z0, alt) { paredes.push({ anel, z0, zt: z0 + alt }); }, bateP(r, z) { if (z > -1e8) col.push({ r, z, x0: Math.min(...r.map(q => q[0])), x1: Math.max(...r.map(q => q[0])), y0: Math.min(...r.map(q => q[1])), y1: Math.max(...r.map(q => q[1])) }); }, muro(a, b) { muros.push([a, b]); }, arvore() {}, acaba() {}, poe(O) { obras.push(O); } };
  for (const _ of montaNovos({ chao, so: g })(k)) ;
  const emCol = (x, y, m) => col.some(c => x > c.x0 - m && x < c.x1 + m && y > c.y0 - m && y < c.y1 + m && (dentro(c.r, x, y) || m > 0 && borda(c.r, x, y) <= m));
  const asfalto = (x, y) => d.r.reduce((m, s) => Math.max(m, s[4] / 2 - dseg(x, y, [s[0], s[1]], [s[2], s[3]])), -1);
  const out = { so: g, n: d.p.length, muros: muros.length, semDesenho: [], fora: [], vazio: [], muroSemColisao: [], rua: [] }, r1 = v => Math.round(v * 10) / 10;

  // 1: o genérico tirado tem de estar desenhado (ele mesmo, ou mais da metade coberto)
  const P = parte(g), meus = new Set(d.p.map(c => c[0]));
  const desenhado = P.casas.map(c => c.r);
  for (const [id, anel] of tirados) {
    if (meus.has(id)) continue;
    let n = 0, m = 0; const X = anel.map(q => q[0]), Y = anel.map(q => q[1]);
    for (let x = Math.min(...X); x < Math.max(...X); x += 1) for (let y = Math.min(...Y); y < Math.max(...Y); y += 1) if (dentro(anel, x, y)) { n++; if (desenhado.some(r => dentro(r, x, y))) m++; }
    if (!n || m < n / 2) out.semDesenho.push([id, r1(anel[0][0]), r1(anel[0][1])]);
  }
  // 2 e 3: paredes contra o contorno de colisão
  for (const c of P.casas) {
    const f = formaDe(c, P.naPista), aneis = f ? f.aneis : [c.r];
    let fora = null, vazio = null;
    for (const an of aneis) for (const p of beira(an)) if (!emCol(...p, 1)) { fora = p; break; }
    for (const p of beira(c.r)) if (!aneis.some(an => dentro(an, ...p)) && Math.min(...aneis.map(an => borda(an, ...p))) > 2) { vazio = p; break; }
    if (fora) out.fora.push([c.id, r1(fora[0]), r1(fora[1])]);
    if (vazio) out.vazio.push([c.id, r1(vazio[0]), r1(vazio[1])]);
  }
  // 4
  for (const [a, b] of muros) { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (!emCol(x, y, .05)) out.muroSemColisao.push([r1(x), r1(y)]); }
  // 5
  const marca = new Set(), rua = (x, y, z, de) => { const h = z - chao(x, y); if (h <= .35 || h >= 2.4) return false; const e = asfalto(x, y); if (e <= .5) return false; const q = Math.round(x / 2) + ',' + Math.round(y / 2); if (!marca.has(q)) { marca.add(q); out.rua.push([r1(x), r1(y), r1(h), r1(e), de]); } return true; };
  for (const w of paredes) for (const p of beira(w.anel)) { const c = chao(...p), z = Math.max(w.z0, c + .4); if (z < Math.min(w.zt, c + 2.4)) rua(...p, z, 'parede'); }
  for (const O of obras) {
    const V = O.p;
    for (let t = 0; t < V.length; t += 9) {
      const v = [0, 3, 6].map(o => [V[t + o], -V[t + o + 2], V[t + o + 1]]);
      if (asfalto((v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3) < -.9 && v.every(q => asfalto(q[0], q[1]) <= -.9)) { if (Math.max(...[0, 1, 2].map(i => Math.hypot(v[i][0] - v[(i + 1) % 3][0], v[i][1] - v[(i + 1) % 3][1]))) < 3) continue; }
      const L = Math.max(...[0, 1, 2].map(i => Math.hypot(...[0, 1, 2].map(c => v[i][c] - v[(i + 1) % 3][c])))), N = Math.max(1, Math.ceil(L / .4));
      varre: for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const a = i / N, b = j / N, s = 1 - a - b, [x, y, z] = [0, 1, 2].map(c => v[0][c] * s + v[1][c] * a + v[2][c] * b); if (rua(x, y, z, [0, 1, 2].map(c => Math.round(O.k[t / 9 * 12 + c])).join())) break varre; }
    }
  }
  return out;
}

(async () => {
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  let erro = 1;
  try {
    const pg = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(); pg.on('pageerror', e => console.log('ERRO', e.message.slice(0, 200)));
    await pg.goto(`http://127.0.0.1:${porta}/`, { waitUntil: 'commit' }); await pg.waitForSelector('body.pronto', { timeout: 90000 }); await pg.evaluate(() => voo.render.setAnimationLoop(null));
    // contornos dos genéricos, como estão no predios.bin
    await pg.evaluate(async () => {
      let b = new Uint8Array(await (await fetch('dados/predios.bin')).arrayBuffer()); if (b[0] === 0x1f) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      const [N, T] = new Uint32Array(b.slice(0, 8).buffer), nn = b.subarray(8 + N, 8 + 2 * N), o = 8 + 8 * N, le = o => { const a = []; for (let k = 0, v = 0; k < T; k++) a.push(v = (v + ((b[o + k] << 8) | b[o + T + k])) & 65535); return a; }, px = le(o), py = le(o + 2 * T);
      const aneis = []; for (let k = 0, ip = 0; k < N; k++) { const r = []; for (let i = 0; i < nn[k]; i++, ip++) r.push([(px[ip] - 32768) / 5, (py[ip] - 32768) / 5]); aneis.push(r); }
      window.genericos = aneis;
    });
    const todos = [];
    for (const z of zonas) {
      if (so.length && !so.includes(z.so)) continue;
      const tirados = await pg.evaluate(ids => ids.map(i => [i, window.genericos[i]]), z.g);
      todos.push(await pg.evaluate(confere, { g: z.so, tirados }));
    }
    if (saida) fs.writeFileSync(saida, JSON.stringify(todos));
    const itens = [['semDesenho', '1 genérico tirado sem desenho'], ['fora', '2 parede > 1 m fora da colisão'], ['vazio', '3 colisão > 2 m no vazio'], ['muroSemColisao', '4 muro sem colisão'], ['rua', '5 sobre o asfalto (pontos)']];
    console.log(`${todos.length} grupos, ${todos.reduce((n, q) => n + q.n, 0)} prédios, ${todos.reduce((n, q) => n + q.muros, 0)} trechos de muro`);
    erro = 0;
    for (const [c, nome] of itens) { const l = todos.flatMap(q => q[c].map(v => [q.so, ...v])); console.log(`${nome}: ${l.length}`); for (const v of l.slice(0, 8)) console.log('    ' + v.join(' ')); if (l.length && checa) erro = 1; }
  } catch (e) { console.log('FALHA', e.message.slice(0, 400)); } finally { await b.close(); srv.kill(); process.exit(erro); }
})();
