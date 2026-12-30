# APROVADA
Versão bbbb7071f99a8b82

Li o contrato, a migração, a consulta e os ensaios. O saldo combina as entradas, os estornos no mês do estorno e as despesas sem cancelamento. A consulta de valores em aberto exclui mensalidades com baixa ativa e não multiplica o saldo ao repetir um pagamento. A chave única e a conferência do payload protegem a criação concorrente. Cancelamentos preservam data e autor.

Repeti `go vet`, `go test -count=1`, verificação de formatação, sintaxe e parse da parte OpenAPI. Os testes rejeitaram data inválida, valor fora da precisão segura, ausência de chave e falta de identidade. Fechamento com PostgreSQL na integração.
