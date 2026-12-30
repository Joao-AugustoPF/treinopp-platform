# CORRIGIR
Versão e260a9ca08a3804b

## Impedimentos
- R01 · P1 · C2 · tsc --noEmit --pretty false encontrou TS2304 em dashboard-widgets.tsx linha 146 (varAlpha deixou de ser importado) e overview-app-view.tsx linha 492 (list não declarado no map). Corrija ambos. As colunas têm de respeitar a quantidade de indicadores do papel.
- R02 · P2 · C2 · A grade de atalhos da largura de md=4 ou 320 pode ter colunas menores que 120px. Assegure que caibam Atendimento e Treinadores com ícone sem colidir ou quebrar palavras (container queries, layout de ícone acima do label caso necessário). No caixa sem movimento, há dois links com mesmo destino, Financeiro no header e Abrir financeiro no corpo. Deixe somente um. Evite repetir “Última atividade · Sem atividade registrada” quando a data estiver ausente. Verifique que horário e local da agenda não imprimem marcador isolado se o evento não tiver local.
## Conferência
Na raiz passaram os 20 testes, ESLint, Prettier, icones:check e git diff --check. Typecheck conjunto reprovado pelos dois erros acima. Com o painel anterior em Chromium o item Avisos estava em y=921 em 1440 por 960 e próximos horários fora dos 844px em 390. Comparação na integração.
