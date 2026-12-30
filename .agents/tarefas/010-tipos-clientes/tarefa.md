# 010 · Tipos TypeScript para Next.js e Expo

Leia o [acordo comum](../../lotes/004-preparacao-clientes/integracao.md). Escopo exclusivo de escrita em `backend/clientes/`.

- C1 · Gerar tipos públicos das operações v1 e de saúde a partir do OpenAPI existente. Usar gerador mantido com versão fixa, pacote npm privado, lockfile independente e saída reproduzível. Proibir modelos de domínio copiados à mão e dependências de runtime no frontend.
- C2 · Expor um comando de regeneração e um teste de divergência que gere em diretório temporário, compare e retorne código diferente de zero se desatualizado. Nunca sobrescrever alterações durante o teste.
- C3 · Usar compilação TypeScript estrita com exemplos positivos de consulta e reserva e casos negativos de campos ausentes ou tipos errados. Documentar como consumir localmente no painel e em checkout do Expo, sem instalar neles.
- C4 · Repetir os comandos npm do acordo, comprovar a estabilidade e a detecção de alteração em cópia isolada.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 010`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
