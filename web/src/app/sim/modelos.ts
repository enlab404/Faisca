import { Rede } from './rede';
import type { Ligacoes } from './tipos';

type P = Record<string, number>;
export interface Contexto { rede: Rede; ctl: Record<string, any>; op: Record<string, any>; mundo: Record<string, any>; id: string }
export interface Modelo { /** estado para a tela; dt em microssegundos desde a última foto */ foto(dt: number): any; ctl?(k: string, v: any): void; i2c?: { endereco: number; inicio(escrita: boolean): void; escreve(v: number): void; le(): number } }

/** Mede quanto tempo o nó fica alto e a frequência dos pulsos. */
class Medidor {
  alto = false; desde = 0; soma = 0; subida = 0; periodo = 0; ultima = 0; largura = 0;
  constructor(private r: Rede, private no?: number) { r.ouvir(no, (a, t) => { if (this.alto) { this.soma += t - this.desde; this.largura = t - this.desde; } if (a) { this.periodo = t - this.subida; this.subida = t; } this.alto = a; this.desde = t; this.ultima = t; }); }
  ciclo(dt: number) { const p = this.r.pwm(this.no); if (p) return p.ciclo; const t = this.r.mundo.agora(); if (this.alto) { this.soma += t - this.desde; this.desde = t; } const c = dt > 0 ? Math.min(1, this.soma / dt) : 0; this.soma = 0; return c; }
  hz() { const p = this.r.pwm(this.no); if (p) return p.ciclo > 0.02 && p.ciclo < 0.98 ? p.hz : 0; return this.r.mundo.agora() - this.ultima < 60000 && this.periodo > 40 && this.periodo < 60000 ? 1e6 / this.periodo : 0; }
}

function diodo(r: Rede, a: number | undefined, k: number | undefined, vf: number) {
  let soma = 0, desde = 0, i = 0, queimou = false;
  const calcula = () => {
    const t = r.mundo.agora(); soma += i * (t - desde); desde = t; i = 0;
    if (a === undefined || k === undefined || queimou) return;
    r.pico = r.pwm(a) ? true : r.pwm(k) ? false : null; const x = r.resolve(a), y = r.resolve(k); r.pico = null; if (!x || !y) return; // no PWM, a corrente é a do pulso ligado
    const v = x.v - y.v - vf; if (v <= 0) return;
    i = v / (x.r + y.r - 50 + 12) * 1000; if (i > 60) { queimou = true; i = 0; }
  };
  return { liga() { r.aoMudar(a, calcula); r.aoMudar(k, calcula); calcula(); }, foto(dt: number) { calcula(); const p = r.pwm(a) ?? r.pwm(k); const m = dt > 0 ? soma / dt : 0; soma = 0; const c = p ? i * (r.pwm(a) ? p.ciclo : 1 - p.ciclo) : m; return { b: Math.round(Math.min(1, Math.pow(Math.max(0, c) / 11, 0.6)) * 100) / 100, q: queimou }; }, i: () => i };
}
const VF: Record<string, number> = { vermelho: 1.9, amarelo: 2, verde: 2.1, azul: 2.7, branco: 2.7 };
const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Desloca bits na subida do relógio; usado pelo 74HC595 e pelo MAX7219. */
function registrador(r: Rede, dado: number, relogio: number, trava: number, aoTravar: (bits: number) => void) {
  let v = 0; r.ouvir(relogio, a => { if (a) v = ((v << 1) | (r.alto(dado) ? 1 : 0)) & 0xffff; }); r.ouvir(trava, a => { if (a) aoTravar(v); });
}

type Fabrica = (c: Contexto, p: P) => { antes?(): void; depois?(): Modelo };
const nada: Modelo = { foto: () => null };
const analogico = (c: Contexto, saida: number, volts: () => number, vcc?: number, gnd?: number) => { const poe = () => c.rede.fonte(saida, vcc === undefined || c.rede.ligado(vcc, gnd) ? volts() : null); return { poe, m: { foto: () => { poe(); return null; }, ctl: poe } as Modelo }; };

export const FABRICAS: Record<string, Fabrica> = {
  resistor: (c, p) => ({ antes: () => c.rede.resistor(p['a'], p['b'], c.op['ohms']) }),
  led: (c, p) => { let d: any; return { depois: () => { d = diodo(c.rede, p['a'], p['k'], VF[c.op['cor']] ?? 2); d.liga(); return { foto: (dt: number) => d.foto(dt) }; } }; },
  rgb: (c, p) => ({ depois: () => { const ds = ['r', 'g', 'b'].map((x, i) => { const d = diodo(c.rede, p[x], p['com'], [1.9, 2.9, 2.9][i]); d.liga(); return d; }); return { foto: dt => { const l = ds.map(d => d.foto(dt)); c.mundo['rgb'] = ds.map(d => d.i() > 1 ? 1 : 0); return { r: l[0].b, g: l[1].b, b: l[2].b, q: l.some(x => x.q) }; } }; } }),
  seg7: (c, p) => ({ depois: () => { const ds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'].map(s => { const d = diodo(c.rede, p[s], p['com'], 1.9); d.liga(); return d; }); return { foto: dt => { const l = ds.map(d => d.foto(dt)); return { s: l.map(x => x.b), q: l.some(x => x.q) }; } }; } }),
  botao: (c, p) => ({ antes: () => c.rede.resistor(p['a'], p['b'], () => c.ctl['v'] ? 0.5 : Infinity), depois: () => ({ foto: () => ({ v: !!c.ctl['v'] }), ctl: () => { // o contato real quica por alguns milissegundos
    const r = c.rede, muda = () => { r.atualiza(p['a']); r.atualiza(p['b']); }; const v = c.ctl['v']; muda(); if (c.op['sensor']) return; /* sensor de moeda: saída limpa */ [900, 1500, 2300, 3000].forEach((t, i) => r.mundo.agendar(t, () => { if (c.ctl['alvo'] !== v) return; c.ctl['v'] = i % 2 ? v : !v; muda(); })); c.ctl['alvo'] = v; } }) }),
  pot: (c, p) => { const R = 10000, x = () => lim(c.ctl['v'] ?? 0.5, 0, 1); return { antes: () => { c.rede.resistor(p['a'], p['m'], () => 40 + R * (1 - x())); c.rede.resistor(p['m'], p['b'], () => 40 + R * x()); }, depois: () => ({ foto: () => ({ v: x() }), ctl: () => c.rede.atualiza(p['m']) }) }; },
  ldr: (c, p) => { const luz = () => { if (!c.op['colorimetro']) return lim(c.ctl['v'] ?? 0.6, 0, 1); const cor: number[] = ({ vermelho: [0.9, 0.2, 0.15], verde: [0.2, 0.8, 0.3], azul: [0.12, 0.3, 0.9], branco: [1, 1, 1], preto: [0.04, 0.04, 0.04] } as any)[c.ctl['cartao'] ?? 'vermelho']; const l = c.mundo['rgb'] ?? [0, 0, 0]; return 0.12 + 0.6 * (cor[0] * l[0] + cor[1] * l[1] + cor[2] * l[2]); };
    return { antes: () => c.rede.resistor(p['a'], p['b'], () => 400 + 90000 * Math.pow(1 - luz(), 3.2)), depois: () => ({ foto: () => { c.rede.atualiza(p['a']); return { v: luz() }; }, ctl: () => c.rede.atualiza(p['a']) }) }; },
  ntc: (c, p) => { const t = () => (c.ctl['v'] ?? 25) + 273.15; return { antes: () => c.rede.resistor(p['a'], p['b'], () => 10000 * Math.exp(3950 * (1 / t() - 1 / 298.15))), depois: () => ({ foto: () => null, ctl: () => c.rede.atualiza(p['a']) }) }; },
  lm35: (c, p) => ({ depois: () => { const a = analogico(c, p['out'], () => (c.ctl['v'] ?? 25) * 0.01 + (Math.random() - 0.5) * 0.002, p['vcc'], p['gnd']); a.poe(); return a.m; } }),
  pilha: (c, p) => ({ depois: () => { const a = analogico(c, p['mais'], () => c.ctl['v'] ?? 1.5, undefined); return { ...a.m, foto: () => { c.rede.fonte(p['mais'], p['menos'] === c.rede.terra ? c.ctl['v'] ?? 1.5 : null); return null; }, ctl: () => c.rede.fonte(p['mais'], p['menos'] === c.rede.terra ? c.ctl['v'] ?? 1.5 : null) }; } }),
  buzzer: (c, p) => ({ depois: () => { const m = new Medidor(c.rede, p['mais']); return { foto: () => ({ hz: p['menos'] === c.rede.terra ? Math.round(m.hz()) : 0 }) }; } }),
  dht: (c, p) => ({ depois: () => {
    const r = c.rede, d = p['out']; let baixo = 0, ocupado = false;
    r.ouvir(d, (alto, t) => {
      if (ocupado) return; if (!alto) { baixo = t; return; } if (!baixo || t - baixo < 900 || !r.ligado(p['vcc'], p['gnd'])) return;
      ocupado = true; const u = Math.round(lim(c.ctl['u'] ?? 60, 20, 90)), tc = lim(c.ctl['v'] ?? 25, 0, 50), b = [u, 0, Math.floor(tc), Math.round((tc % 1) * 10) % 10]; b.push((b[0] + b[1] + b[2] + b[3]) & 255);
      let q = 30; const em = (us: number, v: number | null) => { r.mundo.agendar(q, () => r.fonte(d, v)); q += us; };
      em(80, 0); em(80, 5); for (const x of b) for (let i = 7; i >= 0; i--) { em(50, 0); em((x >> i) & 1 ? 70 : 26, 5); } em(50, 0); r.mundo.agendar(q, () => { r.fonte(d, null); ocupado = false; baixo = 0; });
    }); return nada; } }),
  hcsr04: (c, p) => ({ depois: () => {
    const r = c.rede; let sobe = 0, ocupado = false, ping = 0; r.fonte(p['echo'], 0);
    const cm = () => c.mundo['distancia'] && c.op['robo'] ? c.mundo['distancia']() : c.op['radar'] && c.mundo['radar'] ? c.mundo['radar']() : c.ctl['v'] ?? 40;
    r.ouvir(p['trig'], (a, t) => { if (a) { sobe = t; return; } if (!sobe || t - sobe < 8 || ocupado || !r.ligado(p['vcc'], p['gnd'])) return; ocupado = true; ping++; const d = cm(), us = d > 400 || d < 2 ? 38000 : (d * 2) / 0.0343; r.mundo.agendar(450, () => r.fonte(p['echo'], 5)); r.mundo.agendar(450 + us, () => { r.fonte(p['echo'], 0); ocupado = false; }); });
    return { foto: () => ({ n: ping, cm: cm() }) }; } }),
  pir: (c, p) => ({ depois: () => { const r = c.rede; let ate = 0; r.fonte(p['out'], 0); return { foto: () => ({ v: r.mundo.agora() < ate }), ctl: () => { if (!r.ligado(p['vcc'], p['gnd'])) return; ate = r.mundo.agora() + 2500000; r.fonte(p['out'], 3.3); r.mundo.agendar(2500000, () => { if (r.mundo.agora() >= ate - 10) r.fonte(p['out'], 0); }); } }; } }),
  som: (c, p) => ({ depois: () => { const r = c.rede; let n = 0; const alto = () => r.fonte(p['out'], r.ligado(p['vcc'], p['gnd']) ? 5 : null); alto(); return { foto: () => ({ v: n > 0 }), ctl: () => { if (!r.ligado(p['vcc'], p['gnd'])) return; n++; r.fonte(p['out'], 0); r.mundo.agendar(45000, () => { n--; if (!n) alto(); }); } }; } }),
  solo: (c, p) => ({ depois: () => { let u = c.ctl['v'] ?? 45; const a = analogico(c, p['out'], () => (620 - 3.2 * u) / 1023 * 5 + (Math.random() - 0.5) * 0.01, p['vcc'], p['gnd']); a.poe(); return { foto: dt => { if (c.mundo['bomba']) u = lim(u + dt / 1e6 * 9, 0, 100); else u = lim(u - dt / 1e6 * 0.25, 0, 100); c.ctl['v'] = u; a.poe(); return { u: Math.round(u) }; }, ctl: () => { u = c.ctl['v']; a.poe(); } }; } }),
  sondas: (c, p) => { const nivel = () => c.ctl['v'] ?? 0.5; return { antes: () => ['s0', 's1', 's2'].forEach((s, i) => c.rede.resistor(p[s], p['gnd'], () => nivel() > [0.2, 0.5, 0.8][i] ? 9000 : Infinity)), depois: () => ({ foto: () => ({ v: nivel() }), ctl: () => ['s0', 's1', 's2'].forEach(s => p[s] !== undefined && c.rede.atualiza(p[s])) }) }; },
  tcrt: (c, p) => ({ depois: () => { const v = () => c.op['lado'] && c.mundo['linha'] ? c.mundo['linha'](c.op['lado']) : c.ctl['v'] ?? 0.1; const a = analogico(c, p['out'], () => 0.35 + v() * 4 + (Math.random() - 0.5) * 0.05, p['vcc'], p['gnd']); a.poe(); return { foto: () => { a.poe(); return { v: v() }; }, ctl: a.poe }; } }),
  obstaculo: (c, p) => ({ depois: () => {
    const r = c.rede; let passa: any = null, n = 0; const repouso = () => { r.fonte(p['out'], r.ligado(p['vcc'], p['gnd']) ? r.vcc : null); if (p['brilho'] !== undefined) r.fonte(p['brilho'], 0.1); }; repouso();
    return { foto: () => ({ moeda: passa, n }), ctl: (_k, moeda) => { if (passa || !r.ligado(p['vcc'], p['gnd'])) return; const us = ({ 10: 20000, 25: 20600, 50: 23000, 100: 26800 } as any)[moeda] ?? 23000, br = ({ 10: 1150, 25: 1900, 50: 1700, 100: 2300 } as any)[moeda] ?? 1500; passa = moeda; n++; const j = us * (1 + (Math.random() - 0.5) * 0.015);
      if (p['brilho'] !== undefined) r.fonte(p['brilho'], (br + Math.random() * 60) / 4095 * 3.3); r.fonte(p['out'], 0); r.mundo.agendar(j, repouso); r.mundo.agendar(500000, () => { passa = null; }); } }; } }),
  joystick: (c, p) => ({ antes: () => c.rede.resistor(p['sw'], p['gnd'], () => c.ctl['b'] ? 1 : Infinity), depois: () => { const poe = () => { const on = c.rede.ligado(p['vcc'], p['gnd']); c.rede.fonte(p['x'], on ? lim(2.5 + 2.5 * (c.ctl['x'] ?? 0), 0, 5) : null); c.rede.fonte(p['y'], on ? lim(2.5 + 2.5 * (c.ctl['y'] ?? 0), 0, 5) : null); }; poe(); return { foto: () => ({ x: c.ctl['x'] ?? 0, y: c.ctl['y'] ?? 0, b: !!c.ctl['b'] }), ctl: () => { poe(); if (p['sw'] !== undefined) c.rede.atualiza(p['sw']); } }; } }),
  lcd: (c, p) => ({ antes: () => { c.rede.resistor(p['v0'], p['vdd'], 100000); }, depois: () => {
    const r = c.rede; let quatro = false, meio = -1, ac = 0, cg = false, liga = false, inc = 1, desl = 0, cursor = false, pisca = false, versao = 0; const dd = new Uint8Array(128).fill(32), gr = new Uint8Array(64);
    const cmd = (b: number, dado: boolean) => { versao++;
      if (dado) { if (cg) { gr[ac & 63] = b; ac = (ac + 1) & 63; } else { dd[ac & 127] = b; ac = (ac + inc) & 127; if (ac === 0x28) ac = 0x40; if (ac === 0x68) ac = 0; } return; }
      if (b & 0x80) { ac = b & 0x7f; cg = false; } else if (b & 0x40) { ac = b & 0x3f; cg = true; } else if (b & 0x20) quatro = !(b & 0x10); else if (b & 0x10) { if (b & 8) desl += b & 4 ? -1 : 1; else ac = (ac + (b & 4 ? 1 : -1)) & 127; }
      else if (b & 8) { liga = !!(b & 4); cursor = !!(b & 2); pisca = !!(b & 1); } else if (b & 4) inc = b & 2 ? 1 : -1; else if (b & 2) { ac = 0; desl = 0; cg = false; } else if (b & 1) { dd.fill(32); ac = 0; desl = 0; inc = 1; cg = false; } };
    let eAlto = false;
    r.ouvir(p['e'], a => { if (a) { eAlto = true; return; } if (!eAlto) return; eAlto = false; if (!r.ligado(p['vdd'], p['vss'])) return; const n = [p['d7'], p['d6'], p['d5'], p['d4']].reduce((v, x) => (v << 1) | (x !== undefined && r.alto(x) ? 1 : 0), 0), rs = p['rs'] !== undefined && r.alto(p['rs']); if (!quatro) { cmd(n << 4, rs); meio = -1; } else if (meio < 0) meio = n; else { const b = (meio << 4) | n; meio = -1; cmd(b, rs); } });
    return { foto: () => { const on = r.ligado(p['vdd'], p['vss']), v0 = p['v0'] === undefined ? 5 : r.tensao(p['v0']); const lin = (b: number) => Array.from({ length: 16 }, (_, i) => dd[b + ((i + desl) % 40 + 40) % 40]); return { on, luz: r.ligado(p['a'], p['kk']) || (p['a'] !== undefined && (r.resolve(p['a'])?.v ?? 0) > 3 && p['kk'] === r.terra), c: lim(1.25 - v0 * 0.85, 0, 1), t: on && liga ? [...lin(0), ...lin(0x40)] : null, g: [...gr], cur: (cursor || pisca) && !cg ? ac : -1, versao }; } }; } }),
  hc595: (c, p) => ({ depois: () => { const r = c.rede; registrador(r, p['ds'], p['sh'], p['st'], v => { if (!r.ligado(p['vcc'], p['gnd'])) return; for (let i = 0; i < 8; i++) r.fonte(p['q' + i], (v >> i) & 1 ? 5 : 0); }); return { foto: () => null }; } }),
  matriz: (c, p) => ({ depois: () => { const r = c.rede, reg = new Uint8Array(16); registrador(r, p['din'], p['clk'], p['cs'], v => { reg[(v >> 8) & 15] = v & 255; }); return { foto: () => { const on = r.ligado(p['vcc'], p['gnd']) && reg[12] & 1; return { l: reg[15] & 1 && on ? Array(8).fill(255) : on ? [...reg.slice(1, 9)].map((x, i) => i <= (reg[11] & 7) ? x : 0) : Array(8).fill(0), i: ((reg[10] & 15) + 2) / 17 }; } }; } }),
  teclado: (c, p) => ({ antes: () => { for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) c.rede.resistor(p['l' + l], p['c' + k], () => c.ctl['v'] === l * 4 + k ? 1 : Infinity); }, depois: () => ({ foto: () => ({ v: c.ctl['v'] ?? -1 }), ctl: () => { for (let i = 0; i < 4; i++) { if (p['c' + i] !== undefined) c.rede.atualiza(p['c' + i]); } } }) }),
  ir: (c, p) => ({ depois: () => { const r = c.rede, s = p['out']; let ocupado = false, n = 0; r.fonte(s, 5); return { foto: () => ({ n }), ctl: (_k, cod) => { if (cod < 0 || ocupado || !r.ligado(p['vcc'], p['gnd'])) return; ocupado = true; n++; let q = 10; const em = (us: number, v: number) => { r.mundo.agendar(q, () => r.fonte(s, v)); q += us; }; em(9000, 0); em(4500, 5); for (const b of [0, 255, cod, cod ^ 255]) for (let i = 0; i < 8; i++) { em(562, 0); em((b >> i) & 1 ? 1688 : 562, 5); } em(562, 0); em(40000, 5); r.mundo.agendar(q, () => { ocupado = false; }); } }; } }),
  rtc: (c, p) => ({ depois: () => { let reg = 0, primeiro = true, ajuste = 0; const bcd = (v: number) => ((v / 10 | 0) << 4) | v % 10, dec = (b: number) => (b >> 4) * 10 + (b & 15), hora = () => new Date(Date.now() + ajuste);
    const le = (i: number) => { const d = hora(); return [bcd(d.getSeconds()), bcd(d.getMinutes()), bcd(d.getHours()), d.getDay() + 1, bcd(d.getDate()), bcd(d.getMonth() + 1), bcd(d.getFullYear() % 100)][i] ?? (i === 0x11 ? 24 : i === 0x12 ? 0x40 : 0); };
    const on = () => c.rede.ligado(p['vcc'], p['gnd']) && c.rede.pinosDoNo.get(p['sda'])?.includes('A4') && c.rede.pinosDoNo.get(p['scl'])?.includes('A5');
    return { foto: () => ({ h: on() ? hora().toTimeString().slice(0, 8) : '' }), i2c: { get endereco() { return on() ? 0x68 : -1; }, inicio: e => { primeiro = e; }, escreve: v => { if (primeiro) { reg = v; primeiro = false; return; } const d = hora(), x = dec(v); if (reg === 0) d.setSeconds(x); if (reg === 1) d.setMinutes(x); if (reg === 2) d.setHours(dec(v & 0x3f)); if (reg === 4) d.setDate(x); if (reg === 5) d.setMonth(dec(v & 31) - 1); if (reg === 6) d.setFullYear(2000 + x); ajuste = d.getTime() - Date.now(); reg++; }, le: () => le(reg++) } }; } }),
  servo: (c, p) => ({ depois: () => { const r = c.rede; let alvo = 90, ang = 90, visto = false; r.ouvir(p['sinal'], (() => { let s = 0; return (a: boolean, t: number) => { if (a) s = t; else { const w = t - s; if (s && w > 400 && w < 2700) { alvo = lim((w - 544) / (2400 - 544) * 180, 0, 180); visto = true; } } }; })()); 
    return { foto: dt => { const q = r.pwm(p['sinal']); if (q && q.hz > 30 && q.hz < 400) { const w = q.ciclo / q.hz * 1e6; if (w > 400 && w < 2700) { alvo = lim((w - 500) / 1900 * 180, 0, 180); visto = true; } } const on = p['gnd'] === r.terra && (r.ligado(p['vcc'], p['gnd']) || c.op['fonteOk']); if (on && visto) { const m = dt / 1e6 * 500; ang += lim(alvo - ang, -m, m); } c.mundo['servo'] = ang; return { a: Math.round(ang * 10) / 10, on }; } }; } }),
  motor: (c, p) => ({ depois: () => { const m = new Medidor(c.rede, p['base']); let v = 0; return { foto: dt => { const t = c.rede.terra, d = m.ciclo(dt), alvo = p['emissor'] === t && p['menos'] === t && p['m1'] === p['coletor'] && p['m2'] === p['mais'] && p['m1'] !== undefined ? (d < 0.18 && v < 0.05 ? 0 : d) : 0; v += (alvo - v) * Math.min(1, dt / 250000); return { v: Math.round(v * 100) / 100 }; } }; } }),
  l298: (c, p) => ({ depois: () => { const r = c.rede, ea = new Medidor(r, p['ena']), eb = new Medidor(r, p['enb']); const alto = (n?: number) => n !== undefined && r.alto(n); let ve = 0, vd = 0;
    return { foto: dt => { const on = p['gnd'] === r.terra; const lado = (e: Medidor, a?: number, b?: number) => { const d = e.ciclo(dt), s = (alto(a) ? 1 : 0) - (alto(b) ? 1 : 0); return on ? s * (d < 0.12 ? 0 : d) : 0; }; const k = Math.min(1, dt / 120000); ve += (lado(ea, p['in1'], p['in2']) - ve) * k; vd += (lado(eb, p['in3'], p['in4']) - vd) * k; c.mundo['motores'] = [ve, vd]; return { e: Math.round(ve * 100) / 100, d: Math.round(vd * 100) / 100 }; } }; } }),
  passo: (c, p) => ({ depois: () => { const r = c.rede; const F = [1, 3, 2, 6, 4, 12, 8, 9]; let f = -1, n = 0; const le = () => { if (p['gnd'] !== r.terra) return; const b = [0, 1, 2, 3].reduce((v, i) => v | (p['in' + (i + 1)] !== undefined && r.alto(p['in' + (i + 1)]) ? 1 << i : 0), 0), g = F.indexOf(b); if (g < 0) return; if (f >= 0) { let d = (g - f + 8) % 8; if (d > 4) d -= 8; if (Math.abs(d) <= 2) n += d; } f = g; }; for (let i = 1; i <= 4; i++) r.ouvir(p['in' + i], le); return { foto: () => ({ a: n * 360 / 4096, l: [1, 2, 3, 4].map(i => p['in' + i] !== undefined && r.alto(p['in' + i])) }) }; } }),
  rele: (c, p) => ({ depois: () => { const r = c.rede; let on = false; return { foto: () => { on = r.ligado(p['vcc'], p['gnd']) && p['in'] !== undefined && r.resolve(p['in']) !== null && r.alto(p['in']); c.mundo['bomba'] = on; return { on }; } }; } }),
  toque: (c) => ({ depois: () => ({ foto: () => ({ v: !!c.ctl['v'] }) }) }),
  alto: (c, p) => ({ depois: () => { const am: number[] = []; let ini = 0, hz = 0, sobe = 0; const r = c.rede; c.mundo['dac'] = (t: number, v: number) => { if (p['gnd'] !== r.terra) return; const a = am[am.length - 1] ?? 0; am.push(v); if (am.length > 160) am.shift(); if (a < 128 && v >= 128) { if (sobe) hz = 1e6 / (t - sobe); sobe = t; } ini = t; }; return { foto: () => ({ onda: am.slice(-128), hz: r.mundo.agora() - ini < 100000 ? Math.round(hz) : 0 }) }; } }),
  fonte: (c, p) => ({ antes: () => { if (p['menos'] === c.rede.terra && p['mais'] !== undefined) c.rede.fontes.set(p['mais'], 5); } })
};

export class Montagem {
  modelos: { id: string; m: Modelo }[] = [];
  mundo: Record<string, any> = {};
  controles: Record<string, any> = {};
  constructor(public rede: Rede) {}
  monta(l: Ligacoes) {
    this.rede.monta(l); this.modelos = [];
    const f = l.pecas.filter(p => FABRICAS[p.tipo]).map(p => ({ id: p.id, f: FABRICAS[p.tipo]({ rede: this.rede, ctl: (this.controles[p.id] ??= {}), op: p.op, mundo: this.mundo, id: p.id }, p.pernas), fonte: p.tipo === 'fonte' }));
    f.sort((a, b) => +b.fonte - +a.fonte).forEach(x => x.f.antes?.());
    this.rede.fecha(l.nos);
    for (const x of f) { const m = x.f.depois?.(); if (m) this.modelos.push({ id: x.id, m }); }
    if (this.mundo['arena']) { this.mundo['distancia'] = () => this.mundo['arena'].distancia(this.mundo['servo'] ?? 90); this.mundo['linha'] = (l: number) => this.mundo['arena'].linha(l); }
    for (const p of this.rede.noDoPino.keys()) this.rede.atualiza(this.rede.noDoPino.get(p)!);
  }
  ctl(id: string, k: string, v: any) { (this.controles[id] ??= {})[k] = v; this.modelos.find(x => x.id === id)?.m.ctl?.(k, v); }
  foto(dt: number) { const r: Record<string, any> = {}; for (const { id, m } of this.modelos) { const f = m.foto(dt); if (f) r[id] = f; } if (this.mundo['arena']) { this.mundo['arena'].passo(this.mundo['motores'] ?? [0, 0], dt); r['arena'] = this.mundo['arena'].foto(); } return r; }
  get i2c() { return this.modelos.map(x => x.m.i2c).filter(x => !!x); }
}
