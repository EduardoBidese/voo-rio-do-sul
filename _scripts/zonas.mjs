// Gera site/dados/zonas.json: o que a partida precisa saber de cada zona sem baixar o módulo dela.
// Roda monta e vida de cada módulo (site/bairros.js) com ferramentas de mentira que só anotam as colisões. Refazer: node _scripts/zonas.mjs
// `--check`: não grava; sai com erro se o json não bater com o que os módulos dão agora ou se alguma leve estiver velha.
// No fim roda o leves.mjs (versões leves das zonas), para nunca se publicar um sem o outro.
// Zona cujo código (com tudo o que importa), predios.bin, relevo.bin e este script não mudaram sai da memória em <tmp>/voo-zonas; `--tudo` refaz todas.
// Rodar de novo sempre que mudar uma zona (contorno, livreX, semCarroX, pintaX), dados/predios.bin ou dados/vias.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const site = new URL('../site/', import.meta.url);
const bin = n => { let b = readFileSync(new URL('dados/' + n, site)); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); return new Uint8Array(b); };
// o mínimo de navegador: telas em que todo desenho é aceito e contado
let riscos = 0;
const nada = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = nada()), apply: (t, _, a) => { riscos++; return nada(); } });
const contexto = () => { const g = {}; return new Proxy(g, { get: (t, k) => k in t ? t[k] : (...a) => { if (/^(fill|stroke|drawImage|putImageData)/.test(k)) riscos++; return k === 'getImageData' || k === 'createImageData' ? { data: new Uint8ClampedArray(4) } : nada(); }, set: (t, k, v) => (t[k] = v, true) }); };
globalThis.window = globalThis;
globalThis.document = { createElement: () => { const c = { width: 0, height: 0 }; c.getContext = () => contexto(); return c; } };

const { MODULOS } = await import(new URL('bairros.js', site));
const { Obra } = await import(new URL('marcos.js', site));
const { assenta } = await import(new URL('assenta.js', site));
const { ferramentasFachada } = await import(new URL('fachadas.js', site));
const { escava } = await import(new URL('tunel.js', site));
const THREE = await import(new URL('vendor/three.min.js', site));

function planos(b, o, lin, col) { const n = lin * col, a = new Uint16Array(n); for (let l = 0, k = 0; l < lin; l++) for (let c = 0, v = 0; c < col; c++, k++) a[k] = v = (v + ((b[o + k] << 8) | b[o + n + k])) & 65535; return a; }
const Z = planos(bin('relevo.bin'), 0, 1301, 1301), zBase = -50; escava(Z, zBase);
function chao(x, y) { const c = v => Math.min(1299.999, Math.max(0, (v + 5200) / 8)), a = c(x), b = c(y), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * 1301 + i; return ((Z[k] * (1 - f) + Z[k + 1] * f) * (1 - g) + (Z[k + 1301] * (1 - f) + Z[k + 1302] * f) * g) / 50 + zBase; }

const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const meio = r => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
const limites = pts => { const c = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of pts) { c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x); c[3] = Math.max(c[3], y); } return c; };

// prédios genéricos, como o app.js os lê (índice = ordem no arquivo)
const genericos = (() => {
  const b = bin('predios.bin'), [N, T] = new Uint32Array(b.slice(0, 8).buffer); let o = 8; const u8 = n => { o += n; }, u16 = n => { const a = planos(b, o, 1, n); o += 2 * n; return a; };
  u8(N); const nn = b.subarray(o, o + N); u8(N); u8(N); u8(N); u16(N); u16(N); const px = u16(T), py = u16(T), L = [];
  for (let k = 0, ip = 0; k < N; k++) { const r = []; for (let i = 0; i < nn[k]; i++, ip++) r.push([(px[ip] - 32768) / 5, (py[ip] - 32768) / 5]); let ar = 0; for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length]; ar += a[0] * c[1] - a[1] * c[0]; } L.push(Math.abs(ar) / 2 < 3 ? null : { r, m: meio(r), c: limites(r) }); }
  return L;
})();

// os acrescentados por predios_faltam.py (índice ≥ n0) já saíram medidos contra o que as zonas erguem: debaixo deles só há chão e pátio, e zona nenhuma os substitui
const N0 = JSON.parse(readFileSync(new URL('predios_faltam.json', import.meta.url), 'utf8')).n0;
const drena = r => { if (typeof r?.next !== 'function') return r; for (;;) { const v = r.next(); if (v.done) return v.value; } };
const chaves = Object.keys(MODULOS), remendo = m => m;
const vias = JSON.parse(readFileSync(new URL('dados/vias.json', site), 'utf8'));
// as duas áreas que o app.js acrescenta às de vias.json
vias.campo = { c: [-1262, 2340, 112] }; vias.quadras = { c: [353.5, -281.5, 37] };

function raster(f, c) {           // máscara de 1 m, linhas iguais juntas
  const x0 = Math.floor(c[0]) - 150, y0 = Math.floor(c[1]) - 150, nx = Math.ceil(c[2]) + 150 - x0, ny = Math.ceil(c[3]) + 150 - y0, g = [], usado = [1e9, 1e9, -1e9, -1e9];
  for (let j = 0; j < ny; j++) {
    const t = []; let ini = -1;
    for (let i = 0; i <= nx; i++) { const v = i < nx && f(x0 + i + .5, y0 + j + .5); if (v && ini < 0) ini = i; else if (!v && ini >= 0) { t.push(ini, i); ini = -1; } }
    if (t.length) { if (j === 0 || j === ny - 1 || t[0] === 0 || t.at(-1) === nx) throw new Error('máscara passa da borda da busca'); usado[0] = Math.min(usado[0], x0 + t[0]); usado[1] = Math.min(usado[1], y0 + j); usado[2] = Math.max(usado[2], x0 + t.at(-1)); usado[3] = Math.max(usado[3], y0 + j + 1); }
    const u = g.at(-1); if (u && u.length === t.length + 1 && t.every((v, i) => u[i + 1] === v)) u[0]++; else g.push([1, ...t]);
  }
  while (g.length && g[0].length === 1) { const [n] = g.shift(); usado.y0 = (usado.y0 ?? y0) + n; }
  while (g.length && g.at(-1).length === 1) g.pop();
  return { m: [x0, usado.y0 ?? y0, g], usado };
}

// memória: chave = este script + módulo da zona com todos os que ele importa + dados que entram na conta (vias.json só entra em `pinta`, sempre refeito)
const sha = (...b) => { const h = createHash('sha1'); for (const x of b) h.update(x).update('|'); return h.digest('hex'); }, guarda = tmpdir() + '/voo-zonas/', tudo = process.argv.includes('--tudo');
mkdirSync(guarda, { recursive: true });
const eu = readFileSync(new URL(import.meta.url)), comum = sha(eu, bin('predios.bin'), bin('relevo.bin'));
const familia = (n, v = new Map()) => { if (v.has(n)) return v; const b = readFileSync(new URL(n, site), 'utf8').replace(/\r\n/g, '\n'); v.set(n, b); for (const m of b.matchAll(/(?:from|import)\s*\(?\s*['"]\.\/([^'"]+)['"]/g)) familia(m[1], v); return v; };
// prédio genérico disputado: a zona listada abre mão dele
const CEDE = { z14: [18097, 18280], z20: [19099, 19143, 19341] };
const zonas = [];
for (const chave of chaves) {
  const [nome, importa] = MODULOS[chave], mod = await importa(), partes = mod.PARTES;
  const parentes = sha(comum, ...[...familia(chave + '.js'), ...familia('marcos.js'), ...familia('tunel.js')].map(([n, b]) => n + b));
  for (let so = 0; so < (partes ?? 1); so++) {
    const pintaDe = caixa => Object.entries(vias).filter(([n, { c: [cx, cy, m] }]) => { if (cx + m < caixa[0] || cx - m > caixa[2] || cy + m < caixa[1] || cy - m > caixa[3]) return false; riscos = 0; mod['pinta' + nome](contexto(), n); return riscos > 0; }).map(([n]) => n);
    const arq = guarda + sha(parentes, chave, String(so)) + '.json';
    if (!tudo && existsSync(arq)) { const z = JSON.parse(readFileSync(arq, 'utf8')); if (z.so === undefined) z.so = undefined; z.pinta = pintaDe(z.c); zonas.push(z); continue; }
    const feitos = [], outros = [], op = { chao, so: partes === undefined ? undefined : so };
    let destino = feitos; const reg = (r, zt) => { destino.push({ r: r.map(p => [p[0], p[1]]), zt }); };
    let tri = 0, trocas = 0;
    const cena = new THREE.Group(), k = {
      obra: (x, y, ang, zx = 0, zy = 0) => { const O = new Obra(x, y, ang, 0), [a, b] = O.mundo(zx, zy); O.z0 = chao(a, b); return O; }, poe: O => (assenta(O, chao, reg), tri += O.p.length / 9, O),
      bate: (O, x0, x1, y0, y1, z) => reg([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => O.mundo(...q)), O.z0 + z), bateP: reg, troca() { trocas++; }, solta() {}, placas: [], cena, ...ferramentasFachada(cena, chao),
    };
    drena(mod['monta' + nome](op)(k));
    destino = outros;
    const topo = (x, y) => [...feitos, ...outros].reduce((t, f) => f.zt > t && dentro(f.r, x, y) ? f.zt : t, -1e9);
    drena(mod['vida' + nome]({ ...op, cena, remendo, registra: reg, topoPredio: topo, toque: false }));

    // custo para o orçamento de detalhe (zonas.js): triângulos e memória de textura em kB (com mipmaps; mais os mapas de sombra suave, contados a 768)
    let tex = trocas * 768 * 768 * 8; const vistas = new Set();
    cena.traverse(m => { if (!m.isMesh) return; const g = m.geometry; tri += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : g.isInstancedBufferGeometry ? g.instanceCount : 1);
      for (const t of Object.values(m.material)) if (t?.isTexture && !t.userData.fixa && !vistas.has(t)) { vistas.add(t); tex += (t.image?.width || 0) * (t.image?.height || 0) * 4 * 4 / 3; } });
    const todos = [...feitos, ...outros], cr = limites(todos.flatMap(f => f.r));
    const meios = feitos.map(f => ({ r: f.r, m: meio(f.r), c: limites(f.r) }));
    const g = []; genericos.forEach((p, i) => { if (p && i < N0 && !CEDE[chave]?.includes(i) && meios.some(f => f.c[2] >= p.c[0] && f.c[0] <= p.c[2] && f.c[3] >= p.c[1] && f.c[1] <= p.c[3] && (dentro(f.r, p.m[0], p.m[1]) || dentro(p.r, f.m[0], f.m[1])))) g.push(i); });
    const livre = raster((x, y) => mod['livre' + nome](x, y, op.so), cr), carro = raster((x, y) => mod['semCarro' + nome](x, y, op.so), cr);
    const caixa = limites([cr, livre.usado, carro.usado, ...g.map(i => genericos[i].c)].filter(c => c[0] < 1e8).flatMap(c => [[c[0], c[1]], [c[2], c[3]]])).map((v, i) => i < 2 ? Math.floor(v) : Math.ceil(v));
    // áreas de ruas em que a zona pinta alguma coisa
    const pinta = pintaDe(caixa);
    // contornos sem repetir: 1 = feito (árvore), 2 = colisão (carro e poste)
    const p = new Map(), poe = (f, marca) => { const q = f.r.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]), v = q.flatMap(([x, y], i) => i ? [x - q[i - 1][0], y - q[i - 1][1]] : [x, y]), c = v.join(); p.set(c, [(p.get(c)?.[0] || 0) | marca, ...v]); };
    for (const f of feitos) poe(f, f.zt > -1e8 ? 3 : 1); for (const f of outros) if (f.zt > -1e8) poe(f, 2);
    zonas.push({ id: partes === undefined ? chave : chave + so, m: chave, so: op.so, c: caixa, t: Math.round(tri), x: Math.round(tex / 1024), g: g.map((v, i) => i ? v - g[i - 1] : v), pinta, a: livre.m, s: carro.m, p: [...p.values()] });
    writeFileSync(arq, JSON.stringify(zonas.at(-1)));
    console.log(zonas.at(-1).id.padEnd(12), 'caixa', caixa.join(' '), '| genéricos', g.length, '| tri', Math.round(tri), '| tex kB', Math.round(tex / 1024), '| contornos', p.size, '| pinta', pinta.join(',') || '-', '|', JSON.stringify(zonas.at(-1)).length, 'bytes');
  }
}
// resumos para a página avisar quando o json ficar para trás
const resumo = b => createHash('sha1').update(b).digest('hex').slice(0, 12), texto = n => readFileSync(new URL(n, site), 'utf8').replace(/\r\n/g, '\n');
const saida = JSON.stringify({ h: { predios: resumo(bin('predios.bin')), vias: resumo(texto('dados/vias.json')), m: Object.fromEntries(chaves.map(c => [c, resumo(texto(c + '.js'))])) }, n0: N0, z: zonas });
const destino = new URL('dados/zonas.json', site);
// as leves saem do zonas.json que está no disco: depois de gravá-lo, ou na conferência dele
const leves = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('leves.mjs', import.meta.url)), ...a], { stdio: 'inherit' }).status;
if (process.argv.includes('--check')) { let atual = ''; try { atual = readFileSync(destino, 'utf8'); } catch {} let n0App; try { n0App = JSON.parse(atual).n0; } catch {} console.log(n0App === N0 ? `n0 ${N0}: o mesmo no app (zonas.json) e no script` : `n0 DIFERENTE: app ${n0App}, predios_faltam.json ${N0}`); console.log(atual === saida ? 'zonas.json em dia' : 'zonas.json DESATUALIZADO: rode node _scripts/zonas.mjs'); process.exit(leves('--check') || (atual === saida ? 0 : 1)); }
writeFileSync(destino, saida);
console.log(zonas.length, 'zonas,', saida.length, 'bytes');
process.exit(leves());
