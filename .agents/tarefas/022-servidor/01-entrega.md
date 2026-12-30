# ENTREGA
Versão f6439525e6052563

## Resultado
- C1 · `sessao.ts` implementa Authorization Code com S256, state e nonce; verifica assinatura, emissor, audiência e identidade. Cookies usam AES-GCM, limite de tamanho, HttpOnly, SameSite=Lax e Secure em HTTPS. A saída invalida o refresh no servidor e encaminha ao logout do provedor sem tokens na URL. `base.ts` valida origens e retornos; HTTP exige que as três origens sejam loopback.
- C2 · `ponte.ts` valida caminhos, origem de mutações, tipos e tamanho do corpo, encaminha somente os cabeçalhos necessários e compartilha a renovação concorrente no processo. A leitura de mídia preserva consulta e Range. Os handlers estão em `src/app/api/v1/` e `src/app/api/midia/`.
- C3 · O início da conexão guarda academia e state em cookie cifrado associado à sessão. O callback valida ambos e chama a API autenticada; a página de retorno explica a confirmação pela API. `qa/painel/servidor.test.mjs` cobre assinaturas, nonce, audiência, caminhos, CSRF, rotação, limites, Mercado Pago e Range.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/servidor.test.mjs` · 2 testes passaram. Avisos de suporte experimental a TypeScript e detecção de módulo no Node 22.
- Raiz · Prettier `--check` nos arquivos da ficha · passou.
- Raiz · ESLint nos arquivos TypeScript da ficha · passou sem avisos.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/022.tsbuildinfo` · sem erros na ficha; falhou fora dela em `avaliacao-form.tsx` (accessToken) e `agenda-form.tsx` (string opcional).
- Raiz · `node .agents/fluxo.mjs conferir 022` · versão acima. `git diff --check` no escopo passou, com aviso de conversão LF/CRLF.

## Devolução e limites
- A integração com Keycloak real e Next fica para o ensaio do lote. A renovação compartilhada em memória cobre chamadas concorrentes no mesmo processo; múltiplas instâncias exigem coordenação compartilhada caso o provedor revogue refresh tokens a cada uso.
