// Acabamento da BR-470, montado bloco a bloco junto com a malha (site/malha.js): acostamento, faixa de brita e grama na beira, tufos de
// capim, zebrado dos entroncamentos, defensa metálica (com colisão) e placas genéricas. O traçado e os quilômetros são do OpenStreetMap; o
// resto é ILUSTRATIVO. Onde vai cada peça: dados/br.json, feito por _scripts/br.py.
import { METAL } from './marcos.js';
import { livrePostos } from './postos.js';

const RAD = Math.PI / 180;
export const foraBR = (x, y) => (x + 95) ** 2 + (y + 204) ** 2 > 110 ** 2;      // a área do túnel do Fundo Canoas fica como estava (igual em _scripts/br.py)
export const FAIXA = 3.65;                                                      // meia pista: daí para fora é acostamento

let dados = null, pedido = false; const feitas = new Set();                    // a colisão de cada vão de defensa se registra uma vez só
/** nulo enquanto não chegou: a malha espera para montar o primeiro bloco */
export function dadosBR() {
  if (!pedido) { pedido = true; fetch('dados/br.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => dados = j).catch(e => { console.warn('dados/br.json', e); dados = { defensas: [], sinais: [], zebra: [] }; }); }
  return dados;
}

/** pintura no chão: antes do asfalto, a beira (brita 8, grama 9, grama rala 10); depois dele, o acostamento (11) e o zebrado (branco, 2) */
export function beiraBR(D, noEixo, fora) {
  for (const w of D.ways) {
    if (w.ar || w.piso || !w.t.startsWith('trunk')) continue;
    for (let i = 0; i + 1 < w.p.length; i++) {
      const [a, b] = [w.p[i], w.p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, h = w.w / 2;
      for (let s = 0; s < l; s += 8) {
        const e = Math.min(l, s + 8), mx = a[0] + ux * (s + e) / 2, my = a[1] + uy * (s + e) / 2; if (!fora(mx, my)) continue;
        for (const k of [1, -1]) for (const [v0, v1, m] of [[h + .5, h + 1.4, 8], [h + 1.4, h + 3.1, 9], [h + 3.1, h + 4.7, 10]]) noEixo(a[0], a[1], ux, uy, s - .2, e + .2, k > 0 ? v0 : -v1, k > 0 ? v1 : -v0, m);
      }
    }
  }
}
export function zebraBR(noEixo, dentro) {
  for (const [ax, ay, bx, by] of dados?.zebra || []) {
    const l = Math.hypot(bx - ax, by - ay); if (!dentro(ax, ay) || !foraBR(ax, ay) || l < .5) continue;
    noEixo(ax, ay, (bx - ax) / l, (by - ay) / l, 0, l, -.2, .2, 2);
  }
}

/** capim na beira: três folhas cruzadas por tufo, baixo (não é obstáculo) */
function mato(O, D, C) {
  const { chao, folga, vago, rn, toque } = C, passo = toque ? 3.4 : 1.7, COR = [[96, 116, 52], [112, 126, 58], [134, 132, 70], [84, 104, 46]];
  for (const w of D.ways) {
    if (w.ar || w.piso || w.t !== 'trunk') continue; let falta = 0;
    for (let i = 0; i + 1 < w.p.length; i++) {
      const [a, b] = [w.p[i], w.p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      for (; falta < l; falta += passo) for (const k of [1, -1]) {
        const v = k * (w.w / 2 + 1.7 + rn() * 2.6), u = falta + rn() * passo, x = a[0] + ux * u - uy * v, y = a[1] + uy * u + ux * v, alt = .2 + rn() * .28, g = rn() * 6.3, cor = COR[rn() * 4 | 0];
        // livrePostos: nada de capim no pátio dos postos
        if (!C.dentro(x, y) || !foraBR(x, y) || C.fora(x, y) || folga(x, y) < 1.2 || !vago(x, y, .4) || livrePostos(x, y)) continue; const z = chao(x, y) - .05;
        for (let j = 0; j < 3; j++) { const c = Math.cos(g + j * 2.09), s = Math.sin(g + j * 2.09); O.pol([[x - s * .16, y + c * .16, z], [x + s * .16, y - c * .16, z], [x + c * .2, y + s * .2, z + alt]], cor); }
      }
      falta -= l;
    }
  }
}

/** defensa metálica: lâmina em duas dobras e um poste a cada 4 m; as pontas descem até o chão */
function defensas(O, C) {
  const { chao, registra, dentro, vago } = C, ACO = [176, 182, 188], SOMBRA = [128, 134, 142], POSTE = [120, 124, 130];
  dados.defensas.forEach((d, n) => {
    for (let i = 0; i + 3 < d.length; i += 2) {
      const ax = d[i], ay = d[i + 1], bx = d[i + 2], by = d[i + 3], mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(bx - ax, by - ay);
      const id = n + ':' + i, posto = feitas.has(id);      // bloco refeito: o vão já registrado não se rejeita pela própria colisão
      if (!dentro(mx, my) || l < .5 || l > 8 || C.fora(mx, my) || !posto && !vago(mx, my, .3)) continue;
      const za = chao(ax, ay), zb = chao(bx, by), ha = i === 0 ? .08 : .72, hb = i + 4 >= d.length ? .08 : .72;
      for (const [de, ate, cor] of [[-.16, -.02, SOMBRA], [-.02, .14, ACO]]) O.pol([[ax, ay, za + Math.max(0, ha + de - .14)], [bx, by, zb + Math.max(0, hb + de - .14)], [bx, by, zb + hb + ate - .14 + .14], [ax, ay, za + ha + ate]], cor, METAL);
      O.tronco(ax, ay, .06, .06, za - .4, za + ha, 4, POSTE, METAL);
      if (i % 6 === 0) O.caixa(ax - .06, ax + .06, ay - .06, ay + .06, za + ha, za + ha + .1, [222, 150, 40]);
      if (posto) continue; feitas.add(id);
      const nx = -(by - ay) / l * .14, ny = (bx - ax) / l * .14;
      registra([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]], Math.max(za, zb) + .85);
    }
  });
}

// ---------- placas: desenhadas no atlas do bloco, em coordenadas da própria placa ----------
const F = '"Barlow Semi Condensed","Arial Narrow",sans-serif';
const bola = (c, x, y, r, cor) => { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const texto = (c, t, x, y, px, cor, larg) => { c.fillStyle = cor; c.font = `700 ${px}px ${F}`; c.fillText(t, x, y, larg); };
const moldura = (c, w, h, cor, borda) => { c.fillStyle = borda; c.fillRect(0, 0, w, h); c.fillStyle = cor; c.fillRect(4, 4, w - 8, h - 8); c.strokeStyle = borda; c.lineWidth = 2; c.strokeRect(7, 7, w - 14, h - 14); };
/** tipo -> [largura, altura, altura do pé, recorte redondo/losango] em metros; desenho em 100 px por metro */
const TAM = { vel: [1, 1, 1.9], curva: [1.15, 1.15, 1.85], km: [.8, 1, 1.1], br: [.9, 1, 1.9], destino: [3.2, 1.5, 2.1] };
function desenha(c, tipo, arg) {
  if (tipo === 'vel') { bola(c, 50, 50, 49, '#c4231f'); bola(c, 50, 50, 39, '#f7f7f4'); texto(c, arg, 50, 52, 46, '#1b1d20'); texto(c, 'km/h', 50, 77, 13, '#1b1d20'); }
  else if (tipo === 'curva') {
    c.save(); c.translate(57.5, 57.5); c.rotate(Math.PI / 4); c.fillStyle = '#1b1d20'; c.fillRect(-40, -40, 80, 80); c.fillStyle = '#f2c115'; c.fillRect(-36, -36, 72, 72); c.restore();
    c.translate(57.5, 57.5); if (arg === 'd') c.scale(-1, 1); c.strokeStyle = c.fillStyle = '#1b1d20'; c.lineWidth = 9; c.beginPath(); c.moveTo(9, 30); c.lineTo(9, 4); c.quadraticCurveTo(9, -12, -8, -15); c.stroke(); c.beginPath(); c.moveTo(-28, -18); c.lineTo(-7, -29); c.lineTo(-9, -2); c.fill();
  } else if (tipo === 'km') { moldura(c, 80, 100, '#1c6b3f', '#f4f4f0'); texto(c, 'km', 40, 30, 26, '#fff'); texto(c, arg, 40, 66, 40, '#fff', 66); }
  else if (tipo === 'br') { c.fillStyle = '#f4f4f0'; c.beginPath(); c.moveTo(4, 4); c.lineTo(86, 4); c.lineTo(86, 56); c.quadraticCurveTo(80, 86, 45, 98); c.quadraticCurveTo(10, 86, 4, 56); c.fill(); c.strokeStyle = '#1b1d20'; c.lineWidth = 3; c.stroke(); texto(c, 'BR', 45, 30, 30, '#1b1d20'); texto(c, arg, 45, 62, 36, '#1b1d20'); }
  else {
    const [longe, cidade] = arg.split('|'); moldura(c, 320, 150, '#1c6b3f', '#f4f4f0'); const linha = (t, y) => { texto(c, t, 142, y, 40, '#fff', 240); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(286, y - 21); c.lineTo(302, y - 1); c.lineTo(292, y - 1); c.lineTo(292, y + 18); c.lineTo(280, y + 18); c.lineTo(280, y - 1); c.lineTo(270, y - 1); c.fill(); };
    if (cidade) { linha(longe, 48); linha(cidade, 106); } else linha(longe, 77);
  }
}
/** placas do bloco: os postes entram na obra; devolve os quadros (frente e verso) e o que desenhar no atlas */
function placas(O, C, quadro) {
  const { chao, registra, dentro, vago, folga } = C, usadas = new Map();
  dados.sinais.forEach(([x, y, g, tipo, arg], n) => {
    if (!dentro(x, y) || !foraBR(x, y) || C.fora(x, y) || !feitas.has('s' + n) && !vago(x, y, .5) || folga(x, y) < .7) return;
    feitas.add('s' + n);
    const [l, h, pe] = TAM[tipo], z = chao(x, y), a = g * RAD, de = a + Math.PI, lx = -Math.sin(a), ly = Math.cos(a), larga = l > 2, postes = larga ? [-l * .32, l * .32] : [0];
    for (const v of postes) { const px = x + lx * v, py = y + ly * v; O.tronco(px, py, .055, .055, chao(px, py) - .4, z + pe + h * (larga ? .9 : .4), 6, [176, 180, 184], METAL); const id = 's' + n + ':' + v; if (!feitas.has(id)) { feitas.add(id); registra([[px - .09, py - .09], [px + .09, py - .09], [px + .09, py + .09], [px - .09, py + .09]], z + pe + h); } }
    const chave = tipo + '|' + arg; if (!usadas.has(chave)) usadas.set(chave, [usadas.size, tipo, arg]);
    quadro(x + Math.cos(de) * .08, y + Math.sin(de) * .08, z + pe + h / 2, de, l, h, ['br', usadas.get(chave)[0]]);
    // verso: chapa cinza no mesmo recorte
    const verso = 'v' + tipo; if (!usadas.has(verso)) usadas.set(verso, [usadas.size, tipo, null]);
    quadro(x + Math.cos(a) * .07, y + Math.sin(a) * .07, z + pe + h / 2, a, l, h, ['br', usadas.get(verso)[0]]);
  });
  return [...usadas.values()];
}
/** desenha as placas em células quadradas do atlas, a partir de (0, y0), `lado` px cada */
export function atlasBR(c, lista, y0, lado, porLinha) {
  for (const [i, tipo, arg] of lista) {
    const [l, h] = TAM[tipo]; c.save(); c.translate((i % porLinha) * lado, y0 + Math.floor(i / porLinha) * lado); c.scale(lado / (l * 100), lado / (h * 100));
    if (arg === null) { c.fillStyle = '#8d9196'; if (tipo === 'vel') bola(c, 50, 50, 49, '#8d9196'); else if (tipo === 'curva') { c.translate(57.5, 57.5); c.rotate(Math.PI / 4); c.fillRect(-40, -40, 80, 80); } else c.fillRect(2, 2, l * 100 - 4, h * 100 - (tipo === 'br' ? 14 : 4)); }
    else desenha(c, tipo, arg);
    c.restore();
  }
}
/** tudo o que fica em pé */
export function obrasBR(O, D, C, quadro) { defensas(O, C); mato(O, D, C); return placas(O, C, quadro); }
