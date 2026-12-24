import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import type { Fio, PecaDef, Placa } from '../sim/tipos'; import { Loja, guarda } from './loja'; import { leTrabalho } from '../circuito/bancada';
export interface Projeto { id: string; nome: string; linguagem: 'cpp' | 'python'; placa?: Placa; defs: PecaDef[]; codigo: string; soltos: string[]; extras: Fio[]; em: string; servidor?: number; versao?: number; sujo?: boolean; outra?: any }
const doServidor = (d: any, id: string): Projeto => ({ id, nome: d.nome, linguagem: d.linguagem, placa: d.placa ?? undefined, defs: d.circuito?.defs ?? [], soltos: d.circuito?.soltos ?? [], extras: d.circuito?.extras ?? [], codigo: d.codigo, em: d.updated_at, servidor: d.id, versao: d.versao });
/** Projetos livres. Vivem no aparelho e, com conta, sobem para o servidor; versões diferentes nunca se apagam. */
@Injectable({ providedIn: 'root' })
export class Projetos {
  private loja = inject(Loja); lista = signal<Projeto[]>([]); aviso = signal(''); private chave = ''; private enviando = false;
  constructor() { this.le(); effect(() => { const s = !!this.loja.usuario()?.autorizado && this.loja.api.online(); untracked(() => { this.le(); if (s) this.sincroniza(); }); }); }
  private le() { const k = 'faisca.projetos.' + (this.loja.usuario()?.id ?? 'visitante'); if (k === this.chave) return; this.chave = k; try { this.lista.set(JSON.parse(localStorage.getItem(k) ?? '[]')); } catch { this.lista.set([]); } }
  private poe(l: Projeto[]) { this.lista.set(l); if (!guarda(this.chave, l)) this.aviso.set('O aparelho está sem espaço. Exporte ou apague projetos antigos.'); }
  novo(d: Pick<Projeto, 'nome' | 'linguagem' | 'codigo'> & Partial<Projeto>): Projeto { const p: Projeto = { defs: [], soltos: [], extras: [], ...d, id: 'l' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), em: new Date().toISOString(), servidor: undefined, versao: undefined, outra: undefined, sujo: true }; this.poe([p, ...this.lista()]); this.agenda(); return p; }
  muda(id: string, d: Partial<Projeto>) { this.poe(this.lista().map(p => p.id === id ? { ...p, ...d, em: new Date().toISOString(), sujo: true } : p)); this.agenda(); } private marca(id: string, d: Partial<Projeto>) { this.poe(this.lista().map(p => p.id === id ? { ...p, ...d } : p)); }
  async apaga(p: Projeto) { this.aviso.set(''); if (p.servidor) try { await this.loja.api.apaga('projetos/' + p.servidor); } catch (e: any) { if (e.status !== 404) { this.aviso.set('Não consegui apagar: ' + e.message); return false; } } localStorage.removeItem('faisca.trab.' + p.id); this.poe(this.lista().filter(x => x.id !== p.id)); return true; }
  private t: any; private agenda() { clearTimeout(this.t); this.t = setTimeout(() => this.sincroniza(), 2500); }
  private corpo = (p: Projeto) => ({ nome: p.nome, linguagem: p.linguagem, placa: p.placa, codigo: p.codigo, circuito: { defs: p.defs, soltos: p.soltos, extras: p.extras } });
  async sincroniza() {
    const u = this.loja.usuario(); if (!u?.autorizado || this.enviando || !this.loja.api.online()) return; this.enviando = true; const mudouConta = () => this.loja.usuario()?.id !== u.id;
    try {
      for (const p of this.lista().filter(p => p.sujo && !p.outra)) { try { const r = p.servidor ? await this.loja.api.patch('projetos/' + p.servidor, { ...this.corpo(p), versao: p.versao }) : await this.loja.api.post('projetos', this.corpo(p)); if (mudouConta()) return; this.marca(p.id, { servidor: r.id, versao: r.versao, sujo: this.lista().find(x => x.id === p.id)?.em !== p.em }); } catch (e: any) { if (e.status === 409) this.marca(p.id, { outra: e.dados.atual }); else if (e.status === 404) this.marca(p.id, { servidor: undefined, versao: undefined }); else throw e; } }
      const rem: any[] = await this.loja.api.get('projetos'); if (mudouConta()) return; for (const r of rem) { const l = this.lista().find(p => p.servidor === r.id); if (l && (l.sujo || l.versao === r.versao)) continue; const d = await this.loja.api.get('projetos/' + r.id); if (mudouConta()) return; if (l) { localStorage.removeItem('faisca.trab.' + l.id); this.poe(this.lista().map(p => p.id === l.id ? doServidor(d, l.id) : p)); } else this.poe([...this.lista(), doServidor(d, 's' + r.id)]); }
      const ids = new Set(rem.map(r => r.id)); this.poe(this.lista().filter(p => !p.servidor || ids.has(p.servidor) || p.sujo)); this.aviso.set('');
    } catch (e: any) { if (!e.semRede) this.aviso.set(e.message); } finally { this.enviando = false; }
  }
  async resolve(p: Projeto, como: 'minha' | 'outra' | 'duas') { const o = p.outra; if (como === 'minha') this.marca(p.id, { versao: o.versao, outra: undefined, sujo: true }); else { localStorage.removeItem('faisca.trab.' + p.id); this.poe(this.lista().map(x => x.id === p.id ? doServidor(o, p.id) : x)); if (como === 'duas') this.novo({ ...p, nome: (p.nome + ' (deste aparelho)').slice(0, 80) }); } await this.sincroniza(); }
}
