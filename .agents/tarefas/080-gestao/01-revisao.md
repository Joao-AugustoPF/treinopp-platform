# CORRIGIR
Versão 69a57dc927807c0e

## Impedimentos
- R01 · C1 · academias-gestao.tsx e perfil-gestao.tsx contêm o caractere U+FFFD no lugar de ç nos dois títulos de endereço. Corrigir em UTF-8. Conferir todos os arquivos de escopo por leitura explícita.
- R02 · C1 · O único ajuste em preferências foi de cor e espaçamento em outro trecho. Os seis controles seguem em uma só lista sem hierarquia. No perfil, o endereço recebeu apenas um título. Há espaço ociōso no desktop, e latitude e longitude ficaram em dados gerais. Organizar preferências por finalidade com títulos, divisórias e grade responsiva, perfil com foto e dados/contato, endereço com largura proporcional (rua maior, UF curta), dados de localização com endereço, ações consistentes. Em Academias colocar as ações de criar e aceitar no cabeçalho, campo de busca com ícone, e tratar busca vazia visivelmente. Respeitar as regras existentes.
- R03 · C2 · Os chips foram acrescentados só no desktop. No celular ainda aparece o bloco cru de papel e código. Modernizar as duas versões com identidade de cada membro e Label, papéis, ação e paginação legíveis. Organizar o convite, incluindo seleção de treinador e telas vazias. Confirmar nome acessível dos dois diálogos. Não alterar requisições.

## Verificações
16/16 testes, lint e formato passaram na raiz. A revisão visual e de código encontrou os itens acima.
