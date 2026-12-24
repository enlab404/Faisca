// Copia o Pyodide para o site e baixa os pacotes usados nas missões, para o Python funcionar sem internet.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), de = path.join(raiz, 'web/node_modules/pyodide'), para = path.join(raiz, 'web/public/pyodide');
fs.mkdirSync(para, { recursive: true });
for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) if (fs.existsSync(path.join(de, f))) fs.copyFileSync(path.join(de, f), path.join(para, f));
const trava = JSON.parse(fs.readFileSync(path.join(de, 'pyodide-lock.json'))), versao = JSON.parse(fs.readFileSync(path.join(de, 'package.json'))).version, quero = new Set();
const junta = n => { n = n.toLowerCase().replace(/_/g, '-'); const p = trava.packages[n]; if (!p || quero.has(n)) return; quero.add(n); p.depends.forEach(junta); };
['numpy', 'pandas', 'matplotlib', 'scikit-learn', 'joblib', 'scipy'].forEach(junta);
let total = 0;
await Promise.all([...quero].map(async n => {
  const p = trava.packages[n], alvo = path.join(para, p.file_name), ok = b => createHash('sha256').update(b).digest('hex') === p.sha256;
  if (!(fs.existsSync(alvo) && ok(fs.readFileSync(alvo)))) {
    const r = await fetch(`https://cdn.jsdelivr.net/pyodide/v${versao}/full/${p.file_name}`); if (!r.ok) throw new Error(`${n}: ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer()); if (!ok(b)) throw new Error(`${n}: conteúdo não confere`); fs.writeFileSync(alvo, b);
  }
  total += fs.statSync(alvo).size;
}));
console.log(`Pyodide ${versao}: ${quero.size} pacotes, ${(total / 1e6).toFixed(1)} MB`);
