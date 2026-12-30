# APROVADA
Versão 08a19dc46d07cf6a

C1 a C4 conferidos. Examinei os novos arquivos Go, SQL, OpenAPI e cenários, os diffs e a versão. A Graph confere a conta e o número com origem fixa. O desafio e a assinatura validam a origem dos eventos. O histórico distingue contato desconhecido de aluno único e respeita o progresso das confirmações. A reserva fica persistida antes de qualquer efeito no provedor, com rotação e revogação da credencial local.

Em backend/ passaram gofmt -l, go vet e go test -count=1 ./internal/whatsapp, nova execução tripla dos testes de assinatura, cifra e envio, leitura de api/partes/whatsapp.json e node --check em qa/whatsapp.mjs e qa/cenarios/whatsapp.mjs. O provedor local recusou o POST sem credencial com 401 sem registrar mensagem. O ensaio de webhook com banco roda na integração. A extração para processo próprio e a Evolution fazem parte da próxima etapa.
