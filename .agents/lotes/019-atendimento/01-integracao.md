# CORRIGIR
Versão 054/01/91ce9dca85f73083 055/02/a405754355c22186 056/01/7f6efca422d5bc79
Reabrir 054

- I01 · 054 · C2, C4. Em backend/ com node qa/testar.mjs, qa/cenarios/whatsapp.mjs:117 esperava conflito 409 por PARAR do contato de um treinador designado e recebeu 403. Ao reabrir por nova mensagem, a distribuição manual descartou uma atribuição explícita ainda válida. Preservar o atendente manual elegível e disponível nesse caso. Sem atendente, vínculo ou disponibilidade, deixar em fila. Nos modos automáticos escolher novamente. Manter a reabertura explícita pelo operador no modo manual com retorno à fila. Incluir regressão de entrada após encerramento, responsável apto e indisponível. Não mudar o teste anterior nem as permissões.
- Passaram instalação da API, formatação, verificação e organização de módulos, vet, testes, build Go, testes de contrato Node e cenários até essa falha. Os demais módulos da entrega seguem aprovados.
