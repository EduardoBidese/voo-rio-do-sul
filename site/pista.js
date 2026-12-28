// "Este ponto cai na rua?": a pergunta que as zonas mais fazem ao montar (cada pedaço de pátio, muro, árvore, carro e pessoa).
// Varrer todos os trechos a cada ponto levava de 30 a 45% da montagem; aqui cada célula de 16 m guarda, na primeira pergunta, só os trechos que a alcançam.
//   const naPista = criaNaPista(RUAS);   // RUAS: [[x0, y0, x1, y1, largura], ...]
//   naPista(x, y, m)                     // a menos de largura / 2 + m do eixo
const LADO = 16, FOLGA = 6, MEIA = LADO * Math.SQRT1_2 + 1e-6;
const dista = (x, y, s) => { const u = s[2] - s[0], v = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * u + (y - s[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - s[0] - u * t, y - s[1] - v * t); };
const todas = [];
/** o mesmo, em qualquer zona já carregada (as portas, em portas.js, não sabem de que zona são) */
export const emPista = (x, y, m) => todas.some(f => f(x, y, m));
const muros = [];
/** muros de lote de uma zona, [[x0, y0, x1, y1, espessura], ...], para a escada da porta não passar por dentro deles */
export const anotaMuros = l => { muros.push(busca(l)); };
export const emMuro = (x, y, m) => muros.some(f => f(x, y, m));
const casas = new Map();
/** contornos dos prédios de uma zona: a escada também não entra no vizinho, que pode estar em outra malha */
export const anotaCasas = l => { for (const r of l) { const X = r.map(q => q[0]), Y = r.map(q => q[1]); for (let i = Math.floor(Math.min(...X) / LADO); i <= Math.max(...X) / LADO; i++) for (let j = Math.floor(Math.min(...Y) / LADO); j <= Math.max(...Y) / LADO; j++) { const c = i * 65536 + j; (casas.get(c) || casas.set(c, []).get(c)).push(r); } } };
/** o contorno do prédio em que o ponto está, ou undefined */
export const casaDe = (x, y) => casas.get(Math.floor(x / LADO) * 65536 + Math.floor(y / LADO))?.find(r => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; });
export const emCasa = (x, y) => !!casaDe(x, y);
export function criaNaPista(ruas) { const f = busca(ruas); todas.push(f); return f; }
function busca(ruas) {
  const celulas = new Map();
  return (x, y, m = 0) => {
    let l = ruas;
    if (m <= FOLGA) {
      const i = Math.floor(x / LADO), j = Math.floor(y / LADO), c = i * 65536 + j; l = celulas.get(c);
      if (!l) { const cx = (i + .5) * LADO, cy = (j + .5) * LADO; celulas.set(c, l = ruas.filter(s => dista(cx, cy, s) < s[4] / 2 + FOLGA + MEIA)); }
    }
    for (let k = 0; k < l.length; k++) if (dista(x, y, l[k]) < l[k][4] / 2 + m) return true;
    return false;
  };
}
