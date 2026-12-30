// Voo sobre Rio do Sul: mundo 3D no navegador. x = leste, y = altura, z = sul (norte = -z), em metros.
import * as THREE from './vendor/three.min.js';
import { uNoite, extraNoite, CEU_NOITE, CEU_ABOBADA, criaNoite } from './noite.js';
import { montaMarcos, criaDrone } from './marcos.js';
import { criaEnchente, painelEnchente } from './enchente.js';
import { criaCapivara, criaPombo, criaJacu, criaMusico, criaMarcas, criaSom } from './bonecos.js';
import { montaCentro, montaRuas, passoTapetes } from './centro.js';
import { defineFachadas, soloNaFace, normalESolo } from './fachadas.js';
import { montaParque, livreParque, arvoresParque } from './parque.js';
import { livreBairros, cheioBairros, poeZonas } from './bairros.js';
import { criaZonas } from './zonas.js';
import { criaMalha } from './malha.js';
import { montaSede, naSede, livreSede, arvoresSede } from './sede.js';
import { escava, montaTunel, placasTransito, arvoresTunel } from './tunel.js';
import { criaChao22, antigo as chaoAntigo, uniforms as uChao22, GLSL as GLSL22 } from './chao22.js';

const R = 5200, LADO = 800, SOBRA = 16, NQ = 13;
const TOQUE = matchMedia('(pointer:coarse)').matches;
const Q = TOQUE ? { foto: 850, fotos: 12, arvPerto: 130, arvLonge: 800, sombra: 1024, raioSombra: 220, dpr: 1.5, aniso: 4 }
                : { foto: 2700, fotos: 24, arvPerto: 260, arvLonge: 1900, sombra: 2048, raioSombra: 360, dpr: 1.75, aniso: 8 };
const LUGARES = {
  centro:      { nome: 'Centro',   x: 655,   y: -950,   dist: 250, alt: 135, az: 62 },
  prefeitura:  { nome: 'Prefeitura', x: 541, y: -983, dist: 31, alt: 9, az: 114, pino: 19 },
  estatua:     { nome: 'Estátua do fundador', x: 548.2, y: -992.7, dist: 8.5, alt: 3.9, az: 97, perto: 1 },
  praca:       { nome: 'Praça Ermembergo Pellizzetti', x: 712, y: -975, dist: 88, alt: 36, az: 196, pino: 24 },
  calcadao:    { nome: 'Calçadão Osny Gonçalves', x: 563, y: -1070, dist: 72, alt: 28, az: 356, pino: 16 },
  concordia:   { nome: 'Esporte Clube Concórdia', x: 1038, y: -386, dist: 105, alt: 48, az: 245, pino: 22 },
  ponte:       { nome: 'Ponte Curt Hering', x: 462, y: -1205, dist: 95, alt: 42, az: 48, pino: 14 },
  mercado:     { nome: 'Mercado Público', x: 106, y: -298, dist: 75, alt: 40, az: 130, pino: 14 },
  unidavi:     { nome: 'Unidavi', x: 655, y: -346, dist: 70, alt: 32, az: 170, mira: 9 },
  arcos:       { nome: 'Ponte dos Arcos', x: 362, y: -1643, dist: 85, alt: 30, az: 258, pino: 24 },
  pensil:      { nome: 'Ponte pênsil', x: 245, y: -945, dist: 100, alt: 30, az: 266, pino: 14 },
  museu:       { nome: 'Museu Histórico', x: 984, y: -852, dist: 44, alt: 22, az: 185, pino: 14 },
  batalhao:    { nome: '13º Batalhão da PM', x: 1254, y: -800, dist: 85, alt: 24, az: 344, pino: 14 },
  santana:     { nome: 'Santana', x: 1737, y: -969, dist: 68, alt: 24, az: 252, pino: 14 },
  medico:      { nome: 'Centro médico', x: 801, y: -1397, dist: 82, alt: 34, az: 243, pino: 34 },
  humaita:     { nome: 'Rua Humaitá', x: 1296, y: -1353, dist: 60, alt: 27, az: 325, pino: 30 },
  parque_sumare: { nome: 'Parque Samuel José Köhler', x: 424, y: -2606, dist: 75, alt: 40, az: 105, pino: 22 },
  saojose:     { nome: 'Igreja São José Operário', x: 615, y: -3049, dist: 74, alt: 32, az: 262, pino: 24 },
  gracas:      { nome: 'Igreja N. Sra. das Graças', x: 1501, y: -1380, dist: 62, alt: 26, az: 0, pino: 18 },
  boavista:    { nome: 'Escola João Custódio da Luz', x: 1612, y: -1486, dist: 82, alt: 38, az: 232, pino: 16 },
  bicicross:   { nome: 'Pista de bicicross', x: -142, y: -1627, dist: 62, alt: 30, az: 152, pino: 8 },
  saojudas:    { nome: 'Igreja São Judas Tadeu', x: 1825, y: -618, dist: 58, alt: 24, az: 340, pino: 16 },
  saofrancisco: { nome: 'Igreja São Francisco', x: -1052, y: -1855, dist: 85, alt: 40, az: 180, pino: 30 },
  musico:      { nome: 'Vilson, o cantor', x: 707.05, y: -986.18, dist: 2.9, alt: 2, az: 68, perto: 1, mira: .75 },
  catedral:    { nome: 'Catedral São João Batista', x: 745, y: -869, dist: 105, alt: 42, az: 268, pino: 57 },
  urbana:      { nome: 'Unidade Urbana',      x: 1080,  y: -525,  dist: 78,  alt: 30, az: 262, ifc: 1, pino: 33 },
  ginasio:     { nome: 'Ginásio Ary Fontanive', x: -238, y: -678, dist: 75, alt: 34, az: 200, pino: 13 },
  tecnologica: { nome: 'Unidade Tecnológica', x: -580,  y: -473,  dist: 82,  alt: 15, az: 292, ifc: 1, pino: 21 },
  estadio:     { nome: 'Estádio Alfredo João Krieck', x: 150, y: -797, dist: 118, alt: 40, az: 118, pino: 22 },
  skate:       { nome: 'Pista de skate', x: 6, y: -181, dist: 40, alt: 20, az: 118, pino: 13 },
  skatista:    { nome: 'Monumento ao skatista', x: 35, y: -190.5, dist: 8.5, alt: 4, az: 146, perto: 1 },
  parque:      { nome: 'Parque Harry Hobus', x: 346, y: -392, dist: 152, alt: 58, az: 192, pino: 22 },
  tunel:       { nome: 'Túnel do Fundo Canoas', x: -95.8, y: -204, dist: 16, alt: 6.5, az: 325, perto: 1, mira: 2, pino: 13 },
  elevado:     { nome: 'Elevado José Thomé', x: 230, y: -349, dist: 95, alt: 26, az: 205, pino: 20 },
  sede:        { nome: 'Sede',                x: -940,  y: 2580,  dist: 125, alt: 48, az: 78,  ifc: 1, pino: 21 },
  cultural:    { nome: 'Centro Cultural', x: 1455, y: -95, dist: 95, alt: 42, az: 165, pino: 24 },
  colegio:     { nome: 'Colégio Henrique Fontes', x: 2258, y: 150, dist: 84, alt: 40, az: 196, pino: 16 },
  igreja:      { nome: 'Igreja Luterana', x: 82, y: -2012, dist: 58, alt: 24, az: 46, pino: 20 },
  barba:       { nome: 'Escola Aníbal de Barba', x: 1735, y: 343, dist: 85, alt: 36, az: 270, pino: 14 },
};
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SOL = new THREE.Vector3(Math.sin(45 * Math.PI / 180) * Math.cos(.75), Math.sin(.75), -Math.cos(45 * Math.PI / 180) * Math.cos(.75)).normalize(); // nordeste, como na foto

// ---------- arquivos ----------
let baixado = 0; const TOTAL = 4.0e6;
async function baixa(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const partes = []; const le = r.body.getReader();
  for (;;) { const { done, value } = await le.read(); if (done) break; partes.push(value); baixado += value.length; progresso(); }
  return new Blob(partes);
}
function progresso(txt) {
  $('barra').style.transform = `scaleX(${Math.min(1, baixado / TOTAL)})`;
  $('estado').textContent = txt || `Carregando a cidade: ${(baixado / 1e6).toFixed(1).replace('.', ',')} MB`;
}
async function binario(nome) {
  const b = await baixa('dados/' + nome); const cab = new Uint8Array(await b.slice(0, 2).arrayBuffer());
  const s = cab[0] === 0x1f && cab[1] === 0x8b ? b.stream().pipeThrough(new DecompressionStream('gzip')) : b.stream();
  return new Uint8Array(await new Response(s).arrayBuffer());
}
function planos(b, o, lin, col) {       // desfaz a "diferença na linha" gravada pelo exportar.py
  const n = lin * col, a = new Uint16Array(n);
  for (let l = 0, k = 0; l < lin; l++) for (let c = 0, v = 0; c < col; c++, k++) a[k] = v = (v + ((b[o + k] << 8) | b[o + n + k])) & 65535;
  return a;
}
async function bitmap(url, op) { return createImageBitmap(await baixa(url), { colorSpaceConversion: 'none', ...op }); }
function textura(img, srgb = true) {
  const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Q.aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}

// ---------- pedaços de shader comuns ----------
const v3 = v => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
const COMUM = `
const vec3 SOL = ${v3(SOL)};
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float ru2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float ru3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
${CEU_NOITE}
vec3 ceu(vec3 d){
  float h = clamp(d.y, 0., 1.), s = max(dot(d, SOL), 0.);
  vec3 c = mix(vec3(.80,.865,.915), vec3(.30,.52,.80), pow(h, .52));
  c += vec3(.20,.15,.07) * pow(s, 6.) * (1. - h * .5) + vec3(.35,.30,.2) * pow(s, 180.);
  return uNoite > 0. ? ceuNoite(c, h) : c;
}
vec3 nevoa(vec3 c, vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v); v /= d;
  float f = 1. - exp(-pow(d * 1.02e-4, 1.3));
  c = mix(c, ceu(normalize(vec3(v.x, max(v.y, 0.) * .4 + .015, v.z))) * vec3(.96,.985,1.), min(f, .97));
  return uNoite > 0. ? brilhoCentro(c, wp, f) : c;
}`;
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(   // a sombra some aos poucos na borda da área calculada
  /getShadow\( directionalShadowMap\[ i \]([\s\S]*?)vDirectionalShadowCoord\[ i \] \)/,
  'mix( 1.0, getShadow( directionalShadowMap[ i ]$1vDirectionalShadowCoord[ i ] ), smoothstep( .5, .38, max( abs( vDirectionalShadowCoord[ i ].x - .5 ), abs( vDirectionalShadowCoord[ i ].y - .5 ) ) ) )');

const tempo = { value: 0 };
function remendo(m, chave, uniforms, { vCab = '', vPos = '', vNormal = '', fCab = '', fCor = '', fNormal = '', fLuz = '' }) {
  const nt = extraNoite(chave, fLuz, vPos); vCab += nt.vCab; vPos = nt.vPos; fCab += nt.fCab; fLuz = nt.fLuz;
  const id = [chave, vCab, vPos, vNormal, fCab, fCor, fNormal, fLuz].join('|');   // o código entra na chave: material com a mesma chave e outro código não pega o programa alheio
  m.customProgramCacheKey = () => id;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, uNoite, { uTempo: tempo });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float uTempo;\n' + vCab)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + vNormal)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vPos + '\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float uTempo;\n' + COMUM + fCab)
      .replace('#include <map_fragment>', fCor)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + fNormal)
      .replace('#include <opaque_fragment>', fLuz + '\n#include <opaque_fragment>')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = nevoa(gl_FragColor.rgb, vWP);');
  };
  return m;
}
const FOTO_GLSL = `
uniform sampler2D uBase, uFoto; uniform vec2 uCanto; uniform float uMix;
${GLSL22(TOQUE ? 4 : 8)}
vec3 fotoEm(vec2 p){
  vec3 b = texture2D(uBase, vec2((p.x + ${R}.) / ${2 * R}., (p.y + ${R}.) / ${2 * R}.)).rgb;
  if (uMix > 0.) b = mix(b, texture2D(uFoto, clamp((p - uCanto) / ${LADO + 2 * SOBRA}., .0005, .9995)).rgb, uMix);
  return comDetalhe(b, p);
}`;
if (chaoAntigo) document.getElementById('credvoo').remove();      // o crédito durante o voo é só do chão novo
if (!chaoAntigo) Q.fotos -= 2;   // a textura do detalhe de 2022 ocupa essa vaga: a memória em fotos não aumenta

// ---------- cena ----------
const render = new THREE.WebGLRenderer({ canvas: $('tela'), antialias: true, powerPreference: 'high-performance' });
render.debug.checkShaderErrors = new URLSearchParams(location.search).has('depura');   // conferir sombreador trava ~0,6 s na primeira zona; ?depura religa
render.toneMapping = THREE.NoToneMapping; render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap;
// o aparelho tirou a placa de vídeo (falta de memória, troca de aplicativo): as fotos já foram soltas do processador, então recarrega.
// Sozinho uma vez; se cair de novo em seguida, espera o toque.
$('tela').addEventListener('webglcontextlost', () => {
  render.setAnimationLoop(null);
  let antes = 0; try { antes = +sessionStorage.getItem('vooPerdeu') || 0; sessionStorage.setItem('vooPerdeu', Date.now()); } catch { antes = Date.now(); }
  if (Date.now() - antes > 120000) return location.reload();
  const b = document.createElement('button'); b.id = 'perdeu'; b.textContent = 'A imagem parou por falta de memória gráfica. Toque para recarregar.'; b.onclick = () => location.reload();
  b.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9;width:min(320px,86vw);padding:18px;background:#141d23'; document.body.append(b);
});
const chao22 = criaChao22({ render, bitmap, toque: TOQUE, aniso: Q.aniso });   // ortofoto de 2022 perto da câmera
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 1, 42000); cam.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x9a917c, 1.25); cena.add(hemi);
const sol = new THREE.DirectionalLight(0xfff2dc, 3.0); sol.castShadow = true; sol.shadow.mapSize.set(Q.sombra, Q.sombra); sol.shadow.bias = -.0006; sol.shadow.normalBias = .5;
Object.assign(sol.shadow.camera, { left: -Q.raioSombra, right: Q.raioSombra, top: Q.raioSombra, bottom: -Q.raioSombra, near: 10, far: 2600 }); cena.add(sol, sol.target);
const abobada = new THREE.Mesh(new THREE.SphereGeometry(30000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTempo: tempo, uNoite: uNoite.uNoite },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vD; uniform float uTempo; ${COMUM} ${CEU_ABOBADA}
    void main(){ vec3 d = normalize(vD); vec3 c = ceu(d); float nuvem = 0.;
      if (d.y > .02) { vec2 p = d.xz / (d.y + .12) * 1.5 + uTempo * .002; float n = ru2(p) * .5 + ru2(p * 2.3 + 7.) * .28 + ru2(p * 5.1 + 3.) * .15 + ru2(p * 11.) * .07;
        float k = smoothstep(.52, .82, n) * smoothstep(.02, .22, d.y); c = mix(c, uNoite > 0. ? ceuNoite(vec3(.965,.97,.98), .1) * (1. + .25 * uNoite) : vec3(.965,.97,.98), k * .75); nuvem = k; }
      c += vec3(1.,.95,.8) * smoothstep(.99965, .99985, dot(d, SOL)) * (1. - smoothstep(.1, .5, uNoite)); if (uNoite > 0.) c = abobadaNoite(c, d, nuvem); gl_FragColor = vec4(c, 1.); }` }));
abobada.renderOrder = -1; abobada.frustumCulled = false; cena.add(abobada);

let enchente = null, telaCheia = null; const piso = (x, y) => enchente?.nivel ? Math.max(chao(x, y), enchente.agua(x, y)) : chao(x, y);      // chão ou, na enchente, a superfície da água
let Z, zBase = -50;                 // relevo 1301 x 1301, 8 m, linha 0 = sul
function chao(x, y) {
  const a = clamp((x + R) / 8, 0, 1299.999), b = clamp((y + R) / 8, 0, 1299.999), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * 1301 + i;
  return ((Z[k] * (1 - f) + Z[k + 1] * f) * (1 - g) + (Z[k + 1301] * (1 - f) + Z[k + 1302] * f) * g) / 50 + zBase;
}
const quadras = [];                 // um registro por quadrante de 800 m
let texBase, texAgua, texMedia, matUni;
const uLimpa = { value: /[?&]limpa=0(&|$)/.test(location.search) ? 0 : 1 };      // limpeza dos extremos da foto do chão (?limpa=0 mostra a foto como é)
// chão dos loteamentos abertos sobre a mata de 2012: grama e terra ILUSTRATIVAS, desenhadas por _scripts/chao_lotes.py (não é foto). ?chao=2012 mostra só a foto
const uLotes = { value: null }; let lotes = null;

function montaRelevo() {
  const N = 101, idx = {};
  const tira = [];                  // contorno, para a saia que esconde emendas entre níveis de detalhe
  for (let i = 0; i < N; i++) tira.push(i); for (let j = 1; j < N; j++) tira.push(j * N + N - 1);
  for (let i = N - 2; i >= 0; i--) tira.push((N - 1) * N + i); for (let j = N - 2; j > 0; j--) tira.push(j * N);
  for (const p of [1, 2, 5]) {
    const v = [];
    for (let j = 0; j < N - 1; j += p) for (let i = 0; i < N - 1; i += p) { const a = j * N + i, b = a + p, c = a + p * N, d = c + p; v.push(a, b, d, a, d, c); }
    for (let k = 0; k < tira.length; k += p) { const n = (k + p) % tira.length, a = tira[k], b = tira[n], c = N * N + k, d = N * N + n; v.push(a, c, b, b, c, d); }
    idx[p] = new THREE.BufferAttribute(new Uint16Array(v), 1);
  }
  for (let q = 0; q < NQ * NQ; q++) {
    const qi = q % NQ, qj = (q / NQ) | 0, x0 = -R + qi * LADO, y0 = -R + qj * LADO, tot = N * N + tira.length, pos = new Float32Array(tot * 3), nor = new Int8Array(tot * 4); let zmin = 1e9, zmax = -1e9;
    const alt = (i, j) => Z[clamp(j, 0, 1300) * 1301 + clamp(i, 0, 1300)] / 50 + zBase;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const gi = qi * 100 + i, gj = qj * 100 + j, z = alt(gi, gj); pos[k * 3] = x0 + i * 8; pos[k * 3 + 1] = z; pos[k * 3 + 2] = -(y0 + j * 8); zmin = Math.min(zmin, z); zmax = Math.max(zmax, z);
      const dx = (alt(gi + 1, gj) - alt(gi - 1, gj)) / 16, dy = (alt(gi, gj + 1) - alt(gi, gj - 1)) / 16, l = 1 / Math.hypot(dx, dy, 1); nor[k * 4] = -dx * l * 127; nor[k * 4 + 1] = l * 127; nor[k * 4 + 2] = dy * l * 127;
    }
    tira.forEach((a, n) => { const k = N * N + n; pos[k * 3] = pos[a * 3]; pos[k * 3 + 1] = pos[a * 3 + 1] - 25; pos[k * 3 + 2] = pos[a * 3 + 2]; for (let e = 0; e < 3; e++) nor[k * 4 + e] = nor[a * 4 + e]; });
    const u = { uBase: { value: texBase }, uFoto: { value: texBase }, uCanto: { value: new THREE.Vector2(x0 - SOBRA, -(y0 + LADO + SOBRA)) }, uMix: { value: 0 }, uAgua: { value: texAgua }, uMedia: { value: texMedia }, uLimpa, uLotes, uLoteR: { value: new THREE.Vector4() }, uLoteO: { value: new THREE.Vector4() }, ...uChao22 };
    { const l = lotes?.q[q]; if (l) { u.uLoteR.value.set(l[0], l[1], l[2], l[3]); u.uLoteO.value.set(-R + l[4] * lotes.px, -R + l[5] * lotes.px, 1 / (lotes.px * lotes.l), 1 / (lotes.px * lotes.a)); } }
    const geos = {}; for (const p of [1, 2, 5]) { const g = geos[p] = new THREE.BufferGeometry(); g.setAttribute('position', geos[1] === g ? new THREE.BufferAttribute(pos, 3) : geos[1].attributes.position); g.setAttribute('normal', geos[1] === g ? new THREE.BufferAttribute(nor, 4, true) : geos[1].attributes.normal); g.setIndex(idx[p]);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + 400, (zmin + zmax) / 2, -(y0 + 400)), Math.hypot(566, (zmax - zmin) / 2 + 25)); }
    const m = remendo(new THREE.MeshLambertMaterial(), 'chao', u, {
      fCab: FOTO_GLSL + 'uniform sampler2D uAgua, uLotes; uniform vec4 uLoteR, uLoteO; float gAgua; vec3 gCru; uniform sampler2D uMedia; uniform float uLimpa;',
      fCor: `
        float dCam = distance(vWP, cameraPosition); vec3 cf = fotoEm(vWP.xz); gCru = cf;
        if (uLoteO.z > 0.) { vec4 lt = texture2D(uLotes, (vWP.xz - uLoteO.xy) * uLoteO.zw); vec2 lr = step(uLoteR.xy, vWP.xz) * step(vWP.xz, uLoteR.zw); cf = mix(cf, lt.rgb, lt.a * lr.x * lr.y * (1. - gDet)); }
        gAgua = smoothstep(.42, .58, texture2D(uAgua, (vWP.xz + ${R}.) / ${2 * R}.).r);
        { // apara os extremos da foto: branco estourado, turquesa e preto de sombra vão para a cor média em volta (dados/chao_media.webp,
          // _scripts/chao_media.py; o alfa protege o que é claro de verdade). Terra e areia (quentes) e piscina (turquesa forte) ficam
          float k = uLimpa * (1. - smoothstep(250., 600., dCam)) * (1. - gAgua);
          if (k > 0.) {
            float lf = dot(cf, vec3(.3, .59, .11)), ciano = min(cf.g, cf.b) - cf.r, mata = smoothstep(-.002, .012, cf.g - max(cf.r, cf.b));
            float branco = smoothstep(.26, .60, lf) * (1. - smoothstep(.03, .14, cf.r - cf.b));
            float turq = smoothstep(.04, .14, ciano) * (1. - smoothstep(.28, .42, ciano));
            float preto = (1. - smoothstep(.01, .085, lf)) * (1. - .55 * mata);
            float claro = max(branco, turq) * .85, escuro = preto * .75;
            if (max(claro, escuro) > .02) {                             // a média só é lida onde há o que aparar
              vec4 md = textureLod(uMedia, (vWP.xz + ${R}.) / ${2 * R}., 0.);
              cf = mix(cf, md.rgb * (1. + .3 * branco - .2 * preto), k * max(claro * md.a, escuro));
            }
          }
        }
        float perto = 1. - smoothstep(60., 480., dCam);
        if (perto > 0.) {
          float verde = smoothstep(.0, .05, cf.g - max(cf.r, cf.b) * .97);
          float n = (ru2(vWP.xz * 1.1) - .5) * .5 + (ru2(vWP.xz * 3.7) - .5) * .55 + (ru2(vWP.xz * 12.) - .5) * .5 * (1. - smoothstep(20., 110., dCam));
          float esc = 1. - smoothstep(.0, .06, dot(cf, vec3(.33))); cf *= 1. + n * perto * mix(.34, .95, verde) * (1. - .6 * gDet); cf += perto * esc * (.5 + n) * mix(vec3(.022,.021,.020), vec3(.012,.026,.008), verde);
        }
        diffuseColor.rgb = cf;`,
      fNormal: 'normal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), .35));',
      fLuz: `
        if (gAgua > 0.) {
          vec3 V = normalize(cameraPosition - vWP); float am = .05 * exp(-dCam / 420.) + .004 * exp(-dCam / 2500.);
          vec2 p = vWP.xz; float e = .35;
          #define ONDA(q) (ru2((q) * .55 + uTempo * vec2(.35, .2)) + .5 * ru2((q) * 1.7 - uTempo * vec2(.3, .5)) + .25 * ru2((q) * 4.1 + uTempo * .8))
          float o0 = ONDA(p); vec3 nA = normalize(vec3((o0 - ONDA(p + vec2(e, 0.))) * am / e * 6., 1., (o0 - ONDA(p + vec2(0., e))) * am / e * 6.));
          vec3 Rf = reflect(-V, nA); Rf.y = abs(Rf.y); float fr = .025 + .975 * pow(1. - max(dot(V, nA), 0.), 5.);
          vec3 lama = mix(gCru, vec3(.23,.165,.075), .6) * .82 * (1. - .93 * uNoite) + vec3(.004, .009, .024) * uNoite;
          vec3 ag = mix(lama, pow(ceu(Rf), vec3(2.2)), clamp(fr, 0., .85)) + vec3(1., .9, .7) * pow(max(dot(Rf, SOL), 0.), 260.) * .9 * (1. - uNoite);
          outgoingLight = mix(outgoingLight, ag, gAgua);
        }` });
    const malha = new THREE.Mesh(geos[5], m); malha.receiveShadow = true; cena.add(malha);
    quadras[q] = { q, x0, y0, geos, malha, u, foto: 0, nivel: 5 };
  }
}

function montaEntorno(b) {          // montanhas reais em volta, com a foto do Sentinel-2 (48 x 48 km, _scripts/exportar.py horizonte)
  const N = 241, a = planos(b, 0, N, N), pos = new Float32Array(N * N * 3), v = [];
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { pos[k * 3] = -24000 + i * 200; pos[k * 3 + 1] = a[k] / 20 - 300; pos[k * 3 + 2] = 24000 - j * 200; }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const x = -24000 + i * 200, y = -24000 + j * 200; if (x >= -R && x + 200 <= R && y >= -R && y + 200 <= R) continue;
    const p = j * N + i; v.push(p, p + 1, p + N + 1, p, p + N + 1, p + N);
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(v); g.computeVertexNormals();
  { // saia no contorno do buraco: a borda de 200 m em 200 m não acompanha o relevo de dentro e sobravam frestas com o céu atrás
    const nor = [...g.attributes.normal.array], alto = [...pos], k0 = (24000 - R) / 200, k1 = (24000 + R) / 200, baixo = new Map();
    const pe = p => baixo.get(p) ?? (baixo.set(p, alto.length / 3), alto.push(pos[p * 3], pos[p * 3 + 1] - 90, pos[p * 3 + 2]), nor.push(nor[p * 3], nor[p * 3 + 1], nor[p * 3 + 2]), alto.length / 3 - 1);
    for (let k = k0; k < k1; k++) for (const [p, q] of [[k0 * N + k, k0 * N + k + 1], [k1 * N + k, k1 * N + k + 1], [k * N + k0, (k + 1) * N + k0], [k * N + k1, (k + 1) * N + k1]]) { const a = pe(p), b = pe(q); v.push(p, q, b, p, b, a, p, b, q, p, a, b); }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(alto, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(v);
  }
  const u = { uBase: { value: texBase }, uEnt: { value: texBase }, uTem: { value: 0 }, uNivel: { value: 3 } };   // até a foto chegar (ou se falhar), os dois verdes de antes
  const m = remendo(new THREE.MeshLambertMaterial(), 'entorno', u, { vCab: 'varying float vInc;', vNormal: 'vInc = normal.y;', fCab: 'varying float vInc; uniform sampler2D uBase, uEnt; uniform float uTem, uNivel;',
    fNormal: 'normal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), .35));', fCor: `
      vec2 q = clamp(vWP.xz, -${R - 20}., ${R - 20}.); float f = length(vWP.xz - q); vec2 uq = (q + ${R}.) / ${2 * R}.;
      if (uTem > .5) {
        vec3 c = texture2D(uEnt, (vWP.xz + 24000.) / 48000.).rgb;
        // na emenda a diferença de cor entre as duas fotos (borradas a ~160 m) entra na de fora e some em 1,5 km
        c += (textureLod(uBase, uq, 5.).rgb - textureLod(uEnt, (q + 24000.) / 48000., uNivel).rgb) * (1. - smoothstep(0., 1500., f));
        float mata = 1. - smoothstep(.04, .09, c.g);    // grão fino perto da borda, mais forte onde é mata (copas)
        c *= 1. + (ru2(vWP.xz * .045) + ru2(vWP.xz * .11) - 1.) * mix(.25, .8, mata) * (1. - smoothstep(100., 1400., f));
        diffuseColor.rgb = mix(textureLod(uBase, uq, 2.).rgb, max(c, 0.), smoothstep(0., 90., f));
      } else {
        float n = ru2(vWP.xz * .0021) * .5 + ru2(vWP.xz * .008) * .3 + ru2(vWP.xz * .03) * .2;
        float mata = smoothstep(.36, .52, n + (1. - vInc) * 2.4); vec3 c = mix(vec3(.185,.20,.085), vec3(.042,.068,.026), mata) * (.75 + .5 * ru2(vWP.xz * .06));
        diffuseColor.rgb = mix(textureLod(uBase, uq, 3.5).rgb, c, smoothstep(0., 500., f));
      }` });
  cena.add(new THREE.Mesh(g, m));
  // chega depois da partida, sem segurar a tela de carregamento; no celular vai a metade (40 m por pixel)
  fetch(TOQUE ? 'fotos/entorno_p.webp' : 'fotos/entorno.webp').then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(x => createImageBitmap(x, { colorSpaceConversion: 'none' })).then(img => {
    const t = textura(img); t.onUpdate = () => img.close();
    u.uNivel.value = Math.log2(160 / (48000 / img.width)); u.uEnt.value = t; u.uTem.value = 1;
  }).catch(e => console.warn('foto do horizonte não carregou', e));
}

// ---------- prédios ----------
const grade = new Map(), feitos = []; let nLev;   // quantos prédios do predios.bin são do levantamento (zonas.json, n0)
const SAI = [[-68.4, -212], [-55.6, -215.4], [-951, 2590], [-951, 2560], [-1006, 2572], [-953, 2577], [8, -181], [12, -176], [22, -160], [57, -165], [56, -161], [48, -165], [-153, -1619], [-112, -1642], [-118, -1627], [-130, -1630], [-128, -1621], [-131, -1614], [-112, -1610], [1845.8, 786], [1901, 830], [1909, 838], [-2831, 1624], [-2833.3, 1619], [-2903.4, 1644.4], [-200, -3059.6], [960, 316], [-992, 752.5], [1045, 370], [-1468, -2524.6], [378.6, -252.2], [-528.6, -664.8], [-2878.7, -2890.7], [-1134.5, -2138.5], [2948.9, 383.8], [2512.1, 666.7], [3452.9, 1977.3], [3400.8, 1951.4], [3758.2, 2121.4], [3824.9, 1616.3], [122.9, -848.4], [-3286.3, -3335.1], [1882.8, 279.0], [-2821.4, -3486.2], [-1778.5, -2529.3], [-1263.6, -3324.1], [1043.5, -2328.5], [-1402.8, -3339.8], [-2166, -2931]];   // passarelas da Sede e pista de skate, refeitas em marcos.js e centro.js; os últimos são lombadas da pista de bicicross (z11), que o levantamento deu como casas; e os anexos demolidos em volta do prédio novo e coberturas leves que o levantamento pôs como casa em cima da rua; seis sem prédio na ortofoto de 2022 nem no satélite de 2025 (terra, gramado, ruína); três contornos sobre a rua ou a calçada, sem telhado na foto de 2012 (no satélite de 2025 um é rua e calçada; nos outros dois não dá para afirmar), e o tabuleiro da pênsil da Rua Curitibanos, que o levantamento deu como casa
const VAZIO = [[121, -727], [196, -734], [209, -760], [201, -866], [178, -877], [122, -871], [112, -850]];   // gramado e pista do estádio: nada de casa genérica nem árvore
const casas = r => { const X = r.map(p => p[0]), Y = r.map(p => p[1]), f = v => Math.floor(v / 60), c = []; for (let gx = f(Math.min(...X)); gx <= f(Math.max(...X)); gx++) for (let gy = f(Math.min(...Y)); gy <= f(Math.max(...Y)); gy++) c.push(gx * 1000 + gy); return c; };
function registra(r, zt, zb, onde = grade) { const reg = { r, zt, zb }; for (const c of casas(r)) (onde.get(c) || onde.set(c, []).get(c)).push(reg); return reg; }
function retira(regs) { const fora = new Set(regs); for (const c of new Set(regs.flatMap(g => casas(g.r)))) { const l = (grade.get(c) || []).filter(g => !fora.has(g)); if (l.length) grade.set(c, l); else grade.delete(c); } }
// prédios genéricos que uma zona substitui: índices no fim do quadrante, tirados do desenho e da colisão enquanto o detalhe está montado
const DONOS = new Map(), trocaveis = [], montadas = new Set();   // índice no predios.bin → zonas; [zonas, colisão]; índices das zonas montadas
function generico() {
  const some = donos => donos.some(z => montadas.has(z));
  for (const [ds, reg] of trocaveis) reg.off = some(ds);
  for (const Qd of quadras) { const t = Qd.troca; if (!t) continue; const vivas = t.faixas.filter(([ds]) => !some(ds)), marca = vivas.map(f => f[1]).join(); if (marca === t.marca) continue; t.marca = marca; let n = t.fixos; for (const [, ini, tam] of vivas) { t.ix.array.set(t.tudo.subarray(ini, ini + tam), n); n += tam; } t.ix.needsUpdate = true; Qd.predios.geometry.setDrawRange(0, n); }
}
// triângulos de prédio genérico que cada zona substitui (zonas.js desconta das versões leves)
const pesoGenerico = () => { const n = {}; for (const Qd of quadras) for (const [ds, , tam] of Qd.troca?.faixas || []) for (const i of ds) n[i] = (n[i] || 0) + tam / 3; return n; };
const meio = r => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
const pertoDeRua = (r, d) => { const P = r.flatMap((p, i) => { const c = r[(i + 1) % r.length]; return [p, [(p[0] + c[0]) / 2, (p[1] + c[1]) / 2]]; }), [cx, cy] = meio(r), g = d + Math.max(...r.map(p => Math.hypot(p[0] - cx, p[1] - cy)));   // do contorno ao eixo da rua
  return ruas.some(({ b, l }) => cx > b[0] - g && cx < b[2] + g && cy > b[1] - g && cy < b[3] + g && l.some(q => { for (let i = 0; i + 3 < q.length; i += 2) { const ax = q[i], ay = q[i + 1], bx = q[i + 2] - ax, by = q[i + 3] - ay; if (P.some(([x, y]) => { const t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1); return Math.hypot(x - ax - bx * t, y - ay - by * t) < d; })) return true; } return false; })); };
// Frente dos genéricos (dados/frentes.bin, feito por _scripts/frentes.mjs): um byte por parede. Bits 3 e 4: 1 e 2 dá para a rua, 3 porta de casa de fundos, 0 nada. Bits 0 a 2: o recado
// `cod` do sombreador, que vai nos bits 4, 64 e 128 do estilo (as paredes das zonas não os usam): 0 nada; 1 a 4 porta no vão de resto cod - 1 na divisão por 4; 5 galpão todo de
// chapa; 6 idem, com portão no vão de resto 0; 7 parede sem rua. Garagem no embasamento só com 0
const COD = [0, 4, 64, 68, 128, 132, 192, 196];
function leFrentes(f, px, py) {
  let h = px.length; for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i] ^ py[i] << 16, 16777619) ^ h >>> 15;
  if (f && f.length === px.length + 8 && new DataView(f.buffer, f.byteOffset).getUint32(0, true) === h >>> 0) return f.subarray(8);
  console.warn('dados/frentes.bin desatualizado: rode node _scripts/frentes.mjs'); return null;
}
// cor de cada telhado que usava a foto (vista de cima e borrada, de perto vira mancha): média de alguns pontos dentro do telhado, sem os
// escuros (sombra e árvore), em RGB 565 nos dois bytes livres de aInf; o sombreador pinta o telhado liso perto da câmera
function coresDosTelhados(img) {
  const L = 2048, c = document.createElement('canvas'); c.width = c.height = L;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, L, L); const d = g.getImageData(0, 0, L, L).data; c.width = c.height = 0;
  return r => {
    const [cx, cy] = meio(r); let R_ = 0, G = 0, B = 0, n = 0;
    for (const p of [[cx, cy], ...r.map(p => [(p[0] + cx) / 2, (p[1] + cy) / 2])]) {
      const k = (clamp((R - p[1]) / (2 * R) * L | 0, 0, L - 1) * L + clamp((p[0] + R) / (2 * R) * L | 0, 0, L - 1)) * 4;
      if (d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11 < 55) continue; R_ += d[k]; G += d[k + 1]; B += d[k + 2]; n++;
    }
    if (!n) { R_ = 122; G = 112; B = 104; n = 1; }
    const v = (R_ / n >> 3) << 11 | (G / n >> 2) << 5 | (B / n >> 3);
    return [v >> 8, v & 255];
  };
}
function montaPredios(b, frentes) {
  const corTelhado = coresDosTelhados(imgMapa);
  const [N, T] = new Uint32Array(b.slice(0, 8).buffer); let o = 8; const u8 = n => { const a = b.subarray(o, o + n); o += n; return a; }; const u16 = n => { const a = planos(b, o, 1, n); o += 2 * n; return a; };
  const qd = u8(N), nn = u8(N), fl = u8(N), an = u8(N), bs = u16(N), al = u16(N), px = u16(T), py = u16(T), fren = leFrentes(frentes, px, py);
  let sem = 7; const rnd = () => ((sem = (sem * 1664525 + 1013904223) >>> 0) / 4294967296), entre = (a, c) => a + (c - a) * rnd();
  let G; const nova = () => { const base = []; return { p: [], n: [], u: [], i: [], x: base, base, k: new Map() }; };
  const vert = (x, y, z, nx, ny, nz, u, v, inf, solo = 0) => { G.p.push(x, z, -y); G.n.push(nx * 127, nz * 127, -ny * 127, solo); G.u.push(u, v); G.i.push(inf[0], inf[1], inf[2], inf[3]); return G.p.length / 3 - 1; };
  const quad = (a, c, d, e) => G.x.push(a, c, d, a, d, e);
  const face = (ps, inf) => { // polígono plano convexo com normal própria
    const [A, B, C] = ps, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    const k = ps.map(p => vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, 0, 0, inf)); for (let i = 2; i < k.length; i++) G.x.push(k[0], k[i - 1], k[i]);
  };
  const caixa = (c, w, h, cx, cy, u, v, z0, z1, inf) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [cx + s * w * u[0] + t * h * v[0], cy + s * w * u[1] + t * h * v[1]]); for (let i = 0; i < 4; i++) { const a = q[i], d = q[(i + 1) % 4]; face([[...a, z0], [...d, z0], [...d, z1], [...a, z1]], inf); } face(q.map(p => [...p, z1]), inf); };
  const malhas = () => { if (!G) return; const faixas = []; let tudo = G.base; const fixos = tudo.length; if (G.k.size) { tudo = tudo.slice(); for (const [ds, x] of G.k) { faixas.push([ds, tudo.length, x.length]); for (const v of x) tudo.push(v); } } if (!tudo.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(G.p), 3)); normalESolo(g, G.n); g.setAttribute('aUV', new THREE.BufferAttribute(new Float32Array(G.u), 2)); g.setAttribute('aInf', new THREE.BufferAttribute(new Uint8Array(G.i), 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(tudo), 1));
    const Qd = quadras[qAtual], m = new THREE.Mesh(g, matPredio(Qd.u)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; cena.add(m); Qd.predios = m; if (faixas.length) { g.index.setUsage(THREE.DynamicDrawUsage); Qd.troca = { fixos, faixas, ix: g.index, tudo: Uint32Array.from(tudo) }; } };
  // os acrescentados no fim do arquivo (_scripts/predios_faltam.py) entram na malha da quadra deles, com sorteio próprio para não mudar os outros. A semente é o 1º vértice (em 0,2 m), não o índice: tirar ou pôr peça na lista não muda a cara das que ficam
  const ini = new Uint32Array(N + 1), grupos = new Map(); let qAtual = -1; const N0 = nLev ?? N;
  for (let k = 0; k < N; k++) { ini[k + 1] = ini[k] + nn[k]; let g = grupos.get(qd[k]); if (!g) grupos.set(qd[k], g = []); g.push(k); }
  for (const k of [...grupos.values()].flat()) {
    if (qd[k] !== qAtual) { malhas(); qAtual = qd[k]; G = nova(); }
    const m = nn[k]; let r = []; for (let i = 0, ip = ini[k]; i < m; i++, ip++) r.push([(px[ip] - 32768) / 5, (py[ip] - 32768) / 5]);
    let ar = 0; for (let i = 0; i < m; i++) { const a = r[i], c = r[(i + 1) % m]; ar += a[0] * c[1] - a[1] * c[0]; } const vira = ar < 0; if (vira) { r.reverse(); ar = -ar; } ar /= 2; if (ar < 3) continue;
    { const [a, c] = meio(r); if (dentro(VAZIO, a, c) || livreParque(a, c) || naSede(a, c) || k < N0 && feitos.some(f => dentro(f.r, a, c) || dentro(r, f.m[0], f.m[1])) || SAI.some(f => dentro(r, f[0], f[1]))) continue; }   // já tem modelo detalhado
    // os de zona ficam à parte e com sorteio próprio, para não mudar a aparência dos outros
    const dono = DONOS.get(k), guardado = sem; if (k >= N0) sem = Math.imul(px[ini[k]], 73856093) ^ Math.imul(py[ini[k]], 19349663); else if (dono) sem = k * 7919 + 1; if (dono) { let x = G.k.get(dono); if (!x) G.k.set(dono, x = []); G.x = x; } else G.x = G.base;
    const z0 = bs[k] / 50 - 50, Ht = al[k] / 100, zt = z0 + Ht, tel = fl[k] & 3, ex = fl[k] >> 2 & 1, uni = (fl[k] >> 3 & 3) - 1, teto = fl[k] >> 5, fh_ = an[k] / 10, nfl = Math.max(1, Math.round((Ht - 1) / fh_)), fh = Math.max(1.8, (Ht - 1) / nfl);
    let est = uni >= 0 ? (uni === 1 ? 1 : 3) : ar > 1100 && nfl <= 3 ? 3 : Ht < 5.5 ? [0, 0, 2, 2, 0][rnd() * 5 | 0] : Ht > 13 && rnd() < .55 ? 1 : [0, 0, 2, 0, 2][rnd() * 5 | 0];
    let ter = (nfl >= 2 && rnd() < .55) || (nfl === 1 && ar > 220 && rnd() < .3) ? 8 : 0; const tom = uni >= 0 ? 10 : rnd() * 256 | 0, bw = uni >= 0 ? 3.7 : entre(2.9, 4.4);
    if (ter && k >= N0 && !(ar >= 100 && pertoDeRua(r, 12))) ter = 0;   // vitrine nas acrescentadas: só em prédio de 100 m² ou mais, de frente para a rua
    // encosta: a parede desce até o chão mais baixo, mas os andares são só os da altura do levantamento (telhado menos o chão médio do contorno), contados
    // do telhado para baixo; o que sobra embaixo é embasamento (bit 16 do estilo, no sombreador). piso = altura do 1º andar acima de z0; 1 no terreno plano
    let piso = 1, na = nfl, fa = fh, emb = 0; {
      let h = zt - r.reduce((t, p) => t + chao(p[0], p[1]), 0) / m;
      if (k >= N0 && h > 3) { let alto = -1e9; r.forEach((p, i) => { const c = r[(i + 1) % m]; for (let t = 0; t < 1; t += .25) alto = Math.max(alto, chao(p[0] + (c[0] - p[0]) * t, p[1] + (c[1] - p[1]) * t)); }); if (Math.abs(zt - alto - 1.8) < .06) h = 3; }   // telhado erguido pelo predios_faltam.py: casa térrea
      if (Ht - h >= 2.2 && h < 12) { piso = Ht - h; na = Math.max(1, Math.round(h / fh_)); fa = Math.max(1.8, h / na); emb = 16; if (na < 2 && ar <= 220) ter = 0; if (est === 1 && uni < 0) est = 0; }
      if (k >= N0 && na === 1 && !ter && fa > 4) fa = Math.max(3.2, fa * .75); }   // térrea de pé-direito alto: janela de altura comum e uma faixa lisa de parede acima dela
    const c0 = fren ? fren[ini[k]] & 7 : 0, chapa = c0 === 5 || c0 === 6; if (chapa) { est = 3; ter = 0; na = 2; fa = (Ht - piso) / 2; }      // estrutura de pátio industrial, alta e pequena: galpão de chapa
    // retângulo envolvente (para telhado de duas ou quatro águas)
    let ret = null; for (let i = 0; i < m; i++) { const a = r[i], c = r[(i + 1) % m], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .5) continue; const u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; let p0 = 1e9, p1 = -1e9, q0 = 1e9, q1 = -1e9; for (const p of r) { const s = p[0] * u[0] + p[1] * u[1], t = -p[0] * u[1] + p[1] * u[0]; p0 = Math.min(p0, s); p1 = Math.max(p1, s); q0 = Math.min(q0, t); q1 = Math.max(q1, t); } const A = (p1 - p0) * (q1 - q0); if (!ret || A < ret.A) ret = { A, u, w: [-u[1], u[0]], p0, p1, q0, q1 }; }
    if (!ret) continue; if (ret.p1 - ret.p0 < ret.q1 - ret.q0) { const { u, w, p0, p1, q0, q1 } = ret; ret = { A: ret.A, u: w, w: [-u[0], -u[1]], p0: q0, p1: q1, q0: -p1, q1: -p0 }; }
    const larg = ret.q1 - ret.q0, comp = ret.p1 - ret.p0, aguas = tel === 1 && Ht < 12 && ar / ret.A > .7 && larg < 26, telha = teto > 0 && teto < 4, mureta = !aguas && !telha && tel !== 2 && ar > 30 && Ht > 3.2 ? .55 : 0;
    const topoT = teto ? [0, 3, 7, 5, 2, 1][teto] : ex ? 1 : tel === 1 ? 3 : tel === 2 ? 4 : tel === 3 ? 5 : 2;
    // garagem, portão e vitrine (o térreo `ter`) só na parede da rua
    const inf = [0, 0, tom, na]; let bay = 0; for (let i = 0; i < m; i++) { const a = r[i], c = r[(i + 1) % m], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); if (l < .05) continue; const nx = dy / l, ny = -dx / l, nb = Math.max(1, Math.round(l / bw)), v0 = -piso / fa, v1 = (Ht - piso + mureta) / fa; const U = l < 1.6 ? .02 : nb, [sa, sc] = l < 1.6 ? [0, 0] : soloNaFace(chao, a, c, nx, ny, z0 + piso, fa);
      const F = fren ? fren[ini[k] + (vira ? (2 * m - 2 - i) % m : i)] : 8; inf[1] = est | (F + 8 & 16 ? ter : 0) | emb | COD[F & 7]; if (chapa) bay = bay + 3 - ((bay + 3 + ((F & 7) === 6 ? nb >> 1 : 0)) & 3);
      quad(vert(a[0], a[1], z0, nx, ny, 0, bay, v0, inf, sa), vert(c[0], c[1], z0, nx, ny, 0, bay + U, v0, inf, sc), vert(c[0], c[1], zt + mureta, nx, ny, 0, bay + U, v1, inf, sc), vert(a[0], a[1], zt + mureta, nx, ny, 0, bay, v1, inf, sa)); bay += nb; }
    // telhado pintado: rumo da queda no byte 3; na tampa plana, também a largura de cada par de águas (byte 1) e a posição no telhado (aUV), para o sombreador desenhar a queda
    const rumo = Math.round(Math.atan2(ret.w[1], ret.w[0]) / 6.283185 * 256) & 255, vaos = Math.max(1, Math.round(larg / 24)), queda = telha && !aguas && larg > 3 && ar / ret.A > .6, it = [topoT, 0, tom, rumo], itp = queda ? [topoT, Math.min(255, Math.round(larg / vaos * 4)), tom, rumo] : it;
    const ct = topoT === 1 ? corTelhado(r) : null; if (ct) { it[1] = ct[0]; it[3] = ct[1]; }
    const tri = m === 3 ? [[0, 1, 2]] : THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(p[0], p[1])), []); const vt = r.map(p => queda ? vert(p[0], p[1], zt, 0, 0, 1, (p[1] * ret.w[1] + p[0] * ret.w[0] - ret.q0) / larg * vaos, p[0] * ret.u[0] + p[1] * ret.u[1] - ret.p0 + 1 + 1000 * Math.round(comp), itp) : vert(p[0], p[1], zt, 0, 0, 1, 0, 0, it)); for (const t of tri) G.x.push(vt[t[0]], vt[t[1]], vt[t[2]]);
    if (aguas) {
      const e = .5, P0 = ret.p0 - e, P1 = ret.p1 + e, Q0 = ret.q0 - e, Q1 = ret.q1 + e, qm = (Q0 + Q1) / 2, h = (Q1 - Q0) / 2 * entre(.34, .46), W = (p, q, z) => [p * ret.u[0] + q * ret.w[0], p * ret.u[1] + q * ret.w[1], z], z = zt - .05;
      const quatro = (comp < 1.7 * larg && rnd() < .6) || rnd() < .15, s = quatro ? Math.min((Q1 - Q0) * .42, (P1 - P0) * .48) : 0, a = W(P0, Q0, z), c = W(P1, Q0, z), d = W(P1, Q1, z), f = W(P0, Q1, z), c1 = W(P0 + s, qm, z + h), c2 = W(P1 - s, qm, z + h), oit = [6, 0, tom, 0];
      face([a, c, c2, c1], it); face([d, f, c1, c2], it); const itc = ct ? it : [topoT, 0, tom, rumo + 64 & 255]; face([c, d, c2], quatro ? itc : oit); face([f, a, c1], quatro ? itc : oit);
    } else if (tel === 0 && ar > 90 && larg > 7 && ar / ret.A > .75 && (!ex || rnd() < .45)) {
      const nd = Math.min(3, 1 + (ar / 260 | 0)); for (let i = 0; i < nd; i++) { const w = i ? entre(.5, .8) : entre(1, 1.7), h = w * entre(.8, 1.2), p = entre(ret.p0 + 2.5 + w, Math.max(ret.p0 + 2.6 + w, ret.p1 - 2.5 - w)), q = entre(ret.q0 + 2.2 + h, Math.max(ret.q0 + 2.3 + h, ret.q1 - 2.2 - h)); const sobe = i ? entre(.6, 1.2) : entre(2.2, 2.7); if (!telha) caixa(0, w, h, p * ret.u[0] + q * ret.w[0], p * ret.u[1] + q * ret.w[1], ret.u, ret.w, zt, zt + sobe, [6, 0, tom, 0]); }   // sobre telha não vai caixa; o sorteio anda igual
    }
    const reg = registra(r, zt + mureta); if (dono) { trocaveis.push([dono, reg]); reg.donos = dono; reg.off = true; }   // a colisão deles só entra depois de postos os carros
    if (dono || k >= N0) sem = guardado;
  }
  malhas();
}
function dentro(r, x, y) { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; }
function topoPredio(x, y, z) { let t = -1e9;   // z: altura de quem pergunta; por baixo de um elevado (zb) ele não conta
  for (const p of grade.get(Math.floor(x / 60) * 1000 + Math.floor(y / 60)) || []) if (p.zt > t && !p.off && !(p.zb !== undefined && z < p.zb) && dentro(p.r, x, y)) t = p.zt; return t; }
/** o mundo como ficará com a zona dentro, sem mexer no que vale agora: a colisão dela (posta aos poucos por `poe`) no lugar dos genéricos que ela substitui */
function topoCom(zona) {
  const dela = new Map(); let n = 0;
  return { poe(regs) { for (; n < regs.length; n++) registra(...regs[n], dela); },
    topo(x, y, z) { let t = -1e9; const c = Math.floor(x / 60) * 1000 + Math.floor(y / 60); for (const g of [grade, dela]) for (const p of g.get(c) || []) if (p.zt > t && !p.off && !p.donos?.includes(zona) && !(p.zb !== undefined && z < p.zb) && dentro(p.r, x, y)) t = p.zt; return t; } };
}
function tetoSobre(x, y, z) { let t = 1e9; for (const p of grade.get(Math.floor(x / 60) * 1000 + Math.floor(y / 60)) || []) if (!p.off && p.zb !== undefined && z < p.zb && p.zb < t && dentro(p.r, x, y)) t = p.zb; return t; }

let texFach, texFachM;
function atlas(img) {               // 4 colunas x 5 linhas -> 20 camadas (assim o borrão de longe não mistura fachadas)
  const L = 256, c = new OffscreenCanvas(L, L), x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(L * L * 4 * 20), w = img.width / 4, h = img.height / 5;
  for (let k = 0; k < 20; k++) { x.setTransform(1, 0, 0, -1, 0, L); x.drawImage(img, (k % 4) * w, (k / 4 | 0) * h, w, h, 0, 0, L, L); d.set(x.getImageData(0, 0, L, L).data, k * L * L * 4); }
  const t = new THREE.DataArrayTexture(d, L, L, 20); t.format = THREE.RGBAFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Q.aniso; t.needsUpdate = true; return t;
}
const PAL = [[.84, .82, .76], [.80, .72, .56], [.82, .82, .80], [.78, .70, .56], [.64, .68, .70], [.88, .86, .82], [.70, .50, .40], [.80, .76, .60], [.66, .71, .62], [.82, .75, .66], [.86, .86, .88], [.70, .62, .53]];
// telhado de barro dos prédios genéricos, que mostram a própria foto: a mesma subida das zonas (_scripts/telhado_cor.py), só na saturação.
// Some em 0,62; só matiz de barro (-20 a 38 graus), nem cinza nem sombra. ?telha=0 desliga. A conta é em raiz (perto do sRGB), sem textura.
const REALCA_TELHA = new URLSearchParams(location.search).get('telha') !== '0';
const TELHA_GLSL = `vec3 realceTelha(vec3 c){
  vec3 q = sqrt(c); float M = max(q.r, max(q.g, q.b)), d = M - min(q.r, min(q.g, q.b)), s = d / max(M, .001), h = (q.g - q.b) / max(d, .001);
  float k = step(M, q.r) * smoothstep(.15, .22, s) * smoothstep(.22, .30, M) * smoothstep(-.333, -.26, h) * (1. - smoothstep(.55, .633, h));
  vec3 r = M - (M - q) * (1. + k * .10 * clamp((.62 - s) / .26, 0., 1.) / max(s, .15)); return r * r;
}`;
// Telhado pintado (byte `teto` do predios.bin: onde a foto não mostra o telhado do prédio; quem decide é _scripts/telhados_pintados.py).
// p = aUV, i = aInf: rumo da queda em i.w; com i.y > 0 a tampa é plana e a queda é só desenhada (cumeeira, espigão nas casas curtas, luz de cada água).
// O desenho da telha some com a distância. Barro na cor comum das zonas (matiz 17, saturação 0,48).
const TETO_GLSL = `vec2 gQueda;
vec3 teto(float tipo, float tom, vec2 p, vec4 i, vec3 w, float dC){
  float g = i.w * .0245437, larg = i.y * .25, cume = 9., sorte = fract(tom * .29); vec2 W = vec2(cos(g), -sin(g)), U = vec2(-W.y, W.x); gQueda = vec2(0.);
  if (larg > .1) {
    float a = (fract(p.x) - .5) * larg, comp = floor(p.y * .001), b = p.y - comp * 1000. - 1., e = min(b, comp - b), bei = larg * .5 - abs(a); cume = abs(a);
    bool quatro = tipo < 3.5 && comp < 1.7 * larg && fract(tom * .61) < .6;
    if (quatro && e < bei) { cume = bei - e; vec2 q = W; W = b < comp * .5 ? -U : U; U = q; }
    else { if (quatro) cume = min(cume, e - bei); W *= sign(a); }
    gQueda = W * (tipo < 3.5 ? .38 : tipo > 6.5 ? .22 : .12);
  }
  float cm = dot(w.xz, W), cl = dot(w.xz, U), fino = 1. - smoothstep(22., 70., dC), medio = 1. - smoothstep(90., 260., dC);
  float mancha = ru2(w.xz * .45 + tom) * .6 + ru2(vec2(cl * 1.6, cm * .22) + tom) * .4 - .5; vec3 c;
  if (tipo < 3.5) {
    c = mix(vec3(.158, .068, .045), vec3(.345, .158, .094), sorte) * (1. + mancha * .55);
    c *= 1. + fino * (.16 * sin(cl * 27.3) - .22 * smoothstep(.72, 1., fract(cm * 2.7)));
  } else if (tipo > 6.5) {
    c = (sorte < .4 ? vec3(.238, .222, .195) : sorte < .75 ? vec3(.390, .402, .378) : vec3(.146, .139, .124)) * (1. + mancha * .5);
    c *= 1. + fino * .13 * sin(cl * 35.5) - medio * .16 * step(.95, fract(cm * .52)); 
  } else {
    c = mix(vec3(.45, .47, .47), vec3(.62, .64, .62), sorte) * (1. + mancha * .22);
    c *= 1. - medio * .20 * smoothstep(.86, .93, fract(cl)) - medio * .10 * step(.985, fract(cm * .16));
  }
  return c * (1. + .16 * medio * (1. - smoothstep(.12, .26, cume)));
}`;
// embasamento da casa em encosta, do piso do 1º andar (uv.y = 0) para baixo; s = o chão no meio do vão, em andares (negativo). Muro de reboco escurecido, concreto
// ou bloco, com cinta no piso e, no muro alto, pilares e uma cinta por andar; numa parte dos vãos altos, garagem no chão ou janelinha de porão
// (bit 32: sem elas, em lado encostado no vizinho ou onde a zona já põe as suas). Não é vidro: não acende
const BASE_GLSL = `
      vec3 embasamento(vec2 uv, float s, float tom, vec3 tinta, vec2 gx, vec2 gy, bool vaos, bool garagem) {
        float y = -uv.y * 3., hb = -s * 3., x = fract(uv.x), px = max(length(vec2(gx.x, gy.x)), 1e-4), py = max(length(vec2(gx.y, gy.y)) * 3., 1e-4), q = fract(tom * .618), nivel = floor(-uv.y), yn = y - nivel * 3.;
        float cinta = 1. - smoothstep(.2 - py, .2 + py, yn), sombra = (1. - smoothstep(.26, .26 + max(py, .16), yn)) * (1. - cinta), h = h21(vec2(floor(uv.x) + tom * 3., 5.));
        vec3 cinza = vec3(.33, .32, .30), muro = tinta * .62;
        if (q > .45) { muro = cinza * (.8 + .3 * fract(tom * .173));
          if (q > .75) { vec2 b = vec2(uv.x * 9. + .5 * mod(floor(y / .2), 2.), y / .2), g = abs(fract(b) - .5); float perto = 1. - smoothstep(.12, .5, max(px * 9., py / .2)); muro *= 1. + perto * ((h21(floor(b) + tom) - .5) * .34 - .3 * step(.44, max(g.x, g.y))); } }
        vec3 c = muro; float lado = min(x, 1. - x), alto = step(2.6, hb);
        c = mix(c, cinza * 1.12, alto * (1. - smoothstep(.05 - px, .05 + px, lado)));
        c = mix(c * (1. - .35 * sombra), mix(cinza * 1.25, tinta * .85, step(q, .45)), cinta * (nivel < .5 ? 1. : step(nivel * 3. + 1., hb)));
        if (alto > .5 && vaos) {
          float f = uv.y - s + .03, tipo = fract(tom * .271);
          if (garagem && h < .3 && tipo < .6) { if (f < .84) { vec3 k = vec3(x, max(f, .05), 4. * 4. + (tipo < .35 ? 1. : 2.)); vec3 t = pow(textureGrad(uF, k, gx, gy).rgb, vec3(2.2)), mm = textureGrad(uFM, k, gx, gy).rgb; c = mix(t * .9, muro, mm.g); } }
          else if (h21(vec2(floor(uv.x) + tom * 3., 9. + nivel)) > .5 + .25 * nivel && nivel * 3. + 1.9 < hb) { vec2 d = abs(vec2(x - .5, yn - .95)) - vec2(.15, .27); float a = max(d.x * 3.6, d.y); c = mix(c, cinza * 1.5, 1. - smoothstep(.0, .02 + py, a - .06)); c = mix(c, vec3(.03, .035, .04), 1. - smoothstep(.0, .02 + py, a)); }
        }
        return c;
      }`;
function matPredio(u) {
  return remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'predio', { ...u, uF: { value: texFach }, uFM: { value: texFachM } }, {
    vCab: 'attribute vec2 aUV; attribute vec4 aInf; attribute float aSolo; varying vec2 vUVf; varying float vSolo; flat varying vec4 vInf;', vPos: 'vUVf = aUV; vInf = aInf; vSolo = aSolo * .03125;',
    fCab: FOTO_GLSL + `precision highp sampler2DArray; uniform sampler2DArray uF, uFM; varying vec2 vUVf; varying float vSolo; flat varying vec4 vInf; float gVidro; float gFoto;
      const vec3 PAL[12] = vec3[12](${PAL.map(c => `vec3(${c.map(v => (v ** 2.2).toFixed(4))})`)});
      ${TELHA_GLSL}
      ${TETO_GLSL}
      ${BASE_GLSL}`,
    fCor: `
      gVidro = 0.; gFoto = 0.; gQueda = vec2(0.); float tipo = vInf.x, tom = vInf.z; vec3 tinta = PAL[int(mod(tom, 12.))] * (.86 + .28 * fract(tom * .0913)); vec3 c = tinta;
      float suj = ru2(vWP.xz * .35 + vWP.y * .4) * .16 + .92; float dC = distance(vWP, cameraPosition);
      if (tipo < .5) {
        float andar = floor(vUVf.y), vao = floor(vUVf.x); vec2 gx = dFdx(vUVf), gy = dFdy(vUVf), hx = gx, hy = gy, gs = vec2(dFdx(vSolo), dFdy(vSolo)), gu = vec2(gx.x, gy.x); float est = mod(vInf.y, 4.), ter = step(7.5, mod(vInf.y, 16.)), emb = step(15.5, mod(vInf.y, 64.)), cod = step(3.5, mod(vInf.y, 8.)) + 2. * step(63.5, mod(vInf.y, 128.)) + 4. * step(127.5, vInf.y);      // cod: COD, no montaPredios
        bool aqui = cod > .5 && cod < 4.5 && mod(vao, 4.) == cod - 1. || cod == 6. && mod(vao, 4.) < .5;   // vão da porta garantida
        float chaoV = vSolo + dot(gs, gu) / max(dot(gu, gu), 1e-14) * (vao + .5 - vUVf.x), yp = (vUVf.y - chaoV) / .7;      // chão no meio do vão; yp, a altura acima dele em portas
        bool solta = aqui && (chaoV < -.24 || chaoV >= .26) && chaoV + .74 < vInf.w;      // chão longe do piso: a porta sai dele, num vão só dela (sem janela nos andares que ela toca)
        if (andar >= 0. && vUVf.y < vInf.w) {
          // janela e barranco (site/assenta.js faz o mesmo na geometria): s = o chão no meio do vão, em fração do andar. A porta sobe até ele; a janela
          // fica com o peitoril logo acima, mais baixa; sem altura para ela, a parede fica lisa
          float s = chaoV - andar + .04;
          bool alto = emb > .5 && andar < .5 && s < -.2;   // em cima do embasamento não há porta para a rua
          float linha = andar < .5 && ter > .5 && s < .36 && !alto ? 4. : est; float col = est == 1. && linha < 4. ? floor(fract(tom * .37) * 4.) : floor(h21(vec2(vao + tom * 3., linha * 7. + (est == 3. ? 0. : tom))) * 4.);
          float f = fract(vUVf.y); if (alto && linha == 2. && col == 1.) col = 0.;
          if (cod > 4.5 && cod < 6.5) col = mod(col, 2.);
          if (linha == 2. && col == 1. && andar > .5 && s < -.2) col = 0.;      // porta no ar, sem sacada: janela (nos genéricos e nas zonas)
          bool lisa = solta && andar < chaoV + .7 && andar + 1. > chaoV;
          if (!solta && aqui && andar < .5 && !alto && s < .3) { if (est == 3. || linha == 4. && col == 2.) { linha = 4.; col = 1.; } else if (linha == 4. || est == 1.) { linha = 4.; if (col != 1.) col = 3.; } else { linha = 2.; col = 1.; } }
          if (s > .06) {
            if (linha == 0. && col == 2. || linha == 2. && col == 1. && s > .3) col = 0.;
            float pe = linha == 0. ? .25 : linha == 1. ? .31 : linha == 2. ? .35 : col < 1.5 ? .62 : .24, k = 1.;
            if (linha == 4. || linha == 2. && col == 1.) { k = max(1., (linha == 2. ? .72 : col == 0. ? .90 : .79) / (1. - s)); f = .03 + (f - s + .03) * k; } else if (s > pe) { k = (1. - pe) / (1. - s); f = 1. - (1. - f) * k; }
            f = max(f, .06); gx.y *= k; gy.y *= k;
          }
          if (lisa) {      // o trecho sem janela da mesma parede
            vec3 k = est == 1. || est == 3. ? vec3(1., .15, .05) : vec3(.24, 1., 0.), uv = vec3(fract(vUVf.x) * k.x + (k.x < 1. ? .02 : 0.), fract(vUVf.y) * k.y + k.z, est == 1. ? 4. + floor(fract(tom * .37) * 4.) : est == 3. ? 12. + col : 8.);
            vec3 t = pow(textureGrad(uF, uv, hx * k.xy, hy * k.xy).rgb, vec3(2.2)); c = mix(t, t * tinta * 1.28, textureGrad(uFM, uv, hx * k.xy, hy * k.xy).g);
          } else if (s < .74) {
          vec3 uv = vec3(fract(vUVf.x), f, linha * 4. + col); vec3 t = pow(textureGrad(uF, uv, gx, gy).rgb, vec3(2.2)); vec3 mm = textureGrad(uFM, uv, gx, gy).rgb;
          c = mix(t, t * tinta * 1.28, mm.g); gVidro = mm.r;
          }
        } else if (emb > .5 && vUVf.y < 0.) c = embasamento(vUVf, chaoV, tom, tinta, gx, gy, mod(vInf.y, 64.) < 47.5 && !solta, cod < .5);
        if (solta && yp < 1.) { float xp = (fract(vUVf.x) - .68) / .26; if (xp > 0. && xp < 1.) { c = pow(textureGrad(uF, vec3(mix(.612, .886, xp), max(yp, .03) * .68, 9.), gx, gy).rgb, vec3(2.2)); gVidro = 0.; } }
        c *= suj * mix(.72, 1., smoothstep(-.2, 1.4, vUVf.y - emb * min(vSolo, 0.)));
      } else if (tipo < 1.5) { c = fotoEm(vWP.xz); ${REALCA_TELHA ? 'c = realceTelha(c);' : ''} gFoto = 1.; if (dC < 350.) c *= 1. + (ru2(vWP.xz * 2.7) + ru2(vWP.xz * 9.) - 1.) * .16 * (1. - dC / 350.); }
      else if (tipo < 2.5) c = vec3(.40,.40,.385) * suj * (.8 + .4 * fract(tom * .173));
      else if (tipo < 3.5) c = teto(tipo, tom, vUVf, vInf, vWP, dC);
      else if (tipo < 4.5) { vec2 g = fract(vWP.xz * vec2(.55, .55)); c = mix(vec3(.02,.03,.07), vec3(.35), step(.95, max(g.x, g.y))); }
      else if (tipo < 5.5) c = teto(tipo, tom, vUVf, vInf, vWP, dC);
      else if (tipo < 6.5) c = tinta * suj * .9;
      else c = teto(tipo, tom, vUVf, vInf, vWP, dC);
      if (tipo > .5 && tipo < 1.5 && vInf.y + vInf.w > .5) {            // telhado que usava a foto: liso, na cor dele, até ~400 m
        float lisa = 1. - smoothstep(230., 420., dC);
        if (lisa > 0.) {
          vec3 m = vec3(floor(vInf.y / 8.) / 31., (mod(vInf.y, 8.) * 8. + floor(vInf.w / 32.)) / 63., mod(vInf.w, 32.) / 31.); float lum = dot(m, vec3(.3, .59, .11));
          vec3 cor = m.r > m.g * 1.13 && m.r > m.b * 1.2 ? mix(vec3(lum), m, 1.08) * clamp(.44 / max(lum, .1), .85, 1.25)      // telha de barro
            : min(mix(vec3(lum), m, .45) * clamp(.56 / max(lum, .1), .9, 1.35), vec3(.85));                                    // laje e chapa
          c = mix(c, pow(clamp(cor, 0., 1.), vec3(2.2)), lisa); gFoto = 1. - lisa;
        }
      }
      diffuseColor.rgb = c;`,
    fNormal: 'if (gFoto > .5) normal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), .45)); else if (dot(gQueda, gQueda) > 0.) normal = normalize((viewMatrix * vec4(gQueda.x, 1., gQueda.y, 0.)).xyz);',
    fLuz: `if (gVidro > .01) { vec3 V = normalize(vWP - cameraPosition), nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), rf = reflect(V, nW); float fr = .10 + .7 * pow(1. - abs(dot(V, nW)), 4.); outgoingLight = mix(outgoingLight, pow(ceu(vec3(rf.x, abs(rf.y), rf.z)), vec3(2.2)), gVidro * fr); }`,
  });
}

// ---------- árvores ----------
const celulas = []; let matArv, profArv, geoPerto, geoLonge, copaZona;
function geoCopa(cartas, tam, miolo, tronco) {   // copa = cartões com ramos de folhas virados para fora + miolo escuro + tronco
  const p = [], n = [], u = []; let sm = 11; const rn = () => ((sm = (sm * 16807) % 2147483647) / 2147483647);
  const V = (P, N, U) => { p.push(...P); n.push(...N); u.push(...U); };
  for (let i = 0; i < cartas; i++) {
    const y = 1 - 2 * (i + .5) / cartas, rr = Math.sqrt(1 - y * y), a = i * 2.39996 + rn() * .5, d = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), k = .60 + rn() * .30, c = d.clone().multiplyScalar(k); if (y < -.55) c.multiplyScalar(.8);
    const f = d.clone().add(new THREE.Vector3(rn() - .5, rn() - .2, rn() - .5).multiplyScalar(1.1)).normalize(), t = new THREE.Vector3(rn() - .5, rn() - .5, rn() - .5).cross(f).normalize(), b = f.clone().cross(t), s = tam * (.75 + rn() * .5), N = d.clone().multiplyScalar(.85).add(new THREE.Vector3(0, .35, 0)).normalize(), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, l]) => [c.clone().addScaledVector(t, m * s).addScaledVector(b, l * s), [(m + 1) / 2, (l + 1) / 2]]);
    for (const e of [0, 1, 2, 0, 2, 3]) V(q[e][0].toArray(), N.toArray(), q[e][1]);
  }
  { const g = new THREE.IcosahedronGeometry(miolo, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const P = [a.getX(i), a.getY(i), a.getZ(i)]; V(P, P.map(v => v / miolo), [-1, 0]); } }
  if (tronco) { const g = new THREE.CylinderGeometry(.05, .08, 1.1, 5, 1, true).toNonIndexed(), a = g.attributes.position, b = g.attributes.normal; for (let i = 0; i < a.count; i++) V([a.getX(i), a.getY(i) - 1.3, a.getZ(i)], [b.getX(i), b.getY(i), b.getZ(i)], [-3, 0]); }
  return { p: new THREE.BufferAttribute(new Float32Array(p), 3), n: new THREE.BufferAttribute(new Float32Array(n), 3), u: new THREE.BufferAttribute(new Float32Array(u), 2) };
}
function texFolhas() {
  const L = 256, c = new OffscreenCanvas(L, L), g = c.getContext('2d'); let sm = 5; const rn = () => ((sm = (sm * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 520; i++) { const a = rn() * 6.283, d = Math.sqrt(rn()) * 112 * (.72 + .28 * Math.sin(a * 5 + 1) ** 2), v = 90 + i / 520 * 120 + rn() * 45 | 0; g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(rn() * 6.283); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, 4 + rn() * 6, 2.2 + rn() * 3, 0, 0, 7); g.fill(); g.restore(); }
  const im = g.getImageData(0, 0, L, L), D = im.data; for (let k = 0; k < D.length; k += 4) if (D[k + 3] < 8) D[k] = D[k + 1] = D[k + 2] = 120; const t = new THREE.DataTexture(new Uint8Array(D.buffer), L, L); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}
const COPA_V = `attribute vec4 iPos, iCor; attribute vec2 aFol; varying vec3 vCor; varying float vAlto; varying vec2 vFol;
  vec3 copa(vec3 p, out float some){
    float g = fract(iPos.x * .713 + iPos.z * .397) * 6.283, cs = cos(g), sn = sin(g); vec3 q = vec3(p.x * cs - p.z * sn, p.y, p.x * sn + p.z * cs);
    float d = distance(iPos.xz, uOlho.xz); some = 1. - smoothstep(uLim * .8, uLim, d); float h = iPos.w, r = max(iCor.a, min(h * .30, 5.)), ci = step(iCor.a, -.001); r = mix(r, -iCor.a * mix(1.05, .22, smoothstep(-.35, 1., p.y)), ci); float bal = sin(uTempo * 1.3 + iPos.x * .1 + iPos.z * .07) * .012 * h * (p.y + 1.);
    return vec3(iPos.x + q.x * r + bal, iPos.y + (h * mix(.60, .53, ci) + q.y * h * mix(.42, .46, ci)) * mix(.2, 1., some), iPos.z + q.z * r);
  }`;
const olho = { value: new THREE.Vector3() };
// a sombra escura das torres foi lida como copa: sem árvore encostada nos prédios modelados
const LIMPA = [[715, -885, 17], [728, -899, 13], [1075, -543, 13], [1063, -533, 10], [-622, -460, 13]];
const foraPista = new Set(), chaveArv = (x, y) => Math.round(x * 10) * 200003 + Math.round(y * 10);   // árvores do levantamento com o tronco na pista (lista do passo `malha` do exportar)
const semArvore = (x, y) => foraPista.has(chaveArv(x, y)) || dentro(VAZIO, x, y) || livreParque(x, y) || livreSede(x, y) || livreBairros(x, y) || LIMPA.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < r * r) || feitos.some(f => Math.abs(f.m[0] - x) < 45 && Math.abs(f.m[1] - y) < 45 && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => dentro(f.r, x + a, y + b)));
function montaArvores(b, mata) {
  const NA = new Uint32Array(b.slice(0, 4).buffer)[0], ini = new Uint32Array(b.slice(4, 4 + 2705 * 4).buffer); let o = 4 + 2705 * 4; const X = planos(b, o, 1, NA); o += 2 * NA; const Y = planos(b, o, 1, NA); o += 2 * NA; const h = b.subarray(o, o += NA), r = b.subarray(o, o += NA), c = [0, 1, 2].map(() => b.subarray(o, o += NA));
  geoPerto = geoCopa(TOQUE ? 34 : 60, .46, .62, true); geoLonge = geoCopa(TOQUE ? 7 : 13, .78, .66, false);
  const lim = { value: Q.arvLonge }, extra = { uOlho: olho, uLim: lim, uFolha: { value: texFolhas() } };
  const novaCopa = () => remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'arvore', extra, {
    vCab: 'uniform vec3 uOlho; uniform float uLim;' + COPA_V, vNormal: '', vPos: 'float some; transformed = copa(position, some); vCor = iCor.rgb; vAlto = position.y; vFol = aFol; if (some < .01) transformed = vec3(0., -9999., 0.);',
    fCab: 'varying vec3 vCor; varying float vAlto; varying vec2 vFol; uniform sampler2D uFolha;',
    fCor: `
      float dC = distance(vWP, cameraPosition); vec3 c = pow(vCor, vec3(2.2)) * 1.15;
      if (vFol.x < -2.) c = vec3(.09,.065,.045);
      else if (vFol.x < -.5) c *= .30;
      else { vec4 f = texture2D(uFolha, vFol); if (f.a < mix(.5, .28, smoothstep(80., 700., dC))) discard; c *= .28 + 1.25 * f.r * f.r * 1.5; }
      c *= mix(.45, 1.15, smoothstep(-.95, .8, vAlto)) * (.8 + .4 * ru3(vWP * .35));
      diffuseColor.rgb = c;`,
    fNormal: 'normal = normalize(vNormal);' });
  matArv = novaCopa(); const geoLeve = geoCopa(TOQUE ? 7 : 13, .78, .66, true), geoMata = geoCopa(TOQUE ? 6 : 11, .82, .68, false); copaZona = () => ({ mat: novaCopa(), prof: profArv, perto: geoPerto, leve: geoLeve, mata: geoMata });
  profArv = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); profArv.onBeforeCompile = s => { Object.assign(s.uniforms, extra, { uTempo: tempo }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTempo; uniform vec3 uOlho; uniform float uLim;' + COPA_V).replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat some; transformed = copa(position, some); vFol = aFol;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFol; uniform sampler2D uFolha;').replace('#include <map_fragment>', 'if (vFol.x > -.5 && texture2D(uFolha, vFol).a < .5) discard;'); };
  const FORA = [[330.1, -232.0], [338.4, -231.2], [341.7, -225.7], [357.8, -222.6], [356.2, -219.5], [361.6, -221.3], [360.8, -216.8], [310.4, -378.3], [312.3, -374.4], [317.5, -371.1]], extras = [...arvoresParque(chao).filter(([x, y]) => !FORA.some(([a, b]) => Math.hypot(x - a, y - b) < .5)), ...arvoresSede(mata), ...arvoresTunel(chao)];     // FORA: mata do bosque que caía no acesso norte e dentro de um prédio
  for (let q = 0; q < 2704; q++) {
    const a = ini[q], f = ini[q + 1], mais = extras.filter(e => Math.floor((e[0] + R) / 200) + 52 * Math.floor((e[1] + R) / 200) === q); if (f <= a && !mais.length) continue; let P = new Float32Array((f - a + mais.length) * 4), C = new Float32Array((f - a + mais.length) * 4), zm = 0, i = 0;
    for (const [x, y, ht, ra, r1, g1, b1, z] of mais) { P.set([x, z ?? chao(x, y), -y, ht], i); C.set([r1, g1, b1, ra], i); zm += P[i + 1]; i += 4; }
    for (let k = a; k < f; k++) { const x = X[k] / 6 - R, y = Y[k] / 6 - R; if (semArvore(x, y)) continue; P[i] = x; P[i + 1] = chao(x, y); P[i + 2] = -y; P[i + 3] = h[k] / 5; C[i] = c[0][k] / 255; C[i + 1] = c[1][k] / 255; C[i + 2] = c[2][k] / 255; C[i + 3] = r[k] / 30 * 1.12; zm += P[i + 1]; i += 4; }
    if (!i) continue; const n = i / 4; P = P.subarray(0, i); C = C.subarray(0, i);
    celulas.push({ x: -R + (q % 52) * 200 + 100, y: -R + (q / 52 | 0) * 200 + 100, z: zm / n, P, C, n });
  }
}
function malhaArv(c, perto) {
  const G = perto ? geoPerto : geoLonge, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', G.p); g.setAttribute('normal', G.n); g.setAttribute('aFol', G.u); g.instanceCount = c.n;
  c.aP ||= new THREE.InstancedBufferAttribute(c.P, 4); c.aC ||= new THREE.InstancedBufferAttribute(c.C, 4); g.setAttribute('iPos', c.aP); g.setAttribute('iCor', c.aC); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.z + 10, -c.y), 200);
  const m = new THREE.Mesh(g, matArv); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = profArv; m.matrixAutoUpdate = false; cena.add(m); return m;
}

// ---------- o que carregar conforme o drone anda ----------
let baixando = 0, tem22 = null;
function soltaFoto(q) { q.u.uMix.value = 0; q.u.uFoto.value = texBase; q.tex.dispose(); q.tex.image.close?.(); q.tex = null; q.foto = 0; }
async function carregaFoto(q) {
  q.foto = 1; baixando++;
  try { const nome = `${q.q % NQ}_${q.q / NQ | 0}`, n = `${tem22?.quadra(nome) ? 'fotos22' : 'fotos'}/${nome}.webp`, img = await bitmap(n, TOQUE ? { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' } : {}); q.tex = textura(img); render.initTexture(q.tex); img.close?.(); q.u.uFoto.value = q.tex; q.foto = 2; }
  catch (e) { q.foto = 0; q.falhou = (q.falhou || 0) + 1; } baixando--;
}
function atualizaDetalhe() {
  const x = cam.position.x, y = -cam.position.z, fx = -Math.sin(drone.rumo), fy = Math.cos(drone.rumo), fila = [], h = cam.position.y - chao(x, y);
  for (const q of quadras) {
    const dx = Math.max(q.x0 - x, 0, x - q.x0 - LADO), dy = Math.max(q.y0 - y, 0, y - q.y0 - LADO), d = Math.hypot(dx, dy, h * .6), nv = d < 700 ? 1 : d < 2200 ? 2 : 5;
    if (q.nivel !== nv) { q.nivel = nv; q.malha.geometry = q.geos[nv]; }
    const perto = d < Q.foto || Math.hypot(dx, dy) < 300;   // o chão embaixo tem foto mesmo lá no alto
    q.d = d + .1 * Math.hypot(q.x0 + 400 - x, q.y0 + 400 - y);
    if (perto && !q.foto && !(q.falhou > 3)) { const cx = q.x0 + 400 - x, cy = q.y0 + 400 - y; fila.push([d - 500 * (cx * fx + cy * fy) / (Math.hypot(cx, cy) + 1), q]); }
    else if (!perto && d > Q.foto * 1.35 && q.foto === 2) soltaFoto(q);
  }
  if (pronto) zonas?.olha(x, y, h, modo === 'viagem' ? viagem : null, drone.rumo, drone.tilt);
  // no máximo Q.fotos na placa: entra uma nova se houver vaga ou se a mais distante das vivas estiver bem além dela (a folga evita o vaivém na borda)
  fila.sort((a, b) => a[0] - b[0]); let vivas = quadras.reduce((n, q) => n + (q.foto > 0), 0);
  for (const [, q] of fila) {
    if (baixando >= 4) break;
    if (vivas >= Q.fotos) { let longe = null; for (const o of quadras) if (o.foto === 2 && (!longe || o.d > longe.d)) longe = o; if (!longe || longe.d < q.d + 150) continue; soltaFoto(longe); vivas--; }
    carregaFoto(q); vivas++;
  }
  for (const c of celulas) { const d = Math.max(0, Math.hypot(c.x - x, c.y - y, Math.max(0, h - 20)) - 141), v = d < Q.arvLonge, p = d < Q.arvPerto; if (v && p && !c.mp) c.mp = malhaArv(c, true); if (v && !p && !c.ml) c.ml = malhaArv(c, false); if (c.mp) c.mp.visible = v && p; if (c.ml) c.ml.visible = v && !p; }
}

// ---------- drone ----------
const drone = { x: 0, y: 0, z: 300, vx: 0, vy: 0, vz: 0, rumo: 0, tilt: -.35, giro: 0, rol: 0, embalo: 0 }; let modo = 'passeio', viagem = null;
const tecla = new Set(), mando = { frente: 0, lado: 0, sobe: 0, gira: 0 };
const ROTA = [[-1500, -2300, 420], [-300, -1500, 300], [900, -1050, 170], [1330, -560, 120], [900, 100, 200], [150, 250, 220], [-420, -170, 150], [-900, -640, 170], [-1700, 500, 300], [-1500, 2100, 210], [-850, 2950, 190], [-100, 2300, 320], [1500, 1400, 420], [1300, -1400, 380]].map(p => new THREE.Vector3(p[0], p[2], -p[1])); let curva, tPasseio = .16;
function passeio(dt) {
  tPasseio = (tPasseio + dt / 190) % 1; const p = curva.getPointAt(tPasseio), a = curva.getPointAt((tPasseio + .022) % 1); drone.x = p.x; drone.y = -p.z; drone.z += (Math.max(p.y + chao(p.x, -p.z), chao(p.x, -p.z) + 60) - drone.z) * Math.min(1, dt * (tPasseio0 ? 99 : .8)); tPasseio0 = false;
  let al = Math.atan2(-(a.x - p.x), -(a.z - p.z)), d = Math.atan2(Math.sin(al - drone.rumo), Math.cos(al - drone.rumo)); drone.rumo += d * Math.min(1, dt * 1.2); drone.rol += (clamp(d * .5, -.14, .14) - drone.rol) * Math.min(1, dt); drone.tilt += (-.36 - drone.tilt) * Math.min(1, dt);
} let tPasseio0 = true;
function vaiPara(id) {
  const L = LUGARES[id] || id, a = L.az * Math.PI / 180, x = L.x + Math.sin(a) * L.dist, y = L.y + Math.cos(a) * L.dist, zc = chao(L.x, L.y), z = Math.max(zc, chao(x, y)) + L.alt;
  const r = Math.atan2(-(L.x - x), (L.y - y)), dist = Math.hypot(x - drone.x, y - drone.y); modo = 'viagem'; sinc();
  if (L.dist < 200) { const tp = topoPredio(x, y) + 10; if (tp > z) return vaiPara2(L, x, y, tp, r, zc, dist); }
  vaiPara2(L, x, y, z, r, zc, dist);
}
function vaiPara2(L, x, y, z, r, zc, dist) {
  const t = Math.atan2(zc + (L.mira || (L.perto ? 3.1 : 8)) - z, L.dist);
  viagem = { alvo: L, t: 0, dur: clamp(2.2 + dist / 900, 2.5, 7), de: { ...drone }, x, y, z, r: drone.rumo + Math.atan2(Math.sin(r - drone.rumo), Math.cos(r - drone.rumo)), tl: t, arco: Math.min(260, dist * .09), pe: Math.min(4, L.alt) };
  malha?.vai(viagem);      // o chão do destino começa no clique
  if (pronto) zonas?.olha(cam.position.x, -cam.position.z, Math.max(0, cam.position.y - chao(cam.position.x, -cam.position.z)), viagem, viagem.r, viagem.tl);   // a zona do destino começa no clique
}
function viaja(dt) {
  const v = viagem;   // perto da chegada com o destino ainda entrando: vai mais devagar (no máximo 6 s a mais), para chegar com o detalhe pronto
  const segura = v.t > .72 && (v.esperou || 0) < 6 && zonas?.falta(); if (segura) v.esperou = (v.esperou || 0) + dt; v.t += dt / v.dur * (segura ? .12 : 1); const k = clamp(v.t, 0, 1), s = clamp(k * k * k * (k * (k * 6 - 15) + 10), 0, 1), m = (a, b) => a + (b - a) * s; drone.x = m(v.de.x, v.x); drone.y = m(v.de.y, v.y); drone.z = Math.max(m(v.de.z, v.z) + Math.sin(Math.PI * s) * v.arco, piso(drone.x, drone.y) + v.pe + 41 * Math.sqrt(Math.max(0, Math.sin(Math.PI * s))), topoPredio(drone.x, drone.y) + 4); drone.rumo = m(v.de.rumo, v.r); drone.tilt = m(v.de.tilt, v.tl); drone.rol *= .95;
  drone.vx = drone.vy = drone.vz = 0; if (k >= 1) { modo = 'livre'; viagem = null; }
}
function voa(dt) {
  const k = (...n) => n.some(c => tecla.has(c)) ? 1 : 0; const fr = clamp(k('KeyW') - k('KeyS') + mando.frente, -1, 1), la = clamp(k('KeyD') - k('KeyA') + mando.lado, -1, 1), so = clamp(k('Space', 'KeyR') - k('KeyC', 'KeyF') + mando.sobe, -1, 1), gi = clamp(k('KeyQ', 'ArrowLeft') - k('KeyE', 'ArrowRight') - mando.gira, -1, 1), ti = k('ArrowUp') - k('ArrowDown');
  // quanto mais tempo segurando, mais rápido: em 5 s chega a 3,8 vezes a velocidade inicial; soltou, freia
  const h = clamp(drone.z - chao(drone.x, drone.y), 0, 900), turbo = k('ShiftLeft', 'ShiftRight') ? 2 : 1, pede = Math.max(Math.hypot(fr, la), Math.abs(so)); drone.embalo = clamp(drone.embalo + (pede > .55 ? dt / 5 : -dt * 1.6), 0, 1);
  const g = RITMO[ritmo][1] * turbo * (1 + 2.8 * drone.embalo ** 1.3), vm = Math.min(320, (20 + h * .15) * g), sn = Math.sin(drone.rumo), cs = Math.cos(drone.rumo), a0 = 1 - Math.exp(-dt * (pede > .05 ? 2.2 : 3)), je = JATO.t >= 0 ? JATO.env : 0, vj = Math.min(320, Math.max(45, 3 * (20 + h * .15) * RITMO[ritmo][1])), a = je > 0 ? 1 - Math.exp(-dt * 9) : a0;   // jato: empurra para onde ela olha, sem mexer nas alavancas
  let tvx = (-sn * fr + cs * la) * vm, tvy = (cs * fr + sn * la) * vm; if (je > 0) { tvx += (-sn * vj - tvx) * je; tvy += (cs * vj - tvy) * je; }
  drone.vx += (tvx - drone.vx) * a; drone.vy += (tvy - drone.vy) * a; drone.vz += (so * Math.min(110, (9 + h * .07) * g ** .8) - drone.vz) * a;
  drone.giro += (gi * 1.15 - drone.giro) * (1 - Math.exp(-dt * 6)); drone.rumo += drone.giro * dt; drone.tilt = clamp(drone.tilt + ti * dt * .8, -1.5, .5); drone.rol += (clamp(-la * .07 + drone.giro * .06, -.12, .12) - drone.rol) * (1 - Math.exp(-dt * 3));
  const bate = (x, y, z) => topoPredio(x, y, z) + 1.5 > z, n = Math.ceil(Math.hypot(drone.vx, drone.vy, drone.vz) * dt / 1.2) || 1, d = dt / n;   // passos curtos: rápido também não atravessa parede
  for (let i = 0; i < n; i++) {
    let nx = clamp(drone.x + drone.vx * d, -4700, 4700), ny = clamp(drone.y + drone.vy * d, -4700, 4700), nz = drone.z + drone.vz * d; const ja = bate(drone.x, drone.y, drone.z);
    if (!ja && bate(nx, drone.y, drone.z)) { nx = drone.x; drone.vx = 0; drone.embalo *= .6; paraJato(); } if (!ja && bate(nx, ny, drone.z)) { ny = drone.y; drone.vy = 0; drone.embalo *= .6; paraJato(); }
    drone.x = nx; drone.y = ny; nz = Math.min(nz, tetoSobre(nx, ny, drone.z) - .5); nz = Math.max(nz, piso(nx, ny) + 2); let apoio = topoPredio(nx, ny, nz) + 1.6; if (apoio > drone.z + .5) apoio = drone.z + 8 * d;   // degrau só aparece quando uma zona entra em volta dele: sobe aos poucos
    drone.z = Math.min(1500, Math.max(nz, apoio));
  }
}
// jato da capivara: 3 s de empurrão para a frente (rumo dela), com arranque de ~0,25 s e fim suave; depois 2 s de recarga
const JATO = { dur: 3, rec: 2, t: -1, livre: 0, env: 0, txt: '', pct: -1 };
const jatoEnv = t => { const u = Math.min(1, t / .25), w = Math.min(1, Math.max(0, (JATO.dur - t) / .6)); return u * u * (3 - 2 * u) * w * w * (3 - 2 * w); };
function jato() {
  if (piloto !== 'capivara' || !voando || JATO.t >= 0 || JATO.livre > 0) return;
  assume(); JATO.t = 0; JATO.env = 0; som.abre(); som.jato?.(); botaoJato();
}
function cancelaJato() { JATO.t = -1; JATO.env = 0; JATO.livre = 0; botaoJato(); }
function paraJato() { if (JATO.t >= 0 && JATO.t < JATO.dur - .6) JATO.t = JATO.dur - .6; }   // bateu: o empurrão acaba
function passoJato(dt) {
  if (JATO.t >= 0) { JATO.t += dt; if (modo !== 'livre' || piloto !== 'capivara') return cancelaJato(); if (JATO.t >= JATO.dur) { JATO.t = -1; JATO.env = 0; JATO.livre = JATO.rec; } else JATO.env = jatoEnv(JATO.t); }
  else if (JATO.livre > 0) JATO.livre = Math.max(0, JATO.livre - dt);
  botaoJato();
}
function botaoJato() {
  const b = $('jato'), ativo = JATO.t >= 0, esp = !ativo && JATO.livre > 0, f = x => x.toFixed(1).replace('.', ',');
  const txt = ativo ? 'Jato ' + f(Math.max(0, JATO.dur - JATO.t)) : esp ? 'Recarga ' + f(JATO.livre) : 'Jato', pct = ativo ? Math.round((1 - JATO.t / JATO.dur) * 50) * 2 : esp ? Math.round((1 - JATO.livre / JATO.rec) * 50) * 2 : 0;
  if (txt !== JATO.txt) { JATO.txt = txt; b.textContent = txt; b.disabled = ativo || esp; b.setAttribute('aria-label', ativo ? 'Jato ligado' : esp ? 'Jato recarregando' : 'Jato, tocar para acelerar por 3 segundos'); }
  if (pct !== JATO.pct) { JATO.pct = pct; b.style.setProperty('--p', pct + '%'); }
}
const RITMO = [['½×', .5, 'lenta'], ['1×', 1, 'normal'], ['2×', 2, 'rápida']]; let ritmo = 1, terceira = true, zoom = 58, recuo = 7.5;
function trocaRitmo(d) { ritmo = (ritmo + d + 3) % 3; $('ritmo').textContent = 'Vel. ' + RITMO[ritmo][0]; $('ritmo').setAttribute('aria-label', 'Velocidade ' + RITMO[ritmo][2] + ', tocar para mudar'); }
function trocaCamera() { terceira = !terceira; $('camera').textContent = terceira ? '3ª pessoa' : '1ª pessoa'; }
function assume() { if (modo !== 'livre' && modo !== 'chao') { modo = 'livre'; viagem = null; malha?.vai(null); sinc(); } }

// comandos
const usadas = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyC', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyV', 'KeyX', 'KeyB', 'KeyP']);
let voando = false;
addEventListener('keydown', e => { if (!voando || e.ctrlKey || e.metaKey || !usadas.has(e.code)) return; if (e.target.closest?.('dialog')) return; e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); if (e.code === 'KeyB' || e.code === 'KeyP') { if (!e.repeat) e.code === 'KeyB' ? (piloto === 'capivara' ? jato() : solta()) : proximo(); return; } if (e.code === 'KeyV' || e.code === 'KeyX') { if (!e.repeat) e.code === 'KeyV' ? trocaCamera() : trocaRitmo(1); return; } tecla.add(e.code); if (!e.code.startsWith('Shift')) assume(); });
addEventListener('keyup', e => tecla.delete(e.code)); addEventListener('blur', () => tecla.clear());
{ let id = null, px, py; const t = $('tela'); t.addEventListener('pointerdown', e => { if (!voando || id !== null) return; id = e.pointerId; px = e.clientX; py = e.clientY; t.setPointerCapture(id); });
  t.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const f = cam.fov / innerHeight * Math.PI / 180 * (TOQUE ? 1.6 : 1.3); if (modo !== 'livre' && Math.hypot(e.clientX - px, e.clientY - py) > 3) assume(); if (modo === 'livre') { drone.rumo += (e.clientX - px) * f; drone.tilt = clamp(drone.tilt + (e.clientY - py) * f, -1.5, .5); px = e.clientX; py = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel']) t.addEventListener(n, e => { if (e.pointerId === id) id = null; });
  t.addEventListener('wheel', e => { if (!voando) return; e.preventDefault(); zoom = clamp(zoom + e.deltaY * .02, 22, 75); }, { passive: false }); }
function alavanca(el, fn) { const b = el.firstElementChild; let id = null; const poe = (x, y) => { b.style.transform = `translate(${x * 38}px,${y * 38}px)`; fn(x, y); }; const mv = e => { const r = el.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } poe(x, y); };
  el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); assume(); mv(e); e.preventDefault(); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { id = null; poe(0, 0); }); }
const curvaM = v => Math.sign(v) * Math.max(0, Math.abs(v) - .08) ** 1.4 * 1.12;
alavanca($('alavE'), (x, y) => { mando.gira = curvaM(x); mando.sobe = curvaM(-y); }); alavanca($('alavD'), (x, y) => { mando.lado = curvaM(x); mando.frente = curvaM(-y); });

// ---------- painel ----------
let ruas = [], imgMapa; const marcas = [];
function sinc() { $('auto').setAttribute('aria-pressed', modo === 'passeio'); }
function rua(x, y) { let m = 45 ** 2, n = ''; for (const r of ruas) { if (x < r.b[0] - 45 || x > r.b[2] + 45 || y < r.b[1] - 45 || y > r.b[3] + 45) continue; for (const l of r.l) for (let i = 0; i + 3 < l.length; i += 2) { const ax = l[i], ay = l[i + 1], bx = l[i + 2] - ax, by = l[i + 3] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1), d = (x - ax - bx * t) ** 2 + (y - ay - by * t) ** 2; if (d < m) { m = d; n = r.n; } } } return n; }
function mapinha() { const c = $('mapa'), g = c.getContext('2d'), w = c.width; g.filter = 'brightness(1.5) saturate(.8)'; g.drawImage(imgMapa, 0, 0, w, w); g.filter = 'none';  const px = x => (x + R) / (2 * R) * w, py = y => (R - y) / (2 * R) * w; g.strokeStyle = '#fff'; g.lineWidth = 2; for (const L of Object.values(LUGARES)) if (L.pino) { g.fillStyle = L.ifc ? '#2f9e44' : '#ff5a1f'; g.beginPath(); g.arc(px(L.x), py(L.y), 6.5, 0, 7); g.fill(); g.stroke(); }
  g.save(); g.translate(px(drone.x), py(drone.y)); g.rotate(-drone.rumo); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-26, -58); g.lineTo(26, -58); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.fill(); g.restore(); }
function painel() { const x = drone.x, y = drone.y, h = drone.z - piso(x, y); $('alt').textContent = Math.round(h) + ' m'; const v = Math.hypot(vel.x, vel.y) * 3.6; $('vel').textContent = Math.round(v) + ' km/h'; $('rua').textContent = rua(x, y) || 'Rio do Sul, SC'; mapinha(); }
const pv = new THREE.Vector3();
const PERTO = 300;                // metros: a etiqueta de um lugar só aparece com o drone perto dele
function etiquetas() {             // a mais perto fica; a de trás some se for ficar por cima dela
  const w = innerWidth, h = innerHeight, vistas = [], eu = terceira && meuDrone ? pv.copy(meuDrone.G.position).project(cam).clone() : null, topo = $('lugares').getBoundingClientRect().bottom + 52;
  for (const m of marcas) { pv.copy(m.p).project(cam); m.dist = m.p.distanceTo(cam.position); m.sx = (pv.x + 1) / 2 * w; m.sy = (1 - pv.y) / 2 * h; m.vis = voando && pv.z < 1 && Math.abs(pv.x) < 1 && Math.abs(pv.y) < .95 && m.dist < PERTO && m.dist > 25 && m.sy > topo && !(eu && Math.abs((eu.x + 1) / 2 * w - m.sx) < m.larg / 2 + 45 && Math.abs((1 - eu.y) / 2 * h - m.sy + 20) < 75); }
  for (const m of [...marcas].sort((a, b) => a.dist - b.dist)) {
    if (m.vis && vistas.some(o => Math.abs(o.sx - m.sx) < (o.larg + m.larg) / 2 && Math.abs(o.sy - m.sy) < 44)) m.vis = false; if (m.vis) vistas.push(m); m.el.hidden = !m.vis; if (!m.vis) continue;
    m.el.style.transform = `translate(${clamp(m.sx, Math.min(m.larg / 2 + 6, w / 2), Math.max(w - m.larg / 2 - 6, w / 2)).toFixed(1)}px,${m.sy.toFixed(1)}px)`; m.el.style.opacity = clamp((PERTO - m.dist) / 50, 0, 1).toFixed(2); m.d.textContent = Math.round(m.dist / 10) * 10 + ' m';
  }
}

// ---------- laço ----------
let dpr = Math.min(devicePixelRatio, Q.dpr), lento = 0, quadrosMed = 0, somaMed = 0; const vel = { x: 0, y: 0 };
function tamanho() { render.setPixelRatio(dpr); render.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', tamanho); tamanho();
const rel = { t: performance.now(), getDelta() { const n = performance.now(), d = (n - this.t) / 1000; this.t = n; return d; } }; let tDet = 0, tPai = 0, pronto = false;
const fD = new THREE.Vector3(), fR = new THREE.Vector3(), fU = new THREE.Vector3();
function posiciona() {
  if (modo === 'chao') pes.camera(); else {
  const D = terceira ? recuo : 0, cx3 = Math.cos(drone.tilt), px3 = drone.x + Math.sin(drone.rumo) * cx3 * D, py3 = drone.y - Math.cos(drone.rumo) * cx3 * D, pz3 = drone.z - Math.sin(drone.tilt) * D + D * .27;
  cam.position.set(px3, terceira ? Math.max(pz3, piso(px3, py3) + 1.2) : pz3, -py3); cam.rotation.set(drone.tilt, drone.rumo, drone.rol * (terceira ? .35 : 1));
  if (volta > 0 && terceira) { const s = volta * volta * (3 - 2 * volta), a = drone.rumo + s * Math.PI * .86, d = 7.5 - 3 * s, x = drone.x + Math.sin(a) * d, y = drone.y - Math.cos(a) * d; cam.position.set(x, Math.max(drone.z + 1.1 + (1 - s) * .9, piso(x, y) + 1.2), -y); cam.rotation.set(-.16 * s + drone.tilt * (1 - s), a, 0); }
  }
  cam.updateMatrixWorld(); olho.value.copy(cam.position); abobada.position.copy(cam.position);
  const h = Math.max(0, drone.z - chao(drone.x, drone.y)), av = Math.min(Q.raioSombra * .75, 60 + h / Math.max(.25, Math.tan(Math.max(.2, -drone.tilt)))), cx = drone.x - Math.sin(drone.rumo) * av, cy = drone.y + Math.cos(drone.rumo) * av, px = 2 * Q.raioSombra / Q.sombra;
  pv.set(cx, chao(cx, cy), -cy); fD.copy(SOL); fR.set(0, 1, 0).cross(fD).normalize(); fU.copy(fD).cross(fR); const a = Math.round(pv.dot(fR) / px) * px, b = Math.round(pv.dot(fU) / px) * px, c = pv.dot(fD); sol.target.position.set(0, 0, 0).addScaledVector(fR, a).addScaledVector(fU, b).addScaledVector(fD, c); sol.position.copy(sol.target.position).addScaledVector(SOL, 1200); sol.target.updateMatrixWorld();
}
let meuDrone, arfD = 0, rolD = 0;
// ---------- quem voa: drone, capivara, pombo ou jacu ----------
const NOMES = { drone: 'Drone', capivara: 'Capivara', pombo: 'Pombo', jacu: 'Jacu' }, pilotos = {}, som = criaSom(), CALMO = matchMedia('(prefers-reduced-motion:reduce)').matches;
let bichoT = 9, piloto = 'drone', musico, marcasP, volta = 0, ultima = -9, alvosP, faseAsa = 0;
function trocaPiloto(id, mostra = true) {
  if (!Object.hasOwn(NOMES, id)) return; piloto = id; for (const k in pilotos) pilotos[k].G.visible = false; meuDrone = pilotos[id] || meuDrone; document.body.classList.toggle('ave', id === 'pombo' || id === 'jacu'); document.body.classList.toggle('capi', id === 'capivara'); cancelaJato();
  document.querySelectorAll('[data-quem]').forEach(b => b.setAttribute('aria-pressed', b.dataset.quem === id)); $('piloto').textContent = NOMES[id];
  if (mostra && voando) { if (id === 'pombo' || id === 'jacu') { som.abre(); som.bicho?.(id); bichoT = 9 + Math.random() * 7; } if (!terceira) trocaCamera(); soLente = false; if (!CALMO) volta = 1; }      // a câmera dá a volta para mostrar o piloto de frente
}
function proximo() { const o = Object.keys(NOMES); trocaPiloto(o[(o.indexOf(piloto) + 1) % o.length]); }
function alvosMarca() {              // onde o cocô pode grudar: prédios, obras modeladas e ruas pintadas
  if (!alvosP) { alvosP = []; cena.traverse(m => { if (m.isMesh && m.geometry.attributes.position && (m.geometry.attributes.aCor || m.renderOrder >= .5 && m.renderOrder <= .6)) alvosP.push(m); }); for (const q of quadras) if (q.predios && !alvosP.includes(q.predios)) alvosP.push(q.predios); } return alvosP;
}
function solta() {
  if (modo === 'chao' || !meuDrone?.solta || !voando || tempo.value - ultima < .22) return; ultima = tempo.value; meuDrone.solta(); som.abre(); som.solta(); som.bicho?.(piloto); const s = Math.sin(drone.rumo), c = Math.cos(drone.rumo);
  const k = Math.min(.2, 3 / (Math.hypot(vel.x, vel.y) || 1));   // leva só um pouco do embalo: se levasse tudo, passaria na frente da ave quando ela freia
  marcasP.solta(drone.x + s * .45, drone.y - c * .45, drone.z - .3, vel.x * k, vel.y * k, Math.min(0, drone.vz));
}
const contaMarcas = () => { $('coco').textContent = marcasP.total ? `Cocô ${marcasP.total}` : 'Cocô'; };
let transito = null, zonas = null, malha = null, anoitece = null;
/** prédios que a colisão conhece: [x, y, topo, altura sobre o chão] */
function altos() { const l = [], visto = new Set(); for (const casa of grade.values()) for (const p of casa) if (!p.off && p.zb === undefined && !visto.has(p)) { visto.add(p); let x = 0, y = 0; for (const [a, b] of p.r) { x += a; y += b; } x /= p.r.length; y /= p.r.length; const h = p.zt - chao(x, y); if (h >= 24) l.push([x, y, p.zt, h]); } return l; }
// violão do Vilson: refrão sintetizado em bonecos.js (toca sozinho perto dele); o botão aparece a menos de 60 m e só liga/desliga esse violão
let violaoMudo = false;
function botaoViolao(d) { const p = voando && d < 60, b = $('mudoV'); if (b.hidden === p) b.hidden = !p; }
function vida(dt) {                  // música, asas e o que está caindo
  if (!musico) return; const L = LUGARES.musico, dx = L.x - cam.position.x, dy = L.y + cam.position.z, d = enchente?.agua(L.x, L.y) > -1e9 ? 1e5 : Math.hypot(dx, dy, musico.G.position.y - cam.position.y), r = cam.rotation.y, lado = d > .1 ? (dx * Math.cos(r) + dy * Math.sin(r)) / d : 0;
  transito?.passo(dt, Math.hypot(cam.position.x - 20, cam.position.z - 180) > 1600, cam.position.x, -cam.position.z); if (dt > 0) zonas?.passo(dt, cam.position.x, -cam.position.z); malha?.passo(dt, cam.position.x, -cam.position.z); if (dt > 0) passoTapetes(render, cam.position.x, -cam.position.z, Math.max(0, cam.position.y - chao(cam.position.x, -cam.position.z)), dt); if (dt > 0) marcasP.passo(dt); if (dt > 0) chao22.passo(cam.position.x, cam.position.z, -Math.sin(drone.rumo), -Math.cos(drone.rumo), cam.position.y - chao(cam.position.x, -cam.position.z), dt); som.passo(voando ? d : 1e4, lado, terceira && voando && modo !== 'chao' ? meuDrone.som : '', Math.min(1, Math.hypot(vel.x, vel.y) / 60) + .6 * JATO.env); botaoViolao(d); musico.move(tempo.value, d, som.boca());
  if (voando && modo !== 'chao' && (piloto === 'pombo' || piloto === 'jacu') && (bichoT -= dt) <= 0) { bichoT = 9 + Math.random() * 7; som.bicho?.(piloto); }
  if (meuDrone.fase && terceira && voando) { const f = Math.floor(meuDrone.fase() / (2 * Math.PI)); if (f !== faseAsa) { faseAsa = f; som.asa(); } }
}
function animaDrone(dt) {
  if (modo === 'chao') { meuDrone.G.visible = false; return; }
  const v = Math.hypot(vel.x, vel.y), sn = Math.sin(drone.rumo), cs = Math.cos(drone.rumo), vf = -sn * vel.x + cs * vel.y, vl = cs * vel.x + sn * vel.y, e = 1 - Math.exp(-dt * 5);
  arfD += (-.42 * Math.tanh(vf / 60) - arfD) * e; rolD += (clamp(-.42 * Math.tanh(vl / 45) + drone.giro * .16, -.5, .5) - rolD) * e;
  let D = 8 + Math.min(3.5, v * .025); for (; D > 2.8; D -= .5) { const c = Math.cos(drone.tilt) * D, x = drone.x + sn * c, y = drone.y - cs * c; const zc = drone.z - Math.sin(drone.tilt) * D + D * .27; if (topoPredio(x, y, zc) + .8 < zc) break; }   // não entra em prédio
  recuo += (D - recuo) * (D < recuo ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 2.5));
  const f = zoom + (modo === 'livre' ? Math.min(11, v * .045) : 0) + (CALMO ? 0 : JATO.env * 8); if (Math.abs(cam.fov - f) > .02) { cam.fov += (f - cam.fov) * (1 - Math.exp(-dt * 6)); cam.updateProjectionMatrix(); }
  meuDrone.G.visible = terceira; meuDrone.move(dt, tempo.value, { x: drone.x, y: drone.y, z: drone.z, rumo: drone.rumo, arf: arfD, rol: rolD, tilt: drone.tilt, sobe: clamp(drone.vz / 12, 0, 1), jato: JATO.env });
}
function passo(dt) {
  if (pes?.aberto && modo !== 'chao') pes.fecha(); passoJato(dt); const ox = drone.x, oy = drone.y; if (modo === 'passeio') passeio(dt); else if (modo === 'viagem') viaja(dt); else if (modo === 'chao') pes.passo(dt); else voa(dt);
  if (dt > 0) { vel.x += ((drone.x - ox) / dt - vel.x) * .15; vel.y += ((drone.y - oy) / dt - vel.y) * .15; }
  tempo.value += dt; for (const q of quadras) if (q.foto === 2 && q.u.uMix.value < 1) q.u.uMix.value = Math.min(1, q.u.uMix.value + dt * 2); volta = Math.max(0, volta - dt / 3.2); animaDrone(dt); posiciona(); vida(dt); if (modo === 'chao' && dt > 0) pes.desviam(dt); anoitece?.passo(dt); if (enchente) { enchente.passo(dt); telaCheia.passo(); }
}
let refaz = false;
function laco() {
  if (refaz) { refaz = false; tamanho(); }   // antes de desenhar: mudar o tamanho apaga a tela
  const bruto = rel.getDelta(), dt = Math.min(bruto, .06); passo(dt); if ((tDet += dt) > .2) { tDet = 0; atualizaDetalhe(); } if (voando && (tPai += dt) > .12) { tPai = 0; painel(); } render.render(cena, cam); etiquetas();
  if (bruto < .5 && !document.hidden) { somaMed += bruto; if (++quadrosMed === 45) { const m = somaMed / 45; quadrosMed = somaMed = 0; window.voo.fps = 1 / m; if (m > 1 / 38 && dpr > .7) { dpr = Math.max(.7, dpr * .85); refaz = true; lento++; } else if (m < 1 / 57 && dpr < Math.min(devicePixelRatio, Q.dpr) && lento < 4) { dpr = Math.min(Q.dpr, devicePixelRatio, dpr * 1.08); refaz = true; } } }
}

// ---------- partida ----------
// dados/zonas.json desatualizado falharia em silêncio: compara os resumos gravados nele (só em https ou localhost)
function confereZonas(h, predios, vias) {
  if (!crypto.subtle) return null;
  const resumo = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].slice(0, 6).map(v => v.toString(16).padStart(2, '0')).join(''), texto = t => new TextEncoder().encode(t.replace(/\r\n/g, '\n'));
  const ve = async (nome, b, esperado) => { if (await resumo(b) !== esperado) console.warn(`dados/zonas.json desatualizado (${nome} mudou): rode node _scripts/zonas.mjs`); }, vistos = new Set();
  ve('predios.bin', predios, h?.predios); ve('vias.json', texto(vias), h?.vias);
  return m => { if (vistos.has(m)) return; vistos.add(m); fetch(new URL(m + '.js', import.meta.url), { cache: 'force-cache' }).then(r => r.text()).then(t => ve(m + '.js', texto(t), h?.m?.[m])).catch(() => {}); };
}
async function carregaLotes() {
  const [j, im] = await Promise.all([baixa('dados/lotes.json').then(b => b.text()), bitmap('dados/lotes.webp', { premultiplyAlpha: 'none' })]);
  const t = uLotes.value = textura(im); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = TOQUE ? 1 : 2; lotes = JSON.parse(j);
}
async function inicio() {
  progresso(); tem22 = await chao22.carrega(); const [md, im, ag, fc, fm, zz, pr, fr, en, ar, ru, lg, vi, mt, zo, sa] = await Promise.all([bitmap('dados/chao_media.webp', { premultiplyAlpha: 'none' }), bitmap(tem22.base ? 'fotos22/base.webp' : 'fotos/base.webp'), bitmap(tem22.base ? 'fotos22/agua.webp' : 'dados/agua.webp'), bitmap('dados/fachada_cor.webp'), bitmap('dados/fachada_mapa.webp'), binario('relevo.bin'), binario('predios.bin'), binario('frentes.bin').catch(() => null), binario('entorno.bin'), binario('arvores.bin'), baixa('dados/ruas.json').then(b => b.text()), bitmap('dados/logo_ifc.webp'), baixa('dados/vias.json').then(b => b.text()), baixa('dados/mata_sede.json').then(b => b.text()), baixa('dados/zonas.json').then(b => b.text()), baixa('dados/malha/sem_arvore.json').then(b => b.text()).catch(() => '[]'), chaoAntigo ? 0 : carregaLotes().catch(() => 0), document.fonts?.load('700 46px "Barlow Semi Condensed"').catch(() => 0)]);
  progresso('Levantando 24 mil prédios'); const respira = () => new Promise(r => setTimeout(r, 0)); await respira();
  defineFachadas({ pal: PAL, parede: () => matPredio({ uBase: { value: texBase }, uFoto: { value: texBase }, uCanto: { value: new THREE.Vector2() }, uMix: { value: 0 }, ...uChao22 }), copa: () => copaZona() });
  imgMapa = im; texBase = textura(im); texMedia = textura(md); texMedia.premultiplyAlpha = false; texMedia.generateMipmaps = false; texMedia.minFilter = THREE.LinearFilter; texAgua = textura(ag, false); texAgua.format = THREE.RedFormat; texFach = atlas(fc); texFachM = atlas(fm); fc.close?.(); fm.close?.(); Z = planos(zz, 0, 1301, 1301);
  escava(Z, zBase); montaRelevo(); await respira(); montaEntorno(en); const vias = JSON.parse(vi), zj = JSON.parse(zo), zonasLista = poeZonas(zj); nLev = zj.n0; zonasLista.forEach((z, i) => { for (const k of z.generos) DONOS.set(k, [...(DONOS.get(k) || []), i]); });
  { const iguais = new Map(); let dobrados = 0; for (const [k, ds] of DONOS) { if (ds.length > 1) dobrados++; const c = ds.join(); if (iguais.has(c)) DONOS.set(k, iguais.get(c)); else iguais.set(c, ds); } if (dobrados) console.warn(`${dobrados} prédios genéricos reivindicados por duas zonas`); }
  const kit = montaMarcos({ extra: k => { const r = montaCentro(chao)(k); montaSede({ chao })(k); return r; }, cena, chao, remendo, logo: lg, aniso: Q.aniso, render, ladoOc: TOQUE ? 768 : 1024, taps: TOQUE ? 6 : 12, registra: (r, zt) => { registra(r, zt); feitos.push({ r, m: meio(r) }); } }); Object.assign(pilotos, { drone: criaDrone(remendo), capivara: criaCapivara(remendo), pombo: criaPombo(remendo), jacu: criaJacu(remendo) }); for (const k in pilotos) cena.add(pilotos[k].G); trocaPiloto(piloto, false);
  marcasP = criaMarcas({ remendo, cena, chao, topo: topoPredio, alvos: alvosMarca, aoCair: p => { contaMarcas(); som.splash(p.distanceTo(cam.position)); } }); contaMarcas();
  { const L = LUGARES.musico, z = chao(L.x, L.y) + (L.piso || 0), t = L.az * Math.PI / 180; musico = criaMusico(remendo, L.x, L.y, z, L.az); cena.add(musico.G); registra([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([a, b]) => [L.x + a * Math.cos(t) + b * Math.sin(t), L.y - a * Math.sin(t) + b * Math.cos(t)]), z + 1.3); }
  ruas = JSON.parse(ru).map(([n, l]) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const s of l) for (let i = 0; i < s.length; i += 2) { b[0] = Math.min(b[0], s[i]); b[1] = Math.min(b[1], s[i + 1]); b[2] = Math.max(b[2], s[i]); b[3] = Math.max(b[3], s[i + 1]); } return { n, l, b }; });
  montaPredios(pr, fr); await respira(); { const sinais = placasTransito(); montaTunel({ cena, chao, remendo, registra, sinais }); transito = montaParque({ cena, chao, remendo, registra, toque: TOQUE, sinais }); cena.add(sinais.malha()); } vias.campo = { c: [-1262, 2340, 112], v: [] }; vias.quadras = { c: [353.5, -281.5, 37], v: [] }; montaRuas({ vias, cena, chao, remendo, topoPredio: (x, y) => cheioBairros(x, y) ? 1 : topoPredio(x, y), aniso: Q.aniso, lado: TOQUE ? 1024 : 1664, toque: TOQUE }); malha = criaMalha({ cena, chao, remendo, topoPredio, registra, aniso: Q.aniso, toque: TOQUE, vias }); await respira(); try { const l = JSON.parse(sa); for (let i = 0; i < l.length; i += 2) for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) foraPista.add((Math.round(l[i] * 10) + a) * 200003 + Math.round(l[i + 1] * 10) + c); } catch { } montaArvores(ar, JSON.parse(mt)); generico();
  zonas = criaZonas({ lista: zonasLista, cena, cam, render, chao, remendo, kit, registra, retira, topoCom, montadas, generico, pesoGenerico, toque: TOQUE, marcas: () => marcasP, resolucao: () => dpr, confere: confereZonas(JSON.parse(zo).h, pr, vi), mudou: () => { alvosP = null; } });
  for (const L of Object.values(LUGARES)) if (L.pino) {
    const el = document.createElement('div'), b = document.createElement('b'), d = document.createElement('span'); el.className = L.ifc ? 'marca ifc' : 'marca'; el.hidden = true; b.append(L.nome); if (L.ifc) b.prepend(document.createElement('i')); b.append(d); el.append(b); $('marcas').append(el);
    marcas.push({ larg: L.nome.length * 7.6 + (L.ifc ? 110 : 76), el, d, p: new THREE.Vector3(L.x, chao(L.x, L.y) + L.pino, -L.y) });
  }
  curva = new THREE.CatmullRomCurve3(ROTA, true, 'centripetal');
  anoitece = criaNoite({ cena, cam, render, hemi, sol, chao, ruas, postes: () => malha?.postes, altos, drone: pilotos.drone?.G, toque: TOQUE });
  enchente = criaEnchente({ cena, Z, zBase, remendo, binario, baixa, fora: Object.values(pilotos).map(p => p.G) }); telaCheia = painelEnchente(enchente, () => vaiPara({ x: 529, y: -726, az: 211.5, dist: 380, alt: 170 }));
  passo(0); const p = curva.getPointAt(tPasseio), a = curva.getPointAt(tPasseio + .02); drone.rumo = Math.atan2(-(a.x - p.x), -(a.z - p.z)); atualizaDetalhe(); pronto = true;
  document.body.classList.add('pronto'); $('decolar').disabled = false; $('estado').textContent = 'Cidade pronta'; render.setAnimationLoop(laco); setTimeout(aquece, 400);
}
// programas da placa de vídeo: os dos materiais que a cidade já tem na abertura compilam em segundo plano, um por vez, com a cidade já na tela.
// Sem isso, cada um era compilado no primeiro quadro em que aparecia (chegando ao centro: 5 paradas, 0,85 s somados com CPU 4x mais lenta)
async function aquece() {
  const vistos = new Set(), fila = [];
  cena.traverse(m => { const q = m.material; if (!q || Array.isArray(q)) return; const k = [q.type, q.customProgramCacheKey(), !!q.map, q.side, q.transparent, q.vertexColors, q.alphaTest, !!m.isInstancedMesh, !!m.instanceColor, m.receiveShadow, q.type === 'ShaderMaterial' ? q.uuid : ''].join('|'); if (!vistos.has(k)) { vistos.add(k); fila.push(m); } });
  for (const m of fila) { await new Promise(r => setTimeout(r, 30)); if (m.parent) try { await render.compileAsync(m, cam, cena); } catch { } }
}
// atalhos: botões e também o endereço (…/#prefeitura abre direto na prefeitura)
let soLente = false;
function ir(id) {
  if (!document.body.classList.contains('pronto') || !Object.hasOwn(LUGARES, id)) return;
  som.abre(); voando = true; document.body.classList.add('voando'); abreLista(false);
  const perto = !!LUGARES[id].perto; if (perto && terceira) { trocaCamera(); soLente = true; } else if (!perto && soLente) { if (!terceira) trocaCamera(); soLente = false; }   // estátua se vê pela lente, sem o drone na frente
  vaiPara(id); try { history.replaceState(null, '', '#' + id); } catch { } $('tela').focus();
}
const doEndereco = () => location.hash.slice(1);
$('decolar').onclick = () => ir(Object.hasOwn(LUGARES, doEndereco()) ? doEndereco() : 'centro');
addEventListener('hashchange', () => ir(doEndereco()));
function abreLista(sim) { const l = $('lista'), b = $('abre'); if (l.classList.contains('aberta') === sim) return; l.classList.toggle('aberta', sim); b.setAttribute('aria-expanded', sim); b.textContent = sim ? 'Fechar' : 'Lugares'; if (sim) { cabeLista(); l.scrollTop = 0; } }
const cabeLista = () => { $('lista').style.maxHeight = Math.max(120, innerHeight - $('lugares').getBoundingClientRect().bottom - 22) + 'px'; }; addEventListener('resize', cabeLista);
$('abre').onclick = e => { abreLista(!$('lista').classList.contains('aberta')); e.target.blur(); };
addEventListener('pointerdown', e => { if (!e.target.closest?.('#lista, #abre')) abreLista(false); }); addEventListener('keydown', e => { if (e.key === 'Escape') abreLista(false); });   // tocar fora fecha
document.querySelectorAll('[data-quem]').forEach(b => b.onclick = () => { trocaPiloto(b.dataset.quem); fechaQuais(); b.blur(); });
const fechaQuais = () => { $('quais').hidden = true; $('piloto').setAttribute('aria-expanded', 'false'); };
$('piloto').onclick = e => { const q = $('quais'); if (!q.hidden) return fechaQuais(); q.hidden = false; e.target.setAttribute('aria-expanded', 'true'); const r = e.target.getBoundingClientRect(), cima = r.top > innerHeight / 2; q.style.left = clamp(r.left, 8, innerWidth - 176) + 'px'; q.style.top = cima ? 'auto' : r.bottom + 8 + 'px'; q.style.bottom = cima ? innerHeight - r.top + 8 + 'px' : 'auto'; };
addEventListener('pointerdown', e => { if (!$('quais').hidden && !e.target.closest?.('#quais, #piloto')) fechaQuais(); }); addEventListener('resize', fechaQuais);
 $('coco').onclick = e => { solta(); e.target.blur(); }; $('jato').onclick = e => { jato(); e.target.blur(); }; $('limpa').onclick = () => { marcasP?.limpa(); contaMarcas(); };
$('mudoV').onclick = e => { violaoMudo = !violaoMudo; som.cala(violaoMudo); som.abre(); mudoVida(); e.target.blur(); }; som.cala(false);
function mudoVida() { const b = $('mudoV'); b.textContent = violaoMudo ? 'Violão: mudo' : 'Violão: som'; b.setAttribute('aria-pressed', violaoMudo); b.setAttribute('aria-label', violaoMudo ? 'Violão do Vilson mudo, tocar para ligar' : 'Violão do Vilson ligado, tocar para deixar mudo'); } mudoVida();
$('som').onclick = e => { const l = som.alterna(); e.target.textContent = l ? 'Som' : 'Mudo'; e.target.setAttribute('aria-label', l ? 'Som ligado, tocar para desligar' : 'Som desligado, tocar para ligar'); e.target.blur(); };
$('auto').onclick = () => { if (modo === 'passeio') assume(); else { modo = 'passeio'; viagem = null; let m = 1e9; for (let t = 0; t < 1; t += .01) { const p = curva.getPointAt(t), d = Math.hypot(p.x - drone.x, -p.z - drone.y); if (d < m) { m = d; tPasseio = t; } } sinc(); } };
document.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { ir(b.dataset.ir); b.blur(); });
$('mapa').onclick = e => { const r = e.target.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width * 2 * R - R, -4600, 4600), y = clamp(R - (e.clientY - r.top) / r.height * 2 * R, -4600, 4600); LUGARES._ = { x, y, dist: 260, alt: 130, az: 180 }; vaiPara('_'); delete LUGARES._; };
$('camera').onclick = e => { trocaCamera(); e.target.blur(); }; $('ritmo').onclick = e => { trocaRitmo(1); e.target.blur(); };
// a pé e de carro: o arquivo só é baixado no primeiro toque
let pes = null;
// aviso curto durante o voo (o modo chão tem o dele)
let tAvisa = 0; function avisa(t, s = 5) { const a = $('avisoVoo'); a.textContent = t; clearTimeout(tAvisa); tAvisa = setTimeout(() => (a.textContent = ''), s * 1000); }
let falhas = 0;      // o navegador pode guardar a falha do módulo: a nova tentativa pede com outro endereço
$('descer').onclick = async e => { const b = e.target; b.blur(); b.disabled = true; try { if (!pes) { let m; try { m = await import(falhas ? `./chaofirme.js?de=${falhas}` : './chaofirme.js'); } catch { falhas++; return avisa('Não deu para baixar o modo a pé. Confira a internet e toque em Descer de novo.'); } pes = m.criaChao({ avisa, cena, cam, drone, mando, chao, grade, dentro, remendo, topoPredio, ruas, tempo, som, tela: $('tela'), mascara: tem22.base ? 'fotos22/agua.webp' : 'dados/agua.webp', get malha() { return malha; }, get enchente() { return enchente; }, get modo() { return modo; }, set modo(m) { modo = m; viagem = null; malha?.vai(null); sinc(); } }); } cancelaJato(); volta = 0; await pes.abre(); } finally { b.disabled = false; } };
$('ajuda').onclick = () => $('caixaAjuda').showModal(); document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fecha]')) d.close(); }));
$('cheia').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
window.voo = { get pes() { return pes; }, get enchente() { return enchente; }, get noite() { return anoitece; }, chao22, get zonas() { return zonas; }, trocaPiloto, solta, jato, cancelaJato, JATO, vel, piloto: () => piloto, modo: () => modo, som, marcas: () => marcasP, volta: v => { volta = v; }, arv: celulas, topo: topoPredio, chao, drone, passo, render, cena, cam, atualizaDetalhe, vaiPara, quadras, info: () => render.info.render, parado(o) { modo = 'livre'; Object.assign(drone, { vx: 0, vy: 0, vz: 0, rol: 0 }, o); }, decola() { voando = true; document.body.classList.add('voando'); } };
inicio().catch(e => { console.error(e); $('estado').textContent = 'Não consegui montar a cidade neste navegador. Tente no Chrome, no Edge ou no Safari atualizados.'; });
