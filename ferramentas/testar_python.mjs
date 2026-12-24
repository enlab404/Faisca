// Roda os 100 programas de Python e as soluções no mesmo Pyodide do site. Grava conteudo/saidas_python.json.
// Uso: node testar_python.mjs [parte total]  (partes rodam em processos separados)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), local = path.join(raiz, 'web/public/pyodide') + '/';
const { loadPyodide } = await import(pathToFileURL(path.join(raiz, 'web/node_modules/pyodide/pyodide.mjs')));
const [parte, total] = [+(process.argv[2] ?? 0), +(process.argv[3] ?? 1)];
const ms = JSON.parse(fs.readFileSync(path.join(raiz, 'conteudo/missoes_base.json'))).missoes.filter(m => m.id[0] === 'P').filter((_, i) => i % total === parte);
const py = await loadPyodide({ packageBaseUrl: pathToFileURL(local).href, packageCacheDir: local }); let saida = '';
py.setStdout({ batched: s => { saida += s + '\n'; } }); py.setStderr({ batched: () => {} });
await py.loadPackage(['numpy', 'pandas', 'matplotlib', 'scikit-learn', 'joblib'], { messageCallback() {} });
await py.runPythonAsync("import matplotlib; matplotlib.use('agg')\nimport warnings; warnings.filterwarnings('ignore')\nimport os; os.makedirs('/trabalho', exist_ok=True)");
const roda = async c => { saida = ''; const g = py.toPy({ __name__: '__main__' }); try { await py.runPythonAsync("import os, matplotlib.pyplot as p\np.close('all')\nos.chdir('/trabalho')\nfor f in os.listdir('.'): os.remove(f)"); await py.runPythonAsync(c, { globals: g }); return { ok: true, saida }; } catch (e) { return { ok: false, saida, erro: String(e.message).trim().split('\n').slice(-2).join(' | ') }; } finally { g.destroy(); } };
const r = {};
for (const m of ms) { const a = await roda(m.codigo), b = await roda(m.solucao), c = await roda(m.solucao); r[m.id] = { base: a.saida, solucao: b.saida, varia: b.saida !== c.saida }; if (!a.ok) console.log(m.id, 'projeto', a.erro); if (!b.ok) console.log(m.id, 'solução', b.erro); }
fs.writeFileSync(path.join(raiz, `conteudo/.saidas_${parte}.json`), JSON.stringify(r)); console.log(`parte ${parte}: ${ms.length} programas`); process.exit(0);
