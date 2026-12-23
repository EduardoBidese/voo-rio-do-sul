// Carregador de zonas por proximidade: o código e a geometria de cada zona detalhada (bairros.js) só entram quando a câmera chega perto
// e são soltos longe. Enquanto isso valem os prédios genéricos. A montagem é fatiada entre quadros e a troca é de uma vez só.
import * as THREE from './vendor/three.min.js';
import { MODULOS, telas, cheioZona } from './bairros.js';

export function criaZonas({ lista, cena, cam, render, chao, remendo, kit, registra, retira, topoPredio, montadas, generico, mudou, marcas, confere, toque }) {
  const CARGA = toque ? 400 : 600, SOLTA = 1100, MIUDO = toque ? 200 : 250;   // metros
  let ocupado = null, tMiudo = 0, quadro = 16, antes = performance.now(), urgente = false, foco = null;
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
      const comColisao = f => { const vivos = regs.map(g => registra(...g)); montadas.add(i); generico(); try { return f(); } finally { montadas.delete(i); generico(); retira(vivos); } };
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
      z.grupo = grupo; z.miudos = miudos; z.regs = regs.map(g => registra(...g)); montadas.add(i); generico(); ve(z); cena.add(grupo); mudou(); z.estado = 'dentro'; z.versao++; if (z.escondidas) { marcas().mostra(z.escondidas); z.escondidas = null; }
    } catch (e) { console.error('zona ' + z.id, e); solta(i, grupo, z.sombras); z.estado = 'falhou'; setTimeout(() => { z.estado = 'fora'; }, 20000); }   // rede caiu no meio: tenta de novo depois
    z.ms = Math.round(performance.now() - t0); ocupado = null;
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
    montadas.delete(i); generico(); mudou(); const era = z.estado; z.grupo = z.vida = z.miudos = z.regs = z.sombras = null; z.estado = 'fora';
    if (grupo && era === 'dentro') descola(z, grupo);
  }

  function ve(z) { for (const [g, b] of z.miudos) g.visible = b.distanceToPoint(cam.position) < MIUDO; }

  /** a cada 0,2 s (e no clique de um atalho): solta o que ficou longe e monta o próximo, um por vez.
   *  Primeiro o que está no ponto para onde o atalho olha (no empate, a zona menor); depois o mais perto da câmera. */
  function olha(x, y, h, viagem) {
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

  return {
    lista, olha, monta: i => ocupado ? null : monta(i), solta, ocupada: () => ocupado?.id ?? null,
    passo(dt, x, y) { const t = performance.now(); quadro += (Math.min(150, t - antes) - quadro) * .15; antes = t; const agora = (tMiudo += dt) > .2; if (agora) tMiudo = 0; for (const z of lista) if (z.estado === 'dentro') { z.vida?.passo?.(dt, x, y); if (agora) ve(z); } },
  };
}
