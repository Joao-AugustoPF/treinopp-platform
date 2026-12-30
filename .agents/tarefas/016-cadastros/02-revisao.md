# APROVADA
Versão b1bcffbc5128694b

R01 e C3 · Conferi a regra comum de lista e detalhe. CPF, endereço e nascimento de outro treinador ficam ocultos inclusive para a recepção. Admin e titular conservam acesso. Li a cobertura da matriz de papéis e do cenário HTTP. C1, C2 e C4 · Revalidei os arquivos e diffs da entrega, o contrato, o cenário e os caminhos já revisados. Em `backend/` passaram `gofmt -l`, `go vet` e `go test -count=1` de cadastro e catalogo, a leitura de `cadastro.json`, `node --check qa/cenarios/cadastro.mjs` e o teste adicional de limites com `go test -overlay` para endereço e maxReservas. Mantida a verificação HTTP de convite inativo para a integração.
