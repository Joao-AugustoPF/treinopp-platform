# CORRIGIR
Versão c79c94bc25588c8a

## Impedimentos

- R01 · P1 · C2 e C3 · Em auth-provider.tsx, voltar à aba chama checkUserSession e define loading mesmo com conta válida. AuthGuard renderiza apenas SplashScreen enquanto loading é verdadeiro. Isso desmonta todos os formulários em andamento. O fluxo de convite exige alternar de aba ou de janela para copiar o código e perde o diálogo e as alterações.
- Faça a revalidação em segundo plano para uma sessão já disponível. Mantenha a proteção contra resposta atrasada e descarte a seleção se o vínculo ou a conta mudar. Preserve a tela inicial de carregamento e os estados de erro e de sessão expirada. Cubra a decisão de carregamento em teste do estado de sessão. Confirmarei no navegador um diálogo parcialmente preenchido com saída e retorno de foco.

## Conferência

Li o escopo e os dois diffs. Conferi as sete provas de seleção, papéis, revogação, retorno interno, falha de rede e expiração. Prettier e ESLint passaram. O typecheck atingiu três usos legados em treinadores fora da tarefa. Vou adaptá-los na composição. Preserve os contratos e os arquivos dos outros responsáveis.
