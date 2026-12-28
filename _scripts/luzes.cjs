// Postes e mastros ilustrativos da noite (site/luzes_lugares.js) em lugar livre: abre o site de verdade, chega perto de cada grupo
// e acusa os que ficam dentro de construção (ou de qualquer geometria acima do chão: telhado, pista elevada, carro), dentro de
// copa de árvore, no leito de rua ou na água.
//   node _scripts/luzes.cjs [--check] [--acha] [--de=N]     --check: sai com erro se houver caso; --acha: sugere o lugar livre; --de: continua do grupo N (para em ~1 min)
// Precisa do Chrome com placa de vídeo e do playwright (PLAYWRIGHT=pasta do pacote, se não estiver no caminho do node).
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'C:/Users/epuhl/source/repos/ferramentas/navegador/node_modules/playwright');
const site = path.join(__dirname, '../site'), porta = process.env.PORTA || '8971', checa = process.argv.includes('--check'), de = +(process.argv.find(a => a.startsWith('--de=')) || '--de=0').slice(5);
const srv = require('child_process').spawn('python', ['-m', 'http.server', porta, '--bind', '127.0.0.1', '--directory', site], { stdio: 'ignore' });

// roda na página
async function olha([P, acha]) {
  const V = window.voo, T = await import('./vendor/three.min.js'), dorme = m => new Promise(r => setTimeout(r, m));
  const x = P.reduce((s, p) => s + p[0], 0) / P.length, y = P.reduce((s, p) => s + p[1], 0) / P.length;
  V.parado({ x, y, z: V.chao(x, y) + 70, rumo: 0, tilt: -1.3 });
  const perto = () => (V.zonas?.lista || []).filter(z => P.some(p => p[0] >= z.caixa[0] - 5 && p[0] <= z.caixa[2] + 5 && p[1] >= z.caixa[1] - 5 && p[1] <= z.caixa[3] + 5));
  const t0 = performance.now();
  for (let t = 0; performance.now() - t0 < 20000; t++) {
    V.passo(1 / 60); if (t % 10 === 0) { V.atualizaDetalhe(); await dorme(8); }
    if (t > 90 && !window.malhaInfo?.montando && perto().every(z => z.estado === 'dentro')) break;
  }
  for (const z of V.zonas.lista) for (const [g] of z.miudos || []) g.visible = true;
  V.cena.updateMatrixWorld();
  const malhas = [], copas = [];
  V.cena.traverse(o => {
    const g = o.geometry; if (!o.isMesh || !g) return;
    if (g.isInstancedBufferGeometry) { if (g.attributes.iPos && g.attributes.iCor) copas.push(g); return; }
    const m = o.material; if (m.isShaderMaterial || (m.isMeshBasicMaterial && m.color.getHex() === 0x1b1e26)) return;   // céu e os próprios mastros
    for (let q = o; q; q = q.parent) if (q === V.drone || !q.visible) return;
    malhas.push(o);
  });
  const vias = await (await fetch('dados/vias.json')).json(), agua = await createImageBitmap(await (await fetch('fotos22/agua.webp')).blob());
  const tela = new OffscreenCanvas(agua.width, agua.height).getContext('2d', { willReadFrequently: true }); tela.drawImage(agua, 0, 0);
  const R = 5200, naAgua = (x, y) => tela.getImageData((x + R) / (2 * R) * agua.width, (R - y) / (2 * R) * agua.height, 1, 1).data[0] > 128;
  const trechos = []; for (const a of Object.values(vias)) for (const [tipo, larg, , , c] of a.v || []) if (!/pedestrian|footway|path|cycleway|steps|track/.test(tipo)) for (let i = 0; i + 3 < c.length; i += 2) trechos.push([c[i], c[i + 1], c[i + 2], c[i + 3], larg / 2]);
  const dist = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
  const raio = new T.Raycaster(); raio.camera = V.cam; const baixo = new T.Vector3(0, -1, 0), achados = [];
  const arvores = []; for (const g of copas) { const A = g.attributes.iPos, C = g.attributes.iCor; for (let i = 0; i < g.instanceCount; i++) if (Math.hypot(A.getX(i) - x, -A.getZ(i) - y) < 250) arvores.push([A.getX(i), -A.getZ(i), Math.abs(C.getW(i)) || Math.min(A.getW(i) * .3, 5)]); }
  const confere = (x, y) => {
    const casos = [];
    let alto = 0;
    for (let i = 0; i < 9 && !alto; i++) { const px = i ? x + .7 * Math.cos(i * .785) : x, py = i ? y + .7 * Math.sin(i * .785) : y, c = V.chao(px, py);
      raio.set(new T.Vector3(px, c + 60, -py), baixo); raio.far = 59.6;
      for (const o of malhas) { let hs; try { hs = raio.intersectObject(o, false); } catch { continue; } if (hs.length && hs[0].point.y - c > .4) { alto = hs[0].point.y - c; break; } } }
    if (alto) casos.push('geometria a ' + alto.toFixed(1) + ' m');
    if (arvores.some(([ax, ay, r]) => Math.hypot(ax - x, ay - y) < r)) casos.push('dentro de copa');
    if (trechos.some(([ax, ay, bx, by, m]) => dist(x, y, ax, ay, bx, by) < m - .3)) casos.push('no leito da rua');
    if (naAgua(x, y)) casos.push('na água');
    return casos;
  };
  for (const [x, y, , h, nome] of P) {
    const casos = confere(x, y); if (!casos.length) continue;
    let livre = null;       // com --acha: o lugar livre mais perto, em anéis de 1 m
    for (let r = 1; acha && r <= 14 && !livre; r++) for (let k = 0; k < 16 && !livre; k++) { const a = Math.round((x + r * Math.cos(k * .3927)) * 2) / 2, b = Math.round((y + r * Math.sin(k * .3927)) * 2) / 2; if (!confere(a, b).length) livre = [a, b]; }
    achados.push({ x, y, h, nome, casos, livre });
  }
  return { achados, faltou: perto().filter(z => z.estado !== 'dentro').map(z => z.id), malhas: malhas.length, copas: copas.length };
}

(async () => {
  let ruins = 0;
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const p = await (await b.newContext({ viewport: { width: 480, height: 270 } })).newPage(); p.setDefaultTimeout(45000);
    for (let n = 0; ; n++) try { await p.goto(`http://127.0.0.1:${porta}/`, { waitUntil: 'commit' }); break; } catch (e) { if (n > 20) throw e; await p.waitForTimeout(300); }   // o servidor ainda subindo
    await p.waitForSelector('body.pronto'); await p.waitForFunction(() => window.voo?.render); await p.evaluate(() => voo.render.setAnimationLoop(null));
    const todos = await p.evaluate(async () => { const { lugares } = await import('./luzes_lugares.js'), L = lugares(voo.chao); return [...L.postes.map(q => [...q.slice(0, 4), 'poste']), ...L.refletores.map(q => [...q.slice(0, 4), 'mastro'])]; });
    const grupos = []; for (const q of [...todos].sort((a, b) => a[0] - b[0] || a[1] - b[1])) { let g = grupos.find(g => Math.hypot(g[0][0] - q[0], g[0][1] - q[1]) < 110); if (!g) grupos.push(g = []); g.push(q); }
    let i = de; const t0 = Date.now();
    for (; i < grupos.length && Date.now() - t0 < 25000; i++) {
      const r = await p.evaluate(olha, [grupos[i], process.argv.includes('--acha')]); ruins += r.achados.length;
      for (const a of r.achados) console.log(`${a.nome} (${a.x}, ${a.y}) ${a.h} m: ${a.casos.join(', ')}${a.livre ? ` -> livre em (${a.livre.join(', ')})` : ''}`);
      if (r.faltou.length) console.log('grupo', i, 'zonas que não montaram:', r.faltou.join(','));
    }
    console.log(`${todos.length} luzes em ${grupos.length} grupos; conferidos ${de} a ${i - 1}; ${ruins} caso(s)${i < grupos.length ? `; continuar com --de=${i}` : ''}`);
  } catch (e) { console.log('FALHA', e.message.slice(0, 500)); ruins++; } finally { await b.close(); srv.kill(); process.exit(checa && ruins ? 1 : 0); }
})();
