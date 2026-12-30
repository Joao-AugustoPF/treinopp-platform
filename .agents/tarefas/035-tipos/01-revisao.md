# CORRIGIR
Versão 61db12e80da0f3ad

Revisei o mapeamento das respostas, permissões, chaves de cache e preço em centavos. O teste de vínculo passou e encontrei dois problemas de qualidade na verificação de escopo completo.

- P2-035-A · Prettier --check nos arquivos do escopo retornou código 1 em aluno-filters-result.tsx e aluno-sort.tsx. Normalize estes arquivos e confira todos os TS e TSX do escopo, inclusive os alterados em lotes anteriores.
- P2-035-B · O lint do painel aponta handleRemoveAll sem uso em plan-table-filters-result.tsx, junto com resetFilters usado só por ele. Retire código comprovadamente sem efeito. Remova também src/types/common.ts caso confirme que não tem consumidores. Rode Prettier e ESLint com zero avisos nas três pastas inteiras antes da segunda entrega. Preserve os testes e repita o typecheck.
