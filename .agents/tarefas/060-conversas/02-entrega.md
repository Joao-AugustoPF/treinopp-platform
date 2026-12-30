# ENTREGA
Versão 1eaf86ef95172fb8

## Resultado
- R01 · O detalhe deixa de exibir dados em respostas 401, 403 e 404. A caixa remove o rascunho, fecha o detalhe e atualiza a lista. Reaberturas usam uma chave própria para buscar acesso novamente. A transferência exige o mesmo estado e responsável e a permissão atual. O foco vai ao título quando a conversa carrega. O teste de regressão cobre acesso revogado, erro transitório e transferência desatualizada.
- R02 · A atualização revalida todas as páginas abertas. A união por ID conserva o estado mais avançado conforme a ordem do servidor. O teste cobre chegada de mensagem, páginas sobrepostas e mudança de estado.
- R03 · A geração fica desabilitada durante a revisão. A prévia inválida permanece disponível para descarte e não pode ser inserida após mudança de origem, responsável, conversa ou bloqueio. O teste cobre validade e preservação da composição.

## Verificações
- Raiz · Node 22, `node --experimental-transform-types --test qa/painel/atendimento.test.mjs` · 8 testes passaram.
- Raiz · Prettier nos arquivos atribuídos · concluído.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/060.tsbuildinfo` sob mutex TreinoppTs · código 0.
- Raiz · `node node_modules/eslint/bin/eslint.js src/features/atendimento 'src/app/(private)/atendimento/page.tsx'` sob o mesmo mutex · código 0.
- Raiz · `node .agents/fluxo.mjs conferir 060` · versão acima. Ambos os `git diff --check` no escopo sem saída.

## Devolução e limites
- R01, R02 e R03 corrigidos. A revalidação de todas as páginas abertas aumenta as consultas conforme o histórico carregado.
- A verificação visual em desktop e celular e o ensaio com API sintética continuam na integração do lote. Não foram executados servidor, navegador ou build nesta tarefa.
