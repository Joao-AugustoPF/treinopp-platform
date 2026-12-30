# APROVADA
Versão f805033ade4ca99d

## Conferência

- R01 resolvido no retorno de leitura da consulta com academia preenchida. R02 resolvido com a inicialização pelo formulário montado e o vínculo controlado, sem o efeito de reset por objeto. R03 resolvido com a ordem permitida pela API, base percentual da página, consulta do treinador e validação de campos obrigatórios. R04 resolvido com a correção de codificação e as verificações de estilo.
- Reli os caminhos e os testes alterados. Repeti os seis testes com node --experimental-transform-types --test qa/painel/alunos.test.mjs. Cobrem a virada de página, datas inválidas, campos obrigatórios, permissões, mapeamento da academia e erros HTTP. Prettier --check, ESLint --max-warnings 0 e tsc --noEmit passaram depois de estabilizar os arquivos financeiros em edição por 026. Versão da entrega confirmada de novo.
- A ordenação além de nome depende de evolução do endpoint. Integração do formulário, convites e mensalidades com a API e inspeções visuais no ensaio do conjunto.
