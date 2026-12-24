"""Junta as saídas reais dos 100 programas Python e diz como cada desafio é conferido -> conteudo/conferencias.json"""
import json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / 'conteudo'
S = {}
for f in sorted(R.glob('.saidas_*.json')): S.update(json.loads(f.read_text()))
NUM = re.compile(r'-?\d{1,3}(?:\.\d{3})+,\d+|-?\d+(?:[.,]\d+)?')
def valor(t):
    t = t.replace('.', '').replace(',', '.') if re.fullmatch(r'-?\d{1,3}(\.\d{3})+,\d+', t) else t.replace(',', '.')
    return float(t)
faixa = lambda *f: {'tipo': 'faixa', 'faixas': [list(x) for x in f]}
nums = lambda *n, tol=0.011: {'tipo': 'saida', 'numeros': [{'v': v, 'tol': tol} for v in n], 'palavras': []}
pal = lambda *p, min=None: {'tipo': 'saida', 'numeros': [], 'palavras': list(p), 'min': min or len(p)}
GUIA = {'tipo': 'guiado'}
E = {'P06': pal('True', 'False', 'False'), 'P08': nums(208827064576), 'P25': faixa((.24, .42), (24, 42)), 'P27': faixa((.30, .36)), 'P46': nums(1.96), 'P50': faixa((1500, 3000)), 'P52': faixa((25.5, 26.6)), 'P54': faixa((60, 70)), 'P64': GUIA,
     'P66': nums(108.83, 20.83), 'P67': faixa((53, 53.4), (.53, .534)), 'P69': faixa((22, 30), (.22, .30)), 'P73': faixa((3, 3.12)), 'P74': faixa((1.4, 1.55)), 'P76': faixa((51.5, 54.5)), 'P77': faixa((.2, .3)), 'P78': GUIA, 'P79': nums(0, 0, 1, 1), 'P80': GUIA,
     'P81': pal('não sei'), 'P84': faixa((.399, .551)), 'P86': pal('pix', 'prêmio', 'link', 'clique', 'confirme', 'urgente', min=2), 'P87': pal('revisar'), 'P89': GUIA, 'P91': GUIA, 'P93': GUIA, 'P94': GUIA, 'P95': GUIA, 'P97': nums(0, 1, 1, 0), 'P98': faixa((.93, 1), (93, 100)), 'P99': faixa((.9, 1), (90, 100), (216, 240)), 'P100': GUIA}
saida = {}
for k, v in S.items():
    novo = v['solucao'][len(v['base']):] if v['solucao'].startswith(v['base']) else ''
    if k in E: c = E[k]
    else:
        n, p = [], []
        for l in novo.strip().split('\n'):
            ns = NUM.findall(l)
            if ns: n += [{'v': valor(x), 'tol': 0.011} for x in ns]
            else: p.append(l.strip().strip("[]'"))
        c = {'tipo': 'saida', 'numeros': n, 'palavras': p, 'min': len(p)}; assert n or p, k
    saida[k] = {'saida': v['base'].rstrip('\n'), 'varia': v['varia'], 'confere': c}
assert len(saida) == 100
(R / 'conferencias.json').write_text(json.dumps(saida, ensure_ascii=False, indent=1))
g = [k for k in saida if saida[k]['confere']['tipo'] == 'guiado']; print(100 - len(g), 'conferidos sozinhos; guiados:', g)
