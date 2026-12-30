# 003 · Operação da academia

## Acordo

As três equipes implementam módulos HTTP no pacote de mesmo nome que a pasta, expondo `Register(mux *http.ServeMux, db *sql.DB)`. A 007 monta os três no mux autenticado. Todos os caminhos abaixo começam por `/v1/academias/{id}`. Preservar o [acordo de acesso](../002-acesso/integracao.md) e reutilizar `acesso.Require`, `web.Decode`, `web.JSON`, `web.Error` e `web.Pagination`. Não alterar autenticação, dados do Appwrite, frontend nem instalações globais.

- IDs numéricos. Campos JSON em camelCase português. Responder 201 e `{id}` nas criações, 204 nas atualizações sem corpo e 200 nas leituras. Coleções `{items,total}` ordenadas e paginadas, com limite 100. Datas civis YYYY-MM-DD, instantes RFC3339 com fuso obrigatório, armazenamento timestamptz. Erros de dados 400, proibição 403, ausência no contexto 404, conflito 409. Nunca devolver SQL ou dados sensíveis de terceiros.
- Conferir acesso e escopo tanto nas consultas quanto nas chaves estrangeiras compostas. Obter o aluno da sessão quando ele atua em nome próprio. Para registrar em nome de outro, exigir autorização de funcionário e conferir o aluno na academia. Não aceitar papéis ou academia via JSON. Uma conta pode acumular papéis, por exemplo aluno e treinador.
- Usar transações reais, índices e bloqueios para invariantes concorrentes. Migrações de subida e descida com transações. Testar validações e regras de erro em cada módulo. Não criar pacotes de utilidades duplicados ou alterar go.mod.
- Para cada módulo executar `gofmt -l`, `go test -count=1` e `go vet` no próprio pacote. O responsável pelo mux aguarda a assinatura dos três pacotes antes de compilar o binário conjunto. Registrar contratos e limites em README.md do respectivo módulo.

## Integração do Codex

Revisar cada critério, rodar formatação, vet, testes, compilação, verificação de saúde, migrações completas (ida, volta e ida) e testes de API em PostgreSQL descartável. Repetir os casos anteriores de identidade, isolamento e cadastros. Conferir duas cobranças simultâneas da mesma competência, baixa e estorno, dois alunos na última vaga, repetição e cancelamento, presença idempotente, séries preservadas após edição e choque de horários de avaliação. Testar autorização entre academias. Verificar que o painel não mudou com Git e TypeScript. O coordenador consolida testes HTTP e contratos públicos para uso dos dois clientes após validar os módulos.

O ensaio de acesso em `backend/qa/` é de responsabilidade do coordenador. Manter as credenciais de teste somente em memória ou diretório temporário. A 007 integra os registros das rotas em `backend/cmd/api/config.go`. O pacote de treinos deve usar `treinos` e o de aulas `agenda`.
