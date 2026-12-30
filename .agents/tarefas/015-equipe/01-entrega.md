# ENTREGA
Versão 7951fc44e4d000e2

## Resultado
- C1 · Rotas de convite implementadas em `equipe.go`. O teste `TestEntradaConviteEquipe` cobre papéis e IDs válidos e inválidos. `TestConviteEquipeToken` verifica tokens independentes e o resumo SHA-256. A migração 008 define escopo, emissor, validade e índice de convite pendente por treinador.
- C2 · Aceite transacional valida emissor ativo, expiração, uso e vínculo, preserva papéis e associa o treinador. Emissão e aceite bloqueiam a academia antes dos demais registros para ordenar operações concorrentes. `TestRotasEquipeValidacaoHTTP` cobre autenticação, JSON e rejeição de papel no aceite.
- C3 · Consultas paginadas de equipe e reservas próprias implementadas com contagem e página no mesmo instantâneo. Reservas incluem cancelamento e presença e ordenam por início e ID decrescentes.
- C4 · Contrato e limites descritos em `backend/internal/acesso/equipe.md`. DELETE de vínculo permanece sob responsabilidade da 014.

## Verificações
- `backend/` · `gofmt -l internal/acesso/equipe.go internal/acesso/equipe_test.go` · sem saída após formatação dos dois arquivos.
- `backend/` · `go vet ./internal/acesso` · passou, sem saída.
- `backend/` · `go test -count=1 ./internal/acesso` · passou. A tentativa anterior ocorreu enquanto a 014 ainda escrevia o verificador e falhou por símbolos temporariamente ausentes.
- Raiz · `node .agents/fluxo.mjs conferir 015` · versão acima e cinco arquivos de escopo.

## Devolução e limites
- PostgreSQL real, concorrência, reversão da migração e contrato HTTP integrado serão verificados pelo coordenador. Os testes locais deste ID cobrem validação e rotas sem banco.
- O aceite depende do middleware e do vínculo fornecidos pela 014.
