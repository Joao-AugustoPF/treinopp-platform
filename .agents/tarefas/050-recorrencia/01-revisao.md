# APROVADA
Versão 1855a4e3a26ea61d

C1 a C3 conferidos no código, cenários, contrato e migração, inclusive arquivos novos. Conferi a integração de vendedores, a exclusão de checkout em mês coberto, a consulta após falha, cancelamento, baixa, estorno e conflitos. Os casos de data com 29 de fevereiro e competência futura quitada e de falha antes de despachar foram corrigidos durante a revisão. O provedor não é contatado novamente para criar quando o resultado anterior é incerto.

Em backend/ passaram gofmt -l, go vet e go test -count=1 ./internal/mercadopago, repetição tripla dos testes de data, assinatura e pré-autorização, node --check qa/mercadopago.mjs e qa/cenarios/recorrencia.mjs e leitura JSON do contrato. Conferi a versão e os diffs do escopo. Integração com PostgreSQL no lote. A reserva também será respeitada pela baixa manual e pelo cancelamento financeiro na base comum seguinte.
