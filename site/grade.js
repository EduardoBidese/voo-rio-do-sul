// Parede de uma face em ladeira, comum às zonas (Z17, Z26, Z29 ...).
// paredeEmGrade: UMA grade de andares por face, contada do beiral para baixo (topo - k*fh), sem degrau. A face vai em vãos de ~3,6 m só para
// decidir quais andares cabem em cada um: a janela sai se o peitoril ficar a menos de 0,3 m do chão do vão, ou atrás de vizinho; porta e loja
// só onde o piso da grade fica a até 0,6 m do chão. O friso corre a face inteira. (Só quebrar a grade se a face tiver mais de um telhado.)
//   parede: a ferramenta `parede` recebida em montaX; G: o que tem G.par(x, y, ux, uy).placa(...); a, b: a face (contorno anti-horário);
//   topo: cota do beiral; fh: altura do andar (mínimo 2,5); estilo: 0 a 3; vizinhos: [{ r: anel, topo }]; faixa: cor do friso; lisa: sem janela
//   junta: vãos vizinhos iguais viram um pano só e o friso fica só entre andares (menos triângulos)
//   porao: desligado por padrão. { porta: rua a até 8 m, galpao } em face de rua sem muro na frente: onde sobra base de 2,4 m ou mais em
//          3 m ou mais de largura, uma porta de garagem (ou o portão do galpão) por face e janelas pequenas nos outros vãos
//   real: o prédio da zona ({ base, topo, alt, nf, mc, nome }): em encosta a grade para nos andares declarados e o resto vira embasamento (fachadas.js, embasada)
//   cego: embasamento sem portão nem janela no desenho (a zona põe os dela)
//   rente: desligado por padrão; sobe a primeira fileira de janelas onde o terreno passaria do pé delas
//   devolve o que `parede` devolve ({ rgb, ... }), ou null se a face não tem comprimento
import { embasada } from './fachadas.js';
const PEITORIL = [.27, .32, .36, .25];     // altura do peitoril no desenho de cada estilo, em fração do andar
const dentro = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };

export function paredeEmGrade(parede, G, chao, a, b, topo, fh, { estilo = 0, loja = false, tom, semente = 1, vizinhos = [], faixa, lisa = false, junta = false, porao = null, rente = false, real = null, cego = false } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return null;
  fh = Math.max(2.5, fh);
  const R = real && embasada(real, chao, fh, estilo === 3 || /G/.test(real.mc)); if (R) { fh = R.fh; junta = true; if (estilo === 1 && R.nf < 3) estilo = 0; }
  const n = Math.max(1, Math.round(L / 3.6)), nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
  const pt = (t, fora) => [a[0] + (b[0] - a[0]) * t + nx * fora, a[1] + (b[1] - a[1]) * t + ny * fora];
  const vaos = Array.from({ length: n }, (_, v) => {
    const t = [0, .25, .5, .75, 1].map(u => (v + u) / n), z = t.map(u => chao(...pt(u, .4))), solo = Math.max(...z);
    const coberto = [t[1], t[2], t[3]].map(u => vizinhos.reduce((m, q) => dentro(q.r, ...pt(u, .6)) ? Math.max(m, q.topo) : m, -1e9)).sort((p, q) => p - q)[1];
    let k = 0; while (k < (R ? R.nf : 40) && topo - (k + 1) * fh + PEITORIL[estilo] * fh >= solo + .3 && (!rente || topo - (k + 1) * fh + .25 * fh >= solo + .06) && topo - (k + 1) * fh >= coberto - .8) k++;
    return { k, meio: z[2], baixo: Math.min(...z) };
  });
  const K = R ? R.nf : Math.max(1, ...vaos.map(v => v.k)), piso = topo - K * fh, z0 = Math.min(piso, ...vaos.map(v => v.baixo)) - .6;
  let F, de = 0;
  const noChao = v => v.k === K && Math.abs(piso - v.meio) <= .6 && !lisa;
  vaos.forEach((v, i) => {
    const p = vaos[i + 1];
    if (junta && p && p.k === v.k && noChao(p) === noChao(v)) return;
    const t = junta ? de : i; de = i + 1;
    F = parede([pt(t / n, 0), pt((i + 1) / n, 0)], z0, topo - z0, { arestas: [0], andares: K, piso, lisaAte: lisa ? topo : topo - v.k * fh, semente: semente + t * 13, tom,
      estilo: estilo === 2 && !(K === 1 && noChao(v)) ? 0 : estilo, terreo: loja && noChao(v), emb: R ? porao || cego ? 48 : 16 : 0 });
  });
  const w = G.par(a[0], a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L), baixo = Math.min(...vaos.map(v => v.baixo));
  if (!lisa) for (let k = 1; k <= K - (junta ? 1 : 0); k++) { const z = topo - k * fh; if (z + .12 > baixo) w.placa(0, L, z, z + .04 * fh, .012, faixa || F.rgb.map(c => c * .84)); }
  if (porao && F && L / n >= 3) {
    let porta = porao.porta || porao.galpao;
    vaos.forEach((v, i) => {
      const alto = lisa ? topo : topo - v.k * fh, c = (i + .5) * L / n, larg = porao.galpao ? 3 : 2.6;
      if (alto - v.meio < 2.4) return;
      const u0 = c - larg / 2, u1 = c + larg / 2, z = [u0, c, u1].map(u => chao(...pt(u / L, .4))), z1 = Math.min(Math.max(...z) + 2.2, alto - .15);
      if (porta && z1 - Math.max(...z) >= 2.1 && alto - Math.max(...z) >= 2.5 - (porao.galpao ? .2 : 0)) {
        const z0 = Math.min(...z) - .1, cor = porao.galpao ? [128, 134, 138] : [108, 100, 92];
        w.placa(u0 - .1, u1 + .1, z0, z1 + .1, .025, [196, 194, 188]); w.placa(u0, u1, z0, z1, .04, cor);
        for (let h = Math.max(...z) + .5; h < z1 - .2; h += .5) w.placa(u0, u1, h, h + .05, .05, cor.map(q => q * .76));
        porta = false;
      } else {
        const b = Math.min(chao(...pt(c / L, .4)) + 1.2, alto - .75);
        if (b < Math.max(...z) + .3) return;
        w.placa(c - .66, c + .66, b - .06, b + .56, .025, [214, 212, 206]); w.placa(c - .6, c + .6, b, b + .5, .04, [52, 62, 72]); w.placa(c - .025, c + .025, b, b + .5, .05, [214, 212, 206]);
      }
    });
  }
  return F;
}
