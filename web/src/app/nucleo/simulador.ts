import { signal } from '@angular/core';
import type { Api } from './api';
import type { Circuito, Placa } from '../sim/tipos';
import { ligacoes } from '../sim/circuito';
import { guarda } from './loja';

export interface Erro { linha: number; coluna?: number; mensagem: string; tecnica?: string }
export interface Quadro { pecas: Record<string, any>; t: number; ritmo: number; L: number; serial: string; extra?: any; pinos?: [string, number, string, number][]; dt: number }
const FQBN: Record<Placa, string> = { uno: 'arduino:avr:uno', esp32: 'esp32:esp32:esp32' };
const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');

/** Compila no servidor e guarda o binário no aparelho: o mesmo código roda de novo sem internet. */
export async function compila(api: Api, placa: Placa, codigo: string): Promise<{ binario?: string; erros: Erro[]; info?: any; ms?: number }> {
  const cofre = 'caches' in self ? await caches.open('faisca-binarios').catch(() => null) : null, url = '/binario/' + (crypto.subtle ? await hash(placa + '\0' + codigo) : ''); if (crypto.subtle) { const g = await cofre?.match(url); if (g) return g.json(); }
  let r = await api.post('compilar', { placa: FQBN[placa], codigo }); const ini = Date.now(); while (r.situacao === 'fila') { if (Date.now() - ini > 120000) throw Error('O compilador demorou demais. Tente de novo.'); await new Promise(k => setTimeout(k, Date.now() - ini < 3000 ? 250 : 700)); r = await api.get('compilar/' + r.tarefa); }
  const d = { binario: r.binario ?? undefined, erros: r.erros ?? [], info: r.info, ms: r.ms }; if (d.binario && crypto.subtle) { await cofre?.put(url, new Response(JSON.stringify(d))).catch(() => {}); const ks = (await cofre?.keys()) ?? []; for (const k of ks.slice(0, Math.max(0, ks.length - 40))) cofre!.delete(k); } return d;
}

/** Uma placa ligada na bancada. O programa vive em um Web Worker; parar é encerrar o worker. */
export class Simulador {
  rodando = signal(false); pausado = signal(false); sono = signal(false); serial = signal(''); ritmo = signal(1); tempo = signal(0); extra = signal<any>(null); avisos = signal<string[]>([]); falha = signal(''); curto = signal(false); servidorTexto = signal('{\n  "nome": "Bicicleta",\n  "meta": 600,\n  "guardado": 150\n}'); recebidos = signal<string[]>([]);
  controles: Record<string, any> = {}; quadro?: (q: Quadro) => void; resposta?: (r: any) => void; private w: Worker | null = null; private ultimo = 0; private circ?: Circuito; private chaveMem = ''; private tAnt = 0;

  liga(c: Circuito, soltos: Set<string>, placa: Placa, binario: string, chaveMem: string, grava = false): boolean {
    this.para(); this.circ = c; this.chaveMem = chaveMem; const l = ligacoes(c, soltos); this.curto.set(l.curto); if (l.curto) return false;
    this.w = new Worker(new URL('../sim/placa.worker', import.meta.url), { type: 'module' }); this.w.onmessage = e => this.chega(e.data); this.w.onerror = e => { this.falha.set('O simulador parou: ' + e.message); this.para(); };
    this.serial.set(''); this.falha.set(''); this.avisos.set([]); this.extra.set(null); this.sono.set(false); this.pausado.set(false); this.recebidos.set([]); this.tAnt = 0; let memoria: any; try { memoria = JSON.parse(localStorage.getItem(this.chaveMem) ?? 'null') ?? undefined; } catch { /* memória ilegível: começa vazia */ }
    for (const p of c.pecas) if (p.op['ini'] !== undefined) this.controles[p.id] ??= { v: p.op['ini'] };
    this.w.postMessage({ m: 'roda', placa, binario, ligacoes: limpa(l), controles: this.controles, memoria: placa === 'uno' && memoria ? Uint8Array.from(memoria) : memoria, grava }); this.rodando.set(true); this.ultimo = performance.now(); return true;
  }
  religa(c: Circuito, soltos: Set<string>) { this.circ = c; const l = ligacoes(c, soltos); this.curto.set(l.curto); if (l.curto) { this.para(); return; } this.w?.postMessage({ m: 'liga', ligacoes: limpa(l) }); }
  para() { this.w?.terminate(); this.w = null; this.rodando.set(false); this.sono.set(false); }
  pausa() { const v = !this.pausado(); this.pausado.set(v); this.w?.postMessage({ m: 'pausa', v }); }
  ctl(id: string, k: string, v: any) { (this.controles[id] ??= {})[k] = v; this.w?.postMessage({ m: 'ctl', id, k, v }); }
  escreve(texto: string) { this.w?.postMessage({ m: 'serial', texto }); }
  rede(k: string, v: any) { this.w?.postMessage({ m: 'rede', k, v }); }
  apagaMemoria() { localStorage.removeItem(this.chaveMem); }
  private chega(d: any) {
    if (d.m === 'estado') { this.ultimo = performance.now(); d.dt = d.t - this.tAnt; this.tAnt = d.t; if (d.serial) this.serial.update(s => (s + d.serial).slice(-60000)); this.tempo.set(d.t); this.ritmo.set(d.ritmo); if (d.extra) { this.extra.set(d.extra); if (d.extra.avisos.length !== this.avisos().length) this.avisos.set([...d.extra.avisos]); } this.quadro?.(d); }
    else if (d.m === 'memoria') guarda(this.chaveMem, d.eeprom ? [...d.eeprom] : d.esp); else if (d.m === 'sono') this.sono.set(d.v); else if (d.m === 'falha') { this.falha.set(d.texto); this.para(); } else if (d.m === 'resposta') this.resposta?.(d);
    else if (d.m === 'busca') { if (d.metodo === 'GET') setTimeout(() => this.rede('buscaPronta', { id: d.id, codigo: 200, corpo: this.servidorTexto() }), 120); else { this.recebidos.update(r => [...r, `${d.metodo} ${d.url.replace(/^https?:\/\/[^/]+/, '')}  ${d.corpo}`].slice(-60)); setTimeout(() => this.rede('buscaPronta', { id: d.id, codigo: 200, corpo: '{"ok":true}' }), 120); } }
  }
  get travado() { return this.rodando() && performance.now() - this.ultimo > 10000; }
}
const limpa = (l: any) => { const { curto: _c, nomes: _n, ...r } = l; return r; };
