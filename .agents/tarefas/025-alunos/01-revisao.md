# CORRIGIR
Versão 147891cb4af49328

## Impedimentos

- R01 · P1 · C2 · Em src/features/treinadores/avaliacao/sections/avaliacao-form.tsx:509, o uso de newValue.TenantId quebra a compilação com TS2322. O hook trocou esse campo por string opcional sem preenchê-lo. Preserve o IAluno antigo se necessário, mas retorne um tipo de leitura com TenantId garantido e preenchido com a academia da consulta em useListAlunos. Teste o mapeamento. Não edite o consumidor.
- R02 · P1 · C1/C2 · Em AlunoDetailsView, cada renderização de useAlunoById converte novamente o mesmo dado em outro objeto. AlunoForm usa o objeto como dependência de reset. Ao mudar o estado da tela ou revalidar o dado durante uma edição, isso pode sobrescrever o texto digitado. Use a identidade da ficha e a abertura para inicializar uma vez. Ao reabrir, recuperar os dados atuais. Garanta também que a seleção do treinador carregue o valor persistido antes de salvar.
- R03 · P2 · C1/C3 · Em AlunoListView o menu Nome não faz nada. Remova a ação vazia enquanto o servidor só fornece essa ordem e mostre a ordem em texto. Os cartões mostram a fração de uma página dividida pelo total da base. Com 23 ativos e página de 10, a fração de ativos da página deveria ser 100%, não 43%. Corrija o denominador para os cartões da página. No detalhe, o nome do treinador jamais é preenchido em paraPainel. Mostre o treinador atribuído de verdade quando autorizado. Cubra os erros de validação de cadastro obrigatório, ausentes nos quatro testes.
- R04 · P2 · A verificação Prettier falhou em 5 arquivos, ESLint reportou 78 erros e 29 avisos. Há texto com codificação inválida no título do último caso de teste. Corrija os arquivos no escopo e conclua as verificações antes de entregar.

## Conferência

Li o diff de alunos, as rotas, os hooks novos, os formulários e os testes. Os quatro casos de lógica pura passaram. Reproduzi as falhas com os comandos do acordo usando os arquivos TS existentes em git ls-files -mo --exclude-standard no escopo, ESLint com --max-warnings 0 e tsc --noEmit. Não edite a API nem componentes compartilhados.
