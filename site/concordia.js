// (em construção)
export const livreConcordia = (x, y) => false;      // true = não nasce árvore genérica aqui
export const semCarroConcordia = (x, y) => false;   // true = sem carro estacionado nem poste genérico aqui
export function pintaConcordia(g, nome) {}          // pintura do piso por cima das ruas; g em metros, nome = área de dados/vias.json
export const montaConcordia = ({ chao }) => k => {};   // prédios e mobiliário; k = { obra, poe, bate, troca, placas, solta } de marcos.js
export function vidaConcordia({ cena, chao, remendo, registra, topoPredio, toque }) { return null; }   // depois dos prédios: pessoas, objetos repetidos; pode devolver { passo(dt, x, y) }
