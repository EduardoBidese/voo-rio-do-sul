// Esporte Clube Concórdia (Rua Abraham Lincoln, 320, Jardim América). Disposição de hoje desenhada à mão a partir de uma vista de satélite recente (só referência: nada dela entra
// no site), que manda sobre a ortofoto de 2012; contorno do prédio branco e azul do OpenStreetMap; formas e cores (salão de concreto com arcos, torre redonda, quadra coberta,
// quiosque, portaria, parquinho) vistas nas fotos de clubeconcordia.com, só para olhar. Alturas, janelas, mobiliário, pessoas, o galpão ao norte, o número de quadras de areia
// e a função dos telhados avermelhados entre a areia e a quadra verde são estimados. Sem o escudo do clube e sem marcas de patrocinador.
import * as THREE from './vendor/three.min.js';
import { Obra, TINTA, VIDRO, METAL, TELHA } from './marcos.js';
import { tubo } from './centro.js';

// eixo do clube: u ao longo da fileira de quadras (para és-nordeste), v para dentro do terreno (nor-noroeste)
const OX = 1016, OY = -427, ANG = .4615, CA = Math.cos(ANG), SA = Math.sin(ANG);
const W = (u, v) => [OX + u * CA - v * SA, OY + u * SA + v * CA], UV = (x, y) => [(x - OX) * CA + (y - OY) * SA, -(x - OX) * SA + (y - OY) * CA];
const LOTE = [[-3, -40.8], [137.2, -40.8], [137.2, 38.4], [76.3, 39.5], [76.3, 80.3], [44.4, 80.9], [-3, 82]];
const den = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
const noLote = (x, y) => x > 965 && x < 1170 && y > -470 && y < -315 && den(LOTE, ...UV(x, y));

const PISCINA = [[21, 31], [36, 31], [36, 20], [46, 20], [46, 45.5], [21, 45.5]];
const INFANTIL = [[1, 18.5], [8.5, 18.5], [10.8, 22], [12.3, 28], [12.4, 35], [11, 38], [7.8, 39.6], [4.6, 38], [3.2, 35], [3.3, 31.5], [1, 31]];
// prédio branco e azul (contorno do OSM)
const NOVO = [[1052, -364], [1051, -348], [1048, -342], [1041, -346], [1044, -353], [1035, -357], [1045, -377], [1047, -377], [1050, -382], [1054, -380], [1055, -383], [1056, -382], [1058, -386], [1073, -379], [1071, -376], [1077, -373], [1071, -359], [1069, -360], [1068, -357]].map(p => UV(...p));
// quadras de saibro abertas (u inicial e final): três a oeste, duas no meio, duas a leste; a oitava é a coberta
const SAIBRO = [[-1.6, 16.5], [16.5, 32.5], [32.5, 48.6], [51.4, 69], [69, 84.2], [107, 121.6], [121.6, 136]], COB = [85, 106.6], VREDE = -21.3;
const AREIAS = [32.5, 23.8, 15, 6.3];   // centro (v) das quadras de areia que dá para distinguir

export const livreConcordia = (x, y) => noLote(x, y);
export const semCarroConcordia = (x, y) => noLote(x, y);
// calçada entre o muro e o asfalto (Abraham Lincoln a oeste, rua de baixo ao sul); o piso de dentro é geometria própria (vidaConcordia)
export function pintaConcordia(g, nome) {
  if (nome !== 'urbana' && nome !== 'america_norte') return;
  g.translate(OX, OY); g.rotate(ANG); g.fillStyle = '#c9c6bd'; g.fillRect(-7.25, -47, 4.5, 129); g.fillRect(-7.25, -47, 150.3, 6.3); g.fillRect(137.25, -47, 5.8, 86);
  g.strokeStyle = 'rgba(90,86,78,.3)'; g.lineWidth = .08; g.beginPath(); for (let v = -40; v < 82; v += 2.5) { g.moveTo(-7.25, v); g.lineTo(-2.75, v); } for (let v = -40; v < 39; v += 2.5) { g.moveTo(137.25, v); g.lineTo(143, v); } for (let u = -5; u < 143; u += 2.5) { g.moveTo(u, -47); g.lineTo(u, -40.7); } g.stroke();
}

// deque das piscinas: plano na cota das bordas, com rampa suave até o terreno em volta. h = cota do piso visível em (u, v)
const DEQUE = [-1, 50, 16, 49], RAMPA = 4;
function nivel(chao) {
  const zd = Math.max(...[...PISCINA, ...INFANTIL].map(p => chao(...W(...p)))) + .12;
  return { zd, h: (u, v) => { const g = chao(...W(u, v)) + .11, d = Math.hypot(Math.max(DEQUE[0] - u, 0, u - DEQUE[1]), Math.max(DEQUE[2] - v, 0, v - DEQUE[3])); if (d >= RAMPA) return g; const t = d / RAMPA; return Math.max(g, zd - (zd - g) * t * t * (3 - 2 * t)); } };
}
// cota do deque de madeira do quiosque (topo das tábuas)
const deque = h => Math.max(h(20, 25.5), h(32.5, 25.5), h(26, 12)) + .14;

const CONC = [162, 159, 151], CONC2 = [132, 129, 122], BRANCO = [236, 236, 232], AZUL = [34, 66, 132], VERDE = [64, 128, 82], ACO = [170, 176, 178], POSTE = [62, 58, 54], MADEIRA = [128, 88, 58], TELHAC = [166, 96, 66], VJ = [44, 56, 70];

export const montaConcordia = ({ chao }) => function* ({ poe, bate, bateP, troca, solta, arvore: plantar, acaba }) {
  const t0 = performance.now(), { zd, h: H0 } = nivel(chao), Z = (u, v) => H0(u, v) - .11, nova = () => new Obra(OX, OY, ANG, 0);   // z0 = 0: alturas absolutas
  let O = nova(), tris = 0;
  const cx = (u0, u1, v0, v1, z0, z1, cor, m, ct, mt) => O.caixa(u0, u1, v0, v1, z0, z1, cor, m, ct, mt);
  const barra = (a, b, r, cor, n = 4) => { const de = O.n.length; tubo(O, a, b, r, r, cor, n); if (r > .015) O.inteira(de); };      // mastro, alambrado e fita da rede não somem de longe; o fio da rede (1 a 2 cm) some
  // cerca de postes e fios acompanhando o terreno; muro = altura da mureta cheia
  const cerca = (pts, h, passo, fios, muro = 0, corm = BRANCO, cor = VERDE) => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / passo));
      for (let k = 0; k < n; k++) {
        const u = a[0] + (b[0] - a[0]) * k / n, v = a[1] + (b[1] - a[1]) * k / n, U = a[0] + (b[0] - a[0]) * (k + 1) / n, V = a[1] + (b[1] - a[1]) * (k + 1) / n, z = Z(u, v), zz = Z(U, V), d = Math.hypot(U - u, V - v), nu = -(V - v) / d * .11, nv = (U - u) / d * .11;
        if (muro) { O.pol([[u + nu, v + nv, z - .6], [U + nu, V + nv, zz - .6], [U + nu, V + nv, zz + muro], [u + nu, v + nv, z + muro]], corm); O.pol([[U - nu, V - nv, zz - .6], [u - nu, v - nv, z - .6], [u - nu, v - nv, z + muro], [U - nu, V - nv, zz + muro]], corm); O.pol([[u + nu, v + nv, z + muro], [U + nu, V + nv, zz + muro], [U - nu, V - nv, zz + muro], [u - nu, v - nv, z + muro]], VERDE); }
        barra([u, v, z - .4], [u, v, z + h], .05, cor);
        for (let f = 1; f <= fios; f++) { const q = muro + (h - muro) * f / fios - .04; barra([u, v, z + q], [U, V, zz + q], .016, ACO, 3); }
      }
    }
  };
  const poste = (u, v, h) => { const z = Z(u, v), de = O.n.length; barra([u, v, z - .4], [u, v, z + h], .11, POSTE, 6); cx(u - .9, u + .9, v - .05, v + .05, z + h - .12, z + h, POSTE); for (const d of [-.7, -.25, .25, .7]) cx(u + d - .17, u + d + .17, v - .16, v + .16, z + h, z + h + .2, [214, 216, 210]); O.inteira(de); };
  const TU = 55.6, TV = 20.2;   // torre branca
  const contorno = (pts, zt) => bateP(pts.map(p => W(...p)), zt), redondo = (u, v, r, zt) => contorno(Array.from({ length: 14 }, (_, i) => [u + r * Math.cos(i * Math.PI / 7), v + r * Math.sin(i * Math.PI / 7)]), zt);   // colisão pelo contorno exato
  const moita = (u, v, r, cor) => O.esfera(u, v, Z(u, v) + r * .5, r, cor, .75);

  yield;
  // ---------- salão social de concreto aparente, com os quatro arcos virados para a piscina ----------
  {
    const u0 = -2.6, u1 = 44.2, v0 = 58, v1 = 80.4, z = Math.max(Z(u0, v0), Z(u1, v0), Z(u1, v1), Z(u0, v1)), H = 9.6;
    cx(u0, u1, v0, v1, z - 3, z + H, CONC, TINTA, [142, 139, 132]);
    let sm = 7; const sor = () => ((sm = sm * 16807 % 2147483647) / 2147483647);
    yield;
    for (const [w, l] of O.faces(u0, u1, v0, v1)) { for (let i = 0; i < l * 2.2; i++) { const x = sor() * (l - 2.4), y = sor() * (H - 1), t = (sor() - .5) * 18; w.placa(x, x + .6 + sor() * 1.8, z + y, z + y + .25 + sor() * .6, .004 + (i % 5) * .001, CONC.map(c => c + t | 0)); } for (let h = .7; h < H - .2; h += .7) w.placa(0, l, z + h, z + h + .05, .012, CONC2); w.caixa(-.15, l + .15, z + H - .5, z + H + .45, 0, .25, [174, 171, 163]); }
    const F = O.par(u0, v0, 1, 0), L = u1 - u0;
    [[5.6, 4.3], [16.3, 4.6], [27.4, 5], [39.4, 5.6]].forEach(([c, a], i) => {
      const b = 5.2 + i * .55, arco = (k, s) => [c + (a + s) * Math.cos(k * Math.PI / 14), z + (b + s) * Math.sin(k * Math.PI / 14)];
      F.o.pol(Array.from({ length: 15 }, (_, k) => F.p(...arco(k, 0), .06)), [28, 36, 48], VIDRO);
      for (let k = 0; k < 14; k++) F.perfil([arco(k, 0), arco(k, .45), arco(k + 1, .45), arco(k + 1, 0)], 0, .55, [184, 180, 172]);
      for (let k = -3; k <= 3; k++) { const x = c + k * a / 3.6, h = b * Math.sqrt(1 - (k / 3.6) ** 2); F.caixa(x - .045, x + .045, z, z + h, .06, .13, [176, 178, 176]); }
      for (const h of [1.3, 3]) { const m = a * Math.sqrt(1 - (h / b) ** 2); F.caixa(c - m, c + m, z + h, z + h + .08, .06, .14, [176, 178, 176]); }
      if (i === 3) { F.caixa(c - a - .6, c + a + .6, z + 2.55, z + 2.95, 0, 1.6, [188, 184, 176]); for (const h of [3.45, 3.95]) F.caixa(c - a - .6, c + a + .6, z + h, z + h + .08, 1.5, 1.58, BRANCO); for (let x = c - a - .55; x <= c + a + .6; x += 1.15) F.caixa(x - .04, x + .04, z + 2.95, z + 4.03, 1.5, 1.58, BRANCO); }
    });
    // taludes gramados entre os arcos, como contrafortes
    yield;
    for (const c of [.9, 10.9, 21.8, 33.1, L - 1.4]) { const q = (du, d, h) => F.p(c + du, z + h, d), a = q(-1.5, 3.2, -.4), b = q(1.5, 3.2, -.4), d = q(.5, .1, 2.3), e = q(-.5, .1, 2.3), f = q(-1.5, 0, -.4), g = q(1.5, 0, -.4); O.pol([a, b, d, e], [78, 122, 54]); O.pol([a, e, f], [70, 110, 48]); O.pol([b, g, d], [70, 110, 48]); }
    // cobertura em quatro abóbadas rasas
    yield;
    for (let i = 0; i < 4; i++) { const a = u0 + .5 + i * 10.6, w = 10.2, pt = k => [a + w * k / 6, z + H + .12 + Math.sin(k * Math.PI / 6) * .85]; for (let k = 0; k < 6; k++) { const [p, q] = [pt(k), pt(k + 1)]; O.pol([[p[0], v0 + .7, p[1]], [q[0], v0 + .7, q[1]], [q[0], v1 - .5, q[1]], [p[0], v1 - .5, p[1]]], [170, 170, 164], METAL); } for (const v of [v0 + .7, v1 - .5]) O.pol(Array.from({ length: 7 }, (_, k) => [pt(k)[0], v, pt(k)[1]]), CONC2); }
    // fundos e laterais: janelas corridas e a porta lateral
    const Tr = O.par(u1, v1, -1, 0), Es = O.par(u0, v1, 0, -1), Di = O.par(u1, v0, 0, 1);
    yield;
    for (let x = 3; x < L - 4; x += 6.4) for (const h of [1.2, 4.6]) Tr.fita(x, x + 3.6, z + h, z + h + 1.4, 1.2, { cor: VJ, quadro: [150, 150, 144], div: 0 });
    yield;
    for (const w of [Es, Di]) for (let x = 2.5; x < 18; x += 5.4) w.fita(x, x + 3, z + 5.2, z + 6.8, 1, { cor: VJ, quadro: [150, 150, 144], div: 0 });
    Es.placa(9, 13.4, z - .2, z + 2.8, .05, [60, 44, 34], TINTA); Es.caixa(8, 14.4, z + 3, z + 3.3, 0, 1.8, [184, 180, 172]);
    // torre redonda de concreto na ponta leste
    O.tronco(45.6, 59.6, 1.75, 1.75, z - 2, z + 13.2, 14, CONC); O.tronco(45.6, 59.6, 2, 2, z + 13.2, z + 13.8, 14, CONC2); barra([45.6, 59.6, z + 13.8], [45.6, 59.6, z + 17], .04, ACO);
    bate(O, u0 - .3, u1, v0 - .55, v1, z + H + 1); bate(O, u0 - 1.8, u0, v1 - 14.4, v1 - 8, z + 3.3); bate(O, u0 + 39.4 - 6.2, u0 + 39.4 + 6.2, v0 - 1.65, v0, z + 4.05); redondo(45.6, 59.6, 2, z + 13.8);
    yield;
    for (const c of [.9, 10.9, 21.8, 33.1, L - 1.4]) bate(O, u0 + c - 1.1, u0 + c + 1.1, v0 - 2, v0, z + 1.8);
  }

  yield;
  // ---------- prédio branco e azul, com a torre redonda (nome do clube na fachada, visto em foto; a placa ACADEMIA foi vista pelo construtor e não confirmada na reauditoria) ----------
  {
    const z = Math.max(...NOVO.map(p => Z(...p)));
    const area = NOVO.reduce((s, p, i) => { const q = NOVO[(i + 1) % NOVO.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0), r = area < 0 ? [...NOVO].reverse() : NOVO;
    const beiral = f => f ? r.map(p => { const d = Math.hypot(p[0] - 61, p[1] - 37); return [p[0] + (p[0] - 61) / d * f, p[1] + (p[1] - 37) / d * f]; }) : r;
    const faixa = (z0, z1, cor, f = 0) => { const q = beiral(f); for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; O.pol([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], cor); } };
    faixa(z - 3, z + 6.3, BRANCO); faixa(z + 6.3, z + 7.5, AZUL, .35); faixa(z + 3.25, z + 3.5, AZUL, .3);
    yield;
    for (const t of THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(...p)), [])) { const [a, b, c] = t.map(i => r[i]), o = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [a, c, b]; O.pol(o.map(p => [p[0], p[1], z + 7.05]), [78, 82, 90], METAL); }
    yield;
    for (let i = 0; i < r.length; i++) {
      yield;
      const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 5) continue;
      const w = O.par(a[0], a[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l);
      if ((a[0] + b[0]) / 2 < 52) { w.fita(.5, l - .5, z + .15, z + 2.75, 1.5, { cor: VJ, quadro: [200, 204, 204], div: .2 }); w.fita(1.2, l - 1.2, z + 3.9, z + 5.2, 1.9, { cor: VJ, quadro: BRANCO, div: 0 }); // pergolado de madeira escura com cobertura translúcida
        const ESCURA = [70, 46, 32]; w.caixa(0, l, z + 2.8, z + 2.96, 1.42, 1.56, ESCURA); w.caixa(0, l, z + 2.86, z + 3, 0, .12, ESCURA); for (let x = .1; x <= l; x += .75) w.caixa(x - .04, x + .04, z + 2.96, z + 3.08, 0, 1.75, ESCURA); for (let x = .1; x < l; x += 2.9) { w.caixa(x - .07, x + .07, z - .5, z + 2.8, 1.42, 1.56, ESCURA); O.pol([w.p(x, z + 3.09, 0), w.p(Math.min(x + 2.8, l), z + 3.09, 0), w.p(Math.min(x + 2.8, l), z + 3.06, 1.65), w.p(x, z + 3.06, 1.65)], [168, 188, 192], VIDRO); }
        contorno([[0, 0], [l, 0], [l, 1.75], [0, 1.75]].map(([x, d]) => w.p(x, 0, d).slice(0, 2)), z + 3.1); }
      else for (const h of [.9, 4.1]) for (let x = .8; x < l - 2; x += 3.1) w.fita(x, x + 2.4, z + h, z + h + 1.6, 1.2, { cor: VJ, quadro: BRANCO, div: .3 });
    }
    // painéis solares no telhado, levemente inclinados
    yield;
    for (const [a, b, c, d] of [[60.5, 64.4, 34.5, 39], [65, 69, 34.5, 39], [65, 69, 28.8, 33.6], [65, 69, 23.4, 28], [70.2, 73.3, 31, 39.5], [73.8, 76.9, 31, 39.5], [70.2, 73.3, 22.5, 30], [73.8, 76.9, 22.5, 30]]) { O.pol([[a, c, z + 7.25], [b, c, z + 7.25], [b, d, z + 7.75], [a, d, z + 7.75]], [30, 40, 66], VIDRO); for (let v = c; v <= d; v += (d - c) / 4) { const h = z + 7.27 + .5 * (v - c) / (d - c); barra([a, v, h], [b, v, h], .025, ACO, 3); } }
    // torre branca com topo azul, do lado das quadras
    O.tronco(TU, TV, 2.7, 2.7, z - 2, z + 9.2, 18, BRANCO); O.tronco(TU, TV, 2.76, 2.76, z + 9.2, z + 11.6, 18, AZUL); O.tronco(TU, TV, 2.86, 2.86, z + 11.6, z + 11.85, 18, [190, 194, 196]); barra([TU, TV, z + 11.8], [TU, TV, z + 15.2], .045, ACO);
    cx(TU - .9, TU + .9, TV - 2.82, TV - 2.5, z - 1, z + 2.5, VJ, VIDRO);   // porta da academia
    yield;
    for (const [a, b] of [[52, 45], [52, 49], [55, 27], [56, 33]]) cx(a - .7, a + .7, b - .5, b + .5, z + 7.05, z + 7.7, [206, 208, 206]);
    contorno(r, z + 7.75); contorno(beiral(.35), z + 7.75);   redondo(TU, TV, 2.86, z + 11.85);   // paredes, beiral (o radial entra nas reentrâncias) e torre
  }

  yield;
  // ---------- galpão ao norte do Beco São Leopoldo (telhado de duas águas visto de cima; paredes estimadas) ----------
  { const z = Math.max(Z(46, 66.5), Z(70, 79)); cx(46, 70, 66.8, 79, z - 3, z + 3, BRANCO); O.aguas2(46, 70, 66.8, 79, z + 3, 1.7, [150, 148, 144], METAL, .5, BRANCO); const w = O.par(46, 66.8, 1, 0); for (let x = 2; x < 22; x += 3.8) w.fita(x, x + 2, z + 1.2, z + 2.3, 1, { cor: VJ, quadro: BRANCO, div: 0 }); w.placa(22.2, 23.6, z - .3, z + 2.2, .05, AZUL, TINTA); bate(O, 45.5, 70.5, 66.3, 79.5, z + 4.7); }

  yield;
  // ---------- portaria na Rua Abraham Lincoln ----------
  {
    const u0 = -2.2, u1 = 3.6, v0 = -.6, v1 = 13, z = Math.max(Z(u0, v0), Z(u0, v1));
    cx(u0, u1, v0, v1, z - 3, z + 3.3, BRANCO, TINTA, [88, 90, 96], METAL);
    const w = O.par(u0, v1, 0, -1);   // fachada para a rua
    w.caixa(-.15, 13.75, z + 2.55, z + 3.5, 0, .22, AZUL); w.fita(6.4, 11.4, z + .9, z + 2.2, 1.25, { cor: VJ, quadro: BRANCO, div: 0 }); w.placa(3.6, 5.2, z - .4, z + 2.3, .04, [66, 70, 80], TINTA); w.placa(4.1, 4.7, z + 1.2, z + 2, .06, [40, 52, 66], VIDRO); for (const h of [1.05, 1.95]) { w.disco(12.6, z + h, .3, .06, VJ, VIDRO, 12); w.anel(12.6, z + h, .3, .38, .09, BRANCO, 12); }
    bate(O, u0 - .22, u1, v0 - .15, v1 + .15, z + 3.5);
      }

  yield;
  // ---------- quiosque de telhas com deque ----------
  {
    const z = deque(H0) - .22;
    cx(20, 32.5, 12, 25.6, z - 2, z + .22, [112, 78, 54]); for (let v = 12.5; v < 25.4; v += .8) cx(20.02, 32.48, v, v + .05, z + .22, z + .235, [86, 58, 40]);
    yield;
    for (const u of [22, 26, 30]) for (const v of [14.5, 23.5]) cx(u - .18, u + .18, v - .18, v + .18, z + .2, z + 2.9, [156, 150, 140]);
    yield;
    for (const v of [14.5, 23.5]) cx(21.6, 30.4, v - .1, v + .1, z + 2.75, z + 2.95, MADEIRA);
    O.aguas2(22, 30, 14.5, 23.5, z + 2.95, 1.9, TELHAC, TELHA, 1.2, [120, 150, 164]);
    yield;
    for (const u of [22, 30]) { barra([u, 14.5, z + 2.95], [u, 19, z + 4.85], .09, MADEIRA); barra([u, 23.5, z + 2.95], [u, 19, z + 4.85], .09, MADEIRA); barra([u, 19, z + 2.95], [u, 19, z + 4.85], .08, MADEIRA); }
    cx(27.8, 29.8, 15, 23, z + .22, z + 2.9, BRANCO); O.par(22.5, 23, 1, 0).placa(0, 5, z + 1.1, z + 2.6, .02, [70, 96, 110], VIDRO);
    yield;
    for (const [u, v] of [[23, 17], [25.5, 20.5]]) { O.tronco(u, v, .08, .08, z, z + .75, 6, ACO); O.tronco(u, v, .6, .6, z + .75, z + .8, 10, MADEIRA); }
    bate(O, 20.8, 31.2, 13.3, 24.7, z + 4.95);
  }

  yield;
  // ---------- piscinas: borda, escadas, blocos de partida, bandeirinhas e escorregadores ----------
  const borda = (pts, z, l) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, h = l / 2; O.prisma([[a[0] - ux * h - uy * h, a[1] - uy * h + ux * h], [a[0] - ux * h + uy * h, a[1] - uy * h - ux * h], [b[0] + ux * h + uy * h, b[1] + uy * h - ux * h], [b[0] + ux * h - uy * h, b[1] + uy * h + ux * h]], z - 1.4, z + (i % 3) * .003, [214, 186, 146]); } };
  const zp = zd + .035, zi = zd + .035;   // bordas rentes ao deque
  borda(PISCINA, zp, .5); borda(INFANTIL, zi, .4);
  yield;
  for (const [u, v] of [[24, 45.5], [44, 45.5], [44, 20]]) { const s = v > 30 ? -1 : 1; for (const d of [-.3, .3]) { barra([u + d, v - s * .45, zp], [u + d, v - s * .45, zp + .85], .035, ACO, 5); barra([u + d, v - s * .45, zp + .85], [u + d, v + s * .35, zp + .85], .035, ACO, 5); barra([u + d, v + s * .35, zp + .85], [u + d, v + s * .35, zp - .1], .035, ACO, 5); } }
  yield;
  for (let i = 0; i < 6; i++) { const v = 32.2 + i * 2.41; cx(46.3, 46.8, v - .3, v + .3, zp - .6, zp + .3, BRANCO); cx(46.15, 46.85, v - .33, v + .33, zp + .3, zp + .42, AZUL); }
  yield;
  for (const u of [27, 42]) { for (const v of [30.5, 46]) barra([u, v, zp - .5], [u, v, zp + 2.1], .045, ACO, 5); barra([u, 30.5, zp + 2.05], [u, 46, zp + 2.05], .012, ACO, 3); for (let i = 0; i < 20; i++) { const v = 31 + i * .74; O.pol([[u, v, zp + 2.04], [u, v + .42, zp + 2.04], [u, v + .21, zp + 1.66]], i % 2 ? BRANCO : [30, 70, 170]); } }
  yield;
  for (const [u, v] of [[5.6, 33], [9.6, 33.6]]) { cx(u - .55, u + .55, v - .1, v + .9, zi - .6, zi + 1.35, [204, 44, 40]); O.pol([[u - .4, v - .1, zi + 1.35], [u - .4, v - 2.5, zi + .05], [u + .4, v - 2.5, zi + .05], [u + .4, v - .1, zi + 1.35]], [224, 52, 44]); for (const d of [-.5, .5]) barra([u + d, v + .4, zi + 1.3], [u + d, v + .4, zi + 2.1], .05, [224, 52, 44]); barra([u - .5, v + .4, zi + 2.1], [u + .5, v + .4, zi + 2.1], .05, [224, 52, 44]); }
  yield;
  cerca([[14.5, 48.2], [46, 48.2]], 1.05, 2.2, 2, 0, BRANCO, BRANCO);

  yield;
  // ---------- guarda-sóis, espreguiçadeiras, mesas e bancos ----------
  const sombra = (u, v, cor) => { const z = Z(u, v); barra([u, v, z], [u, v, z + 2.35], .04, ACO, 5); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, b = a + Math.PI / 4; O.pol([[u + 1.5 * Math.cos(a), v + 1.5 * Math.sin(a), z + 2], [u + 1.5 * Math.cos(b), v + 1.5 * Math.sin(b), z + 2], [u, v, z + 2.55]], k % 2 ? cor : BRANCO); } };
  const deita = (u, v, a) => { const z = Z(u, v), c = Math.cos(a), s = Math.sin(a), q = (x, y, h) => [u + x * c - y * s, v + x * s + y * c, z + h]; O.pol([q(-.6, -.34, .38), q(1, -.34, .38), q(1, .34, .38), q(-.6, .34, .38)], BRANCO); O.pol([q(-1.1, -.34, .86), q(-.6, -.34, .38), q(-.6, .34, .38), q(-1.1, .34, .86)], BRANCO); for (const x of [-.5, .9]) for (const y of [-.3, .3]) barra(q(x, y, 0), q(x, y, .38), .025, ACO, 3); };
  yield;
  for (const [u, v] of [[17, 43], [17, 35], [30, 49.6], [39, 49.6]]) sombra(u, v, [226, 214, 178]);
  yield;
  for (const [u, v, a] of [[18, 41, 0], [18, 38, 0], [18, 45, .1], [23, 49.4, -1.57], [26, 49.4, -1.57], [33, 49.8, -1.57], [35.5, 49.8, -1.57], [42, 49.6, -1.57], [16.5, 25, .4], [16, 28.5, .1], [2, 43.6, -1.4], [5.5, 43.8, -1.6]]) deita(u, v, a);
  yield;
  for (const [u, v] of [[10, 45], [13, 47], [52, 9]]) { const z = Z(u, v); O.tronco(u, v, .05, .05, z, z + .72, 5, BRANCO); O.tronco(u, v, .5, .5, z + .72, z + .76, 10, BRANCO); for (const d of [-.85, .85]) { cx(u + d - .25, u + d + .25, v - .25, v + .25, z + .4, z + .46, BRANCO); cx(u + d * 1.25 - .04, u + d * 1.25 + .04, v - .25, v + .25, z + .46, z + .9, BRANCO); barra([u + d, v, z], [u + d, v, z + .42], .04, BRANCO, 4); } }
  yield;
  for (const u of [12, 23, 52, 76]) { const z = Z(u, 8.5); cx(u - .9, u + .9, 8.2, 8.75, z + .4, z + .48, MADEIRA); cx(u - .9, u + .9, 8.7, 8.78, z + .55, z + .85, MADEIRA); for (const d of [-.7, .7]) cx(u + d - .05, u + d + .05, 8.25, 8.7, z - .2, z + .4, POSTE); }

  yield;
  // ---------- parquinho na grama sintética ----------
  {
    const z = Z(38, 3), CR = [[220, 60, 50], [246, 190, 40], [44, 120, 200], [70, 160, 80], [130, 70, 160], [238, 120, 40]];
    yield;
    for (const [u, v, i] of [[36, 3.9, 3], [39.4, 3.9, 2]]) { for (const a of [-.8, .8]) for (const b of [-.8, .8]) cx(u + a - .07, u + a + .07, v + b - .07, v + b + .07, z - .3, z + 2.6, MADEIRA); cx(u - .95, u + .95, v - .95, v + .95, z + 1.2, z + 1.32, CR[i + 1]); O.aguas4(u - .95, u + .95, v - .95, v + .95, z + 2.6, .85, CR[i], .12, TINTA); for (const b of [-.86, .86]) cx(u - .8, u + .8, v + b - .03, v + b + .03, z + 1.75, z + 2.05, CR[i + 2]); }
    cx(37, 38.4, 3.5, 4.3, z + 1.2, z + 1.3, CR[1]);
    O.pol([[35.6, 3, z + 1.3], [35.6, .2, z + .2], [36.4, .2, z + .2], [36.4, 3, z + 1.3]], CR[0]); for (const u of [35.6, 36.4]) barra([u, 3, z + 1.5], [u, .2, z + .4], .07, CR[1], 5); O.pol([[40.3, 3.5, z + 1.3], [43.4, 3.5, z + .2], [43.4, 4.3, z + .2], [40.3, 4.3, z + 1.3]], CR[2]); barra([39.4, 4.9, z + 1.6], [39, 7.2, z + .5], .42, CR[4], 8);
    yield;
    for (const u of [30.2, 34.4]) for (const d of [-.7, .7]) barra([u, 3 + d, z - .2], [u, 3, z + 2.4], .07, CR[5], 5);
    barra([30.2, 3, z + 2.4], [34.4, 3, z + 2.4], .06, CR[3], 6); for (const [u, i] of [[31.2, 1], [32.3, 3], [33.4, 0]]) { for (const d of [-.24, .24]) barra([u + d, 3, z + .55], [u + d, 3, z + 2.4], .012, ACO, 3); cx(u - .3, u + .3, 2.86, 3.14, z + .5, z + .58, CR[i]); }
  }

  yield;
  // ---------- jardim: canteiros, arbustos, árvores e palmeiras de tronco caiado ----------
  const palma = (u, v, h, k) => { const z = Z(u, v); O.tronco(u, v, .2, .18, z - .4, z + 1.4, 6, BRANCO); O.tronco(u, v, .18, .13, z + 1.4, z + h, 6, [150, 142, 122]); O.tronco(u, v, .15, .1, z + h, z + h + .8, 6, [96, 134, 58]); for (let i = 0; i < 10; i++) { const a = i * 2.39996 + k, c = Math.cos(a), s = Math.sin(a), e = [.7, .35, 0][i % 3]; let r = .1, q = z + h + .75, t = e; for (let j = 0; j < 3; j++) { const r1 = r + .85 * Math.cos(t), q1 = q + .85 * Math.sin(t), l = [.12, .34, .24][j], l1 = [.34, .24, .02][j]; O.pol([[u + r * c - l * s, v + r * s + l * c, q], [u + r1 * c - l1 * s, v + r1 * s + l1 * c, q1], [u + r1 * c + l1 * s, v + r1 * s - l1 * c, q1], [u + r * c + l * s, v + r * s - l * c, q]], i % 2 ? [66, 118, 46] : [88, 140, 52]); r = r1; q = q1; t -= .55; } } };
  yield;
  [[14.5, 22.5, 6.5], [34, 15, 7.5], [34.5, 11.2, 5.8], [14, 12, 6.8], [19, 27.5, 5.2], [29, 27, 6.2], [46.5, 17.5, 4.5], [47.8, 15.5, 3.8], [1, 46, 5], [13.5, 54.5, 4.6], [33, 55, 3.5], [47.1, 32.4, 5.2], [47.6, 31.3, 4.3], [46.9, 30.3, 3.6]].forEach(([u, v, h], i) => palma(u, v, h, i));
  yield;
  for (let i = 0; i < 26; i++) moita(14.6 + i * 1.25, 10.8 + (i % 2) * .25, .34 + (i % 3) * .08, i % 4 ? [62, 112, 44] : [134, 142, 46]);
  yield;
  for (let i = 0; i < 14; i++) moita(14 + (i % 3) * .8, 22 + i * .75, .42 + (i % 4) * .09, i % 5 ? [58, 104, 42] : [150, 60, 90]);
  yield;
  for (const [u, v, r] of [[8, 14, 2.2], [13, 16, 2.4], [16.5, 20.5, 1.9], [11, 10.5, 1.7]]) plantar(...W(u, v), { tom: .85, altura: 2.2 + 1.65 * r, raio: 1.15 * r, cor: [62, 108, 48], z: Z(u, v) });
  yield;
  for (let v = 20; v < 56; v += 5.6) plantar(...W(-1.7, v), { tom: .85, altura: 3.9, raio: 1.2, cor: [66, 112, 48], z: Z(-1.7, v) });
  // muro do lado da rua (piscinas) e divisas
  yield;
  cerca([[-2.8, 13.2], [-2.8, 57.8]], 2.2, 3, 3, 1.4);
  yield;
  cerca([[76.4, 39.5], [76.4, 60]], 2.4, 4, 2, 2); cerca([[76.4, 67], [76.4, 80]], 2.4, 4, 2, 2);
  yield;
  for (const [v, s] of [[60, 1], [67, -1]]) { const z = Z(76.4, v); cx(76.15, 76.65, v - .25, v + .25, z - .6, z + 2.6, BRANCO); cx(76.3, 76.42, Math.min(v, v + s * 3.2) , Math.max(v, v + s * 3.2), z + 2.15, z + 2.25, POSTE); for (let q = .25; q < 3.2; q += .28) barra([76.36 + q * .0, v + s * q, z + .15], [76.36, v + s * q, z + 2.2], .02, POSTE, 3); } cerca([[76, 80.2], [46, 80.8]], 2.4, 4, 2, 2); cerca([[76.4, 39.5], [137.2, 38.4]], 2.6, 4, 2, 2);
  tris += O.p.length / 9; yield; poe(O); troca(62);

  yield;
  // ---------- quadras de saibro: redes, alambrados, refletores e bancos ----------
  O = nova();
  yield;
  for (const [i, [ua, ub]] of [...SAIBRO, COB].entries()) {
    const um = (ua + ub) / 2, z = Z(um, VREDE), a = um - 6.1, b = um + 6.1;
    yield;
    for (const u of [a, b]) barra([u, VREDE, z - .3], [u, VREDE, z + 1.12], .055, POSTE, 6);
    cx(a, b, VREDE - .025, VREDE + .025, z + .9, z + .99, BRANCO);
    yield;
    for (const h of [.18, .42, .66]) barra([a, VREDE, z + h], [b, VREDE, z + h], .011, [52, 56, 52], 3); for (let u = a + .5; u < b; u += .5) barra([u, VREDE, z + .1], [u, VREDE, z + .92], .008, [52, 56, 52], 3);
    if (i < 7) { const u = um + (ub - ua) / 2 - .9, v = -14 - (i % 2) * 14; cx(u - .35, u + .35, v - 1.1, v + 1.1, Z(u, v) + .4, Z(u, v) + .48, BRANCO); }
  }
  yield;
  for (const u of [-1.4, 16.5, 32.5, 48.9, 69, 84.3, 107.2, 121.6, 135.8]) for (const v of [-38.5, VREDE, -3.6]) poste(u, v, 9);
  yield;
  cerca([[-2.6, -1.6], [6, -1.6]], 3.6, 3.4, 4); cerca([[9, -1.6], [46, -1.6]], 3.6, 3.4, 4); yield; cerca([[53.5, -1.6], [80, -1.6]], 3.6, 3.4, 4); cerca([[108, -1.6], [137, -1.6]], 3.6, 3.4, 4);
  yield;
  for (const u of [50, 107]) cerca([[u, -36.5], [u, -4]], 1.6, 3.6, 3);
  yield;
  cerca([[-2.8, -40.8], [137.2, -40.8]], 4, 3.4, 4, 1.7); yield; cerca([[-2.8, -40.6], [-2.8, -.8]], 4, 3.4, 4, 1.7); yield; cerca([[137.2, -40.8], [137.2, 38.4]], 3, 4, 3, 1.7);
  // quadra coberta: pilares treliçados, telhado metálico de duas águas com painéis solares e fechamentos verdes nas pontas
  {
    const [u0, u1] = COB, um = (u0 + u1) / 2, v0 = -39, v1 = 1, z = Math.max(Z(u0, v0), Z(u1, v1), Z(u0, v1), Z(u1, v0)), h = 8, c = 1.8, TR = [196, 200, 198];
    yield;
    for (let v = v0 + .4; v <= v1; v += (v1 - v0 - .8) / 6) {
      yield;
      for (const u of [u0 + .3, u1 - .3]) { for (const d of [-.22, .22]) barra([u, v + d, Z(u, v) - .4], [u, v + d, z + h], .065, TR, 5); for (let q = .3; q < h - .5; q += .9) barra([u, v - .22, z + q], [u, v + .22, z + q + .45], .025, TR, 3); }
      barra([u0 + .3, v, z + h - .55], [u1 - .3, v, z + h - .55], .06, TR); barra([u0, v, z + h], [um, v, z + h + c], .07, TR); barra([um, v, z + h + c], [u1, v, z + h], .07, TR);
      for (let k = 1; k < 8; k++) { const u = u0 + (u1 - u0) * k / 8, t = z + h + c * (1 - Math.abs(k - 4) / 4); barra([u, v, z + h - .55], [u, v, t], .025, TR, 3); }
    }
    yield;
    for (const u of [u0 + .3, u1 - .3]) barra([u, v0, z + h], [u, v1, z + h], .08, TR);
    const zr = u => z + h + .1 + c * (1 - Math.abs(u - um) / (um - u0));
    yield;
    for (const [a, b] of [[u0, um], [um, u1]]) O.pol([[a, v0, zr(a)], [b, v0, zr(b)], [b, v1, zr(b)], [a, v1, zr(a)]], [176, 180, 180], METAL);
    yield;
    for (const [a, b] of [[um - 5.2, um - .35], [um + .35, um + 5.2]]) { O.pol([[a, v0 + 6, zr(a) + .09], [b, v0 + 6, zr(b) + .09], [b, v1 - 5, zr(b) + .09], [a, v1 - 5, zr(a) + .09]], [30, 40, 66], VIDRO); for (let v = v0 + 6; v <= v1 - 5; v += 2.9) barra([a, v, zr(a) + .11], [b, v, zr(b) + .11], .025, ACO, 3); }
    yield;
    for (const v of [v0 + .4, v1 - .4]) { O.pol([[u0 + .3, v, z + h], [u1 - .3, v, z + h], [um, v, z + h + c]], [86, 160, 104]); O.pol([[u0 + .3, v, z + 4.2], [u1 - .3, v, z + 4.2], [u1 - .3, v, z + h], [u0 + .3, v, z + h]], [96, 172, 112]); for (let u = u0 + .3; u < u1; u += 2.1) cx(u - .04, u + .04, v - .04, v + .04, z + 4.2, z + h, TR); }
    bate(O, u0, u1, v0, v1, z + h + c + .2);
  }
  yield;
  // quadra poliesportiva (piso verde-azulado): traves, tabelas de basquete e alambrado
  yield;
  for (const [v, s] of [[7.2, 1], [31.3, -1]]) {
    const z = Z(91, v); for (const u of [89.5, 92.5]) barra([u, v, z - .3], [u, v, z + 2.05], .05, BRANCO, 6); barra([89.5, v, z + 2.05], [92.5, v, z + 2.05], .05, BRANCO, 6); for (let u = 89.8; u < 92.5; u += .4) barra([u, v, z + 2.05], [u, v - s * .8, z + .05], .007, BRANCO, 3);
    barra([91, v - s * 1.1, z - .3], [91, v - s * 1.1, z + 3.3], .08, ACO, 6); barra([91, v - s * 1.1, z + 3.1], [91, v - s * .1, z + 3.2], .05, ACO, 4); cx(90.1, 91.9, v - .05, v + .02, z + 2.85, z + 3.9, BRANCO); cx(90.75, 91.25, v + s * .05 - .02, v + s * .05 + .02, z + 3.05, z + 3.1, [214, 88, 36]);
  }
  yield;
  cerca([[83.8, 4.6], [97.8, 4.6], [97.8, 34.6], [83.8, 34.6], [83.8, 4.6]], 4, 3.5, 4);
  yield;
  // cobertura de telhas avermelhadas entre a quadra verde e a areia (uso estimado: descanso)
  yield;
  for (const [a, b] of [[6.8, 14], [14.4, 20], [20.3, 25.8], [26.3, 33.4]]) { const z = Math.max(Z(99, a), Z(108, b)); for (const u of [99.6, 107.2]) for (const v of [a + .3, b - .3]) cx(u - .09, u + .09, v - .09, v + .09, z - 1, z + 2.7, MADEIRA); O.aguas2(99.3, 107.5, a, b, z + 2.7, .9, [150, 76, 62], TELHA, .25, MADEIRA); for (const v of [a + 1.6, b - 1.6]) cx(101.5, 105, v - .25, v + .25, z + .4, z + .48, MADEIRA); bate(O, 99.05, 107.75, a - .25, b + .25, z + 3.7); }
  yield;
  // quadras de areia: redes, fitas e refletores
  yield;
  for (const v of AREIAS) {
    const z = Z(120.5, v);
    yield;
    for (const d of [-4.4, 4.4]) barra([120.5, v + d, z - .3], [120.5, v + d, z + 1.85], .06, POSTE, 6);
    yield;
    for (const h of [.95, 1.2, 1.45]) barra([120.5, v - 4.4, z + h], [120.5, v + 4.4, z + h], .01, [40, 44, 48], 3); barra([120.5, v - 4.4, z + 1.7], [120.5, v + 4.4, z + 1.7], .035, BRANCO, 4); for (let w = v - 4; w <= v + 4; w += .5) barra([120.5, w, z + .95], [120.5, w, z + 1.7], .007, [40, 44, 48], 3);
    yield;
    for (const d of [-4, 4]) cx(112.5, 128.5, v + d - .03, v + d + .03, z + .1, z + .13, [44, 96, 170]); for (const u of [112.5, 128.5]) cx(u - .03, u + .03, v - 4, v + 4, z + .1, z + .13, [44, 96, 170]);
  }
  yield;
  for (const u of [110, 131]) for (const v of [3, 19.4, 36]) poste(u, v, 7.5);
  yield;
  cerca([[108.4, 1], [108.4, 37.6]], 1.2, 3.6, 3); for (let v = 10; v < 31; v += 2.6) O.pol([[136.9, v, Z(136.9, v) + 1.75], [136.9, v + 2.4, Z(136.9, v) + 1.75], [136.9, v + 2.4, Z(136.9, v) + 3], [136.9, v, Z(136.9, v) + 3]], (v / 2.6 | 0) % 2 ? [30, 70, 150] : [44, 130, 190]);
  tris += O.p.length / 9; yield; poe(O); troca(80); acaba(); solta();

  yield;
  // tira os prédios genéricos do terreno (inclusive o que o levantamento pôs em cima das quadras): marca ladrilhos abaixo do chão, sem colisão
  const G = new Obra(OX, OY, ANG, -60);
  yield;
  for (let u = -3; u < 141; u += 9) for (let v = -41; v < 81; v += 9) if (den(LOTE, u + 4.5, v + 4.5)) bate(G, u, u + 9, v, v + 9, 0);
  window.concordia3d = { tri: Math.round(tris), malhas: 2, ms: Math.round(performance.now() - t0) };
};

// ---------- piso: canvas no eixo do clube, sobre malha de 3 m que acompanha o terreno ----------
const PU = [-3.6, 142], PV = [-41.6, 82.6];
function* piso(chao, toque) {
  const { h } = nivel(chao), la = toque ? 1024 : 2048, lu = PU[1] - PU[0], lv = PV[1] - PV[0], cv = document.createElement('canvas'); cv.width = la; cv.height = Math.round(la * lv / lu); const g = cv.getContext('2d', { willReadFrequently: true }), k = la / lu;   // desenho no processador: na placa, os milhares de grãos sob recorte travavam 1,5 s
  g.setTransform(k, 0, 0, -k, -PU[0] * k, PV[1] * k);
  let s = 41; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const ret = (u0, u1, v0, v1, c) => { g.fillStyle = c; g.fillRect(u0, v0, u1 - u0, v1 - v0); };
  const risco = (c, e) => { g.strokeStyle = c; g.lineWidth = e; }, lin = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  const grao = (u0, u1, v0, v1, n, c, t) => { for (let i = 0; i < n; i++) { g.fillStyle = c[i % c.length]; g.fillRect(u0 + rn() * (u1 - u0 - t), v0 + rn() * (v1 - v0 - t), t, t); } };
  const grama = (u0, u1, v0, v1) => { ret(u0, u1, v0, v1, '#5d8a3a'); grao(u0, u1, v0, v1, Math.round((u1 - u0) * (v1 - v0) * 3), ['#537f33', '#699643'], .28); };
  g.save(); g.beginPath(); LOTE.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.clip();
  ret(-4, 143, -42, 83, '#c0ab8b'); yield; grao(-3, 77, 0, 82, 9000, ['#b39d7e', '#cbb797'], .3); yield;
  risco('rgba(90,72,52,.22)', .06); for (let u = -3; u < 77; u += 1.6) lin(u, 0, u, 58);
  grama(-2.6, 18, 41, 57); grama(46.5, 50, 50, 57.6); grama(13, 20, 22, 29); grama(5, 20, 10, 24); grama(14, 47, 10.2, 11.6); grama(-2.6, 0, 16, 41); grama(77.5, 83.8, 3, 38); grama(9.5, 20, 0, 6); grama(58.5, 72.6, 1, 7.6);
  // piscina: moldura de lajotas claras
  g.save(); risco('#dcc9a6', 3.6); g.lineJoin = 'miter'; for (const p of [PISCINA, INFANTIL]) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.stroke(); } risco('rgba(110,86,58,.35)', .05); for (let u = 19; u < 49; u += .9) for (const [a, b] of [[46, 48], [28.6, 30.8]]) lin(u, a, u, b); g.restore();
  ret(47.5, 76.6, 61.2, 66, '#7d7b76');   // fim do Beco São Leopoldo (OSM), que entra pelo portão nordeste (portão suposto: o beco chega até ali no mapa, mas não foi visto em foto)
  yield;
  // grama sintética do parquinho
  ret(26, 48, -.6, 6.8, '#6c9446'); grao(26, 48, -.6, 6.8, 900, ['#5f8a3c', '#77a04e'], .2);
  // passeio ao longo das quadras, com grelha de drenagem
  ret(-3, 85, -2.4, -.6, '#b5a083'); risco('#777068', .28); lin(-3, -1.1, 84, -1.1);
  // quadra poliesportiva
  ret(83.8, 97.8, 4.6, 34.6, '#2c6f66'); ret(85.2, 96.6, 6, 33, '#35a383'); risco('rgba(244,244,236,.9)', .12); g.strokeRect(85.8, 7.2, 10.2, 24.1); lin(85.8, 19.25, 96, 19.25); g.beginPath(); g.arc(90.9, 19.25, 2.4, 0, 7); g.stroke(); for (const [v, a] of [[7.2, 0], [31.3, Math.PI]]) { g.beginPath(); g.arc(90.9, v, 4.6, a, a + Math.PI); g.stroke(); g.strokeRect(89.1, a ? v - 4.6 : v, 3.6, 4.6); }
  yield;
  // areia
  ret(108.4, 136.9, -.6, 38, '#dcc79c'); grao(108.4, 136.8, -.6, 38, 5000, ['#cfb98c', '#e8d6b0', '#c9b285'], .26);
  // saibro e linhas das quadras (sete abertas e a coberta)
  for (const [a, b] of [[-2.7, 49.4], [50.6, 106.8], [107.2, 137]]) { ret(a, b, -40.7, -2.4, '#c2713f'); grao(a, b, -40.7, -2.4, Math.round((b - a) * 110), ['#b56536', '#cd7e4a', '#c87844'], .32); yield; }
  for (const [ua, ub] of [...SAIBRO, COB]) {
    const um = (ua + ub) / 2, vm = VREDE, L = 11.885, lg = 5.485, si = 4.115, sv = 6.4;
    g.fillStyle = 'rgba(225,160,110,.22)'; for (const d of [-L, L]) { g.beginPath(); g.ellipse(um, vm + d, 4, 2, 0, 0, 7); g.fill(); }
    risco('rgba(246,240,228,.95)', .13); g.strokeRect(um - lg, vm - L, 2 * lg, 2 * L); for (const d of [-si, si]) lin(um + d, vm - L, um + d, vm + L); for (const d of [-sv, sv]) lin(um - si, vm + d, um + si, vm + d); lin(um, vm - sv, um, vm + sv);
  }
  risco('#8d8779', .5); for (const u of [16.5, 32.5, 69, 121.6]) lin(u, -40, u, -3);
  // calçada de pedra em zigue-zague na porta da portaria
  ret(-3.6, -2.2, -.6, 13, '#d8d6d0'); risco('#4a4a4e', .2); for (let v = -.6; v < 13; v += .55) { g.beginPath(); for (let i = 0; i <= 4; i++) g.lineTo(-3.6 + i * .36, v + (i % 2) * .34); g.stroke(); }
  g.restore();
  yield;
  // recorta o fundo das piscinas (a borda cobre a emenda)
  g.globalCompositeOperation = 'destination-out'; for (const p of [PISCINA, INFANTIL]) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); }
  yield;
  const P = [], U = [], I = [], nu = Math.ceil(lu / 1.5), nv = Math.ceil(lv / 1.5);
  for (let j = 0; j <= nv; j++) { if (j % 12 === 11) yield; for (let i = 0; i <= nu; i++) { const u = PU[0] + lu * i / nu, v = PV[0] + lv * j / nv, [x, y] = W(u, v); P.push(x, h(u, v), -y); U.push(i / nu, j / nv); } }
  yield;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); ge.setIndex(I); ge.computeVertexNormals();
  yield;
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const m = new THREE.Mesh(ge, new THREE.MeshLambertMaterial({ map: tx, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
}

// ---------- água das duas piscinas, com raias e ondulação ----------
function agua(chao, remendo) {
  const P = [], C = [], c = new THREE.Color();
  const forma = (pts, z, cor) => { c.set(cor); for (const t of THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(...p)), [])) { let [a, b, d] = t.map(i => pts[i]); if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0) [b, d] = [d, b]; for (const p of [a, b, d]) { const [x, y] = W(...p); P.push(x, z, -y); C.push(c.r, c.g, c.b); } } };
  const q = (u0, u1, v0, v1, z, cor) => forma([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], z, cor);
  const zp = nivel(chao).zd - .045, zi = zp;
  forma(PISCINA, zp, 0x2fb4dc); forma(INFANTIL, zi, 0x86d4e0); q(36.2, 45.8, 20.2, 30.8, zp + .008, 0x1c9ccc);
  for (let i = 0; i < 6; i++) { const v = 32.2 + i * 2.41; q(22.6, 44.6, v - .12, v + .12, zp + .025, 0x0d4a78); for (const u of [22.6, 44.6]) q(u - .12, u + .12, v - .55, v + .55, zp + .03, 0x0d4a78); }
  for (let i = 1; i < 6; i++) { const v = 31 + i * 2.41; for (let u = 21.4, n = 0; u < 45.4; u += .8, n++) q(u, u + .55, v - .06, v + .06, zp + .05, n % 6 < 3 ? 0xe8e8e0 : 0x2450b0); }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); ge.computeVertexNormals();
  const mat = remendo(new THREE.MeshLambertMaterial({ vertexColors: true }), 'aguaConcordia', {}, { fCor: 'diffuseColor.rgb *= 1. + .09 * sin(vWP.x * 2.3 + uTempo * 1.4 + sin(vWP.z * 1.7 + uTempo)) * sin(vWP.z * 2.9 - uTempo * 1.1 + sin(vWP.x * 1.3));', fLuz: 'outgoingLight = mix(outgoingLight, vec3(.55,.72,.9), .04 + .4 * pow(1. - abs(normalize(cameraPosition - vWP).y), 4.));' });
  const m = new THREE.Mesh(ge, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; return { m, zp, zi };
}

// ---------- letreiros: um só canvas ----------
function* letreiros(chao) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  yield; const F = '"Barlow Semi Condensed",Arial,sans-serif', txt = (t, y, fundo, cor) => { g.fillStyle = fundo; g.fillRect(0, y, 1024, 96); g.fillStyle = cor; g.font = `700 72px ${F}`; g.fillText(t, 512, y + 50, 990); };
  yield; txt('ESPORTE CLUBE CONCÓRDIA', 0, '#224284', '#f4f4f0'); yield; txt('Esporte Clube Concórdia', 96, '#eeeeea', '#1d3a7a');
  yield; g.fillStyle = '#eeeeea'; g.fillRect(0, 192, 256, 64); g.fillStyle = '#222'; g.font = `700 44px ${F}`; g.fillText('ACADEMIA', 128, 226);
  const P = [], U = [];
  // placa de (u, v) a (u2, v2), lida de quem tem o primeiro ponto à esquerda; faixa do canvas [y0, y1, fração da largura]
  const poe = ([u, v], [u2, v2], z, h, [y0, y1, f = 1]) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [x, y] = W(a ? u2 : u, a ? v2 : v); P.push(x, z + (b - .5) * h, -y); U.push(a * f, 1 - (b ? y0 : y1) / 256); } };
  const zPort = Math.max(chao(...W(-2.2, 3)), chao(...W(-2.2, 17))), zN = Math.max(...NOVO.map(p => chao(...W(...p))));
  yield; poe([-2.47, 15.3], [-2.47, 3.4], zPort + 3.02, .86, [0, 96]);
  yield; { // fachada do prédio novo virada para a piscina
    const a = UV(1035, -357), b = UV(1045, -377), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, pt = s => [(a[0] + b[0]) / 2 + ux * s + uy * .08, (a[1] + b[1]) / 2 + uy * s - ux * .08];
    poe(pt(-5), pt(5), zN + 5.78, .9, [96, 192]);
  }
  yield; poe([54.6, 17.36], [56.6, 17.36], zN + 2.9, .5, [192, 256, .25]);
  yield; const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); ge.computeVertexNormals();
  yield; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  yield; const m = new THREE.Mesh(ge, new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide, emissive: 0x333333, emissiveMap: tx })); m.matrixAutoUpdate = false; m.userData.miudo = 1; return m;
}

// ---------- pessoas genéricas: duas malhas instanciadas (camisa tingida; pele, cabelo e calção) ----------
function* gente(cena, chao, zp, zi) {
  const junta = partes => { const P = [], N = [], C = [], c = new THREE.Color(); for (const [g, cor] of partes) { const a = g.index ? g.toNonIndexed() : g; c.set(cor); P.push(...a.attributes.position.array); N.push(...a.attributes.normal.array); for (let i = 0; i < a.attributes.position.count; i++) C.push(c.r, c.g, c.b); } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return ge; };
  const cil = (r0, r1, h, x, y, z, n = 6) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);   // eixo x = frente, y = altura
  const roupa = junta([[cil(.19, .15, .6, 0, 1.16, 0, 7).scale(.75, 1, 1), 0xffffff]]);
  const corpo = junta([[new THREE.SphereGeometry(.125, 8, 6).translate(0, 1.63, 0), 0xc99a78], [new THREE.SphereGeometry(.132, 8, 4, 0, 7, 0, 1.4).translate(-.012, 1.645, 0), 0x3a2a20], [cil(.05, .045, .62, 0, 1.13, .22, 5), 0xc99a78], [cil(.05, .045, .62, 0, 1.13, -.22, 5), 0xc99a78], [cil(.14, .14, .22, 0, .78, 0).scale(.75, 1, 1), 0x26304a], [cil(.07, .055, .72, 0, .36, .09), 0xb88a6a], [cil(.07, .055, .72, 0, .36, -.09), 0xb88a6a], [new THREE.BoxGeometry(.24, .08, .11).translate(.05, .04, .09), 0xeeeeee], [new THREE.BoxGeometry(.24, .08, .11).translate(.05, .04, -.09), 0xeeeeee]]);
  // tipo (0 parado, 1 vai e volta, 2 nada, 3 na piscina infantil), u, v, deslocamento du e dv, velocidade, fase (ou rumo de quem está parado), escala
  const G = [
    [1, 8.8, -33, 5, 0, 1.1, 0], [1, 8.8, -10, -5, 0, .9, 2], [1, 40, -33, 6, 0, .8, 1], [1, 60, -9, -5, 0, 1.2, 4], [1, 129, -33, 5, 0, .9, 3], [1, 114, -10, -5, 0, 1, 5],
    [2, 25, 34.6, 18, 0, .13, 0], [2, 25, 39.4, 18, 0, .1, 2.2], [2, 25, 44.2, 18, 0, .16, 4],
    [1, 4, 8, 70, 0, .9, 0], [1, 132, -.2, -24, 0, 1.1, 10], [1, 115, 32.5, 3, -2, 1.5, 0], [1, 126, 23.8, -3, 2, 1.3, 1], [1, 88, 14, 6, 8, 1.8, 0], [1, 94, 26, -5, -7, 1.5, 3],
    [0, 20, 43, 0, 0, 0, .3], [0, 33.6, 4.6, 0, 0, 0, 1.6, .7], [0, 37.5, 1.2, 0, 0, 0, 2.4, .65], [3, 4.5, 24, 3, 2, .35, 0, .65], [3, 8, 30, -2.5, -2, .3, 2, .6], [4, 24.5, 15.8, 0, 0, 0, -.6], [0, 103, 17, 0, 0, 0, 3]];
  yield;
  const N = G.length, R = new THREE.InstancedMesh(roupa, new THREE.MeshLambertMaterial({ vertexColors: true }), N), B = new THREE.InstancedMesh(corpo, new THREE.MeshLambertMaterial({ vertexColors: true }), N), c = new THREE.Color(), cores = [0xf2f2ec, 0xc04438, 0x2f64a8, 0x3f8f5a, 0xe0a832, 0x7a5aa0, 0x33363c, 0xd46e90];
  for (const m of [R, B]) m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);   // reenviadas a cada quadro
  G.forEach((p, i) => R.setColorAt(i, c.set(p[0] === 2 ? 0xc99a78 : cores[i % 8])));
  const { h } = nivel(chao), qz = deque(h), M = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), e = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); let t = 0;
  const poe = () => {
    for (let i = 0; i < N; i++) {
      const [tipo, u, v, du, dv, vel, fase, esc = 1] = G[i], L = Math.hypot(du, dv) || 1;
      let f = 0, ida = 1; if (tipo && tipo !== 4) { const s = tipo === 2 ? (t * vel + fase / 6) % 2 : ((t * vel + fase) / L) % 2; f = s < 1 ? s : 2 - s; ida = s < 1 ? 1 : -1; }
      const a = u + du * f, b = v + dv * f, [x, y] = W(a, b), ang = tipo && tipo !== 4 ? ANG + Math.atan2(dv * ida, du * ida) : fase;
      let z = tipo === 4 ? qz : h(a, b); if (tipo === 2) z = zp - 1.42 + Math.sin(t * 5 + i) * .04; else if (tipo === 3) z = zi - .4; else if (tipo === 1) z += Math.abs(Math.sin(t * 6 + i)) * .045;
      q.setFromAxisAngle(Y, ang); M.compose(pos.set(x, z, -y), q, e.setScalar(esc)); R.setMatrixAt(i, M); B.setMatrixAt(i, M);
    }
    R.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true;
  };
  yield; poe(); for (const m of [R, B]) { m.computeBoundingSphere(); m.boundingSphere.radius += 30; m.castShadow = true; m.userData.miudo = 1; cena.add(m); }
  return { passo(dt, x, y) { const d = Math.hypot(x - 1060, y + 390); R.visible = B.visible = d < 500; if (d > 150) return; t += dt; poe(); } };
}

// o saibro entra no modo noite (noite.js, pelo remendo); a névoa do remendo só vale de noite, para o dia ficar como era
function acende(m, remendo) {
  remendo(m, 'quadras-fosco', {}, { fCor: '#include <map_fragment>' });
  const antes = m.onBeforeCompile, id = m.customProgramCacheKey() + '|saibro';
  m.onBeforeCompile = s => { antes(s); s.fragmentShader = s.fragmentShader.replace('gl_FragColor.rgb = nevoa(gl_FragColor.rgb, vWP);', 'if (uNoite > 0.) gl_FragColor.rgb = nevoa(gl_FragColor.rgb, vWP);'); };
  m.customProgramCacheKey = () => id;
}

export function* vidaConcordia({ cena, chao, remendo, toque }) {   // piso, água, letreiros e pessoas
  const t0 = performance.now(), a = agua(chao, remendo); yield; const p = yield* piso(chao, toque); acende(p.material, remendo); cena.add(p); yield; cena.add(a.m, yield* letreiros(chao)); yield; const v = yield* gente(cena, chao, a.zp, a.zi);
  if (window.concordia3d) { window.concordia3d.msVida = Math.round(performance.now() - t0); window.concordia3d.malhas += 5; }
  return v;
}
