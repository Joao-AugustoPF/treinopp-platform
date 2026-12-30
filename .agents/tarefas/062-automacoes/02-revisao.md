# APROVADA
Versão fc32d2922292ff89

## Conferência

- R01 resolvido. Aceita código de idioma de três letras, recusa nome de modelo acima de 512 e exige dez a quinze dígitos internacionais. A validação das duas formas de integração segue as regras do servidor.
- R02 resolvido. A ação começa vazia, a identidade inclui o telefone e a confirmação cita o aluno, o contato e o efeito de uma autorização após bloqueio. As datas usam o fuso do espaço. O envio incerto orienta conferência no canal. O histórico mostra o filtro da página atual, conforme o suporte da API.
- R03 resolvido. Campos bloqueados durante salvamento, edição protegida e consulta do cadastro por `academyPath`. A rodada de envio continua separada, com confirmação própria.
- Reli os seis arquivos e conferi diffs e índice. Na raiz, `node --experimental-transform-types --test qa/painel/automacoes.test.mjs` passou 7/7, `tsc --noEmit` com cache próprio, Prettier e ESLint passaram. O ensaio do conjunto verificará a automação e o registro no navegador com provedores simulados.
