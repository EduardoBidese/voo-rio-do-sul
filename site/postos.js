// (em construção)
export const livrePostos = (x, y) => false;      // true = não nasce árvore genérica aqui
export const semCarroPostos = (x, y) => false;   // true = sem carro estacionado nem poste genérico aqui
export function pintaPostos(g, nome) {}          // pintura do piso por cima das ruas; g em metros, nome = área de dados/vias.json
export const montaPostos = ({ chao }) => k => {};   // prédios e mobiliário; k = { obra, poe, bate, troca, placas, solta } de marcos.js
export function vidaPostos({ cena, chao, remendo, registra, topoPredio, toque }) { return null; }   // depois dos prédios: pessoas, objetos repetidos; pode devolver { passo(dt, x, y) }
