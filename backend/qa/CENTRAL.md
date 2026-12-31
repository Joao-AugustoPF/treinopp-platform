# Central do personal e da academia

Acesse `/central/` no menu Operação ou em Atalhos na dashboard. O painel usa o espaço e o papel selecionados. Os tipos do contrato também são distribuídos ao app Expo. As novas telas ficam no painel web.

## Operação

- **Alunos** mostra os alunos do espaço para o administrador e os alunos atribuídos para o treinador ativo. O último contato define o retorno. Uma nova anotação sem data encerra o lembrete na central. O alerta de 14 dias usa a última série ou presença, com o cadastro como referência inicial. Os filtros de inatividade e falta de treino consideram alunos ativos. A barra acompanha as séries do treino aberto mais recente. É possível atribuir um modelo, abrir a ficha e a triagem, ver a evolução, o acompanhamento e as conversas do aluno.
- **Agenda** mostra os próximos 30 dias. Em Aulas ou na agenda vazia, o administrador pode criar uma série semanal de 2 a 52 ocorrências pelo formulário. Uma colisão desfaz toda a criação. O cancelamento em série mantém ocorrências iniciadas. Na lotação, o detalhe permite entrar e sair da fila. Cancelar reserva ou ampliar a capacidade promove o primeiro elegível segundo o limite de reservas. A recepção continua usando Aulas.
- **Evolução** compara dois registros do mesmo tipo. Só medidas com o mesmo tipo e unidade geram variação. A migração 044 preserva a ficha concluída e consentida disponível na atualização. O gatilho guarda as conclusões seguintes, sem conversas ou tokens. Versões sobrescritas antes da atualização não podem ser recuperadas. A API autoriza o próprio aluno, o administrador e o treinador responsável.

## Gestão pelo administrador

- **Loja** opera em centavos. Uma venda registra um produto, quantidade, preço no ato, vendedor e treinador opcional. Ajustes precisam de motivo. O estorno recompõe o saldo uma vez. O registro interno não dispara pagamentos ou notas e não altera os cálculos da tela Caixa.
- **Comissões** usa o percentual vigente ao atribuir cada comissão a uma venda ou mensalidade paga. O vendedor precisa de vínculo ativo de administrador ou recepção. O treinador pode ter cadastro sem login. Os valores arredondam ao centavo e o total não pode exceder a origem. O período segue a data da venda ou do recebimento. Estornar a origem muda o estado das comissões mesmo após um acerto registrado. Nenhum repasse é feito pelo sistema.
- **Redes** salva uma seleção pessoal de 2 a 100 academias, incluindo a de origem. A cada consulta o gestor precisa administrar todas elas. A perda de acesso bloqueia o consolidado até a edição da seleção. Excluir o grupo mantém as unidades. Espaços de personal ficam fora de redes.
- **Auditoria** registra ações autenticadas bem-sucedidas de escrita nas rotas da unidade na API e no serviço de mensagens, a partir da atualização. Mostra horário local, usuário, papel do vínculo, operação e identificador quando disponível. Não copia conteúdo, parâmetros livres ou versões anteriores. Repetições bem-sucedidas podem gerar mais de um evento. Jobs, webhooks externos e SQL direto ficam fora. A gravação é separada da transação da operação. Uma falha é sinalizada por `falha_auditoria_equipe`, sem repetir a operação do usuário.

## Indicadores mensais

| Indicador | Cálculo no fuso de cada unidade |
| --- | --- |
| Faturamento | Mensalidades recebidas e produtos vendidos menos estornos ocorridos no mês. Despesas e comissões ficam fora. |
| Retenção | Alunos com assinatura na véspera do mês que também têm assinatura no último dia ou hoje, divididos pela base inicial. Inclui renovações. |
| Evasão | Alunos da mesma base que saíram, divididos pela base inicial. |
| Inadimplência | Mensalidades vencidas no mês e abertas no corte sobre as vencidas no mês. Inclui valor em atraso. O dia de hoje ainda não venceu. |
| Ocupação | Reservas ativas sobre vagas de aulas do mês, inclusive futuras, excluindo canceladas. Não equivale à presença. |

O consolidado divide as somas dos numeradores e das bases. Uma pessoa inscrita em duas academias conta em ambas. Sem base, a taxa aparece como traço. Um pagamento posterior ao fim do mês não quita retroativamente aquele atraso.

## Verificação local

- As migrações 042 a 045 devem ser aplicadas em ordem antes de iniciar os novos binários. Em desenvolvimento, `backend/dev/api.mjs` já roda o migrador no modo de API.
- Em `backend/`, use `node ci/verificar.mjs rapido` e `node qa/testar.mjs`. O segundo utiliza PostgreSQL descartável e simuladores. Os cenários `agenda-central`, `central`, `historico` e `loja` cobrem as novas operações e isolamento.
- Na raiz execute `npm test`, `npm run typecheck`, `npm run lint`, `npm run fm:check`, `npm run icones:check` e `npm run build`.
- Com o painel compilado, em `backend/` execute `node --experimental-strip-types qa/navegador/central.mjs` com Chromium disponível em `CHROMIUM_PATH`. A variável opcional `TREINOPP_CAPTURAS_QA` aponta para uma pasta existente. O ensaio abre um painel isolado, verifica 1440, 390 e 360 px e só cria registros fictícios no banco de QA.
