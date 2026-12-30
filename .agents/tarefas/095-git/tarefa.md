# 095 · Inventário e Git

C1 · Auditar status de ambos os projetos, arquivos de produto ignorados indevidamente, artefatos locais, credenciais, dados privados e arquivos grandes. Relatar só caminhos seguros, nunca valores. Indicar ao coordenador os riscos para preparar o índice. Não mexer em índice, branches ou histórico. next-env.d.ts já foi removido do índice pelo coordenador, preservado em disco.

C2 · Ajustar com precisão as regras de exclusão pertinentes nos dois checkouts e, se necessário, atributos. Não ocultar código, contratos, exemplos aprovados, fontes de migração, catálogo, lockfiles ou QA. Não apagar arquivos.

C3 · Criar teste portátil e útil em qa/git.test.mjs da política do projeto principal, incluindo casos positivos e negativos. Executar node --test qa/git.test.mjs e conferir git check-ignore --no-index para os dois. Conferir status de novo. Use o campo app de plano.json conforme acordo.
