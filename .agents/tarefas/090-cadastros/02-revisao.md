# CORRIGIR
Versão 82f541de0b6545a4

## Impedimentos
- R01 · P1 · C2 · src/features/alunos/sections/aluno-form.tsx:337. Continua literalmente autoComplete: 'bday', no textField do DatePicker da versão entregue. O TS2353 permanece. Remova a linha e confirme com rg.
- R04 · P2 · C1 · Remova duplicação das duas implementações de fallback de telefone em treinador e aluno. Mantenha a exigência de telefone não vazio do aluno e o contrato original. A validação adicional de formato deve vir só da função compartilhada injetada nos TSX. Teste as funções de cadastro com a mesma injeção, mantendo todos os casos cobertos. Não diminua validações da interface.
## Conferência
R02 e R03 verificadas com 41 testes, ESLint e Prettier passando. O typecheck conjunto falhou como descrito. Repetirei.
