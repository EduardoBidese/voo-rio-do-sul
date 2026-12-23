// Junta as áreas detalhadas do Centro e do Jardim América, o Clube Concórdia e os postos; cada uma mora no próprio arquivo.
import * as C from './calcadao.js';
import * as Q from './quadras.js';
import * as A from './america.js';
import * as K from './concordia.js';
import * as P from './postos.js';

export const livreBairros = (x, y) => C.livreCalcadao(x, y) || Q.livreQuadras(x, y) || A.livreAmerica(x, y) || K.livreConcordia(x, y) || P.livrePostos(x, y);
export const semCarro = (x, y) => C.semCarroCalcadao(x, y) || Q.semCarroQuadras(x, y) || A.semCarroAmerica(x, y) || K.semCarroConcordia(x, y) || P.semCarroPostos(x, y);
export function pintaBairros(g, nome) { for (const f of [Q.pintaQuadras, C.pintaCalcadao, A.pintaAmerica, K.pintaConcordia, P.pintaPostos]) { g.save(); f(g, nome); g.restore(); } }
export const montaBairros = o => k => { for (const f of [K.montaConcordia, P.montaPostos, C.montaCalcadao, Q.montaQuadras, A.montaAmerica]) f(o)(k); };
export function vidaBairros(o) { const l = [C.vidaCalcadao(o), Q.vidaQuadras(o), A.vidaAmerica(o), K.vidaConcordia(o), P.vidaPostos(o)].filter(Boolean); return { passo(dt, x, y) { for (const v of l) v.passo?.(dt, x, y); } }; }
