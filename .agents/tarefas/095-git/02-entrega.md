# ENTREGA
Versão 0084fbfcbc744367

## Resultado
- R01 · Restauradas as regras anteriores para logs, pids, out e dist e a exclusão de app-example. O teste cobre logs e dist em subpastas e deixou de exigir que um caminho hipotético dentro de dist seja visível. Bancos locais do app agora são ignorados.
- C2/C3 · Regras verificadas em ambos os projetos. Atributos específicos de contrato e yarn.lock preservados. SHA256 do app .gitignore FAFF522D86EE152E7DEE8F0F55E0E47D306283B765309E3BC855FDA75336DFE8 e .gitattributes C999F12EA5A6387B24594FFA5FC3EC5815C34212D25FFCE5D1BF5A7E587AF2A4.

## Verificações
- raiz · node --test qa/git.test.mjs · passou, 1 teste.
- raiz e app · git check-ignore --no-index para caminhos locais, exemplos, fontes e contratos · resultados esperados, incluindo state.sqlite no app.
- raiz e app · git diff --check nos arquivos atribuídos · passou com aviso de conversão CRLF de .gitignore.
- raiz e app · git status --short -uall · raiz 1.493 exclusões, 382 alterações, 1.223 não rastreados; app 35 exclusões, 49 alterações, 25 não rastreados. A árvore é compartilhada.
- raiz · node .agents/fluxo.mjs conferir 095 · versão 0084fbfcbc744367.

## Devolução e limites
- Índices preservados. A revisão do conteúdo e das exclusões para preparar os índices permanece com o Codex.
