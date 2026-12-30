# ENTREGA
Versão 02163a7dca589034

## Resultado
- C1 · Caixa própria no drawer sem props e em /notificacao/list/. Leitura, limpeza individual e total com confirmação, revalidação a cada 60 segundos na aba visível e ao recuperar foco. A contagem percorre todas as páginas e rejeita resultados inconsistentes. Cobertura em qa/painel/comunicacao.test.mjs.
- C2 · Admin e recepção podem revisar e enviar comunicado a todos os vínculos ativos da academia. A chave é preservada para reenvio do mesmo conteúdo. Admin consulta histórico paginado e confirma cancelamento. Regras em src/features/notificacoes/ e testes de validação, papel e tentativa.
- C3 · /comunidade/ usa feed paginado, curtidas, publicação e edição conforme papel, autoria e janela de cinco minutos. A mídia usa upload binário e links privados validados. Exclusão exige confirmação. Implementação em src/features/comunidade/.
- C4 · Testes cobrem consultas, formatos, permissões, idempotência, links de mídia e atualização da caixa com paginação e inconsistências. Cache inclui conta, academia e papel ativo.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/comunicacao.test.mjs` · 7 testes passaram, com avisos experimentais do Node.
- raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/032.tsbuildinfo` · passou.
- raiz · Prettier e ESLint nos arquivos TS/TSX alterados do escopo · passaram.
- raiz · `git diff --check -- src/features/notificacoes "src/app/(private)/notificacao" src/layouts/components/notifications-drawer src/features/comunidade "src/app/(private)/comunidade" qa/painel/comunicacao.test.mjs` · passou, com aviso de conversão futura de finais de linha.
- raiz · `node .agents/fluxo.mjs conferir 032` · versão acima.

## Devolução e limites
- O contrato de comunicados envia a todos os vínculos ativos e não prevê aluno específico. A confirmação informa o público.
- O administrador pode editar o texto de publicação alheia e remover sua mídia. A API exige propriedade do autor para substituir a mídia.
- A comparação visual em navegador e o ensaio real com API, Keycloak e PostgreSQL ficam para a integração do coordenador. Nenhum servidor foi iniciado nesta tarefa.
