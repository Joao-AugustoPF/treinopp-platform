# ENTREGA
Versão dae6b59fc6f8297a

## Resultado

- C1 · Rotas de lista e detalhe conectadas à API, com guarda de papel, tema MUI, tabela e cartões. Biblioteca paginada com busca por nome, sinônimo, músculo, equipamento e movimento, ficha e créditos MoveKit/CC BY 4.0. `catalogo.tsx`, `treinos-lista.tsx` e teste de consulta em `treinos.test.mjs`.
- C2 · Cadastro, edição e arquivo de exercícios, vídeo próprio enviado como corpo MP4 e link temporário validado com renovação. Equipamentos cadastráveis, arquiváveis e vinculáveis à prescrição. `catalogo.tsx`, `treinos-lista.tsx`, `regras.ts` e testes de mídia.
- C3 · Modelos com múltiplos exercícios, edição e arquivo, atribuição a aluno ativo vinculado, consulta de treinos, edição independente, séries e conclusão. `prescricao-form.tsx`, `treino-detalhe.tsx`, `treinos-lista.tsx` e testes de carga, cópia e autorização.
- C4 · Acesso HTTP e cache por conta, academia e papel em `dados.ts`. Validações e conversões em `regras.ts`. Telas antigas sem consumidor removidas.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/treinos.test.mjs` · 5 testes passaram. A primeira execução falhou pela ausência do novo módulo de regras.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/028.tsbuildinfo` · passou após correção de tipagem no módulo.
- Raiz · ESLint nos TS/TSX da ficha · passou sem erros ou avisos após organização dos imports.
- Raiz · Prettier `--check` nos TS/TSX da ficha · passou.
- Raiz · `git diff --check -- src/features/treinos 'src/app/(private)/treino' qa/painel/treinos.test.mjs` · passou.
- Raiz · `node .agents/fluxo.mjs conferir 028` · versão acima e caminhos no escopo.

## Devolução e limites

- A API oferece busca por `q` e paginação. O filtro de dificuldade está identificado na interface como filtro da página atual.
- Referências arquivadas são rejeitadas pela API ao editar uma prescrição, inclusive quando constam do histórico. A UI mantém as séries e exibe o conflito.
- Navegação do menu é responsabilidade do coordenador. Integração com API, navegador em desktop e celular e aplicativo ficam para a rodada conjunta.
