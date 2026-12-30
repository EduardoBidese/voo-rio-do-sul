// Nada dentro das construções acrescentadas pela ortofoto de 2022 (predios_faltam.json): abre o site de verdade, chega perto de cada
// uma (as zonas e o que é sempre ligado montam como para o visitante) e lista toda geometria da cena que cai dentro do contorno acima
// do chão: árvore, palmeira, poste, muro, carro, placa, mesa, o que for. Ficam de fora o relevo e a própria malha dos genéricos.
//   node _scripts/intrusos.cjs [--check] [saida.json]      --check: sai com erro se houver caso que não esteja em intrusos_aceitos.json
//   --novos: em vez dessas, as construções dos loteamentos novos (site/novos_dados.js); novos.js é servido sem levantar as casas,
//   para sobrar só o que é posto em volta delas (quintal, muro, carro, pátio, árvore). --parte=k/n faz só um pedaço dos pontos.
// Precisa do Chrome com placa de vídeo e do playwright (PLAYWRIGHT=pasta do pacote, se não estiver no caminho do node).
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'C:/Users/epuhl/source/repos/ferramentas/navegador/node_modules/playwright');
const site = path.join(__dirname, '../site'), porta = process.env.PORTA || '8967', checa = process.argv.includes('--check'), saida = process.argv.slice(2).find(a => a.endsWith('.json'));
const novos = process.argv.includes('--novos'), [parte, partes] = ((process.argv.find(a => a.startsWith('--parte=')) || '').slice(8) || '1/1').split('/').map(Number);
const lista = novos ? JSON.parse(fs.readFileSync(path.join(site, 'novos_dados.js'), 'utf8').split('export const DADOS = ')[1].trim().replace(/;$/, '')).flatMap(g => g.p.map(([id, z0, zt, ...v]) => ({ c: v.flatMap((x, k) => k % 2 ? [] : [[x, v[k + 1]]]) })))
  : JSON.parse(fs.readFileSync(path.join(__dirname, 'predios_faltam.json'), 'utf8')).p;
const pecas = lista.map((p, i) => { const xs = p.c.map(q => q[0]), ys = p.c.map(q => q[1]); return { i, c: p.c, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; });
const pontos = [];      // de onde olhar: cada peça a menos de 90 m de um ponto
const so = (process.argv.find(a => a.startsWith('--so=')) || '').slice(5).split(',').filter(Boolean).map(Number);
for (const p of [...pecas].filter(p => !so.length || so.includes(p.i)).sort((a, b) => a.x - b.x || a.y - b.y)) { let s = pontos.find(s => Math.hypot(s.x - p.x, s.y - p.y) < 90); if (!s) pontos.push(s = { x: p.x, y: p.y, p: [] }); s.p.push(p); }
pontos.splice(0, pontos.length, ...pontos.filter((_, i) => Math.floor(i * partes / pontos.length) === parte - 1));
const srv = require('child_process').spawn('python', ['-m', 'http.server', porta, '--bind', '127.0.0.1', '--directory', site], { stdio: 'ignore' });

// roda na página: monta o que há em volta do ponto e varre a cena
async function olha({ x, y, p }) {
  const V = window.voo, dorme = m => new Promise(r => setTimeout(r, m));
  V.parado({ x, y, z: V.chao(x, y) + 45, rumo: 0, tilt: -1 });
  const perto = () => (V.zonas?.lista || []).filter(z => p.some(q => z.caixa[2] >= q.b[0] - 5 && z.caixa[0] <= q.b[2] + 5 && z.caixa[3] >= q.b[1] - 5 && z.caixa[1] <= q.b[3] + 5));
  const t0 = performance.now();
  for (let t = 0; performance.now() - t0 < 45000; t++) {
    V.passo(1 / 60); if (t % 10 === 0) { V.atualizaDetalhe(); await dorme(8); }
    if (t > 90 && !window.malhaInfo?.montando && perto().every(z => z.estado === 'dentro')) break;
  }
  const faltou = perto().filter(z => z.estado !== 'dentro').map(z => z.id);
  const fora = new Set(); for (const q of V.quadras) { fora.add(q.malha); fora.add(q.predios); }
  const zonaDe = new Map(); for (const z of V.zonas.lista) { if (z.grupo) zonaDe.set(z.grupo, z.id); for (const [g] of z.miudos || []) g.visible = true; }
  const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
  const folga = (r, x, y) => { let m = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], dx = r[i][0] - ax, dy = r[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return m; };
  // altura do telhado de cada peça: o que a colisão do genérico registra (o mais frequente numa grade, para um objeto alto não mandar)
  const teto = p.map(q => { const h = []; for (let a = q.b[0]; a <= q.b[2]; a += 1) for (let b = q.b[1]; b <= q.b[3]; b += 1) if (dentro(q.c, a, b)) { const t = V.topo(a, b); if (t > -1e8) h.push(Math.round(t * 10) / 10); } h.sort((a, b) => a - b); return h.length ? h[h.length * .3 | 0] : null; });
  const achado = new Map(), bx = [Math.min(...p.map(q => q.b[0])), Math.min(...p.map(q => q.b[1])), Math.max(...p.map(q => q.b[2])), Math.max(...p.map(q => q.b[3]))];
  V.cena.updateMatrixWorld(true);
  const varre = (o, zona) => {
    if (!o.visible || fora.has(o)) return; zona = zonaDe.get(o) || zona;
    if (o.isMesh || o.isLine) malha(o, zona);
    for (const f of o.children) varre(f, zona);
  };
  // árvores (iPos = x, chão, -y, altura; iCor.w = raio): a copa é posta pelo sombreador, então a conta é pelo tronco e pelo raio
  function copas(o, zona) {
    const P = o.geometry.attributes.iPos, C = o.geometry.attributes.iCor; if (!P || !C) return;
    for (let i = 0; i < P.count; i++) {
      const X = P.getX(i), Y = -P.getZ(i), base = P.getY(i), h = P.getW(i), r = Math.abs(C.getW(i)); if (X + r < bx[0] || X - r > bx[2] || Y + r < bx[1] || Y - r > bx[3]) continue;
      p.forEach((q, j) => {
        const d = folga(q.c, X, Y), tronco = dentro(q.c, X, Y), entra = tronco ? r + d : r - d; if (!tronco && (entra < .8 || teto[j] !== null && base + h * .4 > teto[j])) return;
        achado.set(q.i + '|' + (zona || 'sempre') + '|' + X + ' ' + Y, { peca: q.i, zona: zona || 'sempre ligado', nome: tronco ? 'árvore com o tronco dentro' : 'copa de árvore', entra: Math.round(entra * 10) / 10, raio: Math.round(r * 10) / 10, n: 1, x: X, y: Y, alto: h, acima: teto[j] === null ? 0 : base + h - teto[j], pts: new Set() });
      });
    }
  }
  function malha(o, zona) {
    const g = o.geometry, pos = g.attributes.position; if (g.isInstancedBufferGeometry) return copas(o, zona); if (!pos?.array) return;
    if (!g.boundingSphere) g.computeBoundingSphere(); const bs = g.boundingSphere; if (!bs || !isFinite(bs.radius)) return;
    const W = o.matrixWorld.elements, n = o.isInstancedMesh ? o.count : 1, I = o.isInstancedMesh ? o.instanceMatrix.array : null, idx = g.index?.array, ntri = (idx ? idx.length : pos.count) / 3 | 0;
    const M = new Float64Array(16);
    for (let k = 0; k < n; k++) {
      if (I) { for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) M[c * 4 + l] = W[l] * I[k * 16 + c * 4] + W[4 + l] * I[k * 16 + c * 4 + 1] + W[8 + l] * I[k * 16 + c * 4 + 2] + W[12 + l] * I[k * 16 + c * 4 + 3]; } else M.set(W);
      const c = bs.center, cx = M[0] * c.x + M[4] * c.y + M[8] * c.z + M[12], cz = M[2] * c.x + M[6] * c.y + M[10] * c.z + M[14], rr = bs.radius * Math.max(Math.hypot(M[0], M[1], M[2]), Math.hypot(M[4], M[5], M[6]), Math.hypot(M[8], M[9], M[10]));
      if (cx + rr < bx[0] || cx - rr > bx[2] || -cz + rr < bx[1] || -cz - rr > bx[3]) continue;
      for (let t = 0; t < ntri; t++) {
        const v = [];
        for (let e = 0; e < 3; e++) { const i = idx ? idx[t * 3 + e] : t * 3 + e, a = pos.getX(i), b = pos.getY(i), d = pos.getZ(i); v.push([M[0] * a + M[4] * b + M[8] * d + M[12], -(M[2] * a + M[6] * b + M[10] * d + M[14]), M[1] * a + M[5] * b + M[9] * d + M[13], i]); }
        const x0 = Math.min(v[0][0], v[1][0], v[2][0]), x1 = Math.max(v[0][0], v[1][0], v[2][0]), y0 = Math.min(v[0][1], v[1][1], v[2][1]), y1 = Math.max(v[0][1], v[1][1], v[2][1]);
        if (x1 < bx[0] || x0 > bx[2] || y1 < bx[1] || y0 > bx[3]) continue;
        p.forEach((q, j) => {
          if (x1 < q.b[0] || x0 > q.b[2] || y1 < q.b[1] || y0 > q.b[3]) return;
          const L = Math.max(x1 - x0, y1 - y0, Math.abs(v[0][2] - v[1][2]), Math.abs(v[0][2] - v[2][2])), N = Math.max(1, Math.min(60, Math.ceil(L / .4)));
          for (let u = 0; u <= N; u++) for (let w = 0; w <= N - u; w++) {
            const a = u / N, b = w / N, s = 1 - a - b, X = v[0][0] * s + v[1][0] * a + v[2][0] * b, Y = v[0][1] * s + v[1][1] * a + v[2][1] * b, H = v[0][2] * s + v[1][2] * a + v[2][2] * b;
            if (!dentro(q.c, X, Y) || folga(q.c, X, Y) < .3) continue;
            const alto = H - V.chao(X, Y); if (alto < .5 || alto > 80 || alto > 38 && Math.hypot(X - V.drone.x, Y - V.drone.y) < 6) continue;      // acima de 80 m é céu; em volta de V.drone está o próprio drone (na beira da área de voo ele não fica sobre o ponto)
            const chave = q.i + '|' + (zona || 'sempre') + '|' + o.id;
            let f = achado.get(chave);
            if (!f) { const cor = g.attributes.aCor || g.attributes.color; achado.set(chave, f = { peca: q.i, zona: zona || 'sempre ligado', malha: o.id, nome: o.name || o.parent?.name || '', inst: o.isInstancedMesh ? o.count : 0, tris: ntri, atrib: Object.keys(g.attributes).join(), cor: cor ? [0, 1, 2].map(e => Math.round(cor.array[v[0][3] * cor.itemSize + e] * (cor.array instanceof Float32Array ? 255 : 1))) : null, n: 0, x: 0, y: 0, alto: 0, acima: -99, caixa: [1e9, 1e9, -1e9, -1e9], cores: {}, pts: new Set() }); }
            f.pts.add(Math.round(X * 4) / 4 + ' ' + Math.round(Y * 4) / 4);
            { const b4 = f.caixa; b4[0] = Math.min(b4[0], X); b4[1] = Math.min(b4[1], Y); b4[2] = Math.max(b4[2], X); b4[3] = Math.max(b4[3], Y); const cor = g.attributes.aCor || g.attributes.color; if (cor) { const k3 = [0, 1, 2].map(e => Math.round(cor.array[v[0][3] * cor.itemSize + e] * (cor.array instanceof Float32Array ? 255 : 1))).join(' ') + ' h' + Math.round(alto); f.cores[k3] = (f.cores[k3] || 0) + 1; } }
            f.n++; f.x += X; f.y += Y; f.alto = Math.max(f.alto, alto); if (teto[j] !== null) f.acima = Math.max(f.acima, H - teto[j]);
          }
        });
      }
    }
  }
  varre(V.cena, null);
  return { faltou, casos: [...achado.values()].map(f => ({ ...f, x: Math.round(f.x / f.n * 10) / 10, y: Math.round(f.y / f.n * 10) / 10, pts: [...f.pts].map(s => s.split(' ').map(Number)), alto: Math.round(f.alto * 10) / 10, acima: Math.round(f.acima * 10) / 10 })) };
}

(async () => {
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  let erro = 0;
  try {
    const pg = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(); pg.on('pageerror', e => console.log('ERRO', e.message.slice(0, 200)));
    if (novos) await pg.route('**/novos.js', async rota => { const t = fs.readFileSync(path.join(site, 'novos.js'), 'utf8'), de = /const topo = grande \? galpao\(.*\);/; if (!de.test(t)) throw new Error('novos.js mudou: ajustar o --novos'); await rota.fulfill({ contentType: 'text/javascript', body: t.replace(de, 'const topo = c.zt;') }); });
    const abre = async () => { await pg.goto(`http://127.0.0.1:${porta}/`, { waitUntil: 'commit' }); await pg.waitForSelector('body.pronto', { timeout: 90000 }); await pg.evaluate(() => { voo.render.setAnimationLoop(null); voo.decola(); }); };
    await abre();
    const casos = [], faltou = [];
    for (let k = 0; k < pontos.length; k++) { const s = pontos[k], r = await pg.evaluate(olha, s); casos.push(...r.casos); if (r.faltou.length) faltou.push([Math.round(s.x), Math.round(s.y), r.faltou]); console.log(`${k + 1}/${pontos.length} (${Math.round(s.x)}, ${Math.round(s.y)}) ${s.p.length} peças, ${r.casos.length} casos ${r.faltou}`); }
    if (saida) fs.writeFileSync(saida, JSON.stringify({ casos, faltou }, null, 1));
    const f = path.join(__dirname, 'intrusos_aceitos.json'), aceitos = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
    const restam = casos.filter(c => !aceitos.some(a => Math.hypot(a.x - c.x, a.y - c.y) < 2 && a.zona === c.zona));
    console.log('intrusos:', casos.length, '| novos:', restam.length, '| zonas que não montaram:', faltou.length);
    for (const c of restam) console.log(`  peça ${c.peca} (${c.x}, ${c.y}) ${c.zona}: ${c.alto} m do chão, ${c.acima} m em relação ao telhado${c.raio ? `, ${c.nome}, entra ${c.entra} m, raio ${c.raio}` : ''}`);
    erro = checa && (restam.length || faltou.length) ? 1 : 0;
  } catch (e) { console.log('FALHA', e.message.slice(0, 400)); erro = 1; } finally { await b.close(); srv.kill(); process.exit(erro); }
})();
