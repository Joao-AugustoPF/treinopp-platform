# CORRIGIR
Versão 025/02/f805033ade4ca99d 026/02/cc46e24ce579ad71 027/02/d95e36f403c383e3
Reabrir 025 026

## Impedimentos

- I01 · 025 · C1 · Com 25 cadastros, abra /aluno/list/ e clique uma vez em Ir para a próxima página. A rede mostra page=1 seguida de page=0 sem outra ação e a tabela volta a 1–10 de 25. Na tentativa de ir à terceira página, page=2 também é seguida de page=0. O hook fornece rowCount=0 durante carregamento, e o DataGrid corrige a página. Preserve a última contagem durante a transição, limitada à mesma consulta, usuário, papel e academia. Não vaze linhas de outra consulta. Cobrir o estado transitório com teste. O ensaio no navegador deve alcançar 21–25, inclusive Nina Costa.
- I02 · 025 · C1/C3 · Na ficha em desktop a capa ficou sem altura, branca com avatar na parte inferior e sem nome legível. Em tela de celular o status da capa mostra ACTIVE. Use altura definida e contraste na capa, rótulo de status em português e legenda visível nos dados do detalhe. No celular o seletor de status na barra da tabela encolhe até mostrar só a primeira letra. Dê espaço ao campo e um rótulo legível. Não mude a estrutura visual original.
- I03 · 026 · C1 · No celular o seletor Duração na barra da tabela tem largura de uma letra. Corrija a largura e a disposição da barra em 390×844 mantendo os filtros funcionais. Ajuste os textos da duração para 1 mês e N meses na lista e assinatura. Os parênteses e o plural incorreto já aparecem na tela do aluno. Nos diálogos financeiros e no histórico use datas de exibição locais em português, preservando o formato de transporte e inputs HTML.

## Verificação já executada

- Cópia do backend com os dois ajustes compartilhados do coordenador. Instalação, geração, teste de cliente, gofmt, vet e testes Go. QA em PostgreSQL descartável com 17 migrações, 43 tabelas e todas as 103 operações. Transferência de dispositivo, caixa de avisos, cancelamentos e recibo da fila com transporte de teste passaram.
- No painel isolado com Keycloak e API do lote 008, o aluno foi cadastrado, filtrado, editado preservando o formulário ao focar, convidado, inativado e reativado. Planos criados e editados com valores em centavos, geração em lote, assinatura, geração por competência, checkout sem vendedor com retorno 503, baixa e estorno justificado funcionaram. Inspeções em desktop e celular. O ensaio deve ser repetido na composição corrigida. Não houve publicação nem pagamentos reais.
