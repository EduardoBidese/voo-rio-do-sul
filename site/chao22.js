// Chão com a ortofoto de 2022 da Prefeitura (dados de _scripts/orto2022.py em fotos22/) onde ela existe; no resto, a de 2012.
// Os quadrantes e a base de fotos22/ substituem os de fotos/; perto da câmera entra ainda um nível de 0,25 m/px: azulejos de 64 m
// copiados para uma textura só, de tamanho fixo, que se repete sobre a cidade (o azulejo i,j vai sempre para a casa i mod n, j mod n).
// Casa vazia tem alfa zero (cor premultiplicada). ?chao=2012 volta ao chão antigo.
import * as THREE from './vendor/three.min.js';

const R = 5200, T = 64, PX = 256;
export const antigo = new URLSearchParams(location.search).get('chao') === '2012';
// uDetJ: centro da janela (x, z do three) e onde o detalhe começa e acaba de sumir; fora da janela as casas têm azulejos de outro lugar
export const uniforms = { uDet: { value: null }, uDetJ: { value: new THREE.Vector4(0, 0, -2, -1) } };
export const GLSL = casas => `
uniform sampler2D uDet; uniform vec4 uDetJ; float gDet = 0.;
vec3 comDetalhe(vec3 c, vec2 p){
  float k = 1. - smoothstep(uDetJ.z, uDetJ.w, max(abs(p.x - uDetJ.x), abs(p.y - uDetJ.y)));
  vec4 d = texture2D(uDet, (p + ${R}.) / ${casas * T}.) * k; gDet = d.a; return c * (1. - d.a) + d.rgb;
}`;

export function criaChao22({ render, bitmap, toque, aniso }) {
  const casas = toque ? 4 : 8, lado = casas * PX, meia = casas * T / 2, longe = meia - T / 2;      // 256 m no toque, 512 m no computador
  const vazia = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
  uniforms.uDet.value = vazia();
  let tex = null, indice = null, zero = null, voando = 0, forca = 0;
  const casa = new Array(casas * casas).fill(null), quer = new Array(casas * casas).fill(null), prontos = [], lugar = new THREE.Vector2(), J = uniforms.uDetJ.value;

  async function carrega() {
    if (antigo) return { quadra: () => false, base: false };
    try { indice = await (await fetch('fotos22/indice.json')).json(); } catch { return { quadra: () => false, base: false }; }
    const q = new Set(indice.q); return { quadra: n => q.has(n), base: true };
  }
  function prepara() {
    tex = new THREE.DataTexture(new Uint8Array(lado * lado * 4), lado, lado); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = aniso; tex.needsUpdate = true; render.initTexture(tex); tex.image.data = null;   // já está na placa
    zero = new THREE.DataTexture(new Uint8Array(PX * PX * 4), PX, PX); zero.colorSpace = THREE.SRGBColorSpace; uniforms.uDet.value = tex;
  }
  const existe = (i, j) => i >= 0 && j >= 0 && j < indice.t.length && indice.t[j][i] === '1';
  async function baixa(a) {
    voando++;
    try { const img = await bitmap(`fotos22/d/${a.i}_${a.j}.webp`); if (quer[a.k] === a) prontos.push({ a, img }); else img.close?.(); }
    catch { a.falhou = (a.falhou || 0) + 1; a.pedido = false; }
    voando--;
  }
  const copia = (t, k) => render.copyTextureToTexture(t, tex, null, lugar.set(k % casas * PX, (k / casas | 0) * PX));
  // x, z: posição da câmera no three; fx, fz: para onde ela olha; h: altura sobre o chão
  function passo(x, z, fx, fz, h, dt) {
    if (!indice) return;
    if (h > 220) { forca = 0; J.z = -2; J.w = -1; return; }
    if (!tex) prepara();
    const adiante = Math.min(longe * .7, 25 + h), px = x + fx * adiante, pz = z + fz * adiante, ci = Math.round((px + R) / T), cj = Math.round((pz + R) / T);
    const fila = [];
    for (let j = cj - casas / 2; j < cj + casas / 2; j++) for (let i = ci - casas / 2; i < ci + casas / 2; i++) {
      const k = ((j % casas + casas) % casas) * casas + ((i % casas + casas) % casas);
      let a = quer[k];
      if (!a || a.i !== i || a.j !== j) { a = quer[k] = { i, j, k, tem: existe(i, j), pedido: false }; }
      if (casa[k] && casa[k].i === i && casa[k].j === j) a.pedido = true;      // voltou antes de ser limpa: já está lá
      if (a.tem && !a.pedido && !(a.falhou > 2)) fila.push([Math.hypot(-R + (i + .5) * T - px, -R + (j + .5) * T - pz), a]);
    }
    fila.sort((a, b) => a[0] - b[0]); for (const [, a] of fila) { if (voando + prontos.length >= 6) break; a.pedido = true; baixa(a); }
    // no máximo uma cópia por quadro (azulejo ou limpeza). Casa suja = ainda mostra o azulejo de outro lugar; o detalhe encolhe até
    // antes da suja mais próxima, e por isso a limpeza pode esperar a vez dela. Ordem: suja à vista, azulejo pronto, limpeza de sobra.
    while (prontos.length && quer[prontos[0].a.k] !== prontos[0].a) prontos.shift().img.close?.();
    const sujas = [];
    for (let k = 0; k < quer.length; k++) {
      const c = casa[k], a = quer[k];
      if (c && (c.i !== a.i || c.j !== a.j)) sujas.push([Math.max(Math.abs(-R + (a.i + .5) * T - px), Math.abs(-R + (a.j + .5) * T - pz)) - T / 2, k]);
    }
    sujas.sort((a, b) => a[0] - b[0]);
    let p = -1, limpa = null;
    if (sujas.length && sujas[0][0] < longe) { p = prontos.findIndex(o => o.a === quer[sujas[0][1]]); if (p < 0) limpa = sujas[0]; }
    else if (prontos.length) p = 0;
    else limpa = sujas.find(([, k]) => !quer[k].tem || quer[k].falhou > 2) || null;
    if (limpa) { const k = limpa[1]; copia(zero, k); casa[k] = null; sujas.splice(sujas.indexOf(limpa), 1); }
    else if (p >= 0) {
      const [{ a, img }] = prontos.splice(p, 1), t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      copia(t, a.k); t.dispose(); img.close?.(); casa[a.k] = a;
      const s = sujas.findIndex(o => o[1] === a.k); if (s >= 0) sujas.splice(s, 1);
    }
    forca = Math.min(1, forca + dt * 1.5); const alto = Math.max(0, Math.min(1, (220 - h) / 60)), r1 = Math.min(longe * forca * alto, sujas.length ? sujas[0][0] : longe);
    J.x = px; J.y = pz; if (r1 > 1) { J.z = r1 * .65; J.w = r1; } else { J.z = -2; J.w = -1; }
  }
  return { carrega, passo, casas, estado: () => ({ vivos: casa.filter((c, k) => c && c.i === quer[k].i && c.j === quer[k].j).length, voando, prontos: prontos.length }) };
}
