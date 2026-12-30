# ENTREGA
Versão c8d4d44ee289faae

## Resultado
- C1 · A contagem permanece nas transições de página da mesma consulta, conta, academia e papel. As linhas continuam ligadas à página solicitada.
- C1/C3 · A capa tem altura responsiva e contraste. O perfil exibe status em português e rótulos visíveis. O seletor de status mantém largura legível no celular.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/alunos.test.mjs · 7 testes passaram.
- Raiz · Prettier --check e ESLint --max-warnings 0 nos TS/TSX alterados de alunos · passaram.
- Raiz · node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/025.tsbuildinfo · passou.
- Raiz · git diff --check no escopo · passou com avisos de conversão CRLF.
- Raiz · node .agents/fluxo.mjs conferir 025 · versão acima.

## Devolução e limites
- I01 · A contagem anterior era zerada ao carregar a página seguinte. O teste cobre 25 registros em três páginas, troca de conta, academia, papel e filtros, além de resposta vazia.
- I02 · A altura da capa dependia do contêiner e o status usava o enum interno. A capa agora tem altura definida, fundo com contraste e status traduzido. Campos do detalhe têm legendas visíveis e o filtro mantém largura mínima.
- O ensaio no navegador com Nina Costa e a comparação visual em desktop e celular ficam com o coordenador.
