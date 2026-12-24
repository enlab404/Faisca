/** Dados de quem responde pelo Faísca. Enquanto um campo estiver vazio, a página mostra "[preencher: …]". Veja JURIDICO.md. */
export const LEGAL = {
  rascunho: true, // passe para false só depois da revisão de um advogado
  versao: 'rascunho de dezembro de 2026',
  nome: '', documento: '', endereco: '', contato: '', encarregado: '', hospedagem: 'Render, nos Estados Unidos', email: '', prazoRegistros: '', prazoCopias: '', foro: '',
};
export const campo = (k: keyof typeof LEGAL, oque: string) => String(LEGAL[k] || `[preencher: ${oque}]`);
