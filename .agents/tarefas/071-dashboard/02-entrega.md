# ENTREGA
Versão eabdc8fb27f83092

## Resultado
- C1 · Cartões compactos e clicáveis com foco visível, título único e seta; título Atalhos restaurado e ícones definidos por destino. Grade de dois indicadores no celular e um até 360 px.
- C2 · Consulta única de horários no componente pai, compartilhada com o total de aulas. SWR revalida na montagem e a consulta de período é atualizada ao mudar a janela. O indicador de acompanhamento explica a inclusão de alunos inativos ou sem atividade há pelo menos 14 dias.
- C3 · Caixa sem movimentação exibe explicação junto ao saldo real. Lista de horários usa ul e li, com chave incluindo tipo, id e início.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs · 17 aprovados, incluindo distinção de chaves de eventos.
- Raiz · ESLint --max-warnings 0 nos quatro arquivos TS/TSX alterados · aprovado.
- Raiz · Prettier --check nos quatro arquivos TS/TSX alterados · aprovado.
- Raiz · node .agents/fluxo.mjs conferir 071 e git status --short -- src/sections/overview/app qa/painel/dashboard.test.mjs · versão acima; escopo preservado.

## Devolução e limites
- R01 · Atalhos restaurado, ícones por destino, cartões sem rótulos duplicados e foco visível.
- R02 · Uma consulta no pai alimenta total e lista. Revalidação na montagem e mudança do período, sem chaves novas por minuto.
- R03 · Lista semântica, chaves por tipo e mensagem de caixa sem movimento. Teste de colisão de identificadores acrescentado.
- Coordenação confere navegação após criar aula, tipos e apresentação no navegador em desktop e celular.
