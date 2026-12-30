# INTEGRADA
Versão 071/03/8fbde160e48e0ed6 072/05/22de0f7397bd97bc 073/05/2fce27bac889400b

## Aceite da terceira integração

Na raiz, npm run test passou 155/155, npm run typecheck, npm run build (30 páginas geradas), npm run lint, npm run fm:check e npm run icones:check (69 ícones) passaram. Conferi os mesmos arquivos com node .agents/fluxo.mjs integrar antes e depois. HTTP 200 em 127.0.0.1 na porta 8082 nas rotas / e /aula/list/ e no healthz dos serviços nas portas 18980 e 18985.

## Navegador
Executei em backend/ o roteiro node --experimental-strip-types qa/navegador/navegacao.mjs producao 1 e dois cenários adicionais via node --experimental-strip-types --input-type=module com comPainel de qa/navegador/contexto.mjs. Chromium com Next de produção, API Go e PostgreSQL em instâncias locais descartáveis. As 32 migrações passaram na preparação de cada instância. Nenhuma operação de escrita no banco do usuário. Os dados mostrados nas capturas são dos cenários de teste.

- I01 e I05 resolvidos. No desktop de 1440, datas de 190 px em lugar de 95, quatro campos com altura de 56 px e alinhamento no mesmo eixo. Datas completas sem corte em 320, 390, 600, 768, 1024, 1280 e 1440. Cabeçalho de Dom a Sáb no calendário. Comprovei exclusão parcial sem consulta inválida, edição de 21/01/2027 para 21/01/2028 preservando dia e mês, aviso de 31 dias, escolha no calendário com conversão correta de início do dia, busca combinada com treinador, tipo e status e limpeza sem termo antigo.
- I02 e I04 resolvidos. Na janela de 320 px o grupo de status tem 254 px disponíveis para 254 usados e o rótulo de capacidade tem largura de 104 px para 104 usados, sem corte. Medições também em 390, 600, 768 e 1440. Ações visíveis. Teclado, nome acessível da janela, Escape, cancelar, obrigatório, capacidade negativa, intervalo invertido e exclusão parcial, seleção de status, criação e edição passaram. Resposta 409 simulada preservou dados, nova tentativa POST 201 e edição PUT 200 confirmadas na API por GET, duração de 90 minutos e instantes corretos. Calendário e horário em pt-BR, inclusive com emulação de toque e navegador em Asia/Tokyo para academia America/Sao_Paulo.
- I03 resolvido. Alinhamento dos totais medido no navegador, modo escuro e lateral recolhida conferidos. Horários com ocupação e total compartilhando uma consulta, 6 aulas no total e as 5 primeiras listadas. Caixa do mês real da academia de teste com recebimentos, despesa e estorno e saldo em reais. Verificados vazio, falha simulada 403 e recuperação do caixa sem perder agenda, destinos de navegação, volta interna após criação atualizando a agenda para 7, troca entre academias, consultas de administrador, recepção, treinador e aluno. Só a administração consultou caixa e acompanhamento na dashboard.

## Limites

Modelos Minimal.cc disponíveis no Git local e componentes atuais do tema, sem baixar ApexCharts ou ativos. Os gráficos usam as barras originais do Minimal adaptadas. O teste em telas menores usou emulação do Chromium. A grade de dados existente mantém sua rolagem horizontal interna. Sem commit ou publicação.
