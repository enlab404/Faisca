# O que falta antes de publicar

A política de privacidade (`/privacidade`) e os termos de uso (`/termos`) são **rascunhos**, escritos a partir do que o sistema guarda hoje. Um advogado precisa revisar os dois.

## Dados para preencher

Ficam em `web/src/app/nucleo/legal.ts`. Campo vazio aparece marcado na página.

| Campo | O que colocar |
|---|---|
| `nome`, `documento`, `endereco` | Quem responde pelo Faísca |
| `contato`, `encarregado` | Canal para pedidos sobre dados e, se houver, o encarregado |
| `hospedagem`, `email` | Empresas contratadas e o país onde guardam os dados |
| `prazoRegistros`, `prazoCopias` | Por quanto tempo ficam os registros de acesso e as cópias de segurança |
| `foro` | Cidade |

Depois da revisão: `rascunho: false`, a data em `versao` e, se o termo do responsável mudar, a constante `TERMO` em `api/app/models/vinculo.rb`.

## Perguntas para o advogado

1. **Base legal para menores (LGPD, art. 14).** O sistema pede a autorização do responsável para todos os menores de 18 anos. Antes dela, já guarda apelido, nome de usuário, senha e faixa de idade. Isso é aceitável?
2. **Quem é o responsável.** Hoje basta uma conta de responsável e o código do aluno. Nada comprova a idade ou o parentesco. É suficiente?
3. **ECA Digital (Lei 15.211/2025), em vigor desde 17 de março de 2026.** Quais regras de verificação de idade e supervisão dos pais valem para o Faísca?
4. **Uso em escolas.** Quem é o controlador, a escola ou o Faísca? Precisa de contrato?
5. **Registros de acesso (Marco Civil da Internet, art. 15).** Que prazo guardar? O sistema ainda não apaga os registros sozinho.
6. **Retirada da autorização.** Hoje as respostas já enviadas continuam na conta até ela ser excluída, e só o aluno consegue excluir. O responsável também deveria poder?
7. **Cópia dos códigos de Arduino e ESP32.** Ela fica sem ligação com a conta e sem prazo para apagar. Convém definir um prazo?
8. **Direitos sobre a apostila e os desenhos.** Quem é o dono, e quem autorizou o uso?
