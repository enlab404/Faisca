import { Rede } from './rede';
import { Montagem } from './modelos';
import type { Ligacoes } from './tipos';

export interface MemoriaEsp { arquivos: Record<string, number[]>; nvs: Record<string, string> }
export interface Rtc { bytes: Uint8Array | null; causa: number }
const REDES = [['Casa_da_Vovo', -48, 6], ['NOME_DA_REDE', -55, 1], ['Padaria_Wi-Fi', -67, 11], ['Visitantes', -76, 6], ['Vizinho_5B', -86, 3]] as const;

/** Lado de fora do ESP32 virtual: pinos, rádio, arquivos e relógio pedidos pelo núcleo em WebAssembly. */
export class Esp {
  rede: Rede; mont: Montagem; entrada: number[] = []; saida: number[] = []; avisos: any[] = []; parado = false;
  private virt = 0; private t0 = performance.now(); private fila: { t: number; f: () => void }[] = []; private emFila = false;
  private modos: string[] = []; private analogicos: number[] = [];
  wifi = { roteador: true, desde: -1, ap: '', aparelhos: 0, web: false, mdns: '' }; private pedidos: any[] = []; private buscas = new Map<string, string>(); private nBusca = 0;
  bt = { nome: '', cliente: false, chega: [] as number[], sai: '' }; ble = { nome: '', cliente: false, evento: 0, valores: {} as Record<string, string> }; now = { ouve: false, n: 0, leitura: 2500, perda: 0.1, prox: 0, chega: [] as Uint8Array[], sai: '' };
  cao = { ms: 0, em: 0 }; private acorda = { tempo: 0, pino: -1, nivel: 0 };
  aoPino?: (p: string, alto: boolean, modo: string, t: number) => void;

  constructor(public memoria: MemoriaEsp, public rtc: Rtc, public motivo: number, private fim: (tipo: string, d?: any) => void) {
    this.rede = new Rede({ agora: () => this.virt, agendar: (us, f) => { const e = { t: this.virt + us, f }; let i = this.fila.length; while (i && this.fila[i - 1].t > e.t) i--; this.fila.splice(i, 0, e); }, entrada: () => {} });
    this.mont = new Montagem(this.rede);
  }
  liga(l: Ligacoes) { this.mont.monta(l); }
  private ate(t: number) { if (this.emFila) return; this.emFila = true; while (this.fila.length && this.fila[0].t <= t) { const e = this.fila.shift()!; this.virt = Math.max(this.virt, e.t); e.f(); } this.virt = Math.max(this.virt, t); this.emFila = false; }
  /** Enquanto o programa está pausado, o relógio vai no máximo até a hora em que ele acorda: atraso do navegador não vira tempo da placa. */
  private teto = Infinity;
  agora() { this.ate(Math.max(this.virt, Math.min(this.teto, (performance.now() - this.t0) * 1000))); return this.virt; }
  avanca(us: number) { this.ate(this.virt + us); }
  private poe(p: number, e: any) { const a = this.rede.pinos.get('D' + p) ?? { modo: 'entrada', alto: false, hz: 0, ciclo: 0 }; const n = { ...a, ...e }; this.rede.pino('D' + p, n); if (n.modo !== a.modo || n.alto !== a.alto) this.aoPino?.('D' + p, n.alto, n.modo, this.virt); }
  modo(p: number, m: number) { if (p >= 34 && m === 3) this.avisa(`O GPIO ${p} do ESP32 só serve de entrada.`); const modo = m === 3 ? 'saida' : m === 5 ? 'puxa' : m === 9 ? 'baixa' : 'entrada'; this.modos[p] = modo; if (p < 34 || m !== 3) this.poe(p, { modo, hz: 0, ciclo: 0, volts: undefined, ...(m === 3 ? {} : { alto: false }) }); }
  escreve(p: number, v: number) { if (this.modos[p] === 'saida') this.poe(p, { alto: !!v, hz: 0, volts: undefined }); }
  private no(p: number) { return this.rede.noDoPino.get('D' + p); }
  le(p: number) { this.agora(); const e = this.rede.pinos.get('D' + p); if (e?.modo === 'saida') return e.alto ? 1 : 0; const n = this.no(p); if (n === undefined) return this.modos[p] === 'puxa' ? 1 : 0; return this.rede.alto(n) ? 1 : 0; }
  private volts(p: number) { return Math.min(3.3, Math.max(0, this.rede.tensao(this.no(p)))); }
  adc(p: number) { if (![32, 33, 34, 35, 36, 39, 0, 2, 4, 12, 13, 14, 15, 25, 26, 27].includes(p)) { this.avisa(`O GPIO ${p} não tem entrada analógica.`); return 0; } const v = this.volts(p); // curva do ADC real: cega abaixo de 0,1 V e achatada perto do topo
    const x = v < 0.09 ? 0 : v > 2.6 ? 2.6 + (v - 2.6) * 1.0 : v - 0.09 * (1 - v / 2.6); this.analogicos[p] = v; return Math.round(Math.min(4095, Math.max(0, x / 3.3 * 4095 + (Math.random() - 0.5) * 10))); }
  toque(p: number) { let t = false; for (const [id, pino] of this.toques) if (pino === p && this.mont.controles[id]?.['v']) t = true; return Math.round((t ? 18 : 74) + Math.random() * 3); }
  private toques = new Map<string, number>(); defineToque(id: string, pino: number) { this.toques.set(id, pino); }
  pwm(p: number, hz: number, ciclo: number) { this.poe(p, hz ? { modo: 'saida', hz, ciclo, alto: ciclo > 0.5 } : { hz: 0, ciclo: 0, alto: false }); }
  dac(p: number, v: number) { if (p !== 25 && p !== 26) { this.avisa('dacWrite só funciona nos GPIO 25 e 26.'); return; } this.agora(); this.poe(p, { modo: 'saida', alto: v > 127, volts: v / 255 * 3.3, hz: 0 }); this.mont.mundo['dac']?.(this.virt, v); }
  pulso(p: number, v: number, lim: number) { const ini = this.agora(), n = this.no(p); if (n === undefined) { this.avanca(lim); return 0; } const alto = () => (this.rede.alto(n) ? 1 : 0); const espera = (alvo: number) => { while (alto() !== alvo) { const prox = this.fila[0]?.t ?? Infinity; if (prox - ini > lim) { this.ate(ini + lim); return false; } this.ate(prox); } return true; }; if (!espera(v)) return 0; const a = this.virt; if (!espera(1 - v)) return 0; return Math.round(this.virt - a); }
  serial(b: Uint8Array) { if (this.saida.length < 40000) for (const x of b) this.saida.push(x); }
  avisa(t: string) { if (!this.avisos.includes(t)) this.avisos.push(t); }

  // ---- pedidos com texto ----
  pede(op: string, a: string, b: string, c: string): string | Uint8Array | null {
    const m = this.memoria;
    switch (op) {
      case 'nvsLe': return m.nvs[a] ?? null; case 'nvsGrava': m.nvs[a] = b; return '';
      case 'nvsApaga': if (a.endsWith('/*')) Object.keys(m.nvs).filter(k => k.startsWith(a.slice(0, -1))).forEach(k => delete m.nvs[k]); else delete m.nvs[a]; return '';
      case 'arqLe': return m.arquivos[a] ? new Uint8Array(m.arquivos[a]) : null; case 'arqApaga': if (a === '*') m.arquivos = {}; else delete m.arquivos[a]; return '';
      case 'wifi': this.wifi.desde = this.virt; if (a === 'NOME_DA_REDE' || a) this.avisos.length; return '';
      case 'ap': this.wifi.ap = a; return ''; case 'mdns': this.wifi.mdns = a; return ''; case 'redeNome': return REDES[+a]?.[0] ?? '';
      case 'pedido': { const p = this.pedidos.shift(); return p ? `${p.id}\n${p.metodo}\n${p.caminho}\n${p.busca}\n${p.tipo}\n${p.corpo}` : null; }
      case 'busca': { const id = String(++this.nBusca); const [metodo, url] = a.split(' '); this.fim('busca', { id, metodo, url, corpo: b, cabecalhos: c }); return id; }
      case 'buscaPronta': { const r = this.buscas.get(a); if (r !== undefined) this.buscas.delete(a); return r ?? null; }
      case 'bt': this.bt.nome = a; return ''; case 'ble': this.ble.nome = a; return '';
      case 'nowChega': if (this.now.ouve && this.virt >= this.now.prox) { this.now.prox = this.virt + 1e6; this.now.n++; if (Math.random() >= this.now.perda) { const d = new DataView(new ArrayBuffer(7)); d.setUint8(0, 1); d.setUint32(1, this.now.n, true); d.setUint16(5, this.now.leitura, true); return new Uint8Array(d.buffer); } } return null;
      case 'rtc': { const b2 = this.rtc.bytes; this.rtc.bytes = null; return b2; }
    }
    return null;
  }
  dados(op: string, a: string, d: Uint8Array) {
    if (op === 'arqGrava') this.memoria.arquivos[a] = [...d]; else if (op === 'rtc') this.rtc.bytes = d; else if (op === 'btSai') this.bt.sai = (this.bt.sai + new TextDecoder().decode(d)).slice(-4000);
    else if (op === 'bleValor') this.ble.valores[a] = new TextDecoder().decode(d); else if (op === 'nowSai') this.now.sai = [...d].map(x => x.toString(16).padStart(2, '0')).join(' ');
    else if (op === 'resposta') { const [id, codigo, tipo, ...cab] = a.split('\n'); this.fim('resposta', { id: +id, codigo: +codigo, tipo, cabecalhos: cab, corpo: d }); }
  }
  num(op: string, a: number): number {
    switch (op) {
      case 'pausa': this.teto = Math.max(this.virt, a); return 0;
      case 'volta': { const passou = (performance.now() - this.t0) * 1000 - Math.max(this.virt, this.teto); if (passou > 0) this.t0 += passou / 1000; this.teto = Infinity; return 0; }
      case 'mv': return Math.round(this.volts(a) * 1000 + (Math.random() - 0.5) * 6); case 'reinicia': this.fim('reinicia', 3); return 0; case 'motivo': return this.motivo; case 'causa': return this.rtc.causa;
      case 'acordaTempo': this.acorda.tempo = a; return 0; case 'acordaPino': this.acorda.pino = a >> 1; this.acorda.nivel = a & 1; return 0; case 'dorme': this.fim('dorme', { ...this.acorda }); return 0;
      case 'cao': this.cao = { ms: a, em: performance.now() }; return 0; case 'alimenta': this.cao.em = performance.now(); return 0;
      case 'wifi': return !this.wifi.roteador ? 6 : this.wifi.desde >= 0 && this.virt - this.wifi.desde > 1.4e6 ? 3 : 6; case 'wifiSai': this.wifi.desde = -1; return 0; case 'varre': return this.wifi.roteador ? 5 : 2; case 'redeSinal': return REDES[a][1] + Math.round((Math.random() - 0.5) * 5); case 'redeCanal': return REDES[a][2];
      case 'aparelhos': return this.wifi.aparelhos; case 'web': this.wifi.web = true; return 0; case 'arqUso': return 8192 + Object.values(this.memoria.arquivos).reduce((s, x) => s + 4096 + Math.ceil(x.length / 4096) * 4096, 0);
      case 'btCliente': return +this.bt.cliente; case 'btTem': return this.bt.chega.length; case 'btLe': return this.bt.chega.shift() ?? -1; case 'bleEvento': { const e = this.ble.evento; this.ble.evento = 0; return e; } case 'nowOuve': this.now.ouve = true; this.now.prox = this.virt + 1e6; return 0;
    }
    return 0;
  }
  /** Mensagens do celular, do roteador e da outra placa. */
  deFora(k: string, v: any) {
    if (k === 'roteador') { this.wifi.roteador = v; if (v && this.wifi.desde >= 0) this.wifi.desde = this.virt; } else if (k === 'aparelhos') this.wifi.aparelhos = v; else if (k === 'pedido') this.pedidos.push(v); else if (k === 'buscaPronta') this.buscas.set(v.id, `${v.codigo}\n${v.corpo}`);
    else if (k === 'bt') this.bt.cliente = v; else if (k === 'btTexto') this.bt.chega.push(...new TextEncoder().encode(v + '\n')); else if (k === 'ble') { this.ble.cliente = v; this.ble.evento = v ? 1 : 2; } else if (k === 'now') Object.assign(this.now, v);
  }
  extra() { return { wifi: { ...this.wifi, conectado: this.num('wifi', 0) === 3 }, bt: { nome: this.bt.nome, cliente: this.bt.cliente, sai: this.bt.sai }, ble: { nome: this.ble.nome, cliente: this.ble.cliente, valores: this.ble.valores }, now: { ouve: this.now.ouve, sai: this.now.sai, n: this.now.n }, cao: this.cao.ms, avisos: this.avisos, arquivos: Object.fromEntries(Object.entries(this.memoria.arquivos).map(([k, v]) => [k, v.length])) }; }
}
