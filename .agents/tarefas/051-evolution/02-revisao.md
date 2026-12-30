# APROVADA
Versão 7760a4dec1149538

- I01 · Li a identificação específica do vínculo e o cenário de connection.update após logout. A assinatura inválida ou vínculo inativo resulta em 401. O telefone ocupado conserva o 409 do banco. Conferi a entrega, o diff e o índice.
- Em backend passaram gofmt -l, go vet, go test -count=1 e go test -count=3 -run Evolution do pacote whatsapp, JSON.parse do contrato e node --check de qa/evolution.mjs e dos dois cenários. Repetirei o ensaio conjunto.
