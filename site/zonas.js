// Carregador de zonas por proximidade: o código e a geometria de cada zona detalhada (bairros.js) só entram quando a câmera chega perto
// e são soltos longe. Enquanto isso valem os prédios genéricos. A montagem é fatiada entre quadros e a troca é de uma vez só.
import * as THREE from './vendor/three.min.js';
import { MODULOS, telas } from './bairros.js';

export function criaZonas({ lista, cena, cam, render, chao, remendo, kit, registra, retira, topoPredio, montadas, generico, mudou, marcas, toque }) {
  const CARGA = toque ? 400 : 600, SOLTA = 1100, MIUDO = toque ? 150 : 250, FATIA = 7;   // metros; milissegundos
  let ocupado = null, tMiudo = 0;
  const alvo = new THREE.WebGLRenderTarget(1, 1), aquecedor = new THREE.Scene(), olhoA = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), liso = new THREE.MeshBasicMaterial(), p = new THREE.Vector3();
  const folga = () => new Promise(r => { let feito = false; const vai = () => { if (!feito) { feito = true; r(); } }; requestAnimationFrame(() => setTimeout(vai, 0)); setTimeout(vai, 100); });   // um quadro desenhado entre uma fatia e outra
  const dist = (z, x, y, h) => Math.hypot(Math.max(z.caixa[0] - x, 0, x - z.caixa[2]), Math.max(z.caixa[1] - y, 0, y - z.caixa[3]), h * .6);

  /** roda uma função ou um gerador em fatias; `dentro` envolve cada passo */
  async function fatiado(z, faz, dentro = f => f()) {
    let t = performance.now(), r = dentro(faz);
    if (typeof r?.next !== 'function') return r;
    for (;;) {
      const antes = performance.now(), v = dentro(() => r.next()), agora = performance.now(); z.pior = Math.max(z.pior, agora - antes);
      if (v.done) return v.value;
      if (agora - t > FATIA) { await folga(); t = performance.now(); }
    }
  }

  async function monta(i) {
    const z = lista[i], [nome, importa] = MODULOS[z.m], t0 = performance.now(); ocupado = z; z.estado = 'montando'; z.pior = 0;
    const grupo = new THREE.Group(), regs = [], sombras = [];
    try {
      const mod = await importa(), guarda = (r, zt, zb) => { if (zt > -1e8) regs.push([r, zt, zb]); }, k = kit(grupo, guarda);
      z.sombras = k.sombras;
      await folga(); await fatiado(z, () => mod['monta' + nome]({ chao, so: z.so })(k));
      await folga();
      // vida consulta a colisão (pessoas desviam dos prédios): por um instante vale o mundo como ficará com a zona dentro
      const comColisao = f => { const vivos = regs.map(g => registra(...g)); montadas.add(i); generico(); try { return f(); } finally { montadas.delete(i); generico(); retira(vivos); } };
      z.vida = await fatiado(z, () => mod['vida' + nome]({ cena: grupo, chao, remendo, registra: guarda, topoPredio, toque, so: z.so }), comColisao);
      // placa de vídeo: malhas e texturas sobem aos poucos e os programas compilam sem travar
      const malhas = []; grupo.traverse(m => { if (m.isMesh) malhas.push(m); });
      let t = performance.now();
      for (const m of malhas) {
        for (const v of Object.values(m.material)) if (v?.isTexture) { render.initTexture(v); if (performance.now() - t > FATIA) { await folga(); t = performance.now(); } }   // textura grande e malha em quadros separados
        const e = new THREE.Mesh(m.geometry, liso); e.frustumCulled = false; aquecedor.add(e); render.setRenderTarget(alvo); render.render(aquecedor, olhoA); render.setRenderTarget(null); aquecedor.remove(e);
        if (performance.now() - t > FATIA) { await folga(); t = performance.now(); }
      }
      await folga(); await render.compileAsync(grupo, cam, cena);
      // o que é miúdo vai para um grupo à parte, visível só de perto
      grupo.updateMatrixWorld(true); const miudos = [];
      for (const m of malhas) if (m.userData.miudo) { const g = new THREE.Group(), b = new THREE.Box3(); if (m.isInstancedMesh) { m.computeBoundingBox(); b.copy(m.boundingBox); } else { m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox); } g.add(m); grupo.add(g); miudos.push([g, b]); }
      // tapete das ruas: a pintura da zona vai por cima, uma vez só (fica mesmo depois de solta)
      if (!z.pintada) { for (const [g, n] of telas) if (z.pinta.includes(n)) { await folga(); g.save(); mod['pinta' + nome](g, n); g.restore(); g.canvas.tx.needsUpdate = true; render.initTexture(g.canvas.tx); } z.pintada = true; }
      await folga();
      // a troca
      z.grupo = grupo; z.miudos = miudos; z.regs = regs.map(g => registra(...g)); montadas.add(i); generico(); ve(z); cena.add(grupo); mudou(); z.estado = 'dentro';
    } catch (e) { console.error('zona ' + z.id, e); solta(i, grupo, z.sombras); z.estado = 'falhou'; setTimeout(() => { z.estado = 'fora'; }, 20000); }   // rede caiu no meio: tenta de novo depois
    z.ms = Math.round(performance.now() - t0); ocupado = null;
  }

  // o que o cocô grudou em parede ou telhado da zona sai junto (em fatias: a geometria solta ainda serve para o raio)
  async function descola(grupo, [x0, y0, x1, y1]) {
    const M = marcas(), perto = (M?.lista || []).filter(([x, y, z]) => x >= x0 && x <= x1 && -z >= y0 && -z <= y1 && y - chao(x, -z) > .6), fora = new Set(), raio = new THREE.Raycaster(), de = new THREE.Vector3(), para = new THREE.Vector3(); raio.far = .6;
    let t = performance.now();
    for (const q of perto) {
      raio.set(de.set(q[0] + q[3] * .3, q[1] + q[4] * .3, q[2] + q[5] * .3), para.set(-q[3], -q[4], -q[5]).normalize()); if (raio.intersectObject(grupo, true).length) fora.add(q);
      if (performance.now() - t > FATIA) { await folga(); t = performance.now(); }
    }
    if (fora.size) M.tira(fora);
  }

  function solta(i, grupo = lista[i].grupo, sombras = lista[i].sombras) {
    const z = lista[i];
    cena.remove(grupo);
    if (grupo) descola(grupo, z.caixa);
    grupo?.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v?.isTexture && !v.userData.fixa) v.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    for (const rt of sombras || []) rt.dispose();
    if (z.regs) retira(z.regs);
    montadas.delete(i); generico(); mudou(); z.grupo = z.vida = z.miudos = z.regs = z.sombras = null; z.estado = 'fora';
  }

  function ve(z) { for (const [g, b] of z.miudos) g.visible = b.distanceToPoint(cam.position) < MIUDO; }

  /** a cada 0,2 s: solta o que ficou longe e monta o mais perto, um por vez; numa viagem vale também o destino */
  function olha(x, y, h, viagem) {
    let melhor = -1, dm = CARGA;
    for (let i = 0; i < lista.length; i++) {
      const z = lista[i]; let d = dist(z, x, y, h);
      if (viagem) d = Math.min(d, dist(z, viagem.x, viagem.y, Math.max(0, viagem.z - chao(viagem.x, viagem.y))));
      if (z.estado === 'dentro' && d > SOLTA) solta(i);
      else if ((!z.estado || z.estado === 'fora') && d < dm) { dm = d; melhor = i; }
    }
    if (melhor >= 0 && !ocupado) monta(melhor);
  }

  return {
    lista, olha, monta: i => ocupado ? null : monta(i), solta, ocupada: () => ocupado?.id ?? null,
    passo(dt, x, y) { const agora = (tMiudo += dt) > .2; if (agora) tMiudo = 0; for (const z of lista) if (z.estado === 'dentro') { z.vida?.passo?.(dt, x, y); if (agora) ve(z); } },
  };
}
