# ENTREGA
Versão a772a0c40d65c973

## Resultado

- C1 · `settings-serialization.ts` valida versão e cada campo permitido, recupera valores inválidos e rejeita fontes fora da lista. `server.ts` usa `await cookies()` e o mesmo leitor. O provedor valida o estado inicial e os ajustes antes de gravar.
- C2 · O provedor inicia com o estado validado pelo servidor e mantém o cookie no formato existente. O drawer sincroniza o modo com o MUI, restaura o padrão e apresenta textos e nomes acessíveis em português. Foram preservados os controles e seus estilos, com largura máxima para telas estreitas.
- C3 · `qa/painel/preferencias.test.mjs` cobre JSON truncado, nulo, arrays, tipos e valores inválidos, campos extras, versões incompatíveis e todas as opções válidas.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/preferencias.test.mjs` · 5 testes aprovados. Node emitiu avisos sobre a transformação experimental e o formato de módulo.
- Raiz · Prettier nos arquivos alterados e no teste · concluído. ESLint com `--max-warnings 0` nos arquivos TS/TSX alterados · aprovado.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/036.tsbuildinfo` · falhou em arquivos de `src/features/gym-plans/` durante a edição paralela. Na última execução houve módulos e tipos de planos ausentes e incompatibilidade de colunas na lista. Nenhum erro apontou para o escopo 036.
- Raiz · `git diff --check -- src/components/settings src/layouts/components/settings-button.tsx` · aprovado, com avisos de conversão LF/CRLF. Diffs de trabalho e índice e arquivos novos conferidos.
- Raiz · `node .agents/fluxo.mjs conferir 036` · versão acima.

## Devolução e limites

- A verificação global de tipos precisa ser repetida após o término das tarefas de planos. Os erros foram comunicados ao coordenador.
- A conferência visual em desktop e celular e a recarga com cookie inválido ficam para a integração. Nenhum servidor ou build foi iniciado.
