# INTEGRADA
Versão 077/02/a7d20e56ec6791f3 078/04/70f0fe2d34eb8b69 079/03/5630a1989f49d533

## Resultado

I01, I02 e I03 resolvidos. O painel continua nas mesmas rotas e com o tema e os componentes do Minimal.cc disponíveis no projeto. A versão integrada preserva os contratos de dados e as permissões por academia. Comparei as capturas anteriores e atuais e as alterações com a base do lote.

- **Planos e cadastro**. A busca e os filtros antecedem os cartões, e o bloco financeiro fica depois da paginação. Conferi preço, duração, situação, nome, condições longas pelo teclado, validação e foco, edição, confirmação de descarte, resposta 409 com rascunho intacto, criação após nova tentativa, arquivamento e reativação. A API confirmou centavos e situação. Testei busca sem resultado, limpar, ordenar, filtrar e mudar de página em 13 planos.
- **Financeiro**. Em 320 e 390 px, medi 20 px entre as abas. Em 768, 1280 e 1440 px, medi 28 px. Com o mesmo alinhamento vertical e navegação por setas, cada aba indica o seu painel. Conferi os seis valores com a API em dois meses, o saldo negativo, o valor inválido, uma despesa criada e cancelada em teste, um recebimento e um estorno sintéticos, paginação de 12 despesas e o link para os alunos. Validei configuração fiscal em homologação, elegibilidade, revisão, filtro de notas e a saída do diálogo de retomada sem emissão. Medi 8,5 a 9,5 px entre o rótulo Situação e o valor Todas, também após selecionar Emitida e voltar para Todas sem foco no campo.
- **Indicadores**. As duas telas usam os mesmos componentes com os ícones do projeto. Os cinco indicadores coincidem em altura, largura, tipografia, alinhamento e tamanho de ícone para cada largura. Em 320 e 390 px há dois itens completos com rolagem interna, inclusive pelo teclado. Todos ficam visíveis em 768, 1280 e 1440 px. Também conferi as duas barras em 16 larguras entre 320 e 1920 px, resposta atrasada, vazio, singular, plural, dica de contexto no foco, busca e troca de aba. O total de alunos reflete a consulta e as categorias refletem a página, enquanto as de Avisos usam os totais por tipo da caixa.
- **Acesso e falhas**. Alternar a academia não revelou resultados anteriores. O perfil de recepção permanece bloqueado nessas áreas financeiras. Em cada recurso testado com HTTP 429, a nova tentativa recuperou os dados da lista de planos, resumo, despesas e notas. Verifiquei os temas claro e escuro em Chromium.

## Verificações

Na raiz, passaram `npm run test` (171 de 171), `npm run typecheck`, `npm run icones:check` (72), `npm run lint`, `npm run fm:check`, `npm run build` e `git diff --check` no escopo. As quatro rotas do painel responderam com HTTP 200 em 127.0.0.1 na porta 8082. Esse último teste foi só de abertura das páginas.

Em `backend/`, passaram `node --experimental-strip-types qa/navegador/produto.mjs` e `node --experimental-strip-types qa/navegador/navegacao.mjs`. Rodei também os cenários locais pelo `comPainel` do mesmo projeto com `node --experimental-strip-types --input-type=module` na entrada padrão. Os roteiros e as capturas desta execução ficam fora do repositório na pasta local de visualizações `planos-financeiro`, nas subpastas `d27planos`, `dd27financeiro`, `d27barras`, `d27perfis`, `d27telas`, `d27loading` e `d27paginacao`. As imagens anteriores estão em `antes27`. O primeiro seletor de medição fiscal pressupunha uma tag label. Repeti a conferência localizando o rótulo acessível do seletor.

## Limites

Todo ensaio autenticado usou PostgreSQL descartável, API de teste, sessão isolada e provedores simulados. Os controles de processamento de mensalidades foram abertos e cancelados. As operações simuladas não acessaram contas, bases, Mercado Pago ou emissor reais. Não houve alteração de backend, dependências ou infraestrutura, nem publicação. As larguras pequenas foram simuladas no Chromium, sem ensaio em dispositivo físico ou com provedores externos.
