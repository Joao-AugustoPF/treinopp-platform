# CORRIGIR
Versão e7d3b2a51b9f13e1

## Impedimentos

- R01 · P1 · C3 · Em `conciliar`, duas consultas concorrentes ao provedor podem devolver estados em ordem inversa. Se o estorno total chegar ao bloqueio da mensalidade primeiro, a ausência de pagamento gera apenas o evento `estorno_sem_baixa`. A aprovação anterior, atrasada, encontra `existente` vazio e grava baixa ativa depois desse estorno. Impeça a baixa tardia para o mesmo vendedor e ID do pagamento após estorno ou chargeback terminal validado, inclusive sem baixa anterior, mantendo a possibilidade de um pagamento genuinamente novo. Cubra no cenário de QA com uma terceira mensalidade, primeiro refunded, depois approved do mesmo pagamento, e confirme zero baixas ativas. Confirme que outro ID pode pagar.
- R02 · P1 · C1/C2 · Um checkout sandbox bloqueia permanentemente a troca para o vendedor real, pois a consulta `EXISTS(SELECT 1 FROM mp_checkouts WHERE academia_id=$2 AND vendedor_id<>$1)` ignora modo. No mesmo ambiente é preciso poder homologar e depois conectar a conta da academia em live, preservando a regra de não trocar vendedor no mesmo modo. Isole as condições de modo, documente e teste o caso se o desenho permitir a troca. Caso o desenho exija bancos isolados por modo, recuse de forma explícita antes do OAuth e forneça uma mensagem acionável e instruções claras, sem apagar histórico.

## Conferência

C1 a C4 · Li os arquivos novos, alterações em config e QA, migração, contrato, autenticação, valores e cenários. Ambos os diffs Git conferidos. Em backend/ passaram formatação, vet, go test -count=1 de mercadopago e cmd/api inclusive com tag de ensaio, JSON e node --check dos quatro scripts. Integração ainda pendente.
