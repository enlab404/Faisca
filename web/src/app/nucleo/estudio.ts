export interface Conjunto { id: string; nome: string; pergunta: string; tipo: 'numero' | 'classe'; alvo: string; gera: string }
/** Conjuntos fictícios. Cada um nasce com falhas de propósito para a etapa de limpeza ter trabalho. */
export const CONJUNTOS: Conjunto[] = [
  { id: 'luz', nome: 'Conta de luz', tipo: 'numero', alvo: 'conta', pergunta: 'Quanto virá a conta de luz do mês, em reais?', gera: `n=400\nd=pd.DataFrame({'banho_min':g.integers(5,60,n),'tv_horas':g.uniform(0,8,n).round(1),'lampadas':g.integers(3,15,n),'dias_quentes':g.integers(0,30,n)})\nd['conta']=(28+d.banho_min*1.9+d.tv_horas*4.2+d.lampadas*1.6+d.dias_quentes*1.3+g.normal(0,7,n)).round(2)` },
  { id: 'compra', nome: 'Compra por impulso', tipo: 'classe', alvo: 'tipo', pergunta: 'Esta compra foi por impulso ou planejada?', gera: `n=500\nd=pd.DataFrame({'preco':g.gamma(2,60,n).round(2),'dias_pensando':g.integers(0,30,n),'promocao':g.integers(0,2,n),'ja_tem_parecido':g.integers(0,2,n)})\nz=1.2-0.22*d.dias_pensando+1.1*d.promocao+1.3*d.ja_tem_parecido-0.002*d.preco+g.normal(0,.7,n)\nd['tipo']=np.where(z>0,'impulso','planejada')` },
  { id: 'rega', nome: 'Hora de regar', tipo: 'classe', alvo: 'acao', pergunta: 'Com a leitura dos sensores, a planta precisa de água agora?', gera: `n=450\nd=pd.DataFrame({'umidade_solo':g.integers(150,900,n),'temperatura':g.uniform(14,38,n).round(1),'luz':g.integers(0,1024,n)})\nz=(470-d.umidade_solo)/90+(d.temperatura-26)/6+g.normal(0,.5,n)\nd['acao']=np.where(z>0,'regar','esperar')` },
  { id: 'gastos', nome: 'Perfis de gasto', tipo: 'numero', alvo: 'lazer', pergunta: 'Que perfis de gasto aparecem entre 300 pessoas inventadas?', gera: `c=np.array([[600,120,90,60],[350,260,340,80],[420,150,120,390]])\nk=g.integers(0,3,300)\nd=pd.DataFrame((c[k]+g.normal(0,45,(300,4))).clip(10).round(2),columns=['mercado','transporte','lazer','estudo'])\nd.loc[g.choice(300,5,replace=False),'lazer']*=6` } ];
export const ALGOS: [string, string, 'numero' | 'classe' | 'sem', string][] = [ ['linear', 'Regressão linear', 'numero', 'LinearRegression()'], ['logistica', 'Regressão logística', 'classe', 'LogisticRegression(max_iter=1000)'], ['knn', 'k-NN (vizinhos)', 'classe', 'KNeighborsClassifier(n_neighbors=5)'], ['knnr', 'k-NN (vizinhos)', 'numero', 'KNeighborsRegressor(n_neighbors=5)'], ['arvore', 'Árvore de decisão', 'classe', 'DecisionTreeClassifier(max_depth=4, random_state=0)'], ['arvorer', 'Árvore de decisão', 'numero', 'DecisionTreeRegressor(max_depth=4, random_state=0)'], ['floresta', 'Floresta', 'classe', 'RandomForestClassifier(n_estimators=60, random_state=0)'], ['florestar', 'Floresta', 'numero', 'RandomForestRegressor(n_estimators=60, random_state=0)'], ['bayes', 'Naive Bayes', 'classe', 'GaussianNB()'], ['rede', 'Rede neural pequena', 'classe', 'MLPClassifier(hidden_layer_sizes=(12,), max_iter=1500, random_state=0)'], ['reder', 'Rede neural pequena', 'numero', 'MLPRegressor(hidden_layer_sizes=(16,), max_iter=2500, solver="lbfgs", random_state=0)'], ['kmeans', 'k-means (grupos)', 'sem', ''], ['pca', 'PCA (resumo em 2 eixos)', 'sem', ''], ['anomalia', 'Detecção de anomalias', 'sem', ''] ];
const IMP: Record<string, string> = { linear: 'linear_model', logistica: 'linear_model', knn: 'neighbors', knnr: 'neighbors', arvore: 'tree', arvorer: 'tree', floresta: 'ensemble', florestar: 'ensemble', bayes: 'naive_bayes', rede: 'neural_network', reder: 'neural_network' };
const ESCALA = new Set(['logistica', 'knn', 'knnr', 'rede', 'reder']);
export const EXPORTA = new Set(['linear', 'logistica', 'arvore', 'arvorer']);
export const preparo = (c: Conjunto | null, csv: string) => c ? `import numpy as np, pandas as pd\ng=np.random.default_rng(7)\n${c.gera}\nd=pd.concat([d,d.iloc[:6]],ignore_index=True)\nd.loc[g.choice(len(d),9,replace=False),d.columns[0]]=np.nan\nd.to_csv('dados.csv',index=False)\ndel d,g\n` : `open('dados.csv','w',encoding='utf-8').write(${JSON.stringify(csv)})\n`;
/** O código de cada passo. O aluno pode editar todos. */
export function passos(alvo: string, tipo: 'numero' | 'classe', algo: string): string[] {
  const a = ALGOS.find(x => x[0] === algo)!, sem = a[2] === 'sem', cl = a[3].split('(')[0], esc = ESCALA.has(algo), dummy = tipo === 'classe' ? 'DummyClassifier(strategy="most_frequent")' : 'DummyRegressor(strategy="mean")';
  const dados = `import pandas as pd\n\ndados = pd.read_csv("dados.csv")\nprint(f"{len(dados)} linhas e {len(dados.columns)} colunas")\nprint(dados.head())\n`;
  const limpeza = `print("Vazios por coluna:")\nprint(dados.isna().sum())\nprint("Linhas repetidas:", dados.duplicated().sum())\n\ndados = dados.drop_duplicates().dropna()\nprint("Sobraram", len(dados), "linhas")\n` + (sem ? `X = dados.select_dtypes("number")\n` : `\nalvo = "${alvo}"\nX = dados.drop(columns=[alvo]).select_dtypes("number")\ny = dados[alvo]\n`);
  if (algo === 'kmeans') return [dados, limpeza, `from sklearn.cluster import KMeans\nfrom sklearn.preprocessing import StandardScaler\n\nescala = StandardScaler().fit(X)\nZ = escala.transform(X)\nmodelo = KMeans(n_clusters=3, n_init=10, random_state=0).fit(Z)\nbase = KMeans(n_clusters=1, n_init=1, random_state=0).fit(Z)\nprint("Pessoas por grupo:", pd.Series(modelo.labels_).value_counts().sort_index().tolist())\n`, `import matplotlib.pyplot as plt\n\nprint(f"Espalhamento com 3 grupos: {modelo.inertia_:.0f}")\nprint(f"Linha de base, 1 grupo só: {base.inertia_:.0f}")\nprint(X.groupby(modelo.labels_).mean().round(1))\nplt.scatter(X.iloc[:, 0], X.iloc[:, 1], c=modelo.labels_, cmap="viridis", s=18)\nplt.xlabel(X.columns[0]); plt.ylabel(X.columns[1]); plt.title("Grupos encontrados")\nplt.show()\n`, `novo = X.iloc[[0]].copy()\nprint(novo)\nprint("Grupo:", modelo.predict(escala.transform(novo))[0])\n`];
  if (algo === 'pca') return [dados, limpeza, `from sklearn.decomposition import PCA\nfrom sklearn.preprocessing import StandardScaler\n\nescala = StandardScaler().fit(X)\nZ = escala.transform(X)\nmodelo = PCA(n_components=2).fit(Z)\nprint(pd.DataFrame(modelo.components_, columns=X.columns, index=["eixo 1", "eixo 2"]).round(2))\n`, `import matplotlib.pyplot as plt\n\nprint(f"Os 2 eixos guardam {modelo.explained_variance_ratio_.sum():.0%} da informação")\nprint(f"Linha de base, 2 colunas quaisquer: {2 / X.shape[1]:.0%}")\nP = modelo.transform(Z)\nplt.scatter(P[:, 0], P[:, 1], s=16, color="#e8742a")\nplt.xlabel("eixo 1"); plt.ylabel("eixo 2"); plt.title("Todas as colunas em 2 eixos")\nplt.show()\n`, `novo = X.iloc[[0]]\nprint(novo)\nprint("No mapa fica em", modelo.transform(escala.transform(novo)).round(2)[0])\n`];
  if (algo === 'anomalia') return [dados, limpeza, `from sklearn.ensemble import IsolationForest\n\nmodelo = IsolationForest(contamination=0.02, random_state=0).fit(X)\nestranho = modelo.predict(X) == -1\nprint("Linhas estranhas:", estranho.sum())\n`, `import matplotlib.pyplot as plt\n\nlonge = ((X - X.mean()).abs() > 3 * X.std()).any(axis=1)\nprint("Modelo marcou:", estranho.sum())\nprint("Linha de base, regra dos 3 desvios:", longe.sum())\nprint("As duas concordam em:", (estranho & longe).sum())\nprint(X[estranho].round(1))\nplt.scatter(X.iloc[:, 0], X.iloc[:, -2], c=estranho, cmap="coolwarm", s=18)\nplt.xlabel(X.columns[0]); plt.ylabel(X.columns[-2]); plt.title("Vermelho: fora do padrão")\nplt.show()\n`, `novo = X.mean().to_frame().T * 3\nprint(novo.round(1))\nprint("Estranho" if modelo.predict(novo)[0] == -1 else "Dentro do padrão")\n`];
  const treino = `from sklearn.model_selection import train_test_split\nfrom sklearn.${IMP[algo]} import ${cl}\nfrom sklearn.dummy import ${dummy.split('(')[0]}\n${esc ? 'from sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import StandardScaler\n' : ''}\nX_treino, X_teste, y_treino, y_teste = train_test_split(\n    X, y, test_size=0.25, random_state=0)\n\nmodelo = ${esc ? `make_pipeline(StandardScaler(), ${a[3]})` : a[3]}\nmodelo.fit(X_treino, y_treino)\nbase = ${dummy}\nbase.fit(X_treino, y_treino)\nprint("Treinou com", len(X_treino), "linhas e guardou", len(X_teste), "para o teste")\n`;
  const aval = tipo === 'classe' ? `import matplotlib.pyplot as plt\nfrom sklearn.metrics import accuracy_score, ConfusionMatrixDisplay\n\nprevisto = modelo.predict(X_teste)\nprint(f"Acerto do modelo: {accuracy_score(y_teste, previsto):.0%}")\nprint(f"Linha de base:    {accuracy_score(y_teste, base.predict(X_teste)):.0%}")\nConfusionMatrixDisplay.from_predictions(y_teste, previsto, cmap="Oranges")\nplt.title("Onde o modelo acerta e erra")\nplt.show()\n` : `import matplotlib.pyplot as plt\nfrom sklearn.metrics import mean_absolute_error\n\nprevisto = modelo.predict(X_teste)\nprint(f"Erro médio do modelo: {mean_absolute_error(y_teste, previsto):.2f}")\nprint(f"Linha de base:        {mean_absolute_error(y_teste, base.predict(X_teste)):.2f}")\nplt.scatter(y_teste, previsto, s=16, color="#e8742a")\nplt.plot([y.min(), y.max()], [y.min(), y.max()], color="#0f3d4c")\nplt.xlabel("valor real"); plt.ylabel("previsto"); plt.title("Perto da linha é melhor")\nplt.show()\n`;
  return [dados, limpeza, treino, aval, `novo = X_teste.iloc[[0]].copy()\n# mude os valores: novo["${'coluna'}"] = 10\nprint(novo)\nprint("Previsão:", modelo.predict(novo)[0])\nprint("Era:", y_teste.iloc[0])\n`];
}
/** Escreve o modelo como função C++ para a placa. */
export const CPP = `
def _cpp(modelo, cols, exemplo):
    import numpy as np
    m, esc = (modelo[-1], modelo[0]) if hasattr(modelo, "steps") else (modelo, None)
    f = lambda v: (lambda s: s if ("." in s or "e" in s) else s + ".0")(repr(float("%.7g" % v))) + "f"
    nome = lambda c: "x_" + "".join(ch if ch.isascii() and ch.isalnum() else "_" for ch in c)
    nomes = [nome(c) for c in cols]
    args = ", ".join("float " + c for c in nomes)
    o = ["// Modelo treinado no Estúdio da Faísca"]
    classes = [str(c) for c in m.classes_] if hasattr(m, "classes_") else None
    if classes: o.append("const char* CLASSES[] = {" + ", ".join('"' + c.replace('"', "'") + '"' for c in classes) + "};")
    o.append(("int" if classes else "float") + " preve(" + args + ") {")
    if hasattr(m, "tree_"):
        t = m.tree_
        def no(i, r):
            p = "  " * r
            if t.children_left[i] < 0:
                v = t.value[i][0]
                o.append(p + "return " + (str(int(np.argmax(v))) + ";  // " + classes[int(np.argmax(v))] if classes else f(v[0]) + ";")); return
            o.append(p + "if (" + nomes[t.feature[i]] + " <= " + f(t.threshold[i]) + ") {"); no(t.children_left[i], r + 1); o.append(p + "} else {"); no(t.children_right[i], r + 1); o.append(p + "}")
        no(0, 1)
    else:
        W, b = np.atleast_2d(m.coef_).astype(float), np.atleast_1d(m.intercept_).astype(float)
        if esc is not None: b = b - W @ (esc.mean_ / esc.scale_); W = W / esc.scale_
        conta = lambda w, k: f(k) + "".join(" + " + f(x) + " * " + c for x, c in zip(w, nomes))
        if not classes: o.append("  return " + conta(W[0], b[0]) + ";")
        elif len(W) == 1: o.append("  return (" + conta(W[0], b[0]) + ") > 0 ? 1 : 0;")
        else:
            o.append("  float n[] = {" + ",\\n    ".join(conta(w, k) for w, k in zip(W, b)) + "};\\n  int m = 0;\\n  for (int i = 1; i < " + str(len(W)) + "; i++) if (n[i] > n[m]) m = i;\\n  return m;")
    o.append("}"); ex = ", ".join(f(v) for v in exemplo)
    o.append("\\nvoid setup() {\\n  Serial.begin(9600);\\n  // troque os números pelas leituras dos sensores\\n  Serial.println(" + ("CLASSES[preve(" + ex + ")]" if classes else "preve(" + ex + ")") + ");\\n}\\n\\nvoid loop() {}")
    return "\\n".join(o)
`;
export const SALVA = `import pickle, base64, json\nprint("\\x1eM" + json.dumps({"b": base64.b64encode(pickle.dumps(modelo)).decode(), "cols": list(X_treino.columns), "ex": [float(v) for v in X_teste.iloc[0]]}))\n`;
