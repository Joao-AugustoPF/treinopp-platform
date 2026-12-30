# Financeiro

Todas as rotas exigem vínculo ativo na academia. Admin altera planos e estorna baixas manuais. Admin e recepção gerenciam assinaturas, cobranças e baixas.

- Planos aceitam nome, valorCentavos, duracaoMeses, condicoes e ativo. A listagem aceita q, ativo e paginação. DELETE desativa o plano.
- A assinatura fixa nome, valor, duração e condições. Seu fim é civil e inclusivo. O cancelamento impede novas competências a partir do mês seguinte no fuso da academia e preserva cobranças emitidas.
- A listagem por aluno permite acesso ao titular e à equipe financeira. O campo ativa considera o dia civil da academia e a data efetiva do cancelamento.
- A geração individual e `POST /mensalidades/gerar` recebem competencia no formato YYYY-MM. A geração em lote informa quantas cobranças foram criadas. Uma competência por aluno é única.
- A baixa manual aceita pix ou dinheiro e motivo opcional. O histórico registra autores, instantes e motivos. Os autores e o motivo da baixa ficam visíveis apenas à equipe financeira.
- Pagamentos online têm origem e referência externas próprias. A API de estorno manual não estorna pagamentos online. Não há comunicação com gateway.

Em `backend/`, execute `go test -count=1 ./internal/financeiro` e `go vet ./internal/financeiro`. A integração do lote verifica o PostgreSQL e as disputas concorrentes.
