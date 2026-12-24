import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, output, signal, untracked, viewChild } from '@angular/core';
import type { Circuito, Fio, Peca } from '../sim/tipos';
import { LINHAS, NOMES_PECAS, PLACAS, TRILHOS, alturaTotal, origemPlaca, ponto, xCol } from '../sim/circuito';
import { DEFS, anima, arteFio, artePeca, artePlaca, arteProto } from './desenho';
import { Icone } from '../nucleo/icone';
import type { Quadro } from '../nucleo/simulador';

/** Nome de uma ponta em português: "furo b12", "pino 9", "trilho +". */
export function nomePonta(c: Circuito, e: string): string {
  let m = /^c(\d+)([a-j])$/.exec(e); if (m) return `furo ${m[2]}${m[1]}`; m = /^([TB])([+-])(\d+)$/.exec(e); if (m) return `trilho ${m[2] === '+' ? '+' : '−'} de ${m[1] === 'T' ? 'cima' : 'baixo'}`;
  m = /^(\w+)\.(\w+)$/.exec(e); if (m) { const p = c.pecas.find(x => x.id === m![1]); return `${p?.nome ?? ''} (${m[2].toUpperCase()})`; } if (/^GND/.test(e)) return 'GND'; return /^D\d/.test(e) ? (c.placa === 'uno' ? 'pino ' : 'GPIO ') + e.slice(1) : e;
}

@Component({
  selector: 'fz-cena', imports: [Icone], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div #mesa class="mesa" [class.ligando]="modoFio()">
    <svg #svg role="img" [attr.aria-label]="descricao()" preserveAspectRatio="xMidYMid meet" (pointerdown)="desce($event)" (pointermove)="move($event)" (pointerup)="sobe($event)" (pointercancel)="sobe($event)" (wheel)="roda($event)" (lostpointercapture)="solta()"></svg>
    <div class="ferr" role="toolbar" aria-label="Ferramentas do circuito">
      <button type="button" class="btn mini icone" (click)="zoom(1.25)" title="Aproximar" aria-label="Aproximar"><fz-i n="mais" /></button><button type="button" class="btn mini icone" (click)="zoom(.8)" title="Afastar" aria-label="Afastar"><fz-i n="menos" /></button><button type="button" class="btn mini icone" (click)="cabe()" title="Ver tudo" aria-label="Ver o circuito inteiro"><fz-i n="caber" /></button>@if (podeTela) { <button type="button" class="btn mini icone" (click)="tela(mesa)" title="Tela cheia" aria-label="Circuito em tela cheia"><fz-i n="tela" /></button> }
      @if (editavel()) { <button type="button" class="btn mini" [class.ligado]="modoFio()" [attr.aria-pressed]="modoFio()" (click)="alternaFio()"><fz-i n="fio" />Novo fio</button> }
    </div>
    @if (modoFio()) { <div class="dica" role="status">{{ inicioFio() ? 'Agora toque onde o fio termina.' : 'Toque no furo ou pino onde o fio começa.' }}</div> }
    @else if (fio(); as f) { <div class="dica"><i class="cor" [style.background]="f.cor"></i><span>{{ ponta(f.de) }} → {{ ponta(f.para) }}</span>@if (editavel()) { <button type="button" class="btn mini" (click)="fioTocado.emit(f.id); sel.set(null)">{{ soltos().has(f.id) ? 'Ligar de volta' : 'Tirar o fio' }}</button> }<button type="button" class="btn mini icone" aria-label="Fechar" (click)="sel.set(null)"><fz-i n="x" /></button></div> }
    @if (ligado() && ritmo() < 0.93) { <span class="ritmo selo aviso">simulando a {{ (ritmo() * 100).toFixed(0) }}% do tempo real</span> }
  </div>`,
  styles: `:host{display:block;height:100%;min-height:0}.mesa{position:relative;height:100%;background:radial-gradient(circle at 1px 1px,#8fa9b233 1px,transparent 0) 0 0/18px 18px,var(--mesa);border-radius:inherit;overflow:hidden}svg{display:block;width:100%;height:calc(100% - 52px);translate:0 52px;touch-action:none;cursor:grab}svg:active{cursor:grabbing}.ligando svg{cursor:crosshair}
  .ferr{position:absolute;left:10px;top:10px;display:flex;gap:6px}.dica{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);display:flex;gap:10px;align-items:center;background:var(--cartao);border:1px solid var(--borda);border-radius:10px;padding:7px 9px 7px 13px;font-size:.87rem;box-shadow:0 6px 18px #0b253026;max-width:calc(100% - 20px)}.cor{width:14px;height:14px;border-radius:50%;flex:none;border:1px solid #0003}.ritmo{position:absolute;right:10px;top:12px}`
})
export class Cena {
  circuito = input.required<Circuito>(); soltos = input<Set<string>>(new Set()); editavel = input(true); ligado = input(false); ritmo = input(1); /** montagem passo a passo: só os fios antes deste passo aparecem */ passo = input<number | null>(null);
  ctl = output<{ id: string; k: string; v: any }>(); fioTocado = output<string>(); fioNovo = output<{ de: string; para: string }>(); pecaTocada = output<string>();
  svg = viewChild.required<ElementRef<SVGSVGElement>>('svg'); modoFio = signal(false); inicioFio = signal<string | null>(null); sel = signal<string | null>(null); fio = computed<Fio | null>(() => this.circuito().fios.find(f => f.id === this.sel()) ?? null);
  descricao = computed(() => `Circuito com ${this.circuito().placa === 'uno' ? 'Arduino Uno' : 'ESP32'} e ${this.circuito().pecas.length} peças: ${this.circuito().pecas.map(p => p.nome || NOMES_PECAS[p.tipo]).join(', ')}. As ligações estão na lista de fios.`);
  private vb = [0, 0, 100, 100]; private gs = new Map<string, SVGGElement>(); private ponteiros = new Map<number, [number, number]>(); private acao: any = null; private dist = 0; private leds: (SVGElement | null)[] = []; ponta = (e: string) => nomePonta(this.circuito(), e);

  constructor() {
    effect(() => { const c = this.circuito(), s = this.svg().nativeElement; const antes = this.chave; s.innerHTML = DEFS + arteProto(c) + artePlaca(c) + c.pecas.map(p => `<g data-id="${p.id}"><title>${p.nome}</title>${artePeca(c, p)}</g>`).join('') + '<g class="fios"></g><g class="marcas"></g>'; this.gs = new Map([...s.querySelectorAll<SVGGElement>('[data-id]')].map(g => [g.dataset['id']!, g])); this.leds = ['.led-l', '.led-on', '.led-tx', '.led-rx'].map(q => s.querySelector(q)); this.chave = c.placa + c.largura + c.colunas + c.topo; if (antes !== this.chave) this.cabe(); untracked(() => this.sel.set(null)); });
    effect(() => { const c = this.circuito(), so = this.soltos(), p = this.passo(), sel = this.sel(); const g = this.svg().nativeElement.querySelector('.fios')!; g.innerHTML = c.fios.map((f, i) => (p !== null && i > p ? '' : `<g class="fio${so.has(f.id) ? ' solto' : ''}${f.id === sel ? ' sel' : ''}${p === i ? ' prox' : ''}" data-fio="${f.id}">${arteFio(c, f.de, f.para, f.cor, i)}</g>`)).join(''); const m = this.svg().nativeElement.querySelector('.marcas')!; m.innerHTML = p !== null && c.fios[p] ? [c.fios[p].de, c.fios[p].para].map(e => { const [x, y] = ponto(c, e); return `<circle class="anel" cx="${x}" cy="${y}" r="8"/>`; }).join('') : ''; });
    effect(() => { const l = this.ligado(); this.leds[1]?.setAttribute('opacity', l ? '1' : '0'); if (!l) this.apaga(); });
  }
  podeTela = document.fullscreenEnabled; tela(e: HTMLElement) { if (document.fullscreenElement) document.exitFullscreen(); else e.requestFullscreen().catch(() => {}); }
  private chave = '';
  private apaga() { for (const p of this.circuito().pecas) { const g = this.gs.get(p.id); g?.querySelectorAll('.luz,.seg,.rgb-halo,.rgb-cor,.ondas,.fundo,.p,.ativo,.bob,.gotas,.pisca').forEach(e => e.setAttribute('opacity', '0')); if (p.tipo === 'lcd') { (g as any)._v = ''; g!.querySelector('.pontos')!.setAttribute('d', ''); g!.querySelector('.cursor')!.setAttribute('opacity', '0'); } } this.leds[0]?.setAttribute('opacity', '0'); }
  quadro(q: Quadro) { const c = this.circuito(); for (const p of c.pecas) { const e = q.pecas[p.id], g = this.gs.get(p.id); if (e && g) anima(g, p, e, q.dt); } this.leds[0]?.setAttribute('opacity', String(q.L)); this.leds[2]?.setAttribute('opacity', q.serial ? '1' : '0'); }

  // ---- câmera ----
  private poe() { this.svg().nativeElement.setAttribute('viewBox', this.vb.map(v => v.toFixed(1)).join(' ')); }
  cabe() { const c = this.circuito(); this.vb = [-10, -6, c.largura + 20, alturaTotal(c) + 6]; this.poe(); }
  zoom(k: number, cx = this.vb[0] + this.vb[2] / 2, cy = this.vb[1] + this.vb[3] / 2) { const max = this.circuito().largura * 1.8, w = Math.min(max, Math.max(120, this.vb[2] / k)), r = w / this.vb[2]; this.vb = [cx - (cx - this.vb[0]) * r, cy - (cy - this.vb[1]) * r, w, this.vb[3] * r]; this.poe(); }
  private xy(e: { clientX: number; clientY: number }): [number, number] { const s = this.svg().nativeElement, m = s.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; }
  roda(e: WheelEvent) { e.preventDefault(); const [x, y] = this.xy(e); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), x, y); }

  // ---- toque ----
  desce(e: PointerEvent) {
    const alvo = e.target as Element; this.ponteiros.set(e.pointerId, [e.clientX, e.clientY]); if (this.ponteiros.size === 2) { const [a, b] = [...this.ponteiros.values()]; this.dist = Math.hypot(a[0] - b[0], a[1] - b[1]); this.acao = { t: 'pinca' }; return; }
    try { this.svg().nativeElement.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético */ }
    if (this.modoFio()) { this.tocaPonta(this.xy(e)); return; } const g = alvo.closest('[data-id]') as SVGGElement | null, id = g?.dataset['id'] ?? ''; let m: Element | null;
    if ((m = alvo.closest('[data-aperta]'))) { this.acao = { t: 'aperta', id }; this.ctl.emit({ id, k: 'v', v: true }); } else if ((m = alvo.closest('[data-tecla]'))) { this.acao = { t: 'tecla', id }; this.ctl.emit({ id, k: 'v', v: +m.getAttribute('data-tecla')! }); }
    else if ((m = alvo.closest('[data-gira]'))) { const p = this.circuito().pecas.find(x => x.id === id)!, [cx, cy] = ponto(this.circuito(), p.pernas['m']); this.acao = { t: 'gira', id, cx, cy: cy - 28 }; this.gira(e); } else if ((m = alvo.closest('[data-manche]'))) this.acao = { t: 'manche', id, x: e.clientX, y: e.clientY, andou: false };
    else { const f = alvo.closest('[data-fio]')?.getAttribute('data-fio') ?? null; this.acao = { t: 'mesa', fio: f, peca: id, x: e.clientX, y: e.clientY, andou: false }; }
  }
  private gira(e: PointerEvent) { const [x, y] = this.xy(e); let a = Math.atan2(x - this.acao.cx, this.acao.cy - y) * 180 / Math.PI; a = Math.max(-135, Math.min(135, a)); this.ctl.emit({ id: this.acao.id, k: 'v', v: Math.round((a + 135) / 270 * 1000) / 1000 }); }
  move(e: PointerEvent) {
    const antes = this.ponteiros.get(e.pointerId); if (this.modoFio() && this.inicioFio()) this.previa(this.xy(e)); if (!antes) return; this.ponteiros.set(e.pointerId, [e.clientX, e.clientY]); const a = this.acao; if (!a) return;
    if (a.t === 'pinca' && this.ponteiros.size === 2) { const [p, q] = [...this.ponteiros.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]), [x, y] = this.xy({ clientX: (p[0] + q[0]) / 2, clientY: (p[1] + q[1]) / 2 }); if (this.dist) this.zoom(d / this.dist, x, y); this.dist = d; }
    else if (a.t === 'gira') this.gira(e); else if (a.t === 'manche') { const k = (v: number) => Math.max(-1, Math.min(1, v / 40)); if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > 4) a.andou = true; if (a.andou) { this.ctl.emit({ id: a.id, k: 'x', v: k(e.clientX - a.x) }); this.ctl.emit({ id: a.id, k: 'y', v: k(e.clientY - a.y) }); } }
    else if (a.t === 'mesa') { if (!a.andou && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 5) return; a.andou = true; const m = this.svg().nativeElement.getScreenCTM()!; this.vb[0] -= (e.clientX - antes[0]) / m.a; this.vb[1] -= (e.clientY - antes[1]) / m.d; this.poe(); }
  }
  sobe(e: PointerEvent) { this.ponteiros.delete(e.pointerId); const a = this.acao; this.acao = null; if (!a) return; if (a.t === 'aperta') this.ctl.emit({ id: a.id, k: 'v', v: false }); else if (a.t === 'tecla') this.ctl.emit({ id: a.id, k: 'v', v: -1 }); else if (a.t === 'manche') { if (a.andou) { this.ctl.emit({ id: a.id, k: 'x', v: 0 }); this.ctl.emit({ id: a.id, k: 'y', v: 0 }); } else { this.ctl.emit({ id: a.id, k: 'b', v: true }); setTimeout(() => this.ctl.emit({ id: a.id, k: 'b', v: false }), 250); } } else if (a.t === 'mesa' && !a.andou) { this.sel.set(a.fio === this.sel() ? null : a.fio); if (!a.fio && a.peca) this.pecaTocada.emit(a.peca); } }
  solta() { this.ponteiros.clear(); }

  // ---- novo fio ----
  alternaFio() { this.modoFio.update(v => !v); this.inicioFio.set(null); this.sel.set(null); this.limpaPrevia(); }
  private limpaPrevia() { this.svg().nativeElement.querySelector('.previa')?.remove(); if (this.passo() === null) this.svg().nativeElement.querySelector('.marcas')!.innerHTML = ''; }
  private previa([x, y]: [number, number]) { const s = this.svg().nativeElement, a = ponto(this.circuito(), this.inicioFio()!); let l = s.querySelector('.previa'); if (!l) { l = document.createElementNS('http://www.w3.org/2000/svg', 'path'); l.setAttribute('class', 'previa'); s.append(l); } l.setAttribute('d', `M${a[0]} ${a[1]}L${x} ${y}`); }
  private tocaPonta(p: [number, number]) { const e = this.maisPerto(p); if (!e) return; const a = this.inicioFio(); if (!a) { this.inicioFio.set(e); const [x, y] = ponto(this.circuito(), e); this.svg().nativeElement.querySelector('.marcas')!.innerHTML = `<circle class="anel" cx="${x}" cy="${y}" r="8"/>`; return; } if (a !== e) this.fioNovo.emit({ de: a, para: e }); this.modoFio.set(false); this.inicioFio.set(null); this.limpaPrevia(); }
  /** Furo, trilho, pino da placa ou pino de módulo mais próximo do toque. */
  maisPerto([x, y]: [number, number]): string | null {
    const c = this.circuito(); let melhor = 14, e: string | null = null; const testa = (n: string, px: number, py: number) => { const d = Math.hypot(px - x, py - y); if (d < melhor) { melhor = d; e = n; } }; const col = Math.round((x - xCol(c, 1)) / 10) + 1;
    if (col >= 1 && col <= c.colunas) { const cx = xCol(c, col); for (const [l, v] of Object.entries(LINHAS)) testa(`c${col}${l}`, cx, c.topo + v); for (const [t, v] of Object.entries(TRILHOS)) testa(t + col, cx, c.topo + v); }
    const [ox, oy] = origemPlaca(c); for (const [n, [px, py]] of Object.entries(PLACAS[c.placa].pinos as Record<string, [number, number]>)) testa(n, ox + px, oy + py); for (const p of c.pecas as Peca[]) for (const v of Object.values(p.pernas)) if (v.includes('.')) testa(v, ...ponto(c, v)); return e;
  }
}
