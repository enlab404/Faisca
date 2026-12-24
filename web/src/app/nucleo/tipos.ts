import type { PecaDef } from '../sim/tipos';
export type Trilha = 'robotica' | 'python';
export interface Resumo { id: string; trilha: Trilha; ordem: number; titulo: string; versao: string; bloco: number; tema: string | null; placa: 'uno' | 'esp32' | null }
export interface Bloco { id: number; numero: number; titulo: string; trilha: Trilha; texto: string }
export interface Confere { tipo: 'saida' | 'faixa' | 'guiado' | 'comportamento'; numeros?: { v: number; tol: number }[]; palavras?: string[]; min?: number; faixas?: [number, number][] }
export interface Questao { id: string; tipo: 'codigo' | 'marcar_x'; enunciado: string; alternativas?: { texto: string; certa?: boolean }[]; porque?: string; linguagem?: string; confere?: Confere; solucao?: string; saida_base?: string; precisa_de?: string[] }
export interface Missao { id: string; trilha: Trilha; titulo: string; versao: string; ordem: number; bloco: { numero: number; titulo: string }; em_prova: boolean; rascunho?: boolean; questoes: Questao[]; linguagem: 'cpp' | 'python'; placa?: 'uno' | 'esp32'; tema?: string; material?: string; campos: Record<string, string>; teoria: string[]; montagem: [string, string][]; codigo: string; saida: string; varia: boolean; como: string[]; desafio: string; criterio: string; figuras: string[]; circuito: PecaDef[]; circuito_desafio?: PecaDef[] }
export interface Usuario { id: number; apelido: string; login: string; papel: 'aluno' | 'responsavel' | 'professor'; faixa_etaria: string; autorizado: boolean; administrador?: boolean; codigo_vinculo: string | null; email_oculto?: string | null; preferencias: Prefs }
export interface Prefs { tema?: string; fonte?: number; leitura?: boolean; contraste?: boolean; lacunas?: boolean }
export interface TurmaDoAluno { id: number; nome: string; professor: string; recado: string | null; recado_em: string | null; listas: { id: number; titulo: string; missoes: string[]; prazo: string | null; prova: boolean }[] }
