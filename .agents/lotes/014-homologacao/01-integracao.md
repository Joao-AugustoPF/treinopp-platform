# INTEGRADA
Versão 040/01/2870c17f149265bd 041/01/99777c26d5d71654 042/01/6ba476f436200713

## Roteiro executado no Windows

- A base da entrega inclui o total do catálogo junto aos créditos e o botão alinhado em desktop e celular. Na raiz, `icones:check` conferiu 46 ícones. Os scripts `test` (110 aprovados), `typecheck`, `build`, `lint` e `fm:check` passaram com o Node 22.14. Em `../treinup-app`, testes (10 aprovados), TypeScript, lint e exportação do JavaScript para Android e iOS passaram com configuração HTTPS de ensaio.
- Em `backend/`, `node ci/verificar.mjs rapido` passou, incluindo Go 1.27.5, testes de 15 pacotes, contrato, geração dos tipos, CI e testes do fluxo. `node --test qa/recuperacao.test.mjs qa/carga.test.mjs` passou nos seis casos. Conferi os links locais dos guias e os diffs dos dois projetos.
- `node ci/verificar.mjs postgres` aplicou, reverteu e reaplicou 17 migrações em PostgreSQL temporário. Conferiu 43 tabelas de domínio e 103 operações de `/v1` contra o OpenAPI, com autenticação sintética. Passaram isolamento, reservas e cobranças concorrentes, treino, perfil, comunidade, notificações, acesso à mídia e Mercado Pago com um provedor local. O cenário MoveKit percorreu as oito páginas, confirmou 708 identificadores distintos e verificou busca, edição, arquivamento e reinstalação.
- `node qa/recuperacao.mjs` restaurou uma cópia em banco novo. Confirmou vínculos de duas academias e acesso cruzado negado, catálogo de 708 e 709 itens, valor de plano e bytes de arquivo privado. A escrita depois do backup ficou fora da restauração. O registro criado na cópia não apareceu na origem.
- Com a API compilada, gestão de sessão e banco temporário, `backend/qa/navegador/painel.cjs` passou em Chromium contra o painel compilado e o Keycloak local. Verifiquei cookie inválido, entrada e dashboard, teclado, busca indisponível seguida de nova tentativa e ficha nas larguras 1440 e 390. Também confirmei os totais 418 iniciantes, 240 intermediários e 50 avançados e a busca em inglês por Supino reto com barra.
- Testei `/healthz` e `/readyz` sem banco e com conexão recusada. Saúde 200, prontidão 503, POST 405 com Allow, resposta sem cache e JSON de alarme sem o marcador privado. Com o banco ativo, ambos devolveram 200. A verificação da lentidão usou relógio controlado. O ambiente local ficou com 17 migrações, tabela de controle separada, 708 exercícios de referência e nenhuma academia ou conta de ensaio. Os bancos descartáveis foram removidos.

## Leituras do piloto

`node qa/carga.mjs` executou quatro requisições de aquecimento, seguidas de 120 leituras em loopback com até seis simultâneas. Os 403 de acesso cruzado foram verificados como resposta esperada. Nenhuma falha inesperada.

| Consulta | Amostras | Mediana em ms | p95 em ms | Máximo em ms |
| --- | ---: | ---: | ---: | ---: |
| Identidade | 30 | 7,04 | 10,07 | 18,87 |
| Alunos | 30 | 9,05 | 13,30 | 24,84 |
| Catálogo | 30 | 30,13 | 34,70 | 35,05 |
| Isolamento | 30 | 5,86 | 11,86 | 17,45 |

## Limites e continuidade

Os tempos descrevem esta máquina, com base sintética. A restauração ensaiada cobre o banco da aplicação. Keycloak, chaves e configuração externa exigem cópias próprias. O [roteiro de homologação](../../../HOMOLOGACAO.md) detalha validação do Mercado Pago com contas de teste e webhook HTTPS, Chrome no Android, iOS nativo, push em dispositivo, publicação e reversão.

Ao abrir `next dev` depois do ensaio, o Next acrescentou instruções em `AGENTS.md` e alternou os caminhos dos tipos em `next-env.d.ts`. O fluxo bloqueou a integração como esperado diante dessas duas mudanças fora do lote. Conferi os arquivos, encerrei o servidor de desenvolvimento e recuperei os bytes exatos da base sem alterar o registro. A compatibilidade do fluxo com as duas formas geradas será verificada em uma correção isolada antes da entrega.
