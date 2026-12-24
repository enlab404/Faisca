import { CPU, AVRIOPort, AVRTimer, AVRUSART, AVRADC, AVREEPROM, AVRSPI, AVRTWI, AVRClock, avrInstruction, portBConfig, portCConfig, portDConfig, timer0Config, timer1Config, timer2Config, usart0Config, adcConfig, eepromConfig, spiConfig, twiConfig, clockConfig, PinState } from 'avr8js';
import { Rede } from './rede';
import { Montagem } from './modelos';
import type { Ligacoes } from './tipos';

const HZ = 16e6;
/** Arduino Uno: executa o binário real, instrução por instrução, ligado à rede do circuito. */
export class Uno {
  cpu: CPU; rede: Rede; mont: Montagem; usart: AVRUSART; adc: AVRADC; memoria: Uint8Array; saida: number[] = []; fila: number[] = [];
  private portas: { [k: string]: AVRIOPort }; private estados: number[] = Array(20).fill(-1);
  aoPino?: (p: string, alto: boolean, modo: string, t: number) => void;

  constructor(hex: string, eeprom: Uint8Array | null) {
    const prog = new Uint16Array(0x4000); const b = new Uint8Array(prog.buffer);
    for (const l of hex.split(/\r?\n/)) if (l[0] === ':' && l.slice(7, 9) === '00') { const n = parseInt(l.slice(1, 3), 16), a = parseInt(l.slice(3, 7), 16); for (let i = 0; i < n; i++) b[a + i] = parseInt(l.slice(9 + i * 2, 11 + i * 2), 16); }
    const cpu = this.cpu = new CPU(prog);
    this.portas = { B: new AVRIOPort(cpu, portBConfig), C: new AVRIOPort(cpu, portCConfig), D: new AVRIOPort(cpu, portDConfig) };
    [timer0Config, timer1Config, timer2Config].forEach(t => new AVRTimer(cpu, t));
    const spi = new AVRSPI(cpu, spiConfig, HZ); spi.onByte = () => cpu.addClockEvent(() => spi.completeTransfer(0xff), spi.transferCycles);
    new AVRClock(cpu, HZ, clockConfig);
    this.memoria = eeprom?.length === 1024 ? eeprom : new Uint8Array(1024).fill(255); const mem = this.memoria;
    new AVREEPROM(cpu, { readMemory: a => mem[a & 1023], writeMemory: (a, v) => { mem[a & 1023] &= v; }, eraseMemory: a => { mem[a & 1023] = 255; } }, eepromConfig);
    this.usart = new AVRUSART(cpu, usart0Config, HZ); this.usart.onByteTransmit = v => { if (this.saida.length < 20000) this.saida.push(v); };
    this.rede = new Rede({ agora: () => this.us(), agendar: (us, f) => { cpu.addClockEvent(f, Math.max(1, Math.round(us * 16))); }, entrada: (p, a) => { const [q, i] = this.porta(p); if (q) this.portas[q].setPin(i, a); } });
    this.mont = new Montagem(this.rede);
    this.adc = new AVRADC(cpu, adcConfig); const padrao = this.adc.onADCRead; this.adc.onADCRead = e => { if (e.type === 0 && e.channel < 6) this.adc.channelValues[e.channel] = this.rede.tensao(this.rede.noDoPino.get('A' + e.channel)); padrao.call(this.adc, e); };
    const twi = new AVRTWI(cpu, twiConfig, HZ); let alvo: any = null;
    twi.eventHandler = { start: () => twi.completeStart(), stop: () => { alvo = null; twi.completeStop(); }, connectToSlave: (a, w) => { alvo = this.mont.i2c.find(x => x!.endereco === a) ?? null; alvo?.inicio(w); twi.completeConnect(!!alvo); }, writeByte: v => { alvo?.escreve(v); twi.completeWrite(!!alvo); }, readByte: () => twi.completeRead(alvo ? alvo.le() : 0xff) };
    (['B', 'C', 'D'] as const).forEach(q => this.portas[q].addListener(() => this.leiaPorta(q)));
  }
  us() { return this.cpu.cycles / 16; }
  private porta(p: string): [string, number] { if (p[0] === 'A') return ['C', +p.slice(1)]; const n = +p.slice(1); return p[0] !== 'D' ? ['', 0] : n < 8 ? ['D', n] : ['B', n - 8]; }
  private leiaPorta(q: 'B' | 'C' | 'D') {
    const ini = q === 'D' ? 0 : q === 'B' ? 8 : 14, n = q === 'D' ? 8 : 6;
    for (let i = 0; i < n; i++) { const e = this.portas[q].pinState(i); if (e === this.estados[ini + i]) continue; this.estados[ini + i] = e; const nome = q === 'C' ? 'A' + i : 'D' + (ini + i);
      const modo = e === PinState.Input ? 'entrada' : e === PinState.InputPullUp ? 'puxa' : 'saida'; this.rede.pino(nome, { modo, alto: e === PinState.High, hz: 0, ciclo: 0 }); this.aoPino?.(nome, e === PinState.High, modo, this.us()); }
  }
  liga(l: Ligacoes) { this.mont.monta(l); }
  serial(t: string) { for (const b of new TextEncoder().encode(t)) this.fila.push(b); }
  /** Executa até o instante pedido (ciclos) ou até estourar o tempo de parede. */
  executa(ate: number, limiteMs = 14) {
    const cpu = this.cpu, fim = performance.now() + limiteMs;
    while (cpu.cycles < ate) {
      for (let i = 0; i < 20000 && cpu.cycles < ate; i++) { avrInstruction(cpu); cpu.tick(); }
      if (this.fila.length && this.usart.rxEnable && !this.usart.rxBusy && this.usart.writeByte(this.fila[0])) this.fila.shift();
      if (performance.now() > fim) break;
    }
  }
}
