# CORRIGIR
Versão 4869f96ef9dff809

## Impedimentos

- R01 · P1 · C3/C4 · Em 017_avisos.up.sql, eventos_avisos procura a aula cancelada com r.cancelada_em IS NULL. O cancelamento em internal/agenda/repositorio.go:314–321 marca justamente as reservas sem presença com cancelada_em. Uma reserva normal perde o aviso e uma com presença pode recebê-lo. Na migração 017, adicione reservas.cancelada_por_aula boolean NOT NULL DEFAULT false, remova no down e use o sinal na consulta. Eu componho fora do seu escopo o UPDATE do cancelamento de aula com cancelada_por_aula=true só naquela operação. Inclua teste HTTP de uma aula futura reservada pelo aluno e cancelada pela equipe, outra reserva cancelada individualmente antes de cancelar a aula e comprovação SQL positiva e negativa do evento. Use o padrão de qa/cenarios/aulas.mjs.
- R02 · P1 · C3/C4 · O processamento de comunidade inclui publicações anteriores ao início do seguimento. Todo novo seguidor pode receber em lote os posts históricos, mesmo que não fossem novos para ele. Compare com seguimentos_sociais.criado_em e teste que um post anterior a seguir não gera aviso e um novo sim. Preserve a verificação de privacidade.
- R03 · P2 · C3/C4 · Os testes de Go exercitam entregar isoladamente e o cenário consulta a view, sem nunca executar Preparar ou ProcessarUma com as travas e tentativas no banco. Faça um teste de integração Go sob tag treinopp_qa, exclusivo do DB descartável do runner, com transporte falso. Inclua duas passagens de Preparar e trabalhadores concorrentes para uma entrega, ticket e recibo, supressão por baixa ou remoção, preferência e token transferido. Use no cenário um comando Go com a conexão disponibilizada pelo coordenador via contexto temporário do ensaio. Não imprima credenciais. Vou expor connection em testar.mjs junto de sql, sem editar a sua tarefa. Restrinja o teste a loopback, banco treinopp_teste e execução explícita.

## Conferência

gofmt, go vet, go test -count=1 nos pacotes, verificação do cenário, leitura de OpenAPI e 12 testes do contrato passaram. Li migração, rotas, transporte e cenário em conjunto com o fluxo de cancelamento de aulas. Sem envio externo.
