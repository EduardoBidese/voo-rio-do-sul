// Nenhum prédio perde a última porta. Monta todas as zonas duas vezes na memória, com o site desta pasta e com o da main, e conta as portas de cada prédio: as que a zona
// desenha, as que sobram depois de assenta.js e portas.js e as que a main mostra. Também acusa alpendre ou toldo que ficou sem a porta embaixo.
//   node _scripts/portas.mjs [--check] [--main <pasta de outro site>] [z10,z12]      (~3 min; sai com 1 se achar algum)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { gunzipSync } from 'node:zlib'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { join } from 'node:path';
const RAIZ = fileURLToPath(new URL('..', import.meta.url)), TMP = join(RAIZ, 'cache', `portas_${process.pid}`), args = process.argv.slice(2), iMain = args.indexOf('--main'), so = args.find((a, i) => /^\w+\d/.test(a) && i !== iMain + 1)?.split(',');
const nada = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = nada()), apply: () => nada() });
const contexto = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : () => k === 'getImageData' || k === 'createImageData' ? { data: new Uint8ClampedArray(4) } : nada(), set: (t, k, v) => (t[k] = v, true) });
globalThis.window = globalThis; globalThis.document = { createElement: () => { const c = { width: 0, height: 0 }; c.getContext = () => contexto(); return c; } };
const PORTAS = ['112,76,50', '104,72,48', '104,70,46'], drena = r => { if (typeof r?.next !== 'function') return r; for (;;) { const v = r.next(); if (v.done) return v.value; } };
// portas em geometria de uma obra: [x, y, z da soleira, tem cobertura]
function portasDe({ p, n, k }) {
  const sai = [], nt = p.length / 9;
  for (let t = 0; t < nt; t++) {
    const c = t * 12; if (k[c + 3] || !PORTAS.includes([k[c], k[c + 1], k[c + 2]].join()) || Math.abs(n[c + 1]) > 38) continue;
    let e = t + 1; while (e < nt && e < t + 12 && [0, 1, 2, 3].every(j => k[e * 12 + j] === k[c + j]) && [0, 1, 2].every(j => p[e * 9 + j] === p[t * 9 + j] && p[e * 9 + 3 + j] === p[e * 9 - 3 + j])) e++;
    const l = Math.hypot(n[c], n[c + 2]) || 1, nx = n[c] / l, nz = n[c + 2] / l; let u0 = 1e9, u1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = t * 9; i < e * 9; i += 3) { const u = p[i] * nz - p[i + 2] * nx, z = p[i + 1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const d = p[t * 9] * nx + p[t * 9 + 2] * nz, um = (u0 + u1) / 2; t = e - 1; if (u1 - u0 < .7 || u1 - u0 > 3.21 || z1 - z0 < 1.7) continue;
    let coberta = false; const X = um * nz + d * nx, Z = d * nz - um * nx;
    for (let i = 0; i < nt && !coberta; i++) { if (Math.abs(p[i * 9] - X) > 9 || Math.abs(p[i * 9 + 2] - Z) > 9 || Math.abs(n[i * 12 + 1]) < 60) continue; let a = 1e9, b = -1e9, q = -1e9, q0 = 1e9, z = 1e9; for (let j = i * 9; j < i * 9 + 9; j += 3) { const u = p[j] * nz - p[j + 2] * nx - um, w = p[j] * nx + p[j + 2] * nz - d; a = Math.min(a, u); b = Math.max(b, u); q = Math.max(q, w); q0 = Math.min(q0, w); z = Math.min(z, p[j + 1]); } coberta = z > z0 + 2.05 && z < z0 + 2.75 && q > .7 && q < 3 && q0 < .3 && a < .3 && b > -.3; }
    sai.push([X, -Z, z0, coberta, X - nx * .3, -Z + nz * .3]);
  } return sai;
}
async function monta(pasta) {
  const site = pathToFileURL(pasta + '/'), bin = f => { let b = readFileSync(new URL('dados/' + f, site)); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); return new Uint8Array(b); };
  const { MODULOS } = await import(new URL('bairros.js', site)), { Obra } = await import(new URL('marcos.js', site)), { ferramentasFachada } = await import(new URL('fachadas.js', site)), { escava } = await import(new URL('tunel.js', site)), THREE = await import(new URL('vendor/three.min.js', site)), { assenta } = await import(new URL('assenta.js', site)), { casaDe } = await import(new URL('pista.js', site));
  const b = bin('relevo.bin'), Z = new Uint16Array(1301 * 1301); for (let i = 0, k = 0; i < 1301; i++) for (let j = 0, v = 0; j < 1301; j++, k++) Z[k] = v = (v + ((b[k] << 8) | b[1301 * 1301 + k])) & 65535; escava(Z, -50);
  const chao = (x, y) => { const c = v => Math.min(1299.999, Math.max(0, (v + 5200) / 8)), a = c(x), b = c(y), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * 1301 + i; return ((Z[k] * (1 - f) + Z[k + 1] * f) * (1 - g) + (Z[k + 1301] * (1 - f) + Z[k + 1302] * f) * g) / 50 - 50; }, R = {};
  for (const [ch, [nome, importa]] of Object.entries(MODULOS)) {
    if (so && !so.includes(ch)) continue; const mod = await importa(), antes = [], depois = [];
    for (let parte = 0; parte < (mod.PARTES ?? 1); parte++) { const cena = new THREE.Group(), op = { chao, so: mod.PARTES === undefined ? undefined : parte };
      drena(mod['monta' + nome](op)({ obra: (x, y, a, zx = 0, zy = 0) => { const O = new Obra(x, y, a, 0); O.z0 = chao(...O.mundo(zx, zy)); return O; }, poe: O => { antes.push(...portasDe(O)); assenta(O, chao); depois.push(...portasDe(O)); return O; }, bate() {}, bateP() {}, troca() {}, solta() {}, placas: [], cena, ...ferramentasFachada(cena, chao) })); }
    R[ch] = { antes, depois };
  } return [R, casaDe];
}
const copia = (de, nome) => { mkdirSync(TMP, { recursive: true }); cpSync(de, join(TMP, nome), { recursive: true, filter: f => !/fotos|leves/.test(f) }); return join(TMP, nome); };
try {
  let outro = iMain < 0 ? null : args[iMain + 1]; if (!outro) { mkdirSync(TMP, { recursive: true }); writeFileSync(join(TMP, 'm.tar'), execFileSync('git', ['-C', RAIZ, 'archive', 'main', 'site'], { maxBuffer: 1 << 30 })); mkdirSync(join(TMP, 'main')); execFileSync('tar', ['-xf', 'm.tar', '-C', 'main'], { cwd: TMP }); outro = join(TMP, 'main', 'site'); }
  const [A, dA] = await monta(copia(join(RAIZ, 'site'), 'aqui')), [M, dM] = await monta(copia(outro, 'la')); let ruins = 0, predios = 0, nA = 0, nM = 0; const casa = ([, , , , x, y]) => (dA || dM)?.(x, y);
  for (const [z, { antes, depois }] of Object.entries(A)) {
    const conta = l => { const c = new Map(); for (const a of l) { const r = casa(a); if (r) { const k = r[0].join(); (c.get(k) || c.set(k, []).get(k)).push(a); } } return c; }, quer = conta(antes), tem = conta(depois), main = conta(M[z]?.depois || []); nA += depois.length; nM += M[z]?.depois.length || 0; predios += quer.size;
    for (const [k, l] of new Map([...quer, ...main])) if (!tem.has(k)) { ruins++; console.log(`${z} prédio sem porta: [${k}], a zona desenha em ${l.map(a => a.slice(0, 2).map(v => v.toFixed(1)).join()).join(' ')}${main.has(k) ? '' : ' (a main também não tem)'}`); }
    for (const a of antes) if (a[3] && !depois.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1)) { ruins++; console.log(`${z} cobertura sem porta: ${a.slice(0, 2).map(v => v.toFixed(1)).join()}`); }
    if (!quer.size && depois.length < (M[z]?.depois.length || 0)) { ruins++; console.log(`${z} tem ${depois.length} portas, a main ${M[z].depois.length}`); }
  }
  console.log(`${predios} prédios com porta desenhada; portas: ${nA} aqui, ${nM} na main; ${ruins} casos`); if (ruins) process.exitCode = 1;
} finally { rmSync(TMP, { recursive: true, force: true }); }
