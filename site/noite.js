// Modo noite. De dia nada muda: os sombreadores só entram nas contas com uNoite > 0 e os pontos de luz ficam invisíveis.
// De noite não há sombra do sol (o mapa de sombra deixa de ser desenhado), o que paga as luzes.
// Nenhuma luz de verdade do three.js é acrescentada: janelas e realces saem do material, as lâmpadas são pontos aditivos e as
// poças no chão vêm de uma textura em volta da câmera. Este módulo não toca na página ao ser importado (zonas.mjs roda no node).
import * as THREE from './vendor/three.min.js';
import { lampadas as fixas } from './lampadas.js';
import { lugares, AREAS, COBERTOS } from './luzes_lugares.js';

const vazia = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); vazia.needsUpdate = true;
export const uNoite = { uNoite: { value: 0 }, uJanelas: { value: 0 }, uPocas: { value: vazia }, uPocasR: { value: new THREE.Vector3(0, 0, 1) } };

// ---------- céu e névoa (entra no COMUM de app.js) ----------
const CENTRO = 'vec2(690., 950.)';      // x, z da cena
export const CEU_NOITE = `
uniform float uNoite;
vec3 ceuNoite(vec3 c, float h){
  vec3 rosa = mix(vec3(.95,.64,.62), vec3(.43,.40,.67), pow(h, .6)), n = mix(vec3(.105,.135,.250), vec3(.016,.030,.090), pow(h, .52));
  return uNoite < .45 ? mix(c, rosa, smoothstep(0., .45, uNoite)) : mix(rosa, n, smoothstep(.45, 1., uNoite));
}
vec3 brilhoCentro(vec3 c, vec3 wp, float f){      // a claridade do Centro na névoa
  vec2 q = wp.xz - ${CENTRO};
  return c + vec3(.085,.052,.024) * exp(-dot(q, q) / 420000.) * (.2 + f) * smoothstep(.55, 1., uNoite);
}`;
export const CEU_ABOBADA = `
vec3 abobadaNoite(vec3 c, vec3 d, float nuvem){
  float k = smoothstep(.35, 1., uNoite), h = max(d.y, 0.);
  c = mix(c, c * .55, nuvem * .5 * k);
  vec3 cel = floor(d * 260.);
  c += vec3(.75,.80,.95) * step(.9975, h31(cel)) * smoothstep(.78, 1., uNoite) * smoothstep(.06, .3, d.y) * (1. - nuvem) * smoothstep(.55, .15, length(fract(d * 260.) - .5)) * (.35 + .65 * h31(cel + 7.));
  vec2 v = ${CENTRO} - cameraPosition.xz; float dist = length(v);
  float a = max(dot(normalize(d.xz + 1e-5), v / max(dist, 1.)), 0.);
  return c + vec3(.15,.085,.045) * pow(a, 5.) * exp(-h * 9.) * smoothstep(250., 1400., dist) * k;
}`;

// ---------- o que cada material ganha, pela chave do remendo ----------
const COM_POCA = new Set(['chao', 'malha-chao', 'tapete', 'rua3d', 'calcadao-piso', 'malha-ponte', 'quadras-fosco']);
// na lateral de obra alta (a borda do elevado) a poça vira faixa acesa: só a face de cima a recebe inteira
const DEITADA = ' * (.12 + .88 * step(.6, abs(dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz))))';
const COM_CHAO = new Set(['chao', 'malha-chao', 'tapete']);
const COM_REALCE = new Set(['marco', 'rua3d', 'malha-ponte', 'quadras-fosco']);
// marcos com um banho de luz quente: [x, y, raio] (Catedral, prefeitura, ponte, elevado)
const MARCOS = [[745, -869, 62], [519, -979, 40], [462, -1205, 85], [230, -349, 105, .6],   // x, y, raio e força (a borda do elevado, forte, vira faixa de neon)
  // ILUSTRAÇÃO, sem cadastro: luz de baixo para cima em igrejas, no castelo e no museu, e nas duas pontes pequenas
  [82, -2012, 26, .7], [-1052, -1855, 30, .7], [615, -3049, 24, .8], [1501, -1380, 24, .8], [1825, -618, 22, .8], [1737, -969, 16, .9], [987, -855, 22, .7],
  [258, -945, 85, .7], [360, -1643, 40, .6], [408, -1642, 40, .6]];
// ILUSTRAÇÃO, sem cadastro: claridade baixa nas paredes da Sede, do colégio e da Unidade Urbana, como luz de fachada [x, y do mapa, raio]
const FACHADAS = [[-947, 2580, 115], [2245, 140, 80], [1095, -525, 42]];
const TABULEIROS = [[[[474, -1192], [441.8, -1222.9], [328.3, -1305.7]], 6.2, 3.6, 5.7]];   // ponte: pista, meia largura, faixa de altura (o elevado é 'rua3d')
const LUZ = 'smoothstep(.35, .92, uNoite)';
const QUENTE = `vec3 quente(float h){ return h > .93 ? vec3(.60,.72,.95) : mix(vec3(1.,.46,.13), vec3(1.,.72,.36), fract(h * 7.31)); }`;

export function extraNoite(chave, luz, pos) {
  // aCor.a traz o material; +128 é vidro de carro, ônibus ou mobiliário (Obra.frio, em marcos.js), que nunca acende
  pos = pos.replace('vMat = aCor.a;', chave === 'marco' ? 'vFrio = step(127.5, aCor.a); vMat = aCor.a - 128. * vFrio;' : 'vMat = mod(aCor.a, 128.);').replace('aCor.a > 8.5', 'mod(aCor.a, 128.) > 8.5');
  // nos marcos, o preenchimento de céu do marcos.js não vem das luzes da cena: apaga aqui
  if (chave === 'marco') luz = luz.replace('(.03 + .50 * nl * vis)', '(.03 + .50 * nl * vis) * (1. - .85 * uNoite)');
  let vCab = '', fCab = 'uniform float uJanelas; uniform sampler2D uPocas; uniform vec3 uPocasR;\n', fLuz = '';
  // no canal g da textura só entram os postes baixos: o do elevado e o da ponte não fazem poça no chão nem na água lá embaixo
  const poca = canal => `float p = texture2D(uPocas, (vWP.xz - uPocasR.xy) * uPocasR.z).${canal}; outgoingLight += (diffuseColor.rgb * 2.4 / (1. + 2.4 * max(0., dot(diffuseColor.rgb, vec3(.33)) - .12)) + .012) * vec3(1., .62, .26) * p * ${LUZ}`;   // piso claro rende menos: senão estoura
  // gramados e pistas das zonas são 'marco' (como as paredes): só a face de cima, e só dentro das áreas iluminadas (canal b)
  if (chave === 'marco') fLuz += `
    if (abs(dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)) > .6) { vec3 s = texture2D(uPocas, (vWP.xz - uPocasR.xy) * uPocasR.z).rgb;
      if (s.b > 0.) outgoingLight += (diffuseColor.rgb * (1.5 * s.b + 2.4 * s.r) / (1. + 2.4 * max(0., dot(diffuseColor.rgb, vec3(.33)) - .12)) + .06 * sqrt(diffuseColor.rgb) * s.b) * mix(vec3(1., .62, .26), vec3(.82, .90, 1.), s.b / (s.b + s.r)) * ${LUZ}; }`;
  if (COM_POCA.has(chave)) { const resto = (chave === 'chao' ? ' * (1. - gAgua)' : '') + (chave === 'rua3d' ? DEITADA : '');
    fLuz += `
    { vec3 s = texture2D(uPocas, (vWP.xz - uPocasR.xy) * uPocasR.z).rgb; float m = max(0., dot(diffuseColor.rgb, vec3(.33)) - .12);      // uma leitura só: postes (r, g) e refletores (b)
      outgoingLight += ((diffuseColor.rgb * 2.4 / (1. + 2.4 * m) + .012) * vec3(1., .62, .26) * s.${COM_CHAO.has(chave) ? 'g' : 'r'} + (diffuseColor.rgb * 1.5 / (1. + 2.4 * m) + .06 * sqrt(diffuseColor.rgb)) * vec3(.82, .90, 1.) * s.b) * ${LUZ}${resto}; }`; }
  if (chave === 'marco') fLuz += `       // fachadas (só face em pé)
    { float f = 0.; ${FACHADAS.map(([x, y, r]) => `f = max(f, smoothstep(${r}., ${(r * .8).toFixed(1)}, distance(vWP.xz, vec2(${x}., ${-y}.))));`).join(' ')}
      if (f > 0. && abs(dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)) < .5) outgoingLight += diffuseColor.rgb * vec3(1., .7, .4) * .32 * f * ${LUZ}; }`;
  // tabuleiro da ponte (obra, material 'marco'): só a face de cima, na largura e na altura da pista
  if (chave === 'marco') fLuz += `
    { float em = 0.; ${TABULEIROS.map(([P, meia, y0, y1]) => `if (vWP.y > ${y0.toFixed(1)} && vWP.y < ${y1.toFixed(1)}) { ${P.slice(1).map(([x, y], i) => `{ vec2 a = vec2(${P[i][0].toFixed(1)}, ${(-P[i][1]).toFixed(1)}), u = vec2(${x.toFixed(1)}, ${(-y).toFixed(1)}) - a; em = max(em, step(length(vWP.xz - a - u * clamp(dot(vWP.xz - a, u) / dot(u, u), 0., 1.)), ${meia.toFixed(1)})); }`).join(' ')} }`).join(' ')}
      if (em > 0. && abs(dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)) > .9) { ${poca('r')}; } }`;
  if (COM_REALCE.has(chave)) fLuz += `
    { float k = 0.; ${MARCOS.map(([x, y, r, f = 1]) => `k = max(k, ${f.toFixed(2)} * smoothstep(${r}., ${(r * .55).toFixed(1)}, distance(vWP.xz, vec2(${x}., ${-y}.))));`).join(' ')}
      if (k > 0.) { float ny = abs(dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)); outgoingLight += diffuseColor.rgb * vec3(1., .66, .34) * (.75 - .6 * ny) * k * ${LUZ}; } }`;
  if (chave === 'predio') {
    fCab += QUENTE;
    fLuz += `
    if (vInf.x < .5 && gVidro > .02) {      // a mesma janela acende sempre: sorteio pelo vão, andar e tom do prédio
      vec2 id = floor(vUVf); float h = h31(vec3(id, vInf.z + vInf.w * 7.)), terreo = step(7.5, mod(vInf.y, 16.)) * step(id.y, .5);
      float quota = uJanelas * mix(.30, .55, terreo), longe = smoothstep(.45, 1.3, max(fwidth(vUVf.x), fwidth(vUVf.y)));
      float acesa = mix(step(h, quota), quota, longe);       // de longe vale a média: não pisca
      outgoingLight = mix(outgoingLight, mix(quente(h31(vec3(id.yx, vInf.z + 3.))), vec3(.95,.56,.22), longe) * .92, clamp(gVidro * 1.25, 0., 1.) * acesa);
    }`;
  }
  if (chave === 'marco') {
    vCab = 'flat varying float vFrio;'; fCab += 'flat varying float vFrio;' + QUENTE;
    fLuz += `
    // só vidro em pé de prédio: placa solar é outro material (3); telhado, claraboia e piscina caem pela inclinação
    float emPe = 1. - step(.5, abs(dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)));
    if (gVid > .02 && vFrio < .5 && (vMat > 6.5 || vMat < 1.5) && emPe > .5) {
      vec3 id = vMat > 6.5 ? vec3(floor(vJan), dot(floor(vWP.xz / 37.), vec2(1., 57.))) : floor(vWP * vec3(.62, .34, .62));
      float h = h31(mod(id, 289.)), quota = uJanelas * .30, longe = vMat > 6.5 ? smoothstep(.45, 1.3, max(fwidth(vJan.x), fwidth(vJan.y))) : 0.;
      outgoingLight = mix(outgoingLight, mix(quente(h31(mod(id.zxy, 289.) + 3.)), vec3(.95,.56,.22), longe) * .85, gVid * mix(step(h, quota), quota, longe));
    }`;
  }
  if (chave === 'fila') {      // faróis dos carros que andam (a lanterna já é a cor de freio)
    vCab = 'flat varying float vFarol; varying float vLanterna;';
    pos += `vFarol = c0.r > .9 && c0.g > .9 && c0.b > .88 && position.x > 1.85 && position.y > .45 && position.y < .84 ? 1. : 0.;
      vLanterna = c0.r > .6 && c0.r < .7 && c0.g < .12 && c0.b < .12 ? 1. : 0.;`;
    fCab += 'flat varying float vFarol; varying float vLanterna;';
    fLuz += `
    outgoingLight = mix(outgoingLight, vec3(1.25, 1.1, .8), vFarol * ${LUZ}); outgoingLight = max(outgoingLight, vec3(.75, .02, .01) * vLanterna * ${LUZ});`;
  }
  if (chave === 'placa' || chave === 'malha-placa') fLuz += `
    outgoingLight = max(outgoingLight, diffuseColor.rgb * .16 * ${LUZ});`;
  return { vCab, vPos: pos, fCab, fLuz: luz + (fLuz && `\nif (uNoite > 0.) {${fLuz}\n}`) };
}

// ---------- pontos de luz ----------
function matPontos(u, extra) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uAlt: u.uAlt, uForca: u.uForca, uPerto: { value: new THREE.Vector2(...extra.perto || [0, 0]) }, uSome: { value: new THREE.Vector2(...extra.some || [0, 0]) }, uTam: { value: new THREE.Vector2(...extra.tam) } },
    vertexShader: `attribute vec3 aCor; attribute float aTam; uniform float uAlt, uForca; uniform vec2 uPerto, uSome, uTam; varying vec3 vC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 1.), px = aTam * projectionMatrix[1][1] * uAlt * .5 / d;
        float a = uForca * exp(-d * 1.3e-4) * clamp(px / uTam.x, .45, 1.); if (uPerto.y > 0.) a *= smoothstep(uPerto.x, uPerto.y, d);
        if (uSome.y > 0.) a *= 1. - smoothstep(uSome.x, uSome.y, d);
        vC = aCor * a; gl_PointSize = clamp(px, uTam.x, uTam.y); }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * (exp(-r * 9.) + .28 * (1. - r) * (1. - r)), 1.); }` });
}
function pontos(max, mat) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(max * 3), c = new Float32Array(max * 3), t = new Float32Array(max);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aCor', new THREE.BufferAttribute(c, 3)); g.setAttribute('aTam', new THREE.BufferAttribute(t, 1)); g.setDrawRange(0, 0);
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; m.renderOrder = 2;
  let n = 0;
  return { m, p, max, get n() { return n; }, zera(k = 0) { n = k; }, poe(x, y, z, cor, tam) { if (n >= max) return; p.set([x, z, -y], n * 3); c.set(cor, n * 3); t[n] = tam; n++; },
    fecha() { g.setDrawRange(0, n); for (const a of Object.values(g.attributes)) a.needsUpdate = true; } };
}

const SODIO = [1, .66, .30], LED = [1, .84, .60];
const mistura = (t, dia, rosa, noite) => t < .45 ? dia + (rosa - dia) * suave(t / .45) : rosa + (noite - rosa) * suave((t - .45) / .55);
const suave = v => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };

export function criaNoite({ cena, cam, render, hemi, sol, chao, ruas, postes, altos, drone, toque }) {
  const u = { uAlt: { value: 1 }, uForca: { value: 0 } };
  const cabecas = pontos(toque ? 2600 : 5000, matPontos(u, { tam: [2, 56], }));
  const longe = pontos(toque ? 7000 : 16000, matPontos(u, { tam: [toque ? 2.2 : 1.8, 22], perto: [220, 520] }));
  const torres = pontos(48, matPontos(u, { tam: [3.5, 30] }));
  cena.add(cabecas.m, longe.m, torres.m);
  // ruas ao longe: um ponto a cada tanto no eixo
  const passo = toque ? 78 : 52;
  { let sobra = 0, s = 7; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647);
    for (const r of ruas) for (const l of r.l) for (let i = 0; i + 3 < l.length; i += 2) {
      const dx = l[i + 2] - l[i], dy = l[i + 3] - l[i + 1], d = Math.hypot(dx, dy); if (!d) continue;
      for (; sobra < d; sobra += passo * (.8 + .4 * rn())) { const x = l[i] + dx * sobra / d, y = l[i + 1] + dy * sobra / d; longe.poe(x, y, chao(x, y) + 7, rn() < .75 ? SODIO : LED, 3.2); }
      sobra -= d;
    } longe.fecha(); }
  // luzes do drone: verdes e vermelhas nos braços e branca em cima
  const doDrone = pontos(5, matPontos(u, { tam: [3, 40] }));
  if (drone) {
    for (const [x, z, cor] of [[-.45, -.45, [1, .12, .08]], [.45, -.45, [1, .12, .08]], [.45, .45, [.15, 1, .35]], [-.45, .45, [.15, 1, .35]]]) doDrone.poe(x, -z, .19, cor, .2);
    doDrone.poe(0, 0, .2, [1, 1, 1], .16); doDrone.fecha(); doDrone.m.matrixAutoUpdate = true; drone.add(doDrone.m);
  }
  // poças de luz: canvas em volta da câmera, redesenhado quando ela anda ou quando entram postes
  const LADO = 1536, PX = 768, tela = document.createElement('canvas'); tela.width = tela.height = PX; const g = tela.getContext('2d');
  const bola = document.createElement('canvas'); bola.width = bola.height = 24;
  { const b = bola.getContext('2d'), gr = b.createRadialGradient(12, 12, 0, 12, 12, 12); gr.addColorStop(0, 'rgba(255,255,0,.85)'); gr.addColorStop(.45, 'rgba(255,255,0,.34)'); gr.addColorStop(1, 'rgba(255,255,0,0)'); b.fillStyle = gr; b.fillRect(0, 0, 24, 24); }
  const tx = new THREE.CanvasTexture(tela); tx.flipY = false; tx.colorSpace = THREE.NoColorSpace; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter;
  const alta = document.createElement('canvas'); alta.width = alta.height = 24;     // poste no alto: só o canal r
  { const b = alta.getContext('2d'); b.drawImage(bola, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = '#f00'; b.fillRect(0, 0, 24, 24); }
  g.fillStyle = '#000'; g.fillRect(0, 0, PX, PX); render.initTexture(tx); uNoite.uPocas.value = tx;
  let ox = 1e9, oz = 1e9, versao = -1, quantos = -1, nFixas = -1, espera = 0;
  const lampadas = [];                  // [x, y, z] de todas as que valem agora
  // os lugares sem cadastro (luzes_lugares.js): mastros finos num desenho só, que de dia não existe
  const extra = lugares(chao), comMastro = [...extra.postes, ...extra.refletores];
  const escuro = new THREE.MeshBasicMaterial({ color: 0x1b1e26 });
  // de longe o mastro engrossa para não sumir antes da cabeça; o do refletor some junto com ela (cabeça solta no ar não)
  escuro.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float d = distance((modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz, cameraPosition); transformed.xz *= clamp(d / 110., 1., 3.); if (instanceMatrix[1][1] > 7. && d > 320.) transformed = vec3(0.); }'); };
  const mastros = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .11, 1, 5, 1, true).translate(0, -.5, 0), escuro, comMastro.length);
  const dosRefletores = pontos(extra.refletores.length, matPontos(u, { tam: [2, 56], some: [230, 320] })); cena.add(dosRefletores.m);
  { for (const [x, y, z] of extra.refletores) dosRefletores.poe(x, y, z, LED, 3.6); dosRefletores.fecha(); }
  { const m = new THREE.Matrix4(); comMastro.forEach(([x, y, z, h], i) => mastros.setMatrixAt(i, m.makeScale(1, h, 1).setPosition(x, z, -y))); mastros.visible = false; mastros.computeBoundingSphere(); cena.add(mastros); }
  function junta() {
    lampadas.length = 0; for (const f of fixas) lampadas.push(f);
    const m = postes(); if (m) { const a = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) { const k = i * 16;     // cabeça da luminária no referencial do poste: (2,02; 6,84; 0)
      const x = a[k] * 2.02 + a[k + 4] * 6.84 + a[k + 12], y = a[k + 1] * 2.02 + a[k + 5] * 6.84 + a[k + 13], z = a[k + 2] * 2.02 + a[k + 6] * 6.84 + a[k + 14]; if (a[k + 5]) lampadas.push([x, -z, y]); } }
    cabecas.zera();      // as ilustrativas primeiro: as demais podem passar do limite
    for (const [x, y, z] of extra.soltas) cabecas.poe(x, y, z, SODIO, 1.4);
    for (const [x, y, z] of extra.postes) cabecas.poe(x, y, z, SODIO, 1.7);
    for (const [x, y, z] of extra.acesas) cabecas.poe(x, y, z - .12, SODIO, 2.1);
    for (const [x, y, z] of lampadas) cabecas.poe(x, y, z - .12, SODIO, 2.1);
    cabecas.fecha(); for (const [x, y, z, , forca] of extra.postes) lampadas.push([x, y, z, forca]); for (const q of extra.acesas) lampadas.push(q);
  }
  function pinta() {
    ox = cam.position.x - LADO / 2; oz = cam.position.z - LADO / 2; const k = PX / LADO, r = 11 * k;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, PX, PX); g.globalCompositeOperation = 'lighten';      // postes juntos não somam e onde são muitos cada um rende menos: a praça estourava
    const casa = ([x, y]) => Math.floor(x / 12) * 4096 + Math.floor(y / 12), juntos = new Map(); for (const l of lampadas) juntos.set(casa(l), (juntos.get(casa(l)) || 0) + 1);
    for (const l of lampadas) { const [x, y, z] = l, px = (x - ox) * k, py = (-y - oz) * k; g.globalAlpha = (l[3] || 1) * Math.max(.45, 1 / (.55 + .45 * juntos.get(casa(l)))); if (px > r && py > r && px < PX - r && py < PX - r) g.drawImage(z - chao(x, y) > 11 ? alta : bola, px - r, py - r, 2 * r, 2 * r); }
    g.globalAlpha = 1; g.lineJoin = 'round';        // áreas de refletor, só no canal b, com a borda em três degraus
    for (const [f, p] of AREAS) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] - ox) * k, (-p[i + 1] - oz) * k); g.closePath();
      for (const [larg, v] of [[18, .3], [9, .65], [0, 1]]) { const cor = `rgb(0,0,${Math.round(255 * f * v)})`; if (larg) { g.strokeStyle = cor; g.lineWidth = larg * k; g.stroke(); } else { g.fillStyle = cor; g.fill(); } } }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ff0';        // coberturas dentro das áreas: tira só o canal b
    for (const p of COBERTOS) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] - ox) * k, (-p[i + 1] - oz) * k); g.closePath(); g.fill(); }
    tx.needsUpdate = true; uNoite.uPocasR.value.set(ox, oz, 1 / LADO);
  }
  function postesNovos() {
    const m = postes(), v = m ? m.instanceMatrix.version : 0, n = m ? m.count : 0;
    if (v === versao && n === quantos && fixas.length === nFixas) return false;
    versao = v; quantos = n; nFixas = fixas.length; junta(); return true;
  }
  function marcaTorres() {             // luz vermelha no alto dos prédios mais altos (o que a colisão conhece)
    const l = altos().sort((a, b) => b[3] - a[3]), postas = [];
    torres.zera(); for (const [x, y, z, h] of l) { if (postas.length >= torres.max || h < 24) break; if (postas.some(p => Math.hypot(p[0] - x, p[1] - y) < 40)) continue; postas.push([x, y]); torres.poe(x, y, z + .8, [1, .10, .06], 2.6); } torres.fecha();
  }

  // ---------- a passagem ----------
  const cores = [[hemi, 'color', 0xffc4bd, 0x52689f], [hemi, 'groundColor', 0x6b5866, 0x2b2733], [sol, 'color', 0xff9a78, 0x93a8e0]].map(([o, k, rosa, noite]) => ({ alvo: o[k], dia: o[k].clone(), rosa: new THREE.Color(rosa), noite: new THREE.Color(noite) }));
  const forca = [[hemi, 1.1, 1.08], [sol, 1.5, .5]].map(([o, rosa, noite]) => [o, o.intensity, rosa, noite]);
  let noite = false, t = 0, aceso = 0;
  const calmo = matchMedia('(prefers-reduced-motion:reduce)'), botao = document.getElementById('noite'), tam = new THREE.Vector2();
  function aplica() {
    uNoite.uNoite.value = t; uNoite.uJanelas.value = Math.min(aceso, suave((t - .35) / .65));
    for (const c of cores) if (t < .45) c.alvo.copy(c.dia).lerp(c.rosa, suave(t / .45)); else c.alvo.copy(c.rosa).lerp(c.noite, suave((t - .45) / .55));
    for (const [o, dia, rosa, nt] of forca) o.intensity = mistura(t, dia, rosa, nt);
    sol.shadow.intensity = 1 - suave(t / .8); render.shadowMap.autoUpdate = t < 1;
    u.uForca.value = suave((t - .5) / .45);
    cabecas.m.visible = longe.m.visible = torres.m.visible = doDrone.m.visible = mastros.visible = dosRefletores.m.visible = t > .5;
  }
  function troca(vai = !noite) {
    noite = vai; botao.textContent = noite ? 'Dia' : 'Noite'; botao.setAttribute('aria-label', noite ? 'Dia: voltar para o dia' : 'Noite: mudar para a noite');
    if (noite) { marcaTorres(); postesNovos(); pinta(); }
    if (calmo.matches) { t = noite ? 1 : 0; aceso = noite ? 1 : 0; aplica(); }
  }
  botao.onclick = () => { troca(); botao.blur(); };
  addEventListener('keydown', e => { if (e.code !== 'KeyN' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('dialog') || !document.body.classList.contains('voando')) return; troca(); });
  return {
    troca, salta(vai) { troca(vai); t = aceso = vai ? 1 : 0; aplica(); }, pinta, get noite() { return noite; }, get t() { return t; }, pontos: { cabecas, longe, torres }, lampadas,
    passo(dt) {
      if (!noite && t === 0) return;       // de dia: nada a fazer
      render.getDrawingBufferSize(tam); u.uAlt.value = tam.y;
      const antes = t, luzes = aceso;
      t = noite ? Math.min(1, t + dt / 3) : Math.max(0, t - dt / 3);
      if (noite) { if (t > .35) aceso = Math.min(1, aceso + dt / 5); } else aceso = Math.min(aceso, t);      // janelas: começam poucas e vão acendendo
      if (t !== antes || aceso !== luzes) aplica();
      if (noite && (espera += dt) > .5) { espera = 0; const novos = postesNovos(); if (novos || Math.hypot(cam.position.x - ox - LADO / 2, cam.position.z - oz - LADO / 2) > 220) pinta(); }
    },
  };
}
