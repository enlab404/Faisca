/// <reference lib="webworker" />
let py: any, buf = '', ultimo = 0, total = 0; const LIMITE = 300000;
const manda = (m: any, t?: Transferable[]) => (postMessage as any)(m, t ?? []); const solta = () => { if (buf) { manda({ m: 'saida', texto: buf }); buf = ''; } ultimo = performance.now(); };
const poe = (t: string) => { total += t.length; if (total > LIMITE) { if (total - t.length <= LIMITE) { buf += '\n[a saída passou do limite e foi cortada]\n'; solta(); } return; } buf += t; if (buf.length > 4000 || performance.now() - ultimo > 60) solta(); };
const PREPARO = `
import sys, builtins, js, warnings
warnings.filterwarnings('ignore', message='.*non-interactive.*')
warnings.filterwarnings('ignore', message='.*parameter of draw_markers.*')
warnings.filterwarnings('ignore', module='matplotlib')
warnings.filterwarnings('ignore', message='.*was deprecated in Matplotlib.*')
def _entrada(p=''):
    if p: print(p, end='')
    sys.stdout.flush()
    if _fila: 
        v = _fila.pop(0); print(v); return v
    raise EOFError('Este programa pediu um valor com input(). Escreva as respostas no campo Entradas, uma por linha.')
builtins.input = _entrada
def _graficos():
    m = sys.modules.get('matplotlib.pyplot')
    if not m: return
    import io, base64
    for n in m.get_fignums():
        b = io.BytesIO(); m.figure(n).savefig(b, format='png', dpi=110, bbox_inches='tight'); js.grafico(base64.b64encode(b.getvalue()).decode())
    m.close('all')
`;
const inicio = (async () => { const { loadPyodide } = await import(/* @vite-ignore */ new URL('/pyodide/pyodide.mjs', location.origin).href); py = await loadPyodide({ indexURL: new URL('/pyodide/', location.origin).href, env: { MPLBACKEND: 'AGG' } }); const d = new TextDecoder(), e = new TextDecoder(); py.setStdout({ write: (b: Uint8Array) => { poe(d.decode(b, { stream: true })); return b.length; } }); py.setStderr({ write: (b: Uint8Array) => { poe(e.decode(b, { stream: true })); return b.length; } }); (self as any).grafico = (b: string) => { solta(); manda({ m: 'grafico', png: b }); }; py.runPython(PREPARO); manda({ m: 'pronto' }); })().catch(e => manda({ m: 'quebrou', texto: String(e) }));
onmessage = async ({ data }) => {
  await inicio; if (!py) return; const ini = performance.now(); total = 0;
  try { const antes = data.codigo.match(/^\s*(?:import|from)\s+(numpy|pandas|matplotlib|sklearn|scipy|joblib)/m); if (antes) { manda({ m: 'etapa', texto: 'Carregando bibliotecas…' }); await py.loadPackagesFromImports(data.codigo, { messageCallback() {}, errorCallback() {} }); } manda({ m: 'etapa', texto: '' });
    const g = py.toPy({ __name__: '__main__' }); py.globals.set('_fila', py.toPy(data.entradas ?? [])); try { py.FS.chdir('/home/pyodide'); for (const f of py.FS.readdir('.')) if (f[0] !== '.' && !data.manter) try { py.FS.unlink(f); } catch { /* pasta */ } for (const [k, v] of Object.entries(data.arquivos ?? {})) py.FS.writeFile(k, v as string); } catch { /* sem arquivos */ }
    const t = performance.now(); try { py.runPython(data.codigo, { globals: g, filename: 'programa.py' }); } finally { py.runPython('import sys\nsys.stdout.flush()\nsys.stderr.flush()\n_graficos()'); solta(); } const arquivos: string[] = py.FS.readdir('/home/pyodide').filter((f: string) => f[0] !== '.');
    manda({ m: 'fim', ok: true, ms: performance.now() - t, preparo: t - ini, arquivos }); g.destroy(); }
  catch (e: any) { solta(); manda({ m: 'fim', ok: false, erro: String(e.message ?? e), ms: performance.now() - ini }); }
};
