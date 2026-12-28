// Fachada e árvore dos prédios genéricos para as zonas usarem. Chegam prontas nas ferramentas de montaX (k):
//   k.parede(anel, z0, altura, { andares, estilo, terreo, tom, cor, faces, vizinhos, piso, semente, real })  ->  { rgb, tom, estilo, piso, fh }
//   k.arvore(x, y, { altura, raio, cor, leve, z, sobe })   cipreste: true = copa estreita que afina para cima; leve: true = copa de poucas folhas; 'mata' = idem sem tronco (mata, moitas); z = cota da base; tom escurece a cor vinda de pintura chapada
//   k.acaba()  no fim de montaX: põe na cena uma malha de paredes e uma de árvores (sem chamar k.troca)
// O sombreador, o atlas e a copa são os de app.js (defineFachadas); aqui só se montam os atributos. Cada malha ganha um material
// próprio (o programa é o mesmo, já compilado), para zonas.js poder soltá-lo sem mexer nos genéricos; as texturas são do app.js.
import * as THREE from './vendor/three.min.js';

let FAB = null, PAL = [[.84, .82, .76], [.80, .72, .56], [.82, .82, .80], [.78, .70, .56], [.64, .68, .70], [.88, .86, .82], [.70, .50, .40], [.80, .76, .60], [.66, .71, .62], [.82, .75, .66], [.86, .86, .88], [.70, .62, .53]];
/** app.js: { pal, parede: () => material, copa: () => ({ mat, prof, perto, leve, mata }) } (geometrias { p, n, u }). Sem isso (node, zonas.mjs) vão materiais lisos */
export function defineFachadas(f) { FAB = f; PAL = f.pal || PAL; }
/** o material das paredes de k.parede, para as versões leves das zonas (zonas.js) */
export const materialParede = () => FAB.parede();

// o mesmo tom do sombreador: PAL[tom % 12] * (.86 + .28 * fract(tom * .0913)), a conta em linear
const rgbDoTom = tom => { const f = Math.pow(.86 + .28 * (tom * .0913 % 1), 1 / 2.2); return PAL[tom % 12].map(v => Math.min(255, v * f * 255)); };
const maisPerto = cor => { let m = 0, d = 1e18; for (let t = 0; t < 256; t++) { const c = rgbDoTom(t), q = (c[0] - cor[0]) ** 2 + (c[1] - cor[1]) ** 2 + (c[2] - cor[2]) ** 2; if (q < d) { d = q; m = t; } } return m; };
const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };

/** o chão nas duas pontas da parede a-b (normal nx, ny), em 1/32 de andar a partir do 1º piso: a reta que melhor segue o terreno. Vai no 4º byte da normal */
export function soloNaFace(chao, a, b, nx, ny, piso, fh) {
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.min(12, Math.max(2, Math.ceil(Math.hypot(dx, dy) / 8))); let s0 = 0, s1 = 0, tt = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, z = chao(a[0] + dx * t + nx * .3, a[1] + dy * t + ny * .3); s0 += z; s1 += z * (t - .5); tt += (t - .5) ** 2; }
  const m = s0 / (n + 1), q = s1 / tt / 2, v = z => Math.max(-128, Math.min(127, Math.round((z - piso) / fh * 32)));
  return [v(m - q), v(m + q)];
}
/** loja em cima de embasamento: verdadeiro se a vitrine sairia no ar ou enterrada. O sombreador (app.js) já escolhe os vãos com loja; aqui, a mais de 0,55 m do chão na maioria deles.
 *  Só vale na face com o meio a mais de 0,7 m do piso; no prédio olhado um a um (emb) isso basta */
function lojaSolta(sa, sb, nb, hf) {
  let tem = 0, bom = 0; for (let i = 0; i < nb; i++) { const s = (sa + (sb - sa) * (i + .5) / nb) / 32; if (s < -.24 || s >= .32) continue; tem++; if (Math.abs(s * hf) <= .55) bom++; }
  return tem > 0 && bom * 2 < tem;
}
/** normal e chão no mesmo vetor de 4 bytes: sem memória a mais */
export function normalESolo(g, N) { const v = new THREE.InterleavedBuffer(new Int8Array(N), 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(v, 3, 0, true)); g.setAttribute('aSolo', new THREE.InterleavedBufferAttribute(v, 1, 3, false)); }

/** casa de zona em encosta: os andares são os declarados, contados do beiral para baixo, e o que sobra até o chão é embasamento (o mesmo dos genéricos: app.js).
 *  p: o prédio da zona ({ r, base, topo, alt, nf, mc, nome }), já com base (o piso real) e topo. Devolve { nf, fh, piso } ou null (nada muda):
 *  terreno plano (menos de 1,2 m do piso ao chão mais baixo), 12 m ou mais, prédio com letreiro, e o que a zona marcou à mão: loja ('L'), barranco ('Z'), hospital ('H') e escola ('E'). p.emb: olhada uma a uma, vale mesmo assim.
 *  fh: o andar que a zona pediu (a casa térrea fica com os 2,6 m dela); alto: galpão, um pavimento só */
export function embasada(p, chao, fh = 0, alto = false) {
  const H = p.topo - p.base; if (!p.emb && (p.nome >= 0 || !(H < 12) || /[EHLZ]/.test(p.mc || ''))) return null;
  if (p.baixo === undefined) {
    const r = p.r, m = r.length, s = r.reduce((t, a, i) => { const b = r[(i + 1) % m]; return t + a[0] * b[1] - a[1] * b[0]; }, 0) < 0 ? -.3 : .3; p.baixo = 1e9;
    r.forEach((a, i) => { const b = r[(i + 1) % m], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = Math.max(2, Math.ceil(l / 2)); for (let k = 0; k <= n; k++) p.baixo = Math.min(p.baixo, chao(a[0] + dx * k / n + dy / l * s, a[1] + dy * k / n - dx / l * s)); });
  }
  if (p.base - p.baixo < 1.2) return null;
  const A = Math.min(H, Math.max(2.4, p.alt ?? H)); let nf = Math.max(1, p.nf || 1);
  if (alto) { nf = Math.max(1, Math.round(A / (fh || A))); if (A / nf > 5) nf = Math.round(A / 4.3); } else if (A / nf > 3.8) nf = Math.round(A / 3.2); else if (A / nf < 2.3) nf = Math.max(1, Math.round(A / 2.8));
  const h = nf === 1 && !alto && fh && fh < A ? fh : A / nf;
  return { nf, fh: h, piso: p.topo - nf * h };
}

export function ferramentasFachada(cena, chao) {
  let P, N, U, I, X, ARV;
  const zera = () => { P = []; N = []; U = []; I = []; X = []; ARV = { perto: [], leve: [], mata: [] }; };
  zera();

  /** paredes de um contorno (sem tampa: o telhado é da zona), de z0 a z0 + altura; piso = cota do 1º andar (abaixo dele, porão liso).
   *  faces(i, a, b) falso, ou vizinho a menos de ~1 m, deixa a parede lisa. vizinhos: anéis, ou { r: anel, topo: cota do alto da parede };
   *  com topo, só a parte encoberta fica lisa e os andares acima do vizinho ganham janela.
   *  terreno: true faz cada face contar os andares a partir do chão do seu lado (ladeira: sem porão liso alto nem janela enterrada). estilo: 0 e 2 casa, 1 prédio com sacada, 3 galpão.
   *  real: o prédio da zona; em encosta (embasada, acima) valem os andares dele e o resto vira embasamento, no lugar de andar a mais ou janela esticada. emb: 16 ou 48 direto */
  function parede(anel, z0, altura, op = {}) {
    let r = anel, area = 0; const m = r.length;
    for (let i = 0; i < m; i++) { const a = r[i], b = r[(i + 1) % m]; area += a[0] * b[1] - a[1] * b[0]; }
    const virado = area < 0; area = Math.abs(area / 2);
    let s = ((op.semente ?? Math.round(r[0][0] * 13 + r[0][1] * 7)) * 7919 + 1) >>> 0;
    const rn = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 3; i++) rn();
    const zt = z0 + altura;
    let piso = op.piso;
    if (piso === undefined) { const h = r.map((a, i) => { const b = r[(i + 1) % m]; return chao((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }).sort((a, b) => a - b); piso = h[h.length >> 1]; }
    piso = Math.max(z0, Math.min(piso, zt - 2.4));
    const real = op.real && embasada(op.real, chao), embP = real ? 16 : op.emb | 0; let emb = embP; if (real) piso = op.piso === op.real.base ? piso : op.real.base; else if (embP) piso = op.piso;
    const util = zt - piso, andares = Math.max(1, Math.round(real && op.piso !== piso ? real.nf : real && util / op.andares > 5 ? util / 4.3 : op.andares ?? util / 3)), fh = util / andares;      // galpão alto em encosta: nada de janela de 5 m
    const estilo = op.estilo ?? (andares >= 4 ? 1 : area > 1100 && andares <= 3 ? 3 : [0, 0, 2, 2, 0][rn() * 5 | 0]);
    const terreo = op.terreo ? 8 : 0, tom = op.cor ? maisPerto(op.cor) : op.tom ?? (rn() * 256 | 0), bw = 2.9 + 1.5 * rn();
    let vao = rn() * 40 | 0;
    for (let i = 0; i < m; i++) {
      if (op.arestas && !op.arestas.includes(i)) continue;                    // só as arestas pedidas (uma face solta)
      const j = (i + 1) % m, a = r[virado ? j : i], b = r[virado ? i : j], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < .05) continue;
      const nx = dy / l, ny = -dx / l;
      let pf = piso, af = andares, hf = fh;                                   // 1º andar, andares e pé-direito desta face
      emb = embP; if (op.terreno && (!emb || op.real?.emb)) {
        const solo = [.25, .5, .75].map(t => chao(a[0] + dx * t + nx * .4, a[1] + dy * t + ny * .4)).sort((p, q) => p - q)[1], serve = p => p - solo < 1.2 && solo - p < .9; if (emb && solo - piso > .7) emb = 0;      // lado alto da ladeira (olhada): a loja fica no chão da calçada
        if (!emb && !serve(piso)) {
          const k = [1, 2, 3, 4, 5, -1, -2, -3, -4, -5].find(k => serve(piso - k * fh) && andares + k > 0);
          if (k) { pf = piso - k * fh; af = andares + k; } else { pf = Math.min(solo, zt); af = Math.max(1, Math.round((zt - pf) / (op.real?.emb ? 2.75 : 3))); hf = Math.max(.1, zt - pf) / af; }
        }
      }
      let zc = op.faces && !op.faces(i, anel[i], anel[j]) || zt - pf < 2 ? zt : pf > piso ? pf : z0;   // lisa de z0 a zc, com janelas de zc a zt
      if (zc < zt && op.vizinhos) {
        const alto = [.25, .5, .75].map(t => op.vizinhos.reduce((m, v) => { const c = v.r || v; return c !== anel && dentro(c, a[0] + dx * t + nx * .9, a[1] + dy * t + ny * .9) ? Math.max(m, v.topo ?? zt) : m; }, z0)).sort((p, q) => p - q)[1];
        if (alto > pf + .8) zc = Math.max(zc, Math.min(zt, pf + Math.ceil((alto - pf - .8) / hf) * hf)); if (zt - zc < 2) zc = zt;
      }
      if (op.lisaAte !== undefined) zc = Math.max(zc, Math.min(zt, op.lisaAte));   // lisa até aí, sem mexer na grade dos andares
      const nb = Math.max(1, Math.round(l / bw));
      if (emb && zc <= pf + .01) zc = l < 1.6 ? Math.max(z0, pf) : z0;            // o embasamento e as janelas vão no mesmo pano
      for (const [de, ate, lisa] of [[z0, zc, 1], [zc, zt, 0]]) {
        if (ate - de < .01) continue;
        const fina = l < 1.6 && !(emb && lisa), du = lisa && !emb || fina ? .02 : nb, n0 = P.length / 3, [sa, sb] = lisa && !emb || fina ? [0, 0] : soloNaFace(chao, a, b, nx, ny, pf, hf);
        const semLoja = emb && terreo && !lisa && Math.abs(chao((a[0] + b[0]) / 2 + nx * .3, (a[1] + b[1]) / 2 + ny * .3) - pf) > .7 && (op.real?.emb || lojaSolta(sa, sb, nb, hf)) ? 8 : 0;
        for (const [q, u, z] of [[a, vao, de], [b, vao + du, de], [b, vao + du, ate], [a, vao, ate]]) {
          P.push(q[0], z, -q[1]); N.push(nx * 127, 0, -ny * 127, q === a ? sa : sb); U.push(u, (z - pf) / hf); I.push(0, estilo | terreo - semLoja | emb | (emb && lisa ? 32 : 0), tom, lisa ? 0 : af);
        }
        X.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
      }
      vao += nb;
    }
    return { rgb: rgbDoTom(tom), tom, estilo, piso, fh };
  }

  /** árvore com folha (a mesma copa da cidade): altura total em m, raio da copa, cor [r, g, b] 0..255 */
  function arvore(x, y, { altura = 6, raio = 0, cor = [66, 92, 44], leve = false, z, sobe = 0, tom = 1, cipreste = false } = {}) { ARV[leve === 'mata' ? 'mata' : leve ? 'leve' : 'perto'].push([x, y, altura, cipreste ? -(raio || altura * .14) : raio, tom === 1 ? cor : cor.map(v => v * tom), (z ?? chao(x, y)) + sobe]); }

  function acaba() {
    if (X.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); normalESolo(g, N);
      g.setAttribute('aUV', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setAttribute('aInf', new THREE.BufferAttribute(new Uint8Array(I), 4));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(X), 1));
      const malha = new THREE.Mesh(g, FAB ? FAB.parede() : new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
      malha.castShadow = malha.receiveShadow = true; malha.matrixAutoUpdate = false; cena.add(malha);
    }
    for (const [tipo, lista] of Object.entries(ARV)) if (lista.length) {
      const c = FAB ? FAB.copa() : null, geo = c && c[tipo], n = lista.length, g = new THREE.InstancedBufferGeometry(), Pos = new Float32Array(n * 4), Cor = new Float32Array(n * 4), caixa = new THREE.Box3(), v = new THREE.Vector3();
      if (geo) { g.setAttribute('position', geo.p.clone()); g.setAttribute('normal', geo.n.clone()); g.setAttribute('aFol', geo.u.clone()); }
      else { g.setAttribute('position', new THREE.BufferAttribute(new Float32Array({ perto: 98, leve: 44, mata: 32 }[tipo] * 9), 3)); }   // sem app.js (zonas.mjs): os triângulos do celular
      lista.forEach(([x, y, h, raio, cor, z], i) => { Pos.set([x, z, -y, h], i * 4); Cor.set([cor[0] / 255, cor[1] / 255, cor[2] / 255, raio || h * .28], i * 4); caixa.expandByPoint(v.set(x, z, -y)); caixa.expandByPoint(v.set(x, z + h, -y)); });
      g.instanceCount = n; g.setAttribute('iPos', new THREE.InstancedBufferAttribute(Pos, 4)); g.setAttribute('iCor', new THREE.InstancedBufferAttribute(Cor, 4));
      caixa.expandByScalar(6); g.boundingSphere = caixa.getBoundingSphere(new THREE.Sphere()); g.boundingBox = caixa;
      const malha = new THREE.Mesh(g, c ? c.mat : new THREE.MeshLambertMaterial());
      if (c) malha.customDepthMaterial = c.prof;
      malha.castShadow = malha.receiveShadow = true; malha.matrixAutoUpdate = false; cena.add(malha);
    }
    zera();
  }
  return { parede, arvore, acaba };
}
