// Aberturas e terreno, num lugar só para todas as zonas.
// assenta(O, chao): roda no poe de cada obra (marcos.js). A janela ou vitrine que o chão cobre em mais de 20 cm sobe o peitoril até o terreno
// e fica mais baixa; se sobraria menos de 45 cm de vidro, sai. A porta enterrada ou no ar, sem degrau, vai para o nível do chão; a que não pode descer ganha escada,
// troca de vão ou vira janela (portas.js), e a que ia do chão da encosta até a verga volta à altura de porta. Não mexe em parede.
// `registra` (contorno, topo): a colisão das escadas.
// As janelas pintadas (k.parede e genéricos) fazem o mesmo no sombreador: soloNaFace em fachadas.js e matPredio em app.js.
import { TINTA, VIDRO } from './marcos.js';
import { resolve } from './portas.js';

const PORTAS = [[112, 76, 50], [104, 72, 48], [104, 70, 46]];   // a cor PORTA das zonas
const JUNTO = 60;                                                // moldura, caixilho e soleira são gravados junto do vidro: não passa disto

export function assenta(...a) { const g = assentando(...a); for (;;) { const v = g.next(); if (v.done) return v.value; } }
// aos poucos, para a zona com muita porta chamar antes do poe sem segurar o quadro
export function* assentando(O, chao, registra) {
  if (O.assentada) return; O.assentada = true;
  const p = O.p, k = O.k, n = O.n, nt = p.length / 9, pecas = ({ primeiro, e, u0, u1, z0, z1, d, nx, nz }, mu, baixo, cima) => {
    const s = []; for (let a = Math.max(0, primeiro - JUNTO); a < Math.min(nt, e + JUNTO); a++) {
      if (feito.has(a)) continue; let dentro = true;
      for (let i = a * 9; i < a * 9 + 9 && dentro; i += 3) { const u = p[i] * nz - p[i + 2] * nx, z = p[i + 1], q = p[i] * nx + p[i + 2] * nz - d; dentro = u > u0 - mu && u < u1 + mu && z > z0 - baixo && z < z1 + cima && q > -.12 && q < .3; }
      if (dentro) s.push(a);
    } return s;
  };
  const conta = { subiu: 0, saiu: 0, portas: 0, desceu: 0 }, feito = new Set(), fora = new Set(), ar = [], jan = [], portas = [];
  for (let t = 0; t < nt; t++) {
    const c = t * 12, vidro = k[c + 3] === VIDRO;
    if (!vidro && !(k[c + 3] === TINTA && PORTAS.some(q => k[c] === q[0] && k[c + 1] === q[1] && k[c + 2] === q[2]))) continue;
    if (Math.abs(n[c + 1]) > 38 || feito.has(t) || k[c] < 90 && k[c + 1] > 150) continue;      // só pano em pé; azul claro é beira de piscina
    let e = t + 1; while (e < nt && e < t + 12 && [0, 1, 2, 3].every(j => k[e * 12 + j] === k[c + j]) && [0, 1, 2].every(j => p[e * 9 + j] === p[t * 9 + j] && p[e * 9 + 3 + j] === p[e * 9 - 3 + j])) e++;
    // na parede: u ao longo, d para fora
    const l = Math.hypot(n[c], n[c + 2]) || 1, nx = n[c] / l, nz = n[c + 2] / l, U = i => p[i] * nz - p[i + 2] * nx, D = i => p[i] * nx + p[i + 2] * nz;
    let u0 = 1e9, u1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = t * 9; i < e * 9; i += 3) { const u = U(i), z = p[i + 1]; if (u < u0) u0 = u; if (u > u1) u1 = u; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const larg = u1 - u0, alto = z1 - z0, d = D(t * 9), primeiro = t; t = e - 1;
    if (larg < .3 || larg > 12 || alto < .3 || alto > (vidro ? 6 : 8)) continue;      // pano de vidro de prédio inteiro entra no chão e fica assim
    const solo = u => chao(u * nz + (d + .3) * nx, u * nx - (d + .3) * nz), g = solo((u0 + u1) / 2);
    // as peças da mesma abertura: gravadas perto, na mesma parede e dentro do retângulo dela
    const vao = { primeiro, e, u0, u1, z0, z1, d, nx, nz, g, um: (u0 + u1) / 2, larg }, grupo = (...m) => pecas(vao, ...m);
    let a0 = 1e9, a1 = -1e9; for (let i = primeiro * 9; i < e * 9; i += 3) if (p[i + 1] < z0 + .03) { a0 = Math.min(a0, U(i)); a1 = Math.max(a1, U(i)); }
    if (a1 - a0 < larg * .6) continue;                          // pé inclinado: já segue o terreno (guarda de vidro, beira de lago)
    if (vidro) {
      if (g - z0 < .2) { if (larg > .8 && larg < 2 && alto > .8 && alto < 1.8) jan.push(vao); continue; }
      const s = grupo(.62, .3, .25), wide = larg > 4;
      if (z1 - g < .57) { for (const a of s) { feito.add(a); fora.add(a); } conta.saiu++; continue; }
      const novo = new Map();                                    // vidraça comprida acompanha a calçada; janela fica com o peitoril reto
      for (const a of s) { feito.add(a); for (let i = a * 9; i < a * 9 + 9; i += 3) if (p[i + 1] < z1) { const u = U(i), pe = Math.min(z1 - .45, Math.max(z0, (wide ? solo(Math.min(u1, Math.max(u0, u))) : g) + .12)); novo.set(i + 1, z1 - (z1 - p[i + 1]) * (z1 - pe) / alto); } }
      for (const [i, z] of novo) p[i] = z; conta.subiu++;
    } else {
      if (alto > 2.75 && larg > 1 && larg < 1.2 && z1 - 2.3 - g > .7) { for (let i = primeiro * 9; i < e * 9; i += 3) if (p[i + 1] < z0 + .03) p[i + 1] = z1 - 2.3; vao.z0 = z0 = z1 - 2.3; }      // ia do chão da encosta até a verga
      const sobe = g - z0; if (larg < .7 || larg > 3.21 || alto < 1.8 || sobe > 1.3) continue; portas.push(vao); if (sobe > -.25 && sobe < .15) continue;
      if (sobe < 0) { ar.push({ ...vao, meia: larg / 2, pecas: grupo(.22, .2, .35), pano: [], livre: sobe >= -1 && larg <= 1.6 }); continue; }
      const enc = 1 - Math.min(.35, Math.max(0, sobe - .4)) / alto;        // subiu muito: um pouco mais baixa, para não passar do beiral
      for (const a of grupo(.22, .2, .35)) {
        if (Math.max(p[a * 9 + 1], p[a * 9 + 4], p[a * 9 + 7]) < z0 + alto * .6) continue;      // o pano de concreto de baixo fica enterrado
        feito.add(a); for (let i = a * 9; i < a * 9 + 9; i += 3) p[i + 1] = g + .02 + (p[i + 1] - z0) * enc;
      } conta.portas++;
    }
  }
  yield; if (ar.length) { desce(O, ar, feito, fora, conta); yield; yield* resolve(O, chao, ar.filter(a => !a.livre), jan, portas, j => pecas(j, .62, .3, .25), fora, conta, registra); }
  yield; if (fora.size) {
    const nt = p.length / 9; let w = 0; for (let t = 0; t < nt; t++) { if (fora.has(t)) continue; if (w !== t) { for (let j = 0; j < 9; j++) p[w * 9 + j] = p[t * 9 + j]; for (let j = 0; j < 12; j++) { n[w * 12 + j] = n[t * 12 + j]; k[w * 12 + j] = k[t * 12 + j]; } } w++; }
    p.length = w * 9; n.length = k.length = w * 12;
  }
  return conta;
}

// Porta no ar (até 1 m): desce até o chão e leva junto o pano de concreto que havia embaixo. Com degrau, varanda ou janela de porão ali, fica onde está
function desce({ p, k, n }, ar, feito, fora, conta) {
  const perto = new Map(), cela = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
  for (const a of ar) { const x = a.um * a.nz + a.d * a.nx, z = -a.um * a.nx + a.d * a.nz; for (const i of [-4, 0, 4]) for (const j of [-4, 0, 4]) { const c = cela(x + i, z + j); (perto.get(c) || perto.set(c, []).get(c)).push(a); } }
  for (let t = 0; t < p.length / 9; t++) {
    const i = t * 9, l = perto.get(cela((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3)); if (!l || fora.has(t)) continue;
    const z0 = Math.min(p[i + 1], p[i + 4], p[i + 7]), z1 = Math.max(p[i + 1], p[i + 4], p[i + 7]), deitado = Math.abs(n[t * 12 + 1]) > 90;
    for (const a of l) {
      if (z1 > a.z0 + .15 && (deitado || z0 > a.z0 - .1) || z1 < a.g + .12) continue;
      let u0 = 1e9, u1 = -1e9, q0 = 1e9, q1 = -1e9; for (let j = i; j < i + 9; j += 3) { const u = p[j] * a.nz - p[j + 2] * a.nx - a.um, q = p[j] * a.nx + p[j + 2] * a.nz - a.d; u0 = Math.min(u0, u); u1 = Math.max(u1, u); q0 = Math.min(q0, q); q1 = Math.max(q1, q); }
      if (u1 < -a.meia || u0 > a.meia || q1 < -.12 || q0 > 3) continue;
      if (deitado ? q1 > .12 : k[t * 12 + 3] === VIDRO || q0 > .12) a.livre = false;
      else if (!deitado && u0 > -a.meia - .5 && u1 < a.meia + .5 && z1 < a.z0 + .1 && q0 > -.04) a.pano.push(t);
    }
  }
  for (const a of ar) if (a.livre) { for (const t of a.pano) fora.add(t); for (const t of a.pecas) if (!feito.has(t)) { feito.add(t); for (let i = t * 9; i < t * 9 + 9; i += 3) p[i + 1] += a.g - a.z0 + .02; } conta.desceu++; }
}
