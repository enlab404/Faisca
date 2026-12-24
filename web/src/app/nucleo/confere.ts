import type { Confere } from './tipos';
const NUMERO = /-?\d{1,3}(?:\.\d{3})+,\d+|-?\d+(?:[.,]\d+)?/g;
/** Mesma regra de api/app/services/corrige_no_servidor.rb: só vale o que o aluno acrescentou à saída original. */
export function confere(c: Confere, saida: string, base: string): boolean {
  const velhas = new Map<string, number>(); for (const l of base.split('\n').map(x => x.trim())) velhas.set(l, (velhas.get(l) ?? 0) + 1);
  const novas = saida.split('\n').map(x => x.trim()).filter(l => { if (!l) return false; const k = velhas.get(l) ?? 0; if (k > 0) { velhas.set(l, k - 1); return false; } return true; }).join('\n');
  const ns = (novas.match(NUMERO) ?? []).map(t => /\.\d{3}.*,/.test(t) ? +t.replaceAll('.', '').replace(',', '.') : +t.replace(',', '.'));
  if (c.tipo === 'faixa') return ns.some(n => c.faixas!.some(([a, b]) => n >= a && n <= b)); if (c.tipo !== 'saida') return false;
  for (const e of c.numeros!) { const i = ns.findIndex(n => Math.abs(n - e.v) <= e.tol || (e.v >= 0.0001 && e.v <= 1 && Math.abs(n - e.v * 100) <= e.tol * 100)); if (i < 0) return false; ns.splice(i, 1); }
  let sobra = novas, achadas = 0; for (const p of c.palavras!) { const r = new RegExp(`(?<![\\p{L}\\d])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'u'); if (r.test(sobra)) { achadas++; sobra = sobra.replace(r, ' '); } } return achadas >= (c.min ?? c.palavras!.length);
}
