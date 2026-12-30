# CORRIGIR
Versão 034/01/e16e6f0059deb1f3 035/02/7969935ebab91977 036/01/a772a0c40d65c973
Reabrir 034

P1-034-I · Com a conta de aluno entre em /account/, mude o nome e envie uma foto. A API devolve 200 e o GET seguinte confirma a foto e o nome. O menu do cabeçalho continua com o nome e as iniciais anteriores, mesmo aberto por 45 segundos. AuthProvider está acima de QueryProvider, que cria outra instância de SWR por conta, papel e academia. A chave compartilhada não basta com os dois caches.

Use uma única fonte de perfil no escopo de 034, como um contexto de perfil ao redor dos filhos do AuthProvider. Tanto o formulário quanto a sessão devem ler e atualizar a mesma consulta e a mídia renovável, protegidos contra troca de conta ou academia. Evite segunda busca, eventos globais ou remover o isolamento do QueryProvider. Teste o caminho e descreva a validação. Vou repetir a confirmação imediata no navegador sem recarregar.

As demais verificações passaram. Foram 98 testes, typecheck, build de produção, autenticação, cadastro real de aluno e plano, confirmação de centavos e limite, troca de academia e preferências do tema incluindo recuperação de cookie inválido, recarga e restauração. 035 e 036 seguem aprovadas.
