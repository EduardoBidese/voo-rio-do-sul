"""Cor única do telhado de barro nas zonas medidas nas ortofotos da prefeitura (2012 e 2022), que saem apagadas.
  python -X utf8 _scripts/telhado_cor.py site/z21.js [...]      (rodar depois do gen.py; --ver: só conta, não grava)
  nos gen.py:  sys.path.insert(0, <cópia>/_scripts); from telhado_cor import aplica_arquivo; aplica_arquivo(arq)
Regra (só barro, só o campo da cor do telhado de D):
  1. telhado medido na ortofoto de 2012 (onde a de 2022 é branca) primeiro vai para o padrão de 2022: matiz -4 graus, saturação x1,21, brilho igual
     (1238 prédios que aparecem nas duas; 391 de barro: erro mediano RGB 44,6 -> 39,5, desvio de saturação 0,050 -> 0,002).
  Zona cuja mediana já é 0,46 ou mais não muda.
  2. a zona inteira sobe para o alvo comum: saturação mediana 0,48 (a de 2022 é 0,30; as desenhadas à mão, 0,49 a 0,58), matiz 17 (sem descer de 14: senão o avermelhado vira vinho), brilho 0,54.
     A subida vale por inteiro até saturação 0,36, some em 0,62 (o que já é laranja não muda) e nunca passa de 0,20.
Cinza, claro e escuro não mudam. Repetível: _scripts/telhados_originais.json guarda a cor original; rodar de novo parte dela, não da corrigida."""
import colorsys, json, sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
CIDADE = next(p for p in (AQUI.parent.parent / 'cidade', AQUI.parent / 'cache' / 'cidade', AQUI) if (p / 'cores_telhado.py').exists())
sys.path.insert(0, str(CIDADE))
import cores_telhado as ct

DH12, RS12 = -4.0, 1.21
ALVO_H, ALVO_S, ALVO_V = 17.0, .48, .54


def hsv(c):
    h, s, v = colorsys.rgb_to_hsv(*(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)))
    return [(h * 360 + 180) % 360 - 180, s, v]


def hexa(h, s, v):
    return '%02x%02x%02x' % tuple(round(255 * c) for c in colorsys.hsv_to_rgb((h % 360) / 360, min(1, s), min(1, v)))


def e_barro(c, tipo):
    h, s, v = hsv(c)
    piso = {'s': .35, 'a': .35, 'p': .28, 't': .28}.get(tipo, .20)   # galpão, abrigo e laje: ferrugem e sujeira não viram telha
    return tipo != 'z' and -20 <= h <= 38 and s >= piso and v >= .25


def de_2012(anel):
    return bool(ct.fora_de_2022(ct.recorte(ct.miolo(anel), ct.BL, 0, ct.M2, ct.bloco22))) if anel else False


def mediana(v):
    v = sorted(v); n = len(v)
    return (v[n // 2] + v[(n - 1) // 2]) / 2


def predios(texto):
    """(chave, tipo, contorno, índice do campo, cor, ini, fim) de cada prédio de D com telhado pintado."""
    vistos = {}
    for v, ini, fim in ct.itens(texto, 'D'):
        anel = ct.anel_de(v); n = isinstance(v[0], int); i = 3 if n else 2
        if not anel or not isinstance(v[i], str) or len(v[i]) != 6: continue
        k = '%.1f,%.1f' % (sum(p[0] for p in anel) / len(anel), sum(p[1] for p in anel) / len(anel))
        vistos[k] = vistos.get(k, 0) + 1
        if vistos[k] > 1: k += f'#{vistos[k]}'
        yield k, v[1] if n else v[0], anel, i, v[i], ini, fim


def aplica_arquivo(arq, ver=False):
    arq = Path(arq).resolve()
    reg = arq.parent.parent / '_scripts' / 'telhados_originais.json'
    todo = json.loads(reg.read_text(encoding='utf-8')) if reg.exists() else {}
    antes = todo.get(arq.stem, {})
    texto = arq.read_bytes().decode('utf-8')
    L = []
    for k, tipo, anel, i, cor, ini, fim in predios(texto):
        g = antes.get(k)                                  # [original, corrigida, veio de 2012]
        orig, velha = (g[0], g[2]) if g and cor in g[:2] else (cor, None)
        if not e_barro(orig, tipo): continue
        foto12 = de_2012(anel) if velha is None else bool(velha)
        h, s, v = hsv(orig)
        L.append((k, orig, foto12, h, s, v, i, cor, ini, fim))
    conta = {'barro': len(L), 'de 2012': sum(x[2] for x in L), 'mudados': 0}
    if not L: return conta
    peso = lambda s: min(1, max(0, (.62 - s) / .26))
    ja = mediana([x[4] for x in L]) >= ALVO_S - .02       # zona que já está no alvo, com folga de 0,02 (Z12 e Z26), fica como está
    if not ja:                                            # o de 2012 vai primeiro para o padrão de 2022
        L = [(x[0], x[1], x[2], x[3] + (DH12 if x[2] else 0), x[4] * (1 + (RS12 - 1) * peso(x[4]) if x[2] else 1), *x[5:]) for x in L]
    mh, ms, mv = (mediana([x[j] for x in L]) for j in (3, 4, 5))
    ds = 0 if ja else min(.20, max(0, ALVO_S - ms)); dh = min(0, max(-5, ALVO_H - mh)); fv = min(1.08, max(.95, ALVO_V / mv))
    conta.update(sat=f'{mediana([hsv(x[1])[1] for x in L]):.2f}', ds=round(ds, 3))
    trocas, novo_reg = [], {}
    for k, orig, foto12, h, s, v, i, cor, ini, fim in L:
        w = peso(s)
        nova = orig if ja else hexa(max(h + dh * w, min(h, 14)), s + ds * w, v * (1 + (fv - 1) * w))
        novo_reg[k] = [orig, nova, int(foto12)]
        conta['mudados'] += nova != orig
        if nova != cor: trocas.append((ini, fim, ct.troca_campo(texto[ini:fim], i, nova)))
    for ini, fim, novo in sorted(trocas, reverse=True): texto = texto[:ini] + novo + texto[fim:]
    conta['sat depois'] = f"{mediana([hsv(x[1])[1] for x in novo_reg.values()]):.2f}"
    conta['gravados agora'] = len(trocas)
    if not ver:
        if trocas: arq.write_bytes(texto.encode('utf-8'))
        todo[arq.stem] = novo_reg
        reg.write_text('{\n' + ',\n'.join(f'{json.dumps(z)}: {json.dumps(todo[z], separators=(",", ":"))}' for z in sorted(todo)) + '\n}\n', encoding='utf-8', newline='\n')
    return conta


if __name__ == '__main__':
    for a in [a for a in sys.argv[1:] if a != '--ver']:
        print(Path(a).stem, aplica_arquivo(a, '--ver' in sys.argv), flush=True)
