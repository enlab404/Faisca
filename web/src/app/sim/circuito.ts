import type { Circuito, Fio, Ligacoes, Peca, PecaDef, Placa } from './tipos';

export const U = 10; // 1 furo = 2,54 mm = 10 unidades
export const LINHAS: Record<string, number> = { a: 46, b: 56, c: 66, d: 76, e: 86, f: 116, g: 126, h: 136, i: 146, j: 156 };
export const TRILHOS: Record<string, number> = { 'T+': 12, 'T-': 22, 'B+': 180, 'B-': 190 };
export const ALTURA_PROTO = 202, VAO = 62;

const K = 10 / 9.6, topoUno = ['SCL', 'SDA', 'AREF', 'GNDa', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'], topoUno2 = ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'];
const PINOS_UNO: Record<string, [number, number]> = {};
topoUno.forEach((p, i) => (PINOS_UNO[p] = [(87.4 + i * 9.6) * K, 9.4])); topoUno2.forEach((p, i) => (PINOS_UNO[p] = [(189 + i * 9.6) * K, 9.4]));
['IOREF', 'RESET', '3V3', '5V', 'GND', 'GNDb', 'VIN'].forEach((p, i) => (PINOS_UNO[p] = [(131 + i * 9.6) * K, 199.6])); ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach((p, i) => (PINOS_UNO[p] = [(208 + i * 9.6) * K, 199.6]));
const PINOS_ESP: Record<string, [number, number]> = {};
['VIN', 'GND', 'D13', 'D12', 'D14', 'D27', 'D26', 'D25', 'D33', 'D32', 'D35', 'D34', 'D39', 'D36', 'EN'].forEach((p, i) => (PINOS_ESP[p] = [48 + i * 13, 11]));
['3V3', 'GNDa', 'D15', 'D2', 'D4', 'D16', 'D17', 'D5', 'D18', 'D19', 'D21', 'D3', 'D1', 'D22', 'D23'].forEach((p, i) => (PINOS_ESP[p] = [48 + i * 13, 121]));
export const PLACAS = { uno: { w: 286, h: 209, pinos: PINOS_UNO }, esp32: { w: 268, h: 132, pinos: PINOS_ESP } } as const;

/** Módulos: tamanho real (em furos x10) e pinos no rodapé. `encaixa` = espetado direto na protoboard. */
interface Mod { w: number; h: number; pinos: string[]; encaixa: boolean; dx?: number }
export const MODULOS: Record<string, Mod> = {
  hcsr04: { w: 176, h: 82, pinos: ['vcc', 'trig', 'echo', 'gnd'], encaixa: true }, dht: { w: 62, h: 112, pinos: ['vcc', 'out', 'gnd'], encaixa: true }, pir: { w: 126, h: 104, pinos: ['vcc', 'out', 'gnd'], encaixa: true },
  som: { w: 62, h: 122, pinos: ['out', 'gnd', 'vcc'], encaixa: true }, tcrt: { w: 62, h: 122, pinos: ['vcc', 'gnd', 'out'], encaixa: true }, obstaculo: { w: 92, h: 128, pinos: ['out', 'gnd', 'vcc'], encaixa: true }, obstaculo2: { w: 92, h: 128, pinos: ['out', 'gnd', 'vcc', 'brilho'], encaixa: true },
  joystick: { w: 112, h: 134, pinos: ['gnd', 'vcc', 'x', 'y', 'sw'], encaixa: true }, lcd: { w: 316, h: 150, pinos: ['vss', 'vdd', 'v0', 'rs', 'rw', 'e', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'a', 'kk'], encaixa: true, dx: 34 }, matriz: { w: 128, h: 182, pinos: ['vcc', 'gnd', 'din', 'cs', 'clk'], encaixa: true }, rtc: { w: 146, h: 92, pinos: ['sda', 'scl', 'vcc', 'gnd'], encaixa: true },
  solo: { w: 104, h: 158, pinos: ['gnd', 'vcc', 'out'], encaixa: false }, sondas: { w: 104, h: 150, pinos: ['gnd', 's0', 's1', 's2'], encaixa: false }, servo: { w: 124, h: 96, pinos: ['sinal', 'vcc', 'gnd'], encaixa: false }, l298: { w: 330, h: 176, pinos: ['ena', 'in1', 'in2', 'in3', 'in4', 'enb', 'gnd'], encaixa: false },
  passo: { w: 232, h: 128, pinos: ['in1', 'in2', 'in3', 'in4', 'gnd'], encaixa: false }, rele: { w: 226, h: 124, pinos: ['in', 'gnd', 'vcc'], encaixa: false }, teclado: { w: 168, h: 188, pinos: ['l0', 'l1', 'l2', 'l3', 'c0', 'c1', 'c2', 'c3'], encaixa: false },
  pilha: { w: 206, h: 66, pinos: ['mais', 'menos'], encaixa: false }, fonte: { w: 96, h: 76, pinos: ['mais', 'menos'], encaixa: false }, toque: { w: 88, h: 88, pinos: ['fio'], encaixa: false }, alto: { w: 128, h: 112, pinos: ['in', 'gnd'], encaixa: false }, motor: { w: 250, h: 104, pinos: ['m1', 'm2', 'mais', 'menos'], encaixa: false }
};
export const CORES = ['#f2c230', '#2f9e54', '#2f6fd0', '#e8742a', '#8a4fc4', '#e9e9ea', '#7b4a2b', '#8d949b', '#e46aa7', '#28a9b8'];
const VERM = '#d8322b', PRETO = '#23262b', LARANJA = '#ef7f1a';
export const NOMES_PECAS: Record<string, string> = { led: 'LED', rgb: 'LED RGB', seg7: 'Display de 7 segmentos', botao: 'Botão', pot: 'Potenciômetro', ldr: 'Sensor de luz (LDR)', ntc: 'Termistor NTC', lm35: 'Termômetro LM35', pilha: 'Pilha AA', buzzer: 'Buzzer', dht: 'Sensor DHT11', hcsr04: 'Ultrassom HC-SR04', pir: 'Sensor de presença PIR', som: 'Sensor de som', solo: 'Umidade do solo', sondas: "Copo d'água com sondas", tcrt: 'Sensor de linha', obstaculo: 'Sensor óptico', joystick: 'Joystick', lcd: 'LCD 16x2', hc595: '74HC595', matriz: 'Matriz 8x8 MAX7219', teclado: 'Teclado 4x4', ir: 'Receptor infravermelho', rtc: 'Relógio DS3231', servo: 'Servo SG90', motor: 'Motor DC', l298: 'Ponte H L298N', passo: 'Motor de passo', rele: 'Relé com bomba', toque: 'Papel-alumínio', alto: 'Alto-falante', fonte: 'Fonte de 5 V', resistor: 'Resistor', diodo: 'Diodo 1N4007', tip120: 'Transistor TIP120' };

const pin = (p: number | string) => (typeof p === 'number' ? 'D' + p : p);
class Montador {
  c = 3; pecas: Peca[] = []; fios: Fio[] = []; n = 0; nc = 0; usa5 = false; usa3 = false; trilhoTopo = false; mods: { p: Peca; m: Mod; col: number }[] = [];
  constructor(public placa: Placa) {}
  cols(n: number) { const c = this.c; this.c += n; return c; }
  peca(tipo: string, pernas: Record<string, string>, op: any = {}, nome = ''): Peca { const p = { id: tipo + ++this.n, tipo, nome: nome || NOMES_PECAS[tipo] || tipo, x: 0, y: 0, w: 0, h: 0, pernas, op }; this.pecas.push(p); return p; }
  fio(de: string, para: string, cor: string) { this.fios.push({ id: 'f' + (this.fios.length + 1), de, para, cor }); }
  sinal(pino: number | string, furo: string) { this.fio(pin(pino), furo, CORES[this.nc++ % CORES.length]); }
  terra(furo: string, col: number) { this.fio(furo, 'B-' + col, PRETO); }
  mais(furo: string, col: number, cinco = false) { // 3,3 V no ESP32, a não ser que o módulo peça 5 V
    if (this.placa === 'esp32' && cinco) { this.usa5 = true; this.fio(furo, '@5' + col, VERM); } else { this.usa3 = true; this.fio(furo, 'B+' + col, this.placa === 'uno' ? VERM : LARANJA); }
  }
  resistor(a: string, b: string, ohms: number) { return this.peca('resistor', { a, b }, { ohms }, ohms >= 1000 ? `Resistor de ${ohms / 1000} kΩ` : `Resistor de ${ohms} Ω`); }
  ponte(col: number, cor = '#b9c0c7') { this.fio(`c${col}f`, `c${col}e`, cor); }

  modulo(tipo: string, chave: string, liga: Record<string, any>, op: any, nome?: string) {
    const m = MODULOS[chave], n = m.pinos.length, ocupa = m.encaixa ? Math.ceil(m.w / U) + 1 : n + 2, ini = this.cols(ocupa), c0 = m.encaixa ? ini + Math.round((m.dx !== undefined ? m.dx : (m.w - (n - 1) * U) / 2) / U) : ini;
    const p = this.peca(tipo, {}, { ...op, mod: chave }, nome); p.w = m.w; p.h = m.h; this.mods.push({ p, m, col: c0 });
    m.pinos.forEach((q, i) => {
      const col = c0 + i, v = liga[q]; if (m.encaixa) p.pernas[q] = `c${col}a`; else { p.pernas[q] = `${p.id}.${q}`; if (v !== undefined) this.fio(p.pernas[q], `c${col}a`, v === 'GND' ? (tipo === 'servo' ? '#7b4a2b' : PRETO) : v === '5V' || v === 'fonte' ? VERM : tipo === 'servo' ? LARANJA : CORES[(this.nc) % CORES.length]); }
      if (v === undefined) return;
      if (v === 'GND') this.fio(`c${col}e`, 'B-' + col, PRETO); else if (v === '5V') this.mais(`c${col}e`, col, true); else if (v === 'fonte') this.fio(`c${col}d`, '@fonte', VERM); else if (typeof v === 'function') v(col); else { this.sinal(v, `c${col}j`); this.ponte(col, this.fios[this.fios.length - 1].cor); }
    });
    return { p, c0 };
  }

  poe(d: PecaDef) {
    const nome = d.nome;
    switch (d.t) {
      case 'led': { const c = this.cols(3); this.sinal(d['p'], `c${c}j`); if (d['r'] !== 0) this.resistor(`c${c}g`, `c${c}d`, d['r'] ?? 220); else this.ponte(c); this.peca('led', { a: `c${c}a`, k: `T-${c + 1}` }, { cor: d['cor'] ?? 'vermelho' }, nome); this.trilhoTopo = true; break; }
      case 'rgb': { const c = this.cols(5); [0, 2, 3].forEach((o, i) => { this.sinal(d['p'][i], `c${c + o}j`); this.resistor(`c${c + o}g`, `c${c + o}d`, 220); }); this.peca('rgb', { r: `c${c}a`, com: `T-${c + 1}`, g: `c${c + 2}a`, b: `c${c + 3}a` }, {}, nome); this.trilhoTopo = true; break; }
      case 'botao': { const c = this.cols(4); this.sinal(d['p'], `c${c}j`); this.terra(`c${c + 2}j`, c + 2); this.peca('botao', { a: `c${c}f`, b: `c${c + 2}f` }, { cor: d['cor'] ?? 'vermelho', ...(d['sensor'] ? { sensor: true } : {}) }, nome); break; }
      case 'pot': { const c = this.cols(6); this.mais(`c${c}j`, c); this.sinal(d['p'], `c${c + 2}j`); this.terra(`c${c + 4}j`, c + 4); this.peca('pot', { a: `c${c}f`, m: `c${c + 2}f`, b: `c${c + 4}f` }, {}, nome); break; }
      case 'buzzer': { const c = this.cols(6) + 1; this.sinal(d['p'], `c${c}j`); this.terra(`c${c + 3}j`, c + 3); this.peca('buzzer', { mais: `c${c}g`, menos: `c${c + 3}g` }, {}, nome); break; }
      case 'ldr': { const c = this.cols(8); this.mais(`c${c}j`, c); this.peca('ldr', { a: `c${c}f`, b: `c${c + 2}f` }, d['colorimetro'] ? { colorimetro: true } : {}, nome); this.sinal(d['p'], `c${c + 2}j`); this.resistor(`c${c + 2}h`, `c${c + 6}h`, 10000); this.terra(`c${c + 6}j`, c + 6); break; }
      case 'ntc': { const c = this.cols(8); this.mais(`c${c}j`, c); this.resistor(`c${c}h`, `c${c + 4}h`, 10000); this.sinal(d['p'], `c${c + 4}j`); this.peca('ntc', { a: `c${c + 4}f`, b: `c${c + 6}f` }, {}, nome); this.terra(`c${c + 6}j`, c + 6); break; }
      case 'lm35': { const c = this.cols(5) + 1; this.mais(`c${c}j`, c, true); this.sinal(d['p'], `c${c + 1}j`); this.terra(`c${c + 2}j`, c + 2); this.peca('lm35', { vcc: `c${c}f`, out: `c${c + 1}f`, gnd: `c${c + 2}f` }, {}, nome); break; }
      case 'ir': { const c = this.cols(5) + 1; this.sinal(d['p'], `c${c}j`); this.terra(`c${c + 1}j`, c + 1); this.mais(`c${c + 2}j`, c + 2); this.peca('ir', { out: `c${c}f`, gnd: `c${c + 1}f`, vcc: `c${c + 2}f` }, {}, nome); break; }
      case 'seg7': { const c = this.cols(15), x = this.cols(7) + 1, seg = ['a', 'b', 'c', 'd', 'e', 'f', 'g'], onde: Record<string, [number, string, string]> = { g: [0, 'b', 'c'], f: [1, 'b', 'c'], a: [3, 'b', 'c'], b: [4, 'b', 'c'], e: [0, 'h', 'g'], d: [1, 'h', 'g'], c: [3, 'h', 'g'] };
        const pernas: Record<string, string> = { com: `c${x + 2}g` }; this.terra(`c${x + 2}j`, x + 2);
        seg.forEach((s, i) => { const q = c + i * 2; this.sinal(d['p'][i], `c${q}j`); this.resistor(`c${q}g`, `c${q}d`, 220); const [o, l, pe] = onde[s]; pernas[s] = `c${x + o}${pe}`; this.fio(`c${q}${'abcabca'[i]}`, `c${x + o}${l === 'b' ? 'ab'[i % 2] : 'ihi'[i % 3]}`, CORES[(this.nc - 1) % CORES.length]); }); this.peca('seg7', pernas, {}, nome); break; }
      case 'hc595': { const c = this.cols(10) + 1, pe: Record<string, string> = { q1: `c${c}f`, q2: `c${c + 1}f`, q3: `c${c + 2}f`, q4: `c${c + 3}f`, q5: `c${c + 4}f`, q6: `c${c + 5}f`, q7: `c${c + 6}f`, gnd: `c${c + 7}f`, vcc: `c${c}e`, q0: `c${c + 1}e`, ds: `c${c + 2}e`, oe: `c${c + 3}e`, st: `c${c + 4}e`, sh: `c${c + 5}e`, mr: `c${c + 6}e` };
        this.peca('hc595', pe, {}, nome); this.terra(`c${c + 7}j`, c + 7); this.trilhoTopo = true; this.fio(`c${c}b`, `T+${c}`, VERM); this.fio(`c${c + 6}b`, `T+${c + 6}`, VERM); this.fio(`c${c + 3}b`, `T-${c + 3}`, PRETO); this.sinal(d['ds'], `c${c + 2}a`); this.sinal(d['st'], `c${c + 4}a`); this.sinal(d['sh'], `c${c + 5}a`);
        for (let i = 0; i < 8; i++) { const l = this.cols(3), cor = CORES[(i + 3) % CORES.length]; this.fio(i ? `c${c + i - 1}${'jihg'[i % 4]}` : `c${c + 1}a`, `c${l}${'jih'[i % 3]}`, cor); this.resistor(`c${l}g`, `c${l}d`, 220); this.peca('led', { a: `c${l}a`, k: `T-${l + 1}` }, { cor: ['vermelho', 'vermelho', 'amarelo', 'amarelo', 'verde', 'verde', 'azul', 'azul'][i] }, `LED Q${i}`); } break; }
      case 'lcd': { const { c0 } = this.modulo('lcd', 'lcd', { vss: 'GND', vdd: '5V', rs: d['rs'], rw: 'GND', e: d['e'], d4: d['d'][0], d5: d['d'][1], d6: d['d'][2], d7: d['d'][3], kk: 'GND' }, {}, nome); this.resistor(`c${c0 + 14}g`, `c${c0 + 14}d`, 220); this.mais(`c${c0 + 14}j`, c0 + 14);
        const c = this.cols(6); this.mais(`c${c}j`, c); this.terra(`c${c + 4}j`, c + 4); this.fio(`c${c + 2}j`, `c${c0 + 2}c`, '#2f9e54'); this.peca('pot', { a: `c${c}f`, m: `c${c + 2}f`, b: `c${c + 4}f` }, { ini: 0.12, contraste: true }, 'Contraste do LCD'); break; }
      case 'hcsr04': { const op = { radar: d['radar'], robo: d['robo'] }; if (d['divisor']) this.modulo('hcsr04', 'hcsr04', { vcc: '5V', trig: d['trig'], gnd: 'GND', echo: (col: number) => { const c = this.cols(11); this.resistor(`c${col}d`, `c${col}g`, 1000); this.fio(`c${col}j`, `c${c + 1}j`, '#8a4fc4'); this.sinal(d['echo'], `c${c + 1}i`); this.resistor(`c${c + 1}h`, `c${c + 5}h`, 2000); this.terra(`c${c + 5}j`, c + 5); } }, op, nome); else this.modulo('hcsr04', 'hcsr04', { vcc: '5V', trig: d['trig'], echo: d['echo'], gnd: 'GND' }, op, nome); break; }
      case 'obstaculo': this.modulo('obstaculo', d['brilho'] ? 'obstaculo2' : 'obstaculo', { out: d['p'], gnd: 'GND', vcc: '5V', brilho: d['brilho'] }, { moedas: d['moedas'] }, nome); break;
      case 'dht': case 'pir': case 'som': case 'solo': this.modulo(d.t, d.t, { vcc: '5V', out: d['p'], gnd: 'GND' }, {}, nome); break;
      case 'tcrt': this.modulo('tcrt', 'tcrt', { vcc: '5V', out: d['p'], gnd: 'GND' }, { lado: d['lado'] }, nome); break;
      case 'joystick': this.modulo('joystick', 'joystick', { vcc: '5V', gnd: 'GND', x: d['x'], y: d['y'], sw: d['sw'] }, {}, nome); break;
      case 'matriz': this.modulo('matriz', 'matriz', { vcc: '5V', gnd: 'GND', din: d['din'], cs: d['cs'], clk: d['clk'] }, {}, nome); break;
      case 'rtc': this.modulo('rtc', 'rtc', { vcc: '5V', gnd: 'GND', sda: d['sda'], scl: d['scl'] }, {}, nome); break;
      case 'sondas': this.modulo('sondas', 'sondas', { gnd: 'GND', s0: d['p'][0], s1: d['p'][1], s2: d['p'][2] }, {}, nome); break;
      case 'servo': this.modulo('servo', 'servo', { sinal: d['p'], vcc: d['fonte'] ? 'fonte' : '5V', gnd: 'GND' }, {}, nome); break;
      case 'l298': this.modulo('l298', 'l298', { in1: d['a'][0], in2: d['a'][1], ena: d['a'][2], in3: d['b'][0], in4: d['b'][1], enb: d['b'][2], gnd: 'GND' }, { arena: d['arena'] }, nome); break;
      case 'passo': this.modulo('passo', 'passo', { in1: d['p'][0], in2: d['p'][1], in3: d['p'][2], in4: d['p'][3], gnd: 'GND' }, {}, nome); break;
      case 'rele': this.modulo('rele', 'rele', { in: d['p'], gnd: 'GND', vcc: '5V' }, {}, nome); break;
      case 'teclado': this.modulo('teclado', 'teclado', Object.fromEntries([...d['l'].map((p: any, i: number) => ['l' + i, p]), ...d['c'].map((p: any, i: number) => ['c' + i, p])]), {}, nome); break;
      case 'pilha': this.modulo('pilha', 'pilha', { mais: d['p'], menos: 'GND' }, {}, nome); break;
      case 'toque': this.modulo('toque', 'toque', { fio: d['p'] }, {}, nome); break;
      case 'alto': this.modulo('alto', 'alto', { in: d['p'], gnd: 'GND' }, {}, nome); break;
      case 'motor': { const c = this.cols(8), t = this.cols(9) + 4; const p = this.peca('motor', {}, { mod: 'motor' }, nome), m = MODULOS['motor']; p.w = m.w; p.h = m.h; this.mods.push({ p, m, col: c }); const q: Record<string, number> = { m1: c, m2: c + 4, mais: c + 5, menos: c + 6 };
        for (const k in q) { p.pernas[k] = `${p.id}.${k}`; this.fio(p.pernas[k], `c${q[k]}a`, k === 'menos' ? PRETO : k === 'm1' ? '#2f6fd0' : VERM); } this.fio(`c${c + 4}b`, `c${c + 5}b`, VERM); this.fio(`c${c + 6}e`, `B-${c + 6}`, PRETO); this.peca('diodo', { a: `c${c}c`, k: `c${c + 4}c` });
        this.resistor(`c${t - 4}h`, `c${t}h`, 1000); this.sinal(d['p'], `c${t - 4}j`); this.peca('tip120', { b: `c${t}f`, c: `c${t + 1}f`, e: `c${t + 2}f` }); this.fio(`c${t + 1}h`, `c${c}e`, '#2f6fd0'); this.terra(`c${t + 2}j`, t + 2); Object.assign(p.pernas, { base: `c${t}f`, coletor: `c${t + 1}f`, emissor: `c${t + 2}f` }); break; }
    }
  }
}

/** Monta a protoboard inteira a partir da lista de peças. O resultado é sempre o mesmo para a mesma lista. */
export function montaCircuito(placa: Placa, defs: PecaDef[], extras: Fio[] = []): Circuito {
  const m = new Montador(placa); defs.forEach(d => m.poe(d));
  if (m.fios.some(f => f.para === '@fonte')) { const c = m.cols(4), p = m.peca('fonte', {}, { mod: 'fonte' }); const mo = MODULOS['fonte']; p.w = mo.w; p.h = mo.h; m.mods.push({ p, m: mo, col: c }); p.pernas = { mais: p.id + '.mais', menos: p.id + '.menos' }; m.fio(p.id + '.mais', `c${c}a`, VERM); m.fio(p.id + '.menos', `c${c + 1}a`, PRETO); m.fio(`c${c + 1}e`, 'B-' + (c + 1), PRETO); let i = 0; m.fios.filter(f => f.para === '@fonte').forEach(f => (f.para = `c${c}${'cdb'[i++ % 3]}`)); }
  const misto = placa === 'esp32' && m.usa5 && m.usa3; m.fios.filter(f => f.para.startsWith('@5')).forEach(f => (f.para = (misto ? 'T+' : 'B+') + f.para.slice(2)));
  const colunas = m.c > 30 ? 63 : 30, usaGnd = m.fios.some(f => /^[TB]-/.test(f.para)) || m.trilhoTopo, base: Fio[] = [];
  const add = (de: string, para: string, cor: string) => base.push({ id: 'b' + (base.length + 1), de, para, cor });
  if (placa === 'uno') { if (m.usa3 || m.fios.some(f => /^T\+/.test(f.para))) add('5V', 'B+1', VERM); if (usaGnd) add('GNDa', 'B-2', PRETO); }
  else { if (misto) { add('3V3', 'B+1', LARANJA); add('VIN', 'T+1', VERM); } else if (m.usa5) add('VIN', 'B+1', VERM); else if (m.usa3) add('3V3', 'B+1', LARANJA); if (usaGnd) add('GND', 'B-2', PRETO); }
  if (m.trilhoTopo) add(`T-${colunas}`, `B-${colunas}`, PRETO); if (placa === 'uno' && m.fios.some(f => /^T\+/.test(f.para))) add(`T+${colunas}`, `B+${colunas}`, VERM);
  // módulos na faixa de cima
  const wp = colunas * U + 20, alt = Math.max(0, ...m.mods.map(x => (x.m.encaixa ? x.m.h - 34 : x.m.h + 34))); let largura = Math.max(wp + 110, PLACAS[placa].w + 90);
  const bx = () => (largura - wp) / 2, colx = (c: number) => bx() + 15 + (c - 1) * U;
  const total = m.mods.reduce((s, x) => s + x.m.w + 12, 0); if (total + 24 > largura) largura = total + 24;
  for (const x of m.mods) { x.p.y = alt + (x.m.encaixa ? 40 - x.m.h : -x.m.h - 26) + 8; x.p.x = x.m.encaixa ? colx(x.col) - (x.m.dx ?? (x.m.w - (x.m.pinos.length - 1) * U) / 2) : colx(x.col) + ((x.m.pinos.length - 1) * U) / 2 - x.m.w / 2; }
  // empurra os módulos soltos até ninguém ficar por cima de ninguém
  const ordem = [...m.mods].sort((a, b) => a.p.x + a.p.w / 2 - b.p.x - b.p.w / 2), solto = (x: any) => !x.m.encaixa; let lim = 8; for (const x of ordem) { if (solto(x)) x.p.x = Math.max(x.p.x, lim); lim = Math.max(lim, x.p.x + x.p.w + 12); } lim = largura - 8; for (const x of [...ordem].reverse()) { if (solto(x)) x.p.x = Math.min(x.p.x, lim - x.p.w); lim = Math.min(lim, x.p.x - 12); }
  const falta = Math.max(0, ...m.mods.map(x => Math.max(8 - x.p.x, x.p.x + x.p.w + 8 - largura))); if (falta > 0) { largura += 2 * falta; for (const x of m.mods) x.p.x += falta; }
  return { placa, colunas, largura, topo: alt + 8, pecas: m.pecas, fios: [...base, ...m.fios, ...extras] };
}

export const xCol = (c: Circuito, col: number) => (c.largura - (c.colunas * U + 20)) / 2 + 15 + (col - 1) * U;
export const origemPlaca = (c: Circuito): [number, number] => [(c.largura - PLACAS[c.placa].w) / 2 + (c.placa === 'uno' ? -14 : 0), c.topo + ALTURA_PROTO + VAO];
export const alturaTotal = (c: Circuito) => c.topo + ALTURA_PROTO + VAO + PLACAS[c.placa].h + 40;

/** Posição na tela de um furo, trilho, pino da placa ou pino de módulo. */
export function ponto(c: Circuito, e: string): [number, number] {
  let m = /^c(\d+)([a-j])$/.exec(e); if (m) return [xCol(c, +m[1]), c.topo + LINHAS[m[2]]];
  m = /^([TB][+-])(\d+)$/.exec(e); if (m) return [xCol(c, +m[2]), c.topo + TRILHOS[m[1]]];
  m = /^(\w+)\.(\w+)$/.exec(e); if (m) { const p = c.pecas.find(x => x.id === m![1]); if (p) { const mo = MODULOS[p.op['mod']], i = mo.pinos.indexOf(m[2]); return [p.x + p.w / 2 + (i - (mo.pinos.length - 1) / 2) * U, p.y + p.h]; } }
  const q = (PLACAS[c.placa].pinos as any)[e], [ox, oy] = origemPlaca(c); return q ? [ox + q[0], oy + q[1]] : [0, 0];
}

/** Nome do trecho metálico a que uma ponta pertence. */
export function trecho(e: string): string { let m = /^c(\d+)([a-j])$/.exec(e); if (m) return (m[2] <= 'e' ? 't' : 'b') + m[1]; m = /^([TB][+-])\d+$/.exec(e); if (m) return m[1]; return /^GND/.test(e) ? 'GND' : e; }

/** Junta tudo que está ligado por fio e devolve os nós elétricos para o simulador. */
export function ligacoes(c: Circuito, soltos: Set<string> = new Set()): Ligacoes & { curto: boolean; nomes: Map<string, number> } {
  const pai = new Map<string, string>(); const raiz = (s: string): string => { let p = pai.get(s); if (p === undefined) { pai.set(s, s); return s; } while (p !== s) { s = p!; p = pai.get(s)!; } return s; }; const une = (a: string, b: string) => { const x = raiz(trecho(a)), y = raiz(trecho(b)); if (x !== y) pai.set(x, y); };
  for (const p of Object.keys(PLACAS[c.placa].pinos)) raiz(trecho(p)); for (const p of c.pecas) for (const e of Object.values(p.pernas)) raiz(trecho(e)); for (const f of c.fios) if (!soltos.has(f.id)) une(f.de, f.para);
  const ids = new Map<string, number>(), no = (e: string) => { const r = raiz(trecho(e)); if (!ids.has(r)) ids.set(r, ids.size); return ids.get(r)!; };
  const pinos: Record<string, number> = {}; for (const p of Object.keys(PLACAS[c.placa].pinos)) if (/^(D|A)\d+$/.test(p) || p === '3V3') pinos[p] = no(p);
  const terra = no('GND'), alim = no(c.placa === 'uno' ? '5V' : 'VIN'); const pecas = c.pecas.map(p => ({ id: p.id, tipo: p.tipo, op: p.op, pernas: Object.fromEntries(Object.entries(p.pernas).map(([k, e]) => [k, no(e)])) }));
  const nomes = new Map<string, number>(); for (const k of pai.keys()) nomes.set(k, no(k));
  return { vcc: c.placa === 'uno' ? 5 : 3.3, terra, alim, pinos, pecas, nos: ids.size, curto: terra === alim || terra === pinos['3V3'], nomes };
}
