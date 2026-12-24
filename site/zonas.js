// Carregador de zonas por proximidade: o código e a geometria de cada zona detalhada (bairros.js) só entram quando a câmera chega perto
// e são soltos longe. Enquanto isso valem os prédios genéricos. A montagem é fatiada entre quadros e a troca é de uma vez só.
import * as THREE from './vendor/three.min.js';
import { MODULOS, telas, cheioZona } from './bairros.js';

export function criaZonas({ lista, cena, cam, render, chao, remendo, kit, registra, retira, topoPredio, montadas, generico, mudou, marcas, confere, resolucao, toque }) {
  const CARGA = toque ? 400 : 600, SOLTA = 1100, MIUDO = toque ? 200 : 250;   // metros
  let ocupado = null, tMiudo = 0, quadro = 16, antes = performance.now(), urgente = false, foco = null;
  // orçamento de detalhe, só no toque: triângulos de zona montados ao mesmo tempo (os do arquivo; a sombra desenha parte deles de novo).
  // Encolhe um degrau se a resolução automática ficar no piso com quadro lento, e volta quando sobra folga.
  const TETO = toque ? 210e3 : Infinity, DEGRAUS = [1, .8];
  const FOLGA = 1.15, DURO = 1.6;            // tolerância para não ficar de fora por pouco; limite do que está em primeiro plano
  const MIUDA = 12e3;                        // zona pequena assim (um posto) não disputa o orçamento: tirá-la e pô-la de volta só faz piscar
  const MINIMO = 30000, VOLTA = 20000, RECENTE = 12000;      // ms: quanto uma zona fica antes de dar lugar a outra, e quanto espera para voltar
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

  // cada quadro cede à zona uma parte do seu tempo (aparelho lento: fatia maior); mais ainda quando ela está perto ou é o destino
  const orcamento = () => urgente ? Math.min(60, Math.max(14, quadro * .65)) : Math.min(30, Math.max(7, quadro * .35));
  let inicio = 0;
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
      // vida consulta a colisão (pessoas desviam dos prédios): por um instante vale o mundo como ficará com a zona dentro
      const comColisao = f => { const vivos = regs.map(g => registra(...g)), leve = montadas.has(i); montadas.add(i); generico(); try { return f(); } finally { if (!leve) montadas.delete(i); generico(); retira(vivos); } };
      z.vida = await fatiado(z, () => mod['vida' + nome]({ cena: grupo, chao, remendo, registra: guarda, topoPredio, toque, so: z.so }), comColisao);
      // placa de vídeo: malhas e texturas sobem aos poucos e os programas compilam sem travar
      const malhas = []; grupo.traverse(m => { if (m.isMesh) malhas.push(m); });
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
  // O que se vê de longe de cada zona (_scripts/leves.mjs): paredes, telhados e volumes na cor certa, uma malha, sem textura.
  // Enquanto a completa não está montada ela fica no lugar dos prédios genéricos; a troca para a completa só acrescenta detalhe.
  // z.leve: { m, colisao, regs (quando à mostra) }. Só se baixa a das zonas no raio; no toque há um teto somado de triângulos.
  const RAIO_LEVE = toque ? 700 : 1800, TETO_LEVE = toque ? 125e3 : Infinity;
  let indice = null, baixando = false, matLeve = null;
  fetch('dados/leves/indice.json').then(r => r.ok ? r.json() : {}).then(j => { indice = j; }).catch(e => { console.warn('índice das zonas leves', e.message); indice = {}; });
  async function carregaLeve(i) {
    const z = lista[i]; baixando = true;
    try {
      const r = await fetch(`dados/leves/${z.id}.bin`); if (!r.ok) throw new Error(r.status);
      const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); await folga();
      let t0 = performance.now(), pior = 0; const passo = async () => { pior = Math.max(pior, performance.now() - t0); await folga(); t0 = performance.now(); };      // cada etapa num quadro
      const [cx, cz, y0, nv, ni, nt] = new Int32Array(b, 0, 6), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b.slice(24, 24 + nv * 6)), 3)); g.setAttribute('aCor', new THREE.BufferAttribute(new Uint8Array(b.slice(24 + nv * 6, 24 + nv * 10)), 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(24 + nv * 10, 24 + nv * 10 + ni * 2)), 1));
      await passo();
      const P = g.attributes.position.array, I = g.index.array, N = new Int8Array(nv * 4);      // normal da face (cada vértice é de uma face só)
      for (let k = 0; k < ni; k += 3) {
        if (k && k % 12000 === 0) await passo();
        const a = I[k] * 3, c = I[k + 1] * 3, d = I[k + 2] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (!l) continue;
        for (let j = k; j < k + 3; j++) N.set([nx / l * 127, ny / l * 127, nz / l * 127], I[j] * 4);
      }
      g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); await passo(); g.computeBoundingSphere(); await passo();
      const m = new THREE.Mesh(g, matLeve ||= kit.material()); m.position.set(cx, y0, cz); m.scale.setScalar(.05); m.updateMatrix(); m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false;
      const colisao = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 24 + nv * 10 + ni * 2, nt))).map(([zt, zb, ...v]) => [Array.from({ length: v.length / 2 }, (_, k) => [v[2 * k] / 10, v[2 * k + 1] / 10]), zt / 10, zb === null ? undefined : zb / 10]);
      z.leveMs = +Math.max(pior, performance.now() - t0).toFixed(1);
      await render.compileAsync(m, cam, cena);
      z.leve = { m, colisao, regs: null, bytes: nv * 14 + ni * 2 };
    } catch (e) { console.warn('zona leve ' + z.id, e.message); z.semLeve = true; }
    baixando = false;
  }
  function mostraLeve(i) {
    const z = lista[i], L = z.leve; if (!L || L.regs) return false;
    const t0 = performance.now(); cena.add(L.m); L.regs = L.colisao.map(c => registra(...c)); montadas.add(i); generico(); z.versao++; mudou(); z.leveTroca = +(performance.now() - t0).toFixed(1); return true;
  }
  function escondeLeve(i) {      // tira a malha e a colisão dela; quem chama decide o que fica no lugar
    const L = lista[i].leve; if (!L?.regs) return false;
    cena.remove(L.m); retira(L.regs); L.regs = null; return true;
  }
  function olhaLeves(x, y, viagem) {
    if (!indice) return;
    const perto = [];
    lista.forEach((z, i) => {
      if (!indice[z.id] || z.semLeve) return;
      let d = alcance(z, x, y)[0]; if (viagem) d = Math.min(d, alcance(z, viagem.x, viagem.y)[0]);
      if (z.leve?.regs) d -= 100;      // quem já está à mostra só dá lugar a quem está bem mais perto
      if (d < RAIO_LEVE) perto.push([d, i]); else if (z.leve && d > RAIO_LEVE + 500 && !z.leve.regs) { z.leve.m.geometry.dispose(); z.leve = null; }
    });
    perto.sort((a, b) => a[0] - b[0]);
    let soma = 0, falta = -1; const quer = new Set();
    for (const [, i] of perto) {
      const z = lista[i]; if (z.estado === 'dentro') continue;      // a completa está no lugar
      if (soma + indice[z.id].t > TETO_LEVE) continue;
      soma += indice[z.id].t; quer.add(i); if (!z.leve && falta < 0) falta = i;
    }
    lista.forEach((z, i) => { if (z.leve?.regs && !quer.has(i) && escondeLeve(i)) { if (z.estado !== 'dentro') { montadas.delete(i); generico(); z.versao++; mudou(); } } });
    let uma = false;
    for (const i of quer) { const z = lista[i]; if (!z.leve) continue; if (!z.leve.regs && !uma) uma = mostraLeve(i); z.leve.m.castShadow = alcance(z, x, y)[0] < 220; }   // uma troca por vez
    if (falta >= 0 && !baixando) carregaLeve(falta);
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
    const limite = c => teto() * (c.classe < 2 ? DURO : FOLGA);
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
  const olhaCheias = toque ? olhaToque : olhaLivre, olha = (x, y, h, viagem, rumo, inc) => { olhaCheias(x, y, h, viagem, rumo, inc); olhaLeves(x, y, viagem); };

  return {
    lista, olha, destino: () => alvoId, falta: () => essenciais.some(z => z.estado !== 'dentro' && z.estado !== 'falhou'), orcamento: () => ({ teto: teto(), degrau, montado: lista.reduce((n, z) => n + (z.estado === 'dentro' ? z.tri : 0), 0), leves: lista.reduce((n, z) => n + (z.leve?.regs ? indice[z.id].t : 0), 0), quadro }), monta: i => ocupado ? null : monta(i), solta, ocupada: () => ocupado?.id ?? null,
    passo(dt, x, y) { const t = performance.now(); quadro += (Math.min(150, t - antes) - quadro) * .15; antes = t; ajusta(dt); const agora = (tMiudo += dt) > .2; if (agora) tMiudo = 0; for (const z of lista) if (z.estado === 'dentro') { z.vida?.passo?.(dt, x, y); if (agora) ve(z); } },
  };
}
