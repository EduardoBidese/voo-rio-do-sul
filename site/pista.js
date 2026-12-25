// "Este ponto cai na rua?": a pergunta que as zonas mais fazem ao montar (cada pedaço de pátio, muro, árvore, carro e pessoa).
// Varrer todos os trechos a cada ponto levava de 30 a 45% da montagem; aqui cada célula de 16 m guarda, na primeira pergunta, só os trechos que a alcançam.
//   const naPista = criaNaPista(RUAS);   // RUAS: [[x0, y0, x1, y1, largura], ...]
//   naPista(x, y, m)                     // a menos de largura / 2 + m do eixo
const LADO = 16, FOLGA = 6, MEIA = LADO * Math.SQRT1_2 + 1e-6;
const dista = (x, y, s) => { const u = s[2] - s[0], v = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * u + (y - s[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - s[0] - u * t, y - s[1] - v * t); };
export function criaNaPista(ruas) {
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
