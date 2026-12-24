export type Placa = 'uno' | 'esp32';

/** Peça como o autor do circuito descreve: o tipo e os pinos da placa que ela usa. */
export interface PecaDef { t: string; nome?: string; [k: string]: any }

/** Peça já colocada. Cada perna aponta para um furo ("c12a"), um trilho ("B-7") ou um pino próprio ("m3.VCC"). */
export interface Peca { id: string; tipo: string; nome: string; x: number; y: number; w: number; h: number; pernas: Record<string, string>; op: Record<string, any> }
export interface Fio { id: string; de: string; para: string; cor: string }
export interface Circuito { placa: Placa; colunas: number; largura: number; topo: number; pecas: Peca[]; fios: Fio[] }

/** O que vai para o simulador: só ligações elétricas, sem desenho. */
export interface Ligacoes { vcc: number; nos: number; terra: number; alim: number; pinos: Record<string, number>; pecas: { id: string; tipo: string; pernas: Record<string, number>; op: Record<string, any> }[] }

export interface Estado { pecas: Record<string, any>; t: number; ritmo: number; serial?: string; extra?: any }
export type ParaSim =
  | { m: 'roda'; placa: Placa; binario: string; ligacoes: Ligacoes; controles: Record<string, any>; memoria?: any; motivo?: number; grava?: boolean }
  | { m: 'liga'; ligacoes: Ligacoes } | { m: 'ctl'; id: string; k: string; v: any } | { m: 'serial'; texto: string } | { m: 'rede'; k: string; v: any } | { m: 'pausa'; v: boolean };
