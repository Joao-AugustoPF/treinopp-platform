# 036 · Preferências do tema e recuperação de falhas

Leia o [acordo comum](../../lotes/012-retirada/integracao.md). Escopo exclusivo de escrita em `src/components/settings/`, `src/layouts/components/settings-button.tsx`, `qa/painel/preferencias.test.mjs`.

- C1 · src/components/settings/server.ts faz JSON.parse diretamente de cookie e o provedor do cliente lê dados de armazenamento sem conferir. Um cookie app-settings truncado não deve derrubar o painel inteiro no servidor nem no cliente. Valide explicitamente formatos, chaves, faixas, opções de cores, direção, modo, família e tamanho de fonte e versão. Preserve opções válidas, use defaults nas inválidas e descarte dados de versões incompatíveis. Não permita injeção de CSS via preferências.
- C2 · As preferências do tema devem funcionar após recarregar, sem divergir do HTML do servidor. Suporte restaurar o padrão. Preserve opções, layout, cores, acessibilidade e responsividade. Traduzir textos visíveis e rótulos acessíveis do drawer e botão de configurações para pt-BR. Mantenha o cookie app-settings e o formato válido já existente. Se usar cookies() no servidor coloque await, que também funciona no Next 14 em uso. Não instalar libs.
- C3 · Testes puros de desserialização para JSON inválido, nulo, arrays, campos inesperados e fora da faixa, versão antiga e opções válidas preservadas. Não fazer build ou iniciar servidor. Preserve compatibilidade com o restante do painel.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 036`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
