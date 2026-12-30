# ENTREGA
Versão b1bcffbc5128694b

## Resultado

- R01 · A lista e o detalhe aplicam a mesma regra de visibilidade. Contatos profissionais permanecem disponíveis à equipe. CPF, endereço e nascimento ficam restritos ao titular e ao administrador.
- O cenário verifica lista e detalhe com treinador, administrador, recepção e titular. O teste Go cobre a filtragem de cada perfil.

## Verificações

- `backend/` · `gofmt -l internal/cadastro internal/catalogo` · sem saída.
- `backend/` · `go vet ./internal/cadastro ./internal/catalogo` · aprovado.
- `backend/` · `go test -count=1 ./internal/cadastro ./internal/catalogo` · aprovado.
- `backend/` · leitura de `api/partes/cadastro.json` com `JSON.parse` · JSON válido.
- `backend/` · `node --check qa/cenarios/cadastro.mjs` · aprovado.
- Raiz · `node .agents/fluxo.mjs conferir 016` · versão acima.

## Devolução e limites

- R01 · A verificação anterior concedia acesso a todos os campos privados à equipe. A filtragem agora considera o papel de administrador e o identificador do titular antes de devolver os documentos.
- O cenário de convite para treinador inativo permanece. A integração HTTP e PostgreSQL continua com o coordenador.
