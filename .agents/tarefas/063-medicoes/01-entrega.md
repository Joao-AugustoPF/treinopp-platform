# ENTREGA
Versão 2139c4fcda499c41

## Resultado
- C1 · O roteiro aceita modo e contagem decimal de 1 a 30, com padrão de três revisitas. Valida antes de chamar comPainel e preserva a primeira visita, os marcadores, a URL e os formulários.
- C2 · A mediana usa todas as medidas finitas da rota, calcula a média central para quantidades pares e retorna nulo sem medidas. A coleta de RSC considera requisições iniciadas na janela do clique e exclui cabeçalhos de pré-busca.

## Verificações
- Raiz, Node 22 · `node --check backend/qa/navegador/navegacao.mjs` · passou.
- Raiz, Node 22 · `node node_modules/prettier/bin/prettier.cjs --check backend/qa/navegador/navegacao.mjs` · passou.
- Raiz, Node 22 · `node --experimental-strip-types backend/qa/navegador/navegacao.mjs producao 0` · rejeitou com código 1 e mensagem de contagem inválida antes de iniciar a pilha. A tentativa sem a opção de remoção de tipos falhou ao importar o arquivo TypeScript.
- Raiz · `git diff -- backend/qa/navegador/navegacao.mjs` e `git diff --cached -- backend/qa/navegador/navegacao.mjs` · sem saída, pois o arquivo é novo. Código completo lido.
- Raiz · `node .agents/fluxo.mjs conferir 063` · versão acima.

## Devolução e limites
- A coordenação deve executar a série com nove revisitas e conferir as amostras, medianas e formulários no navegador isolado. Nenhum serviço ou navegador foi iniciado nesta entrega.
