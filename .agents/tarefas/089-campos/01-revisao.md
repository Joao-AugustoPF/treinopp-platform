# CORRIGIR
Versão d33ee48d1386bf6d

## Impedimentos
- R01 · P1 · C2 · src/features/academias/gestao-campos.tsx. O useEffect mantém consulta mesmo após resposta e ao trocar disabled para false após salvar reconsulta CEP sem digitação, podendo preencher novamente ou aplicar informações ao cadastro já salvo. Faça a própria intenção de consulta invalidar-se ao desabilitar/trocar cadastro e ao terminar (inclusive timeout), mantenha opção de repetir manual, não mostrar consultando se foi cancelada. Apresente o status de modo compacto perto do CEP em vez do final do formulário com buraco, com tipografia e cor do tema e aria-live.
- R02 · P2 · C1 · formatacao.ts. Valor 5511987654321 frequente em importações e WhatsApp aparece cru. Formate com DDI sem adicionar + ao modelo, diferencie DDD 55 nacional. Exporte também telefoneCadastroValido(valor: string) para uso dos consumidores TSX, compatível com o helper de 090 incluindo esses casos e DDI explícito. Não descarte texto de dados legados que não tenham formato compatível na visualização. CampoBR ignora slotProps.htmlInput do consumidor. Preserve atributos fornecidos (inclusive acessibilidade). Incluir testes desses valores.
## Conferência
Repeti na raiz testes de gestao, cadastros e campos-br (15/15), ESLint e Prettier do escopo. Sem erros tsc do escopo. Conferirei no navegador na integração inclusive gravação sem nova consulta.
