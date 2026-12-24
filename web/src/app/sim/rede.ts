import type { Ligacoes } from './tipos';

export type ModoPino = 'saida' | 'entrada' | 'puxa' | 'baixa';
export interface EstadoPino { modo: ModoPino; alto: boolean; hz: number; ciclo: number; volts?: number }
interface Resistor { a: number; b: number; ohms: () => number }
export interface Mundo { agora(): number; agendar(us: number, f: () => void): void; entrada(pino: string, alto: boolean): void }

/**
 * Rede elétrica do circuito. Os nós são trechos ligados por fio ou por trilho da protoboard.
 * Resistores, botões e sensores ligam nós entre si; fontes prendem um nó a uma tensão.
 */
export class Rede {
  pinos = new Map<string, EstadoPino>();
  noDoPino = new Map<string, number>();
  pinosDoNo = new Map<number, string[]>();
  fontes = new Map<number, number>();
  resistores: Resistor[] = [];
  private vizinhos = new Map<number, Resistor[]>();
  private ilha: number[] = [];
  private pinosDaIlha = new Map<number, string[]>();
  private ouvintes = new Map<number, { no: number; f: (alto: boolean, t: number) => void; antes: boolean | null }[]>();
  private mudou = new Map<number, (() => void)[]>();
  private ruido = 0;
  /** Trecho do ciclo de PWM a considerar no cálculo: ligado, desligado ou o valor atual. */
  pico: boolean | null = null;
  vcc = 5; terra = -1; alim = -1;

  constructor(public mundo: Mundo) {}

  monta(l: Ligacoes) {
    this.vcc = l.vcc; this.terra = l.terra; this.alim = l.alim;
    this.noDoPino.clear(); this.pinosDoNo.clear(); this.fontes.clear(); this.resistores = []; this.ouvintes.clear(); this.mudou.clear();
    for (const [p, n] of Object.entries(l.pinos)) { this.noDoPino.set(p, n); this.pinosDoNo.set(n, [...(this.pinosDoNo.get(n) ?? []), p]); }
    if (l.terra >= 0) this.fontes.set(l.terra, 0);
    if (l.alim >= 0) this.fontes.set(l.alim, 5);
    if (l.pinos['3V3'] !== undefined) this.fontes.set(l.pinos['3V3'], 3.3);
  }

  resistor(a: number | undefined, b: number | undefined, ohms: number | (() => number)) {
    if (a === undefined || b === undefined || a === b) return;
    this.resistores.push({ a, b, ohms: typeof ohms === 'number' ? () => ohms : ohms });
  }

  /** Depois que todas as peças se registraram: descobre quais nós se influenciam. */
  fecha(nos: number) {
    this.ilha = Array.from({ length: nos }, (_, i) => i);
    const raiz = (i: number): number => { while (this.ilha[i] !== i) i = this.ilha[i] = this.ilha[this.ilha[i]]; return i; };
    this.vizinhos.clear(); this.pinosDaIlha.clear();
    const fixa = (n: number) => this.fontes.has(n);
    for (const r of this.resistores) {
      for (const n of [r.a, r.b]) this.vizinhos.set(n, [...(this.vizinhos.get(n) ?? []), r]);
      if (!fixa(r.a) && !fixa(r.b)) this.ilha[raiz(r.a)] = raiz(r.b);
    }
    for (let i = 0; i < nos; i++) this.ilha[i] = raiz(i);
    for (const [p, n] of this.noDoPino) { const i = this.ilha[n]; this.pinosDaIlha.set(i, [...(this.pinosDaIlha.get(i) ?? []), p]); }
    for (const p of this.noDoPino.keys()) this.atualiza(this.noDoPino.get(p)!);
  }

  /** Uma fonte de sensor (ou null para soltar o nó). */
  fonte(no: number | undefined, volts: number | null) {
    if (no === undefined || no === this.terra || no === this.alim) return;
    if (volts === null) { if (!this.fontes.delete(no)) return; } else { if (this.fontes.get(no) === volts) return; this.fontes.set(no, volts); }
    this.atualiza(no);
  }

  pino(nome: string, e: EstadoPino) {
    this.pinos.set(nome, e);
    const n = this.noDoPino.get(nome);
    if (n !== undefined) this.atualiza(n);
  }

  ouvir(no: number | undefined, f: (alto: boolean, t: number) => void) {
    if (no === undefined) return;
    const i = this.ilha[no] ?? no;
    this.ouvintes.set(i, [...(this.ouvintes.get(i) ?? []), { no, f, antes: null }]);
  }
  /** Avisa quando qualquer coisa muda na vizinhança elétrica do nó. */
  aoMudar(no: number | undefined, f: () => void) { if (no === undefined) return; const i = this.ilha[no] ?? no; this.mudou.set(i, [...(this.mudou.get(i) ?? []), f]); }

  atualiza(no: number) {
    const i = this.ilha[no];
    if (i === undefined) return;
    const t = this.mundo.agora();
    for (const o of this.ouvintes.get(i) ?? []) { const a = this.alto(o.no); if (a !== o.antes) { o.antes = a; o.f(a, t); } }
    for (const p of this.pinosDaIlha.get(i) ?? []) { const e = this.pinos.get(p); if (!e || e.modo !== 'saida') this.mundo.entrada(p, this.alto(this.noDoPino.get(p)!)); }
    for (const f of this.mudou.get(i) ?? []) f();
  }

  /** Tensão forçada no nó: alimentação, sensor ou pino de saída. */
  private forca(no: number): number | null {
    const f = this.fontes.get(no);
    if (f !== undefined) return f;
    for (const p of this.pinosDoNo.get(no) ?? []) { const e = this.pinos.get(p); if (e?.modo === 'saida') return e.volts ?? ((e.hz && this.pico !== null ? this.pico : e.alto) ? this.vcc : 0); }
    return null;
  }
  private puxador(no: number): number | null {
    for (const p of this.pinosDoNo.get(no) ?? []) { const m = this.pinos.get(p)?.modo; if (m === 'puxa') return this.vcc; if (m === 'baixa') return 0; }
    return null;
  }

  /**
   * Resolve o trecho em volta do nó (lei dos nós). Devolve a tensão em aberto e a resistência vista dali.
   * `null` quer dizer nó solto, sem caminho até nenhuma fonte.
   */
  resolve(no: number): { v: number; r: number } | null {
    const f = this.forca(no);
    if (f !== null) return { v: f, r: 25 };
    const nos = [no], idx = new Map([[no, 0]]);
    for (let i = 0; i < nos.length && nos.length < 40; i++) for (const r of this.vizinhos.get(nos[i]) ?? []) {
      if (!isFinite(r.ohms())) continue;
      const o = r.a === nos[i] ? r.b : r.a;
      if (!idx.has(o) && this.forca(o) === null) { idx.set(o, nos.length); nos.push(o); }
    }
    const n = nos.length, m = nos.map(() => new Float64Array(n + 2)); let tem = false;
    for (let i = 0; i < n; i++) {
      const p = this.puxador(nos[i]);
      if (p !== null) { m[i][i] += 1 / 35000; m[i][n] += p / 35000; tem = true; }
      for (const r of this.vizinhos.get(nos[i]) ?? []) {
        const ohms = Math.max(r.ohms(), 0.5); if (!isFinite(ohms)) continue;
        const o = r.a === nos[i] ? r.b : r.a, g = 1 / ohms; m[i][i] += g;
        const j = idx.get(o); if (j !== undefined) m[i][j] -= g; else { const fo = this.forca(o); if (fo !== null) { m[i][n] += fo * g; tem = true; } else m[i][i] -= g; }
      }
    }
    if (!tem) return null;
    m[0][n + 1] = 1;
    for (let c = 0; c < n; c++) {
      let p = c; for (let l = c + 1; l < n; l++) if (Math.abs(m[l][c]) > Math.abs(m[p][c])) p = l;
      if (Math.abs(m[p][c]) < 1e-12) continue; [m[c], m[p]] = [m[p], m[c]];
      for (let l = 0; l < n; l++) if (l !== c) { const k = m[l][c] / m[c][c]; if (k) for (let j = c; j < n + 2; j++) m[l][j] -= k * m[c][j]; }
    }
    return { v: m[0][n] / m[0][0], r: m[0][n + 1] / m[0][0] };
  }

  tensao(no: number | undefined): number {
    const r = no === undefined ? null : this.resolve(no);
    if (r) return r.v;
    this.ruido = Math.min(1, Math.max(0, this.ruido + (Math.random() - 0.5) * 0.35)); // pino solto capta interferência
    return 0.6 + this.ruido * 1.6 + Math.random() * 0.1;
  }
  alto(no: number): boolean {
    const f = this.forca(no); if (f !== null) return f > this.vcc * 0.5;
    if (!this.vizinhos.has(no)) { const p = this.puxador(no); return p === null ? Math.random() > 0.9 : p > 0; }
    return this.tensao(no) > this.vcc * 0.5;
  }
  /** Pino com PWM (ESP32) que comanda o nó, direto ou por um resistor. */
  pwm(no: number | undefined): EstadoPino | null {
    if (no === undefined) return null;
    for (const p of this.pinosDoNo.get(no) ?? []) { const e = this.pinos.get(p); if (e?.modo === 'saida' && e.hz) return e; }
    for (const r of this.vizinhos.get(no) ?? []) for (const p of this.pinosDoNo.get(r.a === no ? r.b : r.a) ?? []) { const e = this.pinos.get(p); if (e?.modo === 'saida' && e.hz) return e; }
    return null;
  }
  ligado(vcc: number | undefined, gnd: number | undefined) { return vcc !== undefined && gnd !== undefined && gnd === this.terra && (this.fontes.get(vcc) ?? 0) > 3; }
}
