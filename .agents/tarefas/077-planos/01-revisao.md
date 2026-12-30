# CORRIGIR
Versão b492f48181a8e3a9

## Impedimentos
- R01 · P1 · C2 · precoDigitadoEmReais confere o inteiro inicial, porém divide por 100 sem validar a ida e a volta pelo valor do formulário. A entrada 90071992547409,90 passa pelo schema e resulta em 9007199254740991 centavos no contrato, um centavo a mais. Evitar qualquer preço silenciosamente diferente do informado. Testar o limite, inclusive valores que não admitem conversão exata para o contrato existente. Não alterar regras financeiras compartilhadas nem os limites usuais. Informar o erro e preservar o texto. Marcar os campos obrigatórios visualmente e de modo acessível.
- R02 · P2 · C1 · PlanCard recebe até 2.000 caracteres de condições e os exibe inteiros, esticando toda a linha da grade e afastando as ações. Mostrar inicialmente uma prévia e garantir que o usuário, inclusive leitor, abra e recolha o conteúdo integral pelo teclado. Prever quebra para preços compridos, nome e chip, e não oferecer arquivar novamente um plano arquivado. Não esconder a opção de reativar por edição. Ajustar barra de busca com ícone local, resultado singular e filtros alinhados como na lista de treinadores. Resolver orientação de vazio para o perfil sem acesso ao cadastro. Assegurar o uso de um componente original do painel na apresentação da lista, como EmptyContent, Label ou o cartão do Minimal.

## Conferência
Na raiz, os 14 testes de financeiro e planos, ESLint --max-warnings 0, Prettier --check e git diff --check nos arquivos da entrega passaram. Fluxo em duas colunas, separação por academia e prioridade do catálogo verificados. Repetir após correção.
