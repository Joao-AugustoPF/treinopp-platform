# CORRIGIR
Versão 083/02/308243885e4347a0 084/02/0ae4513be6048995 085/02/e0d959bac082edc0
Reabrir 085

## Impedimentos
- I01 · 085 · R02 · Em aDetFlow/horario-selecionado-320.png, a caixa fechada mostra “11:00 a 12:00 · Sala d...” pois o Select do MUI ainda aplica reticências. Mostre somente o horário ao selecionar (slotProps.select.renderValue) e deixe o local completo como helperText com quebra de linha associado, sem remover o nome nas opções. O teste deve ver e ler ambos a 320px.
- I02 · 085 · C1 · Em aDetTelas/treinador-320.png o status do perfil aparece esmaecido. O secondary de treinador/sections/profile-cover.tsx usa opacity 0.48 sobre foto escura e o avatar verde herdado não combina com a marca. Preserve o rótulo e corrija para texto branco opaco e avatar padrão azul quando não houver foto. Dê espaço e quebra a nomes longos.
## Conferência
Na raiz passaram npm run test (171/171), npm run typecheck, npm run icones:check, npm run lint, npm run fm:check e npm run build. Em backend/ passaram node --experimental-strip-types qa/navegador/{produto,treinos,navegacao}.mjs, um comando por cenário. A validação adicional em Chromium com comPainel conferiu oito rotas, o reagendamento, seleção do aluno, agenda, prescrição, convite, abas e nova assinatura. Os 14 casos de painéis temporários passaram incluindo foco e sobreposição, assim como as dez variantes públicas. O conteúdo legal e os links coincidiram na comparação por AST com a base. Os dois defeitos visuais acima impedem o fechamento. Os textos residuais do painel de marca no acesso público estão fora destes arquivos e serão tratados na revisão de acesso.
