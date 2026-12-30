// Modo chão: a pé e de carro pelas ruas. Só é baixado quando a pessoa toca em "Descer" (app.js); com ele fora, nada daqui roda.
// Colisão: os mesmos contornos da `grade` do voo (prédios, muros, tabuleiros), mais os carros parados. Um contorno é piso quando o topo está
// a um degrau dos pés, e parede quando passa disso; tabuleiro com vão (zb) não pega quem está embaixo.
// Rumo do site: 0 = norte, cresce para a esquerda; a frente é (-sen, cos). O modelo do carro olha para +x.
import * as THREE from './vendor/three.min.js';
import { Obra } from './marcos.js';
import { matObjeto, estacionados, obstaculos } from './centro.js';
import { lataria, roda, COR_CARRO } from './carrochao.js';
import { uNoite } from './noite.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), giro = a => Math.atan2(Math.sin(a), Math.cos(a)), R = 5200, DEGRAU = .5;
const CSS = `
#chaoF,#pedais,#avisoF{display:none;position:fixed;z-index:2}
.chao #chaoF,.chao.dirige.toque #pedais{display:flex}.chao #modos,.chao #descer,.chao #alt,.chao #coco,.chao #jato,.chao.dirige #alavD{display:none!important}
#chaoF{left:14px;bottom:16px;gap:8px}#entraF{background:var(--laranja);color:#1a0b04;font-weight:700}#entraF:hover{background:#ff7340}
#pedais{right:14px;bottom:74px;gap:8px;align-items:flex-end}#pedais button{width:62px;font-size:15px;padding:0 2px;font-weight:700;touch-action:none;border:2px solid rgba(255,255,255,.55)}#gasF{height:128px}#freioF{height:96px}#pedais button.ativo{background:#fff;color:#14202a}
.chao #avisoF:not(:empty){display:block}#avisoF{left:50%;top:172px;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 40px);background:rgba(16,24,30,.82);border-radius:8px;padding:8px 16px;text-align:center;pointer-events:none}
@media(pointer:coarse){#avisoF{left:14px;top:68px;transform:none;max-width:calc(100vw - 134px);text-align:left}#chaoF{left:50%;transform:translateX(-50%);bottom:66px;flex-direction:column;gap:8px}#chaoF button{width:84px;padding:4px;font-size:15px;line-height:1.1;min-height:50px}}
@media(pointer:coarse){.chao #painelCheia{max-height:calc(100vh - 248px)}.chao.comCheia #avisoF{top:calc(76px + var(--altoCheia,0px))}}
@media(pointer:coarse) and (max-width:380px){#chaoF button{width:78px}}
@media(pointer:coarse) and (max-height:480px){#chaoF{flex-direction:row;bottom:64px;left:170px;transform:none}#pedais{bottom:62px}.chao #painelCheia{max-height:calc(100vh - 190px)}.chao #avisoF,.chao.comCheia #avisoF{left:110px;top:14px;max-width:calc(100vw - 390px)}}`;

export function criaChao(C) {
  const { cena, cam, drone, mando, chao, grade, dentro, remendo } = C;
  // ---------- tela ----------
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const cria = (t, id, txt, pai = document.body) => { const e = document.createElement(t); e.id = id; if (txt) e.textContent = txt; pai.append(e); return e; };
  const barra = cria('div', 'chaoF'), bEntra = cria('button', 'entraF', 'Entrar', barra), bVolta = cria('button', 'voltaF', 'Voltar ao drone', barra), pedais = cria('div', 'pedais'), bFreio = cria('button', 'freioF', 'Frear', pedais), bGas = cria('button', 'gasF', 'Acelerar', pedais), aviso = cria('div', 'avisoF'); aviso.setAttribute('role', 'status');
  const corpo = document.body.classList, TOQUE = matchMedia('(pointer:coarse)').matches; corpo.toggle('toque', TOQUE);
  let tAviso = 0; const diz = (t, s = 2.5) => { if (aviso.textContent !== t) aviso.textContent = t; tAviso = s; };
  const pe = { gas: 0, freio: 0 }; for (const [b, k] of [[bGas, 'gas'], [bFreio, 'freio']]) { b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); pe[k] = 1; b.classList.add('ativo'); e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { pe[k] = 0; b.classList.remove('ativo'); }); b.addEventListener('contextmenu', e => e.preventDefault()); }
  bEntra.onclick = () => { entraOuSai(); bEntra.blur(); }; bVolta.onclick = () => { volta(); bVolta.blur(); };
  const tecla = new Set(), MINHAS = /^(Key[WASDEFQRCXVBP]|Arrow\w+|Shift\w+|Space)$/;
  // antes do teclado do voo: aqui as mesmas teclas andam e dirigem
  addEventListener('keydown', e => { if (!ativo() || e.ctrlKey || e.metaKey || !MINHAS.test(e.code) || e.target.closest?.('dialog, input')) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); if (e.repeat) return; if (e.code === 'KeyE') entraOuSai(); else if (e.code === 'KeyF') volta(); else tecla.add(e.code); }, true);
  addEventListener('keyup', e => tecla.delete(e.code), true); addEventListener('blur', () => tecla.clear());
  { let id = null, px, py; const t = C.tela; t.addEventListener('pointerdown', e => { if (ativo() && id === null) { id = e.pointerId; px = e.clientX; py = e.clientY; } });
    t.addEventListener('pointermove', e => { if (e.pointerId !== id || !ativo()) return; const f = .0042 * (TOQUE ? 1.35 : 1); olha.r -= (e.clientX - px) * f; olha.t = clamp(olha.t - (e.clientY - py) * f, -.9, .45); olha.livre = 1.6; px = e.clientX; py = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) t.addEventListener(n, e => { if (e.pointerId === id) id = null; }); }
  const ativo = () => C.modo === 'chao';

  // ---------- chão, paredes, água e rua ----------
  /** o chão como é desenhado: dois triângulos por célula de 8 m */
  const solo = (x, y) => { const i = Math.floor((x + R) / 8) * 8 - R, j = Math.floor((y + R) / 8) * 8 - R, u = (x - i) / 8, v = (y - j) / 8, a = chao(i, j), d = chao(i + 8, j + 8); if (v <= u) { const b = chao(i + 8, j); return a + (b - a) * u + (d - b) * v; } const c = chao(i, j + 8); return a + (d - c) * u + (c - a) * v; };
  let perto = [], redondos = [], ruasPerto = [], colhido = [1e9, 0, 0];
  const caixa = (r, g) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } const k = r.rampa ? .8 : 0; if (k && !r.rampa.l) { const q = r.rampa, l = q.l = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]); q.ux = (q.b[0] - q.a[0]) / l; q.uy = (q.b[1] - q.a[1]) / l; } return { r, a: a - k, b: b - k, c: c + k, d: d + k, zt: g.zt, zb: g.zb, g, rampa: r.rampa }; };
  const caixas = new WeakMap(), daCaixa = g => { let q = caixas.get(g); if (!q) caixas.set(g, q = caixa(g.r, g)); return q; };
  const retangulo = (x, y, a, l, w) => { const c = Math.cos(a), s = Math.sin(a); return [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
  const parados = new Map(), levados = new Map();      // carros parados em volta: chave -> { x, y, z, a, ... }
  const chaveP = (x, y) => Math.round(x * 5) + '_' + Math.round(y * 5);
  function colhe(x, y) {
    const G = 32, v = new Set(); perto = []; redondos = []; colhido = [x, y, .4]; for (const o of obstaculos.values()) if (Math.abs(o[0] - x) < G && Math.abs(o[1] - y) < G) redondos.push(o); juntaFinos(x, y, G);
    for (let i = Math.floor((x - G) / 60); i <= Math.floor((x + G) / 60); i++) for (let j = Math.floor((y - G) / 60); j <= Math.floor((y + G) / 60); j++) for (const g of grade.get(i * 1000 + j) || []) { if (g.off || v.has(g)) continue; v.add(g); const q = daCaixa(g); if (q.c > x - G && q.a < x + G && q.d > y - G && q.b < y + G) perto.push(q); }
    parados.clear();
    for (const [k, p] of estacionados) if (Math.abs(p.x - x) < G && Math.abs(p.y - y) < G && !levados.has(k)) parados.set(k, { ...p, k });
    for (const B of C.malha?.vivos.values() || []) { const m = B.carros; if (!m || Math.abs(B.x0 + 200 - x) > 240 || Math.abs(B.y0 + 200 - y) > 240) continue; for (let i = 0; i < m.length; i += 16) { const X = m[i + 12], Y = -m[i + 14]; if (Math.abs(X - x) > G || Math.abs(Y - y) > G) continue; const k = 'm' + chaveP(X, Y); if (levados.has(k)) continue; parados.set(k, { k, x: X, y: Y, z: m[i + 13], a: Math.atan2(-m[i + 2], m[i]), B, i, t: 0 }); } }
    for (const p of parados.values()) perto.push(caixa(retangulo(p.x, p.y, p.a, 1.8, .76), { zt: p.z + 1.4, zb: undefined }));
    for (const c of frota) if (c !== meu || !dirige) perto.push(caixa(retangulo(c.x, c.y, c.rumo + Math.PI / 2, c.L, .86), { zt: c.z + 1.4, zb: undefined, meu: c }));
    fixos = perto; perto = fixos.concat(naFila(x, y));
    ruasPerto = trechos(x, y).filter(s => Math.min(s[0], s[2]) - s[4] < x + G && Math.max(s[0], s[2]) + s[4] > x - G && Math.min(s[1], s[3]) - s[4] < y + G && Math.max(s[1], s[3]) + s[4] > y - G);
  }
  // filas do trânsito: andam, então as caixas delas se refazem a cada quadro, só com alguma por perto
  let filas = null, fixos = [], rotas = null, pertoDaFila = false;
  function naFila(x, y) { const G = 32, l = []; if (!pertoDaFila && filas) return l; for (const g of filas ||= cena.children.filter(m => m.geometry?.attributes.iPos && m.geometry.attributes.iInc).map(m => { m.geometry.computeBoundingBox?.(); return [m.geometry, m.geometry.boundingBox ? m.geometry.boundingBox.max.x : 2]; })) { const p = g[0].attributes.iPos.array, q = g[0].attributes.iInc.array; for (let i = 0; i < g[0].instanceCount; i++) { const X = p[i * 4], Y = -p[i * 4 + 2]; if (Math.abs(X - x) < G && Math.abs(Y - y) < G) l.push(caixa(retangulo(X, Y, Math.atan2(q[i * 2 + 1], p[i * 4 + 3]), Math.min(g[1], 5.1), .9), { zt: p[i * 4 + 1] + 1.4, zb: undefined })); } } return l; }
  /** quem está na pista segura a fila: o carro que chegaria nele freia (os de trás param sozinhos). Só a menos de 60 m */
  const asRotas = () => rotas ||= ['fila', 'volta', 'presa'].map((n, i) => { const L = window.parque3d?.[['linha', 'linhaVolta', 'linhaPresa'][i]]; if (!L) return null; const C = [0]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; L.forEach((p, i) => { if (i) C.push(C[i - 1] + Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1])); a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); }); return { F: window.parque3d[n], L, C, a, b, c, d }; }).filter(Boolean);
  function seguraFila(dt) {
    asRotas(); const l = lugar(); pertoDaFila = false;
    for (const r of rotas) {
      r.F.solto = false; if (l.x < r.a - 60 || l.x > r.c + 60 || l.y < r.b - 60 || l.y > r.d + 60) continue; const freios = [];
      for (const o of [l, ...frota]) { if (o === l ? false : o === meu && dirige || Math.hypot(o.x - l.x, o.y - l.y) > 60) continue; let k = -1, m = 3600; for (let i = 0; i < r.L.length; i++) { const p = r.L[i], e = (p[0] - o.x) ** 2 + (p[1] - o.y) ** 2; if (e < m && Math.abs(p[2] - o.z) < 2.6) { m = e; k = i; } } if (k < 0) continue; if (o === l) pertoDaFila = true;
        const p = r.L[Math.max(0, k - 1)], q = r.L[Math.min(r.L.length - 1, k + 1)], e = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / e, uy = (q[1] - p[1]) / e, dx = o.x - r.L[k][0], dy = o.y - r.L[k][1], v = Math.abs(dy * ux - dx * uy), carro = o !== eu, co = Math.abs(-Math.sin(o.rumo) * ux + Math.cos(o.rumo) * uy), si = Math.sqrt(Math.max(0, 1 - co * co)), hl = carro ? co * 2.05 + si * .86 : .4, hw = carro ? si * 2.05 + co * .86 : .4;
        if (v < hw + 1.05) freios.push([r.C[k] + dx * ux + dy * uy, hl]); if (o === l && dirige && v < 3.2) r.F.solto = true; }
      if (freios.length) for (const c of r.F.carros) for (const [d, hl] of freios) { if (d < c.d - c.l * .3 || d > c.d + 60) continue; const g = d - hl - c.d - c.l / 2 - 1.2, v = g <= 0 ? 0 : Math.min(Math.sqrt(9 * g), g * .9 + .1); if (c.v > v) { c.d -= (c.v - v) * dt; c.v = v; c.f = 1; } }
    }
  }
  /** tabuleiro inclinado (elevados): altura no ponto e distância ao eixo; fora dele, null. Meio metro a mais nas pontas fecha a emenda das peças */
  const noTab = { h: 0, v: 0 }, tabuleiro = (k, x, y) => { const dx = x - k.a[0], dy = y - k.a[1], t = dx * k.ux + dy * k.uy, v = dy * k.ux - dx * k.uy; if (t < -.6 || t > k.l + .6 || Math.abs(v) > k.lado) return null; noTab.h = k.z0 + (k.z1 - k.z0) * clamp(t / k.l, 0, 1); noTab.v = v; return noTab; };
  /** piso para quem está com os pés em z */
  function piso(x, y, z) { let f = solo(x, y); for (const q of perto) { if (x < q.a || x > q.c || y < q.b || y > q.d) continue; if (q.rampa) { const k = tabuleiro(q.rampa, x, y); if (k && k.h > f && k.h <= z + DEGRAU + .15) f = k.h; continue; } const t = q.zt - (q.zb === undefined ? 0 : .13); if (t > f && t <= z + DEGRAU && dentro(q.r, x, y)) f = t; } return f; }
  function parede(x, y, z, alto, fora) { for (const q of perto) if (fora && fora.has(q)) continue; else if (q.rampa) { if (x < q.a || x > q.c || y < q.b || y > q.d) continue; const k = tabuleiro(q.rampa, x, y), r = q.rampa; if (!k) continue; if (k.h > z + DEGRAU + .16) { if (r.esq === undefined && Math.abs(k.v) > r.lado - .6) continue; if (q.zb === undefined || z + alto > Math.min(q.zb, k.h - 1.3)) return q; } else if (z > k.h - 1.2 && z < k.h + .9 && (r.esq && k.v > r.lado - .3 || r.dir && k.v < .3 - r.lado || r.ciclo && Math.abs(k.v - r.lado + 3) < .14)) return q; }
    else if (x >= q.a && x <= q.c && y >= q.b && y <= q.d && q.zt > z + DEGRAU + .13 && !(q.zb !== undefined && z + alto < q.zb) && dentro(q.r, x, y)) return q; return null; }
  /** o que é redondo (pessoa parada, poste, tronco) contra o corpo de quem anda ou contra o retângulo do carro, de cantos arredondados */
  const daBola = (o, tx, ty) => ({ o, a: o[0] - o[2], b: o[1] - o[2], c: o[0] + o[2], d: o[1] + o[2], zt: o[4], t: [tx, ty] });
  function bolaPe(x, y, z, fora) { for (const o of redondos) { if (fora && fora.has(o)) continue; const dx = o[0] - x, dy = o[1] - y, r = o[2] + .28; if (dx * dx + dy * dy < r * r && o[3] < z + 1.6 && o[4] > z + .35) { const l = Math.hypot(dx, dy) || 1; return daBola(o, -dy / l, dx / l); } } return null; }
  function bolaCarro(x, y, rumo, z, L, fora) { const s = Math.sin(rumo), c = Math.cos(rumo), F = .3; for (const o of redondos) { const dx = o[0] - x, dy = o[1] - y; if (Math.abs(dx) > 4 || Math.abs(dy) > 4 || o[3] > z + 1.3 || o[4] < z + .35 || fora && fora.has(o)) continue; const u = -s * dx + c * dy, w = -c * dx - s * dy, pu = u - clamp(u, F - L, L - F), pw = w - clamp(w, F - .86, .86 - F), d = Math.hypot(pu, pw); if (d >= o[2] + F) continue; const nu = d ? pu / d : 1, nw = d ? pw / d : 0, nx = -s * nu - c * nw, ny = c * nu - s * nw; return { q: daBola(o, -ny, nx), X: o[0], Y: o[1], u, v: w }; } return null; }
  // postes, placas e troncos: tirados das próprias malhas, uma vez cada, em fatias de 1 ms. Coluna = triângulos seguidos, estreitos e altos, com o pé perto do chão
  const finos = new Map(), aLer = []; let lendo = null;
  const poeFino = (M, x, y, r, z0, z1) => { const k = Math.floor(x / 32) * 1000 + Math.floor(y / 32); (M.get(k) || M.set(k, []).get(k)).push([x, y, r, z0, z1]); };
  function procuraFinos() {
    const l = lugar(), v = new THREE.Vector3(l.x, l.z, -l.y); aLer.length = 0; for (const m of finos.keys()) { let o = m; while (o.parent) o = o.parent; if (o !== cena) finos.delete(m); }
    cena.traverse(m => { const g = m.geometry; if (!m.isMesh || m.isInstancedMesh || finos.has(m) || m.userData.meu) return; const A = g.attributes, copa = A.iPos && A.iCor && !A.iInc; if (!copa && (!A.aCor || g.isInstancedBufferGeometry || A.aM || A.position.usage === THREE.DynamicDrawUsage)) return; g.boundingSphere || g.computeBoundingSphere(); const d = g.boundingSphere.center.distanceTo(v) - g.boundingSphere.radius; if (d < 90) aLer.push([d, m, copa]); }); aLer.sort((a, b) => b[0] - a[0]);
  }
  function* leFinos(m, copa) {
    const M = new Map(), A = m.geometry.attributes; finos.set(m, M);
    if (copa) { const p = A.iPos.array, c = A.iCor.array; for (let i = 0; i < p.length; i += 4) { if (p[i + 3] > 2.4) poeFino(M, p[i], -p[i + 2], clamp(.075 * Math.max(Math.abs(c[i + 3]), Math.min(p[i + 3] * .3, 5)), .12, .35), p[i + 1] - .3, p[i + 1] + 3); if (i % 8000 === 7996) yield; } return; }
    const V = A.position.array, X = m.geometry.index?.array, N = X ? X.length : V.length / 3; let q = null; const fim = () => { if (!q || q.n < 6 || q.c - q.a > .8 || q.d - q.b > .8 || q.z1 - q.z0 < 1.1) return; const x = (q.a + q.c) / 2, y = -(q.b + q.d) / 2; if (m.parent === cena || q.z0 < solo(x, y) + 2.2) poeFino(M, x, y, Math.max(q.c - q.a, q.d - q.b) / 2, q.z0, q.z1); };
    for (let i = 0; i < N; i += 3) {
      if (i % 6000 === 5997) yield; const a = (X ? X[i] : i) * 3, b = (X ? X[i + 1] : i + 1) * 3, c = (X ? X[i + 2] : i + 2) * 3, z0 = Math.min(V[a + 1], V[b + 1], V[c + 1]), z1 = Math.max(V[a + 1], V[b + 1], V[c + 1]); if (z1 - z0 < 1.1) continue;
      const x0 = Math.min(V[a], V[b], V[c]), x1 = Math.max(V[a], V[b], V[c]); if (x1 - x0 > .5) continue; const y0 = Math.min(V[a + 2], V[b + 2], V[c + 2]), y1 = Math.max(V[a + 2], V[b + 2], V[c + 2]); if (y1 - y0 > .5) continue;
      if (q && Math.abs((x0 + x1) / 2 - q.x) < .5 && Math.abs((y0 + y1) / 2 - q.y) < .5) { q.n++; q.a = Math.min(q.a, x0); q.c = Math.max(q.c, x1); q.b = Math.min(q.b, y0); q.d = Math.max(q.d, y1); q.z0 = Math.min(q.z0, z0); q.z1 = Math.max(q.z1, z1); } else { fim(); q = { n: 1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, a: x0, c: x1, b: y0, d: y1, z0, z1 }; }
    } fim();
  }
  function passoFinos() { if (!lendo) { const p = aLer.pop(); if (!p) return; if (finos.has(p[1])) return; lendo = leFinos(p[1], p[2]); } const t = performance.now(); while (performance.now() - t < 1) if (lendo.next().done) { lendo = null; colhido[2] = Math.min(colhido[2], .05); break; } }
  function juntaFinos(x, y, G) { for (const M of finos.values()) if (M.size) for (let i = Math.floor((x - G) / 32); i <= Math.floor((x + G) / 32); i++) for (let j = Math.floor((y - G) / 32); j <= Math.floor((y + G) / 32); j++) { const l = M.get(i * 1000 + j); if (l) redondos.push(...l); } for (const B of C.malha?.vivos.values() || []) { const m = B.postes; if (!m || Math.abs(B.x0 + 200 - x) > 240 || Math.abs(B.y0 + 200 - y) > 240) continue; for (let i = 0; i < m.length; i += 16) { const X = m[i + 12], Y = -m[i + 14]; if (Math.abs(X - x) < G && Math.abs(Y - y) < G) redondos.push([X, Y, .17, m[i + 13] - .5, m[i + 13] + 9]); } } }
  // rio: máscara de água do chão (4 m por ponto), só o pedaço em volta
  let agua = null; async function molha(x, y) { const L = 320, i0 = Math.round((x + R) / 4 - L / 2), j0 = Math.round((R - y) / 4 - L / 2); agua = { i0, j0, L, x, y, m: agua?.m && 0 }; try { const b = await (await fetch(C.mascara, { cache: 'force-cache' })).blob(), im = await createImageBitmap(b, i0, j0, L, L, { colorSpaceConversion: 'none' }), t = Object.assign(document.createElement('canvas'), { width: L, height: L }), g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close(); const d = g.getImageData(0, 0, L, L).data, m = new Uint8Array(L * L); for (let k = 0; k < m.length; k++) m[k] = d[k * 4]; if (agua.i0 === i0 && agua.j0 === j0) agua.m = m; } catch { } }
  const rio = (x, y) => { if (!agua?.m) return false; const i = Math.floor((x + R) / 4) - agua.i0, j = Math.floor((R - y) / 4) - agua.j0; return i >= 0 && j >= 0 && i < agua.L && j < agua.L && agua.m[j * agua.L + i] > 140; };
  const fundura = (x, y, z) => Math.max(0, (C.enchente?.nivel ? C.enchente.agua(x, y) : -1e9) - z);
  // eixos das ruas, dos blocos que a malha já baixou: [x0, y0, x1, y1, meia largura, tipo, piso, mão]
  const blocos = new Map();
  function trechos(x, y) { const l = []; for (let i = Math.floor((x - 120) / 400); i <= Math.floor((x + 120) / 400); i++) for (let j = Math.floor((y - 120) / 400); j <= Math.floor((y + 120) / 400); j++) { const b = blocos.get(i + '_' + j); if (b?.length) l.push(...b); else if (!b) baixaRuas(i, j); } return l; }
  /** o bloco da malha vem do que o navegador já guardou; onde não há bloco, fica vazio */
  let lista = null; const blocosQueHa = () => lista ||= fetch('dados/malha/indice.json', { cache: 'force-cache' }).then(r => r.json()).then(j => new Set(j.blocos)).catch(e => { lista = null; throw e; });
  async function baixaRuas(i, j) { const k = i + '_' + j, l = []; if (blocos.has(k)) return; blocos.set(k, l); try { if (!(await blocosQueHa()).has(k)) return; const r = await fetch(`dados/malha/${k}.json`, { cache: 'force-cache' }); if (!r.ok) return; for (const [t, w, p, mao, , ...c] of (await r.json()).v) for (let n = 0; n + 3 < c.length; n += 2) l.push([i * 400 + c[n] / 10, j * 400 + c[n + 1] / 10, i * 400 + c[n + 2] / 10, j * 400 + c[n + 3] / 10, w / 20, t, p, mao]); colhido[2] = 0; } catch { blocos.delete(k); } }
  const baixaEmVolta = (x, y, n = 1) => Promise.all(Array.from({ length: (2 * n + 1) ** 2 }, (_, i) => baixaRuas(Math.floor(x / 400) + i % (2 * n + 1) - n, Math.floor(y / 400) + Math.floor(i / (2 * n + 1)) - n)));
  const noTrecho = (s, x, y) => { const u = s[2] - s[0], v = s[3] - s[1], t = clamp(((x - s[0]) * u + (y - s[1]) * v) / (u * u + v * v || 1), 0, 1); return [s[0] + u * t, s[1] + v * t]; };
  /** 1 no asfalto, menos em chão batido, calçada e grama */
  const aderencia = (x, y) => { let m = .42; for (const s of ruasPerto) { if (s[5] === 8) continue; const [a, b] = noTrecho(s, x, y); if (Math.hypot(a - x, b - y) < s[4] + .4) m = Math.max(m, s[6] ? .7 : 1); } return m; };

  // ---------- modelos ----------
  const mat = matObjeto(remendo); let sorteio = 0;
  const matSombra = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }); { const t = document.createElement('canvas'); t.width = t.height = 64; const g = t.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.filter = 'blur(6px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(9, 9, 46, 46, 14); g.fill(); matSombra.alphaMap = new THREE.CanvasTexture(t); }
  const sombra = (l, w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, w).rotateX(-Math.PI / 2), matSombra); m.position.y = .04; m.renderOrder = .8; return m; };
  const peca = (f, pai, x = 0, y = 0, z = 0) => { const O = new Obra(0, 0, 0, 0); f(O); const m = O.malha(mat); m.castShadow = !TOQUE; m.matrixAutoUpdate = true; m.position.set(x, z, -y); m.userData.meu = 1; pai.add(m); return m; };
  // boneco genérico, olhando para +x; 1,74 m
  const boneco = new THREE.Group(), PELE = [205, 152, 118], CAMISA = [58, 128, 150], CALCA = [50, 58, 78], TENIS = [226, 226, 222], CABELO = [52, 36, 28]; boneco.visible = false; boneco.rotation.order = 'YXZ'; cena.add(boneco);
  const tronco = peca(O => { O.liso([[0, 0, .84, .12, .17], [0, 0, .98, .12, .165], [0, 0, 1.22, .125, .19], [0, 0, 1.36, .115, .205], [0, 0, 1.43, .1, .185], [0, 0, 1.48, .06, .09]], CAMISA, { n: 12 }); O.liso([[0, 0, .8, .12, .165], [0, 0, .93, .125, .172]], CALCA, { n: 12 }); O.liso([[0, 0, 1.44, .055, .055], [.01, 0, 1.54, .05, .05]], PELE, { n: 8 }); O.liso([[.015, 0, 1.5, .06, .05], [.02, 0, 1.56, .095, .075], [.01, 0, 1.65, .105, .085], [0, 0, 1.72, .08, .068]], PELE, { n: 12 }); O.liso([[-.03, 0, 1.58, .09, .088], [-.018, 0, 1.66, .108, .094], [-.005, 0, 1.73, .09, .078], [0, 0, 1.765, .03, .03]], CABELO, { n: 12 }); O.liso([[-.14, 0, 1.0, .06, .13], [-.16, 0, 1.2, .08, .14], [-.14, 0, 1.38, .05, .12]], [214, 120, 48], { n: 10 }); }, boneco);
  const perna = s => { const c = peca(O => O.liso([[0, 0, -.43, .056, .055], [0, 0, 0, .088, .082]], CALCA, { n: 9 }), boneco, 0, s * .088, .84), j = peca(O => { O.liso([[0, 0, -.37, .045, .045], [0, 0, 0, .058, .056]], CALCA, { n: 9 }); O.caixa(-.09, .17, -.05, .05, -.42, -.34, TENIS); }, c, 0, 0, -.41); return [c, j]; }, braco = s => { const c = peca(O => O.liso([[0, 0, -.27, .044, .042], [0, 0, -.02, .056, .052], [0, 0, .035, .04, .036]], CAMISA, { n: 9 }), boneco, 0, s * .218, 1.39), j = peca(O => { O.liso([[.01, 0, -.24, .028, .026], [0, 0, .02, .038, .036]], PELE, { n: 8 }); O.liso([[.02, 0, -.33, .03, .018], [.012, 0, -.23, .036, .024]], PELE, { n: 8 }); }, c, 0, 0, -.27); return [c, j]; };
  const P = [perna(1), perna(-1)], A = [braco(1), braco(-1)]; boneco.add(sombra(.95, .8)); void tronco;
  // carros: cada um que a pessoa usa vira uma malha própria; ficam no máximo quatro
  const frota = [], LUZ = new THREE.MeshBasicMaterial({ color: 0xff2a1c }), RE = new THREE.MeshBasicMaterial({ color: 0xf4f6ff }), FAROL = new THREE.MeshBasicMaterial({ color: 0xfff3d0 });
  function novoCarro(x, y, z, rumo, tipo = sorteio % 2 ? 2 : 0, cor = COR_CARRO[sorteio++ % 3]) {
    const G = new THREE.Group(), K = new THREE.Group(), D = lataria(tipo === 2, cor), m = D.O.malha(mat), L = D.L; m.castShadow = !TOQUE; m.userData.meu = 1; K.add(m); G.add(K, sombra(L * 2 + 1, 2.3)); const gr = [roda(D.raio), roda(D.raio)].map(o => o.malha(mat).geometry), rodas = []; for (const [i, x] of D.eixo.entries()) for (const s of [-1, 1]) { const e = new THREE.Group(), w = new THREE.Mesh(gr[0], mat); w.userData.meu = 1; w.castShadow = !TOQUE; e.position.set(x, D.raio, -s * .8); if (s < 0) e.rotation.y = Math.PI; e.add(w); G.add(e); rodas.push({ e, w, s, frente: i === 1 }); } G.rotation.order = K.rotation.order = 'YZX';
    const ret = (px, l, h, z, mt, sv = .63) => { const g = new THREE.Group(); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(l, h), mt); q.rotation.y = px > 0 ? Math.PI / 2 : -Math.PI / 2; q.position.set(px, z, s * sv); g.add(q); } g.visible = false; K.add(g); return g; };
    const c = { G, K, x, y, z, zv: z, rumo, tipo, L, rodas, raio: D.raio, gira: 0, v: 0, vol: 0, arf: 0, rol: 0, bal: 0, mer: 0, freio: ret(D.luzT[0], .2, .13, D.luzT[1] + .03, LUZ, .66), re: ret(D.luzT[0] - .004, .12, .05, D.luzT[1] - .06, RE, .66), farol: ret(D.luzF[0], .3, .1, D.luzF[1], FAROL, .56) }; cena.add(G); frota.push(c);
    if (frota.length > 4) { const i = frota.findIndex(q => q !== meu && q !== c), v = frota.splice(i, 1)[0]; cena.remove(v.G); v.G.traverse(o => o.geometry?.dispose()); }
    assentaCarro(c, 1); return c;
  }
  // luz do farol no chão: uma folha que acompanha o relevo, sem luz de verdade
  const NF = 8, facho = (() => { const t = document.createElement('canvas'); t.width = t.height = 128; const g = t.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'lighter'; for (const s of [44, 84]) { const q = g.createRadialGradient(s, 98, 2, s, 72, 62); q.addColorStop(0, 'rgba(255,236,190,.2)'); q.addColorStop(.45, 'rgba(255,226,170,.085)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 4, NF), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(t), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14 })); m.frustumCulled = false; m.visible = false; m.renderOrder = .9; cena.add(m); return m; })();
  function ilumina(c) { const p = facho.geometry.attributes.position, s = Math.sin(c.rumo), k = Math.cos(c.rumo); for (let j = 0; j <= NF; j++) for (let i = 0; i < 5; i++) { const u = 2 + (1 - j / NF) * 21, v = (i / 4 - .5) * 13, x = c.x - s * u + k * v, y = c.y + k * u + s * v; p.setXYZ(j * 5 + i, x, piso(x, y, c.z + .5) + .06, -y); } p.needsUpdate = true; }

  // ---------- estado ----------
  const eu = { x: 0, y: 0, z: 0, zv: 0, rumo: 0, v: 0, fase: 0 }, olha = { r: 0, t: -.16, livre: 0, d: 4 }; let meu = null, dirige = false, alvoP = null, desce = null, saindo = false, relogio = 0;
  const lugar = () => dirige ? meu : eu;

  /** rua mais próxima: ponto na faixa da direita, sem prédio nem ponte em cima */
  function acheRua(x, y) {
    const cheia = C.enchente?.nivel > 0, alagado = (X, Y) => fundura(X, Y, solo(X, Y)) > .35;      // com enchente: só rua seca ou rasa, e a no máximo 400 m
    let m = null; const olhaT = (s, raso) => { const [a, b] = noTrecho(s, x, y), d = Math.hypot(a - x, b - y); if (m && d >= m.d) return; const l = Math.hypot(s[2] - s[0], s[3] - s[1]); if (l < (raso ? 4 : 9)) return; const ux = (s[2] - s[0]) / l, uy = (s[3] - s[1]) / l, t0 = (a - s[0]) * ux + (b - s[1]) * uy, w = Math.max(0, s[4] - 1.15);
      for (const k of cheia ? [0, 4, -4, 8, -8, 13, -13, 19, -19, 28, -28, 40, -40, 55, -55, 75, -75] : [0, 4, -4, 8, -8, 13, -13, 19, -19]) { const t = t0 + k; if (t < 3 || t > l - 3) continue; const X = s[0] + ux * t + uy * w, Y = s[1] + uy * t - ux * w; if (cheia && (Math.hypot(X - x, Y - y) > 400 || alagado(X, Y) || alagado(X - ux * 5.2 - uy * .2, Y - uy * 5.2 + ux * .2))) continue; colhe(X, Y); const z = solo(X, Y); if (asRotas().some(r => r.L.some(p => Math.hypot(p[0] - X, p[1] - Y) < 5.5 && Math.abs(p[2] - z) < 3)) || rio(X, Y) || C.topoPredio(X, Y) > z + .4 || cantos(X, Y, Math.atan2(-ux, uy), z)) continue; const Xp = X - ux * 5.2 - uy * .2, Yp = Y - uy * 5.2 + ux * .2; if (parede(Xp, Yp, solo(Xp, Yp), 1.7)) continue; m = { d, x: X, y: Y, z, rumo: Math.atan2(-ux, uy), xp: Xp, yp: Yp }; return; } };
    const L = [...blocos.values()].flat().filter(s => s[5] < 7).map(s => { const [a, b] = noTrecho(s, x, y); return [Math.hypot(a - x, b - y), s]; }).filter(p => !cheia || p[0] <= 400).sort((p, q) => p[0] - q[0]).slice(0, cheia ? Infinity : 60); for (const [, s] of L) { olhaT(s); if (m) break; } if (!m) for (const [, s] of L) olhaT(s, 1);
    if (!m) { const l = []; for (const r of C.ruas) for (const p of r.l) for (let i = 0; i + 3 < p.length; i += 2) { const s = [p[i], p[i + 1], p[i + 2], p[i + 3], 3, 5, 0, 0], [a, b] = noTrecho(s, x, y); l.push([Math.hypot(a - x, b - y), s]); } l.sort((p, q) => p[0] - q[0]); for (const [d, s] of cheia ? l : l.slice(0, 80)) if (!cheia || d <= 400) { olhaT(s); if (m) break; } }
    return m;
  }
  const PONTOS = [[2.02, .84], [2.02, 0], [2.02, -.84], [.7, .86], [.7, -.86], [-.7, .86], [-.7, -.86], [-2.02, .84], [-2.02, 0], [-2.02, -.84]];
  function cantos(x, y, rumo, z, L = meu?.L || 2.02, fora) { const s = Math.sin(rumo), c = Math.cos(rumo); for (const [p, v] of PONTOS) { const u = Math.abs(p) > 2 ? Math.sign(p) * L : p, X = x - s * u - c * v, Y = y + c * u - s * v, q = parede(X, Y, z, 1.45, fora); if (q) return { q, X, Y, u, v }; } return bolaCarro(x, y, rumo, z, L, fora); }
  /** direção da parede mais perto do ponto que bateu */
  function lado(q, x, y) { if (q.t) return q.t; let m = 1e9, o = [1, 0]; for (let i = 0; i < q.r.length; i++) { const a = q.r[i], b = q.r[(i + 1) % q.r.length], s = [a[0], a[1], b[0], b[1]], [px, py] = noTrecho(s, x, y), d = Math.hypot(px - x, py - y), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < m && l > .05) { m = d; o = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } } return o; }

  async function abre() {
    const agua = molha(drone.x, drone.y); await baixaEmVolta(drone.x, drone.y); if (C.enchente?.nivel > 0) await agua; let r = acheRua(drone.x, drone.y); if (!(C.enchente?.nivel > 0) && (!r || Math.hypot(r.x - drone.x, r.y - drone.y) > 400)) { await baixaEmVolta(drone.x, drone.y, 5); r = acheRua(drone.x, drone.y) || r; }      // longe de tudo: procura em mais blocos antes de medir
    if (!r) { if (C.enchente?.nivel > 0) C.avisa('Tudo alagado por aqui. Voe até uma rua seca.'); return false; }
    desce = { t: 0, p: cam.position.clone(), q: cam.quaternion.clone() }; C.modo = 'chao'; corpo.add('chao'); perto0 = cam.near; cam.near = .4; cam.updateProjectionMatrix();
    const longe = !meu || Math.hypot(meu.x - r.x, meu.y - r.y) > 60 || fundura(meu.x, meu.y, meu.z) > .55; if (longe) { meu = novoCarro(r.x, r.y, r.z, r.rumo); }
    Object.assign(eu, { x: r.xp, y: r.yp, z: solo(r.xp, r.yp), v: 0, rumo: r.rumo }); eu.zv = eu.z; olha.r = r.rumo; olha.t = -.16; dirige = false; corpo.remove('dirige'); boneco.visible = true; colhe(eu.x, eu.y);
    const longeRua = Math.round(Math.hypot(r.x - drone.x, r.y - drone.y)); diz((longeRua > 80 ? `A rua ${C.enchente?.nivel > 0 ? 'seca ' : ''}mais próxima fica a ${longeRua} m. ` : '') + (TOQUE ? 'Alavanca esquerda anda, a direita olha. Chegue perto do carro para entrar.' : 'WASD anda, Shift corre, arrastar olha em volta. Perto do carro, E entra.'), 6); return true;
  }
  let perto0 = 1;
  /** saiu do modo por qualquer caminho: devolve a câmera e os botões do voo; os carros ficam na rua */
  function fecha() { corpo.remove('chao', 'dirige'); boneco.visible = facho.visible = false; cam.near = perto0; cam.updateProjectionMatrix(); tecla.clear(); pe.gas = pe.freio = 0; aviso.textContent = ''; for (const r of rotas || []) r.F.solto = false; for (const c of frota) { c.v = 0; c.freio.visible = c.re.visible = c.farol.visible = false; } dirige = false; aberto = false; ronca(1); ronca(1); }
  let aberto = false;
  function volta() { const l = lugar(), z = Math.max(l.z + 14, C.topoPredio(l.x, l.y) + 6); Object.assign(drone, { x: l.x, y: l.y, z, rumo: olha.r, tilt: -.42, vx: 0, vy: 0, vz: 0, rol: 0, giro: 0, embalo: 0 }); fecha(); C.modo = 'livre'; }

  // ---------- entrar e sair ----------
  function maisPerto() { let m = null, d = 3.4; for (const c of frota) { const e = Math.hypot(c.x - eu.x, c.y - eu.y); if (Math.abs(c.z - eu.z) < 1.5 && e < d) { d = e; m = { c }; } } for (const p of parados.values()) { const e = Math.hypot(p.x - eu.x, p.y - eu.y); if (Math.abs(p.z - eu.z) < 1.5 && e < d - .3) { d = e; m = { p }; } } return m; }
  function some(B, i) { B.carros.fill(0, i, i + 16); const M = instanciados ||= cena.children.find(m => m.isInstancedMesh && m.geometry.attributes.aTinta && m.geometry.attributes.aCor.array.some((v, k) => k % 4 === 3 && v === 9)); return M; } let instanciados = null;
  /** tira da rua o carro parado; o da malha é uma instância, o das áreas feitas à mão são vértices de uma malha maior */
  function leva(p) {
    if (p.B) { const M = some(p.B, p.i), a = M?.instanceMatrix.array; let cor = [200, 204, 208]; if (a) for (let i = 0; i < M.count; i++) if (Math.abs(a[i * 16 + 12] - p.x) < .02 && Math.abs(a[i * 16 + 14] + p.y) < .02) { const t = M.geometry.attributes.aTinta.array; cor = [0, 1, 2].map(k => t[i * 3 + k] * 255); a.fill(0, i * 16, i * 16 + 16); M.instanceMatrix.needsUpdate = true; } levados.set(p.k, p); return cor; }
    let cor = null; cena.traverse(m => { const k = apaga(m, p); cor ||= k; }); if (cor) levados.set(p.k, p); return cor;
  }
  /** some com os vértices do carro parado p na malha m; devolve a cor que ele tinha */
  function apaga(m, p) { const c = Math.cos(p.a), s = Math.sin(p.a), v = new THREE.Vector3(p.x, p.z, -p.y); let cor = null;
    { const g = m.geometry, at = g?.attributes.position; if (!m.isMesh || m.isInstancedMesh || !g.attributes.aCor || at.isInterleavedBufferAttribute || g.isInstancedBufferGeometry || frota.some(f => f.K === m.parent) || m.userData.meu) return cor; g.boundingSphere || g.computeBoundingSphere(); if (g.boundingSphere.center.distanceTo(v) > g.boundingSphere.radius + 3) return cor;
      const V = at.array, K = g.attributes.aCor.array; let n = 0; for (let i = 0; i < V.length; i += 3) { const dx = V[i] - p.x, dy = -V[i + 2] - p.y, h = V[i + 1] - p.z; if (h < -.03 || h > 1.95) continue; const u = dx * c + dy * s, w = -dx * s + dy * c; if (u > -2.6 && u < 2.6 && w > -1.32 && w < 1.32) { cor ||= [...K.slice(i / 3 * 4, i / 3 * 4 + 3)]; V[i] = p.x; V[i + 1] = p.z - 3; V[i + 2] = -p.y; n++; } } if (n) at.needsUpdate = true; }
    return cor;
  }
  /** bloco ou zona que saiu e voltou traz o carro de novo na vaga: tira outra vez, enquanto ele for da pessoa */
  const vistas = new WeakSet();
  function mantemFora() { if (!levados.size) return; for (const B of C.malha?.vivos.values() || []) { const m = B.carros; if (!m || vistas.has(m)) continue; vistas.add(m); for (let i = 0; i < m.length; i += 16) { const k = 'm' + chaveP(m[i + 12], -m[i + 14]), p = levados.get(k); if (p && m[i]) leva({ ...p, B, i }); } } cena.traverse(m => { if (!m.isMesh || vistas.has(m)) return; vistas.add(m); for (const p of levados.values()) if (!p.B) apaga(m, p); }); }
  function entraOuSai() {
    if (desce) return; if (dirige) { saindo = true; return; }
    const m = alvoP || maisPerto(); if (!m) return; if (m.c) meu = m.c; else { const cor = leva(m.p); if (!cor) return diz('Este carro está trancado.'); const c = novoCarro(m.p.x, m.p.y, m.p.z, m.p.a - Math.PI / 2, m.p.t || 0, cor); meu = c; }
    dirige = true; saindo = false; boneco.visible = false; corpo.add('dirige'); olha.livre = 0; mando.lado = mando.frente = 0; colhe(meu.x, meu.y); livra(meu); diz(TOQUE ? 'Alavanca vira. Frear, com o carro parado, dá ré.' : 'W acelera, S freia e dá ré, A e D viram, E sai.', 4);
  }
  // vaga apertada: se nenhum giro do volante tira o carro dali, ele sai sozinho para o lugar livre mais perto, de preferência no asfalto
  const roda5 = (x, y, r0, z) => [0, .5, -.5].some(vol => [1, -1].some(s => { let X = x, Y = y, r = r0; for (let i = 0; i < 15; i++) { r += s * .3 * Math.tan(vol) / 2.6; X -= Math.sin(r) * .3 * s; Y += Math.cos(r) * .3 * s; if (cantos(X, Y, r, z)) return false; } return true; }));
  function livra(c) {
    if (!cantos(c.x, c.y, c.rumo, c.z) && roda5(c.x, c.y, c.rumo, c.z)) return; const l = [], s = Math.sin(c.rumo), k = Math.cos(c.rumo); for (let v = -4; v <= 4; v += .5) for (let u = -6; u <= 6; u += .75) for (const g of [0, .3, -.3]) l.push([Math.hypot(u, v) + Math.abs(g), u, v, g]); l.sort((a, b) => a[0] - b[0]);
    for (const asfalto of [1, 0]) for (const [, u, v, g] of l) { const x = c.x - s * u - k * v, y = c.y + k * u - s * v, r = c.rumo + g; if (asfalto && aderencia(x, y) < 1 || rio(x, y)) continue; const z = piso(x, y, c.z); if (Math.abs(z - c.z) > .5 || cantos(x, y, r, z) || !roda5(x, y, r, z)) continue; c.manobra = { t: 0, x: c.x, y: c.y, r: c.rumo, X: x, Y: y, g }; return; }
  }
  function salta() {
    colhe(meu.x, meu.y); const s = Math.sin(meu.rumo), c = Math.cos(meu.rumo); for (const [u, v] of [[.2, 1.5], [.2, -1.5], [-2.9, 0], [2.9, 0]]) { const x = meu.x - s * u - c * v, y = meu.y + c * u - s * v, z = piso(x, y, meu.z); if ([[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]].some(([a, b]) => parede(x + a, y + b, z, 1.7)) || bolaPe(x, y, z) || rio(x, y) && z < solo(x, y) + .3) continue; Object.assign(eu, { x, y, z, zv: z, rumo: meu.rumo, v: 0 }); dirige = saindo = false; meu.v = 0; pe.gas = pe.freio = 0; corpo.remove('dirige'); boneco.visible = true; meu.freio.visible = meu.re.visible = false; colhido[2] = 0; return; }
    saindo = false; diz('Sem espaço para abrir a porta aqui.');
  }

  // ---------- gente das zonas: cada uma anda pelo módulo dela; aqui só se empurra para o lado, depois que ele escreveu a posição ----------
  // três formas: pedaço contínuo de uma malha reescrita (vert), instâncias (inst: tronco, cabeça e pernas em malhas irmãs) e passo feito no sombreador (calc)
  const gente = new Map(); let tGente = 0; const nova = () => ({ x: 0, z: 0, ox: 0, oy: 0, px: NaN });
  function achaGente() {
    for (const m of gente.keys()) { let o = m; while (o.parent) o = o.parent; if (o !== cena) gente.delete(m); } let F = null;
    cena.traverse(m => {
      const g = m.geometry, at = g?.attributes.position; if (!m.isMesh || !at) return;
      if (m.isInstancedMesh) { if (m.instanceMatrix.usage !== THREE.DynamicDrawUsage || !g.attributes.color || m.count > 200) return; const a = m.instanceMatrix.array; if (gente.has(m)) { F = gente.get(m); return; } if (F && (m.count === F.L.length || m.count === F.L.length * 2) && Math.hypot(a[12] - F.ms[0][0].instanceMatrix.array[12], a[14] - F.ms[0][0].instanceMatrix.array[14]) < .5) { if (!F.ms.some(q => q[0] === m)) F.ms.push([m, m.count / F.L.length]); return; } gente.set(m, F = { tipo: 'inst', ms: [[m, 1]], L: Array.from({ length: m.count }, nova) }); return; }
      if (gente.has(m)) return;
      if (g.attributes.aM && g.attributes.aF && g.attributes.aC) { const M = g.attributes.aM.array, C0 = g.attributes.aC.array, f = g.attributes.aF.array, L = []; let q = null; for (let i = 0; i < M.length / 4; i++) { if (!q || C0[i * 3] !== q.x || C0[i * 3 + 2] !== q.z || f[i * 4 + 1] !== q.f) L.push(q = Object.assign(nova(), { i0: i, x: C0[i * 3], y0: C0[i * 3 + 1], z: C0[i * 3 + 2], f: f[i * 4 + 1], M: M.slice(i * 4, i * 4 + 4) })); q.i1 = i + 1; } gente.set(m, { tipo: 'calc', L: L.filter(q => q.M[3] > 0) }); return; }
      if (at.usage !== THREE.DynamicDrawUsage || g.index) return; const V = at.array, L = []; let q = null; for (let i = 0; i < V.length; i += 9) { if (!q || Math.hypot(V[i] - q.x, V[i + 2] - q.z) > 1.1) L.push(q = Object.assign(nova(), { i0: i, x: V[i], z: V[i + 2] })); q.i1 = i + 9; } gente.set(m, { tipo: 'vert', L });
    });
  }
  let freioGente = 1e9;
  /** x, y: onde o módulo pôs a pessoa. Devolve o quanto mexer agora; `ja` = o empurrão anterior ainda está na malha */
  function empurra(q, x, y, z, ja, dt, l, s, c, v) {
    const ax = q.ox, ay = q.oy, U = (X, Y) => -s * (X - l.x) + c * (Y - l.y), W = (X, Y) => -c * (X - l.x) - s * (Y - l.y), noCarro = (u, w) => [l.x - s * u - c * w, l.y + c * u - s * w], cabe = p => !parede(p[0], p[1], z, 1.5); let X = x + ax, Y = y + ay, g = [x, y]; const pertoZ = Math.abs(z - l.z) < 2.2;
    if (pertoZ) if (dirige) { const u = U(x, y), ida = v >= 0 ? u : -u, w = W(X, Y), L = w < 0 ? -1.75 : 1.75; if (ida > -2.7 && ida < 4.05 + Math.abs(v) * .9 && Math.abs(W(x, y)) < 1.75) { g = noCarro(u, L); if (!cabe(g)) { g = ida > 2.7 && cabe(noCarro(u, -L)) ? noCarro(u, -L) : [X, Y]; } } }
      else if (Math.hypot(x - l.x, y - l.y) < .95) { const d = Math.hypot(X - l.x, Y - l.y) || 1; g = [l.x + (X - l.x) / d * .95, l.y + (Y - l.y) / d * .95]; if (!cabe(g)) g = [X, Y]; }
    { const dx = g[0] - X, dy = g[1] - Y, d = Math.hypot(dx, dy), p = d < .004 ? 1 : Math.min(1 - Math.exp(-dt * 7), 4.5 * dt / d); X += dx * p; Y += dy * p; }
    if (pertoZ) if (dirige) { const u = U(X, Y), w = W(X, Y), ida = v >= 0 ? u : -u; if (Math.abs(u) < 2.4 && Math.abs(w) < 1.22) { const p = [noCarro(u, w < 0 ? -1.22 : 1.22), noCarro(u < 0 ? -2.4 : 2.4, w)]; if (Math.abs(u) > 2 && Math.abs(w) < .8) p.reverse(); const k = p.find(cabe); if (k) [X, Y] = k; } if (Math.abs(w) < 1.35 && ida > 0) freioGente = Math.min(freioGente, ida - 2.95); }
      else { const dx = X - l.x, dy = Y - l.y, d = Math.hypot(dx, dy) || .01; if (d < .55) { const k = (.55 - d) / d, p = [X + dx * k, Y + dy * k]; if (cabe(p)) [X, Y] = p; else if (!parede(l.x - dx * k, l.y - dy * k, l.z, 1.7)) { l.x -= dx * k; l.y -= dy * k; } } }
    q.ox = X - x; q.oy = Y - y; q.X = X; q.Y = Y; return [q.ox - ax * ja, q.oy - ay * ja];
  }
  function desviam(dt) {
    if ((tGente -= dt) <= 0) { tGente = 1.5; achaGente(); procuraFinos(); mantemFora(); } passoFinos(); const l = lugar(), s = Math.sin(l.rumo), c = Math.cos(l.rumo), v = dirige ? l.v : 0; freioGente = 1e9; const longe = (x, y) => Math.abs(x - l.x) > 45 || Math.abs(y - l.y) > 45;
    seguraFila(dt);
    for (const [m, F] of gente) { let mudou = false;
      if (F.tipo === 'vert') { const V = m.geometry.attributes.position.array; for (const q of F.L) { if (longe(V[q.i0], -V[q.i0 + 2])) continue; const ja = V[q.i0] !== q.px ? 0 : 1; let x = 0, y = 0; for (let k = 0; k < 8; k++) { const i = q.i0 + Math.floor((q.i1 - q.i0) / 9 * (k + .5) / 8) * 9; x += V[i] / 8; y -= V[i + 2] / 8; } const [px, py] = empurra(q, x - q.ox * ja, y - q.oy * ja, V[q.i0 + 1], ja, dt, l, s, c, v); if (px || py) { for (let i = q.i0; i < q.i1; i += 3) { V[i] += px; V[i + 2] -= py; } mudou = true; } q.px = V[q.i0]; } if (mudou) m.geometry.attributes.position.needsUpdate = true; }
      else if (F.tipo === 'inst') { const A0 = m.instanceMatrix.array; F.L.forEach((q, i) => { const X = A0[i * 16 + 12], Y = -A0[i * 16 + 14]; if (longe(X, Y)) return; const ja = X !== q.px ? 0 : 1, [px, py] = empurra(q, X - q.ox * ja, Y - q.oy * ja, A0[i * 16 + 13], ja, dt, l, s, c, v); if (px || py) { for (const [n, k] of F.ms) for (let j = i * k; j < (i + 1) * k; j++) { n.instanceMatrix.array[j * 16 + 12] += px; n.instanceMatrix.array[j * 16 + 14] -= py; } mudou = true; } q.px = A0[i * 16 + 12]; }); if (mudou) for (const [n] of F.ms) n.instanceMatrix.needsUpdate = true; }
      else { const a = m.geometry.attributes.aC; for (const q of F.L) { if (longe(q.x, -q.z)) continue; const [dx, , dz, vel] = q.M, L = Math.hypot(dx, dz), t = C.tempo.value * vel + q.f * 2 * L, r = t % (2 * L), k = r < L ? r / L : 2 - r / L, [px, py] = empurra(q, q.x + dx * k, -(q.z + dz * k), q.y0, 1, dt, l, s, c, v); if (px || py) { for (let i = q.i0; i < q.i1; i++) { a.array[i * 3] += px; a.array[i * 3 + 2] -= py; } mudou = true; } } if (mudou) a.needsUpdate = true; } }
  }

  // ---------- movimento ----------
  const k = (...n) => n.some(c => tecla.has(c)) ? 1 : 0;
  /** quão fora de um obstáculo está o ponto: do redondo, a distância ao meio; do contorno, à borda (negativa dentro); na mureta do elevado, mais para o eixo */
  function folga(o, x, y) {
    if (Array.isArray(o)) return Math.hypot(x - o[0], y - o[1]);
    if (o.rampa) { const k = tabuleiro(o.rampa, x, y); return k && Math.abs(k.v) > o.rampa.lado - .6 ? -Math.abs(k.v) : Math.hypot(x - (o.a + o.c) / 2, y - (o.b + o.d) / 2); }
    let m = 1e9; for (let i = 0; i < o.r.length; i++) { const a = o.r[i], b = o.r[(i + 1) % o.r.length], [px, py] = noTrecho([a[0], a[1], b[0], b[1]], x, y); m = Math.min(m, Math.hypot(px - x, py - y)); } return dentro(o.r, x, y) ? -m : m;
  }
  /** encostado: dos obstáculos que já se tocam, só se atravessa aquele de que o passo está saindo */
  const saindoDe = (toca, x, y, X, Y) => toca.size ? new Set([...toca].filter(o => folga(o, X, Y) > folga(o, x, y) - 1e-6)) : null;
  const OITO = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.cos(i * Math.PI / 4) * .12, Math.sin(i * Math.PI / 4) * .12]);
  function anda(dt) {
    const fr = clamp(k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + mando.sobe, -1, 1), la = clamp(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + mando.gira, -1, 1), f = Math.min(1, Math.hypot(fr, la)), corre = k('ShiftLeft', 'ShiftRight') || TOQUE && f > .92; if (mando.lado || mando.frente) { olha.r -= mando.lado * 2.4 * dt; olha.t = clamp(olha.t + mando.frente * 1.3 * dt, -.9, .45); olha.livre = 1; }
    const fundo = fundura(eu.x, eu.y, eu.z), quer = f * (corre ? 6.2 : 2.3) * (fundo > .1 ? Math.max(.3, 1 - fundo * .8) : 1); eu.v += (quer - eu.v) * (1 - Math.exp(-dt * (f ? 7 : 11)));
    if (f > .05) { const r = olha.r - Math.atan2(la, fr); eu.rumo += giro(r - eu.rumo) * (1 - Math.exp(-dt * 11)); if (olha.livre <= 0) olha.r += clamp(giro(r - olha.r), -1.6, 1.6) * dt * .9 * Math.abs(la); }
    const n = Math.ceil(eu.v * dt / .15) || 1, d = eu.v * dt / n; let mx = -Math.sin(eu.rumo) * d, my = Math.cos(eu.rumo) * d;
    const CORPO = [[.28, 0], [-.28, 0], [0, .28], [0, -.28]], solido = (x, y, z, fora) => { for (const [a, b] of CORPO) { const q = parede(x + a, y + b, z, 1.75, fora); if (q) return [q, x + a, y + b]; } const o = bolaPe(x, y, z, fora); return o ? [o, x, y] : null; };
    const molhado = (x, y, z) => rio(x, y) && piso(x, y, z) < solo(x, y) + .3 ? 1 : fundura(x, y, piso(x, y, z)) > 1.15 ? 2 : null;
    for (let i = 0; i < n && eu.v > .02; i++) {
      const toca = new Set(), naAgua = molhado(eu.x, eu.y, eu.z); for (let h; (h = solido(eu.x, eu.y, eu.z, toca));) toca.add(h[0].o || h[0]);
      const barra = (dx, dy) => solido(eu.x + dx, eu.y + dy, eu.z, saindoDe(toca, eu.x, eu.y, eu.x + dx, eu.y + dy)) || (naAgua ? null : molhado(eu.x + dx, eu.y + dy, eu.z));
      let q = barra(mx, my);
      if (q && toca.size && !OITO.some(([a, b]) => !barra(a, b))) q = OITO.some(([a, b]) => !solido(eu.x + a, eu.y + b, eu.z, toca)) ? solido(eu.x + mx, eu.y + my, eu.z, toca) : null;      // preso entre dois: sai deles
      if (q) {
        if (q === 1) diz('O rio não dá para atravessar a pé.'); if (q === 2) diz('Água funda. Por aqui não dá.'); if (!q.length) { eu.v = 0; break; }
        const [tx, ty] = lado(q[0], q[1], q[2]); let e = mx * tx + my * ty;
        if (q[0].o && Math.abs(e) < .7 * d) e = (e < 0 ? -.7 : .7) * d;      // de frente num poste: contorna por um lado
        mx = tx * e; my = ty * e; if (barra(mx, my)) { if (q[0].o && !barra(-mx, -my)) { mx = -mx; my = -my; } else { eu.v = 0; break; } }
      }
      eu.x += mx; eu.y += my; eu.z = piso(eu.x, eu.y, eu.z);
    }
    eu.zv += (eu.z - eu.zv) * (1 - Math.exp(-dt * 16)); if (Math.abs(eu.z - eu.zv) > 1.5) eu.zv = eu.z;
    // passada: a perna de apoio acompanha o chão, então a fase anda com a distância
    const c = Math.min(1, eu.v / 6), am = Math.min(1, eu.v / 1.6) * (.52 + .42 * c); eu.fase += eu.v * dt * (2.9 - 1.15 * c); P.forEach(([a, b], i) => { const t = eu.fase + i * Math.PI; a.rotation.z = Math.sin(t) * am + .12 * c; b.rotation.z = -(.06 + Math.max(0, Math.cos(t)) * (.75 + .9 * c)) * Math.min(1, eu.v / 1.2); }); A.forEach(([a, b], i) => { a.rotation.z = Math.sin(eu.fase + i * Math.PI + Math.PI) * am * .85; a.rotation.x = (i ? 1 : -1) * -.07; b.rotation.z = .16 + 1.25 * c; });
    boneco.position.set(eu.x, eu.zv + Math.abs(Math.cos(eu.fase)) * .035 * Math.min(1, eu.v / 2) - .012, -eu.y); boneco.rotation.set(0, eu.rumo + Math.PI / 2, 0); tronco.rotation.z = -.05 * Math.min(1, eu.v / 2) - .13 * c;
  }
  let passoR = 0;
  function assentaCarro(c, e = 1) {      // quatro rodas no piso
    const s = Math.sin(c.rumo), k = Math.cos(c.rumo), h = (u, v) => piso(c.x - s * u - k * v, c.y + k * u - s * v, c.z), fe = h(1.3, .75), fd = h(1.3, -.75), te = h(-1.3, .75), td = h(-1.3, -.75), z = (fe + fd + te + td) / 4;
    c.zv += (z - c.zv) * Math.min(1, e * 1.3); if (Math.abs(z - c.zv) > 1.5) c.zv = z; c.arf += (Math.atan2(fe + fd - te - td, 5.2) - c.arf) * e; c.rol += (Math.atan2(fd + td - fe - te, 3) - c.rol) * e;
    c.gira = (c.gira - c.v * passoR / c.raio) % (Math.PI * 2); for (const r of c.rodas) { r.w.rotation.z = c.gira * r.s; if (r.frente) r.e.rotation.y = c.vol + (r.s < 0 ? Math.PI : 0); }
    c.G.position.set(c.x, c.zv + .015, -c.y); c.G.rotation.set(c.rol, c.rumo + Math.PI / 2, c.arf); c.K.rotation.set(c.bal, 0, c.mer);
  }
  function guia(dt) {
    if (meu.manobra) { const c = meu, q = c.manobra, t = Math.min(1, q.t += dt / .9), e = t * t * (3 - 2 * t); c.x = q.x + (q.X - q.x) * e; c.y = q.y + (q.Y - q.y) * e; c.rumo = q.r + q.g * e; c.z = piso(c.x, c.y, c.z); c.v = 0; assentaCarro(c, .3); if (t >= 1) c.manobra = null; return; }
    const c = meu, gas = Math.max(k('KeyW', 'ArrowUp'), pe.gas), fr = Math.max(k('KeyS', 'ArrowDown'), pe.freio), mao = k('Space'), vir = clamp(k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight') - Math.sign(mando.gira) * Math.abs(mando.gira) ** .65, -1, 1), ad = aderencia(c.x, c.y), v0 = c.v;
    const fundo = fundura(c.x, c.y, c.z), max = (23 * (ad < 1 ? ad * .75 : 1)) * (fundo > .08 ? Math.max(.12, 1 - fundo * 1.9) : 1); let a = 0, freia = false;
    if (saindo) { freia = true; c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 16 * dt); if (Math.abs(c.v) < .3) return salta(); }
    else { if (gas) a = c.v < -.2 ? 13 : 7.2 * Math.max(0, 1 - c.v / max) + (c.v > max ? -5 : 0); else if (fr) a = c.v > .3 ? -13 : c.v > -5.5 ? -4.2 : 0; else a = -Math.sign(c.v) * Math.min(Math.abs(c.v) / dt, 1.7 + (1 - ad) * 5); if (c.v > max && !fr) a = Math.min(a, -6); if (mao) a = -Math.sign(c.v) * Math.min(Math.abs(c.v) / dt, 14); freia = !!(mao || fr && c.v > .3 || gas && c.v < -.2); c.v += a * dt; }
    // alguém à frente: o carro freia sozinho a tempo
    if (freioGente < 1e8 && Math.abs(c.v) > .1) { const lim = freioGente <= .2 ? 0 : Math.sqrt(2 * 11 * (freioGente - .2)); if (Math.abs(c.v) > lim) { c.v = Math.sign(c.v) * Math.max(lim, Math.abs(c.v) - 40 * dt); freia = true; if (lim < 1) diz('Pessoa na frente: o carro parou.', 1); } }
    const lim = Math.min(.74, Math.atan(2.6 * 14 / Math.max(1, c.v * c.v))); c.vol += (vir * lim - c.vol) * (1 - Math.exp(-dt * (vir ? 7 : 10))); const n = Math.ceil(Math.abs(c.v) * dt / .22) || 1, d = c.v * dt / n, dr = d * Math.tan(c.vol) / 2.6; let bateu = null;
    for (let i = 0; i < n && Math.abs(c.v) > .01; i++) {
      const toca = new Set(); for (let h; (h = cantos(c.x, c.y, c.rumo, c.z, undefined, toca));) toca.add(h.q.o || h.q);
      const barra = (X, Y, r) => cantos(X, Y, r, c.z, undefined, saindoDe(toca, c.x, c.y, X, Y)), r = c.rumo + dr, mx = -Math.sin(r) * d, my = Math.cos(r) * d, X = c.x + mx, Y = c.y + my; let q = barra(X, Y, r);
      if (q && toca.size && [.12, -.12].every(p => barra(c.x - Math.sin(c.rumo) * p, c.y + Math.cos(c.rumo) * p, c.rumo))) q = cantos(X, Y, r, c.z, undefined, toca);      // preso entre dois: sai deles
      if (q) { bateu = q; const [tx, ty] = lado(q.q, q.X, q.Y), ux = mx / Math.abs(d), uy = my / Math.abs(d), co = ux * tx + uy * ty, e = Math.abs(co) > .55 ? co : 0, alvo = Math.atan2(-tx * Math.sign(co || 1) * Math.sign(d), ty * Math.sign(co || 1) * Math.sign(d)), r2 = c.rumo + clamp(giro(alvo - c.rumo), -.05, .05), px = tx * e * Math.abs(d), py = ty * e * Math.abs(d); if (e && !barra(c.x + px, c.y + py, r2)) { c.x += px; c.y += py; c.rumo = r2; c.v *= 1 - (1 - Math.abs(co)) * .5 - .012; } else { if (Math.abs(c.v) > 3) c.mer -= clamp(c.v * .008, -.1, .1); c.v = Math.abs(c.v) > 2 ? -c.v * .16 : 0; break; } }
      else { const pz = piso(X, Y, c.z), fx = X - Math.sin(r) * 2 * Math.sign(d), fy = Y + Math.cos(r) * 2 * Math.sign(d), pf = piso(fx, fy, c.z); if (rio(fx, fy) && pf < solo(fx, fy) + .3 && !(rio(c.x, c.y) && c.z < solo(c.x, c.y) + .3)) { c.v = 0; diz('Tem rio na frente.'); break; } if (fundura(fx, fy, pf) > .55 && fundura(fx, fy, pf) > fundo - .02) { c.v = 0; diz('Água funda. O carro não passa.'); break; } c.x = X; c.y = Y; c.rumo = r; c.z = pz; }
    }
    if (fundo > .15 && Math.abs(c.v) > 1) diz('Rua alagada: devagar.', 1);
    const ac = (c.v - v0) / Math.max(dt, .001), e = 1 - Math.exp(-dt * 6); c.mer += (clamp(ac * .0042, -.05, .04) - c.mer) * e; c.bal += (clamp(c.v * c.v * Math.tan(c.vol) / 2.6 * .0065, -.06, .06) - c.bal) * e; c.freio.visible = freia; c.re.visible = c.v < -.1; passoR = dt; assentaCarro(c, 1 - Math.exp(-dt * 13)); passoR = 0;
  }

  // ---------- motor: dois osciladores e o chiado do rolamento, com marchas de faz de conta. Só existe com o som ligado ----------
  let motor = null, giroM = 0; const MARCHAS = [0, 5, 9.5, 14.5, 19.5, 40];
  function ronca(dt) {
    const s = dirige && C.som?.saida?.(); if (!s) { if (motor) { motor.g.gain.setTargetAtTime(0, motor.A.currentTime, .06); motor.n.gain.setTargetAtTime(0, motor.A.currentTime, .06); if ((motor.fim += dt) > .6) { for (const o of motor.o) o.stop(); motor.g.disconnect(); motor.n.disconnect(); motor = null; } } return; }
    const [A, sai, chiado] = s; if (!motor) { const g = A.createGain(), f = A.createBiquadFilter(), n = A.createGain(), nf = A.createBiquadFilter(), o = [['sawtooth', .5], ['triangle', .9]].map(([t, v]) => { const q = A.createOscillator(), w = A.createGain(); q.type = t; w.gain.value = v; q.connect(w).connect(f); q.start(); return q; }), r = A.createBufferSource(); f.type = 'lowpass'; nf.type = 'lowpass'; nf.frequency.value = 500; g.gain.value = n.gain.value = 0; f.connect(g).connect(sai); r.buffer = chiado; r.loop = true; r.connect(nf).connect(n).connect(sai); r.start(); motor = { A, g, f, n, nf, o: [...o, r], a: o[0], b: o[1], fim: 0 }; }
    motor.fim = 0; const v = Math.abs(meu.v), k = MARCHAS.findIndex((m, i) => v < MARCHAS[i + 1]), acel = Math.max(pe.gas, tecla.has('KeyW') || tecla.has('ArrowUp') ? 1 : 0), alvo = meu.v < -.1 ? .3 + v * .09 : v < .3 ? acel * .25 : .22 + .68 * (v - MARCHAS[k]) / (MARCHAS[k + 1] - MARCHAS[k]) * (k > 3 ? .6 : 1); giroM += (alvo - giroM) * (1 - Math.exp(-dt * 7));
    const hz = 34 + giroM * 78, t = A.currentTime; motor.a.frequency.setTargetAtTime(hz, t, .03); motor.b.frequency.setTargetAtTime(hz * 2.01, t, .03); motor.f.frequency.setTargetAtTime(190 + giroM * 520 + acel * 260, t, .05); motor.g.gain.setTargetAtTime(.05 + giroM * .05 + acel * .035, t, .06); motor.n.gain.setTargetAtTime(Math.min(.09, v * .0045), t, .1); motor.nf.frequency.setTargetAtTime(300 + v * 45, t, .1);
  }

  // ---------- câmera ----------
  // enchente: carro coberto some (a água é transparente e ele apareceria no fundo); quem está em água funda volta ao drone
  function cobreAgua() { if (!C.enchente?.nivel) { for (const c of frota) c.G.visible = true; return; } for (const c of frota) c.G.visible = fundura(c.x, c.y, c.z) < (c === meu && dirige ? 1.5 : 1.05); const l = lugar(); if (!desce && fundura(l.x, l.y, l.z) > 1.45) { volta(); C.avisa('A água cobriu a rua: você voltou ao drone.'); } }
  const cP = new THREE.Vector3(), cQ = new THREE.Quaternion(), cE = new THREE.Euler(0, 0, 0, 'YXZ'); let fov = 60;
  function camera() {
    const l = lugar(), D = (dirige ? 6.4 : 3.6) * (innerHeight > innerWidth ? 1.15 : 1), h = dirige ? 1.75 : 1.62, t = olha.t, ch = Math.cos(t), sx = Math.sin(olha.r), sy = Math.cos(olha.r), z0 = l.zv + h; let d = .5;
    for (; d < D; d += .25) { const x = l.x + sx * ch * d, y = l.y - sy * ch * d, z = z0 - Math.sin(t) * d; let bate = false; for (const [a, b] of [[0, 0], [.3 * sy, .3 * sx], [-.3 * sy, -.3 * sx]]) for (const q of perto) if (q.g.zb === undefined || z > q.zb - .3) if (!q.g.meu && q.zt > z - .25 && x + a > q.a && x + a < q.c && y + b > q.b && y + b < q.d && dentro(q.r, x + a, y + b)) { bate = true; break; } if (bate) { d -= .35; break; } }
    d = Math.max(dirige ? 3.4 : .6, Math.min(d, D)); olha.d = d < olha.d ? d : olha.d + (d - olha.d) * .08; const x = l.x + sx * ch * olha.d, y = l.y - sy * ch * olha.d; cP.set(x, Math.max(z0 - Math.sin(t) * olha.d, piso(x, y, z0 - h) + .35), -y); cE.set(t - (innerHeight > innerWidth ? .15 : .08), olha.r, 0); cQ.setFromEuler(cE);
    if (desce) { const u = Math.min(1, desce.t), s = u * u * (3 - 2 * u); cam.position.lerpVectors(desce.p, cP, s); cam.quaternion.slerpQuaternions(desce.q, cQ, s); } else { cam.position.copy(cP); cam.rotation.copy(cE); }
    boneco.visible = !dirige && olha.d > 1.1;
  }

  return {
    async abre() { return aberto = await abre(); }, fecha, get aberto() { return aberto; },
    passo(dt) {
      const l = lugar(); if ((colhido[2] -= dt) <= 0 || Math.hypot(l.x - colhido[0], l.y - colhido[1]) > 9) colhe(l.x, l.y); else if (pertoDaFila) perto = fixos.concat(naFila(l.x, l.y)); if (agua && Math.hypot(l.x - agua.x, l.y - agua.y) > 380) molha(l.x, l.y);
      if (desce && (desce.t += dt / 1.5) >= 1) desce = null; olha.livre = Math.max(0, olha.livre - dt); if (tAviso > 0 && (tAviso -= dt) <= 0) aviso.textContent = '';
      if (dt > 0) { if (dirige) { guia(dt); if (dirige && olha.livre <= 0) { const atras = meu.v < -1.5 ? 0 : 1; olha.r += giro(meu.rumo - olha.r) * (1 - Math.exp(-dt * (1.2 + Math.abs(meu.v) * .16) * atras)); olha.t += (-.17 + meu.arf * .5 - olha.t) * (1 - Math.exp(-dt * 2)); } } else anda(dt); }
      const L = lugar(), noite = uNoite.uNoite.value > .35; if (meu) { meu.farol.visible = noite && dirige; if (facho.visible = noite && dirige) ilumina(meu); }
      ronca(dt); if ((relogio -= dt) <= 0) { relogio = .15; cobreAgua(); if (!ativo()) return; alvoP = dirige ? null : maisPerto(); const t = dirige ? 'Sair' : 'Entrar', some = !dirige && !alvoP; if (bEntra.textContent !== t) bEntra.textContent = t; if (bEntra.hidden !== some) bEntra.hidden = some; }
      const f = 60 + (dirige ? Math.min(12, Math.abs(meu.v) * .5) : eu.v > 4 ? 3 : 0); fov += (f - fov) * (1 - Math.exp(-dt * 3)); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
      Object.assign(drone, { x: L.x, y: L.y, z: L.zv + 1.6, rumo: olha.r, tilt: olha.t, vx: 0, vy: 0, vz: 0, rol: 0, giro: 0 });      // painel, mapa, sombra e fotos seguem o drone
    },
    camera, desviam,
    prova: { get ruas() { return blocos; }, topo: C.topoPredio, get motor() { return motor; }, cantos, eu, olha, tecla, pe, frota, parados, gente, finos, get redondos() { return redondos; }, piso, parede, rio, colhe, entraOuSai, volta, solo, aderencia, get meu() { return meu; }, get dirige() { return dirige; }, get perto() { return perto; }, get desce() { return desce; } }
  };
}
