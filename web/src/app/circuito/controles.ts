import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { Circuito, Peca } from '../sim/tipos';

interface Faixa { k: string; nome: string; min: number; max: number; passo: number; ini: number; un?: string; pct?: boolean; pontas?: [string, string] }
const F: Record<string, Faixa[]> = {
  pot: [{ k: 'v', nome: 'Posição', min: 0, max: 1, passo: 0.005, ini: 0.5, pct: true }], ldr: [{ k: 'v', nome: 'Luz no sensor', min: 0, max: 1, passo: 0.01, ini: 0.6, pct: true, pontas: ['escuro', 'claro'] }], ntc: [{ k: 'v', nome: 'Temperatura', min: 0, max: 60, passo: 0.5, ini: 25, un: ' °C' }], lm35: [{ k: 'v', nome: 'Temperatura', min: 0, max: 60, passo: 0.5, ini: 25, un: ' °C' }], pilha: [{ k: 'v', nome: 'Tensão', min: 0, max: 3, passo: 0.01, ini: 1.5, un: ' V' }],
  dht: [{ k: 'v', nome: 'Temperatura', min: 0, max: 50, passo: 1, ini: 25, un: ' °C' }, { k: 'u', nome: 'Umidade do ar', min: 20, max: 90, passo: 1, ini: 60, un: '%' }], hcsr04: [{ k: 'v', nome: 'Distância do objeto', min: 2, max: 200, passo: 1, ini: 40, un: ' cm' }], solo: [{ k: 'v', nome: 'Umidade da terra', min: 0, max: 100, passo: 1, ini: 45, un: '%' }], sondas: [{ k: 'v', nome: 'Nível da água', min: 0, max: 1, passo: 0.01, ini: 0.5, pct: true }], tcrt: [{ k: 'v', nome: 'Superfície', min: 0, max: 1, passo: 0.01, ini: 0.1, pct: true, pontas: ['branco', 'preto'] }], joystick: [{ k: 'x', nome: 'Esquerda e direita', min: -1, max: 1, passo: 0.05, ini: 0 }, { k: 'y', nome: 'Cima e baixo', min: -1, max: 1, passo: 0.05, ini: 0 }],
};
const RADAR: Faixa[] = [{ k: 'v', nome: 'Direção do objeto', min: 0, max: 1, passo: 0.01, ini: 0.5, pontas: ['55°', '125°'], pct: true }, { k: 'd', nome: 'Distância do objeto', min: 4, max: 150, passo: 1, ini: 45, un: ' cm' }];
/** Controle remoto comum de kits: rótulo e código NEC. */
export const REMOTO: [string, number][] = [['CH−', 0x45], ['CH', 0x46], ['CH+', 0x47], ['⏮', 0x44], ['⏭', 0x40], ['⏯', 0x43], ['VOL−', 0x07], ['VOL+', 0x15], ['EQ', 0x09], ['0', 0x16], ['100+', 0x19], ['200+', 0x0d], ['1', 0x0c], ['2', 0x18], ['3', 0x5e], ['4', 0x08], ['5', 0x1c], ['6', 0x5a], ['7', 0x42], ['8', 0x52], ['9', 0x4a]];
const COM = new Set([...Object.keys(F), 'botao', 'toque', 'pir', 'som', 'obstaculo', 'teclado', 'ir']);

@Component({
  selector: 'fz-controles', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @for (p of lista(); track p.id) {
    <section [attr.aria-label]="p.nome"><h4>{{ p.nome }}</h4>
      @if (p.op['colorimetro']) { <div class="bts">@for (c of cores; track c[0]) { <button type="button" class="btn mini" [class.ligado]="(valor(p.id, 'cartao') ?? 'vermelho') === c[0]" (click)="poe(p.id, 'cartao', c[0])"><i class="cor" [style.background]="c[1]"></i>{{ c[0] }}</button> }</div> }
      @else { @for (f of faixas(p); track f.k) { <label><span>{{ f.nome }}<b>{{ mostra(p.id, f) }}</b></span><input type="range" [min]="f.min" [max]="f.max" [step]="f.passo" [value]="valor(p.id, f.k) ?? p.op['ini'] ?? f.ini" (input)="poe(p.id, f.k, +$any($event.target).value)">@if (f.pontas) { <small><span>{{ f.pontas[0] }}</span><span>{{ f.pontas[1] }}</span></small> }</label> } }
      @switch (p.tipo) {
        @case ('botao') { <button type="button" class="btn segura" [class.ligado]="valor(p.id, 'v')" (pointerdown)="poe(p.id, 'v', true)" (pointerup)="poe(p.id, 'v', false)" (pointerleave)="valor(p.id, 'v') && poe(p.id, 'v', false)" (keydown.space)="tecla($event, p.id, true)" (keyup.space)="tecla($event, p.id, false)" (contextmenu)="$event.preventDefault()">Segure para apertar</button> }
        @case ('toque') { <button type="button" class="btn segura" [class.ligado]="valor(p.id, 'v')" (pointerdown)="poe(p.id, 'v', true)" (pointerup)="poe(p.id, 'v', false)" (pointerleave)="valor(p.id, 'v') && poe(p.id, 'v', false)" (keydown.space)="tecla($event, p.id, true)" (keyup.space)="tecla($event, p.id, false)" (contextmenu)="$event.preventDefault()">Encoste o dedo</button> }
        @case ('pir') { <button type="button" class="btn" (click)="poe(p.id, 'v', 1)">Passar na frente</button> }
        @case ('som') { <button type="button" class="btn" (click)="poe(p.id, 'v', 1)">Bater palma</button> }
        @case ('obstaculo') { <div class="bts">@for (m of moedas; track m[0]) { <button type="button" class="btn mini" (click)="poe(p.id, 'v', m[0])">{{ m[1] }}</button> }</div> }
        @case ('joystick') { <div class="bts"><button type="button" class="btn mini" (click)="toca(p.id, 'b')">Clicar</button><button type="button" class="btn mini" (click)="poe(p.id, 'x', 0); poe(p.id, 'y', 0)">Soltar no centro</button></div> }
        @case ('teclado') { <div class="teclas">@for (t of teclas; track $index) { <button type="button" class="btn mini" [attr.aria-label]="'Tecla ' + t" (click)="toca(p.id, 'v', $index, -1)">{{ t }}</button> }</div> }
        @case ('ir') { <div class="remoto">@for (t of remoto; track t[1]) { <button type="button" (click)="poe(p.id, 'v', t[1])" [title]="'0x' + t[1].toString(16)">{{ t[0] }}</button> }</div> }
      }
    </section>
  } @empty { <p class="suave">Este circuito não tem sensores nem botões para mexer.</p> }`,
  styles: `:host{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}section{border:1px solid var(--borda);border-radius:9px;padding:11px 13px;background:var(--cartao);display:flex;flex-direction:column;gap:8px}h4{font-size:.88rem}label{font-size:.83rem;color:var(--suave)}label span{display:flex;justify-content:space-between}label b{color:var(--texto);font-variant-numeric:tabular-nums}small{display:flex;justify-content:space-between}.bts{display:flex;flex-wrap:wrap;gap:6px}.segura{user-select:none;touch-action:none}.cor{width:14px;height:14px;border-radius:4px;border:1px solid #0003}.teclas{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
  .remoto{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:#1c2226;border-radius:14px;padding:12px;max-width:190px}.remoto button{border:0;border-radius:99px;background:#e9edf0;color:#17303a;font-size:.74rem;font-weight:700;min-height:34px}.remoto button:active{background:#ffb35c}`
})
export class Controles {
  circuito = input.required<Circuito>(); valores = input.required<Record<string, any>>(); ctl = output<{ id: string; k: string; v: any }>(); private vez = signal(0);
  cores = [['vermelho', '#d8322b'], ['verde', '#2f9e54'], ['azul', '#2f6fd0'], ['branco', '#fff'], ['preto', '#222']]; moedas: [number, string][] = [[10, '10 centavos'], [25, '25 centavos'], [50, '50 centavos'], [100, '1 real']]; teclas = [...'123A456B789C*0#D']; remoto = REMOTO;
  lista = computed(() => { const l = this.circuito().pecas.filter(p => COM.has(p.tipo) && !p.op['robo'] && !p.op['lado'] && !p.op['radar']); return this.circuito().pecas.some(p => p.op['radar']) ? [{ id: 'alvo', tipo: 'radar', nome: 'Objeto na frente do radar', op: {} } as unknown as Peca, ...l] : l; });
  faixas = (p: Peca) => (p.tipo === 'radar' ? RADAR : F[p.tipo] ?? []); valor(id: string, k: string) { this.vez(); return this.valores()[id]?.[k]; }
  mostra(id: string, f: Faixa) { const v = this.valor(id, f.k) ?? this.circuito().pecas.find(p => p.id === id)?.op['ini'] ?? f.ini; return f.pct ? Math.round(v * 100) + '%' : (f.passo < 1 ? (+v).toFixed(f.passo < 0.1 ? 2 : 1).replace('.', ',') : Math.round(v)) + (f.un ?? ''); }
  poe(id: string, k: string, v: any) { this.ctl.emit({ id, k, v }); this.vez.update(x => x + 1); } atualiza() { this.vez.update(x => x + 1); }
  toca(id: string, k: string, v: any = true, volta: any = false) { this.poe(id, k, v); setTimeout(() => this.poe(id, k, volta), 160); }
  tecla(e: Event, id: string, v: boolean) { e.preventDefault(); if (!(e as KeyboardEvent).repeat) this.poe(id, 'v', v); }
}
