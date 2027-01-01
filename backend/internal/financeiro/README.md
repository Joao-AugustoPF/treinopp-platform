# Financeiro

Todas as rotas exigem vínculo ativo na academia. Admin altera planos e estorna baixas manuais. Admin e recepção gerenciam assinaturas, cobranças e baixas.

- Planos aceitam nome, valorCentavos, duracaoMeses, condicoes e ativo. A listagem aceita q, ativo e paginação. DELETE desativa o plano.
- A assinatura fixa nome, valor, duração e condições. Seu fim é civil e inclusivo. O cancelamento impede novas competências a partir do mês seguinte no fuso da academia e preserva cobranças emitidas.
- A listagem por aluno permite acesso ao titular e à equipe financeira. O campo ativa considera o dia civil da academia e a data efetiva do cancelamento.
- A geração individual e `POST /mensalidades/gerar` recebem competencia no formato YYYY-MM. A geração em lote informa quantas cobranças foram criadas. Uma competência por aluno é única.
- A baixa manual aceita pix ou dinheiro e motivo opcional. O histórico registra autores, instantes e motivos. Os autores e o motivo da baixa ficam visíveis apenas à equipe financeira.
- Pagamentos online têm origem e referência externas próprias. A API de estorno manual não estorna pagamentos online. O módulo de Mercado Pago cuida da comunicação com o gateway.

## Matrículas

No painel, abra **Alunos → Gerenciar** ou a aba **Matrícula e mensalidades** da ficha. Em **Planos → Regras de matrícula**, o administrador define as operações disponíveis, os limites de congelamento e de pausas, a volta antecipada, a exigência de motivo ou pagamento em dia e o acesso da recepção. As regras são da unidade. A reativação independe de pagamentos em atraso.

Na aba **App do aluno**, a opção `acessoAluno` controla treinos e novas reservas por espaço. Clientes anteriores que omitirem esse campo ao salvar preservam a escolha atual.

- `em_dia` é o padrão. Exige matrícula vigente, emissão das parcelas previstas até hoje e ausência de mensalidades vencidas sem baixa. O vencimento é inclusivo no fuso da academia. Uma baixa estornada volta a deixar a parcela em aberto.
- `matricula` exige matrícula vigente e dispensa a verificação de parcelas.
- `vinculo` aceita aluno ativo mesmo sem matrícula. Pausas, transferências sem nova matrícula e bloqueios do aluno continuam valendo em todos os modos.

A listagem de assinaturas informa `acesso` e `pagamentoOnline`. O servidor verifica novamente a permissão ao executar as operações. A conta, os treinos concluídos, a consulta financeira e os cancelamentos continuam disponíveis com vínculo ativo. O treinador responsável registra medidas e avaliações físicas pelo painel. O aluno só pode consultá-las.

- **Trancar** suspende acesso e novas cobranças até a volta manual, sem estender a vigência. A reativação descarta os vencimentos do intervalo suspenso.
- **Congelar** desloca os vencimentos futuros ainda não emitidos e o fim do contrato pelos dias de pausa. O retorno ocorre no início do dia escolhido no fuso da academia. Ao antecipar, só contam os dias efetivamente parados.
- **Transferir** move o período restante e o preço contratado. As parcelas já emitidas continuam na origem. Aceita outro aluno ativo da mesma academia ou o mesmo aluno ativo em outra unidade com plano de destino ativo. A segunda opção exige permissão das duas academias e o mesmo operador administrador em ambas. Nenhuma ficha é copiada.
- **Trocar plano** aplica o preço e, por padrão, a duração do novo plano a partir de hoje. A unidade pode manter o fim e o calendário originais. Não há rateio nem segunda cobrança para uma competência emitida.

Uma autorização recorrente em aberto precisa ser interrompida antes dessas operações. Durante a pausa, novas reservas, promoções da fila, presenças e registros de séries ficam bloqueados. Reservas já feitas e o login do aluno são preservados.

A migração `046_matriculas` cria as regras e o histórico. Em `/v1/academias/{id}/assinaturas/{assinaturaId}/movimentos`, use `POST /previsao` para revisar o efeito e `POST` com o mesmo pedido e a revisão recebida para confirmar. O reenvio da mesma confirmação devolve o evento original. O campo opcional `proximoVencimento` indica a próxima parcela prevista ainda não emitida. A lista de mensalidades mostra as que já foram emitidas.

Em `backend/`, execute `go test -count=1 ./internal/financeiro` e `go vet ./internal/financeiro`. A integração do lote verifica o PostgreSQL e as disputas concorrentes.

Para integrar, rode `node qa/testar.mjs` em `backend/`. Após o build do painel, rode `node --experimental-strip-types qa/navegador/matriculas.mjs` no mesmo diretório com o Chromium de QA. Os dois ensaios usam bancos descartáveis.
