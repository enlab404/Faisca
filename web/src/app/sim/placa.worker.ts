/// <reference lib="webworker" />
import { Uno } from './uno';
import { Esp, type MemoriaEsp, type Rtc } from './esp';
import { Arena } from './arena';
import type { ParaSim, Ligacoes } from './tipos';

let uno: Uno | null = null, esp: Esp | null = null, lig: Ligacoes, pausado = false, ultimaFoto = 0, tFoto = 0, tReal = 0, base = 0, marca = 0, binario = '', rtc: Rtc = { bytes: null, causa: 0 }, geracao = 0;
let pinos: [string, number, string, number][] = [], grava = false;
const dec = new TextDecoder();
const manda = (d: any) => postMessage(d);

function toques() { for (const p of lig.pecas) if (p.tipo === 'toque') for (const [n, i] of Object.entries(lig.pinos)) if (i === p.pernas['fio'] && n[0] === 'D') esp!.defineToque(p.id, +n.slice(1)); }
function foto() {
  const agora = performance.now(), s = uno ?? esp; if (!s || agora - ultimaFoto < 30) return; const t = uno ? uno.us() : esp!.agora(), dt = t - tFoto; if (dt <= 0) return;
  const bytes = s.saida.splice(0), pecas = s.mont.foto(dt); tFoto = t;
  const rt = agora - marca; let ritmo = 1; if (rt > 1000) { ritmo = (t - base) / 1000 / rt; marca = agora; base = t; ultimoRitmo = Math.min(1, ritmo); }
  const led = uno ? s.rede.pinos.get('D13') : s.rede.pinos.get('D2');
  manda({ m: 'estado', pecas, t: t / 1000, ritmo: ultimoRitmo, L: led?.modo === 'saida' ? (led.hz ? led.ciclo : +led.alto) : 0, serial: bytes.length ? dec.decode(new Uint8Array(bytes), { stream: true }) : '', extra: esp?.extra(), memoria: uno ? undefined : undefined, pinos: grava ? pinos.splice(0) : undefined }); ultimaFoto = agora;
}
let ultimoRitmo = 1;
function salva() { if (uno) manda({ m: 'memoria', eeprom: uno.memoria.slice() }); if (esp) manda({ m: 'memoria', esp: esp.memoria }); }

function girar(g: number) {
  if (g !== geracao || !uno) return;
  if (!pausado) { const agora = performance.now(); let alvo = (agora - tReal) * 16000; if (alvo - uno.cpu.cycles > 16e6 * 0.12) { tReal = agora - uno.cpu.cycles / 16000 - 60; alvo = uno.cpu.cycles + 16000 * 60; } // ficou para trás: não tenta recuperar
    try { uno.executa(alvo); } catch (e) { manda({ m: 'falha', texto: String(e) }); return; } foto(); }
  setTimeout(() => girar(g), pausado ? 40 : 1);
}

async function ligaEsp(motivo: number, memoria: MemoriaEsp, controles: any) {
  const g = ++geracao;
  esp = new Esp(memoria, rtc, motivo, (tipo, d) => {
    if (g !== geracao) return;
    if (tipo === 'dorme') { const meu = esp!; salva(); geracao++; manda({ m: 'sono', v: true, tempo: d.tempo / 1000 }); const ini = performance.now(); foto(); const pino = d.pino >= 0 ? d.pino : -1;
      const espera = setInterval(() => { if (esp !== meu) { clearInterval(espera); return; } const porPino = pino >= 0 && meu.le(pino) === d.nivel, porTempo = d.tempo > 0 && performance.now() - ini > d.tempo / 1000; foto(); if (porPino || porTempo) { clearInterval(espera); rtc = { bytes: meu.rtc.bytes, causa: porPino ? 2 : 4 }; manda({ m: 'sono', v: false }); ligaEsp(8, meu.memoria, meu.mont.controles); } }, 40); }
    else if (tipo === 'reinicia') { const meu = esp!; salva(); rtc = { bytes: null, causa: 0 }; setTimeout(() => ligaEsp(3, meu.memoria, meu.mont.controles), 50); }
    else manda({ m: tipo, ...d });
  });
  esp.mont.controles = controles; prepara(esp.mont); esp.liga(lig); toques(); if (grava) esp.aoPino = (p, a, m, t) => { if (pinos.length < 50000) pinos.push([p, +a, m, t]); };
  tFoto = 0; ultimaFoto = 0; marca = performance.now(); base = 0;
  const meu = esp; const F = (0, eval)(`${binario};FaiscaESP`);
  const pulso = setInterval(() => { if (g !== geracao) { clearInterval(pulso); return; } foto(); }, 33); const disco = setInterval(() => { if (g !== geracao) clearInterval(disco); else salva(); }, 1500);
  try { await F({ placa: meu, print: (s: string) => console.log(s), printErr: (s: string) => console.warn(s), onAbort: (e: any) => manda({ m: 'falha', texto: 'O programa parou por um erro grave: ' + e }) }); } catch (e) { if (g === geracao) manda({ m: 'falha', texto: 'O programa parou por um erro grave (acesso a memória inválida ou pilha cheia).', tecnica: String(e) }); }
}
function prepara(m: any) { const a = lig.pecas.find(p => p.op['arena']); if (a && !m.mundo['arena']) m.mundo['arena'] = new Arena(a.op['arena']); if (lig.pecas.some(p => p.op['radar'])) m.mundo['radar'] = () => { const s = m.mundo['servo'] ?? 90, alvo = 55 + 70 * (m.controles['alvo']?.v ?? 0.5); return Math.abs(s - alvo) < 13 ? m.controles['alvo']?.d ?? 45 : 180; }; }

onmessage = (ev: MessageEvent<ParaSim>) => {
  const d = ev.data; const s = uno ?? esp;
  if (d.m === 'roda') {
    lig = d.ligacoes; binario = d.binario; grava = !!d.grava;
    if (d.placa === 'uno') { const g = ++geracao; uno = new Uno(binario, d.memoria ?? null); if (grava) uno.aoPino = (p, a, m, t) => { if (pinos.length < 50000) pinos.push([p, +a, m, t]); }; uno.mont.controles = d.controles; prepara(uno.mont); uno.liga(lig); tReal = marca = performance.now(); base = tFoto = 0; girar(g); const disco = setInterval(() => { if (g !== geracao) clearInterval(disco); else salva(); }, 1500); }
    else ligaEsp(d.motivo ?? 1, d.memoria ?? { arquivos: {}, nvs: {} }, d.controles);
  } else if (d.m === 'liga') { lig = d.ligacoes; s?.mont.monta(lig); if (esp) toques(); }
  else if (d.m === 'ctl') { if (d.id === 'arena') s?.mont.mundo['arena']?.volta(); else s?.mont.ctl(d.id, d.k, d.v); }
  else if (d.m === 'serial') { if (uno) uno.serial(d.texto); else esp?.entrada.push(...new TextEncoder().encode(d.texto)); }
  else if (d.m === 'rede') esp?.deFora(d.k, d.v);
  else if (d.m === 'pausa') { pausado = d.v; if (uno && !d.v) tReal = performance.now() - uno.cpu.cycles / 16000; }
};
