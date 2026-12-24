import { Injectable, signal } from '@angular/core';

export class Falha extends Error { constructor(msg: string, public status: number, public dados?: any) { super(msg); } get semRede() { return this.status === 0; } }
const CHAVE = 'faisca.token';

@Injectable({ providedIn: 'root' })
export class Api {
  token = signal<string | null>(localStorage.getItem(CHAVE)); online = signal(navigator.onLine);
  constructor() { addEventListener('online', () => this.online.set(true)); addEventListener('offline', () => this.online.set(false)); setInterval(() => { if (!this.online()) this.get('blocos').catch(() => {}); }, 15000); }
  guardaToken(t: string | null) { this.token.set(t); if (t) localStorage.setItem(CHAVE, t); else localStorage.removeItem(CHAVE); }
  async pede<T = any>(metodo: string, caminho: string, corpo?: any): Promise<T> {
    let r: Response; try { r = await fetch('/api/' + caminho, { method: metodo, headers: { ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }), ...(this.token() ? { Authorization: 'Bearer ' + this.token() } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo) }); } catch { this.online.set(false); throw new Falha('Sem conexão com o servidor.', 0); }
    if (r.status === 204) { this.online.set(true); return undefined as T; } const d = await r.json().catch(() => null);
    if (r.status >= 502 && !d) { this.online.set(false); throw new Falha('O servidor está fora do ar.', 0); } this.online.set(true);
    if (!r.ok) throw new Falha(d?.erro ?? 'Algo deu errado. Tente de novo.', r.status, d); return d;
  }
  get = <T = any>(c: string) => this.pede<T>('GET', c); post = <T = any>(c: string, d: any = {}) => this.pede<T>('POST', c, d); patch = <T = any>(c: string, d: any) => this.pede<T>('PATCH', c, d); apaga = (c: string, d?: any) => this.pede('DELETE', c, d);
}
