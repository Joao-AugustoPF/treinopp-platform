# CORRIGIR
Versão 241cb45393929091

## Impedimentos
- R01 · C1 · respostas-rapidas.tsx contém U+FFFD em números e hífen. Corrigir UTF-8 e deixar o exemplo coerente com dadosResposta, incluindo limite e barra inicial opcional.
- R02 · C1 · A equipe disponível ainda é um texto concatenado por pessoa, com “conversa(s) aberta(s)”. Os cartões de canal e distribuição estão em uma coluna até no desktop e o status segue no mesmo peso de alertas. Organizar em grade adaptável, com ícone e Label ou equivalente para a situação, lista de equipe clara e quantidade com singular/plural. Manter funções e estados reais, controles e descrições úteis sem duplicação.
- R03 · C2 · Em regras-view ainda só há um divisor adicional e largura de campos. Rever hierarquia das regras, distinguir ativas e inativas (rótulo e estado do controle), campos de horário e dias, estado do provedor, histórico, ações e confirmação de rodada manual. Priorizar o conteúdo e preservar os nomes e seletores de atendimento.mjs. Os campos não podem ficar escondidos ou indisponíveis nesses fluxos.

## Verificações
23/23 testes, ESLint e Prettier na raiz passaram. Corrigir os problemas de visual e de clareza antes da integração.
