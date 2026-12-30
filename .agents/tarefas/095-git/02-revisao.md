# APROVADA
Versão 0084fbfcbc744367

- R01 resolvido. Na raiz e no app repetidos git status --short -uall, git diff --check nos arquivos de configuração e git check-ignore --no-index. Logs e dist aninhados, app-example, state.sqlite, certificados, arquivos de ambiente e credenciais de desenvolvimento ficam excluídos. Contratos, migrações e exemplo de ambiente continuam incluídos.
- C1 a C3 conferidos. Inventário de rastreados e novos, tamanhos e inspeção de padrões sensíveis. O SQL de inicialização usa variáveis do processo. Verifiquei o arquivo de tipos e o lockfile do app com atributos LF e os dois hashes da entrega. Na raiz node --test qa/git.test.mjs passou. O inventário não substitui uma auditoria de segredos no histórico.
