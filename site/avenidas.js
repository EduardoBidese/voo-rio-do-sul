// Eixos [largura da pista, pontos] das avenidas alargadas (Oscar Barcelos, Alameda Aristiliano Ramos e vizinhas), copiados da malha
// nova (ramificação `ruas`). As zonas tiram poste, árvore, banco, carro parado e pessoa de dentro da pista por aqui.
export const AVENIDAS = [
  [12,[[641.5,-1199.3],[638.7,-1202.4],[634.1,-1209.2],[630,-1216.1],[621.3,-1240],[618.3,-1250.8],[616.1,-1262.6],[614.6,-1274.8],[613.9,-1286.4],[614.1,-1298.3],[615.3,-1309.4],[619.2,-1322.7],[625.8,-1340.8],[627.9,-1345.1],[628.8,-1349.9],[633.1,-1363.7],[637.4,-1375],[641.6,-1383.7],[643.2,-1388.3],[648.7,-1415.2],[653.1,-1434.3]]],
  [12,[[658.9,-1173.4],[703.1,-1108.3],[716.8,-1087.7],[745,-1047.1]]],
  [12,[[719.7,-933.9],[754.2,-917],[776.3,-905.6],[790.6,-900.7],[795.5,-899.4],[800,-897.3],[804.1,-894.3],[812.7,-889.2],[821.5,-884.5],[848.7,-872.1]]],
  [11.5,[[745,-1047.1],[764.5,-1018.5],[767.6,-1014.7]]],
  [12,[[767.6,-1014.7],[773.4,-1006.7],[789.8,-988.3],[794.5,-982.5],[802.5,-974.6],[812.8,-966.7],[822,-961.1],[826.5,-958.9],[831.4,-957.5],[845.3,-952],[863.3,-943.5],[876.5,-936.6],[894.4,-928],[925.1,-912],[938.6,-905.6],[944.9,-902.2],[961.7,-889.5]]],
  [11.5,[[848.7,-872.1],[853.2,-870],[858,-868.3],[862.1,-865.4]]],
  [12,[[862.1,-865.4],[883.5,-852.5],[892.6,-848.3],[906.5,-842.7],[920,-836.3],[928.2,-832]]],
  [11,[[928.2,-832],[944.9,-824]]],
  [11.5,[[944.9,-824],[970.2,-811.4]]],
  [13,[[961.7,-889.5],[971.2,-884.9],[1014.2,-862.8],[1029.1,-855.6]]],
  [12,[[970.2,-811.4],[1020,-787.2]]],
  [11,[[1020,-787.2],[1037.8,-778.2]]],
  [12,[[1029.1,-855.6],[1069.3,-835.7],[1104.7,-817.6],[1126.6,-805.9],[1162.2,-788.2],[1234.9,-748.8],[1298.6,-715.7],[1348.1,-691.2],[1358.8,-685.4],[1692.5,-517.8]]],
  [12,[[1037.8,-778.2],[1064.4,-764.7],[1121.1,-736.7],[1147.5,-724.2],[1160.9,-717.6]]],
  [11,[[1160.9,-717.6],[1178.5,-708.4]]],
  [12,[[1178.5,-708.4],[1241.1,-678],[1283.4,-656.2],[1290.7,-653.2],[1325,-636.6],[1385.7,-606.7],[1403.3,-598.6],[1407.9,-596.9],[1416.5,-592.5],[1438.9,-580.4],[1714.5,-444.4]]]];

const perto = (x, y, m) => { let pior = null; for (const [w, p] of AVENIDAS) for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], ux = p[i][0] - ax, uy = p[i][1] - ay, L = ux * ux + uy * uy || 1, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / L)), qx = ax + ux * t, qy = ay + uy * t, d = Math.hypot(x - qx, y - qy), falta = w / 2 + m - d; if (falta > .005 && (!pior || falta > pior.falta)) pior = { falta, d, qx, qy, nx: -uy / Math.sqrt(L), ny: ux / Math.sqrt(L) }; } return pior; };
export const naAvenida = (x, y, m = .5) => !!perto(x, y, m);
/** o ponto levado para fora da pista (meia largura + m do eixo), do lado em que já está */
export function foraAvenida(x, y, m = .7) {
  for (let k = 0; k < 8; k++) { const s = perto(x, y, m); if (!s) break; const lado = (x - s.qx) * s.nx + (y - s.qy) * s.ny < 0 ? -1 : 1, alvo = s.falta + s.d + .02; if (s.d > .05) { x = s.qx + (x - s.qx) / s.d * alvo; y = s.qy + (y - s.qy) / s.d * alvo; } else { x = s.qx + s.nx * lado * alvo; y = s.qy + s.ny * lado * alvo; } }
  return [x, y];
}
/** caminho a-b deslocado por inteiro (mesmo vetor nas duas pontas) até nenhum ponto dele ficar na pista */
export function foraCaminho(a, b, m = .7) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5));
  for (let k = 0; k < 8; k++) {
    let dx = 0, dy = 0, maior = 0;
    for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (!perto(x, y, m)) continue; const [fx, fy] = foraAvenida(x, y, m), e = Math.hypot(fx - x, fy - y); if (e > maior) { maior = e; dx = fx - x; dy = fy - y; } }
    if (!maior) break; a = [a[0] + dx, a[1] + dy]; b = [b[0] + dx, b[1] + dy];
  }
  return [a, b];
}
