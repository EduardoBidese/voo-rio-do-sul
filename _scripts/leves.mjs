// Versão leve das zonas (o que se vê de longe): só paredes, telhados e volumes, na cor certa, num arquivo pequeno por zona.
// Roda o montaX de cada zona com ferramentas de mentira, guarda os polígonos grandes e altos e grava site/dados/leves/<zona>.bin (gzip)
// e o índice site/dados/leves/indice.json, que zonas.js lê (triângulos de cada uma).
//   node _scripts/leves.mjs              todas as zonas com 12 mil triângulos ou mais (as que mudaram)
//   node _scripts/leves.mjs z02 z05      só essas        --tudo refaz mesmo sem mudança
//   node _scripts/leves.mjs --check      não grava; sai com erro se alguma estiver faltando ou velha
// O zonas.mjs já roda este no fim (e no --check): sozinho só para refazer leves sem mexer no zonas.json. Janelas não são geometria: o sombreador (marcos.js) desenha o padrão.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

const site = new URL('../site/', import.meta.url);
const bin = n => { let b = readFileSync(new URL('dados/' + n, site)); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); return new Uint8Array(b); };
const nada = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = nada()), apply: () => nada() });
const contexto = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : () => k === 'getImageData' || k === 'createImageData' ? { data: new Uint8ClampedArray(4) } : nada(), set: (t, k, v) => (t[k] = v, true) });
globalThis.window = globalThis;
globalThis.document = { createElement: () => { const c = { width: 0, height: 0 }; c.getContext = () => contexto(); return c; } };

const { MODULOS } = await import(new URL('bairros.js', site));
const { Obra, TINTA, VIDRO } = await import(new URL('marcos.js', site));
const { escava } = await import(new URL('tunel.js', site));
const THREE = await import(new URL('vendor/three.min.js', site));
const { ferramentasFachada } = await import(new URL('fachadas.js', site));
// a cor que o sombreador dos genéricos dá a um `tom` (app.js PAL), para as paredes de k.parede
const PAL = [[.84, .82, .76], [.80, .72, .56], [.82, .82, .80], [.78, .70, .56], [.64, .68, .70], [.88, .86, .82], [.70, .50, .40], [.80, .76, .60], [.66, .71, .62], [.82, .75, .66], [.86, .86, .88], [.70, .62, .53]];
const corDoTom = tom => { const f = Math.pow(.86 + .28 * (tom * .0913 % 1), 1 / 2.2); return PAL[tom % 12].map(v => Math.min(255, Math.round(v * f * 255))); };

function planos(b, o, lin, col) { const n = lin * col, a = new Uint16Array(n); for (let l = 0, k = 0; l < lin; l++) for (let c = 0, v = 0; c < col; c++, k++) a[k] = v = (v + ((b[o + k] << 8) | b[o + n + k])) & 65535; return a; }
const Z = planos(bin('relevo.bin'), 0, 1301, 1301); escava(Z, -50);
function chao(x, y) { const c = v => Math.min(1299.999, Math.max(0, (v + 5200) / 8)), a = c(x), b = c(y), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * 1301 + i; return ((Z[k] * (1 - f) + Z[k + 1] * f) * (1 - g) + (Z[k + 1301] * (1 - f) + Z[k + 1302] * f) * g) / 50 - 50; }

// os triângulos da obra voltam a ser polígonos: um leque de mesma cor e mesma face (é como Obra.pol grava; serve também a quem escreve direto em p/n/k)
function poligonos(O) {
  const l = []; let u = null;
  const v = i => [O.p[i * 3], O.p[i * 3 + 1], O.p[i * 3 + 2]], igual = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-3;
  for (let i = 0; i < O.p.length / 3; i += 3) {
    const a = v(i), b = v(i + 1), c = v(i + 2), cor = [O.k[i * 4], O.k[i * 4 + 1], O.k[i * 4 + 2]], m = O.k[i * 4 + 3], n = [O.n[i * 4], O.n[i * 4 + 1], O.n[i * 4 + 2]];
    if (u && u.m === m && u.cor.join() === cor.join() && u.nn.join() === n.join() && igual(u.w[0], a) && igual(u.w.at(-1), b)) u.w.push(c);
    else l.push(u = { w: [a, b, c], cor, m, nn: n });
  }
  return l;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function medidas(w) {      // normal (Newell), área, maior lado
  let n = [0, 0, 0], lado = 0;
  for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); lado = Math.max(lado, Math.hypot(...sub(a, b))); }
  const l = Math.hypot(...n) || 1; return { n: n.map(v => v / l), area: l / 2, lado };
}
// o que fica: alto o bastante para ser prédio e largo o bastante para aparecer de longe
function fica(p, corte) {
  const top = Math.max(...p.w.map(q => q[1] - chao(q[0], -q[2]))), { n, area, lado } = medidas(p.w);
  if (top < corte.alto || n[1] < -.7) return false;                                 // rente ao chão, ou virado para baixo
  if (n[1] > .35) return area >= Math.min(corte.telhado, 2);                        // telhado e laje: tudo o que tiver área (as fatias de um recorte também)
  if (area >= 5 && Math.max(...p.w.map(q => q[1])) - Math.min(...p.w.map(q => q[1])) >= 2 || p.w.length === 3 && area >= 2.5) return true;   // parede de um andar e oitão nunca saem: sem eles fica buraco
  return area >= corte.area && area / lado >= corte.fino;                           // parede: sem janela, moldura, pilar e mureta
}

const drena = r => { if (typeof r?.next !== 'function') return r; for (;;) { const v = r.next(); if (v.done) return v.value; } };
const sha = (...b) => { const h = createHash('sha1'); for (const x of b) h.update(x).update('|'); return h.digest('hex').slice(0, 16); };
const familia = (n, v = new Map()) => { if (v.has(n)) return v; const b = readFileSync(new URL(n, site), 'utf8').replace(/\r\n/g, '\n'); v.set(n, b); for (const m of b.matchAll(/(?:from|import)\s*\(?\s*['"]\.\/([^'"]+)['"]/g)) familia(m[1], v); return v; };
const comum = sha(readFileSync(new URL(import.meta.url), 'utf8').replace(/\r\n/g, '\n'), bin('relevo.bin'));

const zonas = JSON.parse(readFileSync(new URL('dados/zonas.json', site), 'utf8')).z;
const args = process.argv.slice(2), pedidas = args.filter(a => !a.startsWith('--')), check = args.includes('--check'), tudo = args.includes('--tudo');
const pasta = new URL('dados/leves/', site), arqIndice = new URL('indice.json', pasta);
let indice = {}; try { indice = JSON.parse(readFileSync(arqIndice, 'utf8')); } catch {}
if (!check) mkdirSync(pasta, { recursive: true });
const validas = zonas.filter(z => z.t >= 12000);
let velhas = 0;
for (const z of validas) {
  if (pedidas.length && !pedidas.includes(z.id)) continue;
  const chave = z.m, id = z.id, hash = sha(comum, chave, String(z.so ?? 0), ...[...familia(chave + '.js'), ...familia('marcos.js'), ...familia('tunel.js'), ...familia('fachadas.js')].map(([n, b]) => n + b));
  if (!tudo && indice[id]?.h === hash && existsSync(new URL(id + '.bin', pasta))) continue;
  if (check) { console.log(id, 'DESATUALIZADA'); velhas++; continue; }
  const t0 = Date.now(), [nome, importa] = MODULOS[chave], mod = await importa(), obras = [], colisao = [];
  const reg = (r, zt, zb) => { if (zt > -1e8) colisao.push([Math.round(zt * 10), zb === undefined ? null : Math.round(zb * 10), ...r.flatMap(q => [Math.round(q[0] * 10), Math.round(q[1] * 10)])]); };
  const cena = new THREE.Group(), k = {
    obra: (x, y, ang, zx = 0, zy = 0) => { const O = new Obra(x, y, ang, 0), [a, b] = O.mundo(zx, zy); O.z0 = chao(a, b); return O; }, poe: O => (obras.push(O), O),
    bate: (O, x0, x1, y0, y1, z) => reg([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => O.mundo(...q)), O.z0 + z), bateP: reg, troca() {}, solta() {}, placas: [], cena, ...ferramentasFachada(cena, chao),
  };
  drena(mod['monta' + nome]({ chao, so: z.so })(k));
  const todos = obras.flatMap(poligonos);
  // paredes de k.parede (fachadas.js): quatro vértices por face
  let outros = 0;
  cena.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, inf = g.attributes.aInf;
    if (!inf) { outros += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : g.instanceCount > 0 && g.instanceCount < 1e9 ? g.instanceCount : 1); return; }
    const a = g.attributes.position.array;
    for (let i = 0; i + 3 < inf.count; i += 4) todos.push({ w: [0, 1, 2, 3].map(j => [a[(i + j) * 3], a[(i + j) * 3 + 1], a[(i + j) * 3 + 2]]), cor: corDoTom(inf.array[i * 4 + 2]), m: TINTA, janela: inf.array[i * 4 + 3] > 0 });
  });
  const tris = l => l.reduce((n, p) => n + p.w.length - 2, 0);
  // aperta o filtro até caber no alvo
  let corte = { alto: 2.3, area: 3, fino: .7, telhado: .8 }, l = todos.filter(p => fica(p, corte));
  while (tris(l) > 10500 && corte.area < 16) { corte = { alto: corte.alto, area: corte.area * 1.2, fino: corte.fino * 1.05, telhado: corte.telhado * 1.25 }; l = todos.filter(p => fica(p, corte)); }

  const xs = l.flatMap(p => p.w.map(q => q[0])), zs = l.flatMap(p => p.w.map(q => q[2])), ys = l.flatMap(p => p.w.map(q => q[1]));
  const cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2), cz = Math.round((Math.min(...zs) + Math.max(...zs)) / 2), y0 = Math.floor(Math.min(...ys));
  const mapa = new Map(), pos = [], cor = [], ind = [];
  // o mesmo ponto só é um vértice quando cor e face são as mesmas: as normais saem na carga, sem ir no arquivo
  const vert = (q, c, tipo, face) => { const v = [Math.round((q[0] - cx) * 20), Math.round((q[1] - y0) * 20), Math.round((q[2] - cz) * 20)], a = [c[0], c[1], c[2], tipo], ch = v.join() + '/' + a.join() + '/' + face; let i = mapa.get(ch); if (i === undefined) { i = pos.length / 3; mapa.set(ch, i); pos.push(...v); cor.push(...a); } return i; };
  for (const p of l) {
    const { n } = medidas(p.w), alts = p.w.map(q => q[1]), alto = Math.max(...alts) - Math.min(...alts);
    const tipo = p.m === TINTA && Math.abs(n[1]) < .2 && alto >= 2.6 && p.janela !== false ? 7 : p.m;      // 7: parede que ganha o padrão de janelas; o resto, o material de sempre
    const face = n.map(v => Math.round(v * 8)).join();
    const k = p.w.map(q => vert(q, p.cor, tipo, face)); for (let i = 2; i < k.length; i++) ind.push(k[0], k[i - 1], k[i]);
  }
  if (pos.length / 3 > 65535) throw new Error(id + ': vértices demais');
  const texto = Buffer.from(JSON.stringify(colisao)), nv = pos.length / 3, cab = new Int32Array([cx, cz, y0, nv, ind.length, texto.length]);
  const partes = [cab, new Int16Array(pos), new Uint8Array(cor), new Uint16Array(ind)].map(a => Buffer.from(a.buffer));
  const cru = Buffer.concat([...partes, texto]), gz = gzipSync(cru, { level: 9 });
  writeFileSync(new URL(id + '.bin', pasta), gz);
  const cheio = obras.reduce((n, O) => n + O.p.length / 9, 0);
  indice[id] = { h: hash, t: ind.length / 3, b: gz.length };
  console.log(id.padEnd(15), 'tri', Math.round(cheio), '->', ind.length / 3, '| fora das obras', Math.round(outros), '| vértices', nv, '| cru', cru.length, 'gzip', gz.length, '| colisão', colisao.length, '| corte área', corte.area.toFixed(1), '|', Date.now() - t0, 'ms');
}
if (check) { console.log(velhas ? `${velhas} leve(s) desatualizada(s): rode node _scripts/leves.mjs` : 'leves em dia'); process.exit(velhas ? 1 : 0); }
writeFileSync(arqIndice, JSON.stringify(Object.fromEntries(validas.filter(z => indice[z.id]).map(z => [z.id, indice[z.id]]))));
