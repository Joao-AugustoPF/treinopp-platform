# CORRIGIR
Versão 077/02/a7d20e56ec6791f3 078/02/9c75e94308726fc0 079/01/bd03ae6dacc70114
Reabrir 078

## Impedimento
- I01 · 078 · src/features/caixa/fiscal-view.tsx, linha 181. A condição erroPlanos && (...) tem tipo unknown e não pode ser filha de Box (TS2769). Verificar presença explicitamente com booleano, mantendo o erro original para a função de mensagem. Sem coerção para any ou supressão. Repetir o diagnóstico de tipos e os testes da tarefa.

## Evidências
Na raiz passaram npm run test (171/171), npm run lint, npm run fm:check e npm run icones:check (72 ícones). npm run typecheck interrompeu a execução antes do build e da validação em navegador. Repetir o roteiro completo após correção.
