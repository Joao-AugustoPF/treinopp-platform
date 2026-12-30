# CORRIGIR
Versão fb3cfc31d3e87ff9

## Impedimentos
- R01 · P2 · C1 · FormularioAula indica como nome acessível o DialogTitle inteiro, que contém o botão Fechar. Esse texto entra no cálculo do nome do título e da janela. Use o nome exato Nova Aula ou Editar Aula como rótulo, mantendo Fechar como botão irmão do título de verdade, sem interativo dentro do heading. No teste de integração vou usar getByRole com nome exato.
- R02 · P2 · C2 · A cada tecla de qualquer campo, o mesmo par de horários sofre quatro conversões de fuso e duas validações diferentes. Simplifique a derivação de erros e duração. Calcule cada instante uma vez por par de valores e fuso, trate a falha junto ao respectivo campo e conserve a validação final de payloadAula. Evite duplicar estados de campos tocados e formatação complexa dentro do JSX. Não mude o contrato público.

## Conferência
Revisei os dois arquivos, diferenças da base e HEAD. Na raiz repeti node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs, 16/16 com os novos testes da outra tarefa. ESLint --max-warnings 0 e Prettier --check passaram nos dois TSX. A trava de reentrada, conversão civil e proteção contra término anterior estão presentes. Revisar novamente antes da validação visual conjunta.
