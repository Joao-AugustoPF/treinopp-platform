# 086-acesso · Primeiro acesso, seleção de academia e convites

- C1 · Melhore as telas de primeiro acesso sem vínculo e escolha do vínculo. Use a marca existente, cabeçalho claro, identificação do espaço, tipo e papel, com ações principais e saída legíveis. Evite textos truncados, seletores duplicados e links inexistentes. Preserve as funções, todos os vínculos e os textos usados em qa/navegador/produto.mjs.
- C2 · Em Criar espaço e Aceitar convite, padronize o diálogo e os campos com o Minimal.cc. Valorize a identificação do tipo, mantenha os campos condicionais, labels e seletores existentes. Ações e cancelamento acessíveis inclusive no celular com rolagem. No seletor preserve a posição e o botão do cabeçalho e identifique o vínculo atual no menu sem alterar seleção e permissões. Preserve o contrato HTTP, navegação, validações, mensagens de erro e atualização de sessão.

## Verificações

Seguir o acordo do lote. Na raiz testar qa/painel/gestao.test.mjs qa/painel/identidade.test.mjs qa/painel/sessao.test.mjs qa/painel/navegacao.test.mjs. Preservar todas as demais telas e dados. Em caso de regressão corrigir apenas o próprio escopo.
