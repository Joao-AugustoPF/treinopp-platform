# CORRIGIR
Versão 6cb96d36e567a332

## Impedimentos
- R01 · P2 · C1 e C2 · MovimentosCaixa e NotasFiscais mantêm praticamente intacta a apresentação antiga de blocos com título e valor colados e pouca distinção dos estados. Nova despesa está igual à versão anterior. Em uma lista cheia, a ação Cancelar despesa tem mais destaque que a descrição e o valor fica em posição diferente em cada linha. Revisar a tela toda como pedido. Adaptar as listas originais Minimal de transações/faturas, separar valores e descrição, categoria e data, ações alinhadas e situação explícita, em desktop e celular. Preservar a visibilidade de orientações e ações fiscais. Tratar vazio com o padrão existente. Padronizar o formulário de despesa com ícone, agrupamento e rótulos, mantendo os seletores de produto.mjs.
- R02 · P2 · C2 · FiscalView deixa o filtro Situação vazio com valor inicial vazio em um Stack sem largura mínima no desktop. Mostrar Todas, alinhar o campo e garantir largura útil para os rótulos. Em ControleFinanceiroAcademia, compactar o cartão de ações além de mudar variant e espaçamento. Status compreensível e controles alinhados sem sobrepor, preservando autorização e confirmação. Verificar nos dois consumidores.

## Conferência
Mês junto ao título, painéis acessíveis e os seis totais conferidos. Na raiz, 17 testes de caixa e financeiro passaram, assim como eslint --max-warnings 0, prettier --check e git diff --check nos arquivos da entrega. Conferir novamente após ajustes.
