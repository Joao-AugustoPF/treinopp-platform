# ENTREGA
Versão cd307eeecd29ba66

## Resultado
- C1 · Perfil valida o identificador antes de montar a rota, usa capa local existente com altura definida e nome sobre gradiente escuro. A recepção não vê a ação Treinos. Breadcrumbs do treinador apontam para o próprio perfil.
- C2 · Agenda exibe tipo, local e horários no fuso da academia, com datas em português. A disponibilidade permanece editável apenas para os papéis autorizados.
- C3 · Seleção explícita de aluno com número de cadastro, histórico paginado filtrado por treinador no servidor e reagendamento com `alunoId` na consulta. A revalidação mantém os dados pais e a seleção do aluno. Métricas privadas continuam restritas ao treinador responsável.
- C4 · Testes puros cobrem identificadores, consultas compostas, fuso, acesso e revalidação com consumidores ativos simulados.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/treinadores.test.mjs` · 11 testes aprovados. O Node emitiu avisos de módulos TypeScript experimentais.
- raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/029.tsbuildinfo` · aprovado.
- raiz · ESLint com `--fix`, Prettier e ESLint nos 15 arquivos TypeScript alterados · aprovados. Prettier aplicado ao teste.
- raiz · `git diff --check -- src/features/treinadores 'src/app/(private)/treinador' qa/painel/treinadores.test.mjs` · sem erros. Diff em estágio vazio.
- raiz · `node .agents/fluxo.mjs conferir 029` · versão acima.

## Devolução e limites
- R01 · Validação de identificadores, capa local, ação por papel e breadcrumbs corrigidos. A imagem local e a composição do gradiente foram conferidas no código. A verificação visual em desktop e celular permanece para a integração.
- R02 · Consultas de alunos e avaliações enviam `treinadorId` antes da paginação. Reagendamento sem `alunoId` abre o seletor. O teste cobre a composição dos parâmetros. Filtros da API e listagem de alunos ficam com o coordenador.
- R03 · `mutate` revalida sem valor explícito. O teste registra revalidadores ativos e confirma que os dados da academia, do treinador e do histórico não são apagados durante a atualização. Datas de detalhes e agenda foram localizadas.
- A API de reagendamento recebe início e fim. O coordenador verificará a resolução do local de destino para a equipe. Os fluxos com API real e a conferência visual ficam para a integração do lote.
