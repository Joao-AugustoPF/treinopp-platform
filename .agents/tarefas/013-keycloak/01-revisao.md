# APROVADA
Versão 3c06e5843b19cbb0

## Conferência

- C1 e C3 · Li os oito arquivos, incluindo o Compose, a inicialização SQL e os testes. Na raiz, `git diff` e `git diff --cached` vazios nesses arquivos novos. Conferi portas publicadas somente no loopback, projeto, volumes, rede e rótulos de propriedade. `git check-ignore` confirmou os dois arquivos locais. Repeti `node dev/ambiente.mjs up` e `check` em `backend/`.
- C2 e C4 · Os seis testes de `node --test dev/ambiente.test.mjs dev/oidc.integracao.mjs` passaram. Conferi adicionalmente a recusa de retorno para domínio alheio nos dois clientes. No Chromium com Playwright, fiz cadastro, confirmei o e-mail via Mailpit, defini uma senha, troquei o código com PKCE S256 e conferi o escopo e a audiência no acesso. Testei recuperação e entrei com a nova senha em sessão independente, confirmando o mesmo subject.
- Repeti pessoalmente `down` e `up`. Comparei antes e depois a configuração local, a contagem de usuários no banco de desenvolvimento e os identificadores JWKS sem imprimir credenciais. Tudo persistiu. A integração usa o servidor Go com o realm ativo.
