# ENTREGA
Versão a8708637848dcab3

## Resultado
- C1 · Status inicial da raiz com 1.493 exclusões, 382 alterações e 1.216 não rastreados. App com 35 exclusões, 49 alterações e 21 não rastreados agrupados na consulta inicial. As exclusões e os arquivos não rastreados exigem revisão do índice pelo Codex. Inventário dos arquivos disponíveis sem conteúdo de credenciais identificou os maiores arquivos de mídia e fontes de migração e contrato. Não houve candidatos por extensão a chaves ou bancos entre arquivos rastreados e não ignorados, exceto o exemplo de ambiente do app. A auditoria por nome não garante ausência de segredos em conteúdo.
- C2 · Regras da raiz restringem diretórios de saída à raiz, permitem exemplos de ambiente e excluem chaves e bancos locais. No app, exemplos de ambiente ficam visíveis e app-example deixa de ser ocultado. Atributos do app limitam LF ao contrato gerado e yarn.lock. Ambos ignoram certificados PFX.
- C3 · qa/git.test.mjs exercita regras positivas e negativas em repositório temporário e verifica atributo do contrato. SHA256 do app .gitignore 79E62FA495532CF721A6A6891658A49D4837279282134D5EFAE722565C282C31 e .gitattributes C999F12EA5A6387B24594FFA5FC3EC5815C34212D25FFCE5D1BF5A7E587AF2A4.

## Verificações
- raiz · node --test qa/git.test.mjs · passou, 1 teste.
- raiz e app · git check-ignore --no-index com caminhos de ambiente, fontes e contratos · exclusões e permissões conforme esperado.
- raiz e app · git diff --check nos arquivos atribuídos rastreados · passou, aviso de conversão CRLF de .gitignore.
- raiz e app · git status --short -uall · conferido novamente. Raiz com 1.493 exclusões, 382 alterações e 1.219 não rastreados. App com 35 exclusões, 49 alterações e 25 não rastreados. A árvore é compartilhada e pode mudar durante o lote.
- raiz · node .agents/fluxo.mjs conferir 095 · versão a8708637848dcab3.

## Devolução e limites
- Nenhum índice foi alterado. O Codex deve revisar as exclusões existentes e o conteúdo antes de preparar os índices. Arquivos ignorados incluem bases locais do fluxo, caches e dependências.
