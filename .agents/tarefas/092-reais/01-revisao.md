# CORRIGIR
Versão a7364f3875724f0f

## Impedimentos
- R01 · P2 · C1/C2 · campo-reais.tsx, plan-form.tsx e caixa-view.tsx. Colar R$ 1.234,56 ainda produz dois símbolos R$ visíveis por causa do adornment e texto com prefixo no estado quando focado. O pai precisa receber o texto canônico 1234,56 nas colagens válidas com símbolo/agrupamento, sem remover espaços do cursor em edição comum. Em texto inválido não criar um segundo símbolo. Teste blur e foco mantendo centavos e valor editável e não arredonde o que é inválido. Após uma falha, o preço válido não é revalidado (setValue sem shouldValidate), e mudar a despesa remove o helper mas mantém o Alert de moeda obsoleto. Corrigir sem limpar um erro remoto por engano.
- R02 · P2 · C3 · progresso-clinico.tsx. No erro de medida, remover a linha anterior ou remover a própria linha pode transferir o estado inválido para outro campo. Alterar o tipo também pode manter o alerta antigo. Corrigir e indicar com clareza a faixa percentual se >100. Apresente decimais do histórico de métricas em pt-BR preservando precisão e adicione nome acessível que diferencie cada ação Remover. Não alterar unidades da API.
## Conferência
Revisei alterações e repeti na raiz os 35 testes, ESLint, Prettier e git diff --check. Em backend com cenário antes32B e Chromium reproduzi a falha original em Adicionar medida, resultando em Peso, Altura, Altura. Fluxos de colagem, correção, foco e envio serão repetidos na integração.
