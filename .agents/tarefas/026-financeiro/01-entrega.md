# ENTREGA
Versão c815419919076f7e

## Resultado
- C1 · Grade MUI de planos com busca, duração, ordenação, cadastro, edição e arquivamento pela API. Formulário valida preço e duração em meses. `AlunoFinanceiro` consulta e exibe as condições gravadas na assinatura e permite criação e encerramento.
- C2 · `AlunoFinanceiro` consulta mensalidades e histórico de baixas, gera competência, registra baixa manual e estorna baixas manuais para OWNER com motivo. Ações reconsultam dados após sucesso ou conflito. O controle da academia em Planos processa a competência.
- C3 · Controle de conexão por academia para OWNER, com estados, confirmação de desvinculação e destino OAuth validado. Checkout abre em nova aba após validar o destino. Dados são consultados novamente ao recuperar foco e pelo botão Atualizar. Testes cobrem destinos permitidos e recusados, moeda, competência e regras de baixa.
- C4 · Tipos de grade separados do IPlan legado. Consultas usam academia na chave de cache e rotas da API Go. Erros de sessão, permissão, ausência, conflito e indisponibilidade têm mensagens específicas.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/financeiro.test.mjs` · 4 passaram, 0 falhas. Node emitiu avisos sobre tipos experimentais e detecção de módulo.
- Raiz · Prettier e ESLint nos arquivos TS/TSX listados por `node .agents/fluxo.mjs conferir 026` · passaram.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/026.tsbuildinfo` · falhou com TS2322 em `src/features/treinadores/avaliacao/sections/avaliacao-form.tsx:509`, fora do escopo. Nenhum erro de 026 foi informado.
- Raiz · `git diff --check` e `git diff --cached --check` nos caminhos de 026 · sem erros. Git avisou sobre conversão LF/CRLF.

## Devolução e limites
- Integração visual desktop e celular, retorno OAuth e checkout com provedor local ficam para a verificação conjunta do coordenador. Nenhuma chamada externa foi executada.
