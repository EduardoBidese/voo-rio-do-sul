// Registro das zonas detalhadas. Cada uma mora no próprio arquivo, que só é baixado quando a câmera chega perto (zonas.js).
// O que a partida precisa saber sem rodar o módulo vem de dados/zonas.json (feito por _scripts/zonas.mjs): onde não nasce árvore nem carro,
// contornos das construções e quais prédios genéricos cada zona substitui.
// Zona nova: acrescentar aqui (o arquivo tem o nome da chave) e rodar `node _scripts/zonas.mjs` (`--check` diz se o json está em dia).
// O arquivo exporta livreX, semCarroX, pintaX, montaX e vidaX, com X = o sufixo abaixo. A zona entra e sai várias vezes na mesma visita:
//  - montaX e vidaX são geradores (function*), com um `yield` a cada 10 ms de trabalho ou menos (o console avisa acima de 50 ms);
//  - todo estado do módulo (sementes, listas) recomeça no início de montaX;
//  - colisão só por k.bate/k.bateP (ou registra, em vidaX); tudo o que desenhar vai na `cena` recebida;
//  - textura em propriedade do material (map etc.), senão não é solta; textura guardada entre montagens leva userData.fixa;
//  - placas, pessoas e miudezas levam mesh.userData.miudo = 1 (somem de longe), menos a malha que o sombreador desloca (a caixa fica na origem);
//  - k.placas é ignorado dentro de zona; cada genérico deve ser substituído por uma zona só (o console avisa).
export const MODULOS = {
  calcadao: ['Calcadao', () => import('./calcadao.js')],
  quadras: ['Quadras', () => import('./quadras.js')],
  america_oeste: ['AmericaOeste', () => import('./america_oeste.js')],          // Jardim América em três (código em america.js): até a Rua Abraham Lincoln
  america_centro: ['AmericaCentro', () => import('./america_centro.js')],       // entre a Abraham Lincoln e a Duque de Caxias
  america_leste: ['AmericaLeste', () => import('./america_leste.js')],          // da Duque de Caxias para leste
  concordia: ['Concordia', () => import('./concordia.js')],
  postos: ['Postos', () => import('./postos.js')],          // um por posto (PARTES)
  z01: ['Z01', () => import('./z01.js')],            // Centro: Avenida Oscar Barcelos, Praça Nereu Ramos, ponte Curt Hering
  z02: ['Z02', () => import('./z02.js')],                   // Centro: Avenida 7 de Setembro
  z03: ['Z03', () => import('./z03.js')],                    // Canoas: Rodovia Ingo Hering
  z04: ['Z04', () => import('./z04.js')],                    // Centro: Ruy Barbosa, XV de Novembro, Ponte dos Arcos e elevado
  z05: ['Z05', () => import('./z05.js')],                    // Centro: Alameda Aristiliano Ramos e ladeiras até a Rua Humaitá
  z06: ['Z06', () => import('./z06.js')],                    // Canoas: Rua Princesa Isabel, pontes pênsil e Waldemar Bornhausen
  z07: ['Z07', () => import('./z07.js')],                    // Centro e Jardim América: Tiradentes, Nilo Marchi, batalhão
  z08: ['Z08', () => import('./z08.js')],                    // Eugênio Schneider: Rua Botânico Kuhlmann
  z09: ['Z09', () => import('./z09.js')],                    // Santana: Rua Eufrázia Tomio e ladeiras vizinhas
  z10: ['Z10', () => import('./z10.js')],                    // Eugênio Schneider: Rua Pará
  z11: ['Z11', () => import('./z11.js')],                    // Canoas: Rua Dom Pedro II, as duas margens
  z13: ['Z13', () => import('./z13.js')],                    // Eugênio Schneider: Rua Ruy Barbosa
  z12: ['Z12', () => import('./z12.js')],                    // Santana: Avenida Oscar Barcelos e Alameda Aristiliano Ramos
  z26: ['Z26', () => import('./z26.js')],                    // Santana: Rua Humaitá, Igreja Nossa Senhora das Graças
  z17: ['Z17', () => import('./z17.js')],                    // Jardim América: Rodovia Ingo Hering
  z24: ['Z24', () => import('./z24.js')],                    // Budag: Rodovia Ingo Hering, Igreja São Francisco de Assis e praças
  z25: ['Z25', () => import('./z25.js')],                    // Budag: Rua Dom Pedro II
  z16: ['Z16', () => import('./z16.js')],                    // Sumaré: Rua XV de Novembro, parque e bosque
  z22: ['Z22', () => import('./z22.js')],                    // Canoas: Rodovia Ingo Hering, ao norte
  z29: ['Z29', () => import('./z29.js')],                    // Laranjeiras: Rua XV de Novembro, Igreja São José Operário e Praça Griseldis Larsen
  z20: ['Z20', () => import('./z20.js')],                    // Santana: Avenida Oscar Barcelos, Cemitério Municipal e Igreja Batista
  z28: ['Z28', () => import('./z28.js')],                    // Jardim América: Rua Prefeito Wenceslau Borini
  z14: ['Z14', () => import('./z14.js')],                    // Jardim América: Alameda Aristiliano Ramos e Ponte Dom Tito Buss
  z15: ['Z15', () => import('./z15.js')],                    // Santana: Estrada Blumenau e Aristiliano Ramos
  z18: ['Z18', () => import('./z18.js')],                    // Budag: Avenida Governador Jorge Lacerda, hospital, igreja e cemitério
  z21: ['Z21', () => import('./z21.js')],                    // Boa Vista: Rua Guanabara, escola João Custódio da Luz e Praça Idalício Elias Vieira
  z27: ['Z27', () => import('./z27.js')],                    // Progresso: Rua Benedito Novo, ginásio e escola
  z23: ['Z23', () => import('./z23.js')],                    // Canta Galo: Rodovia Ingo Hering, escola e galpões
  mercados: ['Mercados', () => import('./mercados.js')],    // o atacarejo da BR-470 (os outros mercados são desenhados pela zona onde estão)
  comercio: ['Comercio', () => import('./comercio.js')],    // farmácias e comércio no térreo dos prédios, um quadro de 500 m por parte (PARTES)
  novos: ['Novos', () => import('./novos.js')],            // loteamentos e galpões que o levantamento de 2012 não viu, um grupo por parte (PARTES)
};

let ZONAS = [], VIZ = new Map();
export const telas = [];            // tapetes de rua já pintados: a zona pinta o dela por cima quando entra
const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
// máscara de 1 m por linhas: [x0, y0, [[quantas linhas iguais, ini, fim, ini, fim…], …]]
function mascara([x0, y0, grupos]) { const linhas = []; for (const [n, ...t] of grupos) for (let i = 0; i < n; i++) linhas.push(t); return { x0, y0, linhas }; }
// (chamada para cada árvore da cidade na partida: sem desmontar listas e sem funções por chamada)
function naMascara(z, tipo, x, y) {
  const c = z.caixa; if (x < c[0] || x > c[2] || y < c[1] || y > c[3]) return false;
  const m = z[tipo], j = Math.floor(y - m.y0); if (j < 0 || j >= m.linhas.length) return false;
  const l = m.linhas[j], i = x - m.x0; for (let k = 0; k < l.length; k += 2) if (i >= l[k] && i < l[k + 1]) return true;
  return false;
}
function marcado(tipo, x, y) {
  for (let n = 0; n < ZONAS.length; n++) if (naMascara(ZONAS[n], tipo, x, y)) return true;
  return false;
}
// contorno em decímetros: [marca, x, y, dx, dy, …]; marca 1 = afasta árvore genérica, 2 = colisão (afasta carro e poste)
function contorno(v) { const r = []; for (let i = 1, x = 0, y = 0; i < v.length; i += 2) r.push([(x += v[i]) / 10, (y += v[i + 1]) / 10]); return { marca: v[0], r, m: [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length] }; }

export function poeZonas(json) {
  VIZ = new Map();
  ZONAS = json.z.map((z, n) => {
    const Z = { id: z.id, m: z.m, so: z.so, tri: Number.isFinite(z.t) && z.t > 0 ? z.t : (console.warn(`zona ${z.id}: sem custo em dados/zonas.json (rode node _scripts/zonas.mjs); contada como 150 mil triângulos`), 150e3), celulas: new Map(), caixa: z.c, generos: z.g.reduce((a, d) => (a.push((a.at(-1) ?? 0) + d), a), []), pinta: z.pinta, livre: mascara(z.a), semCarro: mascara(z.s) };
    for (const v of z.p) { const p = contorno(v); p.zona = n; { const i = Math.floor(p.m[0] / 60), j = Math.floor(p.m[1] / 60); Z.celulas.set(i * 1000 + j, [i * 60 + 30, j * 60 + 30]); } const X = p.r.map(q => q[0]), Y = p.r.map(q => q[1]); for (let i = Math.floor((Math.min(...X) - 3) / 60); i <= Math.floor((Math.max(...X) + 3) / 60); i++) for (let j = Math.floor((Math.min(...Y) - 3) / 60); j <= Math.floor((Math.max(...Y) + 3) / 60); j++) { const c = i * 1000 + j; (VIZ.get(c) || VIZ.set(c, []).get(c)).push(p); } }
    return Z;
  });
  return ZONAS;
}
const viz = (x, y) => VIZ.get(Math.floor(x / 60) * 1000 + Math.floor(y / 60)) || [];
export const livreBairros = (x, y) => marcado('livre', x, y) || viz(x, y).some(p => p.marca & 1 && Math.abs(p.m[0] - x) < 45 && Math.abs(p.m[1] - y) < 45 && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => dentro(p.r, x + a, y + b)));
export const semCarro = (x, y) => marcado('semCarro', x, y);
/** há construção de zona detalhada ali, montada ou não */
export const cheioBairros = (x, y) => viz(x, y).some(p => p.marca & 2 && dentro(p.r, x, y));
export function pintaBairros(g, nome) { telas.push([g, nome]); }
/** como zonaMontada, mas só a parte que marcou aquele ponto (tipo 'livre' ou 'semCarro'): é a que tem a placa ou o ponto de ônibus dali */
export const zonaMontadaEm = (m, tipo, x, y) => ZONAS.some(z => (z.m === m || z.m.startsWith(m + '_')) && z.estado === 'dentro' && naMascara(z, tipo, x, y));
/** como cheioBairros, só de uma zona */
export const zonaMontada = m => ZONAS.some(z => (z.m === m || z.m.startsWith(m + '_')) && z.estado === 'dentro');     // 'america' vale para qualquer das três partes
export const cheioZona = (n, x, y) => viz(x, y).some(p => p.zona === n && p.marca & 2 && dentro(p.r, x, y));
/** muda quando uma zona que toca o retângulo entra ou sai: quem monta algo consultando topoPredio guarda o número e refaz se mudar */
const toca = (c, x0, y0, x1, y1) => c[2] >= x0 && c[0] <= x1 && c[3] >= y0 && c[1] <= y1;
export const versaoZonas = (x0, y0, x1, y1) => ZONAS.reduce((s, z) => toca(z.caixa, x0, y0, x1, y1) ? s + (z.versao || 0) : s, 0);
export const zonaEntrando = (x0, y0, x1, y1) => ZONAS.some(z => z.estado === 'montando' && toca(z.caixa, x0, y0, x1, y1));
