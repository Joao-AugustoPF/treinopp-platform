# CORRIGIR
Versão dae6b59fc6f8297a

## Impedimentos

- R01 · P1 · C1 · A primeira página da academia de teste possui apenas iniciante e intermediário. Ao selecionar Avançado, a lista indica que não há registros mesmo havendo 50 exercícios avançados entre os 708. É incorreto filtrar só os itens da página. Na integração estou acrescentando ao GET /exercicios o parâmetro opcional dificuldade com valores exatos Iniciante, Intermediário e Avançado. Altere a consulta para enviar esse parâmetro quando definido, usando a resposta completa da página e a contagem do servidor. Incluir no escopo e voltar à página inicial na troca. Remova a limitação e o rótulo "nesta página". Adicione testes da consulta combinada com busca.
- R02 · P1 · C3 · BuscaAluno filtra após a paginação. Para um treinador com dois alunos no fim de uma lista de centenas, a primeira página fica vazia, e o contador exibe o total de alunos de toda a academia. O GET /alunos passará a aceitar treinadorId opcional (inteiro positivo). Envie o ID do vínculo ativo quando o papel escolhido for TRAINER e inclua no escopo da contagem. Não mande uma busca geral quando o vínculo de treinador não tiver identificador. Preserve a verificação local de vínculo e status ao atribuir. Diferencie homônimos no resultado e na confirmação com número do cadastro. Testar a montagem da consulta.

## Evidências
Repeti os testes puros, Prettier e ESLint. O TypeScript falhou em 029 e 030 em edição. Conferi o envio binário, restrição de links, licença, conversão para gramas, papéis, carga de modelos e conservação de séries. O ajuste das referências já arquivadas e os dois filtros no servidor são de responsabilidade do coordenador. Não altere backend nem os gerados.
