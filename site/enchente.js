// Enchente: a superfície da água é um perfil que desce ao longo do rio mais o nível da régua, e só chega aonde existe caminho desde o rio.
// O rio desenhado vem do levantamento de 2012, que o traz alto (perto de 7 m na régua): abaixo disso nada muda na cena, e com a enchente desligada tudo fica como sempre foi.
// Tudo vem de dados/enchente.bin (_scripts/enchente.py) e dados/enchentes.json, carregados só quando o painel abre. Fechada, não desenha nada.
import * as THREE from './vendor/three.min.js';

const R = 5200, N = 1301, G = 131, TETO = 25, SECO = 5.5;      // SECO: abaixo deste nível a água não sai do leito desenhado em lugar nenhum
/** uniforms que os materiais de carro e gente leem para sair da área alagada (uCheia = nível na régua, em metros; 0 = sem enchente) */
export const uEnchente = { uCheia: { value: 0 }, uSobe: { value: null } };

export function criaEnchente({ cena, Z, zBase, remendo, binario, baixa }) {
  let sup, sobe, malha, dados, carga, nivel = 0, de = 0, alvo = 0, t = 1, dur = 1;
  const calmo = matchMedia('(prefers-reduced-motion:reduce)');
  const supEm = (x, y) => { const a = Math.min(129.9999, Math.max(0, (x + R) / 80)), b = Math.min(129.9999, Math.max(0, (y + R) / 80)), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * G + i; return (sup[k] * (1 - f) + sup[k + 1] * f) * (1 - g) + (sup[k + G] * (1 - f) + sup[k + G + 1] * f) * g; };
  function monta(b) {
    sup = new Float32Array(G * G); for (let k = 0; k < sup.length; k++) sup[k] = ((b[k] << 8) + b[sup.length + k]) / 100 - 50;
    sobe = new Float32Array(N * N); const meio = new Uint16Array(N * N), menor = new Float32Array(130 * 130).fill(99);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const e = b[2 * G * G + k]; sobe[k] = e === 255 ? TETO : Math.min(TETO, Z[k] / 50 + zBase - supEm(i * 8 - R, j * 8 - R) + e * .05); meio[k] = THREE.DataUtils.toHalfFloat(sobe[k]);
      for (const a of i % 10 || !i ? [i / 10 | 0] : [i / 10 - 1, i / 10]) for (const c of j % 10 || !j ? [j / 10 | 0] : [j / 10 - 1, j / 10]) if (a < 130 && c < 130) menor[c * 130 + a] = Math.min(menor[c * 130 + a], sobe[k]);
    }
    const tx = new THREE.DataTexture(meio, N, N, THREE.RedFormat, THREE.HalfFloatType); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true; uEnchente.uSobe.value = tx;
    // superfície de 80 em 80 m, só nos quadros que algum dia alagam
    const max = dados.maximo + .1, pos = new Float32Array(G * G * 3), v = []; for (let j = 0, k = 0; j < G; j++) for (let i = 0; i < G; i++, k++) { pos[k * 3] = i * 80 - R; pos[k * 3 + 1] = sup[k]; pos[k * 3 + 2] = R - j * 80; }
    for (let j = 0; j < 130; j++) for (let i = 0; i < 130; i++) if (menor[j * 130 + i] < max) { const a = j * G + i; v.push(a, a + 1, a + G + 1, a, a + G + 1, a + G); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(v);
    const m = remendo(new THREE.MeshBasicMaterial({ transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 'enchente', uEnchente, {
      vCab: 'uniform float uCheia;',
      // de longe o chão é desenhado com menos pontos: a água ganha até 1,5 m para ele não furar a superfície
      vPos: 'transformed.y += uCheia; transformed.y += 1.5 * smoothstep(900., 2600., distance(transformed, cameraPosition));',
      fCab: 'uniform float uCheia; uniform highp sampler2D uSobe; float gFundo;',
      fCor: `gFundo = uCheia - texture2D(uSobe, (vec2(vWP.x, -vWP.z) + ${R + 4}.) / ${N * 8}.).r; if (gFundo <= 0.) discard; diffuseColor.a = smoothstep(0., .22, gFundo) * mix(.86, .97, smoothstep(.2, 1.6, gFundo));`,
      fLuz: `
        vec3 V = cameraPosition - vWP; float dCam = length(V); V /= dCam; float am = .04 * exp(-dCam / 420.) + .003 * exp(-dCam / 2500.);
        vec2 p = vWP.xz; float e = .35;
        #define ONDA(q) (ru2((q) * .55 + uTempo * vec2(.35, .2)) + .5 * ru2((q) * 1.7 - uTempo * vec2(.3, .5)))
        vec3 nA = vec3(0., 1., 0.); if (dCam < 1500.) { float o0 = ONDA(p); nA = normalize(vec3((o0 - ONDA(p + vec2(e, 0.))) * am / e * 6., 1., (o0 - ONDA(p + vec2(0., e))) * am / e * 6.)); }
        vec3 Rf = reflect(-V, nA); Rf.y = abs(Rf.y); float fr = .025 + .975 * pow(1. - max(dot(V, nA), 0.), 5.);
        vec3 lama = vec3(.209, .162, .079) * (.9 + .2 * ru2(p * .021 + 3.)) * (1. - .93 * uNoite) + vec3(.004, .009, .024) * uNoite;
        outgoingLight = mix(lama, pow(ceu(Rf), vec3(2.2)), clamp(fr, 0., .85)) + vec3(1., .9, .7) * pow(max(dot(Rf, SOL), 0.), 260.) * .9 * (1. - uNoite);` });
    malha = new THREE.Mesh(g, m); malha.frustumCulled = false; malha.renderOrder = 1.5; malha.visible = false; malha.matrixAutoUpdate = false; cena.add(malha);
  }
  function poe(h) { nivel = h > SECO ? h : 0; uEnchente.uCheia.value = nivel; if (malha) malha.visible = nivel > 0; }
  return {
    carrega: () => carga ||= Promise.all([binario('enchente.bin'), baixa('dados/enchentes.json').then(b => b.text())]).then(([b, j]) => { dados = JSON.parse(j); monta(b); return dados; }).catch(e => { carga = null; throw e; }),
    /** leva a água até o nível h da régua (0 = rio normal); seg = 0 muda na hora */
    vai(h, seg = 5) { if (!sobe) return; alvo = h; de = nivel || SECO; dur = calmo.matches ? 0 : seg; t = dur ? 0 : 1; if (!dur) poe(h); },
    passo(dt) { if (t >= 1) return false; t = Math.min(1, t + dt / dur); poe(t < 1 ? de + (Math.max(alvo, SECO) - de) * t * t * (3 - 2 * t) : alvo); return true; },
    /** altura da água em (x, y), ou -Infinity no seco */
    agua(x, y) {
      if (!nivel) return -Infinity; const a = Math.min(1299.999, Math.max(0, (x + R) / 8)), b = Math.min(1299.999, Math.max(0, (y + R) / 8)), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * N + i;
      return (sobe[k] * (1 - f) + sobe[k + 1] * f) * (1 - g) + (sobe[k + N] * (1 - f) + sobe[k + N + 1] * f) * g < nivel ? supEm(x, y) + nivel : -Infinity;
    },
    get nivel() { return nivel; }, get alvo() { return alvo; }, get dados() { return dados; }, get malha() { return malha; },
  };
}
