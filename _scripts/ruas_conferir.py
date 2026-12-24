"""Quantos objetos de posição fixa das zonas caem na pista com as ruas de um ramo, depois dos cortes que cada zona já faz na montagem.
  python -X utf8 C:/Users/epuhl/source/repos/projetos/voo-rio-do-sul/cache/cidade/peso.py python -X utf8 _scripts/ruas_conferir.py ruas2
  --onde    lista as coordenadas
  --cortes  conta também o que a montagem já corta
Vale para os site/zNN.js desta cópia; zona que só existe em cache/z-ZNN entra de lá. Supõe que `ruas_zonas.py` será rodado na integração
(usa as ruas novas do ramo, não a `const RUAS` gravada) e diz quantas cópias ele ainda vai reescrever. Não abre navegador."""
import json, math, re, subprocess, sys
from pathlib import Path
import ruas_zonas as R

AQUI = Path(__file__).resolve().parent.parent
CACHE = AQUI.parent      # cache/, onde moram as cópias das zonas
CHAO = ("PATIOS", "TERRENOS", "LOTES", "PISOS")
# folga (m) entre o ponto e a borda da pista abaixo da qual o objeto conta
FOLGAS = {"MUROS": .25, "CARROS": .7, "CAMINHOES": 1.2, "PORTOES": .3, "ARVORES": .3, "VERDE_Z": .3, "MATA": .3, "PILHAS": .6, "TOTENS": .3}
NOMES = {"MUROS": "muro (m)", "CARROS": "carro", "CAMINHOES": "caminhão", "PORTOES": "portão", "ARVORES": "árvore", "VERDE_Z": "árvore", "MATA": "mata",
         "PILHAS": "pilha", "TOTENS": "totem", "PATIOS": "piso (m²)", "TERRENOS": "piso (m²)", "LOTES": "piso (m²)", "PISOS": "piso (m²)"}
# o que cada zona já tira da pista na montagem (olhado no desenho de cada uma); zona fora daqui: nada é dado como cortado
P = {"MUROS", "PATIOS", "VERDE_Z", "ARVORES"}
CORTA = {"z01": {"MUROS", "TERRENOS"}, "z02": {"MUROS", "LOTES"}, "z03": {"MUROS", "CARROS", "ARVORES", "LOTES"}, "z04": {"MUROS", "TERRENOS"},
         "z05": {"MUROS", "TERRENOS"}, "z06": {"MUROS", "TERRENOS", "MATA"}, "z07": P | {"CARROS"}, "z08": P | {"CARROS", "PORTOES"},
         "z09": P, "z10": P, "z11": P, "z12": P | {"CARROS"}, "z13": P | {"CARROS"}, "z14": {"MUROS", "ARVORES", "PISOS", "CARROS"}, "z15": P | {"CARROS"}, "z16": P, "z26": P | {"CARROS", "MATA"}, "z29": P | {"CARROS", "MATA"}, "z22": P | {"CARROS", "MATA"}, "z25": P | {"CARROS"}, "z17": P | {"CARROS", "MATA"}, "z18": P,
         "z24": P | {"CARROS"}, "z28": P}
# listas que a zona não desenha soltas (o portão sai junto com o muro)
JUNTO = ("PORTOES",)
JS = r"""
const fs=require('fs'), out={};
for(const [z,d] of JSON.parse(fs.readFileSync(0,'utf8'))){
  const s=fs.readFileSync(d,'utf8'); out[z]={}; globalThis.BEIRA=[]; globalThis.naBeira=p=>p;
  const o=/^const OBRA = (.*?);(?:\s*\/\/.*)?\r?$/m.exec(s); if(o) globalThis.OBRA=eval('('+o[1]+')');
  for(const n of %s){
    const m=new RegExp(`^(?:export )?(?:const|let) ${n} = \\[`,'m').exec(s); if(!m) continue;
    let i=m.index+m[0].length-1, p=0, q=null, j=i;
    for(;j<s.length;j++){const c=s[j]; if(q){if(c==='\\')j++; else if(c===q)q=null; continue} if(c==="'"||c==='"'||c==='`'){q=c;continue}
      if(c==='/'&&s[j+1]==='/'){while(s[j]!=='\n')j++; continue} if(c==='/'&&s[j+1]==='*'){j=s.indexOf('*/',j)+1; continue}
      if('[{('.includes(c))p++; else if(']})'.includes(c)){p--; if(!p)break}}
    try{out[z][n]=eval('('+s.slice(i,j+1)+')')}catch(e){out[z][n]={erro:e.message}}
  }
}
process.stdout.write(JSON.stringify(out));
"""


def arquivos():
    A = {f.stem: f for f in (AQUI / "site").glob("z[0-9]*.js")}
    for d in ([] if "--so-site" in sys.argv else CACHE.glob("z-Z*")):
        z = d.name[2:].lower()
        if re.fullmatch(r"z\d+", z) and z not in A and (d / "site" / f"{z}.js").exists(): A[z] = d / "site" / f"{z}.js"
    return dict(sorted(A.items()))


def indice(S):
    G = {}
    for a, b, w in S:
        e = w / 2 + 4
        for i in range(int((min(a[0], b[0]) - e) // 25), int((max(a[0], b[0]) + e) // 25) + 1):
            for j in range(int((min(a[1], b[1]) - e) // 25), int((max(a[1], b[1]) + e) // 25) + 1): G.setdefault((i, j), []).append((a, b, w))
    return lambda p: min((R.dseg(p, a, b) - w / 2 for a, b, w in G.get((int(p[0] // 25), int(p[1] // 25)), ())), default=99)


def den(r, x, y):
    c = False
    for i in range(len(r)):
        a, b = r[i - 1], r[i]
        if (a[1] > y) != (b[1] > y) and x < a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]): c = not c
    return c


def muro(z, m):
    if z == "z02": return [(m[2], m[3]), (m[4], m[5])]
    if z == "z03": return [(m[0], m[1]), (m[2], m[3])]
    return next(x for x in m if isinstance(x, list))


def poligono(t):
    if isinstance(t[0], list) and isinstance(t[0][0], (int, float)): return t
    return next(x for x in t if isinstance(x, list))


def caem(z, nome, lista, folga):
    """[(medida, x, y)] do que está na pista"""
    H = []
    for t in lista:
        if nome == "MUROS":
            L = muro(z, t); pts = []
            for a, b in zip(L, L[1:]):
                n = max(1, int(math.dist(a, b) / .5)); pts += [(a[0] + (b[0] - a[0]) * (k + .5) / n, a[1] + (b[1] - a[1]) * (k + .5) / n, math.dist(a, b) / n) for k in range(n)]
            q = [p for p in pts if folga(p) < FOLGAS[nome]]
            if sum(p[2] for p in q) >= 1: H.append((sum(p[2] for p in q), *q[len(q) // 2][:2]))
        elif nome in CHAO:
            r = poligono(t); X, Y = [p[0] for p in r], [p[1] for p in r]
            q = [(x + .5, y + .5) for x in range(int(min(X)) - 1, int(max(X)) + 1) for y in range(int(min(Y)) - 1, int(max(Y)) + 1) if den(r, x + .5, y + .5) and folga((x + .5, y + .5)) < 0]
            if len(q) >= 3: H.append((len(q), *q[len(q) // 2]))
        else:
            p = (t[1], t[2]) if isinstance(t[0], str) else (t[0], t[1])
            if folga(p) < FOLGAS[nome]: H.append((1, *p))
    return sorted(H, reverse=True)


def main():
    a = sys.argv[1:]; onde, tudo = "--onde" in a, "--cortes" in a; ref = next((x for x in a if not x.startswith("--")), None)
    if not ref: sys.exit(__doc__)
    le = R.fonte(ref); S = R.malha(le); nomes = json.loads(le("ruas.json"))
    avs = [((s[i], s[i + 1]), (s[i + 2], s[i + 3])) for n, l in nomes if "Oscar Barcelos" in n or "Aristiliano" in n for s in l for i in range(0, len(s) - 2, 2)]
    zonas = json.loads((AQUI / "site" / "dados" / "zonas.json").read_text(encoding="utf8"))["z"]
    A = arquivos(); listas = list(FOLGAS) + list(CHAO)
    lit = json.loads(subprocess.run(["node", "-e", JS % json.dumps(listas)], input=json.dumps([[z, str(f)] for z, f in A.items()]), capture_output=True, text=True, encoding="utf8", check=True).stdout)
    total = 0
    print(f"pista de `{ref}`: o que ainda cai dentro depois dos cortes da montagem")
    for z in A:
        dela = A[z].parent / "dados" / "zonas.json"      # zona que só existe numa cópia: o contorno dela está lá
        todas = zonas if any(q["id"] == z for q in zonas) else json.loads(dela.read_text(encoding="utf8"))["z"]
        if z not in R.RETANGULOS and not any(q["id"] == z for q in todas): print(f"{z}: sem contorno em zonas.json, não conferida"); continue
        folga = indice(R.trechos(z, S, R.retangulo(z, todas), avs)); soma = {}; lugares = []
        for nome, v in lit[z].items():
            if isinstance(v, dict): print(f"{z}: não li {nome} ({v['erro']})"); continue
            if not tudo and (nome in CORTA.get(z, ()) or nome in JUNTO and "PORTOES" not in CORTA.get(z, ())): continue
            H = caem(z, nome, v, folga)
            if H:
                soma[NOMES[nome]] = soma.get(NOMES[nome], 0) + sum(h[0] for h in H)
                lugares.append(f"    {nome}: " + " ".join(f"({x:.0f},{y:.0f})" for _, x, y in H[:20]))
        total += bool(soma)
        print(f"{z}: " + (", ".join(f"{k} {v:.0f}" for k, v in soma.items()) or "nada") + ("" if z in CORTA else "  [zona sem ficha de cortes]"))
        if onde and lugares: print("\n".join(lugares))
    r = subprocess.run([sys.executable, "-X", "utf8", str(AQUI / "_scripts" / "ruas_zonas.py"), "--check", "--ruas", ref], capture_output=True, text=True, encoding="utf8")
    velhas = [l.split(":")[0] for l in r.stdout.splitlines() if "VELHA" in l]
    print(f"{total} zonas com algo na pista. ruas_zonas.py ainda vai reescrever {len(velhas)} cópias desta pasta: {', '.join(velhas) or 'nenhuma'}")


if __name__ == "__main__": main()
