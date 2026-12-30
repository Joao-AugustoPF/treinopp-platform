# INTEGRADA
Versão 098/01/3a4e3741eb6798d1

## Reprodução e conferência

- O banco de teste do lote 033 sinalizava saúde no socket antes do encerramento do PostgreSQL de inicialização. Com a nova sonda, docker inspect confirmou pg_isready com host 127.0.0.1 em dois contêineres simultâneos saudáveis. Foram aplicadas, revertidas e reaplicadas as 41 migrações. Não restaram contêineres nem volumes treinopp-qa.
- No backend exportado do Git, node ci/verificar.mjs rapido passou com 25 pacotes Go com testes e 31 testes Node. Passaram node qa/testar.mjs com 162 operações privadas, node clientes/sincronizar.mjs ../../treinup-app --check e a comparação direta pelo verificar.mjs. Ambos os clientes apontam para declarações com o mesmo conteúdo.
- Conferência final por nova exportação e comparação byte a byte antes deste parecer. Nenhuma divergência em 1.849 arquivos do TreinOPP e 117 do Expo. As árvores preparadas antes deste relatório são 07d773ab3279c79362a14547d0f8ef4c739e9598 e 414992500ee431bbf4432f8017db4c2ed6d00636. Desde o lote 033 só mudaram a configuração do banco de QA, seu teste e registros do fluxo. Nenhum novo aviso no git diff --cached --check.

## Personal online

- Com o build de produção do painel, em backend, foram executados os roteiros node --experimental-strip-types qa/navegador/NOME.mjs em Chromium local indicado por CHROMIUM_PATH. Produto, triagem, treinos, atendimento, agentes, assistente, conta, navegação, aulas e inicio-fiscal passaram. Foram utilizadas bases descartáveis e integrações simuladas. A revisão do navegador padrão do pacote não estava instalada. A primeira execução simultânea com a compilação dos testes Go excedeu o tempo de saúde do serviço de mensagens em treinos e atendimento. Os dois passaram em sequência com o mesmo limite e com a nova sonda do banco.
- Após as compilações, repeti o ensaio HTTP temporário do lote 033 com um personal, 24 contas convidadas, um modelo e 24 prescrições. Os aceites dos convites levaram até 60 ms e a lentidão anterior não se repetiu. A consulta retornou três páginas de 10, 10 e 4 alunos sem repetição. Foram aceitas 24 séries concorrentes em 59 ms no total, com p95 de 53 ms. Foram recusadas 24 leituras e 24 gravações cruzadas, além de 24 duplicatas. Cada aluno e o titular releram a carga correta. O cenário permanente com duas identidades continua em backend/qa/cenarios/personal-online.mjs.
- Esses tempos são observações locais de uma rodada. A homologação nativa e a capacidade do ambiente de produção seguem separadas. Nenhum envio externo ou transação real foi realizado.
