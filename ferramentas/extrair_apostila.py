"""Lê a apostila (PDF) e os códigos e gera conteudo/missoes_base.json.
Uso: python extrair_apostila.py <pdf> <pasta_codigos> <pasta_saida>"""
import fitz, sys, re, json, pathlib
pdf, cod, out = sys.argv[1], pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
d = fitz.open(pdf)
L = []  # (pagina, x, y, fonte, tam, cor, texto)
for n, p in enumerate(d):
    linhas = []
    for b in p.get_text('dict')['blocks']:
        if b['type'] == 1:
            linhas.append((n, b['bbox'][0], b['bbox'][1], 'IMG', 0, 0, b['image'], b['ext'])); continue
        for l in b['lines']:
            s = [q for q in l['spans']]
            t = ''.join(q['text'] for q in s)
            if not t.strip() or round(s[0]['size'], 1) == 6.0: continue
            m = max(s, key=lambda q: len(q['text'].strip()))
            linhas.append((n, l['bbox'][0], l['bbox'][1], s[0]['font'], round(s[0]['size'], 1), s[0]['color'], t, m['font']))
    linhas.sort(key=lambda r: (round(r[2] / 3), r[1]))
    L += linhas
blocos, missoes, cur, sec, bloco, fim = [], {}, None, None, None, False
gab_x = {}
def junta(ls):
    """linhas -> parágrafos, pela distância vertical"""
    ps, ant = [], None
    for pg, y, t in ls:
        t = t.strip()
        if ant and pg == ant[0] and y - ant[1] > 19: ps.append(t)
        elif ps: ps[-1] = ps[-1][:-1] + t if re.search(r'[a-zà-ú]-$', ps[-1]) and False else ps[-1] + ' ' + t
        else: ps.append(t)
        ant = (pg, y)
    return ps
i = 0
SEC = {'Teoria': 'teoria', 'Montagem': 'montagem', 'Código': 'codigo', 'Como funciona': 'como', 'Escreva o código': 'desafio', 'Marque X': 'quiz'}
for r in L:
    pg, x, y, f, tam, cor, t = r[:7]
    if pg < 20: continue
    if f == 'IMG':
        if cur:
            nome = f"{cur['id']}_{len(cur['figuras'])}.{r[7]}"; (out / 'figuras' / nome).write_bytes(t); cur['figuras'].append(nome)
        continue
    tt = t.strip()
    if tt.startswith('Gabarito: marque X'): fim = 'x'; cur = None
    if tt.startswith('Gabarito: escreva'): fim = 'c'
    if fim: continue
    m = re.match(r'^([AP]\d{2,3})\s+(.*)$', tt)
    if tam == 15.0 and m:
        cur = dict(id=m[1], titulo=m[2], bloco=bloco, meta=[], teoria=[], montagem=[], saida=[], como=[], desafio=[], criterio=[], quiz=[], figuras=[], outros=[])
        missoes[m[1]] = cur; sec = 'meta'; continue
    if tam > 15.5:
        m = re.match(r'^Bloco (\d+)\. (.*)', tt)
        if m: bloco = int(m[1]); blocos.append([bloco, m[2], []]); cur = None; bt = True
        elif cur is None and blocos and not blocos[-1][2]: blocos[-1][1] += ' ' + tt
        elif cur: cur = None
        continue
    if cur is None:
        if blocos and 'Mono' not in f: blocos[-1][2].append((pg, y, t))
        continue
    if tam == 11.2 and 'Bold' in f and tt in SEC: sec = SEC[tt]; continue
    if sec == 'meta': cur['meta'].append(tt)
    elif sec == 'teoria' or sec == 'como': cur[sec].append((pg, y, t))
    elif sec == 'montagem': cur['montagem'].append((pg, x, y, tt, 'Bold' in f))
    elif sec == 'codigo':
        if tam == 7.9 or cor == 0x4d6b57: cur['saida'].append((pg, y, t.rstrip()))
        elif 'Mono' not in f: cur['outros'].append(tt)
    elif sec == 'desafio':
        if tt.startswith(('Está certo quando', 'Para conferir')) or (cur['criterio'] and tam == 10.4): cur['criterio'].append(tt)
        else: cur['desafio'].append((pg, y, t))
    elif sec == 'quiz':
        cur['quiz'].append((pg, x, y, tt))
# gabarito marque X: três colunas
g, atual, dentro = {}, None, False
for r in L:
    if r[3] == 'IMG': continue
    pg, x, y, f, tam, cor, t = r[:7]; tt = t.strip()
    if tt.startswith('Gabarito: marque X') and pg > 100: dentro = True; continue
    if tt.startswith('Gabarito: escreva') and pg > 100: break
    if not dentro: continue
    if tt in ('Projeto', 'Resposta', 'Por quê', 'Robótica', 'Python'): continue
    g.setdefault(pg, []).append((y, x, tt))
gab = {}
for pg, ls in sorted(g.items()):
    ids = sorted((y, t) for y, x, t in ls if re.match(r'^[AP]\d{2,3}$', t) and x < 60)
    for y, x, t in sorted(ls):
        if x < 60: continue
        dono = [a for a in ids if a[0] <= y + 3]
        if dono: k = dono[-1][1]
        else: k = ult   # continuação da página anterior
        gab.setdefault(k, {}).setdefault(round(x), []).append(t)
    if ids: ult = ids[-1][1]
saida = []
for k, m in missoes.items():
    q = m['quiz']; alt = [a for a in q if a[1] > 44]; per = [a for a in q if a[1] <= 44]
    x_alt = []
    for pg, x, y, t in alt:
        if x_alt and pg == x_alt[-1][0] and y - x_alt[-1][1] < 17: x_alt[-1][2] += ' ' + t; x_alt[-1][1] = y
        else: x_alt.append([pg, y, t])
    linhas = []
    for pg, x, y, t, b in m['montagem']:
        if b and t in ('De', 'Para'): continue
        if x < 150:
            if linhas and pg == linhas[-1][2] and y - linhas[-1][3] < 15: linhas[-1][0] += ' ' + t
            else: linhas.append([t, '', pg, y])
            linhas[-1][3] = y
        elif linhas: linhas[-1][1] = (linhas[-1][1] + ' ' + t).strip()
    meta, campos = [], {}
    for t in m['meta']:
        a = re.match(r'^(Material|Assunto|Bibliotecas?|Aten[cç][aã]o|[A-ZÀ-Ú][a-zà-ú]+):\s*(.*)', t)
        if a: campos[a[1]] = a[2]; uk = a[1]
        elif campos: campos[uk] += ' ' + t
    arq = cod / ('robotica/%s/%s.ino' % (k, k) if k[0] == 'A' else 'python/%s.py' % k)
    sol = cod / ('python/solucoes/%s_solucao.py' % k)
    cols = [' '.join(v) for _, v in sorted(gab.get(k, {}).items())]
    saida.append(dict(id=k, titulo=m['titulo'], bloco=m['bloco'], campos=campos, teoria=junta(m['teoria']), montagem=[[a, b] for a, b, _, _ in linhas],
        codigo=arq.read_text(), saida='\n'.join(t for _, _, t in m['saida']), como=junta(m['como']), desafio=' '.join(junta(m['desafio'])),
        criterio=re.sub(r'^(Está certo quando|Para conferir):\s*', '', ' '.join(m['criterio'])), pergunta=' '.join(a[3] for a in per),
        alternativas=[a[2] for a in x_alt], resposta=cols[0] if cols else '', porque=cols[1] if len(cols) > 1 else '',
        solucao=sol.read_text() if sol.exists() else '', figuras=m['figuras'], outros=m['outros']))
json.dump(dict(blocos=[dict(numero=a, titulo=b, texto=junta(c)) for a, b, c in blocos], missoes=saida), open(out / 'missoes_base.json', 'w'), ensure_ascii=False, indent=1)
norm = lambda s: re.sub(r'\W+', '', s).lower()
print(len(saida), 'missoes', len(blocos), 'blocos')
for m in saida:
    e = []
    if len(m['alternativas']) != 3: e.append(f"alts={m['alternativas']}")
    if sum(norm(a) == norm(m['resposta']) for a in m['alternativas']) != 1: e.append(f"resp={m['resposta']!r} de {m['alternativas']}")
    for c in ('teoria', 'como', 'desafio', 'criterio', 'pergunta', 'porque'):
        if not m[c]: e.append('sem ' + c)
    if m['id'][0] == 'A' and not m['montagem']: e.append('sem montagem')
    if m['outros']: e.append('outros=' + str(m['outros']))
    if e: print(m['id'], '; '.join(e))
