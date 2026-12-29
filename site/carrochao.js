// O carro da pessoa no modo chão: dois tipos genéricos (hatch e picape), desenhados aqui, sem copiar modelo nenhum. Olha para +x, chão em z = 0.
// Lataria em seções ao longo do comprimento, com normal suave; vidro, rodas e lanternas à parte. O sombreador é o das obras (aCor: cor e material).
import { Obra, VIDRO, METAL } from './marcos.js';

export const COR_CARRO = [[196, 58, 38], [232, 234, 236], [36, 84, 150]];
const PRETO = [30, 32, 35], BORRACHA = [26, 27, 29], ARO = [176, 180, 184], VID = [24, 30, 36];

/** superfície por seções: S = lista de anéis (mesmo número de pontos [x, y, z]); cor(i, j) = [cor, material] do gomo i entre as seções j e j + 1 */
function pele(O, S, cor) {
  const N = S.map((l, j) => l.map((p, i) => {
    const a = S[Math.max(0, j - 1)][i], b = S[Math.min(S.length - 1, j + 1)][i], c = l[Math.max(0, i - 1)], d = l[Math.min(l.length - 1, i + 1)], u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => d[k] - c[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = 127 / (Math.hypot(...n) || 1); return [n[0] * k, n[2] * k, -n[1] * k];
  }));
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < S[0].length - 1; i++) { const [c, m] = cor(i, j); for (const [a, b] of [[j, i], [j + 1, i], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j, i + 1]]) { const p = S[a][b]; O.p.push(p[0], p[2], -p[1]); O.n.push(...N[a][b], 0); O.k.push(...c, m); } }
}
/** de [x, meia largura, fundo, topo] para o anel, da direita (y < 0) por cima até a esquerda */
const secao = ([x, w, f, t]) => { const m = [[w * .9, f], [w, f + .1], [w * 1.005, f + (t - f) * .55], [w * .985, t - .13], [w * .93, t - .045], [w * .8, t - .005], [w * .4, t + .012]].map(([y, z]) => [x, y, z]); return [...m.map(([a, y, z]) => [a, -y, z]), [x, 0, t + .018], ...m.reverse()]; };
/** cabine: [z, trás, frente, meia largura] de baixo para cima */
const cabine = ([z, a, b, w], porta) => { const l = b - a, h = [[b, 0], [b - .015, w * .5], [b - .07, w * .86], [b - .15, w * .97], [porta + .045, w], [porta - .045, w], [a + l * .17, w], [a + l * .06, w * .93], [a, w * .7], [a, 0]].map(([x, y]) => [x, y, z]); return [...h, ...h.slice(0, -1).reverse().map(([x, y, q]) => [x, -y, q])]; };

export function lataria(picape, cor) {
  const O = new Obra(0, 0, 0, 0), L = picape ? 2.4 : 2.02, pint = [cor, METAL], esc = [PRETO, 0];
  const S = (picape ? [[-2.4, .7, .42, .84], [-2.36, .82, .34, .98], [-2.1, .87, .27, 1], [-.75, .885, .25, 1], [.3, .885, .24, .99], [1.15, .885, .25, .97], [1.75, .87, .27, .93], [2.18, .83, .3, .84], [2.36, .74, .34, .72], [2.42, .6, .4, .6]]
    : [[-2.02, .68, .38, .82], [-1.97, .8, .29, .93], [-1.72, .86, .24, .96], [-.7, .885, .21, .94], [.2, .885, .2, .92], [.95, .88, .21, .9], [1.45, .86, .24, .84], [1.82, .81, .28, .74], [1.98, .72, .32, .65], [2.04, .58, .38, .56]]).map(secao);
  pele(O, S, i => i === 0 || i === S[0].length - 2 ? esc : pint); O.pol(S[0].map(p => [...p]).reverse(), PRETO); O.pol(S[S.length - 1].map(p => [...p]), PRETO);
  const C = (picape ? [[.95, -.62, 1.42, .79], [1.2, -.57, 1, .755], [1.5, -.5, .5, .67], [1.58, -.42, .38, .62], [1.62, -.3, .2, .48]] : [[.9, -1.9, 1.2, .79], [1.12, -1.82, .82, .755], [1.38, -1.62, .34, .67], [1.46, -1.5, .2, .61], [1.5, -1.3, 0, .46]]).map(c => cabine(c, picape ? .12 : -.42)), n = C[0].length - 1, meio = n / 2;
  pele(O, C.map(l => [...l].reverse()), (i, j) => { const k = i < meio ? i : n - 1 - i, q = meio - 1 - k; void q; return j > 1 || [2, 4, 6, 7].includes(k < meio ? k : 0) && k !== 0 ? pint : [VID, VIDRO]; });
  O.pol(C.at(-1).map(p => [...p]).slice(0, -1), cor, METAL);
  const cx = (...a) => O.caixa(...a);
  if (picape) { cx(-2.26, -.7, -.7, .7, .99, 1.022, [34, 36, 39]); for (const s of [-1, 1]) cx(-2.3, -.66, s * .76 - .035, s * .76 + .035, .97, 1.05, cor); }      // caçamba com capota de lona
  for (const s of [-1, 1]) {
    for (const x of picape ? [-1.45, 1.5] : [-1.3, 1.3]) { const f = picape ? .27 : .23, r = .4, q = []; for (let i = 0; i <= 14; i++) { const t = -.25 + i / 14 * (Math.PI + .5), z = .33 + r * Math.sin(t); q.push([x + r * Math.cos(t), s * .8895, Math.max(f, z)]); } O.pol(s > 0 ? q.reverse() : q, [16, 17, 18]); }      // caixa de roda
    const p = picape ? .12 : -.42, lin = (x, z0, z1) => O.pol([[x - .008, s * .893, z0], [x + .008, s * .893, z0], [x + .008, s * .885, z1], [x - .008, s * .885, z1]], [20, 21, 23]); lin(p, .42, .86); lin(p + (picape ? .98 : 1.08), .5, .82); if (!picape) lin(p - .72, .62, .86);
    for (const x of picape ? [p + .12] : [p + .14, p - .56]) cx(x, x + .16, Math.min(s * .885, s * .91), Math.max(s * .885, s * .91), .76, .79, picape ? PRETO : cor);
    const e = picape ? 1.02 : .72; cx(e, e + .13, Math.min(s * .8, s * 1.0), Math.max(s * .8, s * 1.0), .97, 1.1, cor);      // retrovisor
    cx(L - .2, L - .015, s * .56 - .16, s * .56 + .16, picape ? .66 : .57, picape ? .8 : .68, [238, 241, 240]); cx(-L - .015, -L + .12, s * .66 - .11, s * .66 + .11, picape ? .62 : .66, picape ? .92 : .86, [140, 22, 24]);
  }
  cx(L - .06, L + .035, -.36, .36, .4, .54, PRETO); cx(L + .02, L + .045, -.2, .2, .43, .52, [206, 208, 206]); cx(-L - .025, -L + .05, -.2, .2, picape ? .5 : .56, picape ? .6 : .67, [206, 208, 206]); cx(-L - .02, -L + .2, -.7, .7, .33, .46, PRETO); O.frio();
  return { O, L, eixo: picape ? [-1.45, 1.5] : [-1.3, 1.3], raio: picape ? .36 : .33, luzT: [-L - .03, picape ? .77 : .76], luzF: [L - .005, picape ? .73 : .625] };
}
/** roda no centro dela, face de fora em +y (vira ao contrário para o outro lado) */
export function roda(r) {
  const O = new Obra(0, 0, 0, 0), n = 22, A = (q, y) => Array.from({ length: n + 1 }, (_, i) => [q * Math.cos(i / n * 2 * Math.PI), y, q * Math.sin(i / n * 2 * Math.PI)]);
  pele(O, [A(r * .7, -.1), A(r, -.085), A(r, .075), A(r * .93, .1), A(r * .72, .1)], () => [BORRACHA, 0]); pele(O, [A(r * .72, .1), A(r * .66, .095), A(r * .62, .06), A(.02, .045)], (i, j) => [j === 2 ? [70, 73, 77] : ARO, METAL]);
  for (let k = 0; k < 5; k++) { const t = k * 1.2566, P = (d, e) => [d * Math.cos(t) - e * Math.sin(t), .088, d * Math.sin(t) + e * Math.cos(t)]; O.pol([P(.02, -.045), P(r * .66, -.03), P(r * .66, .03), P(.02, .045)].reverse(), ARO, METAL); } O.pol(Array.from({ length: 10 }, (_, i) => [.05 * Math.cos(-i * .628), .094, .05 * Math.sin(-i * .628)]), [120, 124, 128], METAL);
  return O;
}
