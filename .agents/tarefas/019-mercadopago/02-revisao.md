# APROVADA
Versão 6e08e5b329198209

## Conferência

- R01 resolvido no código. Conferi a inserção da marca terminal sob a trava da mensalidade e a rejeição da aprovação atrasada do mesmo pagamento, sem bloquear outro ID. O teste verifica os dois casos.
- R02 resolvido no código. Estado de autorização, credencial cifrada, renovação e conexão usam o modo. A seleção do vendedor verifica vínculo e modo, inclusive antes de gravar a preferência. O cenário usa duas instâncias simuladas e tenta trocar vendedor após um vínculo financeiro. Mantém-se a exigência operacional de bases distintas para testes e operação real.
- C1 a C4 · Revisei novamente os fluxos afetados, cenários, migração, versão e os dois diffs Git. Em backend passaram gofmt, vet e test de mercadopago e cmd/api, testes com tag treinopp_qa, JSON e verificação de sintaxe dos quatro scripts. Testei por overlay valores, URLs, assinatura e separação do modo de ensaio.
- A aprovação individual libera a prova HTTP contra o provedor local e o banco temporário. Depende de homologação da conta de teste do projeto para confirmar os redirecionamentos do provedor externo.
