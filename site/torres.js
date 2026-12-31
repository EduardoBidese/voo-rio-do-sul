// Prédios altos do Centro: volumes escalonados (ala mais baixa ou cobertura recuada), sacadas curvas empilhadas, faixa vertical, janelas diferentes
// por face, casa de máquinas e caixas d'água, em tons de bege e branco. Vistos em fotos de licença livre só para olhar (nada delas está aqui).
// O arranjo sai do número do prédio, então é sempre o mesmo. Medidas e detalhes são ilustrativos; a planta e a altura são as do levantamento.
import * as THREE from './vendor/three.min.js';
import { Obra, TINTA, VIDRO, METAL } from './marcos.js';

//        parede           claro            destaque
const PAL = [[[214, 199, 174], [238, 233, 222], [158, 137, 116]], [[234, 230, 219], [246, 244, 238], [183, 164, 140]], [[204, 186, 158], [234, 226, 210], [136, 112, 94]],
  [[216, 196, 181], [240, 234, 226], [148, 124, 114]], [[222, 220, 212], [244, 243, 239], [170, 150, 130]], [[229, 214, 180], [245, 239, 224], [168, 114, 84]]];
const VID = [44, 58, 72], LOJA = [54, 68, 78], CAIXILHO = [236, 235, 230], LAJE = [150, 146, 138], FERRO = [84, 88, 94];

const den = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const area = r => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
/** recorta o contorno pelo semiplano (p·u) * lado >= corte * lado */
function corta(r, u, corte, lado) {
  const f = p => (p[0] * u[0] + p[1] * u[1] - corte) * lado, o = [];
  r.forEach((a, i) => { const b = r[(i + 1) % r.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
  return o;
}
function laje(O, r, z0, z1, cor, ct = cor) {
  r.forEach((p, i) => { const q = r[(i + 1) % r.length]; O.pol([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], cor); });
  for (const t of THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(...p)), [])) { const [p, q, s] = t.map(i => r[i]), v = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]) > 0 ? [p, q, s] : [p, s, q]; O.pol(v.map(e => [...e, z1]), ct); }
}
function janela(w, u0, u1, z0, z1, peitoril) { w.placa(u0 - .08, u1 + .08, z0 - .08, z1 + .08, .035, CAIXILHO); w.placa(u0, u1, z0, z1, .07, VID, VIDRO); w.placa((u0 + u1) / 2 - .035, (u0 + u1) / 2 + .035, z0, z1, .085, CAIXILHO); if (peitoril) w.caixa(u0 - .14, u1 + .14, z0 - .18, z0 - .08, 0, .13, CAIXILHO); }
/** sacada de frente curva: laje, peitoril cheio, vidro e corrimão */
function sacada(w, c, z, meia, fundo, claro, cheio, destaque) {
  const n = 7, P = i => { const t = i / n * Math.PI; return [c - meia * Math.cos(t), fundo * Math.pow(Math.max(0, Math.sin(t)), .55) + .02]; };
  const q = Array.from({ length: n + 1 }, (_, i) => P(i)), faixa = (z0, z1, cor, m) => { for (let i = 0; i < n; i++) { const [a, b] = [q[i], q[i + 1]]; w.o.pol([w.p(a[0], z0, a[1]), w.p(b[0], z0, b[1]), w.p(b[0], z1, b[1]), w.p(a[0], z1, a[1])], cor, m); } };
  w.o.pol(q.map(([u, d]) => w.p(u, z + .02, d)), claro); w.o.pol(q.map(([u, d]) => w.p(u, z - .16, d)).reverse(), destaque);
  faixa(z - .16, z + .02, claro); faixa(z + .02, z + (cheio ? .72 : .2), cheio || claro); faixa(z + (cheio ? .72 : .2), z + .98, [104, 142, 158], VIDRO); faixa(z + .98, z + 1.06, FERRO, METAL);
}

/** G: obra em coordenadas do mundo. p: { id, r (contorno anti-horário), base, topo }. ze(x, y) = chão. naPista(x, y, m) e livre(x, y, z) da zona.
 *  Devolve { colisao: [[contorno, topo]], frente: { w, L }, zt } */
export function torreDet(G, p, chao, naPista, livre) {
  let s = (p.id * 2654435761 >>> 0) || 1;
  const rn = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 4; i++) rn();
  const r = area(p.r) < 0 ? [...p.r].reverse() : p.r, { base, topo } = p, H = topo - base, nf = Math.max(4, Math.round(H / 3.05)), fh = H / nf;
  const [parede, claro, destaque] = PAL[(p.id * 7 + (p.id >> 3)) % PAL.length];
  const zmin = Math.min(...r.map(q => chao(...q))) - .2;
  // ---- volumes ----
  let longo = null; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!longo || l > longo.l) longo = { l, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; }
  const proj = r.map(q => q[0] * longo.u[0] + q[1] * longo.u[1]), s0 = Math.min(...proj), s1 = Math.max(...proj), A = Math.abs(area(r));
  let V = [];
  if (A > 260 && s1 - s0 > 17) {                 // ala alta e ala mais baixa
    const cheio = rn() < .5 ? 1 : -1, corte = s0 + (s1 - s0) * (cheio > 0 ? .42 : .58), alta = corta(r, longo.u, corte, cheio), baixa = corta(r, longo.u, corte, -cheio);
    if (alta.length > 2 && baixa.length > 2 && Math.abs(area(alta)) > 60 && Math.abs(area(baixa)) > 60) V = [{ r: alta, top: topo }, { r: baixa, top: topo - fh * (2 + (rn() * Math.min(3, nf / 3) | 0)) }];
  }
  if (!V.length) V = [{ r, top: topo }];
  {                                              // os dois últimos andares da parte alta recuam (cobertura)
    const v = V[0], m = [0, 1].map(k => v.r.reduce((t, q) => t + q[k], 0) / v.r.length), rec = 1.8 + rn() * 1.2;
    const dentro = v.r.map(([x, y]) => { const dx = x - m[0], dy = y - m[1], l = Math.hypot(dx, dy) || 1, f = Math.max(.6, 1 - rec * 1.3 / l); return [m[0] + dx * f, m[1] + dy * f]; });
    if (A > 110 && dentro.every(q => den(v.r, ...q))) { const n = nf > 8 && rn() < .6 ? 2 : 1; V.push({ r: dentro, top: topo, de: topo - n * fh, cob: true }); v.top = topo - n * fh; }
  }
  const coberto = (eu, x, y, z) => V.some(v => v !== eu && !v.cob && v.top > z && den(v.r, x, y)) || !livre(x, y, z);
  // ---- faces ----
  const faces = v => v.r.map((a, i) => {
    const b = v.r[(i + 1) % v.r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3, w = G.par(a[0], a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L);
    const fora = (u, d) => { const q = w.p(u, 0, d); return [q[0], q[1]]; };
    let rua = 99; if (L > 3) for (const k of [2, 4.5, 8, 12]) if (naPista(...fora(L / 2, k), .8)) { rua = k; break; }
    return { w, L, fora, rua, ze: chao(...fora(L / 2, .5)) };
  });
  const todas = V.map(faces), nota = f => f.L - (f.rua < 99 ? 0 : 100) - f.rua * .3, ordem = [...todas[0]].sort((a, b) => nota(b) - nota(a)), frente = ordem[0], segunda = ordem.find(f => f !== frente && f.L > 6);
  const colisao = [], colunas = rn() < .65 ? 2 : 1, meiaS = 1.6 + rn() * .5, fundoS = 1.25 + rn() * .35, cheio = rn() < .75 ? destaque : null, tipos = ['dupla', 'larga', 'pequena', 'alta'];
  V.forEach((v, iv) => {
    const de = v.de ?? zmin, corpo = v.cob ? claro : iv && !v.cob ? (rn() < .5 ? claro : parede) : parede;
    laje(G, v.r, de, v.top, corpo, LAJE);
    colisao.push([v.r, v.top + .9]);
    for (const f of todas[iv]) {
      const { w, L, fora, ze } = f;
      w.caixa(0, L, v.top, v.top + .9, -.2, .03, corpo); w.placa(0, L, v.top + .9, v.top + 1, .06, claro);
      if (L < 2) continue;
      const ok = (u, z) => !coberto(v, ...fora(u, .6), z);
      if (v.cob) { for (let z = de; z < v.top - 1.5; z += fh) if (L > 3 && ok(L / 2, z + 1.2)) { w.placa(.5, L - .5, z + .15, z + 2.4, .05, VID, VIDRO); for (let u = .5; u <= L - .5; u += 1.8) w.placa(u - .04, u + .04, z + .15, z + 2.4, .07, CAIXILHO); } continue; }
      // térreo e sobreloja: vitrine na rua, janelinhas nos fundos
      if (f.rua < 99 && L > 3) {
        const n = Math.max(1, Math.round(L / 4)), l = L / n, zt = base + Math.min(3, fh);
        for (let i = 0; i < n; i++) if (ok((i + .5) * l, ze + 1.5)) { w.placa(i * l + .25, (i + 1) * l - .25, ze + .15, zt - .45, .06, LOJA, VIDRO); w.placa((i + .5) * l - .04, (i + .5) * l + .04, ze + .15, zt - .45, .08, CAIXILHO); }
        w.placa(0, L, zt - .45, zt + .25, .04, destaque);
        if (![.1, .5, .9].some(k => naPista(...fora(L * k, 1.2), .1)) && ok(L / 2, zt)) w.caixa(.05, L - .05, zt + .25, zt + .4, 0, 1, claro);
      }
      // faixa vertical de destaque numa ponta da face
      const faixa = L > 7 && (f === frente || rn() < .35) ? (rn() < .5 ? [.2, 2.4] : [L - 2.4, L - .2]) : null;
      if (faixa) { w.placa(faixa[0], faixa[1], ze, v.top, .025, destaque); for (let z = base + fh; z < v.top - 1.6; z += fh) if (ok((faixa[0] + faixa[1]) / 2, z + 1)) janela(w, faixa[0] + .65, faixa[1] - .65, z + 1.05, z + 2.25); }
      const x0 = faixa && faixa[0] < 1 ? 2.6 : .2, x1 = faixa && faixa[0] > 1 ? L - 2.6 : L - .2, n = Math.floor((x1 - x0) / 2.9);
      if (n < 1) continue;
      const l = (x1 - x0) / n, meus = [tipos[rn() * 4 | 0], tipos[rn() * 4 | 0]];
      // quais vãos levam sacada: na frente (e às vezes na segunda rua)
      const sac = new Set();
      if ((f === frente || f === segunda && rn() < .6) && l > 2.4) for (const i of colunas === 2 && n > 2 ? [rn() < .5 ? 0 : 1, n - 1 - (rn() < .5 ? 0 : 1)] : [rn() * n | 0]) {
        const c = x0 + (i + .5) * l, meia = Math.min(meiaS, l / 2 - .05);
        if ([c - meia, c, c + meia].every(u => !naPista(...fora(u, fundoS + .25), .1) && ok(u, base + fh + 1) && !coberto(v, ...fora(u, fundoS), base + fh))) sac.add(i);
      }
      for (let i = 0; i < n; i++) {
        const c = x0 + (i + .5) * l, curva = sac.has(i), meia = Math.min(meiaS, l / 2 - .05);
        for (let k = 1; k * fh < v.top - base - 1.5; k++) {
          const z = base + k * fh; if (!ok(c, z + 1.2)) continue;
          if (curva) { janela(w, c - meia * .7, c + meia * .7, z + .06, z + 2.3); sacada(w, c, z, meia, fundoS, claro, cheio, destaque); continue; }
          const t = meus[i % 2];
          if (t === 'dupla') { janela(w, c - 1.1, c - .2, z + .95, z + 2.25); janela(w, c + .2, c + 1.1, z + .95, z + 2.25); }
          else if (t === 'larga') janela(w, c - 1.05, c + 1.05, z + .95, z + 2.25, f === frente);
          else if (t === 'alta') janela(w, c - .55, c + .55, z + .5, z + 2.4, true);
          else janela(w, c - .5, c + .5, z + 1.15, z + 2.15);
          if (f !== frente && rn() < .06) w.ar(c + .9 < L - .5 ? c + .9 : c - .9, z + .15);
        }
        if (curva) { const q = [fora(c - meia, 0), fora(c - meia, fundoS), fora(c + meia, fundoS), fora(c + meia, 0)]; colisao.push([q.reverse(), v.top - fh + 1.2]); }
      }
      // cornija marcando os andares numa parte das faces
      if (rn() < .45) for (let k = 1; k * fh < v.top - base - 1; k++) if (ok(L / 2, base + k * fh)) w.placa(0, L, base + k * fh - .12, base + k * fh + .02, .03, claro);
    }
  });
  // ---- casa de máquinas, escada e caixas d'água ----
  let zt = topo + .9;
  const posto = (v, lx, ly, alto) => {
    const m = [0, 1].map(k => v.r.reduce((t, q) => t + q[k], 0) / v.r.length), a = Math.atan2(longo.u[1], longo.u[0]);
    for (let k = 0; k < 24; k++) {
      const x = m[0] + (k ? (rn() - .5) * 9 : 0), y = m[1] + (k ? (rn() - .5) * 9 : 0), O = new Obra(x, y, a, v.top), q = [[-lx, -ly], [lx, -ly], [lx, ly], [-lx, ly]].map(([i, j]) => O.mundo(i, j));
      if (q.every(c => den(v.r, ...c))) { colisao.push([q, v.top + alto]); zt = Math.max(zt, v.top + alto); return O; }
    }
  };
  const alto = V.find(v => v.cob) || V[0], h = 2.6 + rn() * 1.8;
  for (const [lx, ly] of [[2.6, 2], [1.7, 1.4], [1.1, .9]]) {
    const O = posto(alto, lx, ly, h); if (!O) continue;
    O.caixa(-lx, lx, -ly, ly, 0, h, rn() < .5 ? parede : claro); O.caixa(-lx - .2, lx + .2, -ly - .2, ly + .2, h, h + .18, claro, TINTA, LAJE);
    if (rn() < .6) { O.caixa(-lx * .6, lx * .2, -ly * .7, ly * .7, h + .18, h + 1.4, destaque); colisao.push([[[-lx * .6, -ly * .7], [lx * .2, -ly * .7], [lx * .2, ly * .7], [-lx * .6, ly * .7]].map(q => O.mundo(...q)), alto.top + h + 1.4]); }
    O.tronco(lx * .6, ly * .5, .05, .03, h + .18, h + 3.2, 4, FERRO, METAL);
    for (const x of [-lx + .5, lx - .9]) O.caixa(x, x + .4, -ly - .03, -ly, .9, 1.9, VID, VIDRO);
    G.junta(O); break;
  }
  const baixo = V.find((v, i) => i && !v.cob);
  if (baixo) { const O = posto(baixo, 1.5, 1.2, 2); if (O) { if (rn() < .5) { O.caixa(-1.5, 1.5, -1.2, 1.2, 0, 2, claro); O.caixa(-1.65, 1.65, -1.35, 1.35, 2, 2.14, LAJE); } else { O.tronco(0, 0, .9, .9, 0, 1.5, 10, [64, 112, 170]); O.tronco(0, 0, .95, .2, 1.5, 1.9, 10, [70, 80, 92]); } G.junta(O); } }
  return { colisao, frente, zt };
}
