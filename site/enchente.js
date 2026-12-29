// Enchente: a superfície da água é um perfil que desce ao longo do rio mais o nível da régua, e só chega aonde existe caminho desde o rio.
// O rio desenhado vem do levantamento de 2012, que o traz alto (perto de 7 m na régua): abaixo disso nada muda na cena, e com a enchente desligada tudo fica como sempre foi.
// Tudo vem de dados/enchente.bin (_scripts/enchente.py) e dados/enchentes.json, carregados só quando o painel abre. Fechada, não desenha nada.
import * as THREE from './vendor/three.min.js';

const R = 5200, N = 1301, G = 131, TETO = 25, SECO = 5.5, LONGE = matchMedia('(pointer:coarse)').matches ? 600 : 1500;      // SECO: abaixo deste nível a água não sai do leito desenhado em lugar nenhum; LONGE: até onde a água tem onda (m), menos no celular
// Alturas em metros na régua. uCheia = nível de agora (0 = sem enchente); uSobe = nível que alaga cada ponto e chão do ponto; uPerfil = altura da água com a régua em zero;
// uBacia = as baixadas atrás de uma barreira, uma por ponto da textura: altura da água lá dentro e até quantos metros da passagem a frente já andou; uAnda = 1 com a água em movimento
const uEnchente = { uCheia: { value: 0 }, uAnda: { value: 0 }, uSobe: { value: null }, uPerfil: { value: null }, uBacia: { value: null } }, BACIA = 100;      // em uSobe, BACIA + número = ponto de bacia

// ---------- quem anda some da área alagada ----------
// Pessoas, pedestres, bonecos e carros em movimento: o material ganha um corte na primeira enchente; com a água baixa o corte não faz nada.
const ANDA = { 'quadras-fosco': 2, 'calcadao-gente': 2, drone: 2, fila: 3.4 }, CALCA = [48, 52, 66];      // CALCA: cor das pernas da figura genérica, que nos postos vai na mesma malha do prédio
function veste(m, alto, pes) {
  const antes = m.onBeforeCompile, id = m.customProgramCacheKey(), fila = id.startsWith('fila|'), n = pes ? pes.length : 0; m.userData.enchente = 1;
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r); Object.assign(s.uniforms, uEnchente, n && { uPes: { value: pes } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCheia;')
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvCheia = (modelMatrix * q).xyz;${fila ? ' vCheia.xz = iPos.xz;' : ''} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCheia; uniform float uCheia; uniform highp sampler2D uSobe, uPerfil, uBacia;${n ? ` uniform vec2 uPes[${n}];` : ''}`)
      .replace('void main() {', `void main() {
        if (uCheia > 0.) { vec2 q = vec2(vCheia.x, -vCheia.z); bool anda = ${n ? 'false' : 'true'}; ${n ? `for (int i = 0; i < ${n}; i++) anda = anda || distance(vCheia.xz, uPes[i]) < .5;` : ''}
          float b = anda ? texelFetch(uSobe, ivec2(clamp((q + ${R + 4}.) / 8., 0., ${N - 1}.)), 0).r : 0.;
          if (anda && (b > 99. ? texelFetch(uBacia, ivec2(b - ${BACIA - .5}, 0), 0).g > 0. : uCheia - max(b - .6, texture2D(uSobe, (q + ${R + 4}.) / ${N * 8}.).g) > .12) && vCheia.y < texture2D(uPerfil, (q + ${R + 40}.) / ${G * 80}.).r + uCheia + ${alto.toFixed(1)}) discard; }`);
  };
  m.customProgramCacheKey = () => id + '|enchente' + n; m.needsUpdate = true;
}
/** onde há figura genérica dentro da malha de um prédio (postos): [x, z] de cada uma */
function figuras(g) {
  const c = g.attributes.aCor?.array, p = g.attributes.position?.array, l = []; if (!c || !p) return l;
  for (let k = 0, i = 0; k < c.length; k += 4, i += 3) if (c[k] === CALCA[0] && c[k + 1] === CALCA[1] && c[k + 2] === CALCA[2] && !l.some(q => Math.hypot(q.x - p[i], q.y - p[i + 2]) < .6)) l.push(new THREE.Vector2(p[i], p[i + 2]));
  return l;
}

export function criaEnchente({ cena, Z, zBase, remendo, binario, baixa, fora = [] }) {
  let espera = 0, sup, meio, bacia, passo8, falta8, passa, longe, fundo, cheia, estado, malha, baixada, dados, carga, nivel = 0, alvo = 0, veloc = 0, pressa = 1, parado = true, pausa = false, ritmo = 1, curva = null, hora = 0, porHora = 0;
  const supEm = (x, y) => { const a = Math.min(129.9999, Math.max(0, (x + R) / 80)), b = Math.min(129.9999, Math.max(0, (y + R) / 80)), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * G + i; return (sup[k] * (1 - f) + sup[k + 1] * f) * (1 - g) + (sup[k + G] * (1 - f) + sup[k + G + 1] * f) * g; };
  const textura = (d, w, h, f, t, filtro) => { const x = new THREE.DataTexture(d, w, h, f, t); x.minFilter = x.magFilter = filtro; x.needsUpdate = true; return x; }, metade = THREE.DataUtils.toHalfFloat, inteiro = THREE.DataUtils.fromHalfFloat;
  /** para onde o rio corre em (x, y): o perfil desce nesse sentido; devolve [x, z] da cena, menor que 1 onde quase não há queda */
  const corre = (x, y) => { const a = supEm(x - 160, y) - supEm(x + 160, y), b = supEm(x, y - 160) - supEm(x, y + 160), l = Math.hypot(a, b), k = Math.min(1, l / .06) / (l || 1); return [a * k, -b * k]; };
  function monta(b) {
    const dois = (o, n) => { const v = new Uint16Array(n); for (let k = 0; k < n; k++) v[k] = b[o + k] << 8 | b[o + n + k]; return v; }, C = G * G, Q = N * N; let o = 2 * C + Q;
    sup = Float32Array.from(dois(0, C), v => v / 100 - 50); bacia = dois(o, Q); passo8 = b.slice(o + 2 * Q, o + 3 * Q); falta8 = b.slice(o + 3 * Q, o + 4 * Q); o += 4 * Q; const nb = (b.length - o) / 4; passa = Float32Array.from(dois(o, nb), v => v / 100); longe = Float32Array.from(dois(o + 2 * nb, nb));
    fundo = new Float32Array(nb).fill(99); cheia = new Float32Array(nb); estado = new Float32Array(nb * 2); meio = new Uint16Array(Q * 2); const menor = new Float32Array(130 * 130).fill(99);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const e = b[2 * C + k], n = bacia[k], d = Z[k] / 50 + zBase - supEm(i * 8 - R, j * 8 - R), h = n ? passa[n - 1] : e === 255 ? TETO : Math.min(TETO, d + e * .05); if (n) fundo[n - 1] = Math.min(fundo[n - 1], d);
      meio[2 * k] = metade(n ? BACIA + n - 1 : h); meio[2 * k + 1] = metade(Math.min(TETO, d));
      for (const a of i % 10 || !i ? [i / 10 | 0] : [i / 10 - 1, i / 10]) for (const c of j % 10 || !j ? [j / 10 | 0] : [j / 10 - 1, j / 10]) if (a < 130 && c < 130) menor[c * 130 + a] = Math.min(menor[c * 130 + a], h);
    }
    uEnchente.uSobe.value = textura(meio, N, N, THREE.RGFormat, THREE.HalfFloatType, THREE.LinearFilter); uEnchente.uPerfil.value = textura(Uint16Array.from(sup, metade), G, G, THREE.RedFormat, THREE.HalfFloatType, THREE.LinearFilter);
    uEnchente.uBacia.value = textura(estado, nb, 1, THREE.RGFormat, THREE.FloatType, THREE.NearestFilter);
    // superfície de 80 em 80 m, só nos quadros que algum dia alagam
    const max = dados.maximo + .1, pos = [], flu = [], fal = [], v = [], cova = new Set();
    for (let k = 0; k < Q; k++) if (falta8[k]) { const i = k % N, j = k / N | 0; for (const a of [(i - 1) / 10 | 0, i / 10 | 0]) for (const c of [(j - 1) / 10 | 0, j / 10 | 0]) cova.add(c * 130 + a); }      // onde o relevo está afundado, a malha é de 8 em 8 m
    for (let j = 0, k = 0; j < G; j++) for (let i = 0; i < G; i++, k++) { const x = i * 80 - R, y = j * 80 - R; pos.push(x, sup[k], -y); flu.push(...corre(x, y)); fal.push(0, 0); }
    for (let j = 0; j < 130; j++) for (let i = 0; i < 130; i++) if (menor[j * 130 + i] < max) {
      if (cova.has(j * 130 + i)) { const o = pos.length / 3; for (let b = 0; b < 11; b++) for (let a = 0; a < 11; a++) { const k = (j * 10 + b) * N + i * 10 + a, x = (i * 10 + a) * 8 - R, y = (j * 10 + b) * 8 - R, f = falta8[k] * .05; pos.push(x, supEm(x, y), -y); flu.push(...corre(x, y)); fal.push(f, f + Z[k] / 50 + zBase - supEm(x, y)); if (a < 10 && b < 10) { const q = o + b * 11 + a; v.push(q, q + 1, q + 12, q, q + 12, q + 11); } } continue; }
      const a = j * G + i; v.push(a, a + 1, a + G + 1, a, a + G + 1, a + G); }
    malha = poeMalha(new Float32Array(pos), new Float32Array(flu), v, null, new Float32Array(fal));
    // as bacias têm a própria superfície, de 8 em 8 m: um lençol raso que corre pelo chão a partir da passagem e depois sobe por igual até o nível do rio
    const P = [], F = [], B = [], V = [], no = new Map(), ponto = (n, k, w) => { const c = n * Q + k; let q = no.get(c); if (q === undefined) { q = P.length / 3; no.set(c, q); const i = k % N, j = k / N | 0, x = i * 8 - R, y = j * 8 - R; P.push(x, supEm(x, y), -y); F.push(...corre(x, y)); B.push(n, Math.min(TETO, Z[k] / 50 + zBase - supEm(x, y)), w); } else B[q * 3 + 2] = Math.min(B[q * 3 + 2], w); return q; };
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const k = j * N + i, c = [k, k + 1, k + N + 1, k + N], ns = c.map(q => bacia[q]); if (!(ns[0] | ns[1] | ns[2] | ns[3])) continue;
      for (const n of new Set(ns)) { if (!n) continue; let w = 1e9; c.forEach((q, a) => { if (ns[a] === n) w = Math.min(w, passo8[q] / 255 * longe[n - 1]); }); const [a, e, f, g] = c.map((q, a) => ponto(n - 1, q, ns[a] === n ? passo8[q] / 255 * longe[n - 1] : w + 8)); V.push(a, e, f, a, f, g); } }
    baixada = poeMalha(new Float32Array(P), new Float32Array(F), V, new Float32Array(B));
  }
  function poeMalha(pos, flu, v, bac, fal) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aFlu', new THREE.BufferAttribute(flu, 2)); if (bac) g.setAttribute('aBac', new THREE.BufferAttribute(bac, 3)); else g.setAttribute('aFalta', new THREE.BufferAttribute(fal, 2)); g.setIndex(v);
    const m = remendo(new THREE.MeshBasicMaterial({ transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), bac ? 'enchente-bacia' : 'enchente', uEnchente, {
      vCab: `uniform float uCheia; attribute vec2 aFlu; varying vec2 vFlu;${bac ? ' attribute vec3 aBac; varying vec2 vBac; uniform highp sampler2D uBacia;' : ' attribute vec2 aFalta; varying float vBaixo;'}`,
      // vBaixo: no relevo afundado a água chega rente ao chão desenhado e alcança o nível do rio 2,5 m depois
      // de longe o chão é desenhado com menos pontos: a água ganha até 1,5 m para ele não furar a superfície
      vPos: `vFlu = aFlu; ${bac ? 'vec2 sB = texelFetch(uBacia, ivec2(aBac.x + .5, 0), 0).rg; float hB = max(sB.r, min(aBac.y + .3, uCheia)); vBac = vec2(hB - aBac.y, sB.g - aBac.z); transformed.y += hB;' : 'vBaixo = aFalta.x * (1. - smoothstep(0., 2.5, uCheia - aFalta.y)); transformed.y += uCheia - vBaixo;'} transformed.y += 1.5 * smoothstep(900., 2600., distance(transformed, cameraPosition));`,
      fCab: `uniform float uCheia, uAnda; uniform highp sampler2D uSobe; varying vec2 vFlu; float gBeira;${bac ? ' varying vec2 vBac;' : ' varying float vBaixo;'}`,
      // gBeira: metros até a beira da água. raso: onde o ponto espera além do próprio chão (relevo afundado, baixada), a beira se mede pela espera, para não acabar em degrau
      fCor: `vec2 tS = texture2D(uSobe, (vec2(vWP.x, -vWP.z) + ${R + 4}.) / ${N * 8}.).rg; float fundo = ${bac ? 'vBac.x' : 'uCheia - vBaixo - tS.g'}, pxM = length(fwidth(vWP.xz)), raso = ${bac ? 'fundo' : 'min(fundo, tS.r > tS.g + .1 ? uCheia - tS.r : fundo)'}; gBeira = raso / max(fwidth(raso) / max(pxM, 1e-4), .004); ${bac ? 'gBeira = min(gBeira, vBac.y);' : ''}
        if (fundo < .4) fundo -= .05 * ru2(vWP.xz * .4) * (1. - 2.5 * fundo);      // desfaz a reta da grade na beira
        vec2 borda = abs(vWP.xz); float ate = ${R}. - max(borda.x, borda.y) + 140. * (ru2(vWP.xz * .009) - .5);      // some aos poucos antes da borda do mapa, em vez de acabar em linha reta
        if (fundo <= 0. || ${bac ? 'vBac.y <= 0. || tS.r < uCheia' : 'tS.r >= uCheia'}) discard; diffuseColor.a = smoothstep(0., .22, min(fundo, raso)) * (mix(.86, .97, smoothstep(.2, 1.6, fundo)) + .03 * smoothstep(1.2, 3., fundo)) * smoothstep(70., 320., ate)${bac ? ' * smoothstep(0., 5., vBac.y)' : ''};`,
      fLuz: `
        vec3 V = cameraPosition - vWP; float dCam = length(V); V /= dCam; float am = .04 * exp(-dCam / 420.) + .003 * exp(-dCam / 2500.);${LONGE < 1500 ? ` am *= 1. - smoothstep(${LONGE * .6}., ${LONGE}., dCam);` : ''}
        vec2 p = vWP.xz; float e = .35;
        #define ONDA(q) (ru2((q) * .55 + uTempo * vec2(.35, .2)) + .5 * ru2((q) * 1.7 - uTempo * vec2(.3, .5)))
        vec3 nA = vec3(0., 1., 0.); if (dCam < ${LONGE}.) { float o0 = ONDA(p); nA = normalize(vec3((o0 - ONDA(p + vec2(e, 0.))) * am / e * 6., 1., (o0 - ONDA(p + vec2(0., e))) * am / e * 6.)); }
        vec3 Rf = reflect(-V, nA); Rf.y = abs(Rf.y); float fr = .025 + .975 * pow(1. - max(dot(V, nA), 0.), 5.); fr = mix(fr, 1., .5 * uNoite);      // de noite o que se vê da água é o céu nela
        vec3 lama = vec3(.209, .162, .079) * (.9 + .2 * ru2(p * .021 + 3.)) * (1. - .97 * uNoite) + vec3(.004, .009, .024) * uNoite;
        float perto = 1. - smoothstep(100., 380., dCam);      // correnteza: manchas que descem com o rio, em duas camadas que se revezam
        if (perto > 0.) { float f1 = fract(uTempo * .11), f2 = fract(f1 + .5), c = mix(ru2((p - vFlu * f1 * 20.) * .16), ru2((p - vFlu * f2 * 20.) * .16 + 40.), abs(1. - 2. * f1)); lama *= 1. + perto * (.36 * (c - .5) + .2 * smoothstep(.7, .9, c)); }
        // beira que avança: uma linha estreita de espuma suja
        float larga = max(1.5, 1.6 * pxM), beira = uAnda * smoothstep(0., .3 * larga, gBeira) * (1. - smoothstep(.5 * larga, larga, gBeira)) * (1. - smoothstep(500., 1600., dCam)); if (beira > .01) beira *= .35 + .65 * ru2(p * 1.1 + uTempo * .4);
        outgoingLight = mix(lama, pow(ceu(Rf), vec3(2.2)), clamp(fr, 0., .85)) + vec3(1., .9, .7) * pow(max(dot(Rf, SOL), 0.), 260.) * .9 * (1. - uNoite);
        outgoingLight = mix(outgoingLight, vec3(.5, .43, .31) * (1. - .93 * uNoite), .55 * beira);` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1.5; o.visible = false; o.matrixAutoUpdate = false; cena.add(o); return o;
  }
  function poe(h) { nivel = h > SECO ? h : 0; uEnchente.uCheia.value = nivel; if (malha) malha.visible = baixada.visible = nivel > 0; }
  /** as bacias enchem (ou esvaziam) no tempo delas, de 3 a 12 s; sem dt, na hora. Devolve se alguma ainda anda */
  function enche(dt) {
    let anda = false, mudou = false;
    for (let n = 0; n < cheia.length; n++) {
      const quer = nivel > passa[n] ? 1 : 0, a = cheia[n]; if (a !== quer) { const p = dt === undefined ? 1 : dt / Math.min(12, Math.max(3, longe[n] / 60)); cheia[n] = quer ? Math.min(1, a + p) : Math.max(0, a - p); if (cheia[n] !== quer) anda = true; }
      const f = cheia[n], k = Math.min(1, Math.max(0, (f - .15) / .85)), s = fundo[n] + (Math.max(nivel, fundo[n]) - fundo[n]) * k * k * (3 - 2 * k), w = f >= 1 ? 1e6 : f * 1.7 * (longe[n] + 10); if (estado[2 * n] !== s || estado[2 * n + 1] !== w) { estado[2 * n] = s; estado[2 * n + 1] = w; mudou = true; }
    }
    if (mudou) uEnchente.uBacia.value.needsUpdate = true; return anda;
  }
  function quemAnda() {      // zonas entram e saem: procura de tempo em tempo, só com água
    const nao = new Set(); for (const g of fora) g?.traverse(o => nao.add(o));
    cena.traverse(o => { const m = o.material; if (!o.isMesh || Array.isArray(m) || o.userData.olhada || nao.has(o)) return; const k = m.customProgramCacheKey().split('|')[0], ja = m.userData.enchente;
      if (ANDA[k]) { if (ja) return; if (k !== 'drone' || !m.polygonOffset) veste(m, ANDA[k]); } else if (o.isInstancedMesh && m.isMeshLambertMaterial && m.vertexColors) { if (!ja) veste(m, 2); }
      else if (k === 'marco' || k === 'rua3d') {      // prédio, com ou sem figura na mesma malha: cada malha se olha uma vez, e o material é de várias
        o.userData.olhada = 1; const l = figuras(o.geometry); if (!l.length) return; let p = m.userData.pes; if (!p) { p = m.userData.pes = Array.from({ length: 12 }, () => new THREE.Vector2(1e6, 0)); veste(m, 2, p); } for (const q of l) p.find(v => v.x === 1e6)?.copy(q); } });
  }
  return {
    /** devolve a memória (só com o rio normal); o próximo `carrega` traz tudo de volta */
    solta() { if (nivel || !malha) return; for (const o of [malha, baixada]) { cena.remove(o); o.geometry.dispose(); o.material.dispose(); } for (const k of ['uSobe', 'uPerfil', 'uBacia']) { uEnchente[k].value.dispose(); uEnchente[k].value = null; } malha = baixada = sup = meio = bacia = passo8 = falta8 = cheia = estado = carga = null; alvo = 0; parado = true; },
    carrega: () => carga ||= Promise.all([binario('enchente.bin'), baixa('dados/enchentes.json').then(b => b.text())]).then(([b, j]) => { dados = JSON.parse(j); monta(b); return dados; }).catch(e => { carga = null; throw e; }),
    /** leva a água até o nível h da régua (0 = rio normal). Sem `seg`, no passo de quem assiste, em 1x: com `real` ([hora, nível, ...] lidos na ANA) segue a subida daquele ano, de 7 m ao pico, em 45 a 60 s (85 s se durou dias);
        sem ela, sobe por igual em uns 50 s e desce na metade. Com `seg`, em tantos segundos; 0 = na hora */
    vai(h, seg, real) {
      if (!malha) return; alvo = h; pausa = false; parado = false; curva = null; const falta = Math.abs(Math.max(h, SECO) - (nivel || SECO)), desce = h < nivel; pressa = seg === undefined ? 0 : 8; veloc = seg ? falta / seg : Math.max(.3, Math.max(h, nivel) - 7) / (desce ? 22 : 44);
      if (seg === 0) { poe(h); enche(); parado = true; uEnchente.uAnda.value = 0; }
      if (seg !== undefined || !real || desce) return;
      const n = real.length, k = (h - 7) / (real[n - 1] - 7); curva = Float32Array.from(real, (v, i) => i % 2 ? 7 + (v - 7) * k : v); const dias = curva[n - 2]; porHora = dias / (dias > 100 ? 82 : Math.min(53, 42 + (dias - 32) * .45)); hora = 0;      // o ritmo é o da ANA; o pico, o oficial
      for (let i = 0; i < n; i += 2) if (curva[i + 1] >= nivel) { hora = curva[i]; break; }      // com água de outro ano já alta, entra na curva na altura em que ela está
    },
    passo(dt) {
      if (nivel && (espera -= dt) <= 0) { espera = .5; quemAnda(); } if (!malha) return; const u = uEnchente.uAnda; u.value = Math.min(1, Math.max(0, u.value + (parado || pausa ? -dt : dt) / 1.5)); if (parado || pausa) return;
      const de = nivel || SECO, fim = Math.max(alvo, SECO), falta = fim - de; let h;
      if (curva && (hora > 0 || de >= curva[1] - .001) && de !== alvo) {
        hora += dt * ritmo * porHora; const n = curva.length; let i = 2; while (i < n - 2 && curva[i] < hora) i += 2; h = hora >= curva[n - 2] ? alvo : curva[i - 1] + (curva[i + 1] - curva[i - 1]) * Math.max(0, (hora - curva[i - 2]) / (curva[i] - curva[i - 2]));
      } else { const ate = curva && de < curva[1] ? curva[1] : fim, passo = dt * (pressa ? 1 : ritmo) * (pressa ? veloc : de < 6.8 ? 1.8 : veloc * (curva ? 2 : Math.min(1, .15 + Math.abs(falta) / .4))); h = Math.abs(ate - de) <= passo + 1e-4 ? (ate === fim ? alvo : ate) : de + Math.sign(falta) * passo; }
      poe(h); const anda = enche(nivel ? dt * (pressa || ritmo) : undefined); parado = h === alvo && !anda;
    },
    /** [horas passadas desde os 7 m, horas até o pico] da subida real que está na tela, ou null */
    get horas() { return curva ? [Math.min(Math.round(hora), Math.round(curva[curva.length - 2])), Math.round(curva[curva.length - 2])] : null; },
    /** altura da água em (x, y), ou -Infinity no seco */
    agua(x, y) {
      if (!nivel) return -Infinity; const a = Math.min(1299.999, Math.max(0, (x + R) / 8)), b = Math.min(1299.999, Math.max(0, (y + R) / 8)), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * N + i, mede = c => (inteiro(meio[2 * k + c]) * (1 - f) + inteiro(meio[2 * k + 2 + c]) * f) * (1 - g) + (inteiro(meio[2 * (k + N) + c]) * (1 - f) + inteiro(meio[2 * (k + N) + 2 + c]) * f) * g;
      if (mede(0) < nivel) { const af = falta8[k] || falta8[k + 1] || falta8[k + N] || falta8[k + N + 1] ? ((falta8[k] * (1 - f) + falta8[k + 1] * f) * (1 - g) + (falta8[k + N] * (1 - f) + falta8[k + N + 1] * f) * g) * .05 : 0, s = Math.min(1, Math.max(0, (nivel - mede(1) - af) / 2.5)); return supEm(x, y) + nivel - af * (1 - s * s * (3 - 2 * s)); } let h = -Infinity; const d = mede(1);
      for (const q of [k, k + 1, k + N, k + N + 1]) { const n = bacia[q] - 1; if (n < 0 || estado[2 * n + 1] <= passo8[q] / 255 * longe[n]) continue; const s = Math.max(estado[2 * n], Math.min(d + .3, nivel)); if (s > d) h = Math.max(h, supEm(x, y) + s); }
      return h;
    },
    pausa(v) { pausa = v; }, get pausada() { return pausa; }, get ritmo() { return ritmo; }, set ritmo(v) { ritmo = v; }, get andando() { return !parado; },
    get nivel() { return nivel; }, get alvo() { return alvo; }, get dados() { return dados; }, get malha() { return malha; }, get baixada() { return baixada; }, get bacias() { return { passa, longe, cheia }; },
  };
}

// ---------- botão e painel ----------
const CSS = `
#painelCheia{position:fixed;z-index:2;top:70px;right:14px;width:440px;max-height:calc(100vh - 262px);overflow-y:auto;overscroll-behavior:contain;padding:9px 14px;background:rgba(16,24,30,.9);border-radius:12px;line-height:1.25}
#painelCheia .topo{display:flex;align-items:center;gap:10px;margin:0;font-size:18px;font-weight:700}#painelCheia .topo span{flex:1}#painelCheia .topo button{padding:0 12px;background:rgba(255,255,255,.14)}
#painelCheia .sobre{margin:2px 0 8px;font-size:14px}
#anosCheia{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#anosCheia button{padding:4px 8px;text-align:left;line-height:1.15;font-size:13px;background:rgba(255,255,255,.14)}#anosCheia button:hover{background:rgba(255,255,255,.26)}#anosCheia button[aria-pressed=true]{background:var(--laranja)}#anosCheia b{display:block;font-size:16px;font-variant-numeric:tabular-nums}#anosCheia .normal{font-size:15px}
#mandoCheia{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#mandoCheia button{flex:auto;min-width:44px;min-height:40px;padding:0 8px;font-size:14px;background:rgba(255,255,255,.14)}#mandoCheia button:hover{background:rgba(255,255,255,.26)}#mandoCheia [hidden]{display:none}
#painelCheia label{display:flex;align-items:center;gap:10px;font-size:14px}#painelCheia input{flex:1;min-width:0;height:36px;margin:0;accent-color:var(--laranja);cursor:pointer;touch-action:pan-y}
#painelCheia small{display:block;font-size:13px;line-height:1.3}#painelCheia .fonte{margin-top:5px;opacity:.85}#painelCheia a{color:inherit}
#painelCheia:focus{outline:0}#painelCheia .voz{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#painelCheia.so-aviso{padding:8px 12px;pointer-events:none}#painelCheia.so-aviso :is(.topo button,#anosCheia,#mandoCheia,label,.fonte){display:none}#painelCheia.so-aviso .topo{font-size:16px}#painelCheia.so-aviso .sobre{margin:0 0 2px}
@media(pointer:coarse){#lugares #cheiaBt{position:fixed;top:168px;right:14px;width:92px;padding:0;font-size:15px}#lugares .lista.aberta~.fim #cheiaBt{visibility:hidden}      /* a lista de lugares abre por baixo dele */
#painelCheia{left:14px;right:114px;top:68px;width:auto;max-height:calc(100vh - 212px);padding:8px 10px}#mandoCheia button{font-size:13px}#painelCheia input{height:38px}#painelCheia .topo{font-size:16px}#painelCheia .topo button{min-height:36px}#painelCheia .sobre{font-size:13px;margin:2px 0 6px}
#anosCheia{display:flex;overflow-x:auto;touch-action:pan-x;overscroll-behavior:contain;padding-bottom:4px;margin-right:-10px}#anosCheia button{flex:none;white-space:nowrap;font-size:13px}#anosCheia .normal{text-align:left;font-size:14px}#painelCheia small{font-size:12px}
.comCheia #mudoV{top:calc(76px + var(--altoCheia,0px))}}
@media(pointer:coarse) and (max-width:380px){#lugares,#lugares .fim{gap:6px}#lugares #abre,#lugares .fim button{min-width:0;padding:0 9px}#painelCheia .topo{font-size:15px;gap:6px}.comCheia #coco,.comCheia #jato{width:94px;min-width:0;padding:0}#painelCheia .topo button{padding:0 9px}}      /* sem isto a barra de cima quebrava em duas e cobria o mapa */
@media(pointer:coarse) and (max-height:480px){#lugares #cheiaBt{top:68px;right:114px}#painelCheia{left:154px;right:214px;max-height:calc(100vh - 124px)}#painelCheia:not([hidden]){display:flex!important;flex-direction:column}#painelCheia>*{flex:none}#painelCheia :is(.topo,.sobre){order:-2}#painelCheia .sobre{margin:0 0 2px}#painelCheia .nota{order:-1;font-size:11.5px;line-height:1.2;margin-bottom:5px}#anosCheia{padding:0}#mandoCheia{flex-wrap:nowrap;overflow-x:auto;touch-action:pan-x;overscroll-behavior:contain;margin:5px -10px 0 0}#mandoCheia button{flex:1 0 auto;padding:0 7px;white-space:nowrap}.comCheia #coco,.comCheia #jato{right:108px;top:115px;bottom:auto;width:100px;min-width:0;min-height:44px;padding:0}#painelCheia input{height:32px}.comCheia #mudoV{top:70px}}`;
const metros = v => v.toFixed(2).replace('.', ',') + ' m';
export function painelEnchente(E, doAlto) {
  const bt = document.getElementById('cheiaBt'), cria = (tag, pai, texto = '', classe = '') => { const e = document.createElement(tag); e.textContent = texto; if (classe) e.className = classe; pai.append(e); return e; };
  cria('style', document.head, CSS); let caixa, nivel, barra, anos, linha, voz, falou = 0, disse = '', pausa, ritmo, fim, baixar, aberto = false, escolhido = null, visto = '';
  const largura = () => { if (caixa) document.body.style.setProperty('--altoCheia', caixa.hidden ? '0px' : caixa.offsetHeight + 'px'); };
  function monta(d) {
    caixa = cria('section', document.body, '', 'hud'); caixa.id = 'painelCheia'; caixa.setAttribute('aria-label', 'Enchente'); caixa.tabIndex = -1; caixa.style.display = 'block';
    const topo = cria('p', caixa, '', 'topo'); nivel = cria('span', topo, 'Rio normal'); const f = cria('button', topo, 'Fechar'); f.onclick = () => abre(false);
    linha = cria('p', caixa, '', 'sobre'); linha.append(cria('span', linha), cria('span', linha)); linha.lastChild.setAttribute('aria-hidden', true); voz = cria('span', caixa, '', 'voz'); voz.setAttribute('role', 'status'); anos = cria('div', caixa); anos.id = 'anosCheia';
    const n = cria('button', anos, 'Rio normal', 'normal'); n.onclick = () => vai(null, 0, 1.5); n.nivel = 0;
    for (const e of d.eventos) { const b = cria('button', anos); cria('b', b, metros(e.nivel)); b.append(e.data); b.data = e.data; b.curva = e.curva; b.onclick = () => vai(b, e.nivel); }
    const m = cria('div', caixa); m.id = 'mandoCheia'; pausa = cria('button', m, 'Pausar'); pausa.onclick = () => { E.pausa(!E.pausada); mostra(); }; ritmo = cria('button', m, '1x'); ritmo.onclick = () => { E.ritmo = E.ritmo === 4 ? 1 : E.ritmo * 2; mostra(); };
    fim = cria('button', m); fim.onclick = () => vai(escolhido, E.alvo, 1.5); baixar = cria('button', m, 'Baixar a água'); baixar.onclick = () => vai(null, 0); cria('button', m, 'Ver do alto').onclick = doAlto;
    const l = cria('label', caixa, 'Nível'); barra = cria('input', l); Object.assign(barra, { type: 'range', min: d.minimo, max: d.maximo, step: .05, value: d.minimo }); barra.setAttribute('aria-label', 'Nível do rio na régua, em metros');
    barra.oninput = () => vai(null, +barra.value, .5); barra.addEventListener('keydown', e => { if (/^(Arrow|Home|End|Page)/.test(e.key)) e.stopPropagation(); });      // as setas são da barra; o resto continua do voo
    cria('small', caixa, 'Simulação ilustrativa, relevo de 2012: contorno e altura das pontes aproximados. Não use para decidir risco. Defesa Civil: 199.', 'nota');
    const s = cria('small', caixa, 'Níveis: ', 'fonte'), a = cria('a', s, 'Defesa Civil de Rio do Sul'); a.href = d.link; a.target = '_blank'; a.rel = 'noopener';
  }
  function vai(b, h, seg) { escolhido = b; E.vai(h, seg, b?.curva); mostra(); }
  function mostra() {
    const h = E.nivel, ligada = !!(E.alvo || h), anda = E.andando, desce = E.alvo < h, txt = `${h.toFixed(2)} ${E.alvo} ${anda} ${E.pausada} ${E.ritmo} ${escolhido?.data}`; if (txt === visto) return; visto = txt;
    nivel.textContent = ligada ? `Rio a ${metros(h || E.dados.minimo)} na régua` : 'Rio normal'; if (document.activeElement !== barra || E.alvo !== +barra.value) barra.value = h; 
    barra.setAttribute('aria-valuetext', document.activeElement === barra ? metros(+barra.value) + ' na régua' : ligada ? metros(h) + ' na régua' : 'rio normal');
    const diz = !ligada ? 'A cidade de hoje com o rio no nível de cada ano.' : anda ? (E.horas ? `Subida real, ${E.pausada ? 'pausada' : 'acelerada'}` : `${desce ? 'Descida' : 'Subida'} ${E.pausada ? 'pausada' : 'acelerada'}. Ritmo ilustrativo`) : `A cidade de hoje com o rio ${escolhido ? 'no nível de ' + escolhido.data : 'neste nível'}.`; const [l1, l2] = linha.children, hs = anda && E.horas; if (l1.textContent !== diz) l1.textContent = diz;
    if (diz !== disse || anda && performance.now() - falou > 12000) { disse = diz; falou = performance.now(); voz.textContent = ligada ? `${nivel.textContent}. ${diz}` : diz; }      // leitor de tela: quando muda o estado e, com a água andando, a cada 12 s
    l2.textContent = hs ? `: ${hs[0]} h de ${hs[1]} h` : '';
    pausa.hidden = fim.hidden = ritmo.hidden = !anda; baixar.hidden = !ligada || !E.alvo; pausa.textContent = E.pausada ? 'Continuar' : 'Pausar'; ritmo.textContent = E.ritmo + 'x'; ritmo.setAttribute('aria-label', `Velocidade ${E.ritmo}x, tocar para mudar`); fim.textContent = desce ? 'Ir ao fim' : 'Ir ao pico';
    for (const b of anos.children) b.setAttribute('aria-pressed', b.nivel === 0 ? !E.alvo : b === escolhido);
    estado();
  }
  function estado() { const ligada = !!(E.alvo || E.nivel); caixa.hidden = !aberto && !ligada; caixa.classList.toggle('so-aviso', !aberto); bt.setAttribute('aria-pressed', ligada); bt.setAttribute('aria-expanded', aberto); document.body.classList.toggle('comCheia', !caixa.hidden); largura(); if (!aberto && !ligada) { E.solta(); } }
  async function abre(sim) {
    if (sim) { bt.disabled = true; try { const d = await E.carrega(); if (!caixa) monta(d); } catch { bt.textContent = 'Sem dados'; setTimeout(() => { bt.textContent = 'Enchente'; }, 2500); return; } finally { bt.disabled = false; } }
    const dentro = caixa.contains(document.activeElement); aberto = sim; visto = ''; mostra(); estado(); if (sim) caixa.focus({ preventScroll: true }); else if (dentro) bt.focus({ preventScroll: true });
  }
  bt.onclick = () => abre(!aberto); addEventListener('resize', largura); addEventListener('keydown', e => { if (e.key === 'Escape' && aberto && !document.querySelector('dialog[open]')) abre(false); });
  return { passo() { if (caixa && !caixa.hidden && (E.nivel || E.andando || !visto.startsWith('0.00 0 false'))) mostra(); }, abre, vai };
}

