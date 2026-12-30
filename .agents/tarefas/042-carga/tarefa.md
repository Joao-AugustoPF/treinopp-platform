# 042 · Medir leituras do piloto em base descartável

Leia o [acordo comum](../../lotes/014-homologacao/integracao.md). Escopo exclusivo de escrita em `backend/qa/carga.mjs`, `backend/qa/carga.test.mjs`, `backend/qa/carga/`.

- C1 · Criar `node qa/carga.mjs` usando withDatabase e withServer locais. Testar leituras de gestão e aluno, por exemplo /me, alunos paginados, exercícios com busca por alias, agenda ou avisos. Reutilize checkAccess. Volume fixo e moderado de 100 a 240 requisições, no máximo seis simultâneas, com aquecimento curto separado. Não expor entrada de host, cenário remoto ou opção de carga sem limites. Sem dependências.
- C2 · Verificar conteúdo e status de cada resposta, rejeitar acesso cruzado, exigir contagem mínima do catálogo e contabilizar tudo. Relatar totais, concorrência, mediana, p95 e maior duração em milissegundos em cada categoria, com relógio monotônico. Registrar que inclui autenticação sintética e ambiente local. Não invente SLA. Qualquer falha inesperada faz o comando falhar, não esconda erros com retentativas e nunca imprima dados reais nem segredos.
- C3 · Testes unitários deterministas sem rede para percentis, limites do executor e um erro simulado de rede ou resposta inválida. Execute os testes e node --check. O coordenador executará o script de integração em Docker.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 042`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
