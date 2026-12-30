# ENTREGA
Versão 3c06e5843b19cbb0

## Resultado
- C1 · `dev/compose.yaml` define o projeto, portas em loopback, rede configurável e volumes próprios. A inicialização real confirmou PostgreSQL, Keycloak e Mailpit disponíveis.
- C2 · O realm importado habilita cadastro e recuperação por e-mail, PKCE S256, audiência da API nos tokens de acesso e redirecionamentos exatos. Os testes de configuração e OIDC recusaram senha direta e autorização sem PKCE para os dois clientes. O coordenador confirmou cadastro, verificação, recuperação e novo login pelo navegador.
- C3 · `dev/ambiente.mjs` verifica daemon e propriedade dos recursos, gera credenciais uma vez, grava `dev/.local/api.env` e preserva volumes no `down`. `dev/README.md` documenta comandos, endereços, recuperação e renovação de chave.
- C4 · Descoberta e JWKS responderam. Após `down` e `up`, a contagem de usuários e os identificadores das chaves RSA permaneceram iguais. Os arquivos locais estão ignorados.

## Verificações
- `backend/` · `node dev/ambiente.mjs up` e `node dev/ambiente.mjs check` · passaram.
- `backend/` · `node --test dev/ambiente.test.mjs dev/oidc.integracao.mjs` · 6 testes passaram.
- `backend/` · `git check-ignore -v dev/.local/api.env dev/.local/compose.env` · ambos ignorados.
- `backend/` · `node dev/ambiente.mjs down` seguido de `node dev/ambiente.mjs up` · passou; comparação administrativa confirmou 4 usuários antes e depois e as mesmas chaves RSA. A primeira comparação falhou por reutilização de socket HTTP pelo teste, e a repetição com conexão nova passou.
- raiz · `node .agents/fluxo.mjs conferir 013` · versão acima, 8 arquivos no escopo.

## Devolução e limites
- O coordenador executará a integração com a API. A pilha permanece ativa. Migrações e API não foram iniciadas por esta tarefa.
