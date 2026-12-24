import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Api, Falha } from './api';
import type { Bloco, Missao, Prefs, Resumo, TurmaDoAluno, Usuario } from './tipos';

export const META = 70, PASSOS = [1, 3, 7, 21];
interface Resp { questao_id: string; nota: number; escolha?: string; codigo?: string; chave: string; respondida_em: string }
interface Local { melhores: Record<string, number>; revisoes: Record<string, { dia: string; passo: number }>; dias: string[]; fila: Resp[] }
const vazio = (): Local => ({ melhores: {}, revisoes: {}, dias: [], fila: [] });
export const hoje = (mais = 0) => { const d = new Date(); d.setDate(d.getDate() + mais); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const le = <T>(k: string, p: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? p; } catch { return p; } };
export const guarda = (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

/** Tudo que o aluno fez. Sem conta fica só no aparelho; com conta autorizada, a fila sobe sozinha. */
@Injectable({ providedIn: 'root' })
export class Loja {
  api = inject(Api);
  usuario = signal<Usuario | null>(le('faisca.usuario', null)); turmas = signal<TurmaDoAluno[]>(le('faisca.turmas', [])); missoes = signal<Resumo[]>(le('faisca.missoes', [])); blocos = signal<Bloco[]>(le('faisca.blocos', []));
  prefs = signal<Prefs>(le('faisca.prefs', {})); local = signal<Local>(vazio()); servidor = signal<{ notas: Record<string, number>; abertas: string[]; dias: string[] } | null>(null); pronto = signal(false); erroCarga = signal('');
  private chave = computed(() => 'faisca.local.' + (this.usuario()?.id ?? 'visitante')); private enviando = false;
  sincroniza = computed(() => !!this.usuario()?.autorizado && this.usuario()?.papel === 'aluno');

  notas = computed(() => { const n: Record<string, number> = { ...(this.servidor()?.notas ?? {}) }, m = this.local().melhores, por: Record<string, number> = {}; for (const [q, v] of Object.entries(m)) { const id = q.slice(0, q.indexOf('-')); por[id] = (por[id] ?? 0) + v * (q.endsWith('-codigo') ? 0.6 : 0.4); } for (const id in por) n[id] = Math.max(n[id] ?? 0, Math.round(por[id])); return n; });
  abertas = computed(() => { const s = new Set(this.servidor()?.abertas ?? []); if (this.usuario() && this.usuario()!.papel !== 'aluno') return new Set(this.missoes().map(m => m.id)); const n = this.notas(); let bloco = 0, ok = true; for (const m of this.missoes()) { if (m.bloco !== bloco) { bloco = m.bloco; ok = true; } if (ok || n[m.id] !== undefined) s.add(m.id); ok = (n[m.id] ?? 0) >= META; } for (const t of this.turmas()) for (const l of t.listas) l.missoes.forEach(x => s.add(x)); return s; });
  concluidas = computed(() => Object.values(this.notas()).filter(n => n >= META).length);
  dias = computed(() => new Set([...(this.servidor()?.dias ?? []), ...this.local().dias])); aEnviar = computed(() => this.local().fila.length);
  proxima = computed(() => { const n = this.notas(), a = this.abertas(), ms = this.missoes(); const ult = ms.filter(m => n[m.id] !== undefined).at(-1); const cand = ms.filter(m => a.has(m.id) && (n[m.id] ?? 0) < META); return cand.find(m => ult && m.trilha === ult.trilha && m.ordem >= ult.ordem) ?? cand[0] ?? null; });

  constructor() {
    this.local.set(le(this.chave(), vazio()));
    effect(() => { const p = this.prefs(), h = document.documentElement; guarda('faisca.prefs', p); h.dataset['tema'] = p.tema === 'escuro' || (p.tema === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches) ? 'escuro' : 'claro'; h.style.fontSize = (p.fonte ?? 100) + '%'; h.classList.toggle('leitura', !!p.leitura); h.classList.toggle('contraste', !!p.contraste); });
    effect(() => { if (this.api.online()) untracked(() => this.envia()); }); setInterval(() => this.envia(), 30000);
  }
  async carrega() {
    try { const [b, m] = await Promise.all([this.api.get<Bloco[]>('blocos'), this.api.get<{ missoes: Resumo[] }>('missoes')]); this.blocos.set(b); this.missoes.set(m.missoes); guarda('faisca.blocos', b); guarda('faisca.missoes', m.missoes); this.erroCarga.set(''); } catch (e: any) { if (!this.missoes().length) this.erroCarga.set(e.message); }
    if (this.api.token()) await this.atualizaConta(); this.pronto.set(true); this.envia();
  }
  async atualizaConta() {
    try { const d = await this.api.get('eu'); this.poeConta(d.usuario, d.turmas); if (this.sincroniza()) this.servidor.set(await this.api.get('progresso')); } catch (e) { if (e instanceof Falha && e.status === 401) this.esquece(); }
  }
  private poeConta(u: Usuario | null, t: TurmaDoAluno[] = []) { const mudou = u?.id !== this.usuario()?.id; this.usuario.set(u); this.turmas.set(t); guarda('faisca.usuario', u); guarda('faisca.turmas', t); if (mudou) { this.servidor.set(null); this.local.set(le(this.chave(), vazio())); } if (u?.preferencias && mudou && Object.keys(u.preferencias).length) this.prefs.set(u.preferencias); }
  /** Entra e, se havia trabalho de visitante, leva para a conta nova. */
  async entra(d: { token: string; usuario: Usuario }, levar: boolean) {
    const visita = le<Local>('faisca.local.visitante', vazio()); this.api.guardaToken(d.token); this.poeConta(d.usuario);
    if (levar && d.usuario.papel === 'aluno' && visita.fila.length) { this.muda(l => ({ melhores: Object.fromEntries([...new Set([...Object.keys(l.melhores), ...Object.keys(visita.melhores)])].map(k => [k, Math.max(l.melhores[k] ?? 0, visita.melhores[k] ?? 0)])), revisoes: { ...visita.revisoes, ...l.revisoes }, dias: [...new Set([...l.dias, ...visita.dias])], fila: [...l.fila, ...visita.fila] })); localStorage.removeItem('faisca.local.visitante'); }
    await this.atualizaConta(); await this.envia();
  }
  async sai() { await this.envia(); try { await this.api.apaga('sair'); } catch { /* sem rede: a sessão vence sozinha */ } this.esquece(); }
  private esquece() { this.api.guardaToken(null); this.poeConta(null); }
  muda(f: (l: Local) => Local) { const n = f(this.local()); this.local.set(n); guarda(this.chave(), n); }

  responde(questao: string, nota: number, mais: { escolha?: string; codigo?: string } = {}) {
    const d = hoje(), r: Resp = { questao_id: questao, nota, ...mais, chave: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now(), respondida_em: new Date().toISOString() };
    this.muda(l => { const rev = { ...l.revisoes }, a = rev[questao]; if (nota < META) rev[questao] = { dia: hoje(1), passo: 0 }; else if (a && a.dia <= d) { if (a.passo >= 3) delete rev[questao]; else rev[questao] = { passo: a.passo + 1, dia: hoje(PASSOS[a.passo + 1]) }; }
      return { melhores: { ...l.melhores, [questao]: Math.max(l.melhores[questao] ?? 0, nota) }, revisoes: rev, dias: l.dias.includes(d) ? l.dias : [...l.dias, d].slice(-400), fila: [...l.fila, r].slice(-500) }; }); this.envia();
  }
  async envia() {
    if (this.enviando || !this.sincroniza() || !this.local().fila.length) return; this.enviando = true;
    try { const lote = this.local().fila.slice(0, 100); const r = await this.api.post('respostas', { respostas: lote }); const s = new Set(lote.map(x => x.chave)); this.muda(l => ({ ...l, fila: l.fila.filter(x => !s.has(x.chave)) })); this.servidor.update(v => ({ dias: v?.dias ?? [], notas: r.notas, abertas: r.abertas })); } catch { /* continua na fila até a conexão voltar */ } finally { this.enviando = false; }
    if (this.local().fila.length && this.api.online() && !this.enviando) setTimeout(() => this.envia(), 5000);
  }
  mudaPrefs(p: Partial<Prefs>) { this.prefs.update(x => ({ ...x, ...p })); if (this.usuario()) this.api.patch('eu', { preferencias: this.prefs() }).catch(() => {}); }
  async missao(id: string): Promise<Missao> { const k = 'faisca.m.' + id; try { const m = await this.api.get<Missao>('missoes/' + id); if (!m.em_prova) guarda(k, m); return m; } catch (e: any) { const m = le<Missao | null>(k, null); if (m && e.semRede) return m; throw e; } }
}
