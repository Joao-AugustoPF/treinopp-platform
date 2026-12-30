# CORRIGIR
Versão 74ee34da4573beda

## Impedimentos

- R01 · P1 · C1 e C2 · `src/features/automacoes/regras.ts`. Reproduzi com Node 22. `erroRegra` recusou o idioma `fil` que o servidor aceita, aprovou um nome de modelo com 513 caracteres e `contatoElegivel` aceitou um telefone de oito dígitos. Alinhe com `backend/internal/whatsapp/envio.go` e `backend/api/partes/automacao.json`. Teste os limites, o sufixo de região e as duas opções de canal.
- R02 · P1 · C2 e C3 · `automacoes-view.tsx`. Reautorizar apaga um bloqueio de saída do aluno no servidor (`consentimento.go`). Hoje a autorização já vem marcada e a confirmação não informa esse efeito nem o nome. Exija uma escolha ativa, informe que uma nova autorização pode retirar o bloqueio após pedido de saída e mostre o aluno e telefone na confirmação, sem presumir motivo para a ausência de autorização. Evite conservar êxito de outro registro depois de editar e use o fuso do espaço nos dois históricos. Teste troca de aluno/contato e o caso de envio incerto, hoje não cobertos pelos testes da ficha.
- R03 · P2 · C1 · `regras-view.tsx`. O salvamento desabilita a caixa de seleção, mas deixa editar dias, horário, texto e modelo durante o PUT. Após o retorno, exibe “Regras salvas” junto de uma edição local diferente. Congele os campos durante o salvamento ou identifique o estado efetivamente salvo, e confira o caso de resposta lenta. Mantenha o texto ao falhar. Use `academyPath` para consultar o cadastro, sem retirar o sufixo WhatsApp de uma URL já montada.

## Conferência

Li os seis arquivos e conferi os diffs, inclusive do índice. Na raiz, `node --experimental-transform-types --test qa/painel/automacoes.test.mjs` passou 3/3. `tsc --noEmit` com cache próprio, Prettier e ESLint passaram na verificação do coordenador. Repetir na próxima entrega.
