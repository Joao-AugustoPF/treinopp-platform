# 070 · Reprodução da identidade e da navegação

Leia o [acordo comum](../../lotes/024-identidade/integracao.md). Escopo exclusivo de escrita em `backend/qa/navegador/treinos.mjs`.

C1 · Implementar um roteiro pequeno e determinístico com o contexto comPainel de QA, sem credenciais ou envio externo. No banco isolado criar academia fictícia usando req GET /me e POST /academias. Verificar /treino/list/, presença de Inter carregada no título, marca com nome expandida e só símbolo na compacta, quatro abas, vazio de Modelos com Explorar exercícios. Verificar estado sem equipamentos, abrir sugestão sem cadastro automático, salvar Halteres e abrir os exercícios correspondentes pelo total, chegar à ficha e fechá-la. Confira largura com ver em 390 e 1440, sem screenshots fora da pasta de QA. Respeitar dados de teste gerados e saída existente em contexto.mjs.
C2 · Manter o ensaio pequeno e robusto. Usar seletores acessíveis e esperas por eventos ou estados em vez de pausas fixas. Não depender de textos auxiliares que o acabamento paralelo está alterando. Sem acesso a 8082, sem editar contexto, sem executar navegador ou Docker, a coordenação o executará.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 070` e `node .agents/fluxo.mjs conferir 070` na raiz.
