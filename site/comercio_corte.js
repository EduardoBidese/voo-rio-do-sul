// Térreo de prédio de zona que vira loja (modo 'zona' em comercio_dados.js): antes de a zona subir para a placa de vídeo, as janelas,
// portas, toldos e letreiros dela naquele trecho saem (os triângulos deixam de ser desenhados) e site/comercio.js põe a loja no lugar.
// A parede em si (rente ao plano) fica. Sem three.js: só mexe no índice da geometria, qualquer que sejam os atributos.
import { DADOS } from './comercio_dados.js';

// it: [tipo, 'zona', ax, ay, bx, by, piso, topo, base, recuo, sorteio, altura do corte]
const TRECHOS = DADOS.flat().filter(it => it[1] === 'zona').map(([, , ax, ay, bx, by, F, , , , , h = 3.25]) => {
  const L = Math.hypot(bx - ax, by - ay);
  return { ax, ay, ux: (bx - ax) / L, uy: (by - ay) / L, L, z0: F - .45, z1: F + h, F, x0: Math.min(ax, bx) - 2, x1: Math.max(ax, bx) + 2, y0: Math.min(ay, by) - 2, y1: Math.max(ay, by) + 2 };
});

/** malhas: as de uma zona recém-montada (sem instâncias); caixa: [x0, y0, x1, y1] da zona. Devolve quantos triângulos saíram */
export function recorta(malhas, [cx0, cy0, cx1, cy1]) {
  const perto = TRECHOS.filter(t => t.x0 < cx1 + 5 && t.x1 > cx0 - 5 && t.y0 < cy1 + 5 && t.y1 > cy0 - 5);
  if (!perto.length) return 0;
  let fora = 0;
  for (const m of malhas) {
    const g = m.geometry, P = g.attributes.position;
    if (m.isInstancedMesh || !P || g.groups.length > 1) continue;
    g.computeBoundingBox();
    const B = g.boundingBox, meus = perto.filter(t => t.x0 < B.max.x && t.x1 > B.min.x && t.y0 < -B.min.z && t.y1 > -B.max.z && t.z0 < B.max.y && t.F + 3.8 > B.min.y);
    const letra = !!m.material?.map;                    // malha com textura = letreiro: sai até um pouco mais alto
    if (!meus.length) continue;
    const I = g.index, n = I ? I.count : P.count, fica = new (P.count > 65535 ? Uint32Array : Uint16Array)(n), v = [0, 0, 0];
    let k = 0;
    for (let i = 0; i + 2 < n; i += 3) {
      for (let c = 0; c < 3; c++) v[c] = I ? I.getX(i + c) : i + c;
      const sai = meus.some(t => {
        let salta = 0, alto = -1e9;                     // quanto o triângulo avança para fora da parede e até onde sobe
        for (const j of v) {
          const z = P.getY(j); if (z < t.z0) return false; alto = Math.max(alto, z);
          const dx = P.getX(j) - t.ax, dy = -P.getZ(j) - t.ay, u = dx * t.ux + dy * t.uy, d = dx * t.uy - dy * t.ux;
          if (u < -.15 || u > t.L + .15 || d < -.07 || d > 1.5) return false;
          salta = Math.max(salta, d);
        }
        // marquise (avança mais de 1 m; sacada, .95, fica) e letreiro passam um pouco da altura do corte
        return salta > .015 && alto <= (letra ? t.F + 3.8 : salta > 1.05 ? t.F + 3.65 : t.z1);
      });
      if (sai) fora++; else for (let c = 0; c < 3; c++) fica[k++] = v[c];
    }
    if (k < n) g.setIndex([...fica.subarray(0, k)]);
  }
  return fora;
}
