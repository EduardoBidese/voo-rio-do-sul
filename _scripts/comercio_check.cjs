// Confere o comércio (site/comercio.js) no navegador, com o chão de verdade:
//   1 peça que não encosta no chão, na parede da loja nem em outra peça apoiada     2 peça dentro de um prédio
//   3 alguma coisa sobre o asfalto abaixo de 2,4 m                                  4 loja sem parede atrás
//   node _scripts/comercio_check.cjs [--check] [--calibra]
//   node _scripts/comercio_check.cjs --lajes [--de=N] [--check]    5 bandeira cruzando laje, sacada ou letreiro do próprio prédio
//   node _scripts/comercio_check.cjs --vivas [--de=N] [--check]    6 vértice animado (pessoas nas zonas) que o corte das lojas parou
// --calibra: mede, no prédio de zona já montado, onde está a parede de cada bandeira e grava _scripts/comercio_placas.json
// (depois: rodar comercio.py de novo e zonas.mjs). Precisa do Chrome com placa de vídeo e do playwright.
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'C:/Users/epuhl/source/repos/ferramentas/navegador/node_modules/playwright');
const site = path.join(__dirname, '../site'), porta = process.env.PORTA || '8977', checa = process.argv.includes('--check'), calibra = process.argv.includes('--calibra'), soLajes = process.argv.includes('--lajes'), soVivas = process.argv.includes('--vivas');
const zonas = JSON.parse(fs.readFileSync(path.join(site, 'dados/zonas.json'), 'utf8')).z;
const srv = require('child_process').spawn('python', ['-m', 'http.server', porta, '--bind', '127.0.0.1', '--directory', site], { stdio: 'ignore' });

// roda na página: monta cada parte num palco de mentira e mede as peças
async function confere({ contornos }) {
  const { montaComercio, vidaComercio, PARTES } = await import('./comercio.js'), { DADOS } = await import('./comercio_dados.js'), chao = window.voo.chao;
  const le = async u => { let b = new Uint8Array(await (await fetch(u)).arrayBuffer()); if (b[0] === 0x1f) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); return b; };
  const b = await le('dados/predios.bin'), [N, T] = new Uint32Array(b.slice(0, 8).buffer), nn = b.subarray(8 + N, 8 + 2 * N), o0 = 8 + 8 * N;
  const plano = o => { const a = []; for (let k = 0, v = 0; k < T; k++) a.push(v = (v + ((b[o + k] << 8) | b[o + T + k])) & 65535); return a; }, px = plano(o0), py = plano(o0 + 2 * T);
  const predios = []; const fora = new Set(contornos.tirados);
  for (let k = 0, ip = 0; k < N; k++) { const r = []; for (let i = 0; i < nn[k]; i++, ip++) r.push([(px[ip] - 32768) / 5, (py[ip] - 32768) / 5]); if (!fora.has(k) && r.length > 2) predios.push(r); }
  predios.push(...contornos.zonas);
  const G = new Map(); for (const r of predios) { const X = r.map(q => q[0]), Y = r.map(q => q[1]); for (let i = Math.floor(Math.min(...X) / 40); i <= Math.max(...X) / 40; i++) for (let j = Math.floor(Math.min(...Y) / 40); j <= Math.max(...Y) / 40; j++) { const c = i + ',' + j; (G.get(c) || G.set(c, []).get(c)).push(r); } }
  const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
  const dseg = (x, y, a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
  const onde = (x, y) => (G.get(Math.floor(x / 40) + ',' + Math.floor(y / 40)) || []).filter(r => dentro(r, x, y));
  const fundo = (r, x, y) => Math.min(...r.map((a, i) => dseg(x, y, a, r[(i + 1) % r.length])));
  const ruas = new Map();
  const malha = async (i, j) => { const c = i + '_' + j; if (!ruas.has(c)) { const r = await fetch(`dados/malha/${c}.json`), S = []; if (r.ok) for (const [, w, , , fl, ...q] of (await r.json()).v) if (!(fl & 1)) for (let k = 0; k < q.length - 3; k += 2) S.push([[i * 400 + q[k] / 10, j * 400 + q[k + 1] / 10], [i * 400 + q[k + 2] / 10, j * 400 + q[k + 3] / 10], w / 20]); ruas.set(c, S); } return ruas.get(c); };
  const asfalto = async (x, y) => { let m = -99; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, c, w] of await malha(Math.floor(x / 400) + i, Math.floor(y / 400) + j)) m = Math.max(m, w - dseg(x, y, a, c)); return m; };

  const out = { partes: PARTES, itens: 0, tris: 0, solidos: 0, flutua: [], dentro: [], rua: [], semParede: [] }, r1 = v => Math.round(v * 10) / 10;
  for (let so = 0; so < PARTES; so++) {
    const itens = DADOS[so]; out.itens += itens.length;
    const obras = [], cena = [], solidos = [];
    for (const _ of montaComercio({ chao, so })({ poe: O => obras.push(O) })) ;
    const v = vidaComercio({ cena: { add: m => cena.push(m) }, remendo: m => m, registra: (...a) => solidos.push(a), so }); let q = v.next(); while (!q.done) q = v.next();
    out.solidos += solidos.length;
    const tri = [];
    for (const O of obras) for (let t = 0; t < O.p.length; t += 9) tri.push([0, 3, 6].map(o => [O.p[t + o], -O.p[t + o + 2], O.p[t + o + 1]]));
    for (const m of cena) {
      if (m.isInstancedMesh) continue;
      const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
      for (let t = 0; t < n; t += 3) tri.push([0, 1, 2].map(o => { const i = I ? I.getX(t + o) : t + o; return [P.getX(i), -P.getZ(i), P.getY(i)]; }));
    }
    out.tris += tri.length;
    // pedaços ligados (vértices iguais)
    const pai = [], acha = i => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; }, visto = new Map();
    tri.forEach((t, i) => { pai[i] = i; for (const p of t) { const c = p.map(a => Math.round(a * 100)).join(); if (visto.has(c)) pai[acha(i)] = acha(visto.get(c)); else visto.set(c, i); } });
    const paredes = itens.map(it => { const [, , ax, ay, bx, by] = it, L = Math.hypot(bx - ax, by - ay); return { it, ax, ay, ux: (bx - ax) / L, uy: (by - ay) / L, L, d0: it[1] === 'placa' ? it[11] ?? 0 : 0 }; });
    const rel = (w, x, y) => [(x - w.ax) * w.ux + (y - w.ay) * w.uy, (x - w.ax) * w.uy - (y - w.ay) * w.ux];
    const pedacos = new Map();
    tri.forEach((t, i) => {
      const k = acha(i), P = pedacos.get(k) || pedacos.set(k, { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], apoio: false }).get(k);
      for (const p of t) {
        for (let c = 0; c < 3; c++) { P.min[c] = Math.min(P.min[c], p[c]); P.max[c] = Math.max(P.max[c], p[c]); }
        if (p[2] - chao(p[0], p[1]) <= .15) P.apoio = true;
        if (paredes.some(w => { const [u, d] = rel(w, p[0], p[1]); return u > -.2 && u < w.L + .2 && d > w.d0 - .15 && d < w.d0 + .2; })) P.apoio = true;
      }
    });
    const ps = [...pedacos.values()];
    for (let mudou = true; mudou;) { mudou = false; for (const a of ps) if (!a.apoio && ps.some(c => c.apoio && [0, 1, 2].every(k => a.min[k] <= c.max[k] + .03 && c.min[k] <= a.max[k] + .03))) a.apoio = mudou = true; }
    for (const a of ps) if (!a.apoio) out.flutua.push([so, r1(a.min[0]), r1(a.min[1]), r1(a.min[2] - chao(a.min[0], a.min[1]))]);
    // prédio e rua: vértices e meios dos triângulos
    const marca = new Set();
    const donos = paredes.map(w => onde(w.ax + w.ux * w.L / 2 - w.uy * .2, w.ay + w.uy * w.L / 2 + w.ux * .2));
    for (const t of tri) for (const p of [...t, [0, 1, 2].map(c => (t[0][c] + t[1][c] + t[2][c]) / 3)]) {
      const c = p.map(a => Math.round(a * 2)).join(); if (marca.has(c)) continue; marca.add(c);
      const [x, y, z] = p, h = z - chao(x, y);
      const w = paredes.reduce((m, w, i) => { const [u, d] = rel(w, x, y), s = Math.abs(d) + Math.max(0, -u, u - w.L) * 3; return s < m.s ? { s, i } : m; }, { s: 1e9, i: 0 }).i;
      for (const r of onde(x, y)) { const f = fundo(r, x, y); if (f > (donos[w].includes(r) ? .2 : .35) && !(paredes[w].it[1] !== 'loja' && donos[w].includes(r))) { out.dentro.push([so, paredes[w].it[0], r1(x), r1(y), r1(h), r1(f)]); break; } }
      if (h < 2.4) { const e = await asfalto(x, y); if (e > .3) out.rua.push([so, paredes[w].it[0], r1(x), r1(y), r1(h), r1(e)]); }
    }
    for (const w of paredes) if (w.it[1] === 'loja') { let n = 0; for (const f of [.08, .3, .5, .7, .92]) if (onde(w.ax + w.ux * w.L * f - w.uy * .2, w.ay + w.uy * w.L * f + w.ux * .2).length) n++; if (n < 4) out.semParede.push([so, w.it[0], r1(w.ax), r1(w.ay), n]); }
  }
  return out;
}

// roda na página: a distância da parede desenhada à linha do contorno, para cada bandeira
async function mede(it) {
  const THREE = await import('./vendor/three.min.js'), [, , ax, ay, bx, by, F, , , , v] = it, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = uy, ny = -ux;
  voo.parado({ x: (ax + bx) / 2 + nx * 25, y: (ay + by) / 2 + ny * 25, z: F + 12, rumo: Math.atan2(nx, -ny), tilt: 0 });
  for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 150)); if (i > 30 && !voo.zonas.ocupada()) break; }
  await new Promise(r => setTimeout(r, 300));
  const R = new THREE.Raycaster(); R.camera = voo.cam; voo.cena.updateMatrixWorld();
  const alvos = []; voo.cena.traverse(o => { if (o.isMesh && o.visible) alvos.push(o); });
  const tiro = (u, z) => { R.set(new THREE.Vector3(ax + ux * u + nx * 5, z, -(ay + uy * u + ny * 5)), new THREE.Vector3(-nx, 0, ny)); R.far = 6; const h = R.intersectObjects(alvos, false)[0]; return h ? 5 - h.distance : null; };
  // da rua, de um lado e do outro, o letreiro aparece
  const vista = (u, d0) => [[-3, 6], [3, 6], [-1.5, 3.5], [1.5, 3.5], [0, 4]].some(([du, longe]) => {
    const alvo = new THREE.Vector3(ax + ux * u + nx * (d0 + .5), F + 3.2, -(ay + uy * u + ny * (d0 + .5))), de = new THREE.Vector3(ax + ux * (u + du) + nx * (d0 + longe), F + 1.8, -(ay + uy * (u + du) + ny * (d0 + longe))), v = alvo.clone().sub(de), L = v.length();
    R.set(de, v.normalize()); R.far = L - .1; return !R.intersectObjects(alvos, false).length;
  });
  const diag = [];
  const cantos = v % 2 ? [.4, L - .4] : [L - .4, .4], us = [...cantos, 1, L - 1, 2, L - 2, L / 2, L * .3, L * .7].filter(u => u > .15 && u < L - .15);
  for (const u of us) {
    const d = [2.75, 3.15, 3.65].flatMap(h => [-.06, .06].map(e => tiro(u + e, F + h)));
    diag.push([Math.round(u * 10) / 10, ...d.map(x => x === null ? null : Math.round(x * 100) / 100)]);
    if (d.every(x => x !== null) && [0, 2, 4].every(i => Math.abs(d[i] - d[i + 1]) < .12) && Math.max(...d) > -.5 && Math.max(...d) < 2.2 && vista(u, Math.max(...d))) return [Math.round(Math.max(...d) * 100) / 100, Math.round(u * 100) / 100];
  }
  return { diag };
}

// roda na página (com o comércio desligado): a bandeira atravessa laje, marquise, sacada ou outro letreiro do prédio?
async function lajes(it) {
  const THREE = await import('./vendor/three.min.js'), [, , ax, ay, bx, by, F, , , rc, v] = it, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = uy, ny = -ux;
  const [d0 = .02, uf, dz = 0] = it.slice(11), u = uf ?? (v % 2 ? .4 : L - .4), d1 = d0 + Math.min(.95, Math.max(.6, rc - .2)), z0 = F + 2.59 + dz, z1 = F + 3.79 + dz;
  voo.parado({ x: ax + ux * u + nx * 18, y: ay + uy * u + ny * 18, z: F + 10, rumo: Math.atan2(nx, -ny), tilt: 0 });
  for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 150)); if (i > 30 && !voo.zonas.ocupada()) break; }
  const R = new THREE.Raycaster(); R.camera = voo.cam; voo.cena.updateMatrixWorld();
  const alvos = []; voo.cena.traverse(o => { if (o.isMesh && o.visible) alvos.push(o); });
  const P = (s, d, z) => new THREE.Vector3(ax + ux * (u + s) + nx * d, z, -(ay + uy * (u + s) + ny * d)), hits = [];
  const raio = (a, b) => { for (const [de, ate] of [[a, b], [b, a]]) { const dir = ate.clone().sub(de), l = dir.length(); R.set(de, dir.normalize()); R.far = l; for (const h of R.intersectObjects(alvos, false)) hits.push(Math.round((h.point.y - F) * 100) / 100); } };
  for (const s of [-.06, 0, .06]) for (let d = d0 + .12; d <= d1; d += .2) raio(P(s, d, z0), P(s, d, z1));
  for (let z = z0 + .05; z < z1; z += .22) raio(P(0, d0 + .1, z), P(0, d1, z));
  // por baixo: a primeira coisa sobre a calçada, para saber até onde a bandeira pode subir
  R.set(P(0, (d0 + d1) / 2, F + 1), new THREE.Vector3(0, 1, 0)); R.far = 5; const teto = R.intersectObjects(alvos, false)[0];
  return { cruza: hits.length, alturas: [...new Set(hits)].sort((a, b) => a - b).slice(0, 8), teto: teto ? Math.round((teto.distance + 1) * 100) / 100 : null };
}

// roda na página: quantos vértices de malha animada mudam de lugar em ~1,5 s, por zona, com a câmera em (x, y)
async function vivas([x, y]) {
  const perto = z => z.caixa && Math.hypot(Math.max(z.caixa[0] - x, 0, x - z.caixa[2]), Math.max(z.caixa[1] - y, 0, y - z.caixa[3])) < 60 && z.m !== 'comercio' && z.m !== 'postos';
  voo.parado({ x, y, z: voo.chao(x, y) + 25, rumo: 0, tilt: -.8 });
  for (let i = 0; i < 400; i++) { await new Promise(r => setTimeout(r, 150)); if (i > 10 && voo.zonas.lista.filter(perto).every(z => z.estado === 'dentro')) break; }
  await new Promise(r => setTimeout(r, 500));
  const malhas = [];
  for (const z of voo.zonas.lista.filter(z => perto(z) && z.grupo)) z.grupo.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry.attributes.position.usage !== 35044) malhas.push([z.id, m, m.geometry.attributes.position.array.slice()]); });
  await new Promise(r => setTimeout(r, 1500));
  const out = {};
  for (const [id, m, antes] of malhas) {
    const P = m.geometry.attributes.position.array, I = m.geometry.index, n = I ? I.count : antes.length / 3; let k = 0;
    for (let i = 0; i < n; i++) { const j = (I ? I.getX(i) : i) * 3; if (P[j] !== antes[j] || P[j + 1] !== antes[j + 1] || P[j + 2] !== antes[j + 2]) k++; }
    out[id] = (out[id] || 0) + k;
  }
  return out;
}

// um lugar por quadra de 250 m com loja em prédio de zona; cada um é medido sem e com o corte, uma página por vez
async function confereVivas(b) {
  const txt = fs.readFileSync(path.join(site, 'comercio_dados.js'), 'utf8'), itens = JSON.parse(txt.slice(txt.indexOf('export const DADOS = ') + 21, txt.lastIndexOf(';'))).flat().filter(i => i[1] === 'zona');
  const lugares = [...new Map(itens.map(i => { const x = Math.round((i[2] + i[4]) / 2), y = Math.round((i[3] + i[5]) / 2); return [Math.floor(x / 250) + ',' + Math.floor(y / 250), [x, y]]; })).values()].sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const de = +((process.argv.find(a => a.startsWith('--de=')) || '').slice(5) || 0), ini = Date.now(); let i = de, paradas = 0, total = 0;
  for (; i < lugares.length && Date.now() - ini < 70000; i += 4) {
    const lote = lugares.slice(i, i + 4), r = {};
    for (const modo of ['sem', 'com']) {
      const ctx = await b.newContext({ viewport: { width: 640, height: 360 } }), pg = await ctx.newPage(); pg.on('pageerror', e => console.log('ERRO', e.message.slice(0, 200)));
      if (modo === 'sem') await pg.route('**/comercio_corte.js', q => q.fulfill({ contentType: 'text/javascript', body: 'export function* recorta() {}' }));
      await pg.goto(`http://127.0.0.1:${porta}/`, { waitUntil: 'commit' }); await pg.waitForSelector('body.pronto', { timeout: 90000 });
      r[modo] = []; for (const l of lote) r[modo].push(await pg.evaluate(vivas, l));
      await ctx.close();
    }
    lote.forEach((l, k) => { for (const id in r.sem[k]) { const a = r.sem[k][id], c = r.com[k][id] ?? 0; total += a; if (c < a * .98) { paradas += a - c; console.log(`    ${id} em ${l}: ${a} sem o corte, ${c} com`); } } });
  }
  i = Math.min(i, lugares.length);
  console.log(`6 vértices animados parados pelo corte: ${paradas} de ${total} (lugares ${de} a ${i - 1} de ${lugares.length})` + (i < lugares.length ? `; faltam: rode --vivas --de=${i}` : ''));
  return checa && (paradas || i < lugares.length) ? 1 : 0;
}

(async () => {
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  let erro = 1;
  try {
    if (soVivas) { erro = await confereVivas(b); return; }
    const pg = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(); pg.on('pageerror', e => console.log('ERRO', e.message.slice(0, 200)));
    if (calibra || soLajes) await pg.route('**/comercio_dados.js', r => r.fulfill({ contentType: 'text/javascript', body: 'export const DADOS = [];' }));
    await pg.goto(`http://127.0.0.1:${porta}/`, { waitUntil: 'commit' }); await pg.waitForSelector('body.pronto', { timeout: 90000 });
    if (calibra) {
      const txt = fs.readFileSync(path.join(site, 'comercio_dados.js'), 'utf8'), placas = JSON.parse(txt.slice(txt.indexOf('export const DADOS = ') + 21, txt.lastIndexOf(';'))).flat().filter(i => i[1] === 'placa');
      const arq = path.join(__dirname, 'comercio_placas.json'), cal = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : {}, ini = Date.now();
      for (const it of placas) {
        const chave = `${it[2].toFixed(1)},${it[3].toFixed(1)}`;
        if (chave in cal) continue;
        if (Date.now() - ini > 55000) { console.log('faltam bandeiras: rode de novo'); break; }
        const m = await pg.evaluate(mede, it); cal[chave] = m.diag ? null : m; console.log(chave, JSON.stringify(m));
        fs.writeFileSync(arq, JSON.stringify(cal));
      }
      erro = 0;
    } else if (soLajes) {
      const txt = fs.readFileSync(path.join(site, 'comercio_dados.js'), 'utf8'), placas = JSON.parse(txt.slice(txt.indexOf('export const DADOS = ') + 21, txt.lastIndexOf(';'))).flat().filter(i => i[1] === 'placa');
      const de = +((process.argv.find(a => a.startsWith('--de=')) || '').slice(5) || 0), ini = Date.now(); let n = 0, i = de;
      for (; i < placas.length && Date.now() - ini < 60000; i++) { const it = placas[i], m = await pg.evaluate(lajes, it); if (m.cruza) n++; console.log(`5 bandeira ${it[2].toFixed(1)},${it[3].toFixed(1)}`, m.cruza ? 'CRUZA ' + JSON.stringify(m) : 'livre'); }
      console.log(`5 bandeira cruzando laje, sacada ou letreiro: ${n} em ${i - de}` + (i < placas.length ? `; faltam: rode --lajes --de=${i}` : ''));
      erro = checa && (n || i < placas.length) ? 1 : 0;
    } else {
      await pg.evaluate(() => voo.render.setAnimationLoop(null));
      const tirados = [], outros = [];
      for (const z of zonas) {
        if (z.m === 'comercio') continue;
        let k = 0; for (const d of z.g) tirados.push(k += d);
        for (const [m, ...q] of z.p) if (m & 2 && q.length > 4) { let x = 0, y = 0; const r = []; for (let i = 0; i < q.length; i += 2) r.push([(x += q[i]) / 10, (y += q[i + 1]) / 10]); let a = 0; r.forEach((p, i) => { const s = r[(i + 1) % r.length]; a += p[0] * s[1] - s[0] * p[1]; }); if (Math.abs(a) > 24) outros.push(r); }
      }
      const o = await pg.evaluate(confere, { contornos: { tirados, zonas: outros } });
      console.log(`${o.partes} partes, ${o.itens} itens, ${o.tris} triângulos, ${o.solidos} colisões`);
      erro = 0;
      for (const [c, nome] of [['flutua', '1 peça flutuando'], ['dentro', '2 dentro de prédio (pontos)'], ['rua', '3 sobre o asfalto (pontos)'], ['semParede', '4 loja sem parede atrás']]) { console.log(`${nome}: ${o[c].length}`); for (const v of o[c].slice(0, 12)) console.log('    ' + v.join(' ')); if (o[c].length && checa) erro = 1; }
    }
  } catch (e) { console.log('FALHA', e.message.slice(0, 600)); } finally { await b.close(); srv.kill(); process.exit(erro); }
})();
