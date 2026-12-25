// Calçadão Osny Gonçalves: piso de pedra com desenho, mobiliário, fachadas dos dois lados, placas e gente.
// Traçado do OSM; linhas de fachada e telhados pela ortofoto e por imagem de satélite recente (só referência). Fotos, só para olhar (nenhuma no site):
// Street View 2018/2019 (piso, bancos redondos, postes, esquina sul), google.com/maps/@-27.2172044,-49.6451766,3a,90y,170h,95t/data=!3m4!1e1!3m2!1sYuiVoUmMcA-NnXUWdHGvnA!2e0
// e .../@-27.2168822,-49.6451987,3a,75y,354h,85t/data=!3m4!1e1!3m2!1sW6qGwNuoelQ2WBz-i5D5Uw!2e0 (bicicletário, deque); foto de 2017 no Google Maps do calçadão (canteiro e palmeiras);
// anúncio cifra.imb.br/sala-comercial-aluguel-166m2-calcadao-osny-goncalves-bella-park-sala-19-centro-rio-do-sul (loja de arcos e galeria de pilares pretos).
// Janelas, letreiros (genéricos), mesas, pilaretes, piso tátil, posição exata dos móveis e pessoas são ilustrativos; alturas estimadas pelas fotos.
import * as THREE from './vendor/three.min.js';
import { Obra, VIDRO, METAL, TELHA, TINTA, PISO, GRAMA } from './marcos.js';
import { tubo } from './centro.js';
import { janelas } from './cegas.js';

// eixo (OSM way 243336638) e contorno do piso: linhas de fachada dos dois lados e as duas pontas
const EIXO = [[559.5, -1025.3], [562.6, -1059.4], [568.9, -1129]];
const PISO_P = [[551.5, -1029.5], [559.5, -1027.6], [564, -1025.2], [568, -1023.5], [569, -1036], [570.8, -1052], [571.4, -1066], [572.5, -1095], [573.2, -1106], [573.3, -1120.6], [557, -1132.2], [551, -1125], [555, -1121.5], [557, -1117], [556.8, -1110], [555.5, -1090], [554.8, -1068], [554.2, -1054], [548.2, -1051], [546, -1046], [537, -1038], [541, -1029]];   // a oeste, ao norte de -1051, o calçamento avança até a fachada recuada
const ILHA = [[543.5, -1023.2], [549, -1020], [556, -1016.4], [561.5, -1013.2], [562.6, -1017], [560.8, -1021.2], [556, -1023.9], [550, -1025.3]];
const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const eixo = y => { const [a, b] = y > EIXO[1][1] ? EIXO : EIXO.slice(1); return a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]); };
const perto = (x, y, m) => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => dentro(PISO_P, x + a, y + b) || dentro(ILHA, x + a, y + b));

export const livreCalcadao = (x, y) => x > 534 && x < 597 && y > -1135 && y < -1010;
export const semCarroCalcadao = (x, y) => x > 520 && x < 600 && y > -1145 && y < -1000 && perto(x, y, 3.6);
export function pintaCalcadao(g, nome) {
  if (nome !== 'centro') return;
  const pol = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
  pol(PISO_P, '#8f8a82'); pol(ILHA, '#8a8378');
}

// ---------- alturas do chão: a mesma triangulação de 8 m do relevo ----------
let chao0 = null;
const h = (x, y) => { const i = Math.floor((x + 5200) / 8), j = Math.floor((y + 5200) / 8), X = i * 8 - 5200, Y = j * 8 - 5200, f = (x - X) / 8, g = (y - Y) / 8, a = chao0(X, Y), c = chao0(X + 8, Y + 8);
  if (f >= g) { const b = chao0(X + 8, Y); return a + (b - a) * f + (c - b) * g; } const d = chao0(X, Y + 8); return a + (c - d) * f + (d - a) * g; };
const PIS = .08;                                   // o piso fica 8 cm acima do terreno
const chaoP = (x, y) => h(x, y) + PIS;

let sm = 71; const rn = () => ((sm = (sm * 16807) % 2147483647) / 2147483647), entre = (a, b) => a + (b - a) * rn(), um = L => L[rn() * L.length | 0];
const BRA = [236, 234, 228], CREME = [228, 216, 184], AMAR = [232, 188, 40], CINZA = [150, 150, 146], CINZAC = [188, 188, 182], SALM = [226, 178, 138], ESC = [42, 46, 52], VID = [40, 52, 64], MAD = [146, 100, 62], MADE = [104, 70, 46], PRETO = [34, 36, 40], ACO = [190, 194, 198], VERDE = [66, 112, 44], FOLHA = [78, 128, 46], PEDRA = [168, 164, 156], TIJ = [128, 70, 58], AZUL = [36, 92, 170];

// ---------- letreiros: um atlas só ----------
const NOMES = ['PAPELARIA', 'LIVRARIA', 'MODA & CIA', 'CALÇADOS', 'FARMÁCIA', 'PERFUMARIA', 'ACESSÓRIOS', 'LANCHES E SUCOS', 'MODA FEMININA', 'PRESENTES', 'CHOCOLATES', 'CELULARES', 'MODA CENTRO', 'ÓTICA', 'BOUTIQUE', 'INFANTIL',
  'ESCOLA DE IDIOMAS', 'MÓVEIS E DECORAÇÃO', 'MAGAZINE', 'CAFÉ', 'JOALHERIA', 'SORVETES', 'BIJUTERIAS', 'ESPORTES', 'Calçadão Osny Gonçalves', 'Al. Aristiliano Ramos', 'PRODUTOS NATURAIS', 'CONSULTÓRIOS', 'SALAS 2º ANDAR', 'ENTRADA', 'Rua Anita Garibaldi', 'RESTAURANTE'];
const CORES = [['#f1c21b', '#1c1c1c'], ['#f4f1ea', '#27496d'], ['#2b2b2f', '#f2efe6'], ['#efe9dd', '#6b3f2a'], ['#f7f7f4', '#b3261e'], ['#f3e3e6', '#7a2e4e'], ['#1f1f23', '#f08ab4'], ['#f6d27a', '#8a2a12'], ['#f7f5ef', '#333333'], ['#e9f1ee', '#1f6b57'], ['#4a2b1f', '#f0d9a8'], ['#e8e8ec', '#3a2e7a'], ['#20242c', '#e9c46a'], ['#f5f5f2', '#1d5f99'], ['#2e3a36', '#e7e2d3'], ['#eaf4fb', '#c0392b'],
  ['#f7f7f4', '#14407a'], ['#e7e0d2', '#3f3a33'], ['#23395b', '#ffffff'], ['#3b2a20', '#f3e6cf'], ['#111111', '#d8c27a'], ['#fde8ef', '#b0306a'], ['#f4efe2', '#5a4a8a'], ['#17324d', '#8fe0a0'], ['#1d3f8f', '#ffffff'], ['#1d3f8f', '#ffffff'], ['#eef3e6', '#3d6b23'], ['#f2f2ee', '#2b4a6f'], ['#f2f2ee', '#555555'], ['#22262c', '#ffffff'], ['#1d3f8f', '#ffffff'], ['#5a2a1c', '#f3e6cf']];
const LET = [];                                    // [4 cantos no three, normal, célula]
const letra = (w, u0, u1, z0, z1, d, nome) => { const O = w.o, q = [[u0, z0], [u1, z0], [u1, z1], [u0, z1]].map(([u, z]) => O.v(w.p(u, z, d))), a = O.v(w.p(u0, z0, d)), b = O.v(w.p(u0, z0, d + 1)); LET.push([q, [b[0] - a[0], 0, b[2] - a[2]], NOMES.indexOf(nome)]); };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

// ---------- peças de fachada ----------
/** parede virada para a rua: a = ponta esquerda e b = direita de quem olha; x local entra no prédio, u cresce para a direita */
function frente(a, b, z0) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, O = new Obra(a[0], a[1], Math.atan2(dx, -dy), z0); return { O, L, w: O.par(0, 0, 0, -1), dz: u => chaoP(a[0] + dx * u, a[1] + dy * u) - z0 }; }
function janela(w, u0, u1, z0, z1, { quadro = BRA, cor = VID, mont = 1, ver = 0 } = {}) {
  w.placa(u0, u1, z0, z1, .03, cor, VIDRO); w.caixa(u0 - .06, u0, z0, z1, 0, .09, quadro); w.caixa(u1, u1 + .06, z0, z1, 0, .09, quadro); w.caixa(u0 - .06, u1 + .06, z1, z1 + .07, 0, .1, quadro); w.caixa(u0 - .1, u1 + .1, z0 - .09, z0, 0, .14, quadro);
  for (let i = 1; i <= mont; i++) { const u = u0 + (u1 - u0) * i / (mont + 1); w.caixa(u - .02, u + .02, z0, z1, .02, .07, quadro); } if (ver) w.caixa(u0, u1, z0 + (z1 - z0) * .64, z0 + (z1 - z0) * .64 + .04, .02, .07, quadro);
  if (rn() < .35) w.placa(u0 + .06, u1 - .06, z1 - (z1 - z0) * entre(.2, .55), z1 - .03, .04, um([[220, 214, 196], [190, 200, 206], [214, 196, 176]]));   // persiana
}
function manequim(w, u, z, cor) { const O = w.o, [x, y] = w.p(u, 0, .12); O.tronco(x, y, .02, .02, z, z + .75, 4, ACO, METAL); O.tronco(x, y, .15, .11, z + .7, z + 1.05, 6, um([ESC, [70, 90, 130], [120, 80, 60]])); O.tronco(x, y, .11, .19, z + 1.05, z + 1.5, 6, cor); O.tronco(x, y, .09, .07, z + 1.56, z + 1.76, 6, [222, 196, 170]); }
function vitrine(f, u0, u1, { aro = BRA, porta = .5, tipo = 'moda', alto = 2.95 } = {}) {       // vitrine com porta, peitoril e mercadoria
  const w = f.w, zz = f.dz((u0 + u1) / 2), lp = Math.min(1.5, (u1 - u0) * .36), pc = u0 + (u1 - u0) * porta, p0 = Math.max(u0, pc - lp / 2), p1 = Math.min(u1, pc + lp / 2);
  w.caixa(u0, p0, zz - .6, zz + .34, 0, .08, PEDRA); w.caixa(p1, u1, zz - .6, zz + .34, 0, .08, PEDRA);
  w.placa(u0, u1, zz + .34, zz + alto, .02, VID, VIDRO); w.placa(p0 + .06, p1 - .06, zz, zz + 2.35, .035, [22, 24, 28], VIDRO);
  for (const u of [u0, p0, p1, u1]) w.caixa(u - .045, u + .045, zz, zz + alto, 0, .11, aro); w.caixa(u0, u1, zz + alto - .08, zz + alto + .02, 0, .12, aro); w.caixa(u0, u1, zz + 2.35, zz + 2.41, 0, .09, aro); w.caixa(p0, p1, zz - .5, zz + .03, 0, .25, PEDRA);
  w.caixa(pc - .02, pc + .02, zz, zz + 2.35, .03, .08, aro); w.caixa(pc - .14, pc - .1, zz + 1, zz + 1.35, .06, .1, ACO);
  for (const [a, b] of [[u0, p0], [p1, u1]]) { if (b - a < .9) continue;
    const n = Math.floor((b - a) / .85); for (let i = 0; i < n; i++) { const u = a + (b - a) * (i + .5) / n;
      if (tipo === 'moda') manequim(w, u, zz + .34, um([[190, 50, 60], BRA, [50, 90, 150], AMAR, [80, 130, 90], [214, 140, 170]]));
      else { w.caixa(u - .34, u + .34, zz + .34, zz + .72, .04, .2, um([CREME, MAD, BRA])); for (let j = -1; j <= 1; j++) w.caixa(u + j * .2 - .07, u + j * .2 + .07, zz + .72, zz + .72 + entre(.14, .36), .07, .17, um([[190, 60, 50], [50, 110, 170], [230, 190, 60], [90, 150, 90], BRA, [150, 90, 160]])); w.caixa(u - .36, u + .36, zz + 1.45, zz + 1.5, .02, .18, ACO); for (let j = -1; j <= 1; j++) w.caixa(u + j * .22 - .06, u + j * .22 + .06, zz + 1.5, zz + 1.5 + entre(.1, .28), .05, .15, um([BRA, [200, 90, 80], [80, 140, 180]])); } } }
}
function toldo(w, u0, u1, z, cor, prof = 1.15, listras) {       // toldo inclinado com saia
  const O = w.o, n = Math.max(1, Math.round((u1 - u0) / .7)); for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, c = listras && i % 2 ? BRA : cor; O.pol([w.p(a, z, .1), w.p(b, z, .1), w.p(b, z - .45, prof), w.p(a, z - .45, prof)], c); w.placa(a, b, z - .66, z - .45, prof, c); }
  for (const u of [u0, u1]) O.pol([w.p(u, z, .1), w.p(u, z - .45, prof), w.p(u, z - .45, .1)], cor);
}
const marquise = (w, u0, u1, z, prof, cor = BRA, borda = CINZAC) => { w.caixa(u0, u1, z, z + .2, 0, prof, cor); w.caixa(u0, u1, z - .04, z + .28, prof, prof + .06, borda); for (let u = u0 + 1.2; u < u1; u += 3) w.caixa(u - .09, u + .09, z - .045, z - .02, prof * .5, prof * .7, [250, 244, 214]); };
function placaFach(w, u0, u1, z0, z1, d, nome) { w.caixa(u0 - .05, u1 + .05, z0 - .05, z1 + .05, 0, d - .02, PRETO); const m = (u0 + u1) / 2, l = Math.min(u1 - u0, (z1 - z0) * 4) / 2; w.placa(u0, u1, z0, z1, d - .01, hex(CORES[NOMES.indexOf(nome)][0]), TINTA); letra(w, m - l, m + l, (z0 + z1) / 2 - l / 4, (z0 + z1) / 2 + l / 4, d, nome); }

let BP = null;                                     // k.bateP: colisão pelo contorno exato
/** corpo do prédio: polígono no mundo, telhado dentro da platibanda; já registra a colisão */
function corpo(G, pol, z0, H, cor, telhado, { mureta = .7, maq = 2 } = {}) {
  let a = 0; for (let i = 0; i < pol.length; i++) { const p = pol[i], q = pol[(i + 1) % pol.length]; a += p[0] * q[1] - p[1] * q[0]; } const r = a < 0 ? [...pol].reverse() : pol, T = z0 + H - mureta; BP(r, z0 + H);
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; G.pol([[...p, z0 - 1.6], [...q, z0 - 1.6], [...q, z0 + H], [...p, z0 + H]], cor); tubo(G, [...p, z0 + H + .02], [...q, z0 + H + .02], .13, .13, CINZAC, 4); }
  for (const t of THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(...p)), [])) G.pol(t.map(i => [...r[i], T]), telhado, telhado[0] > 160 && telhado[1] < 140 ? TELHA : METAL);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let i = 0, n = 0; i < 40 && n < maq; i++) { const x = entre(x0 + 2, x1 - 2), y = entre(y0 + 2, y1 - 2); if (![[1.6, 1.3], [-1.6, 1.3], [1.6, -1.3], [-1.6, -1.3]].every(([u, v]) => dentro(r, x + u, y + v))) continue; n++;
    if (n === 1) { G.caixa(x - 1.3, x + 1.3, y - 1.1, y + 1.1, T, T + 1.7, cor); G.caixa(x - 1.4, x + 1.4, y - 1.2, y + 1.2, T + 1.7, T + 1.85, CINZA); } else { for (let k = 0; k < 2; k++) { G.caixa(x + k * 1.1 - .45, x + k * 1.1 + .45, y - .25, y + .25, T, T + .65, [222, 222, 218]); G.tronco(x + k * 1.1, y, .2, .2, T + .65, T + .67, 8, ESC); } G.tronco(x - 1, y - .4, .6, .6, T, T + 1.1, 10, [110, 150, 186]); G.tronco(x - 1, y - .4, .62, .1, T + 1.1, T + 1.3, 10, [90, 130, 170]); } }
}

// ---------- prédios, um a um (E = leste, W = oeste) ----------
function* predios(N, S) {
  const F = (a, b) => frente(a, b, chaoP((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)), fecha = (G, f) => G.junta(f.O);
  BP([[545, -1042], [553, -1042], [553, -1050], [545, -1050]], 0);   // tira um prédio genérico que não existe mais no calçamento (topo no nível do mar: não colide)
  yield;
  // E1: papelaria de esquina com a Alameda, ocre, um andar acima do térreo
  { const f = F([568, -1015.5], [569, -1036]), { w, L } = f, H = 8, OCRE = [206, 158, 74]; corpo(N, [[568, -1015.5], [569, -1036], [583, -1036], [581.5, -1014]], f.O.z0, H, OCRE, [132, 96, 78]);
    yield; vitrine(f, .4, 6.2, { aro: AMAR, tipo: 'loja' }); vitrine(f, 7, 12.8, { aro: AMAR, tipo: 'loja', porta: .3 }); vitrine(f, 13.6, L - .4, { aro: AMAR, porta: .7 }); for (const u of [6.2, 12.8]) w.caixa(u, u + .8, -.6, 3.1, 0, .12, AMAR);
    yield; placaFach(w, .3, 12.9, 3.25, 4.35, .42, 'PAPELARIA'); placaFach(w, 13.8, L - .3, 3.25, 4.35, .42, 'PRESENTES');
    yield; for (let k = 0; k < 7; k++) janela(w, .7 + k * 2.85, 2.8 + k * 2.85, 5.1, 6.65, { mont: 2, ver: 1, quadro: MADE }); w.caixa(0, L, 4.6, 4.75, 0, .25, BRA); w.caixa(0, L, H - .4, H, 0, .25, BRA); w.ar(3.17, 5.2); w.ar(14.57, 5.2);
    yield; const g = frente([581.5, -1014], [568, -1015.5], f.O.z0), v = g.w, M = g.L; vitrine(g, .6, 6.4, { aro: AMAR, porta: .6, tipo: 'loja' }); vitrine(g, 7.2, M - .5, { aro: AMAR, porta: .4 }); placaFach(v, .4, M - .4, 3.25, 4.35, .3, 'LIVRARIA'); for (let k = 0; k < 4; k++) janela(v, .9 + k * 3.2, 3.1 + k * 3.2, 5.1, 6.65, { mont: 2, ver: 1, quadro: MADE }); v.caixa(0, M, H - .4, H, 0, .25, BRA);
    yield; N.junta(g.O); yield; fecha(N, f); }
  yield;
  // E2: loja dos arcos: pele de vidro quase preto, muitos arcos brancos finos que se cruzam, faixa estreita alaranjada no lado sul
  { const f = F([569, -1036], [570.7, -1050]), { w, L } = f, H = 14, PTO = [20, 24, 30]; corpo(N, [[569, -1036], [570.7, -1050], [585.5, -1050], [584, -1036]], f.O.z0, H, [44, 44, 48], [168, 168, 170]);
    yield; w.placa(.15, L - 1, 4.3, H - .25, .05, PTO, VIDRO); for (let u = .15; u <= L - .9; u += (L - 1.15) / 10) w.caixa(u - .015, u + .015, 4.3, H - .25, .05, .08, [52, 56, 62]); for (const z of [6.7, 9.2, 11.7]) w.caixa(.15, L - 1, z, z + .03, .05, .08, [52, 56, 62]);
    yield; const m = (L - 1.45) / 7; for (let k = 0; k < 6; k++) { const u0 = .3 + k * m, P = t => [u0 + 2 * m * t, 4.45 + 7.6 * Math.sin(Math.PI * t) ** .6]; for (let i = 0; i < 20; i++) w.barra(...P(i / 20), ...P((i + 1) / 20), .06, .1 + k * .004, .17 + k * .004, BRA); }
    yield; w.caixa(L - .95, L, -.5, H, 0, .16, [204, 118, 62]); w.caixa(.1, L - .95, 4.25, 4.45, 0, .2, BRA);
    yield; w.caixa(0, L - .95, 3.35, 4.25, 0, .3, PRETO); placaFach(w, 3.8, 9.2, 3.45, 4.15, .34, 'MODA & CIA'); marquise(w, .3, L - 1, 3.1, 1.3, CINZAC, PRETO); vitrine(f, .4, 6.4, { aro: PRETO, porta: .8 }); vitrine(f, 6.8, L - 1.2, { aro: PRETO, porta: .22 }); yield; fecha(N, f); }
  yield;
  // E3: prédio estreito creme com janelas altas
  { const f = F([570.7, -1050], [571.2, -1056.6]), { w, L } = f, H = 11; corpo(N, [[570.7, -1050], [571.2, -1056.6], [585, -1056.6], [585, -1050]], f.O.z0, H, CREME, [190, 112, 66], { maq: 1 });
    yield; vitrine(f, .25, L - .25, { aro: MADE, tipo: 'loja', porta: .72 }); placaFach(w, .3, L - .3, 3.15, 4.05, .2, 'CAFÉ'); toldo(w, .2, L - .2, 3.05, [132, 44, 40], 1.1, 1);
    yield; for (const z of [4.6, 7.4]) for (let k = 0; k < 3; k++) janela(w, .55 + k * 2.05, 1.85 + k * 2.05, z, z + 2, { mont: 1, ver: 1, quadro: MADE }); for (const u of [0, 2.2, 4.35, L - .25]) w.caixa(u, u + .25, 4.2, H - .3, 0, .14, BRA); w.caixa(0, L, H - .45, H, 0, .3, BRA); yield; fecha(N, f); }
  yield;
  // E4: farmácia, branca, janelas verticais entre pilastras, toldos azuis
  { const f = F([571.2, -1056.6], [571.7, -1068]), { w, L } = f, H = 12.4; corpo(N, [[571.2, -1056.6], [571.7, -1068], [586, -1068], [586, -1056.6]], f.O.z0, H, BRA, [196, 116, 62]);
    yield; vitrine(f, .3, 4, { aro: AZUL, tipo: 'loja' }); vitrine(f, 4.4, 7.4, { aro: AZUL, porta: .5, tipo: 'loja' }); vitrine(f, 7.8, L - .3, { aro: AZUL, tipo: 'loja' }); toldo(w, .2, 4.1, 3.3, AZUL, 1.3); toldo(w, 4.3, 7.5, 3.3, AZUL, 1.3); toldo(w, 7.7, L - .2, 3.3, AZUL, 1.3);
    yield; placaFach(w, .4, L - .4, 3.55, 4.75, .22, 'FARMÁCIA');
    yield; for (const z of [5.35, 7.95]) for (let k = 0; k < 9; k++) janela(w, .55 + k * 1.22, 1.2 + k * 1.22, z, z + 1.9, { mont: 0, ver: 1 }); for (let k = 0; k <= 9; k++) w.caixa(.3 + k * 1.22, .44 + k * 1.22, 5, 10.2, 0, .4, BRA); w.caixa(0, L, 10.2, 10.4, 0, .45, BRA);
    yield; placaFach(w, 2.4, L - 2.4, 10.7, 12, .2, 'FARMÁCIA'); yield; fecha(N, f); }
  yield;
  // E5: cinza, com colunas no andar de cima, duas lojas
  { const f = F([571.7, -1068], [572.2, -1082.4]), { w, L } = f, H = 9.8; corpo(S, [[571.7, -1068], [572.2, -1082.4], [593, -1082.4], [593, -1068]], f.O.z0, H, CINZA, [96, 94, 98]);
    yield; vitrine(f, .4, 4.2, { aro: PRETO, porta: .7, tipo: 'loja' }); vitrine(f, 4.8, 8.4, { aro: PRETO, porta: .3 }); vitrine(f, 9.6, L - .4, { aro: [200, 60, 50], tipo: 'loja', porta: .35 }); for (const u of [0, 4.3, 8.5, L - .5]) w.caixa(u, u + .5, -.5, 3.1, 0, .16, PRETO);
    yield; placaFach(w, .25, 8.8, 3.2, 4.6, .3, 'ACESSÓRIOS'); placaFach(w, 9.3, L - .2, 3.3, 5, .34, 'LANCHES E SUCOS'); toldo(w, 9.4, L - .3, 3.2, AZUL, 1.2, 1);
    yield; for (let k = 0; k < 6; k++) janela(w, .6 + k * 2.37, 2.1 + k * 2.37, 5.35, 7.6, { mont: 2, ver: 1, quadro: CINZAC }); for (let k = 0; k <= 6; k++) { const [x, y] = w.p(.25 + k * 2.32, 0, .3); f.O.tronco(x, y, .2, .17, 5, 7.9, 10, CINZAC); f.O.caixa(x - .24, x + .24, y - .24, y + .24, 7.9, 8.1, CINZAC); }
    yield; w.caixa(0, L, 4.85, 5.05, 0, .55, CINZAC); w.caixa(0, L, 8.1, 8.45, 0, .55, CINZAC); w.caixa(0, L, H - .3, H, 0, .2, CINZAC); w.ar(3.4, 5.25); yield; fecha(S, f); }
  yield;
  // E6: salmão art déco, três vãos, sacadas curvas no do meio
  { const f = F([572.2, -1082.4], [572.7, -1095.4]), { w, L } = f, H = 11.8; corpo(S, [[572.2, -1082.4], [572.7, -1095.4], [594, -1095.4], [594, -1082.4]], f.O.z0, H, [238, 222, 200], [92, 92, 98]);
    yield; for (const u of [0, 4.1, 8.6, L - .35]) w.caixa(u, u + .35, 3.9, H - .25, 0, .18, SALM); w.caixa(0, L, H - .6, H - .42, 0, .22, SALM); w.caixa(0, L, H, H + .18, -.1, .2, SALM); w.caixa(4.45, 8.6, H, H + .7, -.1, .15, SALM);
    yield; for (const z of [4.9, 7.75]) { for (const u of [.95, 9.55]) { janela(w, u, u + 2.5, z, z + 1.6, { mont: 3, ver: 1 }); w.caixa(u - .25, u + 2.75, z + 1.75, z + 1.87, 0, .28, SALM); }
      w.placa(4.9, 8.15, z - .2, z + 1.75, .02, [150, 110, 90]); janela(w, 5.6, 7.45, z - .15, z + 1.55, { mont: 1 }); const c = Array.from({ length: 9 }, (_, i) => { const t = Math.PI * i / 8; return [6.53 - 1.9 * Math.cos(t), .12 + .95 * Math.sin(t)]; });
      for (let i = 0; i < 8; i++) { const [a, b] = [c[i], c[i + 1]], P = (q, dz) => w.p(q[0], z + dz, q[1]); f.O.pol([P(a, -.55), P(b, -.55), P(b, -.05), P(a, -.05)], BRA); f.O.pol([w.p(6.53, z - .55, .05), P(a, -.55), P(b, -.55)], SALM); tubo(f.O, P(a, .75), P(b, .75), .035, .035, PRETO, 4); tubo(f.O, P(a, -.05), P(a, .75), .018, .018, PRETO, 4); } w.caixa(4.5, 8.55, z + 1.8, z + 1.98, 0, .5, BRA); }
    yield; vitrine(f, .4, 4.2, { aro: MADE, porta: .75 }); vitrine(f, 4.7, 8.4, { aro: MADE, porta: .5 }); vitrine(f, 8.9, L - .4, { aro: BRA, porta: .3, tipo: 'loja' }); for (const u of [0, 4.2, 8.45, L - .4]) w.caixa(u, u + .4, -.5, 3.15, 0, .14, SALM);
    yield; marquise(w, 0, L, 3.2, 1.1, BRA, SALM); placaFach(w, .5, 8.2, 3.55, 4.35, .24, 'MODA FEMININA'); placaFach(w, 8.8, L - .5, 3.55, 4.35, .24, 'PRESENTES'); w.ar(9.9, 6.6); w.ar(2.3, 9.45); yield; fecha(S, f); }
  yield;
  // E7: torre branca da esquina (cerca de oito pavimentos), coluna de sacadas escuras, marquise larga
  { const f = F([572.7, -1095.4], [573.4, -1118.4]), { w, L } = f, H = 27; corpo(S, [[572.7, -1095.4], [573.4, -1118.4], [586, -1110], [586, -1095.4]], f.O.z0, H, BRA, [104, 104, 108], { mureta: 1 });
    yield; w.caixa(7, 11.4, 4.6, H - 1.2, 0, .04, [58, 52, 50]); for (let z = 5; z < H - 2; z += 3) { janela(w, 7.5, 10.9, z + .1, z + 2.3, { mont: 2, quadro: CINZAC }); w.caixa(6.8, 11.6, z - .28, z, 0, 1.05, BRA); w.caixa(6.85, 11.55, z + 1.02, z + 1.09, 1, 1.05, PRETO); for (let u = 6.9; u < 11.6; u += .58) w.caixa(u - .015, u + .015, z, z + 1.02, 1.01, 1.04, PRETO);
      for (const u of [1, 3.9]) janela(w, u, u + 1.9, z + .8, z + 2.1, { mont: 1 }); janela(w, 13.2, 13.9, z + 1, z + 1.9, { mont: 0 }); janela(w, 15.6, 16.3, z + 1, z + 1.9, { mont: 0 }); janela(w, 18.8, 21.3, z + .8, z + 2.2, { mont: 2 }); if (rn() < .6) w.ar(um([2.95, 5.85, 17.3]), z + .2); }
    yield; marquise(w, 0, L, 3.75, 1.5, BRA, CINZAC); vitrine(f, .5, 6.3, { aro: ESC, porta: .5, tipo: 'loja' }); w.placa(7.4, 9.4, f.dz(8.4), f.dz(8.4) + 2.7, .03, [70, 56, 46], VIDRO); w.caixa(7.3, 9.5, 2.75, 2.9, 0, .2, ACO); placaFach(w, 7.5, 9.3, 2.95, 3.4, .22, 'ENTRADA');
    yield; vitrine(f, 10.2, 15.7, { aro: AZUL, porta: .5 }); vitrine(f, 16.2, L - .4, { aro: AZUL, porta: .3, tipo: 'loja' }); toldo(w, 10, 15.9, 3.35, AZUL, 1.25); toldo(w, 16.1, L - .3, 3.35, AZUL, 1.25); placaFach(w, .7, 6, 4.05, 4.7, .2, 'PERFUMARIA'); placaFach(w, 13, 19, 4.05, 4.7, .2, 'CONSULTÓRIOS'); w.caixa(0, L, H - .4, H, 0, .25, CINZAC);
    yield; const g = frente([573.4, -1118.4], [586, -1110], f.O.z0), v = g.w, M = g.L; vitrine(g, .6, 6.6, { aro: AZUL, porta: .7, tipo: 'loja' }); vitrine(g, 7.4, M - .6, { aro: ESC, porta: .4 }); marquise(v, 0, M, 3.75, 1.4); placaFach(v, 1.4, 6, 4.05, 4.75, .2, 'ÓTICA');
    yield; for (let z = 5; z < H - 2; z += 3) for (let k = 0; k < 4; k++) janela(v, 1 + k * 3.55, 2.9 + k * 3.55, z + .8, z + 2.1, { mont: 1 }); v.caixa(0, M, H - .4, H, 0, .25, CINZAC); yield; S.junta(g.O); yield; S.junta(f.O); }
  yield;
  // W1: galeria moderna ao norte: vidro em dois pisos, pilares pretos altos e cobertura metálica; a esquina norte é recuada (imagem recente)
  { const P = [[554.8, -1068], [554.2, -1054], [548.2, -1051], [546, -1046], [536, -1037]], z0 = chaoP(553, -1058), H = 8.4, GRAF = [38, 40, 44]; corpo(N, [...P, [535.5, -1046], [536, -1068]], z0, H, [214, 212, 206], [178, 180, 182], { mureta: .5, maq: 2 });
    yield; for (let s = 0; s + 1 < P.length; s++) { const f = frente(P[s], P[s + 1], z0), { w, L } = f, n = Math.max(1, Math.round(L / 3.4));
      for (let i = 0; i < n; i++) { const a = L * i / n, b = L * (i + 1) / n, zz = f.dz((a + b) / 2); w.placa(a, b, zz + .12, 3.4, .03, [40, 52, 64], VIDRO); w.caixa(a, b, zz - .6, zz + .12, 0, .1, PEDRA); w.caixa((a + b) / 2 - .03, (a + b) / 2 + .03, zz, 3.4, .02, .1, GRAF); w.caixa(a, b, 2.5, 2.56, .02, .1, GRAF);
        w.placa(a + .15, b - .15, 4.75, 7.3, .03, [44, 58, 72], VIDRO); for (const u of [a + .15, (a + b) / 2, b - .15]) w.caixa(u - .025, u + .025, 4.75, 7.3, .02, .09, GRAF); w.caixa(a + .15, b - .15, 5.7, 5.76, .02, .1, GRAF);
        const [x, y] = w.p(a, 0, .32); f.O.caixa(x - .24, x + .24, y - .24, y + .24, zz - .5, H + 1.1, GRAF); f.O.caixa(x - .3, x + .3, y - .3, y + .3, H + 1.1, H + 1.25, GRAF); }
      w.caixa(-.1, L + .1, 3.4, 3.6, 0, .9, GRAF); w.caixa(-.05, L + .05, 3.6, 4.55, 0, .14, [226, 224, 218]); w.caixa(-.1, L + .1, H - .45, H + .05, 0, .2, GRAF);
      if (s === 0) placaFach(w, 3.6, 10.4, 3.72, 4.5, .66, 'MÓVEIS E DECORAÇÃO'); if (s === 2) placaFach(w, .8, L - .8, 3.72, 4.5, .66, 'MAGAZINE');   /* na frente dos pilares */
     
      yield; N.junta(f.O); } }
  yield;
  // W2: quatro lojas sob faixa de letreiros, andar de cima e platibanda alta com frisos
  { const f = F([555.5, -1090], [554.8, -1068]), { w, L } = f, H = 10.8; corpo(S, [[555.5, -1090], [554.8, -1068], [536.5, -1068], [537, -1090]], f.O.z0, H, [234, 230, 220], [178, 180, 182], { maq: 3 });
    yield; [[.4, 5.4, 'CHOCOLATES', 'loja'], [5.8, 10.8, 'CELULARES', 'loja'], [11.2, 15.8, 'MODA CENTRO', 'moda'], [16.2, L - .4, 'PRODUTOS NATURAIS', 'loja']].forEach(([a, b, nome, tipo], i) => { vitrine(f, a, b, { aro: i === 2 ? PRETO : BRA, porta: i === 1 ? .5 : i % 2 ? .25 : .75, tipo }); placaFach(w, a - .1, b + .1, 3.4, 4.45, .4, nome); w.caixa(a - .4, a, -.5, 3.2, 0, .16, BRA); }); w.caixa(L - .4, L, -.5, 3.2, 0, .16, BRA);
    yield; marquise(w, 0, L, 3.05, .9, BRA, CINZAC); for (let k = 0; k < 6; k++) janela(w, .9 + k * 3.6, 3.1 + k * 3.6, 5.4, 6.95, { mont: 2, ver: 1 }); w.caixa(0, L, 4.65, 4.85, 0, .2, CINZAC); w.caixa(0, L, 7.45, 7.65, 0, .3, BRA); for (let u = .2; u < L; u += 2.4) w.caixa(u, u + .22, 7.65, H - .2, 0, .12, BRA); w.caixa(0, L, H - .2, H + .06, 0, .22, BRA);
    yield; fecha(S, f); }
  yield;
  // W3: três pavimentos brancos, ar-condicionado, loja escura no meio
  { const f = F([556.8, -1112], [555.5, -1090]), { w, L } = f, H = 11.6; corpo(S, [[556.8, -1112], [555.5, -1090], [537, -1090], [538.5, -1112]], f.O.z0, H, [240, 236, 224], [184, 104, 56], { maq: 1 });
    yield; vitrine(f, .4, 6.4, { aro: BRA, porta: .65 }); vitrine(f, 7.6, 14.2, { aro: PRETO, porta: .5 }); vitrine(f, 15.2, L - .4, { aro: BRA, porta: .4 }); for (const [a, b] of [[6.4, 7.6], [14.2, 15.2]]) w.caixa(a, b, -.5, 3.1, 0, .14, TIJ);
    yield; w.caixa(7.3, 14.5, 3.05, 4.4, 0, .62, [52, 36, 28]); placaFach(w, 8.2, 13.6, 3.2, 4.25, .66, 'BOUTIQUE'); marquise(w, 0, 7.3, 3.15, 1.05, BRA, CINZAC); marquise(w, 14.5, L, 3.15, 1.05, BRA, CINZAC); placaFach(w, 1, 6, 3.5, 4.2, .2, 'CALÇADOS'); placaFach(w, 15.8, 21, 3.5, 4.2, .2, 'BIJUTERIAS');
    yield; for (const z of [5.1, 8]) { for (let k = 0; k < 6; k++) janela(w, 1 + k * 3.6, 2.8 + k * 3.6, z, z + 1.55, { mont: 1, ver: 1, quadro: [170, 160, 140] }); w.caixa(0, L, z - .55, z - .4, 0, .22, BRA); } for (const [u, z] of [[3.3, 5.3], [13.9, 5.2], [6.9, 8.2], [20.9, 8]]) w.ar(u, z); w.caixa(0, L, H - .3, H + .05, 0, .3, BRA); yield; fecha(S, f); }
  yield;
  // W4: esquina curva branca com a Rua Carlos Gomes, janelas em faixa
  { const P = [[540.5, -1130.6], [547.2, -1127.6], [551, -1125.2], [554.8, -1121.6], [556.8, -1117], [556.8, -1112]], z0 = chaoP(556, -1119), H = 13.4; corpo(S, [...P, [538.5, -1112], [538, -1127]], z0, H, BRA, [190, 108, 58], { maq: 2 });
    yield; const nomes = [['LIVRARIA', 'loja'], ['ESPORTES', 'loja'], ['INFANTIL', 'moda'], ['FARMÁCIA', 'loja'], ['JOALHERIA', 'loja']];   // a farmácia da esquina está no OSM (way 778556368)
    yield; for (let s = 0; s + 1 < P.length; s++) { const f = frente(P[s], P[s + 1], z0), { w, L } = f, [nome, tipo] = nomes[s];
      vitrine(f, .25, L - .25, { aro: BRA, porta: s % 2 ? .3 : .55, tipo }); marquise(w, -.2, L + .2, 3.15, 1.2, BRA, CINZAC); placaFach(w, .4, L - .4, 3.6, 4.55, .22, nome);
      for (const z of [5.3, 8.3, 11]) { const n = Math.max(1, Math.round(L / 2.3)); for (let i = 0; i < n; i++) { const a = L * i / n + .25, b = L * (i + 1) / n - .25; janela(w, a, b, z, z + 1.45, { mont: 1 }); } w.caixa(-.05, L + .05, z + 1.85, z + 2.05, 0, .3, BRA); }
      if (s === 0 || s === 2) placaFach(w, .5, L - .5, 7.15, 7.95, .36, s ? 'ESCOLA DE IDIOMAS' : 'SALAS 2º ANDAR'); w.caixa(-.05, L + .05, H - .25, H + .1, 0, .3, BRA);
      yield; S.junta(f.O); } }
  yield;
  // do outro lado da Carlos Gomes: sobrado amarelo antigo, janelas de madeira e telhado de barro
  { const f = F([564.6, -1140.8], [558, -1145.6]), { w, L } = f, H = 7.4, OUR = [222, 184, 96], TEL = [176, 104, 66]; corpo(S, [[564.6, -1140.8], [579.2, -1162.4], [567.2, -1173.2], [560.2, -1162.2], [566, -1157.6], [558, -1145.6]], f.O.z0, H, OUR, TEL, { mureta: .1, maq: 0 });
    yield; f.O.aguas4(0, 13, -L, 0, H, 2.6, TEL, .5); vitrine(f, .5, L - .5, { aro: MADE, porta: .3, tipo: 'loja' }); placaFach(w, 1, L - 1, 3.2, 4.1, .2, 'RESTAURANTE'); w.caixa(0, L, 4.35, 4.55, 0, .2, BRA); w.caixa(0, L, H - .3, H, 0, .28, BRA);
    yield; for (let k = 0; k < 3; k++) { const u = .65 + k * (L - 1.3) / 3; janela(w, u + .25, u + (L - 1.3) / 3 - .25, 4.95, 6.7, { mont: 1, ver: 1, quadro: MADE, cor: [46, 40, 36] }); w.caixa(u + .1, u + (L - 1.3) / 3 - .1, 6.75, 6.95, 0, .16, BRA); }
    yield; S.junta(f.O); }
}

// ---------- mobiliário (coordenadas do mundo; z absoluto) ----------
const SENTAR = [], MESAS = [], OBST = [];      // OBST: [x, y, raio] de tudo que o pedestre tem de contornar
const obst = (x, y, r) => OBST.push([x, y, r]), OCUPADOS = [];
function postinho(G, x, y) { const z = chaoP(x, y); obst(x, y, .25); G.tronco(x, y, .17, .12, z - .1, z + .5, 8, PRETO, METAL); G.tronco(x, y, .085, .055, z + .5, z + 4.5, 8, PRETO, METAL); G.tronco(x, y, .1, .1, z + 4.2, z + 4.28, 8, PRETO, METAL);
  for (const s of [-1, 1]) { tubo(G, [x, y, z + 4.1], [x + s * .36, y, z + 4.45], .028, .028, PRETO, 4); tubo(G, [x + s * .36, y, z + 4.45], [x + s * .46, y, z + 4.3], .028, .028, PRETO, 4); G.tronco(x + s * .46, y, .05, .17, z + 4.34, z + 4.42, 8, PRETO, METAL); G.esfera(x + s * .46, y, z + 4.6, .2, [244, 242, 230]); G.tronco(x + s * .46, y, .1, .02, z + 4.78, z + 4.9, 8, PRETO, METAL); }
  G.tronco(x, y, .05, .02, z + 4.5, z + 4.95, 6, PRETO, METAL); }
function flores(G, x, y, r, z, n, cor) { for (let i = 0; i < n; i++) { const t = entre(0, 6.283), d = Math.sqrt(rn()) * r, a = x + d * Math.cos(t), b = y + d * Math.sin(t), s = entre(.07, .13), e = entre(.06, .2); G.tronco(a, b, s, s * .7, z, z + e, 4, VERDE, GRAMA); G.tronco(a, b, s * .9, s * .2, z + e, z + e + .09, 4, um(cor)); } }
function folhas(G, x, y, z, n, comp, alt, cor, larg) { for (let i = 0; i < n; i++) { const t = i * 6.283 / n + entre(-.2, .2), c = Math.cos(t), s = Math.sin(t), l = comp * entre(.8, 1.1), P = (f, lado) => [x + c * l * f - s * larg * lado, y + s * l * f + c * larg * lado, z + alt * Math.sin(f * 2.2) - (f > .6 ? (f - .6) * alt * .7 : 0)]; const k = cor.map(v => v + (i % 3) * 7); G.pol([P(0, .2), P(.5, 1), P(.5, -1), P(0, -.2)], k); G.pol([P(.5, 1), P(1, .05), P(1, -.05), P(.5, -1)], k); } }
function palmeira(G, x, y, H, z) { const zs = [0, .25, .5, .75, 1].map(f => z + H * f), px = f => x + Math.sin(f * 2) * .14; G.tronco(x, y, .3, .2, z - .2, zs[1], 10, [146, 138, 122]); for (let i = 1; i < 4; i++) G.tronco(px(i / 4), y, .2 - i * .012, .19 - i * .012, zs[i], zs[i + 1], 10, [156, 148, 132]);
  for (let a = z + .6; a < z + H - 1; a += .55) G.tronco(x + Math.sin((a - z) / H * 2) * .14, y, .215 - (a - z) / H * .05, .215 - (a - z) / H * .05, a, a + .06, 10, [118, 110, 96]);
  const tx = px(1), T = z + H; G.tronco(tx, y, .17, .12, T - .1, T + 1.2, 8, [96, 132, 56]); folhas(G, tx, y, T + 1.15, 10, 3, .95, FOLHA, .42); folhas(G, tx, y, T + 1.3, 6, 1.8, 1.5, [96, 146, 54], .3); folhas(G, tx, y, T + .7, 3, 2, -.4, [150, 122, 70], .2); }
let PLANTAR = null;   // árvore comum (fachadas.js), posta por montaCalcadao
function arvore(G, x, y, z) { for (let i = 0; i < 5; i++) entre(1.05, 1.35); PLANTAR(x, y, { tom: .85, altura: 5.7, raio: 2.1, cor: [72, 112, 52], z }); }
function redondo(G, x, y, verde) {       // banco redondo de ripas com floreira no meio
  const z = chaoP(x, y), n = 20; obst(x, y, 1.75); G.tronco(x, y, 1.3, 1.36, z - .1, z + .36, n, MAD); G.tronco(x, y, 1.45, 1.45, z + .36, z + .45, n, [164, 116, 72]); G.tronco(x, y, .82, .9, z + .45, z + 1.05, n, MAD); G.tronco(x, y, .94, .94, z + 1.05, z + 1.11, n, MADE); G.tronco(x, y, .82, .82, z + 1.11, z + 1.13, n, [86, 64, 46]);
  for (let i = 0; i < n; i++) { const t = i * 6.283 / n, c = Math.cos(t), s = Math.sin(t); tubo(G, [x + c * 1.33, y + s * 1.33, z], [x + c * 1.38, y + s * 1.38, z + .36], .012, .012, MADE, 3); tubo(G, [x + c * .835, y + s * .835, z + .45], [x + c * .915, y + s * .915, z + 1.05], .012, .012, MADE, 3); }
  if (verde) { folhas(G, x, y, z + 1.13, 9, .85, .7, [70, 126, 56], .13); folhas(G, x, y, z + 1.13, 6, .5, .95, [96, 146, 60], .1); } else { G.liso([[x, y, z + 1.1, .55, .55], [x, y, z + 1.35, .68, .68], [x, y, z + 1.62, .42, .42]], [72, 118, 46], { n: 10, m: GRAMA }); flores(G, x, y, .7, z + 1.14, 26, [[232, 120, 40], [214, 60, 90], [244, 200, 40]]); }
}
function vaso(G, x, y) { const z = chaoP(x, y); obst(x, y, .55); G.tronco(x, y, .3, .5, z - .04, z + .34, 12, [226, 224, 214]); G.tronco(x, y, .54, .54, z + .34, z + .41, 12, [236, 234, 224]); flores(G, x, y, .42, z + .4, 14, [[200, 50, 90], [240, 236, 230], [236, 130, 160]]); }
function lixeira(G, x, y) { const z = chaoP(x, y); obst(x, y + .25, .35); tubo(G, [x, y, z - .1], [x, y, z + 1.45], .04, .04, ACO, 6); G.frusto([x - .24, x + .24, y + .05, y + .45], z + .35, [x - .28, x + .28, y + .02, y + .5], z + 1, [104, 110, 116]); G.caixa(x - .3, x + .3, y, y + .52, z + 1, z + 1.08, [74, 80, 88]); G.caixa(x - .18, x + .18, y - .03, y + .02, z + 1.2, z + 1.45, [236, 236, 230]); }
function mesa(G, x, y, n = 4) { const z = chaoP(x, y); obst(x, y, 1.25); G.tronco(x, y, .12, .09, z - .05, z + .7, 8, PEDRA); G.tronco(x, y, .48, .48, z + .7, z + .78, 14, [186, 180, 168]); for (let i = 0; i < n; i++) { const t = i * 6.283 / n + .5, a = x + Math.cos(t) * .9, b = y + Math.sin(t) * .9; G.tronco(a, b, .17, .2, z - .05, z + .44, 8, [120, 94, 70]); G.tronco(a, b, .22, .22, z + .44, z + .49, 8, [150, 118, 88]); MESAS.push([a, b, z, t + Math.PI]); } }
function banco(G, x, y, ang) { const z = chaoP(x, y), B = new Obra(x, y, ang, z); for (const s of [-.65, 0, .65]) obst(x, y + s, .45); for (const s of [-.75, .75]) { B.caixa(-.24, .24, s - .04, s + .04, -.05, .42, PRETO, METAL); B.caixa(-.29, -.23, s - .04, s + .04, .4, .95, PRETO, METAL); } for (let i = 0; i < 3; i++) B.caixa(-.2 + i * .15, -.08 + i * .15, -.95, .95, .42, .47, MAD); for (const a of [.6, .78]) B.caixa(-.27, -.23, -.95, .95, a, a + .13, MAD); G.junta(B); }
function bike(G, x, y, ang, z, cor) { const B = new Obra(x, y, ang, z), roda = u => { for (let i = 0; i < 10; i++) { const a = i * .6283, b = a + .6283, P = t => [u + .31 * Math.cos(t), 0, .32 + .31 * Math.sin(t)]; tubo(B, P(a), P(b), .022, .022, PRETO, 3); if (i % 2) tubo(B, [u, 0, .32], P(a), .006, .006, ACO, 3); } };
  roda(-.52); roda(.52); const q = (a, b, r = .018, c = cor) => tubo(B, [a[0], 0, a[1]], [b[0], 0, b[1]], r, r, c, 4); q([-.52, .32], [-.05, .34]); q([-.05, .34], [-.2, .76]); q([-.2, .76], [-.52, .32]); q([-.2, .76], [.36, .74]); q([.36, .74], [-.05, .34]); q([.52, .32], [.32, .94]); q([-.2, .76], [-.23, .86]); B.caixa(-.34, -.12, -.05, .05, .86, .9, PRETO); tubo(B, [.32, -.24, .94], [.32, .24, .94], .016, .016, PRETO, 4); G.junta(B); }
/** jogo de mesa de restaurante: tampo quadrado e quatro cadeiras */
function jogo(G, x, y) { const z = chaoP(x, y); obst(x, y, 1.3); G.tronco(x, y, .26, .2, z - .05, z + .05, 8, PRETO, METAL); G.tronco(x, y, .045, .045, z, z + .72, 6, PRETO, METAL); G.caixa(x - .4, x + .4, y - .4, y + .4, z + .72, z + .77, [214, 208, 196]);
  for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + .25, C = new Obra(x + .85 * Math.cos(t), y + .85 * Math.sin(t), t + Math.PI, z); C.caixa(-.22, .22, -.22, .22, .42, .47, PRETO); C.caixa(-.24, -.19, -.22, .22, .47, .92, PRETO); for (const a of [-.19, .19]) for (const b of [-.19, .19]) tubo(C, [a, b, -.05], [a, b, .42], .018, .018, ACO, 3); G.junta(C); MESAS.push([C.ox, C.oy, z, t + Math.PI]); } }
function guardaSol(G, x, y, z) { tubo(G, [x, y, z], [x, y, z + 2.6], .03, .03, ACO, 6); G.tronco(x, y, .12, .26, z + 1.3, z + 1.7, 8, CREME); G.tronco(x, y, .26, .03, z + 1.7, z + 2.75, 8, CREME); }
function deque(G) {      // deque de café coberto de ripas, do lado leste, diante da loja de arcos
  const y0 = -1053.5, y1 = -1040.5, x = y => eixo(y) + 2.3, X = y => eixo(y) + 5.9, z = Math.max(chaoP(x(y0) + 2, y0), chaoP(x(y1) + 2, y1)) + .14;
  const Q = [[x(y0), y0], [X(y0), y0], [X(y1), y1], [x(y1), y1]]; for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[(i + 1) % 4]; G.pol([[...a, z - .8], [...b, z - .8], [...b, z], [...a, z]], MADE); } G.pol(Q.map(q => [...q, z]), [150, 108, 72]);
  for (let y = y0; y <= y1 + .01; y += (y1 - y0) / 4) { for (const u of [x(y) + .1, X(y) - .1]) G.caixa(u - .07, u + .07, y - .07, y + .07, z, z + 2.85, MADE); tubo(G, [x(y) - .25, y, z + 2.85], [X(y) + .15, y, z + 2.85], .06, .06, MADE, 4); }
  for (const f of [0, .25, .5, .75, 1]) tubo(G, [x(y0) + 3.6 * f, y0 - .2, z + 2.94], [x(y1) + 3.6 * f, y1 + .2, z + 2.94], .035, .035, MAD, 4);
  for (const [a, b] of [[y0, y0 + 4.6], [y1 - 4.6, y1]]) { const k = [[x(a) - .1, a], [x(b) - .1, b]]; G.pol([[k[0][0] - .2, a, z - .1], [k[1][0] - .2, b, z - .1], [k[1][0] - .2, b, z + .55], [k[0][0] - .2, a, z + .55]], MADE); G.pol([[k[0][0] + .15, a, z + .55], [k[0][0] - .2, a, z + .55], [k[1][0] - .2, b, z + .55], [k[1][0] + .15, b, z + .55]], MAD);
    for (let y = a + .3; y < b; y += .5) folhas(G, x(y) - .12, y, z + .55, 5, .35, .35, [84, 130, 50], .07); }
  for (const y of [-1051, -1047, -1043]) { const u = eixo(y) + 4.2; G.tronco(u, y, .05, .05, z, z + .72, 6, PRETO, METAL); G.tronco(u, y, .4, .4, z + .72, z + .76, 12, [210, 204, 190]); for (const s of [-.75, .75]) { G.caixa(u - .22, u + .22, y + s - .22, y + s + .22, z + .42, z + .47, MAD); G.caixa(u - .22, u + .22, y + s + (s > 0 ? .18 : -.22), y + s + (s > 0 ? .22 : -.18), z + .47, z + .95, MAD); for (const a of [-.18, .18]) for (const b of [-.18, .18]) tubo(G, [u + a, y + s + b, z], [u + a, y + s + b, z + .42], .02, .02, PRETO, 3); MESAS.push([u, y + s, z, s > 0 ? -Math.PI / 2 : Math.PI / 2]); } }
  for (const y of [-1038.6, -1055.3]) { const u = eixo(y) + 4.5; guardaSol(G, u, y, chaoP(u, y)); }
}
function ilha(G) {       // canteiro alto na ponta norte: meio-fio amarelo, flores amarelas e duas palmeiras
  const top = q => h(q[0], q[1]) + .42, c = [0, 1].map(k => ILHA.reduce((s, p) => s + p[k], 0) / ILHA.length), d = ILHA.map(p => p.map((v, k) => c[k] + (v - c[k]) * .9));
  for (let i = 0; i < ILHA.length; i++) { const j = (i + 1) % ILHA.length, a = ILHA[i], b = ILHA[j]; G.pol([[...a, h(...a) - .4], [...b, h(...b) - .4], [...b, top(b)], [...a, top(a)]], [214, 178, 62]); G.pol([[...a, top(a)], [...b, top(b)], [...d[j], top(d[j])], [...d[i], top(d[i])]], [226, 196, 90]); G.pol([[...d[i], top(d[i]) - .03], [...d[j], top(d[j]) - .03], [...c, top(c) + .02]], [112, 90, 64], GRAMA); }
  for (let i = 0; i < 260; i++) { const x = entre(544, 562), y = entre(-1025, -1014); if (!dentro(d, x, y)) continue; const s = entre(.1, .2), z = top([x, y]) - .06, e = entre(.1, .28); G.tronco(x, y, s, s * .8, z, z + e, 5, VERDE, GRAMA); if (rn() < .75) G.tronco(x, y, s * .85, s * .2, z + e, z + e + .08, 5, um([[244, 204, 24], [250, 218, 40], [232, 170, 20]])); }
  for (const [x, y, H] of [[551.3, -1021.5, 9.5], [558, -1018.2, 10.6]]) palmeira(G, x, y, H, top([x, y]) - .1);
}
/** placa de nome em dois postes, com as duas faces; ang = direção da largura */
function placaPoste(G, x, y, ang, nome, alt = 2.5, moldura = [240, 196, 40]) { const z = chaoP(x, y), B = new Obra(x, y, ang, z); for (const s of [-1, 1]) obst(...B.mundo(s, 0), .2); for (const s of [-1, 1]) B.tronco(s, 0, .045, .045, -.5, alt + .62, 8, ACO, METAL); B.caixa(-.97, .97, -.03, .03, alt - .04, alt + .56, moldura);
  for (const s of [1, -1]) { const w = B.par(-.9 * s, -.045 * s, s, 0); letra(w, 0, 1.8, alt + .04, alt + .49, 0, nome); } G.junta(B); }
const NO_EIXO = (u, y) => [eixo(y) + u, y];
function* mobiliario(N, S) {
  const G = y => y > -1068 ? N : S, em = (fn, u, y, ...a) => fn(G(y), ...NO_EIXO(u, y), ...a);
  yield;
  for (const [u, y] of [[-3.9, -1033], [2, -1038], [-3.9, -1057], [2.2, -1062.5], [-3.9, -1076], [3.4, -1087], [-4, -1094], [3, -1103], [-3.8, -1112]]) { em(postinho, u, y); yield; }
  yield;
  for (const [u, y, v] of [[-3.4, -1081, 1], [3.5, -1085, 0], [-3.2, -1101, 0], [3.3, -1097.5, 1], [-1.9, -1061, 1], [2.9, -1078, 0]]) { em(redondo, u, y, v); SENTAR.push([eixo(y) + u, y]); yield; }
  yield;
  for (const [u, y] of [[2.9, -1068.5], [4.3, -1072.5], [-4.2, -1069]]) { em(mesa, u, y); yield; }
  const fixos = MESAS.length; for (const [u, y] of [[4.4, -1058.5], [-4.6, -1058.5], [-4.6, -1083.5], [-4.5, -1097.5], [-4.4, -1105.5], [4.4, -1100.5]]) { em(jogo, u, y); yield; } const fim = MESAS.length;
  yield;
  for (const [u, y] of [[-6.2, -1041], [5.4, -1032], [-6.4, -1064], [5.6, -1064], [-6.2, -1086], [5.9, -1091], [-6.4, -1108], [5.7, -1104], [5.8, -1076]]) { em(vaso, u, y); yield; }
  yield;
  for (const [u, y] of [[-2.6, -1035], [4.6, -1065.5], [-4.8, -1090], [4.4, -1110]]) { em(lixeira, u, y); yield; }
  yield;
  for (const [u, y, a] of [[-4.4, -1072.5, 0], [-4.2, -1089.5, 0], [4.2, -1094, Math.PI], [4, -1116, Math.PI]]) { const [x, yy] = NO_EIXO(u, y); banco(G(y), x, yy, a); MESAS.push([x, yy + .4, chaoP(x, yy), a]); }
  OCUPADOS.length = 0; OCUPADOS.push(0, 5, 9, fim, fim + 4, fim + 7); for (let i = fixos; i < fim; i += 8) OCUPADOS.push(i, i + 2);
  yield;
  // canteiros quadrados de borda branca com folhagem pontuda, na ponta norte
  yield;
  for (const [u, y] of [[-4.6, -1035.5], [-1.4, -1033]]) { const [x, yy] = NO_EIXO(u, y), z = chaoP(x, yy), O = G(y); O.caixa(x - 1, x + 1, yy - 1, yy + 1, z - .2, z + .2, BRA); O.caixa(x - .86, x + .86, yy - .86, yy + .86, z + .2, z + .22, [104, 84, 62], GRAMA); obst(x, yy, 1.25); folhas(O, x, yy, z + .2, 16, .95, .65, [104, 140, 70], .07); folhas(O, x, yy, z + .2, 9, .55, .85, [122, 156, 80], .06); }
  yield;
  // paraciclos pretos em arco, em fileira
  yield;
  for (let i = 0; i < 9; i++) { const y = -1042.3 - i * .7, [x, yy] = NO_EIXO(-4.6, y), z = chaoP(x, yy), O = G(y), P = t => [x - .45 * Math.cos(t), yy, z + .3 + .55 * Math.sin(t)]; obst(x, yy, .65);
    for (const s of [-.45, .45]) tubo(O, [x + s, yy, z - .1], [x + s, yy, z + .3], .032, .032, PRETO, 5); for (let k = 0; k < 8; k++) tubo(O, P(k * Math.PI / 8), P((k + 1) * Math.PI / 8), .032, .032, PRETO, 5); if (i === 1 || i === 4 || i === 7) bike(O, x, yy + .18, .04, z, um([[196, 46, 44], [36, 90, 160], PRETO, [230, 230, 226]])); }
  yield;
  deque(N); yield; ilha(N);
  yield;
  arvore(S, 553.6, -1126.6, chaoP(553.6, -1126.6)); obst(553.6, -1126.6, .4);
  { const [x, y] = NO_EIXO(2.6, -1029.6); placaPoste(N, x, y, .12, 'Calçadão Osny Gonçalves', 2.4); }
  yield;
  placaPoste(N, 567.2, -1021.8, 2.0, 'Rua Anita Garibaldi', 2.6, AZUL);   /* pelo OSM a alameda só começa em (574, -1005) */
  placaPoste(N, 575.6, -1010.6, .45, 'Al. Aristiliano Ramos', 2.6, AZUL);
  { const [x, y] = NO_EIXO(4.6, -1119); placaPoste(S, x, y, .6, 'Calçadão Osny Gonçalves', 2.4); }
  yield;
  // bloqueio de carros: pilaretes nas duas pontas; rampa baixa e piso tátil junto à rua
  yield;
  for (const [a, b, lado] of [[[541.5, -1029.2], [551.8, -1030], -1], [[551.8, -1030], [559.5, -1028.2], -1], [[559.5, -1028.2], [567.6, -1024.6], -1], [[557.8, -1131], [572.8, -1120.2], 1]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, n = Math.round(L / 1.7), O = G(a[1]), nx = -uy * lado, ny = ux * lado;   // (nx, ny) aponta para dentro do calçadão
    for (let i = 0; i <= n; i++) { const x = a[0] + ux * L * i / n + nx * .35, y = a[1] + uy * L * i / n + ny * .35, z = chaoP(x, y); obst(x, y, .15); O.tronco(x, y, .09, .075, z - .1, z + .82, 10, PRETO, METAL); O.tronco(x, y, .11, .11, z + .66, z + .72, 10, AMAR); O.esfera(x, y, z + .86, .085, PRETO); }
    for (let s = 0; s < L; s += 1) { const s1 = Math.min(L, s + 1), P = (t, d, dz) => { const x = a[0] + ux * t + nx * d, y = a[1] + uy * t + ny * d; return [x, y, h(x, y) + dz]; }; O.pol([P(s, -.55, .03), P(s1, -.55, .03), P(s1, 0, PIS + .012), P(s, 0, PIS + .012)], [186, 182, 172], PISO); O.pol([P(s, .75, PIS + .015), P(s1, .75, PIS + .015), P(s1, 1.15, PIS + .015), P(s, 1.15, PIS + .015)], [224, 176, 40], PISO); } }
  yield;
  // bocas de lobo na linha de escoamento
  yield;
  for (let y = -1040; y > -1116; y -= 14.5) for (const s of [0, 1]) { const x = xPiso(y)[s] + (s ? -2.45 : 2.45), O = G(y), Q = (a, b, e) => [x + a, y + b, h(x + a, y + b) + PIS + e]; O.pol([Q(-.18, -.45, .008), Q(.18, -.45, .008), Q(.18, .45, .008), Q(-.18, .45, .008)], [44, 44, 46], METAL); for (let i = -3; i <= 3; i++) O.pol([Q(-.15, i * .12 - .02, .012), Q(.15, i * .12 - .02, .012), Q(.15, i * .12 + .02, .012), Q(-.15, i * .12 + .02, .012)], [128, 130, 134], METAL); }
}

export const montaCalcadao = ({ chao }) => function* (k) {
  PLANTAR = k.arvore;
  const t0 = performance.now(); chao0 = chao; BP = k.bateP; sm = 71; LET.length = SENTAR.length = MESAS.length = OBST.length = 0;
  const N = new Obra(0, 0, 0, 0), S = new Obra(0, 0, 0, 0);
  yield* predios(N, S); yield; yield* mobiliario(N, S); yield;
  janelas(N, chao, { ax: 586, ay: -1110, ux: 0, uy: 1 }, .6, 14, 5.3, 32.4); yield;    // lateral leste da torre, que era um paredão
  k.poe(N); yield; k.troca(46); yield; k.poe(S); yield; k.troca(62); yield; k.acaba();
  window.calcadao3d = { tri: (N.p.length + S.p.length) / 9, ms: Math.round(performance.now() - t0) };
};

// ---------- piso: desenho e juntas no shader ----------
/** borda oeste e leste do piso na linha y */
function xPiso(y) { let a = 1e9, b = -1e9; for (let i = 0, j = PISO_P.length - 1; i < PISO_P.length; j = i++) { const [p, q] = [PISO_P[i], PISO_P[j]]; if ((p[1] > y) !== (q[1] > y)) { const x = p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]); a = Math.min(a, x); b = Math.max(b, x); } } return [a, b]; }
function piso(cena, remendo) {
  const P = [], A = [], I = [], ys = [], n = 20;
  for (let y = -1023.55; y > -1132.15; y -= .9) ys.push(y); ys.push(-1132.15); for (const p of PISO_P) if (p[1] < -1023.55 && p[1] > -1132.15) ys.push(p[1] + .001, p[1] - .001); ys.sort((a, b) => b - a);
  for (const y of ys) { let [a, b] = xPiso(y); if (a > b) a = b = eixo(y); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; P.push(x, chaoP(x, y), -y); A.push(x - eixo(y), -y - 1025.3, Math.min(x - a, b - x)); } }
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; I.push(a, c, c + 1, a, c + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(A), 3)); g.setIndex(I); g.computeVertexNormals();
  const m = remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }), 'calcadao-piso', {}, {
    vCab: 'attribute vec3 aP; varying vec3 vP;', vPos: 'vP = aP;',
    fCab: `varying vec3 vP;
      vec3 pedra(vec2 q, vec2 tam, float det){ float l = floor(q.y / tam.y); q.x += h21(vec2(l, 3.)) * tam.x; vec2 c = floor(q / tam), f = abs(fract(q / tam) - .5) * 2.; float j = max(smoothstep(.72, .96, f.x), smoothstep(.72, .96, f.y)); return vec3((1. + (h21(c) - .5) * .34 * det) * (1. - .42 * j * det), h21(c + 7.), j); }`,
    fCor: `
      vec2 p = vP.xy; float d = vP.z; float fw = max(length(dFdx(vWP.xz)), length(dFdy(vWP.xz))); float det = 1. - smoothstep(.035, .14, fw); vec3 c; vec3 s;
      if (d < 2.25) {                                   // passeio junto às lojas: placas claras e faixa avermelhada
        s = pedra(vec2(d, p.y), vec2(.22, .22), det); c = vec3(.64, .62, .59);
        if (d > 1.45 && d < 1.85) c = vec3(.58, .33, .28); if (d < .45) c = vec3(.52, .51, .49); c *= s.x;
      } else if (d < 2.62) {                             // canaleta de escoamento
        c = vec3(.76, .75, .72); float r = fract(p.y / .12); if (abs(d - 2.45) < .09) c = mix(c, vec3(.2), mix(.45, step(r, .5), det)); c *= 1. - .2 * step(.165, abs(d - 2.435)) * det;
      } else {
        float v = mod(p.y, 11.); vec4 K[4]; K[0] = vec4(.2, 2.3, 2.15, 1.); K[1] = vec4(-2.5, 6., 1.25, 0.); K[2] = vec4(1.9, 6.5, 1.4, 1.); K[3] = vec4(-.3, 9.25, 1.6, 0.);
        float dr = 99., raio = 0., claro = 0.; vec2 o = vec2(0.);
        for (int i = 0; i < 4; i++) { vec2 e = vec2(p.x - K[i].x, v - K[i].y); float l = length(e); if (l < K[i].z) { dr = l; raio = K[i].z; claro = K[i].w; o = e; } }
        if (dr < 90.) {                                  // disco: fiadas em anéis, aro escuro e flor de pedra vermelha
          float anel = floor(dr / .13), a = atan(o.y, o.x); s = pedra(vec2(a * (anel + .5) * .13 + anel * .37, dr), vec2(.13, .13), det);
          c = claro > .5 ? vec3(.62, .60, .57) : vec3(.53, .52, .50); if (dr > raio - .27) c = vec3(.29, .29, .30);
          if (dr < .55 * abs(cos(2. * a)) + .1 && raio > 1.3) c = vec3(.60, .38, .33); c *= s.x;
        } else {
          s = pedra(p.yx, vec2(.12, .11), det); c = vec3(.47, .455, .43);
          if (abs(p.x - 3.1 * sin(p.y * .5712)) < .42) c = vec3(.31, .31, .31); c *= s.x;
        }
      }
      c *= .93 + .12 * ru2(vWP.xz * .9) + .06 * (ru2(vWP.xz * .17) - .5);
      diffuseColor.rgb = pow(c, vec3(2.2));`,
  });
  const ma = new THREE.Mesh(g, m); ma.receiveShadow = true; ma.matrixAutoUpdate = false; cena.add(ma); return I.length / 3;
}

// ---------- letreiros ----------
function* letreiros(cena) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [i, t] of NOMES.entries()) { if (i % 2) yield; const x = (i % 4) * 256, y = (i >> 2) * 64, [f, l] = CORES[i], rua = i === 24 || i === 25 || i === 30; g.fillStyle = f; g.fillRect(x, y, 256, 64); g.strokeStyle = l; g.lineWidth = 2; if (rua) g.strokeRect(x + 4, y + 4, 248, 56); g.fillStyle = l;
    g.font = `${[2, 8, 14, 20].includes(i) ? 'italic 600' : '700'} 34px ${i % 5 === 3 ? 'Georgia,serif' : '"Barlow Semi Condensed",Arial,sans-serif'}`; g.fillText(t, x + 128, y + 34, 238); }
  yield;
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const P = [], N = [], U = []; for (const [q, n, i] of LET) { const col = i % 4, l = i >> 2, u0 = col / 4 + .003, u1 = (col + 1) / 4 - .003, v0 = 1 - (l + 1) / 16 + .002, v1 = 1 - l / 16 - .002, uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], nl = Math.hypot(...n) || 1; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); N.push(n[0] / nl, 0, n[2] / nl); U.push(...uv[k]); } }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
  const m = new THREE.Mesh(ge, new THREE.MeshLambertMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .18, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); m.matrixAutoUpdate = false; m.userData.miudo = 1; cena.add(m); return P.length / 9;
}

// ---------- pessoas: uma malha só, o passo é feito no shader ----------
const PELE = [[232, 196, 168], [206, 160, 124], [160, 112, 82], [110, 76, 56], [240, 210, 186]], ROUPA = [[190, 52, 56], [42, 80, 140], [236, 234, 228], [44, 46, 52], [70, 128, 90], [226, 170, 50], [150, 90, 150], [96, 150, 190], [204, 110, 140], [130, 130, 128]], CALCA = [[44, 58, 90], [36, 38, 44], [96, 86, 72], [70, 100, 140], [130, 126, 118]], CABELO = [[30, 24, 20], [90, 62, 40], [180, 140, 80], [150, 150, 146], [60, 40, 28]];
const ROTAS = [];
function* gente(cena, remendo) {
  const pos = [], nor = [], cor = [], aC = [], aM = [], aF = []; let n = 0;
  /** ang: para onde olha quem está parado (ângulo no mundo, 0 = leste) */
  const poe = (x, y, z, ang, { dx = 0, dy = 0, dz = 0, vel = 0, senta = 0 } = {}) => {
    n++; const fase = rn(), bolsa = rn() < .4, esc = entre(.9, 1.06), pele = um(PELE), blusa = um(ROUPA), calca = um(CALCA), cab = um(CABELO), saia = rn() < .2, longo = rn() < .45;
    const junta = (O, membro, pivo) => { for (let i = 0, v = 0; i < O.p.length; i += 3, v++) { pos.push(O.p[i] * esc, O.p[i + 1] * esc, O.p[i + 2] * esc); nor.push(O.n[v * 4] / 127, O.n[v * 4 + 1] / 127, O.n[v * 4 + 2] / 127); cor.push(O.k[v * 4] / 255, O.k[v * 4 + 1] / 255, O.k[v * 4 + 2] / 255); aC.push(x, z, -y); aM.push(dx, dz, -dy, vel); aF.push(-ang, fase, membro, pivo * esc); } };
    const sobe = senta ? -.42 : 0;                  // corpo mais baixo quando sentado (assento a ~45 cm)
    for (const s of [-1, 1]) { const O = new Obra(0, 0, 0, 0), yy = s * .1;
      if (senta) { tubo(O, [0, yy, .5], [.4, yy, .52], .085, .07, calca, 6); tubo(O, [.4, yy, .52], [.46, yy, .06], .068, .05, saia ? pele : calca, 6); O.caixa(.42, .62, yy - .055, yy + .055, 0, .07, [46, 40, 36]); junta(O, 0, 0); }
      else { tubo(O, [0, yy, .92], [0, yy, .5], .085, .066, saia ? pele : calca, 6); tubo(O, [0, yy, .5], [0, yy, .07], .066, .05, saia ? pele : calca, 6); O.caixa(-.07, .17, yy - .055, yy + .055, 0, .08, [46, 40, 36]); junta(O, s, .92); } }
    for (const s of [-1, 1]) { const O = new Obra(0, 0, 0, 0), mx = senta ? .34 : .05, my = s * (senta ? .15 : .29), mz = (senta ? 1 : .84) + sobe; tubo(O, [0, s * .24, 1.43 + sobe], [senta ? .08 : .01, s * .29, 1.13 + sobe], .058, .045, blusa, 5); tubo(O, [senta ? .08 : .01, s * .29, 1.13 + sobe], [mx, my, mz], .042, .032, pele, 5); O.tronco(mx, my, .04, .035, mz - .09, mz, 5, pele); junta(O, senta ? 0 : -s * .7, 1.43 + sobe); }
    const O = new Obra(0, 0, 0, 0); if (saia && !senta) O.liso([[0, 0, .6, .17, .24], [0, 0, .98, .13, .17]], calca, { n: 8 });
    O.liso([[0, 0, .9 + sobe, .12, .17], [0, 0, 1.08 + sobe, .105, .155], [0, 0, 1.3 + sobe, .13, .205], [0, 0, 1.44 + sobe, .115, .225], [0, 0, 1.5 + sobe, .06, .1]], blusa, { n: 9 }); tubo(O, [0, 0, 1.48 + sobe], [0, 0, 1.57 + sobe], .048, .045, pele, 6);
    O.liso([[0, 0, 1.54 + sobe, .06, .055], [.008, 0, 1.6 + sobe, .098, .086], [0, 0, 1.69 + sobe, .105, .095], [0, 0, 1.76 + sobe, .08, .075]], pele, { n: 9 });
    O.liso([[-.035, 0, (longo ? 1.5 : 1.66) + sobe, .075, longo ? .12 : .09], [-.03, 0, 1.69 + sobe, .1, .105], [-.008, 0, 1.76 + sobe, .105, .1], [0, 0, 1.805 + sobe, .05, .05]], cab, { n: 9 });
    if (bolsa && !senta) O.caixa(-.09, .09, .27, .37, .72, 1, um([[120, 80, 50], [40, 40, 44], [190, 60, 60], [230, 226, 214]])); junta(O, 0, 0);
    const B = new Obra(0, 0, 0, 0); if (!senta) { B.pol(Array.from({ length: 8 }, (_, i) => [.24 * Math.cos(i * .785), .28 * Math.sin(i * .785), .012]), [88, 84, 80]); junta(B, 0, 0); }
  };
  // sentados: bancos redondos, bancos e cadeiras
  const parado = (x, y, z, t, op) => { poe(x, y, z, t, op); obst(x, y, .45); if (op?.senta) obst(x + .45 * Math.cos(t), y + .45 * Math.sin(t), .25); };
  yield;
  for (const [i, [x, y]] of SENTAR.entries()) { yield; const t = [.3, 2.6, 4.2, 1.4, 5.3, 3.4][i % 6]; if (i !== 5 && i !== 3) parado(x + Math.cos(t) * 1.13, y + Math.sin(t) * 1.13, chaoP(x, y) + .02, t, { senta: 1 }); }
  yield;
  for (const i of OCUPADOS) if (MESAS[i]) { yield; const [x, y, z, t] = MESAS[i]; parado(x, y, z + .01, t, { senta: 1 }); }
  // olhando vitrine
  for (const [y, lado] of [[-1045, 1], [-1087, 1], [-1074, 0], [-1116, 1]]) { const [a, b] = xPiso(y), x = lado ? b - .75 : a + .75; parado(x, y, chaoP(x, y), lado ? 0 : Math.PI); yield; }
  // caminhando: trechos curtos em vai e vem; cada rota é testada a cada 0,5 m contra móveis, deque, pessoas paradas e fachadas, e desviada de lado até livrar
  const livre = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / .5); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n, [a, b] = xPiso(y);
    if (x < a + .6 || x > b - .6 || y > -1054 && y < -1040 && x > eixo(y) + 1.7 && x < eixo(y) + 6.4 || OBST.some(([ox, oy, r]) => (x - ox) ** 2 + (y - oy) ** 2 < (r + .32) ** 2)) return false; } return true; };
  const anda = function* (u, y0, y1, vel, par = 0) { for (let k = 0; k <= 70; k++) { if (k % 6 === 5) yield; const d = (k + 1 >> 1) * (k % 2 ? .2 : -.2), L = par ? [u + d, u + d + par] : [u + d], R = L.map(v => [NO_EIXO(v, y0), NO_EIXO(v, y1)]);
      if (!R.every(([p, q]) => livre(...p, ...q))) continue; for (const [[ax, ay], [bx, by]] of R) { poe(ax, ay, chaoP(ax, ay), 0, { dx: bx - ax, dy: by - ay, dz: chaoP(bx, by) - chaoP(ax, ay), vel }); ROTAS.push([ax, ay, bx, by]); } return; } };
  ROTAS.length = 0;
  for (const [u, y0, y1] of [[-.7, -1031, -1055], [-.2, -1058, -1037], [.9, -1041, -1064], [-.9, -1064, -1088], [.7, -1070, -1096], [1.2, -1089, -1112], [-1.1, -1094, -1119], [.2, -1122, -1103], [-5.6, -1051, -1072], [-7, -1076, -1093], [-5.6, -1113, -1097], [6.4, -1056, -1074], [6.5, -1112, -1095]]) { yield* anda(u, y0, y1, entre(.45, .85)); yield; }
  yield* anda(-1.55, -1074, -1096, .55, -.6);       // uma dupla lado a lado
  yield;
  const g = new THREE.BufferGeometry(); for (const [nm, v, t] of [['position', pos, 3], ['normal', nor, 3], ['aCor', cor, 3], ['aC', aC, 3], ['aM', aM, 4], ['aF', aF, 4]]) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(v), t));
  const GIRA = 'float L = length(aM.xz), ang = aF.x, k = 0., t = 0.; if (L > 0.) { t = uTempo * aM.w + aF.y * 2. * L; float s = mod(t, 2. * L); k = s < L ? s / L : 2. - s / L; ang = atan(aM.z, aM.x) + (s < L ? 0. : 3.14159265); } float cs = cos(ang), sn = sin(ang);';
  const m = remendo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'calcadao-gente', {}, {
    vCab: 'attribute vec3 aCor, aC; attribute vec4 aM, aF; varying vec3 vCorM;',
    vNormal: `{ ${GIRA} objectNormal.xz = mat2(cs, sn, -sn, cs) * objectNormal.xz; }`,
    vPos: `vCorM = aCor; { ${GIRA} if (aF.z != 0. && L > 0.) { float a = sin(t * 4.3) * .42 * aF.z, ca = cos(a), sa = sin(a); vec2 q = vec2(transformed.x, transformed.y - aF.w); transformed.x = ca * q.x - sa * q.y; transformed.y = aF.w + sa * q.x + ca * q.y; }
      transformed.xz = mat2(cs, sn, -sn, cs) * transformed.xz; transformed += aC + aM.xyz * k; }`,
    fCab: 'varying vec3 vCorM;', fCor: 'diffuseColor.rgb = pow(vCorM, vec3(2.2));',
  });
  const ma = new THREE.Mesh(g, m); ma.frustumCulled = false; ma.receiveShadow = true; ma.matrixAutoUpdate = false; cena.add(ma); return { ma, n, tri: pos.length / 9 };
}

export function* vidaCalcadao({ cena, chao, remendo }) {
  const t0 = performance.now(); chao0 = chao;
  const tp = piso(cena, remendo); yield; const tl = yield* letreiros(cena); yield; const G = yield* gente(cena, remendo);
  Object.assign(window.calcadao3d ||= {}, { rotas: ROTAS.length, obst: OBST.length, piso: tp, letreiros: tl, pessoas: G.n, triPessoas: G.tri, msVida: Math.round(performance.now() - t0) });
  return { passo(dt, x, y) { G.ma.visible = (x - 563) ** 2 + (y + 1075) ** 2 < 320 * 320; } };
}
