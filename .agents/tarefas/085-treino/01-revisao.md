# CORRIGIR
Versão 4a273ea0d9e80f23

## Impedimentos
- R01 · P1 · C1 · Em treinador-agenda.tsx a nova faixa dinâmica altera o período visível do calendário ao carregar eventos e ao trocar de semana. A solicitação é de apresentação e deve preservar horários. Remova o cálculo novo e slotMinTime/slotMaxTime, mantenha os horários originais, altura útil e compacto no celular. Use o padrão do tema também nos controles da agenda.
- R02 · P2 · C1 · treinador-avaliacoes.tsx EdicaoSelecionada segue com uma única frase e dois botões de texto grudados. Separe aluno, local, início, fim e ação Reagendar destacada, mantenha volta. Melhore o estado de seleção e o cabeçalho do histórico sem comprimir o nome do aluno. O menu de horário formata opções mas o valor selecionado ainda é truncado a 320px, garanta leitura de horário e local no controle fechado. Verificar em 320 e 1440.
- R03 · P2 · C2 · No detalhe foi alterado quase só o espaçamento. A ficha inteira com sinônimos e traduções segue empurrando a ação de registrar série para muito longe das séries, carga e descanso. Organize com Label para status, edição destacada, orientação e uma seção expansível acessível por exercício para a ficha completa sem remover a informação, mídia e créditos. Na prescrição a 320px o botão Salvar prescrição quebra, o formulário ocupa só 208px internos e não há hierarquia entre dados gerais e séries. Ajuste o diálogo com largura integral no celular e agrupamentos de campos. Preserve ações, seletores, restrições e a revisão humana.
## Conferência
Na raiz 25 testes, ESLint --max-warnings 0, Prettier --check e git diff --check passaram. As capturas de referência antes3 e antesFluxo2 mostram os casos acima.
