// Malha da cidade inteira: asfalto, calçada, faixas, placas de esquina e sinalização, montados por blocos de 400 m perto da câmera.
// Dados em dados/malha/ (passo `malha` do _scripts/exportar.py, a partir do OpenStreetMap). Semáforos, placas de pare, faixas, lombadas e pontos de
// ônibus seguem os nós do OSM (correções conferidas no satélite em _scripts/ruas_correcoes.json); a posição exata na calçada, o desenho, os postes, os carros e as faixas extras nas avenidas são ilustrativos.
// Dentro das áreas de dados/vias.json o `montaRuas` (centro.js) já pinta asfalto e põe carros e postes: aqui só entra o que falta lá.
import * as THREE from './vendor/three.min.js';
import { Obra, VIDRO, METAL } from './marcos.js';
import { naFila, livreTunel } from './tunel.js';
import { livreParque } from './parque.js';
import { naSede } from './sede.js';
import { dadosBR, beiraBR, zebraBR, obrasBR, atlasBR, foraBR, FAIXA } from './br.js';
import { semCarro, cheioBairros, zonaMontada, zonaMontadaEm, versaoZonas, zonaEntrando } from './bairros.js';

const TIPOS = ['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'pedestrian', 'track', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'];
const MARGEM = 6, RAD = Math.PI / 180;
// o que as áreas feitas à mão já têm (quadras.js e calcadao.js); o de america.js vem no índice. Só vale com a zona montada: solta, a malha põe o dela
const JA = {
  placas: [[713.7, -942.9], [729.7, -922.9], [729, -961], [758.5, -983], [735.9, -1006.7], [668.5, -1066.5], [771, -1000], [664.7, -801.7], [655, -817]],
  calcadao: [[564, -1029.6], [567.2, -1021.8], [575.6, -1010.6], [568, -1119]],
  semaforos: [[714.5, -942.5], [728.3, -923.6], [760.5, -983], [770, -1001.5], [737.5, -1003]],
  onibus: [[795, -890.4], [777, -914.6], [684.5, -879], [890.5, -911.6]],
  faixas: [[750, -919.3], [674.6, -840], [700, -789.6]],
};
const perto = (l, x, y, r) => l.some(([a, b]) => (x - a) ** 2 + (y - b) ** 2 < r * r);
const reservado = (x, y, r = 5.5) => naSede(x, y) || livreTunel(x, y) || livreParque(x, y) || x > -480 && x < 100 && y > -380 && y < 150 && naFila(x, y, r);    // as filas só passam dentro dessa caixa

export function criaMalha({ cena, chao, remendo, topoPredio, registra, aniso, toque, vias }) {
  const Q = toque ? { entra: 420, sai: 650, max: 7, tex: 512, atlas: 512, some: [290, 400], obj: 220, placa: 140, carro: 160, maxCarros: 130, maxPostes: 170, densidade: .6 }
    : { entra: 600, sai: 900, max: 10, tex: 768, atlas: 768, some: [430, 580], obj: 300, placa: 190, carro: 220, maxCarros: 210, maxPostes: 260, densidade: 1 };
  const areas = Object.entries(vias).filter(([, a]) => a.v.length).map(([nome, a]) => ({ nome, x: a.c[0], y: a.c[1], m: a.c[2] }));
  const emArea = (x, y, f = 1) => areas.find(a => Math.abs(x - a.x) < a.m * f && Math.abs(y - a.y) < a.m * f);
  const vivos = new Map(), cache = new Map(), abrigos = new Map();
  const telas = [], fila = [];
  let tela = null;                  // um canvas só para o chão: os pontos são copiados para a textura na própria montagem
  let marco = 0, indice = null, pedindo = false, ant = null, vx = 0, vy = 0, espera = 0, solto = null, lado = 400, baixando = 0, montando = null, relogio = 1, mudou = false, assinatura = '';

  // salto (atalho): o chão do destino, sob o drone e à frente da câmera, passa na frente de todo o resto
  const CHAO = 'chao';            // a montagem para aqui: o que fica em pé vem depois do chão de todos
  let alvo = null;                // { x, y, r, t, blocos } do clique até a câmera sair do destino
  /** blocos do destino: o de baixo e os que o leque à frente (300 m, ±35°) alcança, do mais perto ao mais longe */
  function blocosDoAlvo() {
    const o = new Set(), fx = -Math.sin(alvo.r), fy = Math.cos(alvo.r);
    for (let r = 0; r <= 300; r += 25) for (let g = -.61; g <= .62; g += .0871) { const c = Math.cos(g), n = Math.sin(g), k = Math.floor((alvo.x + (fx * c + fy * n) * r) / lado) + '_' + Math.floor((alvo.y + (fy * c - fx * n) * r) / lado); if (indice.tem.has(k)) o.add(k); }
    return [...o];
  }
  const semChao = c => { const B = vivos.get(c); return !B || !B.temChao || !!B.chao && fila.includes(B.chao); };

  // ---------- materiais (um por bloco, reaproveitados: o programa não é recompilado) ----------
  const vazia = new THREE.DataTexture(new Uint8Array(4), 1, 1); vazia.needsUpdate = true;
  const tapetes = [], letreiros = [];
  function matTapete() {
    if (tapetes.length) return tapetes.pop();
    const u = { uP: { value: vazia }, uA: { value: new THREE.Vector3(0, 0, 1) } };
    const m = remendo(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), 'malha-chao', u, {
      vCab: 'attribute float aM; flat varying float vM;', vPos: 'vM = aM;',
      fCab: 'uniform sampler2D uP; uniform vec3 uA; flat varying float vM;',
      // textura de dois canais: R = asfalto, G = calçada; o limiar em .5 deixa a borda nítida. Terra e pedra são geometria (vM 4 e 5), e o asfalto por cima da pedra nos encontros também (6).
      fCor: `
        float dC = distance(vWP, cameraPosition), some = 1. - smoothstep(${Q.some[0]}., ${Q.some[1]}., dC), pt = 1. - smoothstep(20., 140., dC); if (some <= 0.) discard;
        vec3 cor; float alfa = 1.;
        if (vM < .5) {
          vec2 q = (vWP.xz - uA.xy) / uA.z; vec2 t = texture2D(uP, q).rg; vec2 fw = clamp(fwidth(t) * .75, .04, .5);
          float asf = smoothstep(.5 - fw.r, .5 + fw.r, t.r), cal = smoothstep(.5 - fw.g, .5 + fw.g, t.g);
          alfa = max(asf, cal); if (alfa < .02) discard;
          cor = mix(vec3(.431, .427, .416), vec3(.667, .647, .608), cal * (1. - asf));
        } else if (vM > 7.5) {      // beira da BR-470: brita, grama, grama rala na borda e o acostamento
          float n1 = ru2(vWP.xz * .9), n2 = mix(.5, ru2(vWP.xz * 6.3), pt);
          cor = vM < 8.5 ? mix(vec3(.50, .47, .42), vec3(.66, .62, .54), n2) : vM < 10.5 ? mix(vec3(.30, .37, .17), vec3(.50, .50, .28), n1) * (.86 + .28 * n2) : mix(vec3(.475, .465, .445), vec3(.495, .485, .462), n2 * pt + .5 * (1. - pt));
          if (vM > 9.5 && vM < 10.5 && ru2(vWP.xz * 2.3) + .7 * ru2(vWP.xz * 6.1) < .86) discard;
        } else cor = vM < 1.5 ? vec3(.88, .71, .235) : vM < 2.5 ? vec3(.914, .906, .875) : vM < 3.5 ? vec3(.60, .34, .27) : vM < 4.5 ? vec3(.616, .541, .424) : vM < 5.5 ? vec3(.553, .529, .486) : vec3(.431, .427, .416);
        cor = pow(cor, vec3(2.2)) * (.84 + .22 * ru2(vWP.xz * .28) + .10 * ru2(vWP.xz * 1.9) + pt * (vM > 7.5 ? .04 : .16) * (h21(floor(vWP.xz * 18.)) - .5));
        diffuseColor = vec4(cor, alfa * some);` });
    m.userData.u = u; return m;
  }
  // placas, postes de sinal, semáforos e abrigos do bloco numa malha só: cor por vértice e o atlas (os sólidos usam a célula branca dele)
  function matLetreiro(tx) {
    const m = letreiros.pop() || remendo(new THREE.MeshLambertMaterial({ map: vazia, alphaTest: .5, vertexColors: true, side: THREE.DoubleSide }), 'malha-placa', {}, { fCor: '#include <map_fragment>', fLuz: 'if (vColor.r > .999 && vColor.g > .999 && vColor.b > .999) outgoingLight += diffuseColor.rgb * .3 * (1. - smoothstep(.35, .8, max(outgoingLight.r, outgoingLight.g)));' });
    m.map = tx; return m;
  }
  // postes e carros: uma malha instanciada de cada para a cidade toda; o corpo do carro (material 9) usa a cor da instância
  const matInst = remendo(new THREE.MeshLambertMaterial(), 'malha-inst', {}, {
    vCab: 'attribute vec4 aCor; attribute vec3 aTinta; varying vec3 vCorM; flat varying float vMat;', vPos: 'vCorM = aCor.a > 8.5 ? aTinta : aCor.rgb / 255.; vMat = aCor.a;',
    fCab: 'varying vec3 vCorM; flat varying float vMat;', fCor: 'diffuseColor.rgb = pow(vCorM, vec3(2.2));',
    fLuz: 'if (vMat > .5 && vMat < 1.5) { vec3 V = normalize(vWP - cameraPosition), nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), rf = reflect(V, nW); outgoingLight = mix(outgoingLight, pow(ceu(vec3(rf.x, abs(rf.y), rf.z)), vec3(2.2)), .14 + .7 * pow(1. - abs(dot(V, nW)), 4.)); }' });
  { const antes = matInst.onBeforeCompile; matInst.onBeforeCompile = s => { antes(s); s.vertexShader = s.vertexShader.replace('vWP = (modelMatrix * vec4(transformed, 1.)).xyz;', 'vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;'); }; }
  function instanciada(obra, max) {
    const g = obra.malha(matInst).geometry, m = new THREE.InstancedMesh(g, matInst, max);
    g.setAttribute('aTinta', new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3));
    m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; cena.add(m); return m;
  }
  // ---------- pontes sem módulo próprio: tabuleiro simples (laje, calçadas, guarda-corpo, pilares e colisão) ----------
  // Lista em indice.pontes. As de zona em obra (`d`) somem, com a colisão, quando a zona monta a dela.
  const matPonte = remendo(new THREE.MeshLambertMaterial(), 'malha-ponte', {}, {
    vCab: 'attribute vec4 aCor; varying vec3 vCorM;', vPos: 'vCorM = aCor.rgb / 255.;', fCab: 'varying vec3 vCorM;', fCor: 'diffuseColor.rgb = pow(vCorM, vec3(2.2));' });
  const grupos = new Map();       // dono -> { obra, regs, malha, fora }
  let porFazer = null;
  /** altura do chão como ele é desenhado (dois triângulos por célula de 8 m): o `chao` é curvo dentro da célula e esconderia o piso raso */
  const solo = (x, y) => { const x0 = Math.floor((x + 5200) / 8) * 8 - 5200, y0 = Math.floor((y + 5200) / 8) * 8 - 5200, u = (x - x0) / 8, v = (y - y0) / 8, a = chao(x0, y0), d = chao(x0 + 8, y0 + 8); if (v <= u) { const b = chao(x0 + 8, y0); return a + (b - a) * u + (d - b) * v; } const c = chao(x0, y0 + 8); return a + (d - c) * u + (c - a) * v; };
  function ponte(P) {
    const p = Array.from({ length: P.p.length / 2 }, (_, i) => [P.p[2 * i], P.p[2 * i + 1]]), L = [0];
    // cabeceira no barranco: nas pontes do rio conferidas uma a uma, se a rua que chega vem mais de 80 cm acima da ponta e em patamar, a laje vai até a crista (no máximo 20 m); sem isto a rua mergulhava antes da ponte
    if (/^Ponte (Prof|Min|Dom|Pênsil Ol)|Antônio Cavilha$/.test(P.n)) for (const [i, j] of [[0, 1], [p.length - 1, p.length - 2]]) {
      const [x, y] = p[i], l = Math.hypot(x - p[j][0], y - p[j][1]), ux = (x - p[j][0]) / l, uy = (y - p[j][1]) / l, z = Array.from({ length: 31 }, (_, k) => solo(x + ux * k, y + uy * k)), crista = Math.max(...z.slice(0, 21));
      if (crista - z[0] > .8 && z[30] < crista + .3) { const k = z.findIndex(v => v > crista - .15); if (crista - .15 - z[0] > .06 * k) p[i] = [x + ux * k, y + uy * k]; }      // rampa de rua (até 6%) não é mergulho: ali a rua curva sozinha até a ponta
    }
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const total = L.at(-1); if (total < 4) return;
    const em = s => { let i = 1; while (i < p.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; };
    if ([0, total / 2, total].some(s => { const [x, y] = em(s); return livreTunel(x, y) || livreParque(x, y) || naSede(x, y); })) return;       // ali quem desenha é o módulo do lugar
    const passeio = P.s ? 0 : P.w > 5 ? 1.5 : .5, meia = P.w / 2, borda = meia + passeio + .25;
    /** ponto a v metros para a esquerda do eixo, na distância s */
    const lado = (s, v) => { const sd = Math.max(.5, Math.min(total - .5, s)), a = em(sd - .5), b = em(sd + .5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, c = em(s); return [c[0] - (b[1] - a[1]) / l * v, c[1] + (b[0] - a[0]) / l * v]; };
    // cota: encosta no chão nas cabeceiras (onde a malha corta a rua). Vão longo sobe no meio para 4,4 m acima da água, como as pontes das zonas
    const hA = solo(...p[0]) + .12, hB = solo(...p.at(-1)) + .12;
    let agua = 1e9; for (let s = 0; s <= total; s += 3) agua = Math.min(agua, chao(...em(s)));
    // a lombada não passa de 10% de rampa: sobe no máximo 1/30 do comprimento, em 15 m para cada metro (curva suave, inclinação máxima 1,5 × altura / trecho)
    const alto_ = total >= 50 ? Math.max(0, Math.min(total / 30, agua + 4.4 - (hA + hB) / 2)) : 0, sobe = 15 * alto_ || 1;
    const cota = s => { const reta = hA + (hB - hA) * s / total, r = Math.max(0, Math.min(1, s / sobe, (total - s) / sobe)); return Math.max(reta + alto_ * r * r * (3 - 2 * r), solo(...em(s)) + .12); };
    // pontilhão e bueiro (menos de 1 m de vão por baixo) ou passagem baixa sobre outra rua: sem laje no alto, só a rua sobre o chão com guarda-corpo
    let vao = -1e9; for (let s = 0; s <= total; s += 2) vao = Math.max(vao, cota(s) - .8 - chao(...em(s)));
    let raso = vao < 1;
    for (let i = 0; i < P.c.length; i += 2) { let m = 1e9, sc = 0; for (let s = 0; s <= total; s += 2) { const [x, y] = em(s), d = Math.hypot(x - P.c[i], y - P.c[i + 1]); if (d < m) { m = d; sc = s; } } if (cota(sc) - .8 - chao(P.c[i], P.c[i + 1]) < 4) raso = true; }
    /** altura do piso em (s, v): nas cabeceiras (ou sempre, se raso) acompanha o caimento lateral do chão */
    const piso = (s, v) => { if (raso) return solo(...lado(s, v)) + .13; const f = Math.max(0, 1 - s / 6, 1 - (total - s) / 6); return Math.max(cota(s) + (f ? (solo(...lado(s, v)) - solo(...em(s))) * f : 0), solo(...lado(s, v)) + .1); };     // raso fica 3 cm mais alto: o chão não aparece por entre os trechos
    let G = grupos.get(P.d); if (!G) grupos.set(P.d, G = { obra: new Obra(0, 0, 0, 0), regs: [], malha: null, fora: false });
    const O = G.obra;
    const CONC = [172, 168, 160], ASF = P.s ? [128, 100, 70] : [110, 109, 106], CAL = [170, 165, 155], ACO = [92, 100, 110], AMARELO = [225, 181, 60];
    const n = Math.ceil(total / (raso ? 1.2 : 4)), cortes = [...new Set([...L, ...Array.from({ length: n + 1 }, (_, i) => i * total / n)])].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > .3);
    cortes[cortes.length - 1] = total;
    if (raso) { cortes.unshift(-.8); cortes.push(total + .8); }      // raso: o piso entra um pouco na rua pintada e esconde a emenda
    /** peça ao longo do trecho s0..s1: de v0 a v1 para o lado e de h0 a h1 em relação ao piso */
    const viga = (s0, s1, v0, v1, h0, h1, cor, topo = cor) => {
      const q = (s, v, h) => [...lado(s, v), piso(s, v) + h];
      O.pol([q(s0, v0, h1), q(s1, v0, h1), q(s1, v1, h1), q(s0, v1, h1)], topo);
      O.pol([q(s0, v0, h0), q(s1, v0, h0), q(s1, v0, h1), q(s0, v0, h1)], cor);
      O.pol([q(s1, v1, h0), q(s0, v1, h0), q(s0, v1, h1), q(s1, v1, h1)], cor);
      if (h0 < -.3) O.pol([q(s0, v1, h0), q(s1, v1, h0), q(s1, v0, h0), q(s0, v0, h0)], cor);
    };
    const contorno = (s0, s1, v0, v1) => [lado(s0, v0), lado(s1, v0), lado(s1, v1), lado(s0, v1)];
    const fundo = raso ? -.25 : -.8;
    let pilar = 14;
    for (let i = 0; i + 1 < cortes.length; i++) {
      const s0 = cortes[i], s1 = cortes[i + 1], za = cota(s0), zb = cota(s1), alto = raso ? Math.max(chao(...em(s0)), chao(...em(s1))) + .1 : Math.max(za, zb), baixo = raso ? undefined : Math.min(za, zb) - .8;
      for (const [v0, v1] of raso ? [[-meia, -meia / 2], [-meia / 2, 0], [0, meia / 2], [meia / 2, meia]] : [[-meia, 0], [0, meia]]) viga(s0, s1, v0, v1, fundo, 0, CONC, ASF);       // em duas metades, para acompanhar o chão dos dois lados
      if (passeio) for (const [v0, v1] of [[-borda, -meia], [meia, borda]]) viga(s0, s1, v0, v1, fundo, raso ? .04 : .06, CONC, CAL);
      else for (const [v0, v1] of [[-borda, -meia], [meia, borda]]) viga(s0, s1, v0, v1, -.2, 0, ASF);
      if (!P.s && P.w >= 6 && i % 2 === 0) viga(s0, s1, -.08, .08, -.01, .015, AMARELO);
      if (!raso) G.regs.push(registra(contorno(s0, s1, -borda, borda), alto + .15, baixo));
      const br = P.n === 'Rodovia Ingo Hering' && foraBR(...em((s0 + s1) / 2));
      if (br) for (const e of [-1, 1]) {      // BR-470: barreira de concreto e linha de borda no tabuleiro
        const v = e * (borda - .2); viga(s0, s1, v - .22, v + .22, 0, .42, CONC); viga(s0, s1, v - .12, v + .12, .42, .85, [188, 184, 176]); viga(s0, s1, e * FAIXA - .075, e * FAIXA + .075, -.01, .02, [232, 231, 223]);
        G.regs.push(registra(contorno(s0, s1, v - .2, v + .2), alto + 1.1, baixo));
      } else for (const e of [-1, 1]) {      // guarda-corpo: barra contínua, mureta e montante
        const v = e * (borda - .1), c = lado((s0 + s1) / 2, v), z = piso((s0 + s1) / 2, v);
        viga(s0, s1, v - .06, v + .06, .98, 1.1, ACO); viga(s0, s1, v - .1, v + .1, 0, .3, CONC);
        O.caixa(c[0] - .06, c[0] + .06, c[1] - .06, c[1] + .06, z, z + 1, ACO);
        G.regs.push(registra(contorno(s0, s1, v - .15, v + .15), alto + 1.1, baixo));
      }
      if (!raso && !P.s && s0 <= pilar && s1 > pilar && total - pilar > 8) {
        const z = cota(pilar) - .8, pe = chao(...em(pilar)); const r = contorno(pilar - .6, pilar + .6, -meia * .7, meia * .7); pilar += 28;
        if (z - pe > 1.5) { O.prisma(r, pe - 4, z, CONC); G.regs.push(registra(r, z, pe - 4)); }
      }
    }
    if (!raso) for (const s of [0, total]) {      // as pontas da laje, fechadas
      const q = [-borda, borda].map(v => [...lado(s, v), piso(s, v)]); O.pol(s ? [q[0], q[1], [q[1][0], q[1][1], q[1][2] - .8], [q[0][0], q[0][1], q[0][2] - .8]] : [q[1], q[0], [q[0][0], q[0][1], q[0][2] - .8], [q[1][0], q[1][1], q[1][2] - .8]], CONC);
    }
    if (P.s && !raso) for (const [s, para] of [[0, 1], [total, -1]]) {      // pênsil: duas torres por cabeceira e o cabo até o meio do vão
      const z = cota(s), h = Math.min(9, 3 + total / 14);
      for (const e of [-1, 1]) {
        const [x, y] = lado(s, e * (borda + .2)); O.caixa(x - .25, x + .25, y - .25, y + .25, z - 4, z + h, CONC); G.regs.push(registra([[x - .25, y - .25], [x + .25, y - .25], [x + .25, y + .25], [x - .25, y + .25]], z + h));
        for (let k = 0; k < 8; k++) { const q = [k / 16, (k + 1) / 16].map(f => [...lado(s + para * total * f, e * (borda + .2 - .3 * f * 2)), cota(s + para * total * f) + 1.2 + (h - 1.2) * (1 - 2 * f) ** 2]); O.pol([q[0], q[1], [q[1][0], q[1][1], q[1][2] + .1], [q[0][0], q[0][1], q[0][2] + .1]], ACO); }
      }
    }
    (window.pontesMalha ||= []).push({ n: P.n, d: P.d, raso, p: [p[0], p.at(-1)], vao: +vao.toFixed(2),
      degrau: [0, total].map(s => Math.max(...[-meia, 0, meia].map(v => Math.abs(piso(s, v) - solo(...lado(s, v)))))).map(v => +v.toFixed(2)), meioZ: +(piso(total / 2, 0) - solo(...em(total / 2))).toFixed(2), rampa: Math.round(100 * Math.max(...Array.from({ length: Math.floor(total / 4) }, (_, i) => Math.abs(piso(i * 4 + 4, 0) - piso(i * 4, 0)) / 4), 0)) });
  }
  /** uma ponte por quadro (sem travar o voo); no fim, uma malha por dono */
  function pontes() {
    if (porFazer.length) { ponte(porFazer.pop()); if (!porFazer.length) for (const G of grupos.values()) { G.malha = G.obra.malha(matPonte); G.obra = null; cena.add(G.malha); } return; }
    for (const [d, G] of grupos) { const fora = !!d && zonaMontada(d); if (fora !== G.fora) { G.fora = fora; G.malha.visible = !fora; for (const r of G.regs) r.off = fora; } }
  }

  let carros = null, postes = null;
  function criaInstancias() {
    const C = new Obra(0, 0, 0, 0), K = [255, 255, 255], PNEU = [28, 29, 32];
    C.frusto([-2.05, 2.05, -.86, .86], .28, [-1.95, 1.92, -.8, .8], .86, K, 9);
    C.frusto([-1.55, .85, -.77, .77], .86, [-1.2, .25, -.64, .64], 1.42, [30, 38, 48], VIDRO, K, 9);
    C.pol([[-2.3, -1.05, .02], [2.3, -1.05, .02], [2.3, 1.05, .02], [-2.3, 1.05, .02]], [44, 44, 46]);      // sombra pintada: a de verdade custaria outra passada
    for (const x of [-1.33, 1.33]) for (const y of [-.8, .8]) C.caixa(x - .31, x + .31, y - .1, y + .1, 0, .5, PNEU);
    for (const y of [-.55, .55]) { C.pol([[2.02, y - .17, .58], [2.02, y + .17, .58], [1.99, y + .17, .72], [1.99, y - .17, .72]], [240, 242, 236]); C.pol([[-2.02, y + .16, .6], [-2.02, y - .16, .6], [-1.99, y - .16, .76], [-1.99, y + .16, .76]], [168, 26, 28]); }
    const P = new Obra(0, 0, 0, 0), c = [158, 156, 150], aco = [206, 208, 210];
    P.tronco(0, 0, .17, .1, -.6, 9, 6, c); P.caixa(-.05, .05, -1, 1, 8.3, 8.42, [110, 92, 74]); for (const s of [-.85, -.35, .35, .85]) P.caixa(-.03, .03, s - .03, s + .03, 8.42, 8.6, [210, 206, 196]);
    P.caixa(0, 1.9, -.03, .03, 6.9, 6.97, aco, METAL); P.caixa(1.7, 2.35, -.13, .13, 6.84, 6.96, [224, 226, 222]);
    carros = instanciada(C, Q.maxCarros); postes = instanciada(P, Q.maxPostes);      // sem sombra projetada: dobraria chamadas e triângulos
  }

  // compilar um sombreador no meio do voo engasga (~150 ms): na chegada do índice cada material desenha um triângulo nulo, ainda na tela de abertura
  let aquece = null, quadros = 0;
  function aquecimento() {
    const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aM', 1]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k), k));
    aquece = [matTapete(), matLetreiro(vazia), matPonte].map(m => { const a = new THREE.Mesh(g, m); a.frustumCulled = false; a.receiveShadow = true; cena.add(a); return a; });
    carros.count = postes.count = 1; carros.visible = postes.visible = true; for (const m of [carros, postes]) { m.instanceMatrix.array.fill(0, 0, 16); m.instanceMatrix.needsUpdate = true; }
  }
  function esfria() { for (const a of aquece) cena.remove(a); aquece[0].geometry.dispose(); tapetes.push(aquece[0].material); letreiros.push(aquece[1].material); aquece = null; mudou = true; }

  // ---------- leitura de um bloco ----------
  function le(d, bx, by) {
    const ways = d.v.map(([t, w, piso, mao, fl, ...c]) => ({ t: TIPOS[t], w: w / 10, piso, mao, ar: fl & 1, urb: fl >> 1 & 1, cal: (fl >> 2) / 5, p: Array.from({ length: c.length / 2 }, (_, i) => [bx + c[2 * i] / 10, by + c[2 * i + 1] / 10]) }));
    const S = []; for (const w of ways) for (let i = 0; i + 1 < w.p.length; i++) { const [ax, ay] = w.p[i], [cx, cy] = w.p[i + 1], dx = cx - ax, dy = cy - ay, l = Math.hypot(dx, dy); if (l > .05) S.push({ w, ax, ay, l, ux: dx / l, uy: dy / l }); }
    const grupos = (a, n, f) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(f(...a.slice(i, i + n))); return o; }, X = v => bx + v / 10, Y = v => by + v / 10;
    const ponto = (x, y, g, m) => ({ x: X(x), y: Y(y), a: g * RAD, m: m / 10 });
    return {
      nomes: d.n, ways, S, reais: !!d.pr, postes: grupos(d.p || [], 3, (x, y, g) => ({ x: X(x), y: Y(y), a: g * RAD })),
      esquinas: d.e.map(([x, y, ...r]) => ({ x: X(x), y: Y(y), r: grupos(r, 2, (n, g) => [n, g * RAD]) })),
      remendos: (d.r || []).map(([t, ...c]) => [t, grupos(c, 2, (x, y) => [X(x), Y(y)])]),
      juntas: grupos(d.j, 3, (x, y, r) => [X(x), Y(y), r / 10]),
      sinais: grupos(d.s, 5, (x, y, g, m, t) => ({ ...ponto(x, y, g, m), t })),
      faixas: grupos(d.f, 6, (x, y, g, m, mesa) => ({ ...ponto(x, y, g, m), mesa })),
      lombadas: grupos(d.l, 5, (x, y, g, m, mesa) => ({ ...ponto(x, y, g, m), mesa })),
      onibus: grupos(d.o, 6, (x, y, g, m, lado, abrigo) => ({ ...ponto(x, y, g, m), lado, abrigo })),
    };
  }

  // ---------- montagem de um bloco, em etapas (um gerador: cada yield pode passar o quadro) ----------
  function* monta(B) {
    const { x0, y0 } = B, D = le(B.dados, x0, y0);
    B.naTela = true;      // até ler o canvas, que é um só, esta montagem não pode ser posta de lado
    B.versao = versao(B);
    const q = zonaMontada('quadras'), tem = { placas: [...(q ? JA.placas : []), ...(zonaMontada('calcadao') ? JA.calcadao : [])], semaforos: q ? JA.semaforos : [], onibus: q ? JA.onibus : [] };
    // o Jardim América são três zonas: só sai daqui a placa ou o ponto da parte que está montada (a placa é marcada em livre, o ponto em semCarro)
    const ja = { placas: indice.ja.placas.filter(([a, b]) => zonaMontadaEm('america', 'livre', a, b)), onibus: indice.ja.onibus.filter(([a, b]) => zonaMontadaEm('america', 'semCarro', a, b)) };
    let sem = (x0 * 31 + y0 * 7) % 2147483647; if (sem <= 0) sem += 2147483646; const rn = () => ((sem = sem * 16807 % 2147483647) / 2147483647);
    const dentro = (x, y) => x >= x0 && x < x0 + lado && y >= y0 && y < y0 + lado;
    /** folga até a pista mais próxima (negativo = em cima dela; 1e9 = nenhuma por perto); a grade de 20 m evita olhar todos os trechos */
    const grade = new Map(); for (const s of D.S) { const r = s.w.w / 2 + 3, bx = s.ax + s.ux * s.l, by = s.ay + s.uy * s.l; for (let i = Math.floor((Math.min(s.ax, bx) - r) / 20); i <= Math.floor((Math.max(s.ax, bx) + r) / 20); i++) for (let j = Math.floor((Math.min(s.ay, by) - r) / 20); j <= Math.floor((Math.max(s.ay, by) + r) / 20); j++) { const c = i * 4096 + j; (grade.get(c) || grade.set(c, []).get(c)).push(s); } }
    const folga = (x, y) => { let m = 1e9; for (const s of grade.get(Math.floor(x / 20) * 4096 + Math.floor(y / 20)) || []) { if (s.w.t === 'pedestrian') continue; let t = (x - s.ax) * s.ux + (y - s.ay) * s.uy; t = t < 0 ? 0 : t > s.l ? s.l : t; const d = Math.hypot(x - s.ax - s.ux * t, y - s.ay - s.uy * t) - s.w.w / 2; if (d < m) m = d; } return m; };
    const vago = (x, y, r = .4) => { const z = chao(x, y) + 1; return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => !cheioBairros(x + a, y + b) && topoPredio(x + a, y + b, z) < -1e8); };   // prédio de zona conta mesmo antes de ela entrar
    const noPredio = (x, y) => { const z = chao(x, y); return cheioBairros(x, y) || topoPredio(x, y, z + 1) > z + 2; };      // tabuleiro de elevado (com vão por baixo) não conta
    const cansou = () => performance.now() - marco > 2;     // passou de 2 ms desde o último respiro: devolve o quadro
    const pertoJunta = (x, y, f) => D.juntas.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < (r + f) ** 2);

    // 1) máscara do chão (asfalto e calçada); as cores são do sombreador
    yield; marco = performance.now();
    const tam = lado + 2 * MARGEM; tela ||= Object.assign(document.createElement('canvas'), { width: Q.tex, height: Q.tex }); const g = tela.getContext('2d', { alpha: false, willReadFrequently: true }), k = Q.tex / tam;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, Q.tex, Q.tex); g.setTransform(k, 0, 0, -k, -(x0 - MARGEM) * k, (y0 - MARGEM + tam) * k); g.lineJoin = g.lineCap = 'round';
    const celulas = new Uint8Array(2500), marca = (x, y, r) => { for (let i = Math.max(0, Math.floor((x - r - x0) / 8)); i <= Math.min(49, Math.floor((x + r - x0) / 8)); i++) for (let j = Math.max(0, Math.floor((y - r - y0) / 8)); j <= Math.min(49, Math.floor((y + r - y0) / 8)); j++) celulas[j * 50 + i] = 1; };
    const camadas = new Map(), poe = (cor, larg, junta, a, b) => { const c = cor + '|' + larg.toFixed(1) + '|' + junta; let l = camadas.get(c); if (!l) camadas.set(c, l = { cor, larg, junta, p: new Path2D(), ult: '' }); if (l.ult !== a.join()) l.p.moveTo(...a); l.p.lineTo(...b); l.ult = b.join(); };
    const terras = [];                   // trechos de terra e de pedra: desenhados como geometria
    for (const w of D.ways) {
      if (cansou()) { yield; marco = performance.now(); }
      if (w.ar) continue; const trunk = w.t.startsWith('trunk'), cal = w.urb && (w.w > 5 || w.cal) && !trunk && w.piso !== 2, passeio = w.cal || 2.3;      // w.cal: até a divisa dos lotes (medida)
      for (let i = 0; i + 1 < w.p.length; i++) {
        const [a, b] = [w.p[i], w.p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 3));
        for (let j = 0; j < n; j++) {
          const p = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n], q = [a[0] + (b[0] - a[0]) * (j + 1) / n, a[1] + (b[1] - a[1]) * (j + 1) / n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
          if (noPredio(mx, my)) continue;       // o asfalto para na parede em vez de atravessar o prédio
          if (cal) poe('#00ff00', w.w + 2 * passeio, 'source-over', p, q);
          if (w.piso !== 2) poe('#ff0000', w.w + (trunk ? 1.2 : 0), 'lighter', p, q); if (w.piso && l > .05) terras.push([p, q, w]);
          marca(mx, my, w.w / 2 + (cal ? passeio + .7 : 1.2) + l / n / 2);
        }
      }
    }
    yield; marco = performance.now();
    for (const junta of ['source-over', 'lighter']) for (const l of camadas.values()) if (l.junta === junta) { g.globalCompositeOperation = junta; g.strokeStyle = l.cor; g.lineWidth = l.larg; g.stroke(l.p); }
    // a calçada não atravessa a boca da rua de terra, e o pavimento que acaba nela não deixa a ponta redonda por cima
    const bocas = new Map(); for (const [a, b, w] of terras) if (w.piso === 2) { let p = bocas.get(w.w); if (!p) bocas.set(w.w, p = new Path2D()); p.moveTo(...a); p.lineTo(...b); }
    g.globalCompositeOperation = 'multiply'; g.strokeStyle = '#ff00ff'; g.lineCap = 'butt'; for (const [l, p] of bocas) { g.lineWidth = l; g.stroke(p); } g.lineCap = 'round';
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); for (const [t, p] of D.remendos) if (t === 9) { p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); } g.fill();
    // cabeceira de ponte: a ponte não é pintada, então a rua termina reta ali, sem a ponta redonda com calçada
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
    const pontas = D.ways.filter(w => w.ar).flatMap(w => [w.p[0], w.p.at(-1)]);
    for (const w of D.ways) if (!w.ar) for (const [fim, antes] of [[w.p[0], w.p[1]], [w.p.at(-1), w.p.at(-2)]]) {
      if (!pontas.some(q => Math.hypot(q[0] - fim[0], q[1] - fim[1]) < .4) || D.ways.some(o => o !== w && !o.ar && o.p.some(q => Math.hypot(q[0] - fim[0], q[1] - fim[1]) < .4))) continue;
      const larg = w.w + 5.6; g.save(); g.translate(...fim); g.rotate(Math.atan2(fim[1] - antes[1], fim[0] - antes[0])); g.fillRect(0, -larg / 2, larg / 2 + 1, larg); g.restore();
    }
    // nas áreas feitas à mão quem pinta é o montaRuas; a calçada daqui para 1,5 m antes, senão a borda dela vira uma risca clara atravessada na emenda
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ff00ff';
    for (const a of areas) g.fillRect(a.x - a.m * .9 - 1.5, a.y - a.m * .9 - 1.5, a.m * 1.8 + 3, a.m * 1.8 + 3);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
    for (const a of areas) g.fillRect(a.x - a.m * .9, a.y - a.m * .9, a.m * 1.8, a.m * 1.8);
    yield; marco = performance.now();
    let rgba = g.getImageData(0, 0, Q.tex, Q.tex).data;
    yield; marco = performance.now();
    B.naTela = false;
    const dois = new Uint8Array(Q.tex * Q.tex * 2), rg = new Uint16Array(dois.buffer); let px = new Uint32Array(rgba.buffer); for (let i = 0, n = Q.tex * Q.tex; i < n; i++) rg[i] = px[i];      // R e G de cada ponto de uma vez (os dois bytes baixos)
    rgba = px = null;
    // borra em um ponto (1-2-1 nas duas direções): o traço do canvas só tem um ponto de transição, e o corte em .5 seguia o degrau dos pontos,
    // com a borda ondulada. R e G vão juntos (média dos dois bytes sem passar um para o outro) e o corte em trecho reto continua no mesmo lugar
    const n = Q.tex, meio = (a, b) => (a & b) + (((a ^ b) & 0xfefe) >> 1), media = (a, b, c) => { const t = meio(a, c); return (t | b) - (((t ^ b) & 0xfefe) >> 1); };
    for (let y = 0; y < n; y++) {
      for (let i = y * n, f = i + n - 1, a = rg[i]; i <= f; i++) { const b = rg[i], c = i < f ? rg[i + 1] : b; if (a !== b || b !== c) rg[i] = media(a, b, c); a = b; }
      if ((y & 63) === 63 && cansou()) { yield; marco = performance.now(); }
    }
    const acima = rg.slice(0, n);       // a linha de cima como era antes de borrar
    for (let y = 0; y < n; y++) {
      for (let x = 0, i = y * n, d = y < n - 1 ? n : 0; x < n; x++, i++) { const a = acima[x], b = rg[i], c = rg[i + d]; if (a !== b || b !== c) rg[i] = media(a, b, c); acima[x] = b; }
      if ((y & 63) === 63 && cansou()) { yield; marco = performance.now(); }
    }
    yield; marco = performance.now();

    // 2) geometria do chão: células de 8 m do relevo (mesma diagonal) e as marcas recortadas nos mesmos triângulos, para colar sem piscar
    const P = [], N = [], M = [];
    // normal suave (diferença central no relevo): com a normal de cada triângulo o asfalto saía facetado
    const vert = (x, y, z, m) => { const nx = (chao(x + 8, y) - chao(x - 8, y)) / 16, ny = (chao(x, y + 8) - chao(x, y - 8)) / 16, l = Math.hypot(nx, ny, 1); P.push(x - x0, z, -(y - y0)); N.push(-nx / l, 1 / l, ny / l); M.push(m); };
    /** os dois triângulos do relevo na célula (x, y): pontos anti-horários, alturas e plano */
    const celula = (x, y, sobe) => { const a = chao(x, y) + sobe, b = chao(x + 8, y) + sobe, c = chao(x, y + 8) + sobe, d = chao(x + 8, y + 8) + sobe; return [{ p: [[x, y], [x + 8, y], [x + 8, y + 8]], z: [a, b, d], a, nx: (b - a) / 8, ny: (d - b) / 8 }, { p: [[x, y], [x + 8, y + 8], [x, y + 8]], z: [a, d, c], a, nx: (d - c) / 8, ny: (c - a) / 8 }]; };
    const corta = (pol, a, b) => { const o = []; for (let i = 0; i < pol.length; i++) { const p = pol[i], q = pol[(i + 1) % pol.length], dp = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), dq = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); if (dp >= 0) o.push(p); if (dp * dq < 0) { const t = dp / (dp - dq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
    /** quadrilátero convexo no chão, no sentido anti-horário */
    function pinta(q, m) {
      const X = q.map(p => p[0]), Y = q.map(p => p[1]), G = v => Math.floor((v + 5200) / 8);
      for (let i = G(Math.min(...X)); i <= G(Math.max(...X)); i++) for (let j = G(Math.min(...Y)); j <= G(Math.max(...Y)); j++) {
        const x = i * 8 - 5200, y = j * 8 - 5200;
        for (const t of celula(x, y, .035)) {
          let r = corta(q, t.p[0], t.p[1]); if (r.length > 2) r = corta(r, t.p[1], t.p[2]); if (r.length > 2) r = corta(r, t.p[2], t.p[0]); if (r.length < 3) continue;
          for (let n = 2; n < r.length; n++) for (const p of [r[0], r[n - 1], r[n]]) vert(p[0], p[1], t.a + t.nx * (p[0] - x) + t.ny * (p[1] - y), m);
        }
      }
    }
    /** retângulo no eixo (u = ao longo, v = para a esquerda) a partir de (x, y) com direção (ux, uy) */
    const noEixo = (x, y, ux, uy, u0, u1, v0, v1, m, torto = 0) => pinta([[u0, v0], [u1, v0], [u1 + torto, v1], [u0 + torto, v1]].map(([u, v]) => [x + ux * u - uy * v, y + uy * u + ux * v]), m);
    // a ordem é a da pintura: terra, chão pavimentado (que a cobre), pedra e os remendos dos encontros (a rua principal por cima, a secundária acaba na borda dela: _scripts/encontros.py)
    const remenda = (...tipos) => { for (const [t, p] of D.remendos) if (tipos.includes(t)) { const x = p.reduce((s, q) => s + q[0], 0) / p.length, y = p.reduce((s, q) => s + q[1], 0) / p.length; if (!emArea(x, y, .9) && !noPredio(x, y)) pinta(p, t === 7 ? 4 : t); } };
    function* trechos(piso) {      // retângulos com um pouco de sobra nas emendas
      for (const [a, b, w] of terras) {
        if (w.piso !== piso) continue; if (cansou()) { yield; marco = performance.now(); }
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (!dentro(mx, my) || emArea(mx, my, .9)) continue;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; noEixo(a[0], a[1], ux, uy, -.4, l + .4, -w.w / 2, w.w / 2, piso === 2 ? 4 : 5);
      }
    }
    const aberto = (x, y) => foraBR(x, y) && !emArea(x, y) && !reservado(x, y);
    beiraBR(D, noEixo, aberto);
    yield* trechos(2); remenda(4);
    for (let j = 0; j < 50; j++) for (let i = 0; i < 50; i++) { if (celulas[j * 50 + i]) for (const t of celula(x0 + i * 8, y0 + j * 8, .02)) for (let n = 0; n < 3; n++) vert(t.p[n][0], t.p[n][1], t.z[n], 0); if (i === 49 && cansou()) { yield; marco = performance.now(); } }
    yield* trechos(1); remenda(5); remenda(6, 7);
    const onde = [];       // faixas pintadas aqui (sem linha de eixo nem carro em cima)
    for (const f of D.faixas) {
      if (cansou()) { yield; marco = performance.now(); }
      if (!dentro(f.x, f.y) || noPredio(f.x, f.y)) continue; onde.push([f.x, f.y]);
      const a = emArea(f.x, f.y, .93); if (perto(JA.faixas, f.x, f.y, 9) || a && /^(centro|urbana|america)/.test(a.nome) && pertoJunta(f.x, f.y, 11)) continue;
      const ux = Math.cos(f.a), uy = Math.sin(f.a);
      if (f.mesa) noEixo(f.x, f.y, ux, uy, -2.6, 2.6, -f.m, f.m, 3);
      for (let v = -f.m + .5; v < f.m - .6; v += .95) noEixo(f.x, f.y, ux, uy, -1.5, 1.5, v, v + .45, 2);
    }
    for (const l of D.lombadas) {
      if (!dentro(l.x, l.y) || noPredio(l.x, l.y) || perto(onde, l.x, l.y, 4)) continue; onde.push([l.x, l.y]); const ux = Math.cos(l.a), uy = Math.sin(l.a);
      if (l.mesa) noEixo(l.x, l.y, ux, uy, -2, 2, -l.m, l.m, 3);
      else for (let v = -l.m; v < l.m - .5; v += 1.1) noEixo(l.x, l.y, ux, uy, -.8, .2, v, v + .55, 1, .6);
    }
    for (const s of D.sinais) if (s.t === 1 && dentro(s.x, s.y) && !emArea(s.x, s.y, .93)) noEixo(s.x, s.y, Math.cos(s.a), Math.sin(s.a), -.2, .2, -s.m + .2, -.15, 2);      // linha de retenção na mão de quem para
    yield; marco = performance.now();
    /** dentro da pista de uma rua que cruza esta: ali não passa linha de eixo, mesmo sem nó de cruzamento perto */
    const noutra = (x, y, ux, uy) => (grade.get(Math.floor(x / 20) * 4096 + Math.floor(y / 20)) || []).some(s => { if (s.w.ar || s.w.w < 4 || Math.abs(s.ux * ux + s.uy * uy) > .8) return false; const t = (x - s.ax) * s.ux + (y - s.ay) * s.uy; return t > 0 && t < s.l && Math.abs((y - s.ay) * s.ux - (x - s.ax) * s.uy) < s.w.w / 2 - .3; });
    /** o ponto está dentro da pista de outra rua? (não conta a ponta: a continuação da mesma rua não apaga a linha) */
    const sobre = (w, x, y) => (grade.get(Math.floor(x / 20) * 4096 + Math.floor(y / 20)) || []).some(s => { if (s.w === w || s.w.ar) return false; const t = (x - s.ax) * s.ux + (y - s.ay) * s.uy; return t > .6 && t < s.l - .6 && Math.abs((y - s.ay) * s.ux - (x - s.ax) * s.uy) < s.w.w / 2 - .25; });
    zebraBR(noEixo, dentro);
    for (const w of D.ways) {
      if (cansou()) { yield; marco = performance.now(); }
      const trunk = w.t.startsWith('trunk'); if (w.ar || w.w < 7 && !trunk || w.piso) continue;
      const dupla = !w.mao && (trunk || w.t === 'primary' || w.t === 'secondary'); let ac = 0;
      for (let i = 0; i + 1 < w.p.length; i++) {
        const [a, b] = [w.p[i], w.p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
        const cabe = (s, e) => { const x = a[0] + ux * (s + e) / 2, y = a[1] + uy * (s + e) / 2; return dentro(x, y) && !emArea(x, y, .9) && !pertoJunta(x, y, 1.5) && !perto(onde, x, y, 3.6) && !noutra(x, y, ux, uy) && !noPredio(x, y); };
        /** trechos [s, e] de `cheio` metros a cada `passo`, com a fase contada desde o começo da via */
        const trechos = (passo, cheio, f) => { for (let s = -(ac % passo); s < l; s += passo) { const s0 = Math.max(0, s), e = Math.min(l, s + cheio); if (e - s0 > .5 && cabe(s0, e)) f(s0, e); } };
        if (trunk) {      // bordas; na BR-470 a linha fica na beira da faixa e o resto é acostamento, e ela não atravessa outra pista que sai quase junto
          const br = w.t === 'trunk' && w.mao < 2 && w.w >= 9 && foraBR(a[0], a[1]) && foraBR(b[0], b[1]);
          for (const k of [1, -1]) {
            const v = br ? k * FAIXA - .075 : k > 0 ? w.w / 2 - .5 : -w.w / 2 + .35, noutraBeira = (s, e) => { const u = (s + e) / 2; return sobre(w, a[0] + ux * u - uy * v, a[1] + uy * u + ux * v); };
            trechos(br ? 4 : 8, br ? 4 : 8, (s, e) => { if (noutraBeira(s, e)) return; noEixo(a[0], a[1], ux, uy, s, e, v, v + .15, 2); if (br) noEixo(a[0], a[1], ux, uy, s, e, k > 0 ? v + .17 : v - (w.w / 2 - FAIXA + .35), k > 0 ? v + w.w / 2 - FAIXA + .55 : v - .02, 11); });
          }
        }
        if (w.mao > 1 && w.w >= 9 && (trunk || w.t === 'primary' || w.t === 'secondary' || w.t === 'tertiary')) trechos(6, 3, (s, e) => { for (let k = 1; k < w.mao; k++) { const v = w.w * (k / w.mao - .5); noEixo(a[0], a[1], ux, uy, s, e, v - .07, v + .07, 2); } });      // divisas entre faixas (w.mao = número de faixas)
        if (w.w < 7) { ac += l; continue; }
        if (!w.mao) { if (dupla) trechos(8, 8, (s, e) => { for (const v of [-.21, .07]) noEixo(a[0], a[1], ux, uy, s, e, v, v + .14, 1); }); else trechos(6, 3, (s, e) => noEixo(a[0], a[1], ux, uy, s, e, -.08, .08, 1)); }
        ac += l;
      }
    }
    if (P.length) {
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); ge.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(M), 1)); ge.computeBoundingSphere();
      const tx = new THREE.DataTexture(dois, Q.tex, Q.tex, THREE.RGFormat); tx.anisotropy = aniso; tx.generateMipmaps = true; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.needsUpdate = true;
      const mt = matTapete(); mt.userData.u.uP.value = tx; mt.userData.u.uA.value.set(x0 - MARGEM, -(y0 - MARGEM + tam), tam);
      const ma = new THREE.Mesh(ge, mt); ma.position.set(x0, 0, -y0); ma.updateMatrix(); ma.matrixAutoUpdate = false; ma.receiveShadow = true; ma.renderOrder = .65; ma.userData.dono = B; B.chao = ma; B.tx = tx; if (alvo?.blocos?.includes(B.chave)) fila.unshift(ma); else fila.push(ma);
    }
    P.length = N.length = M.length = terras.length = 0; camadas.clear();      // a montagem pode ficar parada aqui: não segura o que já foi usado
    B.temChao = true; yield CHAO; marco = performance.now();

    // 3) o que fica em pé
    const O = new Obra(0, 0, 0, 0), quadros = [], usados = new Map(), postados = [], paradasPostas = [], cantos = [];
    // nada na frente do abrigo (entre ele e a rua) nem colado nele; no abrigo, x corre ao longo da rua e -y é a rua
    const naFrente = (x, y) => paradasPostas.some(([a, b, c, s]) => { const u = (x - a) * c + (y - b) * s, v = -(x - a) * s + (y - b) * c; return Math.abs(u) < 3.5 && v > -4 && v < 1.5; });
    const nome = i => { if (!usados.has(i)) usados.set(i, usados.size); return usados.get(i); };
    /** ponto da via `dist` metros antes do sinal (contra o sentido de quem chega), seguindo as curvas */
    const recua = (s, dist) => {
      let x = s.x, y = s.y, ux = Math.cos(s.a), uy = Math.sin(s.a), m = s.m;
      for (let t = 0; t < dist; t++) {
        const qx = x - ux, qy = y - uy; let melhor = null;
        for (const g of grade.get(Math.floor(qx / 20) * 4096 + Math.floor(qy / 20)) || []) { const c = g.ux * ux + g.uy * uy; if (Math.abs(c) < .6) continue; let k = (qx - g.ax) * g.ux + (qy - g.ay) * g.uy; k = k < 0 ? 0 : k > g.l ? g.l : k; const px = g.ax + g.ux * k, py = g.ay + g.uy * k, d = Math.hypot(qx - px, qy - py); if (d < 3 && (!melhor || d < melhor.d)) melhor = { d, px, py, g, c }; }
        if (melhor) { x = melhor.px; y = melhor.py; const e = melhor.c > 0 ? 1 : -1; ux = melhor.g.ux * e; uy = melhor.g.uy * e; m = melhor.g.w.w / 2; } else { x = qx; y = qy; }
      }
      return { x, y, a: Math.atan2(uy, ux), m };
    };
    /** quadro virado para (cos a, sin a); reg = célula do atlas */
    const quadro = (x, y, z, a, l, h, reg) => quadros.push([x, y, z, a, l, h, reg]);
    const livreDe = (x, y, f = .4) => folga(x, y) > f && vago(x, y) && !reservado(x, y, 6);
    // pontos de ônibus
    for (const b of D.onibus) {
      if (cansou()) { yield; marco = performance.now(); }
      if (!dentro(b.x, b.y) || perto(tem.onibus, b.x, b.y, 28) || perto(ja.onibus, b.x, b.y, 28)) continue;
      const dobra = perto(JA.onibus, b.x, b.y, 28) || perto(indice.ja.onibus, b.x, b.y, 28);      // lugar que uma zona também atende: o abrigo daqui sai quando ela entra, então não põe colisão
      const a = b.lado > 0 ? b.a : b.a + Math.PI, id = Math.round(b.x) + ',' + Math.round(b.y) + ',' + b.lado, c = Math.cos(a), sn = Math.sin(a);   // local: x = ao longo da rua, -y = a rua
      let feito = abrigos.get(id);      // a posição se decide uma vez: o abrigo registra colisão e não pode se rejeitar na volta
      for (let desl = 0; !feito && desl <= 12; desl += 4) for (const d of desl ? [desl, -desl] : [0]) {
        const f = b.m + 1.6, x = b.x + c * d - sn * f, y = b.y + sn * d + c * f, W = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
        if (![[-2, -.6], [0, -.6], [2, -.6], [-2, .8], [0, .8], [2, .8], [2.6, 0]].every(([u, v]) => livreDe(...W(u, v), .25)) || semCarro(x, y)) continue;
        feito = { x, y, c: [[-2, -.7], [2, -.7], [2, .85], [-2, .85]].map(([u, v]) => W(u, v)) }; if (b.abrigo && !dobra) registra(feito.c, chao(x, y) + 2.65); abrigos.set(id, feito); break;
      }
      if (!feito) continue; const { x, y } = feito, z = chao(x, y); if (cheioBairros(x, y) || topoPredio(x, y, z + 1) > z + 3.2) continue; const A = new Obra(x, y, a, z), F = [66, 70, 76];
      if (b.abrigo) {
        for (const u of [-1.8, 1.8]) A.caixa(u - .06, u + .06, .58, .7, -.5, 2.5, F, METAL); A.caixa(-2.05, 2.05, -.65, .85, 2.5, 2.62, [66, 108, 138], METAL); A.caixa(-1.74, 1.74, .62, .66, .65, 2.15, [126, 156, 172], VIDRO);
        A.caixa(-1.5, 1.5, .18, .55, .45, .52, [146, 98, 60]); for (const u of [-1.3, 1.3]) A.caixa(u - .04, u + .04, .3, .42, -.4, .45, F);
      }
      A.tronco(2.5, -.2, .035, .035, -.4, 2.3, 6, [176, 180, 184], METAL); O.junta(A);
      const [px, py] = A.mundo(2.5, -.2); for (const g2 of [a + Math.PI, a]) quadro(px + Math.cos(g2) * .05, py + Math.sin(g2) * .05, z + 2.3, g2, .46, .46, ['ico', 2]);
      postados.push([x, y], [x + c * 2.5, y + sn * 2.5], [x - c * 1.8, y - sn * 1.8]); paradasPostas.push([x, y, c, sn]);
    }
    // semáforos, pare e dê a preferência: à direita de quem chega, virados para ele
    for (const s of D.sinais) {
      if (cansou()) { yield; marco = performance.now(); }
      if (!dentro(s.x, s.y)) continue;
      // à direita de quem chega; se o nó está colado na transversal ou num prédio, recua pela própria via, de 2 em 2 até 10 m
      let x, y, ux, uy, ok = false;
      for (const [volta, folgaMin] of [[0, .45], [2, .45], [4, .45], [6, .45], [8, .45], [10, .45], [12, .45], [14, .45], [0, .2], [4, .2], [8, .2], [12, .2], [16, .2]]) {
        const r = volta ? recua(s, volta) : s; ux = Math.cos(r.a); uy = Math.sin(r.a);
        for (let f = r.m + .6; f < r.m + 3.4 && !ok; f += .4) { x = r.x + uy * f; y = r.y - ux * f; ok = folga(x, y) > folgaMin && vago(x, y, .3) && !naSede(x, y) && !perto(postados, x, y, 1) && !naFrente(x, y) && (folgaMin > .3 || !naFila(x, y, 3)); }
        if (ok) { s.a = r.a; break; }
      }
      if (!ok || s.t === 3 && perto(tem.semaforos, x, y, 18)) continue; const z = chao(x, y), de = s.a + Math.PI;
      if (s.t === 3) {
        const P3 = new Obra(x, y, s.a, z), braco = Math.min(3.8, s.m + .2), cor = [70, 74, 80];      // eixo local: x = sentido de quem chega, y = para a pista
        P3.tronco(0, 0, .13, .09, -.4, 5.6, 8, cor, METAL); P3.caixa(-.05, .05, 0, braco, 5.35, 5.46, cor, METAL);
        for (const [v, h] of [[braco - .2, 4.4], [0, 2.6]]) { P3.caixa(-.14, .14, v - .17, v + .17, h, h + .95, [26, 28, 30]); for (const [c, dz] of [[[214, 48, 38], .76], [[120, 92, 30], .48], [[30, 92, 52], .2]]) P3.pol([[-.15, v + .11, h + dz - .11], [-.15, v - .11, h + dz - .11], [-.15, v - .11, h + dz + .11], [-.15, v + .11, h + dz + .11]], c); }
        O.junta(P3);
      } else {
        O.tronco(x, y, .04, .04, z - .4, z + 2.2, 6, [176, 180, 184], METAL); const d = s.t === 1 ? .78 : .86, qual = s.t === 1 ? 0 : 1;
        quadro(x + Math.cos(de) * .06, y + Math.sin(de) * .06, z + 2.25, de, d, d, ['ico', qual]); quadro(x + Math.cos(de) * .05, y + Math.sin(de) * .05, z + 2.25, s.a, d, d, ['ico', qual + 3]);
      }
      postados.push([x, y]);
    }
    // placas de esquina: no canto mais perto do cruzamento que fique fora da pista
    for (const e of D.esquinas) {
      if (cansou()) { yield; marco = performance.now(); }
      if (!dentro(e.x, e.y) || perto(tem.placas, e.x, e.y, 24) || perto(ja.placas, e.x, e.y, 24) || perto(cantos, e.x, e.y, 12)) continue;
      const bracos = []; for (const s of D.S) { let t = (e.x - s.ax) * s.ux + (e.y - s.ay) * s.uy; t = t < 0 ? 0 : t > s.l ? s.l : t; if (Math.hypot(e.x - s.ax - s.ux * t, e.y - s.ay - s.uy * t) > 2.5) continue; if (t > 1) bracos.push(Math.atan2(-s.uy, -s.ux)); if (s.l - t > 1) bracos.push(Math.atan2(s.uy, s.ux)); }
      bracos.sort((a, b) => a - b); if (bracos.length < 2) continue;
      let melhor = null;      // o canto livre mais perto do cruzamento, fora de estacionamento e entrada
      for (let i = 0; i < bracos.length; i++) {
        const vao = (i + 1 < bracos.length ? bracos[i + 1] : bracos[0] + 2 * Math.PI) - bracos[i]; if (vao < .35) continue; const a = bracos[i] + vao / 2;
        for (let r = 4; r < (melhor ? melhor.r : 22); r += .5) { const x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r; if (livreDe(x, y, 1.05) && !semCarro(x, y) && !perto(postados, x, y, 4) && !naFrente(x, y) && e.r.every(([, g]) => vago(x + Math.cos(g), y + Math.sin(g), .05) && vago(x - Math.cos(g), y - Math.sin(g), .05))) /* nem a ponta da placa entra em parede */ { melhor = { r, x, y }; break; } }
      }
      if (!melhor) continue; const { x, y } = melhor, z = chao(x, y); postados.push([x, y]); cantos.push([e.x, e.y]);
      O.tronco(x, y, .045, .045, z - .4, z + 2.62 + e.r.length * .3, 6, [150, 154, 158], METAL);
      e.r.forEach(([n, a], i) => { const h = z + 2.75 + i * .3, c = nome(n); for (const f of [a + Math.PI / 2, a - Math.PI / 2]) quadro(x + Math.cos(f) * .05, y + Math.sin(f) * .05, h, f, 1.9, .27, ['nome', c]); });
    }
    const brs = obrasBR(O, D, { chao, registra, dentro, vago, folga, rn, toque, fora: (x, y) => !!emArea(x, y) || reservado(x, y) }, quadro);
    yield; marco = performance.now();

    // 4) postes e carros estacionados (ilustrativos), só fora das áreas que já os têm
    const mp = [], mc = [], cc = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), cima = new THREE.Vector3(0, 1, 0), um = new THREE.Vector3(1, 1, 1), v3 = new THREE.Vector3(), esc = new THREE.Vector3();
    const inst = (l, x, y, z, a, e = um) => { m4.compose(v3.set(x, z, -y), q4.setFromAxisAngle(cima, a), e); l.push(...m4.elements); };
    /** carro assentado: o chão é medido nas quatro rodas, e a matriz leva a subida (e o caimento lateral); a sombra pintada vai junto */
    const fx = new THREE.Vector3(), fy = new THREE.Vector3(), fz = new THREE.Vector3();
    const instCarro = (x, y, a, e) => {
      const ux = Math.cos(a), uy = Math.sin(a), h = (u, v) => chao(x + ux * u - uy * v, y + uy * u + ux * v), fe = h(1.33, .8), fd = h(1.33, -.8), te = h(-1.33, .8), td = h(-1.33, -.8);
      fx.set(ux, (fe + fd - te - td) / 2 / 2.66, -uy).normalize(); fz.set(uy, -(fe + te - fd - td) / 2 / 1.6, ux); fz.addScaledVector(fx, -fz.dot(fx)).normalize(); fy.crossVectors(fz, fx);
      m4.makeBasis(fx, fy, fz).scale(e).setPosition(x, (fe + fd + te + td) / 4 + .04, -y); mc.push(...m4.elements);
    };
    const CORES = [[236, 238, 240], [236, 238, 240], [200, 204, 208], [128, 132, 138], [36, 38, 42], [36, 38, 42], [158, 34, 36], [38, 68, 120], [208, 204, 190], [92, 32, 36]];
    const paradas = D.onibus.map(b => [b.x, b.y]);
    // carro parado de rua que corre colada na BR-470 não pode cair na pista dela
    const naBR = (x, y) => D.ways.some(t => !t.ar && t.t.startsWith('trunk') && t.p.some((q, i) => { if (!i) return false; const p = t.p[i - 1], dx = q[0] - p[0], dy = q[1] - p[1], k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - p[0] - dx * k, y - p[1] - dy * k) < t.w / 2 + 1; }));
    for (const w of D.ways) {
      if (w.ar || w.w < 7 || w.piso === 2 || !w.urb || w.t.startsWith('trunk') || w.t.endsWith('link')) continue;
      const comCarro = w.w >= 7.5, chance = (w.w >= 9 ? .16 : .1) * Q.densidade; let falta = 6, sp = 12;
      for (let i = 0; i + 1 < w.p.length; i++) {
        if (cansou()) { yield; marco = performance.now(); }
        const [a, b] = [w.p[i], w.p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, ang = Math.atan2(uy, ux);
        for (; comCarro && falta < l; falta += 5.6) for (const e of [-1, 1]) {
          const x = a[0] + ux * falta - uy * e * (w.w / 2 - 1.05), y = a[1] + uy * falta + ux * e * (w.w / 2 - 1.05);
          if (rn() > chance) continue; const r1 = rn(), r2 = rn(), r3 = rn();      // sorteados antes das conferências: refazer o bloco não muda a cor dos outros
          if (!dentro(x, y) || emArea(x, y) || pertoJunta(x, y, 7) || perto(onde, x, y, 7) || perto(paradas, x, y, 14) || reservado(x, y, 7) || semCarro(x, y) || naBR(x, y) || !vago(x, y, 1.6)) continue;
          instCarro(x, y, ang + (e > 0 && !w.mao ? Math.PI : 0), esc.set(.92 + r1 * .14, .92 + r2 * .22, 1)); const c = CORES[r3 * CORES.length | 0]; cc.push(c[0] / 255, c[1] / 255, c[2] / 255);
        }
        falta -= l;
        if (!D.reais) for (; sp < l; sp += 34) {
          const x = a[0] + ux * sp + uy * (w.w / 2 + .65), y = a[1] + uy * sp - ux * (w.w / 2 + .65);
          if (!dentro(x, y) || emArea(x, y) || pertoJunta(x, y, 3) || perto(postados, x, y, 3) || semCarro(x, y) || !livreDe(x, y, .35)) continue;
          inst(mp, x, y, chao(x, y), ang + Math.PI / 2);
        }
        sp -= l;
      }
    }
    // postes onde a prefeitura diz que estão (o braço aponta para a rua); nas áreas feitas à mão quem põe é o montaRuas
    for (const p of D.postes) {
      if (cansou()) { yield; marco = performance.now(); }
      if (!dentro(p.x, p.y) || emArea(p.x, p.y) || perto(postados, p.x, p.y, 1.5) || reservado(p.x, p.y, 4) || !vago(p.x, p.y, .2)) continue;
      inst(mp, p.x, p.y, chao(p.x, p.y), p.a);
    }
    B.carros = new Float32Array(mc); B.tintas = new Float32Array(cc); B.postes = new Float32Array(mp); mudou = true;
    yield; marco = performance.now();

    // 5) malha dos objetos e atlas de nomes e ícones do bloco
    if (O.p.length || quadros.length) {
      const W = Q.atlas, cw = W / 2, ch = W / 16, ico = W / 8, y0br = ico + ch * Math.ceil(usados.size / 2 || 1), H = y0br + ico * Math.ceil(brs.length / 8), c2 = telas.pop() || document.createElement('canvas'); c2.width = W; c2.height = H; B.tela = c2;      // atlas desenhado no processador: na placa de vídeo ele engasgava o voo
      const c = c2.getContext('2d', { willReadFrequently: true }), F = '"Barlow Semi Condensed","Arial Narrow",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const poligono = (cx, cy, r, n, a0, cor) => { c.fillStyle = cor; c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(cx + r * Math.cos(a0 + i * 2 * Math.PI / n), cy + r * Math.sin(a0 + i * 2 * Math.PI / n)); c.fill(); };
      const m = ico / 2, ret = (x, y, l, h, cor) => { c.fillStyle = cor; c.fillRect(2 * ico + x * ico, y * ico, l * ico, h * ico); };
      poligono(m, m, m, 8, Math.PI / 8, '#f4f4f0'); poligono(m, m, m * .9, 8, Math.PI / 8, '#c4231f'); c.fillStyle = '#fff'; c.font = `700 ${ico * .3}px ${F}`; c.fillText('PARE', m, m * 1.04);
      poligono(ico + m, m * .72, m * 1.12, 3, Math.PI / 2, '#c4231f'); poligono(ico + m, m * .72, m * .7, 3, Math.PI / 2, '#f7f7f4');
      ret(0, 0, 1, 1, '#1f4f9a'); ret(.12, .12, .76, .76, '#fff'); ret(.24, .28, .52, .36, '#22262e'); ret(.28, .32, .44, .14, '#9fc0e0'); for (const e of [.33, .67]) poligono(2 * ico + ico * e, ico * .68, ico * .07, 10, 0, '#22262e');
      c.fillStyle = '#fff'; c.fillRect(5 * ico, 0, ico, ico); poligono(3 * ico + m, m, m, 8, Math.PI / 8, '#8d9196'); poligono(4 * ico + m, m * .72, m * 1.12, 3, Math.PI / 2, '#8d9196');
      for (const [n, i] of usados) {
        const x = (i % 2) * cw, y = ico + (i >> 1) * ch; c.fillStyle = '#1f4f9a'; c.fillRect(x, y, cw, ch); c.strokeStyle = '#fff'; c.lineWidth = W / 340; c.strokeRect(x + ch * .1, y + ch * .1, cw - ch * .2, ch * .8);
        c.fillStyle = '#fff'; c.font = `700 ${ch * .62}px ${F}`; c.fillText(D.nomes[n], x + cw / 2, y + ch * .54, cw - ch * .5);
      }
      atlasBR(c, brs, y0br, ico, 8);
      yield; marco = performance.now();
      const P2 = [], N2 = [], U = [], C2 = [], I = [];
      // sólidos (postes, semáforos, abrigos): coordenadas da Obra, cor linear e a célula branca do atlas
      for (let i = 0; i < O.p.length / 3; i++) { P2.push(O.p[3 * i] - x0, O.p[3 * i + 1], O.p[3 * i + 2] + y0); N2.push(O.n[4 * i] / 127, O.n[4 * i + 1] / 127, O.n[4 * i + 2] / 127); U.push(5.5 * ico / W, 1 - .5 * ico / H); C2.push((O.k[4 * i] / 255) ** 2.2, (O.k[4 * i + 1] / 255) ** 2.2, (O.k[4 * i + 2] / 255) ** 2.2); I.push(i); }
      for (const [x, y, z, a, l, h, [tipo, i]] of quadros) {
        const rx = -Math.sin(a) * l / 2, ry = Math.cos(a) * l / 2, n = P2.length / 3;
        const [px, py, pw, ph] = tipo === 'ico' ? [i * ico, 0, ico, ico] : tipo === 'br' ? [(i % 8) * ico, y0br + (i >> 3) * ico, ico, ico] : [(i % 2) * cw, ico + (i >> 1) * ch, cw, ch];
        for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P2.push(x + rx * s - x0, z + t * h / 2, -(y + ry * s - y0)); N2.push(Math.cos(a), 0, -Math.sin(a)); U.push((px + (s + 1) / 2 * pw) / W, 1 - (py + (1 - t) / 2 * ph) / H); C2.push(1, 1, 1); }
        I.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P2), 3)); ge.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N2), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); ge.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C2), 3)); ge.setIndex(I); ge.computeBoundingSphere();
      const tx = new THREE.CanvasTexture(c2); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      const ma = new THREE.Mesh(ge, matLetreiro(tx)); ma.position.set(x0, 0, -y0); ma.updateMatrix(); ma.matrixAutoUpdate = false; ma.receiveShadow = true; ma.userData.dono = B; B.placas = ma; B.txp = tx; fila.push(ma);
    }
    B.info = { quadros: quadros.length, nomes: usados.size, carros: cc.length / 3, postes: mp.length / 16 };
  }

  // ---------- entra e sai ----------
  const tiraDaFila = m => { const i = fila.indexOf(m); if (i >= 0) fila.splice(i, 1); if (solto === m) solto = null; };
  function tiraChao(B) {
    const m = B.chao; if (!m) return; B.chao = null; tiraDaFila(m); cena.remove(m); m.geometry.dispose(); B.tx.dispose(); m.material.userData.u.uP.value = vazia; tapetes.push(m.material);
  }
  function tiraPlacas(B) {
    const m = B.placas; if (B.tela) { telas.push(B.tela); B.tela = null; } if (!m) return; B.placas = null; tiraDaFila(m); cena.remove(m); m.geometry.dispose(); B.txp.dispose(); m.material.map = vazia; letreiros.push(m.material);
  }
  function solta(chave) {
    const B = vivos.get(chave); if (!B) return; vivos.delete(chave); mudou = true; if (montando && (montando.B === B || montando.B === B.novo)) montando = null;
    for (const X of [B, B.velho, B.novo]) if (X) { tiraChao(X); tiraPlacas(X); }
  }
  // zona que entrou ou saiu sobre o bloco: monta um novo pela mesma fila e cada malha nova toma o lugar da velha no mesmo quadro
  const volta = B => [B.x0 - 30, B.y0 - 30, B.x0 + lado + 30, B.y0 + lado + 30], versao = B => versaoZonas(...volta(B));
  function refaz(B) {
    B.novo = { chave: B.chave, x0: B.x0, y0: B.y0, ordem: B.ordem, dados: cache.get(B.chave), pronto: false, pedido: true, velho: B };
  }
  const dist = (B, x, y) => Math.hypot(Math.max(B.x0 - x, 0, x - B.x0 - lado), Math.max(B.y0 - y, 0, y - B.y0 - lado));
  async function baixa(B) {
    baixando++;
    try { let d = cache.get(B.chave); if (!d) { const r = await fetch(`dados/malha/${B.chave}.json`); if (!r.ok) throw new Error(r.status); cache.set(B.chave, d = await r.json()); } B.dados = d; }
    catch { B.falhou = performance.now(); }
    baixando--;
  }
  // conjunto vivo: os blocos mais perto do trajeto dos próximos 7 s (até 450 m), para o da frente ficar pronto antes de chegar perto
  function escolhe(x, y) {
    const passo = Math.min(1, 450 / (Math.hypot(vx, vy) * 7 || 1)), fx = x + vx * 7 * passo, fy = y + vy * 7 * passo, meio = (x + fx) / 2, my = (y + fy) / 2;
    /** metros de trajeto até a câmera entrar no bloco (nulo se não passa por ele) */
    const entrada = B => { const L = Math.hypot(fx - x, fy - y), n = Math.ceil(L / 40) || 1; for (let k = 0; k <= n; k++) if (dist(B, x + (fx - x) * k / n, y + (fy - y) * k / n) < 1) return L * k / n; return null; };
    const quer = []; for (let i = Math.floor((Math.min(x, fx) - Q.entra) / lado); i <= Math.floor((Math.max(x, fx) + Q.entra) / lado); i++) for (let j = Math.floor((Math.min(y, fy) - Q.entra) / lado); j <= Math.floor((Math.max(y, fy) + Q.entra) / lado); j++) {
      const c = i + '_' + j; if (!indice.tem.has(c)) continue; const B = { x0: i * lado, y0: j * lado }, d = dist(B, x, y), df = dist(B, fx, fy); if (Math.min(d, df) >= Q.entra) continue;
      const e = entrada(B); quer.push([e ?? 1000 + Math.min(d + 140, df) + Math.hypot(i * lado + 200 - meio, j * lado + 200 - my) * .05, c, i, j]);
    }
    alvo?.blocos?.forEach((c, k) => { const i = quer.findIndex(q => q[1] === c); if (i >= 0) quer.splice(i, 1); quer.push([k - 100, c, ...c.split('_').map(Number)]); });
    quer.sort((a, b) => a[0] - b[0]); quer.length = Math.min(quer.length, Q.max); const certos = new Set(quer.map(q => q[1]));
    for (const [c, B] of vivos) if (dist(B, x, y) > Q.sai && !certos.has(c)) solta(c);
    const sobra = vivos.size + quer.filter(q => !vivos.has(q[1])).length - Q.max;
    if (sobra > 0) [...vivos.values()].filter(B => !certos.has(B.chave)).sort((a, b) => dist(b, meio, my) - dist(a, meio, my)).slice(0, sobra).forEach(B => solta(B.chave));
    for (const [ordem, c, i, j] of quer) {
      let B = vivos.get(c); if (!B) vivos.set(c, B = { chave: c, x0: i * lado, y0: j * lado, dados: null, pronto: false });
      B.ordem = ordem;
      if (B.falhou && performance.now() - B.falhou > 5000) B.falhou = B.pedido = false;
      if (!B.pedido && baixando < 3) { B.pedido = true; baixa(B); }
    }
  }
  function instancias(x, y) {
    const l = [...vivos.values()].filter(B => B.postes && dist(B, x, y) < Q.carro).sort((a, b) => dist(a, x, y) - dist(b, x, y)), s = l.map(B => B.chave).join();
    if (!mudou && s === assinatura) return; assinatura = s; mudou = false;
    let nc = 0, np = 0; const tinta = carros.geometry.attributes.aTinta;
    for (const B of l) {
      const c = Math.min(B.carros.length / 16, Q.maxCarros - nc), p = Math.min(B.postes.length / 16, Q.maxPostes - np);
      carros.instanceMatrix.array.set(B.carros.subarray(0, c * 16), nc * 16); tinta.array.set(B.tintas.subarray(0, c * 3), nc * 3); postes.instanceMatrix.array.set(B.postes.subarray(0, p * 16), np * 16); nc += c; np += p;
    }
    carros.count = nc; postes.count = np; carros.visible = nc > 0; postes.visible = np > 0; carros.instanceMatrix.needsUpdate = postes.instanceMatrix.needsUpdate = tinta.needsUpdate = true;
  }

  return {
    get postes() { return postes; },
    vivos,
    /** começo (ou abandono, com nulo) de um salto: o destino `v` ({ x, y, r }) */
    vai(v) { alvo = v && { x: v.x, y: v.y, r: v.r, t: 0, blocos: null }; relogio = 1; },
    passo(dt, x, y) {
      if (!(dt > 0)) return;           // nada antes da partida
      if (!indice) {
        if (!pedindo) { pedindo = true; fetch('dados/malha/indice.json').then(r => r.json()).then(j => { j.tem = new Set(j.blocos); lado = j.lado; porFazer = j.pontes || []; criaInstancias(); aquecimento(); indice = j; }).catch(() => setTimeout(() => (pedindo = false), 5000)); }
        return;
      }
      if (aquece) { if (++quadros < 4) return; esfria(); }
      if (!dadosBR()) return;
      pontes();
      // velocidade da câmera (suavizada); salto de viagem instantânea não conta
      if (ant && Math.hypot(x - ant[0], y - ant[1]) / dt < 400) { const k = Math.min(1, dt * 3); vx += ((x - ant[0]) / dt - vx) * k; vy += ((y - ant[1]) / dt - vy) * k; } else vx = vy = 0;
      ant = [x, y];
      // no máximo um envio à placa de vídeo por quadro, e só com o quadro folgado (ou depois de meio segundo de espera)
      if (solto) { solto.frustumCulled = true; solto = null; }
      if (alvo) { alvo.blocos ||= blocosDoAlvo(); const d = Math.hypot(x - alvo.x, y - alvo.y); if (d < 10) alvo.chegou = true; if (alvo.chegou ? d > 60 : (alvo.t += dt) > 30) alvo = null; }      // vale até sair do destino: solto antes, o bloco da frente seria jogado fora e refeito
      if (fila.length && ((espera += dt) > .5 || dt < .024 || alvo?.blocos.includes(fila[0].userData.dono.chave) && fila[0] === fila[0].userData.dono.chao)) {
        espera = 0; solto = fila.shift(); solto.frustumCulled = false; solto.visible = true; cena.add(solto);
        const B = solto.userData.dono, v = B.velho; if (v) { solto === B.chao ? tiraChao(v) : tiraPlacas(v); if (!v.chao && !v.placas && B.pronto) B.velho = null; }      // antes de terminar, o velho ainda diz quem ele substitui
      }
      if ((relogio += dt) > .25) { relogio = 0; escolhe(x, y); }
      // no salto, o chão que falta no destino: interrompe o que estiver montando e gasta mais do quadro (a tela está trocando de lugar)
      let urgente = false;
      if (alvo) for (const c of alvo.blocos) {
        const B = vivos.get(c); if (!B?.dados || B.temChao) continue; urgente = true;
        const m = montando; if (m && !m.B.naTela) { m.B.g = m.g; montando = null; } else if (m && !alvo.blocos.includes(m.B.chave)) montando = null;      // no meio do canvas não dá para guardar: recomeça depois
        break;
      }
      const t0 = performance.now();
      while (performance.now() - t0 < (urgente ? Math.min(40, Math.max(10, dt * 600)) : dt < .024 || montando?.B.ordem < 250 ? 3 : 1.5)) {      // bloco logo à frente: monta sem poupar
        if (!montando) {
          let B = null, m = 1e9; for (const v of vivos.values()) { const b = v.novo || v, o = v.ordem + (v.novo ? 150 : 0) + (urgente && b.temChao ? 1e4 : 0); if (b.dados && !b.pronto && o < m) { m = o; B = b; } }      // bloco que falta passa à frente do que se refaz; no salto, o chão vem antes do que fica em pé
          if (!B) break; montando = { B, g: B.g || monta(B) }; B.g = null;
        }
        const { B, g } = montando; marco = performance.now(); let r; try { r = g.next(); } catch (e) { console.error('malha', B.chave, e); r = { done: true }; }
        if (r.value === CHAO && urgente) { B.g = g; montando = null; if (!alvo.blocos.some(c => { const v = vivos.get(c); return v?.dados && !v.temChao; })) break; continue; }      // fora do salto, segue direto como um só
        if (r.done) {
          B.pronto = true; B.dados = null; montando = null; mudou = true;
          const v = B.velho; if (v) { if (!B.chao) tiraChao(v); if (!B.placas) tiraPlacas(v); if (!v.chao && !v.placas) B.velho = null; v.novo = null; vivos.set(B.chave, B); }
        }
      }
      for (const B of vivos.values()) if (B.pronto && !B.velho && !B.novo && B.versao !== versao(B) && !zonaEntrando(...volta(B))) refaz(B);      // espera a zona que está entrando ali, para refazer uma vez só
      for (const B of vivos.values()) { const d = dist(B, x, y); if (B.placas && B.placas !== solto) B.placas.visible = d < Q.obj; if (B.chao && B.chao !== solto) B.chao.visible = d < Q.some[1]; }
      instancias(x, y);
      window.malhaInfo = { vivos: vivos.size, montando: !!montando || !!fila.length || [...vivos.values()].some(B => !B.pronto || B.novo), carros: carros.count, postes: postes.count };
    },
  };
}
