// Pátio (piso plano) assentado no relevo sem furar: o polígono é recortado pelos MESMOS triângulos com que o chão é desenhado
// (grade de 8 m, cada célula partida pela diagonal sudoeste-nordeste), então cada pedaço fica num plano só e o chão nunca passa
// por cima. A borda desce até enterrar. Serve também para faixa pintada, ciclofaixa e passeio (anel estreito).
//
//   yield* patio(G, chao, anel, cor, { mat: PISO, sobe: .06, fora: (x, y) => naPista(x, y, .3), borda: .35 });
//
// G é uma Obra(0, 0, 0, 0); anel é [[x, y], ...] (qualquer sentido, pode ser côncavo); fora(x, y) = onde não desenhar (pista),
// recortado liso, sem dente de serra; borda: 0 não faz a saia. É gerador: cede a vez a cada ~4 ms.
import * as THREE from './vendor/three.min.js';

const R = 5200, P = 8;          // os mesmos do relevo (app.js)
/** altura do chão como é DESENHADO (dois triângulos por célula), diferente de chao(), que é bilinear */
export function chaoPlano(chao, x, y) {
  const i = Math.floor((x + R) / P), j = Math.floor((y + R) / P), x0 = i * P - R, y0 = j * P - R, f = (x - x0) / P, g = (y - y0) / P;
  const a = chao(x0, y0), d = chao(x0 + P, y0 + P);
  if (f >= g) { const b = chao(x0 + P, y0); return a + (b - a) * f + (d - b) * g; }
  const c = chao(x0, y0 + P); return a + (d - c) * f + (c - a) * g;
}
// recorte de um polígono convexo pelo semiplano u*x + v*y <= w
function corta(p, u, v, w) {
  const s = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], da = u * a[0] + v * a[1] - w, db = u * b[0] + v * b[1] - w;
    if (da <= 1e-9) s.push(a);
    if (da * db < -1e-12) { const t = da / (da - db); s.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return s;
}
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

export function* patio(G, chao, anel, cor, { mat = 5, sobe = .06, fora, borda = .35 } = {}) {
  let t = performance.now();
  const r = area(anel) < 0 ? [...anel].reverse() : anel;
  const tris = THREE.ShapeUtils.triangulateShape(r.map(q => new THREE.Vector2(q[0], q[1])), []);
  const poe = (x, y, z, n) => { G.p.push(x, z, -y); G.n.push(n[0], n[1], n[2], 0); G.k.push(cor[0], cor[1], cor[2], mat); };
  const tri = (a, b, c) => {          // triângulo dentro de um só triângulo do chão, anti-horário
    if (area([a, b, c]) < .004) return;
    const za = chaoPlano(chao, ...a), zb = chaoPlano(chao, ...b), zc = chaoPlano(chao, ...c);
    const u = [b[0] - a[0], zb - za, a[1] - b[1]], v = [c[0] - a[0], zc - za, a[1] - c[1]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(e => e / l * 127);
    poe(a[0], a[1], za + sobe, n); poe(b[0], b[1], zb + sobe, n); poe(c[0], c[1], zc + sobe, n);
  };
  const cruza = (a, b) => {          // a fora da pista, b dentro: o ponto do limite
    let u = 0, v = 1; for (let k = 0; k < 8; k++) { const m = (u + v) / 2; if (fora(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m)) v = m; else u = m; }
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const livre = (a, b, c) => {
    if (!fora) return tri(a, b, c);
    const fila = [[a, b, c]];
    while (fila.length) {
      const v = fila.pop(), L = [0, 1, 2].map(k => Math.hypot(v[(k + 1) % 3][0] - v[k][0], v[(k + 1) % 3][1] - v[k][1])), M = Math.max(...L);
      const d = v.map(q => !!fora(q[0], q[1]));
      if (M > 3) {                   // perto da pista, pedaços pequenos (a rua pode passar entre os vértices)
        const meios = v.map((q, k) => [(q[0] + v[(k + 1) % 3][0]) / 2, (q[1] + v[(k + 1) % 3][1]) / 2]);
        const todos = [...d, ...meios.map(q => !!fora(...q)), !!fora((v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3)];
        if (todos.some(e => e !== todos[0])) { const k = L.indexOf(M), p = v[k], q = v[(k + 1) % 3], s = v[(k + 2) % 3], h = meios[k]; fila.push([p, h, s], [h, q, s]); continue; }
      }
      const s = [];
      for (let k = 0; k < 3; k++) { const p = v[k], q = v[(k + 1) % 3]; if (!d[k]) s.push(p); if (d[k] !== d[(k + 1) % 3]) s.push(d[k] ? cruza(q, p) : cruza(p, q)); }
      for (let k = 2; k < s.length; k++) tri(s[0], s[k - 1], s[k]);
    }
  };
  for (const idx of tris) {
    let T = idx.map(i => r[i]); if (area(T) < 0) T = T.reverse();
    const X = T.map(q => q[0]), Y = T.map(q => q[1]);
    for (let j = Math.floor((Math.min(...Y) + R) / P); j <= Math.floor((Math.max(...Y) + R) / P); j++)
      for (let i = Math.floor((Math.min(...X) + R) / P); i <= Math.floor((Math.max(...X) + R) / P); i++) {
        const x0 = i * P - R, y0 = j * P - R;
        const cel = corta(corta(corta(corta(T, -1, 0, -x0), 1, 0, x0 + P), 0, -1, -y0), 0, 1, y0 + P);
        if (cel.length < 3) continue;
        for (const lado of [1, -1]) {          // os dois triângulos da célula: abaixo e acima da diagonal x - y = x0 - y0
          const s = corta(cel, -lado, lado, -lado * (x0 - y0));
          for (let k = 2; k < s.length; k++) livre(s[0], s[k - 1], s[k]);
        }
        if (performance.now() - t > 4) { yield; t = performance.now(); }
      }
  }
  if (!borda) return;
  for (let e = 0; e < r.length; e++) {
    const a = r[e], b = r[(e + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < .05) continue;
    const cortes = [0, 1];          // onde a aresta atravessa as linhas da grade e as diagonais
    for (const [p, q] of [[a[0], b[0]], [a[1], b[1]], [a[0] - a[1], b[0] - b[1]]]) if (Math.abs(q - p) > 1e-6) for (let k = Math.ceil(Math.min(p, q) / P); k * P <= Math.max(p, q); k++) cortes.push((k * P - p) / (q - p));
    if (fora) for (let s = 1.5; s < L; s += 1.5) cortes.push(s / L);
    cortes.sort((m, n) => m - n);
    const n = [dy / L * 127, 0, dx / L * 127];
    for (let k = 1; k < cortes.length; k++) {
      const u = cortes[k - 1], v = cortes[k]; if (v - u < 1e-4) continue;
      const p = [a[0] + dx * u, a[1] + dy * u], q = [a[0] + dx * v, a[1] + dy * v];
      if (fora && (fora((p[0] + q[0]) / 2, (p[1] + q[1]) / 2))) continue;
      const zp = chaoPlano(chao, ...p), zq = chaoPlano(chao, ...q);
      poe(p[0], p[1], zp - borda, n); poe(q[0], q[1], zq - borda, n); poe(q[0], q[1], zq + sobe, n);
      poe(p[0], p[1], zp - borda, n); poe(q[0], q[1], zq + sobe, n); poe(p[0], p[1], zp + sobe, n);
    }
    if (performance.now() - t > 4) { yield; t = performance.now(); }
  }
}

// placa de terra ou grama que a ortofoto de 2022 já mostra (lista NA_FOTO de cada zona, feita por cache/cidade/patios_foto.py); com ?chao=2012 ela volta
const CHAO_2012 = typeof location !== 'undefined' && /[?&]chao=2012/.test(location.search);
export const naFoto = (lista, tipo, r) => { globalThis.__placas?.push([tipo, r]); return !CHAO_2012 && lista.has(`${tipo}|${r[0][0].toFixed(1)},${r[0][1].toFixed(1)}|${r.length}`); };
