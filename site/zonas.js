// Carregador de zonas por proximidade: o código e a geometria de cada zona detalhada (bairros.js) só entram quando a câmera chega perto
// e são soltos longe. Enquanto isso valem os prédios genéricos. A montagem é fatiada entre quadros e a troca é de uma vez só.
import * as THREE from './vendor/three.min.js';
import { MODULOS, telas, cheioZona } from './bairros.js';
import { afina } from './marcos.js';
import { materialParede, soloNaFace, normalESolo } from './fachadas.js';
import { recorta } from './comercio_corte.js';

export function criaZonas({ lista, cena, cam, render, chao, remendo, kit, registra, retira, topoCom, montadas, generico, pesoGenerico, mudou, marcas, confere, resolucao, toque }) {
  const CARGA = toque ? 400 : 600, SOLTA = 1100, MIUDO = toque ? 200 : 250;   // metros
  let ocupado = null, tMiudo = 0, quadro = 16, antes = performance.now(), urgente = false, foco = null;
  // orçamento de detalhe, só no toque: triângulos de zona montados ao mesmo tempo (os do arquivo; a sombra desenha parte deles de novo).
  // Encolhe um degrau se a resolução automática ficar no piso com quadro lento, e volta quando sobra folga.
  const TETO = toque ? 210e3 : Infinity, DEGRAUS = [1, .8];
  const FOLGA = 1.15, RESERVA = 25e3, DURO = 1.6;            // tolerância para não ficar de fora por pouco; limite do que está em primeiro plano
  const MIUDA = 12e3;                        // zona pequena assim (um posto) não disputa o orçamento: tirá-la e pô-la de volta só faz piscar
  const MINIMO = 30000, VOLTA = 20000, RECENTE = 12000;      // ms: quanto uma zona fica antes de dar lugar a outra, e quanto espera para voltar
  let indice = null;                          // das versões leves: { zona: { t: triângulos } }
  let principal = null, fundo = new Set(), essenciais = [], destinoAnt = null, atalhoEm = 0;   // zonas do destino do atalho
  let degrau = 0, ruim = 0, bom = 0, pausa = 0, espera = 8, subiu = -1e9, relogio = 0, alvoId = null;
  const teto = () => TETO * DEGRAUS[degrau];
  function ajusta(dt) {
    relogio += dt; if (!toque || (pausa -= dt) > 0) return;
    ruim = resolucao() <= .75 && quadro > 28 ? ruim + dt : 0; bom = quadro < 24 && resolucao() > .75 ? bom + dt : 0;
    if (ruim > 4 && degrau < DEGRAUS.length - 1) { degrau++; ruim = bom = 0; pausa = 8; if (relogio - subiu < 40) espera = Math.min(96, espera * 2); }   // subiu e caiu logo: da próxima espera mais
    else if (bom > espera && degrau > 0) { degrau--; ruim = bom = 0; pausa = 8; subiu = relogio; }
  }
  const alvo = new THREE.WebGLRenderTarget(1, 1), aquecedor = new THREE.Scene(), olhoA = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), liso = new THREE.MeshBasicMaterial(), p = new THREE.Vector3();
  const folga = () => new Promise(r => { let feito = false; const vai = () => { if (!feito) { feito = true; r(); } }; requestAnimationFrame(() => setTimeout(vai, 0)); setTimeout(vai, 100); });   // um quadro desenhado entre uma fatia e outra
  const dist = (z, x, y, h) => Math.hypot(Math.max(z.caixa[0] - x, 0, x - z.caixa[2]), Math.max(z.caixa[1] - y, 0, y - z.caixa[3]), h * .6);

  // cada quadro cede à zona uma parte do seu tempo (aparelho lento: fatia maior); mais ainda quando ela está perto ou é o destino,
  // menos se a versão leve dela já está à mostra (não há buraco para tapar com pressa)
  const fatiaLeve = () => Math.min(20, Math.max(4, quadro * .12));      // ms por quadro para preparar versão leve; sai da parte da zona que está montando
  const orcamento = () => (urgente ? Math.min(ocupado?.leve?.regs ? Math.max(32, quadro * .3) : 60, Math.max(14, quadro * .65)) : Math.min(30, Math.max(7, quadro * .35))) - (preparando ? fatiaLeve() : 0);
  let inicio = 0, preparando = false;
  const cede = async () => { if (performance.now() - inicio > orcamento()) { await folga(); inicio = performance.now(); } };

  /** roda uma função ou um gerador em fatias; `dentro` envolve cada passo */
  async function fatiado(z, faz, dentro = f => f()) {
    let r = dentro(faz);
    if (typeof r?.next !== 'function') return r;
    for (;;) {
      const a = performance.now(), v = dentro(() => r.next()), d = performance.now() - a; z.pior = Math.max(z.pior, d); z.passos++;
      if (d > 50) console.warn(`zona ${z.id}: passo ${z.passos} levou ${d.toFixed(0)} ms (faltam yields)`);
      if (v.done) return v.value;
      await cede();
    }
  }

  async function monta(i) {
    const z = lista[i], t0 = performance.now(); ocupado = z; z.estado = 'montando'; z.pior = z.passos = 0;
    const grupo = new THREE.Group(), regs = [], sombras = [];
    try {
      const [nome, importa] = MODULOS[z.m], mod = await importa(); confere?.(z.m); const guarda = (r, zt, zb) => { if (zt > -1e8) regs.push([r, zt, zb]); }, k = kit(grupo, guarda);
      z.sombras = k.sombras;
      await folga(); inicio = performance.now(); await fatiado(z, () => mod['monta' + nome]({ chao, so: z.so })(k));
      await cede();
      // vida consulta a colisão (pessoas desviam dos prédios): vê o mundo como ficará com a zona dentro, com o que ela registrou até o passo anterior
      const mundo = topoCom(i); mundo.poe(regs); await cede();
      z.vida = await fatiado(z, () => mod['vida' + nome]({ cena: grupo, chao, remendo, registra: guarda, topoPredio: mundo.topo, toque, so: z.so }), f => { mundo.poe(regs); return f(); });
      // placa de vídeo: malhas e texturas sobem aos poucos e os programas compilam sem travar
      const malhas = []; grupo.traverse(m => { if (m.isMesh) malhas.push(m); });
      if (z.m !== 'comercio' && z.m !== 'postos') { await fatiado(z, () => recorta(malhas, z.caixa)); await cede(); }
      await fatiado(z, () => afina(malhas));
      for (const m of malhas) {
        for (const v of Object.values(m.material)) if (v?.isTexture) { await cede(); render.initTexture(v); }   // textura grande e malha em quadros separados
        await cede();
        const e = new THREE.Mesh(m.geometry, liso); e.frustumCulled = false; aquecedor.add(e); render.setRenderTarget(alvo); render.render(aquecedor, olhoA); render.setRenderTarget(null); aquecedor.remove(e);
      }
      await folga(); await render.compileAsync(grupo, cam, cena);
      // o que é miúdo vai para um grupo à parte, visível só de perto
      grupo.updateMatrixWorld(true); const miudos = [];
      for (const m of malhas) if (m.userData.miudo) {
        const b = new THREE.Box3(); if (m.isInstancedMesh) { m.computeBoundingBox(); b.copy(m.boundingBox); } else { m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox); }
        const [x0, y0, x1, y1] = z.caixa;   // caixa fora da zona = malha posicionada por sombreador: não dá para escondê-la por distância
        if (b.max.x < x0 - 40 || b.min.x > x1 + 40 || -b.min.z < y0 - 40 || -b.max.z > y1 + 40) { console.warn(`zona ${z.id}: malha miúda com caixa fora da zona; fica sempre visível`); continue; }
        const g = new THREE.Group(); g.add(m); grupo.add(g); miudos.push([g, b]);
      }
      // tapete das ruas: a pintura da zona vai por cima, uma vez só (fica mesmo depois de solta; área fora da placa de vídeo sobe já pintada quando a câmera voltar)
      if (!z.pintada) { for (const [g, n] of telas) if (z.pinta.includes(n)) { await cede(); g.save(); mod['pinta' + nome](g, n); g.restore(); g.canvas.tx.needsUpdate = true; if (g.canvas.tx.userData.viva) render.initTexture(g.canvas.tx); } z.pintada = true; }
      await folga();
      // a troca
      z.desde = t0 < atalhoEm && !essenciais.includes(z) ? 0 : performance.now(); z.grupo = grupo; z.miudos = miudos; escondeLeve(i); z.regs = regs.map(g => registra(...g)); montadas.add(i); generico(); ve(z); cena.add(grupo); mudou(); z.estado = 'dentro'; z.versao++; if (z.escondidas) { marcas().mostra(z.escondidas); z.escondidas = null; }
    } catch (e) { console.error('zona ' + z.id, e); solta(i, grupo, z.sombras); z.estado = 'falhou'; setTimeout(() => { z.estado = 'fora'; }, 20000); }   // rede caiu no meio: tenta de novo depois
    z.ms = Math.round(performance.now() - t0); ocupado = null;
  }

  // ---------- versão leve ----------
  // O que se vê de longe de cada zona (_scripts/leves.mjs): paredes, telhados e volumes na cor certa, uma ou duas malhas, sem textura própria.
  // Enquanto a completa não está montada ela fica no lugar dos prédios genéricos; a troca para a completa só acrescenta detalhe.
  // z.leve: { m, colisao, regs (quando à mostra) }. Só se baixa a das zonas no raio, primeiro as de perto e à frente
  // (com o quadro lento, só as de até PERTO; as outras esperam ele melhorar).
  // No toque elas contam no TETO, pelo que acrescentam aos genéricos que tiram do desenho (z.levePeso): ficam com o que sobra das completas,
  // e a RESERVA garante as mais próximas; a menos de COLADA (m) entram mesmo acima da conta.
  const RAIO_LEVE = toque ? 700 : 1800, PERTO = 400, COLADA = 300, FILA = 3, PRAZO = 15000;
  const cabeLeve = () => toque ? Math.max(RESERVA, teto() * FOLGA - lista.reduce((n, z) => n + (z.estado === 'dentro' || z.estado === 'montando' ? z.tri : 0), 0)) : Infinity;
  let baixando = 0, matParede = null, vez = Promise.resolve();      // vez: baixam até FILA ao mesmo tempo, mas só uma por vez gasta o quadro
  const intervalo = n => Math.min(60000, 2000 * 2 ** n) * (.8 + .4 * Math.random());      // ms até a próxima tentativa: 2, 4, 8 ... e daí uma por minuto, sem desistir
  // Baixa com prazo: servidor que aceita e não responde (ou para no meio) contava para sempre como um dos FILA e travava as outras leves.
  // O prazo vale até o último byte. AbortController com setTimeout em vez de AbortSignal.timeout: serve em qualquer Safari com módulos.
  const baixa = async (url, le) => { const c = new AbortController(), t = setTimeout(() => c.abort(new Error('sem resposta em 15 s')), PRAZO); try { return await le(await fetch(url, { signal: c.signal })); } catch (e) { throw c.signal.aborted ? new Error('sem resposta em 15 s') : e; } finally { clearTimeout(t); } };
  let acorda = () => {};      // a rede voltou: tenta já, sem esperar o minuto
  addEventListener('online', () => { for (const z of lista) { z.leveFalhas = 0; z.leveEm = 0; } acorda(); });
  (async () => {
    for (let n = 0; !indice; n++) {
      try { const j = await baixa('dados/leves/indice.json', r => { if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return r.json(); }); if (!j) return; const g = pesoGenerico(); lista.forEach((z, i) => { if (j[z.id]) z.levePeso = Math.max(0, j[z.id].t - (g[i] || 0)); }); indice = j; }
      catch (e) { console.warn('índice das zonas leves', e.message); await new Promise(r => { acorda = () => { n = -1; r(); }; setTimeout(r, intervalo(n)); }); }
    }
  })();
  async function carregaLeve(i) {
    const z = lista[i]; baixando++; z.pedida = true; let m = null, passaVez = () => {};
    try {
      const b = new Uint8Array(await baixa(`dados/leves/${z.id}.bin?f=2`, r => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })); { const antes = vez; vez = new Promise(r => { passaVez = () => { preparando = false; r(); }; }); await antes; } preparando = true; await folga();
      let t0 = performance.now(), pior = 0; const passo = async () => { pior = Math.max(pior, performance.now() - t0); await folga(); t0 = performance.now(); }, corre = async () => { if (performance.now() - t0 > fatiaLeve()) await passo(); };      // fatias de 4 ms, uma por quadro (aparelho lento: até 12% do quadro)
      const sobe = () => quadro < 60 ? passo() : corre();      // envio à placa: em aparelho rápido, sempre num quadro só dele
      const [cx, cz, y0, np, nv, ne, nf, nt] = new Int32Array(b.buffer, 0, 8); let o = 32;
      const u8 = n => b.subarray(o, o += n), i16 = n => { const a = new Int16Array(n), h = o, l = o + n; for (let k = 0, v = 0; k < n; k++) a[k] = v += b[h + k] << 8 | b[l + k]; o += n * 2; return a; };
      const num = u8(np), cor = [u8(np), u8(np), u8(np)], tipo = u8(np), X = i16(nv), Y = i16(nv), Z = i16(nv); await corre();
      let nj = 0, ni = 0; for (let k = 0; k < np; k++) { if (tipo[k] > 6) nj += num[k]; ni += (num[k] - 2) * 3; }
      const U = i16(nj), V = i16(nj), est = u8(ne * 8), F = Array.from({ length: 9 }, () => i16(nf)), tom = u8(nf), fE = u8(nf), fA = u8(nf), vao = u8(nf), colisaoB = b.subarray(o, o + nt); await corre();
      const n3 = [0, 0, 0], normal = (a, c, d, P) => { const ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, w = ux * vy - uy * vx, l = Math.hypot(x, y, w) || 1; n3[0] = x / l * 127; n3[1] = y / l * 127; n3[2] = w / l * 127; return l; };
      // mesmos formatos da completa: atributo de outro tipo faz a placa (ANGLE no Windows) recompilar cada programa no primeiro desenho
      const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), J = new Float32Array(nv * 2), I = new Uint16Array(ni);
      for (let k = 0, v = 0, j = 0, q = 0; k < np; k++) {
        const n = num[k], v0 = v; for (let e = 0; e < n; e++, v++) { P[v * 3] = X[v] * .05; P[v * 3 + 1] = Y[v] * .05; P[v * 3 + 2] = Z[v] * .05; C[v * 4] = cor[0][k]; C[v * 4 + 1] = cor[1][k]; C[v * 4 + 2] = cor[2][k]; C[v * 4 + 3] = tipo[k]; if (tipo[k] > 6) { J[v * 2] = U[j] / 256; J[v * 2 + 1] = V[j++] / 256; } if (e > 1) { I[q++] = v0; I[q++] = v - 1; I[q++] = v; } }
        for (let e = 2; e < n && normal(v0 * 3, (v0 + e - 1) * 3, (v0 + e) * 3, P) < .1; e++);      // a normal sai do primeiro triângulo que não seja fiapo
        for (let e = v0; e < v; e++) { N[e * 4] = n3[0]; N[e * 4 + 1] = n3[1]; N[e * 4 + 2] = n3[2]; }
        if (!(k & 255)) await corre();
      }
      const malha = (g, mat) => { const w = new THREE.Mesh(g, mat); g.computeBoundingSphere(); w.receiveShadow = true; w.castShadow = false; m.add(w); return w; }, atr = (a, n, norm) => new THREE.BufferAttribute(a, n, norm);
      m = new THREE.Group(); m.position.set(cx, y0, cz); let bytes = 0;
      {
        const g = new THREE.BufferGeometry(), mat = kit.material(); g.setAttribute('position', atr(P, 3)); g.setAttribute('normal', atr(N, 4, true)); g.setAttribute('aCor', atr(C, 4)); g.setAttribute('aJan', atr(J, 2)); g.setIndex(atr(I, 1)); bytes += nv * 28 + ni * 2;
        const T = new Uint8Array(256 * 8); for (let k = 0; k < ne; k++) for (let e = 0; e < 8; e++) T[(e > 3 ? 1024 : 0) + k * 4 + e % 4] = est[k * 8 + e]; const tx = new THREE.DataTexture(T, 256, 2); tx.needsUpdate = true; mat.userData.oc.uOc.value = tx; mat.userData.tabela = tx;
        malha(g, mat);
      }
      await corre();
      if (nf) {      // paredes de k.parede: o sombreador e o atlas da completa
        const g = new THREE.BufferGeometry(), P = new Float32Array(nf * 12), N = new Int8Array(nf * 16), UV = new Float32Array(nf * 8), A = new Uint8Array(nf * 16), I = new Uint32Array(nf * 6), [ax, az, bx, bz, zb, zt, nb, vb, vt] = F;
        for (let k = 0; k < nf; k++) {
          const p = k * 12, u = k * 8, c = k * 16, v = k * 4, u0 = vao[k], u1 = u0 + nb[k] / 64; P[p] = P[p + 9] = ax[k] * .05; P[p + 2] = P[p + 11] = az[k] * .05; P[p + 3] = P[p + 6] = bx[k] * .05; P[p + 5] = P[p + 8] = bz[k] * .05; P[p + 1] = P[p + 4] = zb[k] * .05; P[p + 7] = P[p + 10] = zt[k] * .05;
          normal(p, p + 3, p + 6, P); UV[u] = UV[u + 6] = u0; UV[u + 2] = UV[u + 4] = u1; UV[u + 1] = UV[u + 3] = vb[k] / 256; UV[u + 5] = UV[u + 7] = vt[k] / 256;
          // o chão de cada ponta, como na completa: janela no barranco, porta e embasamento saem iguais de longe e de perto
          const hf = (zt[k] - zb[k]) * 12.8 / (vt[k] - vb[k]), [sa, sb] = (fA[k] || fE[k] > 15) && nb[k] > 32 ? soloNaFace(chao, [cx + P[p], -cz - P[p + 2]], [cx + P[p + 3], -cz - P[p + 5]], n3[0] / 127, -n3[2] / 127, y0 + zb[k] * .05 - vb[k] / 256 * hf, hf) : [0, 0];
          for (let e = 0; e < 16; e += 4) { N[c + e] = n3[0]; N[c + e + 1] = n3[1]; N[c + e + 2] = n3[2]; N[c + e + 3] = e && e < 12 ? sb : sa; A[c + e + 1] = fE[k]; A[c + e + 2] = tom[k]; A[c + e + 3] = fA[k]; }
          I[k * 6] = I[k * 6 + 3] = v; I[k * 6 + 1] = v + 1; I[k * 6 + 2] = I[k * 6 + 4] = v + 2; I[k * 6 + 5] = v + 3; if (!(k & 255)) await corre();
        }
        g.setAttribute('position', atr(P, 3)); normalESolo(g, N); g.setAttribute('aUV', atr(UV, 2)); g.setAttribute('aInf', atr(A, 4)); g.setIndex(atr(I, 1)); bytes += nf * 136; malha(g, matParede ||= materialParede()); await corre();
      }
      m.updateMatrixWorld(true); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; for (const w of m.children) w.matrixAutoUpdate = w.matrixWorldAutoUpdate = false;
      const colisao = JSON.parse(new TextDecoder().decode(colisaoB)).map(([zt, zb, ...v]) => [Array.from({ length: v.length / 2 }, (_, k) => [v[2 * k] / 10, v[2 * k + 1] / 10]), zt / 10, zb === null ? undefined : zb / 10]); await sobe();
      // sobe para a placa de vídeo antes da troca, uma malha por quadro
      for (const w of m.children) { const e = new THREE.Mesh(w.geometry, liso); e.frustumCulled = false; aquecedor.add(e); render.setRenderTarget(alvo); render.render(aquecedor, olhoA); render.setRenderTarget(null); aquecedor.remove(e); await sobe(); }
      render.initTexture(m.children[0].material.userData.tabela); z.leveMs = +pior.toFixed(1);
      await render.compileAsync(m, cam, cena);
      z.leve = { m, colisao, regs: null, bytes }; z.leveFalhas = 0;
    } catch (e) { if (m) soltaLeve(m); z.leveFalhas = (z.leveFalhas || 0) + 1; z.leveEm = performance.now() + intervalo(z.leveFalhas - 1); console.warn(`zona leve ${z.id}: ${e.message} (falha ${z.leveFalhas})`); }
    passaVez(); z.pedida = false; baixando--;
  }
  function soltaLeve(m) { m.children.forEach((w, k) => { w.geometry.dispose(); if (!k) { w.material.userData.tabela.dispose(); w.material.dispose(); } }); }
  function mostraLeve(i) {
    const z = lista[i], L = z.leve; if (!L || L.regs) return false;
    const t0 = performance.now(); cena.add(L.m); L.regs = L.colisao.map(c => registra(...c)); montadas.add(i); generico(); z.versao++; mudou(); z.leveTroca = +(performance.now() - t0).toFixed(1); return true;
  }
  function escondeLeve(i) {      // tira a malha e a colisão dela; quem chama decide o que fica no lugar
    const L = lista[i].leve; if (!L?.regs) return false;
    cena.remove(L.m); retira(L.regs); L.regs = null; return true;
  }
  function olhaLeves(x, y, viagem, rumo = 0) {
    if (!indice) return;
    const perto = [], fx = -Math.sin(rumo), fy = Math.cos(rumo), agora = performance.now();
    lista.forEach((z, i) => {
      if (!indice[z.id]) return;
      const [d0, dx, dy] = alcance(z, x, y); let d = d0, fora = d0 < 30 ? 0 : (1 - (dx * fx + dy * fy) / (Math.hypot(dx, dy) || 1)) / 2; z.dLeve = d0;
      if (viagem) { const v = alcance(z, viagem.x, viagem.y)[0]; if (v < d) { d = v; fora = 0; } }
      if (d < RAIO_LEVE) perto.push([(d + 60) * (1 + fora) - (z.leve?.regs ? 100 : 0) - (d < COLADA ? 1e4 : 0), i]);      // quem já está à mostra só dá lugar a quem ganha com folga
      else if (z.leve && d > RAIO_LEVE + 500 && !z.leve.regs) { soltaLeve(z.leve.m); z.leve = null; }
    });
    perto.sort((a, b) => a[0] - b[0]);
    let soma = 0; const cabe = cabeLeve(), quer = new Set(), falta = [];
    for (const [, i] of perto) {
      const z = lista[i], t = z.levePeso; if (z.estado === 'dentro') continue;      // a completa está no lugar
      if (soma + t > cabe && z.dLeve > COLADA) continue;      // a menos de COLADA entra sempre: ali não pode ficar genérico
      soma += t; quer.add(i); if (!z.leve && !z.pedida && agora > (z.leveEm || 0) && (quadro < 60 || z.dLeve < PERTO || viagem)) falta.push(i);
    }
    lista.forEach((z, i) => { if (z.leve?.regs && !quer.has(i) && escondeLeve(i)) { if (z.estado !== 'dentro') { montadas.delete(i); generico(); z.versao++; mudou(); } } });
    let uma = false;
    for (const i of quer) { const z = lista[i]; if (!z.leve) continue; if (!z.leve.regs && !uma) uma = mostraLeve(i); const s = z.dLeve < 220; for (const w of z.leve.m.children) w.castShadow = s; }   // uma troca por vez
    for (const i of falta) { if (baixando >= FILA) break; carregaLeve(i); }
  }

  // o que o cocô grudou em parede ou telhado da zona some junto e volta com ela (continua guardado). Em fatias: a geometria solta ainda serve para o raio
  const noAlto = ([x0, y0, x1, y1]) => (marcas()?.lista || []).filter(([x, y, z]) => x >= x0 && x <= x1 && -z >= y0 && -z <= y1 && y - chao(x, -z) > .6);
  async function descola(z, grupo) {
    const fora = [], raio = new THREE.Raycaster(), de = new THREE.Vector3(), para = new THREE.Vector3(), v = z.versao; raio.far = .6;
    let t = performance.now();
    for (const q of noAlto(z.caixa)) {
      raio.set(de.set(q[0] + q[3] * .3, q[1] + q[4] * .3, q[2] + q[5] * .3), para.set(-q[3], -q[4], -q[5]).normalize()); if (raio.intersectObject(grupo, true).length) fora.push(q);
      if (performance.now() - t > 7) { await folga(); t = performance.now(); }
    }
    if (fora.length && z.versao === v && z.estado !== 'dentro') { marcas().esconde(fora); z.escondidas = fora; }
  }
  // marcas guardadas de outra visita em telhado ou parede de zona ainda não montada: escondidas até ela entrar (pelo contorno, sem a geometria)
  lista.forEach((z, i) => { z.versao = 0; const q = noAlto(z.caixa).filter(([x, , w, nx, , nz]) => cheioZona(i, x - nx * .3, -(w - nz * .3))); if (q.length) { marcas().esconde(q); z.escondidas = q; } });

  function solta(i, grupo = lista[i].grupo, sombras = lista[i].sombras) {
    const z = lista[i];
    cena.remove(grupo);
    if (z.estado === 'dentro') z.versao++;
    grupo?.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v?.isTexture && !v.userData.fixa) v.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    for (const rt of sombras || []) rt.dispose();
    if (z.regs) retira(z.regs);
    const era = z.estado; if (era === 'dentro') z.saiu = performance.now(); z.grupo = z.vida = z.miudos = z.regs = z.sombras = null; z.estado = 'fora';
    if (!z.leve?.regs) { montadas.delete(i); if (z.leve) mostraLeve(i); } generico(); mudou();      // volta a leve, nunca o genérico
    if (grupo && era === 'dentro') descola(z, grupo);
  }

  function ve(z) { for (const [g, b] of z.miudos) g.visible = b.distanceToPoint(cam.position) < MIUDO; }

  /** distância da zona ao ponto, pelo que ela tem de fato (casas de 60 m com construção), e a direção da mais próxima */
  function alcance(z, x, y) {
    const c = z.caixa; let m = Math.hypot(Math.max(c[0] - x, 0, x - c[2]), Math.max(c[1] - y, 0, y - c[3])), dx = 0, dy = 0;
    if (m > 1500 || !z.celulas.size) return [m, (c[0] + c[2]) / 2 - x, (c[1] + c[3]) / 2 - y];
    m = 1e9; for (const [a, b] of z.celulas.values()) { const d = Math.hypot(Math.max(Math.abs(a - x) - 30, 0), Math.max(Math.abs(b - y) - 30, 0)); if (d < m) { m = d; dx = a - x; dy = b - y; } }
    return [m, dx, dy];
  }

  /** o que a zona tem no quadro de uma câmera em (x, y), h metros acima do chão, olhando no rumo: distância do mais perto e quanto ocupa */
  function vista(z, x, y, h, rumo, meio, inc) {
    const c = z.caixa; let perto = 1e9, peso = 0;
    if (Math.hypot(Math.max(c[0] - x, 0, x - c[2]), Math.max(c[1] - y, 0, y - c[3])) > 400) return [perto, peso];
    const fx = -Math.sin(rumo), fy = Math.cos(rumo);
    for (const [a, b] of z.celulas.values()) {
      const dx = a - x, dy = b - y, r = Math.hypot(dx, dy), d = Math.hypot(Math.max(Math.abs(dx) - 30, 0), Math.max(Math.abs(dy) - 30, 0), h);
      if (d > 300 || r > 30 && Math.acos(Math.max(-1, Math.min(1, (dx * fx + dy * fy) / r))) - Math.asin(30 / r) > meio) continue;
      // no quadro também na vertical: o que está logo abaixo de uma câmera alta não aparece
      if (Math.abs(Math.atan2(6 - h, Math.max(r, 1)) - inc) - Math.atan(30 / Math.hypot(r, h - 6, 1)) > cam.fov * Math.PI / 360 + .03) continue;
      perto = Math.min(perto, d); peso += 100 / (d + 50);
    }
    return [perto, peso];
  }

  /** computador: sem orçamento; monta o mais perto (primeiro o do ponto para onde o atalho olha) e solta só longe */
  function olhaLivre(x, y, h, viagem) {
    if (viagem?.alvo) foco = viagem.alvo;
    if (foco && !viagem && Math.hypot(foco.x - x, foco.y - y) > 400) foco = null;
    let melhor = -1, chave = 1e18, pede = false;
    for (let i = 0; i < lista.length; i++) {
      const z = lista[i], aqui = dist(z, x, y, h); let d = aqui, noFoco = 1e9;
      if (viagem) d = Math.min(d, dist(z, viagem.x, viagem.y, Math.max(0, viagem.z - chao(viagem.x, viagem.y))));
      if (foco) { noFoco = dist(z, foco.x, foco.y, 0); d = Math.min(d, noFoco); }
      if (z.estado === 'dentro') { if (d > SOLTA) solta(i); continue; }
      if (z.estado === 'falhou' || d >= CARGA) continue;
      const perto = noFoco < 30 || d < 200; pede ||= perto;
      if (z.estado === 'montando') continue;
      const c = noFoco < 30 ? noFoco * 1e4 + (z.caixa[2] - z.caixa[0]) * (z.caixa[3] - z.caixa[1]) / 1e4 : 1e9 + (viagem ? d : aqui);
      if (c < chave) { chave = c; melhor = i; }
    }
    urgente = pede;   // se há zona urgente na fila, a que está montando também se apressa
    if (melhor >= 0 && !ocupado) monta(melhor);
  }

  /** toque, a cada 0,2 s e no clique de um atalho: escolhe quais zonas cabem no orçamento e monta a próxima, uma por vez.
   *  Primeiro a principal do destino; depois o primeiro plano (no quadro, a menos de 150 m), que pode estourar o teto até o limite duro;
   *  depois o que já está montado e à vista; por fim as demais, pela distância e pelo rumo. */
  function olhaToque(x, y, h, viagem, rumo = 0, inc = -.36) {
    if (viagem?.alvo) foco = viagem.alvo;
    if (foco && !viagem && Math.hypot(foco.x - x, foco.y - y) > 400) foco = null;
    if (!foco) { principal = null; fundo.clear(); }
    const meio = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + .05;
    if (viagem) {      // destino: a zona que mais ocupa o quadro da chegada (a que contém o alvo sai na frente)
      const hd = Math.max(0, viagem.z - chao(viagem.x, viagem.y)); principal = null; fundo = new Set(); let m = 0;
      for (let i = 0; i < lista.length; i++) {
        const z = lista[i]; if (z.estado === 'falhou') continue;
        const [perto, peso] = vista(z, viagem.x, viagem.y, hd, viagem.r, meio, viagem.tl), p = peso + (foco && alcance(z, foco.x, foco.y)[0] < 1 ? 1.5 : 0);
        if (perto < 150) fundo.add(i); if (p > m) { m = p; principal = i; }
      }
    }
    alvoId = principal === null ? null : lista[principal].id;
    if (viagem && viagem.alvo !== destinoAnt) { destinoAnt = viagem.alvo; atalhoEm = performance.now(); lista.forEach((z, i) => { if (i !== principal && !fundo.has(i)) z.desde = 0; }); }      // atalho novo: o que ficou para trás já pode sair
    const fx = -Math.sin(rumo), fy = Math.cos(rumo), agora = performance.now(), cand = [];
    for (let i = 0; i < lista.length; i++) {
      const z = lista[i]; if (z.estado === 'falhou') continue;
      const [d2, dx, dy] = alcance(z, x, y), d = Math.hypot(d2, h * .6), dentro = z.estado === 'dentro';
      if (dentro && d > SOLTA && i !== principal) { solta(i); continue; }
      const fora = d2 < 30 ? 0 : (1 - (dx * fx + dy * fy) / (Math.hypot(dx, dy) || 1)) / 2;   // 0 à frente, 1 às costas
      // no quadro, ou prestes a entrar (cone alargado: dá tempo de montar antes de o giro mostrar)
      const aqui = viagem ? 1e9 : vista(z, x, y, h, rumo, meio + .5, inc)[0]; if (!viagem && vista(z, x, y, h, rumo, meio, inc)[0] < 250) z.visto = agora;
      const classe = i === principal ? 0 : viagem ? (fundo.has(i) ? 1 : 2) : aqui < 200 ? 1 : dentro && agora - z.visto < RECENTE ? 1.5 : 2;   // 1.5: esteve à vista há pouco, não dá lugar
      // entra mais longe a zona grande; de cima do mato se vê menos, e o que não está no rumo espera chegar perto
      const entra = CARGA * Math.min(1.15, Math.max(.7, Math.sqrt(z.tri / 1e5))) / (1 + Math.max(0, h - 120) / 300) * (1 - .4 * fora);
      if (classe === 2 && !dentro && z.estado !== 'montando' && (viagem || d >= entra || agora - (z.saiu ?? -1e9) < VOLTA)) continue;   // em viagem só o destino começa
      cand.push({ i, z, d, classe, p: (d + 20) * (1 + 1.2 * fora) * (dentro || z.estado === 'montando' ? .6 : 1) });
    }
    cand.sort((a, b) => a.classe - b.classe || a.p - b.p);
    const limite = c => c.classe < 2 ? teto() * DURO : teto() * FOLGA - (indice ? RESERVA : 0);      // fora do primeiro plano, a parte das leves já sai da conta
    let soma = 0, montado = 0; const quer = new Set();
    for (const c of cand) { if (c.z.tri < MIUDA) { quer.add(c.i); continue; } if (c.z.estado === 'dentro') montado += c.z.tri; if (soma && c.classe > 0 && soma + c.z.tri > limite(c)) continue; soma += c.z.tri; quer.add(c.i); }
    essenciais = cand.filter(c => quer.has(c.i) && (c.classe === 0 || viagem && c.classe === 1)).map(c => c.z);
    const falta = cand.filter(c => quer.has(c.i) && c.z.estado !== 'dentro' && c.z.estado !== 'montando');
    urgente = !!falta[0] && (falta[0].classe < 2 || falta[0].d < 200);
    if (ocupado) return;
    for (const c of falta) {
      const destino = c.classe === 0 || viagem && c.classe === 1, sobra = c.z.tri < MIUDA ? 0 : montado + c.z.tri - limite(c);
      if (sobra <= 0) return monta(c.i);
      // abre espaço: só quem ficou fora da lista; fora o destino, ninguém tira zona nova, à vista e perto, nem troca por ganho pequeno
      const podem = cand.filter(o => o.z.estado === 'dentro' && !quer.has(o.i) && (destino || agora - o.z.desde > MINIMO && o.classe === 2 && (c.classe < 2 || c.p < o.p * .6))).sort((a, b) => b.p - a.p);
      if (podem.reduce((n, o) => n + o.z.tri, 0) >= sobra) return solta(podem[0].i);
      if (c.classe === 0) return podem.length ? solta(podem[0].i) : monta(c.i);      // o principal do destino entra de qualquer jeito
    }
    // acima do teto sem primeiro plano que justifique (teto encolheu, ou sobrou de antes): solta o que está fora da lista e fora da vista
    if (montado > teto() * FOLGA) { const o = cand.filter(o => o.z.estado === 'dentro' && !quer.has(o.i) && o.classe === 2 && agora - o.z.desde > MINIMO).pop(); if (o) solta(o.i); }
  }
  const olhaCheias = toque ? olhaToque : olhaLivre, olha = (x, y, h, viagem, rumo, inc) => { olhaCheias(x, y, h, viagem, rumo, inc); olhaLeves(x, y, viagem, rumo); };

  return {
    lista, olha, destino: () => alvoId, falta: () => essenciais.some(z => z.estado !== 'dentro' && z.estado !== 'falhou'), orcamento: () => ({ teto: teto(), degrau, montado: lista.reduce((n, z) => n + (z.estado === 'dentro' ? z.tri : 0), 0), leves: lista.reduce((n, z) => n + (z.leve?.regs ? z.levePeso : 0), 0), quadro }), monta: i => ocupado ? null : monta(i), solta, ocupada: () => ocupado?.id ?? null,
    passo(dt, x, y) { const t = performance.now(); quadro += (Math.min(150, t - antes) - quadro) * .15; antes = t; ajusta(dt); const agora = (tMiudo += dt) > .2; if (agora) tMiudo = 0; for (const z of lista) if (z.estado === 'dentro') { z.vida?.passo?.(dt, x, y); if (agora) ve(z); } },
  };
}
