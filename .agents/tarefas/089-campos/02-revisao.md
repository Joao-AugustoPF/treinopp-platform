# CORRIGIR
Versão 2b92ce7719b92789

## Impedimentos
- R03 · P1 · C1/C2 · campo-br.tsx em atualizar, gestao-campos.tsx em alterar. O novo onChange(texto) envia caracteres arbitrários se uma pessoa colar "abc01001000" no CEP e o endereço ainda dispara consulta ao remover letras para contar dígitos. Mantenha a exibição legada apenas no formatador sem enviar texto arbitrário durante digitação. Entrada e colagem devem respeitar a máscara (inclusive colar com espaços em +55). Teste essa normalização pura e reutilize-a no componente, só consulte se o estado for 8 dígitos válidos.
- R04 · P2 · C2 · gestao-campos.tsx. O CEP embrulhado em Box deixou de esticar como os demais campos e agora há ações ocupando uma linha inteira sob ele. Na linha do CEP em sm+ alinhe input e feedback/ação lado a lado, em xs use largura integral sem overflow. Avalie não mostrar "Consultar novamente" permanentemente no sucesso completo. Não deixe um buraco à direita de UF (Cidade span 4 e UF span 2). Retire duplicidade de key e tentativa caso dispensável.
## Conferência
R01/R02 em suas partes de cancelamento, preservação, DDI, testes e slot foram revisadas. Os 16 testes individuais, ESLint e Prettier passaram. O novo caminho de colagem introduziu R03 e o wrapper de feedback deixou R04.
