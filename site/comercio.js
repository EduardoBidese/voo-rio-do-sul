// Farmácias e comércio: o térreo do prédio comum vira loja (vitrine, testeira, porta, toldo, mesas, vagas) e, onde o prédio já tem desenho
// próprio numa zona, a farmácia ganha só um letreiro de bandeira, sem cobrir janela nem porta, e o comércio sem vitrine do tipo certo ganha a
// loja no trecho (modo 'zona': comercio_corte.js tira antes as janelas, portas e letreiros da zona dali). A parede de cada um sai de _scripts/comercio.py
// (posições do OpenStreetMap). Letreiro só com o tipo; cores, vitrines e o que há na frente são ilustrativos, sem marca nem nome de loja.
import * as THREE from './vendor/three.min.js';
import { Obra, TINTA, METAL } from './marcos.js';
import { carro, matObjeto } from './centro.js';
import { DADOS } from './comercio_dados.js';

export const PARTES = DADOS.length;

const lista = so => (so === undefined ? DADOS.flat() : DADOS[so] || []);
// a faixa entre a fachada e o asfalto: sem árvore, carro parado nem poste genérico na frente da loja
const naFrente = (x, y, so, folga) => lista(so).some(([, modo, ax, ay, bx, by, , , , rc]) => {
  if (modo !== 'loja') return false;
  const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, u = (x - ax) * ux + (y - ay) * uy, d = (x - ax) * uy - (y - ay) * ux;
  return u > -folga && u < L + folga && d > 0 && d < Math.min(rc, 5.5);
});
export const livreComercio = (x, y, so) => naFrente(x, y, so, 1);
export const semCarroComercio = (x, y, so) => naFrente(x, y, so, 0);
export function pintaComercio() {}

// ---------- atlas único: letreiros (só o tipo) e o que se vê por trás de cada vitrine ----------
//            texto           fundo      letra      parede (variações)
const TIPOS = {
  farmacia:    ['FARMÁCIA',    '#f6f8f6', '#1c7c46', [[232, 233, 229], [220, 228, 224], [228, 224, 214]]],
  padaria:     ['PADARIA',     '#efe3c8', '#6a3f1f', [[214, 194, 160], [196, 168, 134], [224, 214, 190]]],
  restaurante: ['RESTAURANTE', '#33302e', '#f0e2bd', [[182, 128, 98], [202, 188, 162], [142, 150, 136]]],
  lanchonete:  ['LANCHONETE',  '#46586a', '#ffffff', [[210, 200, 180], [168, 178, 184], [198, 160, 122]]],
  cafe:        ['CAFÉ',        '#4a342a', '#f2e6d0', [[188, 166, 142], [216, 206, 188], [150, 128, 110]]],
  banco:       ['BANCO',       '#3b4450', '#ffffff', [[186, 190, 194], [206, 204, 198], [158, 164, 170]]],
  hotel:       ['HOTEL',       '#2d2f36', '#ecd9a6', [[206, 196, 176], [178, 170, 160], [224, 220, 208]]],
  clinica:     ['CLÍNICA',     '#ffffff', '#1d6d74', [[230, 232, 230], [214, 224, 226], [226, 222, 212]]],
  roupas:      ['MODA',        '#1f1f22', '#f4f4f0', [[222, 218, 210], [196, 190, 186], [208, 196, 188]]],
  oficina:     ['OFICINA',     '#54585c', '#f5f5f0', [[170, 170, 164], [188, 180, 164], [150, 158, 164]]],
  pneus:       ['PNEUS',       '#26282a', '#ffffff', [[182, 182, 178], [160, 164, 168], [196, 190, 176]]],
  revenda:     ['VEÍCULOS',    '#f2f3f2', '#2e3c4e', [[204, 208, 210], [180, 184, 188], [222, 220, 214]]],
  ferragem:    ['FERRAGEM',    '#3c4a40', '#f0efe6', [[200, 192, 168], [172, 176, 166], [212, 204, 188]]],
  moveis:      ['MÓVEIS',      '#5a343c', '#f3e9d6', [[210, 200, 186], [190, 178, 166], [226, 222, 214]]],
  pet:         ['PET SHOP',    '#2f6a78', '#ffffff', [[216, 226, 224], [230, 220, 200], [196, 210, 196]]],
};
const NOMES = Object.keys(TIPOS), LADO = 1024;
const REG = { palavra: [0, 448, 448, 64], cruz: [448, 448, 64, 64] };   // 'palavra' = FARMÁCIA sem a cruz, para a bandeira
NOMES.forEach((k, i) => { REG[k] = i < 7 ? [0, i * 64, 448, 64] : [512, (i - 7) * 64, 512, 64]; });
const DENTRO = ['farmacia', 'padaria', 'restaurante', 'banco', 'hotel', 'clinica', 'roupas', 'ferragem', 'moveis', 'pet', 'revenda', 'oficina'];
DENTRO.forEach((k, i) => { REG['int_' + k] = [(i % 4) * 256, 512 + (i / 4 | 0) * 160, 256, 160]; });
const INTERIOR = { lanchonete: 'restaurante', cafe: 'padaria', pneus: 'oficina' };

function* atlas() {
  const c = document.createElement('canvas'); c.width = c.height = LADO; const g = c.getContext('2d');
  let s = 97; const rn = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const ret = (cor, x, y, w, h) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };
  const disco = (cor, x, y, r) => { g.fillStyle = cor; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const cruz = (x, y, r, cor) => { ret(cor, x - r / 3, y - r, r * 2 / 3, r * 2); ret(cor, x - r, y - r / 3, r * 2, r * 2 / 3); };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const palavra = (t, x, y, w, cor) => { g.fillStyle = cor; g.font = '800 46px Montserrat,Arial,sans-serif'; g.fillText(t, x, y, w); };
  for (const k of NOMES) {
    const [t, fundo, letra] = TIPOS[k], [x, y, w, h] = REG[k];
    ret(fundo, x, y, w, h); ret(letra, x, y + h - 5, w, 2);
    if (k === 'farmacia') { cruz(x + 44, y + h / 2, 25, letra); cruz(x + w - 44, y + h / 2, 25, letra); }
    palavra(t, x + w / 2, y + h / 2, w - 150, letra);
  }
  { const [x, y, w, h] = REG.palavra; ret('#f6f8f6', x, y, w, h); palavra('FARMÁCIA', x + w / 2, y + h / 2, w - 24, '#1c7c46'); }
  { const [x, y, w, h] = REG.cruz; ret('#f6f8f6', x, y, w, h); cruz(x + w / 2, y + h / 2, 26, '#23a457'); }
  yield;
  const prateleiras = (x, y, w, n, cores, alt = 22, passo = 30) => {
    for (let j = 0; j < n; j++) { const yy = y + j * passo; ret('#8d9094', x, yy + alt, w, 3); for (let u = x + 3; u < x + w - 8; u += 6 + rn() * 9) ret(cores[rn() * cores.length | 0], u, yy + alt - 6 - rn() * (alt - 8), 5 + rn() * 5, 6 + rn() * (alt - 8)); }
  };
  const balcao = (x, y, w, cor, tampo) => { ret(cor, x, y, w, 36); ret(tampo, x - 3, y - 5, w + 6, 6); };
  for (const k of DENTRO) {
    const [x, y, w, h] = REG['int_' + k];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const sala = (parede, piso) => { ret(parede, x, y, w, h); ret(piso, x, y + h - 30, w, 30); for (const u of [40, 128, 216]) ret('#fffbe8', x + u - 16, y + 6, 32, 6); };
    if (k === 'farmacia') { sala('#eef2f1', '#b9bdb8'); prateleiras(x + 8, y + 22, 108, 3, ['#e9f0f6', '#c8dcef', '#e8d7e6', '#cfe6d2', '#f3e6c4', '#ffffff']); prateleiras(x + 140, y + 22, 108, 3, ['#dfeadf', '#f0e0d0', '#d8e4f0', '#ffffff', '#e6d0d8']); balcao(x + 70, y + 112, 116, '#d7dedb', '#1c7c46'); }
    else if (k === 'padaria') { sala('#d9bf94', '#8a6a4c'); prateleiras(x + 10, y + 24, 236, 2, ['#b9772f', '#d19a4e', '#a8642a', '#e0b56a'], 22, 32); balcao(x + 20, y + 100, 216, '#7a4f30', '#d8c8a8'); for (let u = 30; u < 226; u += 16) disco(['#c88a3c', '#e0ab5a', '#a96a2c'][rn() * 3 | 0], x + u, y + 95, 6 + rn() * 2); }
    else if (k === 'restaurante') { sala('#6e4a3a', '#43342c'); for (let u = 34; u < 240; u += 64) { disco('#ffd58a', x + u, y + 36, 7); ret('#2b2320', x + u - 1, y + 10, 2, 22); ret('#d8cdb8', x + u - 22, y + 104, 44, 7); ret('#2b2320', x + u - 3, y + 111, 6, 28); ret('#2b2320', x + u - 30, y + 96, 7, 42); ret('#2b2320', x + u + 23, y + 96, 7, 42); } ret('#c9b58c', x + 14, y + 50, 40, 26); ret('#8a9a7a', x + 150, y + 50, 56, 26); }
    else if (k === 'banco') { sala('#c9ced4', '#8e9296'); for (let u = 14; u < 240; u += 60) { ret('#4b545e', x + u, y + 44, 44, 96); ret('#a9d3e8', x + u + 8, y + 56, 28, 22); ret('#2b3138', x + u + 10, y + 88, 24, 10); } }
    else if (k === 'hotel') { sala('#b99a72', '#6d5641'); ret('#e9dcc0', x + 70, y + 30, 116, 30); balcao(x + 62, y + 106, 132, '#57402d', '#d9c9a4'); for (const u of [22, 234]) { ret('#6b4a30', x + u - 9, y + 112, 18, 24); disco('#4c7a42', x + u, y + 96, 18); } for (const u of [46, 206]) disco('#ffe0a0', x + u, y + 50, 9); }
    else if (k === 'clinica') { sala('#e6eeee', '#aeb8b8'); ret('#1d6d74', x + 14, y + 40, 60, 8); ret('#c3d8da', x + 180, y + 34, 60, 96); balcao(x + 90, y + 104, 76, '#d6e2e2', '#1d6d74'); for (let u = 18; u < 78; u += 20) { ret('#5c8f96', x + u, y + 108, 16, 14); ret('#3c4446', x + u + 2, y + 122, 3, 14); ret('#3c4446', x + u + 11, y + 122, 3, 14); } }
    else if (k === 'roupas') { sala('#dcd6cd', '#8f857a'); for (let u = 30; u < 240; u += 49) { const cor = ['#36506e', '#8c4a50', '#c9b08a', '#3f6a55', '#2f2f33', '#c7c3bb'][rn() * 6 | 0]; disco('#e8d9c8', x + u, y + 52, 8); ret(cor, x + u - 13, y + 62, 26, 40); ret(cor, x + u - 18, y + 62, 6, 30); ret(cor, x + u + 12, y + 62, 6, 30); ret('#41464e', x + u - 10, y + 102, 8, 34); ret('#41464e', x + u + 2, y + 102, 8, 34); } }
    else if (k === 'ferragem') { sala('#cfc8b4', '#7d776a'); prateleiras(x + 8, y + 18, 240, 4, ['#b0452e', '#3f5f86', '#d2a02e', '#6d7278', '#4d7a4a'], 20, 28); }
    else if (k === 'moveis') { sala('#d8cbb8', '#9a8268'); ret('#7e5a66', x + 20, y + 96, 96, 28); ret('#8f6c78', x + 20, y + 76, 96, 22); ret('#6c4c58', x + 12, y + 90, 12, 36); ret('#6c4c58', x + 112, y + 90, 12, 36); ret('#8a6440', x + 150, y + 60, 86, 70); for (const v of [82, 106]) ret('#5c3f28', x + 154, y + v, 78, 3); disco('#ffe2a0', x + 136, y + 52, 12); ret('#5a4a38', x + 135, y + 62, 3, 66); }
    else if (k === 'pet') { sala('#d5e6e2', '#93a29e'); prateleiras(x + 10, y + 22, 120, 3, ['#c9762e', '#4c86a0', '#b34f6a', '#e0c04c', '#5d9a63']); for (const [u, v, r] of [[188, 70, 20], [166, 44, 8], [182, 34, 8], [200, 36, 8], [214, 48, 8]]) disco('#2f6a78', x + u, y + v, r); ret('#d8d2c2', x + 160, y + 108, 64, 26); }
    else if (k === 'revenda') { sala('#b8c2ca', '#6f757b'); for (const [u, cor] of [[14, '#a03830'], [134, '#dfe3e6']]) { ret(cor, x + u, y + 98, 108, 24); ret(cor, x + u + 24, y + 78, 56, 22); ret('#33414f', x + u + 30, y + 82, 20, 16); ret('#33414f', x + u + 54, y + 82, 20, 16); disco('#1d1f22', x + u + 22, y + 122, 12); disco('#1d1f22', x + u + 86, y + 122, 12); disco('#b9bdc0', x + u + 22, y + 122, 5); disco('#b9bdc0', x + u + 86, y + 122, 5); } }
    else { sala('#4a4b4c', '#343434'); ret('#5d5f61', x, y + 20, w, 50); for (let u = 14; u < 110; u += 14) ret('#a9adb0', x + u, y + 28 + rn() * 8, 4, 26); ret('#b23c2c', x + 150, y + 88, 66, 46); for (let v = 96; v < 130; v += 11) ret('#d8d8d4', x + 158, y + v, 50, 2); for (const v of [128, 112, 96]) disco('#141414', x + 50, y + v, 13); }
    g.fillStyle = 'rgba(190,220,240,.13)'; g.beginPath(); g.moveTo(x + 40, y); g.lineTo(x + 100, y); g.lineTo(x + 30, y + h); g.lineTo(x - 30, y + h); g.fill();      // reflexo do vidro
    g.restore(); yield;
  }
  return c;
}

// ---------- montagem ----------
const ACO = [178, 182, 186], ESC = [40, 44, 50], BASE = [128, 126, 120], CONC = [162, 160, 152], MAD = [128, 88, 56], PNEU = [28, 28, 30], LINHA = [232, 232, 226];
const CARROS = [[232, 234, 236], [190, 194, 200], [36, 38, 42], [150, 34, 34], [38, 68, 118], [112, 116, 122], [212, 208, 196], [56, 100, 90]];
const TOLDOS = [[[70, 112, 86], [230, 226, 212]], [[150, 92, 60], [236, 228, 208]], [[66, 88, 122], [228, 230, 232]], [[96, 70, 84], [224, 218, 210]]];
// nas lojas de prédio de zona a variação é maior: mais cores de toldo e três cores de caixilho
const TOLDOS2 = [...TOLDOS, [[168, 60, 48], [238, 232, 220]], [[52, 56, 62], [206, 200, 188]], [[196, 148, 52], [240, 234, 214]], [[54, 110, 124], [226, 232, 230]]];
const CAIXILHOS = [ESC, [226, 228, 224], [112, 80, 56]];
let PP, UV, IX, SOLIDOS, PORTAS, PECAS;

// quadro com uma região do atlas, dos cantos (base esquerda, base direita, topo direita, topo esquerda); corte: fatia da largura [de, até]
function quadro(pts, reg, corte) {
  const [x, y, w, h] = REG[reg], [c0, c1] = corte || [0, 1], u0 = (x + w * c0 + .5) / LADO, u1 = (x + w * c1 - .5) / LADO, v0 = 1 - (y + h - .5) / LADO, v1 = 1 - (y + .5) / LADO, b = PP.length / 3;
  for (const [X, Y, Z] of pts) PP.push(X, Z, -Y);
  UV.push(u0, v0, u1, v0, u1, v1, u0, v1); IX.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

function* loja(G, D, chao, it) {
  const [tipo, modo, ax, ay, bx, by, F, T, zz, rc, v] = it, zona = modo === 'zona', QUADRO = zona ? CAIXILHOS[(v >> 2) % 3] : ESC, panos = zona ? TOLDOS2 : TOLDOS, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = uy, ny = -ux;
  const W = G.par(ax, ay, ux, uy), Wd = D.par(ax, ay, ux, uy), [, , , paredes] = TIPOS[tipo], cor = paredes[v % paredes.length];
  const em = (u, d) => [ax + ux * u + nx * d, ay + uy * u + ny * d], q = (reg, u0, u1, z0, z1, d, corte) => quadro([W.p(u0, z0, d), W.p(u1, z0, d), W.p(u1, z1, d), W.p(u0, z1, d)], reg, corte);
  const colide = (u, d, ru, rd, topo, base) => SOLIDOS.push([[em(u - ru, d - rd), em(u - ru, d + rd), em(u + ru, d + rd), em(u + ru, d - rd)], topo, base]);
  const H = T - F, h = Math.min(H, 3.8), oficina = tipo === 'oficina' || tipo === 'pneus';
  // o térreo inteiro é refeito (nada da parede antiga fica pela metade)
  W.placa(0, L, zz, F + .02, .07, BASE); W.placa(0, L, F, T, .07, cor);
  colide(L / 2, .05, L / 2, .05, T);      // a parede nova: dá também a caixa da zona (sem colisão nenhuma ela não teria onde ser carregada)
  const testaZ = oficina ? F + Math.min(3.1, h - .62) : F + Math.min(2.5, h - .58), testaT = Math.min(testaZ + .68, F + h - .04);
  const miolo = Math.min(L - .5, 15), m0 = (L - miolo) / 2, m1 = L - m0;      // a loja ocupa até 15 m no meio; o resto da fachada segue com vitrine
  let porta;
  if (oficina) {
    const n = Math.max(1, Math.floor((L - .4) / 4.1)), passo = (L - .4) / n, aberto = v % n;
    porta = .2 + passo * (aberto + .5);
    for (let i = 0; i < n; i++) {
      const c = .2 + passo * (i + .5), w = Math.min(3.3, passo - .5), u0 = c - w / 2, u1 = c + w / 2, zt = testaZ - .1;
      if (i === aberto) q('int_oficina', u0, u1, F, zt, .09);
      else { W.placa(u0, u1, F, zt, .09, [122, 128, 134]); for (let z = F + .28; z < zt - .1; z += .3) Wd.placa(u0, u1, z, z + .05, .105, [96, 100, 108]); }
      for (const u of [u0, u1]) Wd.caixa(u - .07, u + .07, F, zt + .07, .07, .15, ESC); Wd.caixa(u0, u1, zt, zt + .09, .07, .17, ESC);
      yield;
    }
  } else {
    const n = Math.max(1, Math.round((L - .5) / 2.3)), passo = (L - .5) / n, vz = testaZ - .06, pz = Math.min(F + 2.35, testaZ - .18), ip = n < 3 ? 0 : (n >> 1) - (v % 2 && n > 3 ? 1 : 0), int = 'int_' + (INTERIOR[tipo] || tipo);
    for (let i = 0; i < n; i++) {
      const u0 = .25 + passo * i, u1 = u0 + passo, porte = i === ip, corte = [(i % 3) * .2, (i % 3) * .2 + Math.max(.4, Math.min(.6, passo / (vz - F) / 1.6))];
      q(int, u0 + .05, u1 - .05, porte ? F + .02 : F + .35, vz, .09, corte);
      if (!porte) Wd.caixa(u0 + .05, u1 - .05, F + .27, F + .36, .07, .13, QUADRO);
      yield;
    }
    for (let i = 0; i <= n; i++) { const u = .25 + passo * i; Wd.caixa(u - .055, u + .055, F, vz, .07, .135, QUADRO); }
    Wd.caixa(.25, L - .25, vz, vz + .06, .07, .135, QUADRO);
    porta = .25 + passo * (ip + .5);
    const lp = Math.min(1.8, passo - .16), auto = ['farmacia', 'banco', 'clinica', 'hotel'].includes(tipo);
    for (const e of [-1, 1]) Wd.caixa(porta + e * lp / 2 - .05, porta + e * lp / 2 + .05, F, pz + .08, .09, .2, ACO, METAL);
    Wd.caixa(porta - lp / 2, porta + lp / 2, pz, pz + .1, .09, .2, ACO, METAL);
    PORTAS.push({ c: em(porta, .175), z: F + .02, a: Math.atan2(uy, ux), w: lp / 2 - .05, h: pz - F - .04, auto, abre: 0 });
  }
  // testeira clara ou na cor do letreiro, com a palavra do tipo
  if (testaT - testaZ > .3) {
    const alt = testaT - testaZ - .08, larg = Math.min(miolo - .2, alt * (tipo === 'farmacia' ? 8.2 : 8.6)), c = (m0 + m1) / 2, fundo = TIPOS[tipo][1].match(/\w\w/g).map(x => parseInt(x, 16));
    W.caixa(m0, m1, testaZ, testaT, .07, .16, fundo);
    q(tipo, c - larg / 2, c + larg / 2, testaZ + .04, testaT - .04, .165);
  }
  yield;
  // degrau: rampa de concreto até a porta
  const piso = (u, d) => chao(...em(u, d)), degrau = F - piso(porta, .7);
  if (degrau > .05 && rc > .7) {
    const l = Math.min(Math.max(degrau * 5, .8), rc - .1, 2.2), a = porta - 1.1, b = porta + 1.1, p0 = [Wd.p(a, F, .07), Wd.p(b, F, .07)], p1 = [Wd.p(b, piso(b, l) + .03, l), Wd.p(a, piso(a, l) + .03, l)];
    D.pol([p0[0], p1[1], p1[0], p0[1]], CONC);
    for (const [u, k] of [[a, 1], [b, 0]]) { const t = [Wd.p(u, F, .07), Wd.p(u, piso(u, l) + .03, l), Wd.p(u, Math.min(F, piso(u, .07)) - .1, .07)]; D.pol(k ? t : t.reverse(), BASE); }
  }
  // cobertura sobre a entrada
  const livre = rc - .35;
  if (['padaria', 'restaurante', 'lanchonete', 'cafe'].includes(tipo) || tipo === 'roupas' && v % 2 || zona && ['pet', 'ferragem', 'moveis'].includes(tipo) && v % 3 === 0) {
    const p = Math.min(1.25, livre), z = testaZ - .02;
    if (p >= .45) {
      const [c1, c2] = panos[(zona ? v >> 1 : v) % panos.length], n = Math.max(3, Math.round((miolo - .2) / .5)), w = (miolo - .2) / n;
      for (let i = 0; i < n; i++) { const a = m0 + .1 + w * i, b = a + w, f = [Wd.p(a, z, .17), Wd.p(b, z, .17), Wd.p(b, z - .32, .17 + p), Wd.p(a, z - .32, .17 + p)]; D.pol(f, i % 2 ? c2 : c1); Wd.placa(a, b, z - .46, z - .32, .17 + p, i % 2 ? c2 : c1); }
      for (const u of [m0 + .1, m1 - .1]) D.pol([Wd.p(u, z, .17), Wd.p(u, z - .32, .17 + p), Wd.p(u, z - .32, .17)], c1);
    }
  } else if (['farmacia', 'clinica', 'banco', 'hotel'].includes(tipo)) {
    const p = Math.min(tipo === 'hotel' ? 2.2 : 1.1, livre), a = Math.max(.1, porta - 2), b = Math.min(L - .1, porta + 2);
    if (p >= .4) {
      Wd.caixa(a, b, testaZ - .14, testaZ - .03, .07, p, tipo === 'farmacia' || tipo === 'clinica' ? [236, 238, 236] : [86, 90, 98]);
      if (tipo === 'hotel' && p > (zona ? 1.2 : 1.5)) for (const u of [a + .12, b - .12]) { const [x, y] = em(u, p - .12); D.tronco(x, y, .07, .07, piso(u, p - .12) - .2, testaZ - .14, 8, ACO, METAL); colide(u, p - .12, .1, .1, testaZ); }
    }
  }
  yield;
  // bandeira com a cruz acesa
  if (tipo === 'farmacia' && livre > .6) {
    const u = v % 2 ? .35 : L - .35, z0 = Math.max(testaT - .75, F + 2.3), z1 = z0 + .75;
    Wd.caixa(u - .05, u + .05, z0, z1, .17, .92, [236, 240, 238]);
    quadro([Wd.p(u + .055, z0 + .03, .91), Wd.p(u + .055, z0 + .03, .18), Wd.p(u + .055, z1 - .03, .18), Wd.p(u + .055, z1 - .03, .91)], 'cruz');
    quadro([Wd.p(u - .055, z0 + .03, .18), Wd.p(u - .055, z0 + .03, .91), Wd.p(u - .055, z1 - .03, .91), Wd.p(u - .055, z1 - .03, .18)], 'cruz');
  }
  // mesas na calçada
  if (['restaurante', 'lanchonete', 'cafe'].includes(tipo) || tipo === 'padaria' && v % 2) {
    if (rc >= 2.1) for (let u = 1.1, n = 0; u < L - 1.1 && n < 4; u += 2.3) {
      if (Math.abs(u - porta) < 1.6) continue; n++;
      const d = Math.min(1.25, rc - .8), [x, y] = em(u, d), g = chao(x, y) + .05, tampo = panos[(v + 1) % panos.length][0];
      D.tronco(x, y, .04, .04, g - .15, g + .74, 6, ACO, METAL); D.tronco(x, y, .36, .36, g + .74, g + .78, 10, tampo);
      for (const e of [-.62, .62]) { const [cx, cy] = em(u + e, d), c = new Obra(cx, cy, Math.atan2(uy, ux), g); c.caixa(-.2, .2, -.2, .2, .42, .47, ESC); c.caixa(e < 0 ? -.2 : .16, e < 0 ? -.16 : .2, -.2, .2, .47, .92, ESC); for (const [i, j] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) c.caixa(i - .02, i + .02, j - .02, j + .02, -.15, .42, ACO); D.junta(c); }
      colide(u, d, .75, .38, g + .85);
      yield;
    }
  }
  // o que cada ramo põe na frente
  if (tipo === 'pneus' || tipo === 'oficina') {
    const n = tipo === 'pneus' ? 3 : 1;
    if (rc >= 1.4) for (let i = 0; i < n; i++) {
      const u = i === 1 ? L - .65 : .65 + i * .35, d = .55 + (i === 2 ? .15 : 0), [x, y] = em(u, d), g = chao(x, y), alto = 3 + (v + i) % 3;
      for (let k = 0; k < alto; k++) { D.tronco(x, y, .33, .33, g + k * .22, g + k * .22 + .2, 10, PNEU); D.tronco(x, y, .15, .15, g + k * .22 + .2, g + k * .22 + .205, 8, ACO); }
      colide(u, d, .36, .36, g + Math.max(.8, alto * .22));
    }
  }
  if (tipo === 'ferragem' && rc >= 1.5) {
    for (const [u, c] of [[.6, [62, 92, 132]], [1.25, [150, 70, 50]]]) { const [x, y] = em(u, .6), g = chao(x, y); D.tronco(x, y, .28, .28, g - .1, g + .88, 10, c); D.tronco(x, y, .3, .3, g + .88, g + .93, 10, ACO); colide(u, .6, .3, .3, g + .93); }
    const u = L - .9, g = piso(u, .7); for (const e of [-.22, .22]) Wd.barra(u + e, g - .05, u + e, g + 2, .06, .2, .26, [196, 150, 60]); for (let z = g + .3; z < g + 1.9; z += .3) Wd.caixa(u - .22, u + .22, z, z + .04, .21, .25, [196, 150, 60]);
    colide(u, .25, .3, .14, g + 2);
  }
  if (tipo === 'padaria' && rc >= 1.2) { const u = Math.min(L - .6, porta + 1.7), [x, y] = em(u, .7), g = chao(x, y), c = new Obra(x, y, Math.atan2(uy, ux), g); c.caixa(-.28, .28, -.03, .03, 0, .9, MAD); c.caixa(-.22, .22, -.045, .045, .2, .82, [44, 56, 50]); D.junta(c); colide(u, .7, .3, .1, g + .9); }
  yield;
  // vagas na frente (e o pátio da revenda)
  const carroEm = (u, d, ang, k) => {
    const [x, y] = em(u, d), g = chao(x, y) + .1; carro(D, x, y, ang, g, 0, { tipo: k % 3, cor: CARROS[k % 8] });
    const c = Math.cos(ang), s = Math.sin(ang); SOLIDOS.push([[[-2.2, -.88], [2.2, -.88], [2.2, .88], [-2.2, .88]].map(([p, r]) => [x + p * c - r * s, y + p * s + r * c]), g + 1.45]);
  };
  const pinta = (u, d0, d1) => { for (let d = d0; d < d1 - .05; d += 1.1) { const e = Math.min(d1, d + 1.1), p = (a, b) => { const [x, y] = em(a, b); return [x, y, chao(x, y) + .14]; }; D.pol([p(u - .05, d), p(u - .05, e), p(u + .05, e), p(u + .05, d)], LINHA); } };
  if (rc >= 5.2 && !oficina) {
    const n = Math.min(tipo === 'revenda' ? 7 : 4, Math.floor(L / 2.6)), u0 = (L - n * 2.6) / 2, d0 = Math.max(.9, rc - 5);
    // piso de concreto sob as vagas (o chão em volta pode ser grama ou terra): dentro da largura da fachada e antes do asfalto
    const chapa = (a, b, c, e) => { const p = (u, d) => { const [x, y] = em(u, d); return [x, y, chao(x, y) + .09]; }; D.pol([p(a, c), p(a, e), p(b, e), p(b, c)], CONC); };
    for (let u = u0 - .1; u < u0 + n * 2.6 + .05; u += 1.3) for (let d = d0 - .15, fim = Math.min(rc - .15, d0 + 4.9); d < fim - .05; d += 1.1) chapa(u, Math.min(u0 + n * 2.6 + .1, u + 1.3), d, Math.min(fim, d + 1.1));
    for (let i = 0; i <= n; i++) pinta(u0 + i * 2.6, d0, Math.min(rc - .15, d0 + 4.8));
    for (let i = 0; i < n; i++) { const u = u0 + 1.3 + i * 2.6; if (tipo === 'revenda' || (v + i) % 3 === 0 && Math.abs(u - porta) > 1.6) { carroEm(u, d0 + 2.35, Math.atan2(ny, nx) + (tipo === 'revenda' ? 0 : Math.PI), v + i * 3); yield; } }
  } else if (tipo === 'revenda' && rc >= 2.4) {
    for (let u = 2.5; u < L - 2.3; u += 5.1) { if (Math.abs(u - porta) < 2.6 && rc < 3.4) continue; carroEm(u, Math.min(rc - 1, Math.max(1.35, rc - 1.1)), Math.atan2(uy, ux), v + (u | 0)); yield; }
  }
}

// prédio que já tem desenho próprio: só a bandeira, presa na parede, acima da altura da cabeça
function bandeira(D, it) {
  const [, , ax, ay, bx, by, F, , , rc, v] = it, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, [d0 = .02, uf, dz = 0] = it.slice(11);
  const W = D.par(ax, ay, ux, uy), u = uf ?? (v % 2 ? .4 : L - .4), d1 = d0 + Math.min(.95, Math.max(.6, rc - .2)), z0 = F + 2.65 + dz, z1 = z0 + 1.08, verde = [28, 124, 70];
  SOLIDOS.push([[[u - .07, d0], [u - .07, d1], [u + .07, d1], [u + .07, d0]].map(([a, d]) => [ax + ux * a + uy * d, ay + uy * a - ux * d]), z1, z0]);
  W.caixa(u - .05, u + .05, z0, z1, d0, d1, [236, 240, 238]); W.caixa(u - .06, u + .06, z1, z1 + .06, d0, d1 + .02, verde); W.caixa(u - .06, u + .06, z0 - .06, z0, d0, d1 + .02, verde);
  for (const [s, a, b] of [[1, d1 - .03, d0 + .03], [-1, d0 + .03, d1 - .03]]) {
    const x = u + s * .055, m = (a + b) / 2, r = (b - a) * .38;
    quadro([W.p(x, z0 + .3, m - r), W.p(x, z0 + .3, m + r), W.p(x, z1 - .05, m + r), W.p(x, z1 - .05, m - r)], 'cruz');
    quadro([W.p(x, z0 + .05, a), W.p(x, z0 + .05, b), W.p(x, z0 + .26, b), W.p(x, z0 + .26, a)], 'palavra');
  }
}

export const montaComercio = ({ chao, so }) => function* (k) {
  PP = []; UV = []; IX = []; SOLIDOS = []; PORTAS = []; PECAS = null;
  const G = new Obra(0, 0, 0, 0), D = new Obra(0, 0, 0, 0);
  for (const it of lista(so)) {
    if (it[1] === 'placa') bandeira(D, it); else yield* loja(G, D, chao, it);
    yield;
  }
  D.frio(); PECAS = D; G.assentada = true;      // as alturas já saem do chão: nada para o assenta.js mexer
  if (G.p.length) k.poe(G);
};

let TEX = null;
export function* vidaComercio({ cena, remendo, registra, so }) {
  for (const s of SOLIDOS) registra(...s);
  if (!IX.length) return null;
  if (!TEX) { TEX = new THREE.CanvasTexture(yield* atlas()); TEX.colorSpace = THREE.SRGBColorSpace; TEX.anisotropy = 4; TEX.userData.fixa = 1; }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PP), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2)); ge.setIndex(IX); ge.computeVertexNormals(); ge.computeBoundingSphere();
  // de noite vitrine e letreiro ficam acesos
  const pl = new THREE.Mesh(ge, remendo(new THREE.MeshLambertMaterial({ map: TEX }), 'comercio_placa', {}, { fCor: '#include <map_fragment>', fLuz: 'outgoingLight = mix(outgoingLight, max(outgoingLight, diffuseColor.rgb * .92), smoothstep(.35, .9, uNoite));' }));
  pl.matrixAutoUpdate = false; pl.userData.miudo = 1; cena.add(pl);
  yield;
  if (PECAS.p.length) { const m = PECAS.malha(matObjeto(remendo)); m.castShadow = false; m.userData.miudo = 1; cena.add(m); }
  PECAS = null;
  // folhas de vidro das portas: uma malha só; as automáticas correm quando alguém chega
  const portas = PORTAS.slice();
  if (!portas.length) return { passo() {} };
  const folha = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, .03), remendo(new THREE.MeshLambertMaterial({ color: 0x9fc4d4, transparent: true, opacity: .42, depthWrite: false }), 'comercio_porta', {}, {}), portas.length * 2);
  const o = new THREE.Object3D();
  const poe = (i) => { const p = portas[i], c = Math.cos(p.a), s = Math.sin(p.a); for (const e of [-1, 1]) { const u = e * (p.w / 2 + .005 + p.abre * p.w * .92); o.position.set(p.c[0] + c * u, p.z + p.h / 2, -(p.c[1] + s * u)); o.rotation.set(0, p.a, 0); o.scale.set(p.w, p.h, 1); o.updateMatrix(); folha.setMatrixAt(i * 2 + (e + 1) / 2, o.matrix); } };
  portas.forEach((_, i) => poe(i));
  folha.instanceMatrix.setUsage(THREE.DynamicDrawUsage); folha.computeBoundingSphere(); folha.userData.miudo = 1; cena.add(folha);
  return {
    passo(dt, x, y) {
      let mudou = false;
      portas.forEach((p, i) => { if (!p.auto) return; const q = Math.hypot(x - p.c[0], y - p.c[1]) < 9 ? 1 : 0; if (p.abre === q) return; p.abre = q > p.abre ? Math.min(1, p.abre + dt * 1.6) : Math.max(0, p.abre - dt * 1.6); poe(i); mudou = true; });
      if (mudou) folha.instanceMatrix.needsUpdate = true;
    },
  };
}
