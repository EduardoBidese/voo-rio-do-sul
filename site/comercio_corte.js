// Térreo de prédio de zona que vira loja (modo 'zona' em comercio_dados.js): antes de a zona subir para a placa de vídeo, as janelas,
// portas, toldos e letreiros dela naquele trecho saem e site/comercio.js põe a loja no lugar. A parede em si (rente ao plano) fica.
// Sem three.js. Geometria sem índice continua sem índice (marcos.js reordena os vértices dela de três em três: um índice apontaria
// para outros triângulos); só a que já é indexada muda pelo índice.
import { DADOS } from './comercio_dados.js';

// it: [tipo, 'zona', ax, ay, bx, by, piso, topo, base, recuo, sorteio, altura do corte, sobra para os lados, altura do corte dos letreiros]
const TRECHOS = DADOS.flat().filter(it => it[1] === 'zona').map(([, , ax, ay, bx, by, F, , , , , h = 3.25, esq = .15, hl = 3.8]) => {
  const L = Math.hypot(bx - ax, by - ay), m = esq + 2;
  return { ax, ay, ux: (bx - ax) / L, uy: (by - ay) / L, L, esq, z0: F - .45, z1: F + h, zl: F + hl, F, x0: Math.min(ax, bx) - m, x1: Math.max(ax, bx) + m, y0: Math.min(ay, by) - m, y1: Math.max(ay, by) + m };
});

const PASSO = 2000;      // triângulos por passo: a zona fatia o corte pelos quadros (ela ainda não está na cena)

/** gerador; malhas: as de uma zona recém-montada (sem instâncias); caixa: [x0, y0, x1, y1] da zona */
export function* recorta(malhas, [cx0, cy0, cx1, cy1]) {
  const perto = TRECHOS.filter(t => t.x0 < cx1 + 5 && t.x1 > cx0 - 5 && t.y0 < cy1 + 5 && t.y1 > cy0 - 5);
  if (!perto.length) return;
  for (const m of malhas) {
    const g = m.geometry, P = g.attributes.position;
    if (m.isInstancedMesh || !P || g.groups.length > 1) continue;
    // malha animada (pessoas e o que mais for reenviado a cada quadro) fica como está: quem a anima guardou os arrays e a posição
    // de cada vértice neles. Vale para qualquer atributo que não seja estático (35044 = StaticDrawUsage, o padrão do three.js).
    if (Object.values(g.attributes).some(a => (a.data || a).usage !== 35044)) continue;
    g.computeBoundingBox();
    const B = g.boundingBox, meus = perto.filter(t => t.x0 < B.max.x && t.x1 > B.min.x && t.y0 < -B.min.z && t.y1 > -B.max.z && t.z0 < B.max.y && t.zl > B.min.y);
    if (!meus.length) continue;
    yield;
    const letra = !!m.material?.map;                    // malha com textura = letreiro: sai até um pouco mais alto
    const I = g.index, n = I ? I.count : P.count, fica = new Uint32Array(n), v = [0, 0, 0];
    let k = 0;
    for (let i = 0; i + 2 < n; i += 3) {
      for (let c = 0; c < 3; c++) v[c] = I ? I.getX(i + c) : i + c;
      let sai = false;
      for (const t of meus) {
        let salta = 0, alto = -1e9, j = 0;              // quanto o triângulo avança para fora da parede e até onde sobe
        for (; j < 3; j++) {
          const z = P.getY(v[j]); if (z < t.z0) break; if (z > alto) alto = z;
          const dx = P.getX(v[j]) - t.ax, dy = -P.getZ(v[j]) - t.ay, u = dx * t.ux + dy * t.uy, d = dx * t.uy - dy * t.ux;
          if (u < -t.esq || u > t.L + t.esq || d < -.07 || d > 1.5) break;
          if (d > salta) salta = d;
        }
        // marquise (avança mais de 1 m; sacada, .95, fica) e letreiro passam um pouco da altura do corte
        if (j === 3 && salta > .015 && alto <= (letra ? t.zl : salta > 1.05 ? Math.max(t.z1, t.F + 3.65) : t.z1)) { sai = true; break; }
      }
      if (!sai) for (let c = 0; c < 3; c++) fica[k++] = v[c];
      if (i % (PASSO * 3) === (PASSO - 1) * 3) yield;
    }
    if (k === n) continue;
    g.dispose();      // se a malha já subiu (sombra assada), sai da placa e volta com os buffers novos
    if (I) { g.setIndex(new I.constructor(new I.array.constructor(fica.subarray(0, k)), 1)); continue; }
    for (const [nome, a] of Object.entries(g.attributes)) {
      const T = a.itemSize, A = new a.array.constructor(k * T);
      for (let j = 0; j < k; j++) for (let c = 0; c < T; c++) A[j * T + c] = a.array[fica[j] * T + c];
      g.setAttribute(nome, new a.constructor(A, T, a.normalized));
      yield;
    }
  }
}
