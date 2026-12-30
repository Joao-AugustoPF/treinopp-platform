# CORRIGIR
Versão 53eb49227ece9c14

## Impedimentos
- R01 · P2 · C1 · Em aluno-profile-home.tsx, sem endereço, o Card agora ocupa 12 colunas mas as até oito informações continuam uma por linha, deixando área vazia e forçando rolagem. Distribua os dados pessoais em grade adaptativa com duas ou três colunas quando houver espaço e uma no celular. Aplique hierarquia semelhante no histórico, com títulos explícitos Criado em e Última atualização. Mantenha valores e datas intactos e estados de erro com largura total.
- R02 · P2 · C2 · listas-financeiras.tsx ainda concatena nome, preço, período, duração e estado de assinatura em duas linhas homogêneas. Identifique o estado com Label, valor, período e ações em grupos claros. Mensalidades no mesmo padrão do tema, com status, vencimento e ações diferenciados, mantendo campos, seletores de produto.mjs, recorrência, permissões e regras. Não crie números nem novos dados.
## Conferência
Na raiz passaram os 32 testes, ESLint --max-warnings 0, Prettier --check, git diff --check e tsc --noEmit. Validação no navegador na integração.
