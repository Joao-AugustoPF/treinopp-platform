# TreinOPP · Operação para academias e personal trainers

Uma pessoa pode administrar uma academia, trabalhar como personal e ser aluna de outro espaço. Escolha o vínculo correto antes de configurar um número, receber pagamentos ou prescrever um treino. A API usa `academias/{id}` para os dois tipos de espaço.

## Primeiro acesso

1. Em **Criar espaço**, selecione academia ou personal trainer. Para personal, informe o e-mail profissional. O titular ganha acesso de gestão e um cadastro de treinador. Confira o responsável sugerido ao cadastrar cada aluno.
2. Cadastre o aluno, o plano e a assinatura. Compartilhe o convite pelo canal autorizado. O aluno aceita em **Meus espaços** no aplicativo.
3. Em **Acompanhamento**, filtre pelos dias sem atividade. A contagem usa a última presença ou série registrada e começa no cadastro para quem nunca treinou. Abra o histórico para anotar o contato e programar o próximo retorno. A lista de alunos também dá acesso à ficha individual.
4. Em **Financeiro**, confira os totais mensais e registre as despesas. Vincule a conta Mercado Pago do próprio espaço. Configure a emissão fiscal antes de receber pagamentos dos planos elegíveis.
5. Em **Atendimento**, conecte o número, confira a equipe e configure a distribuição. As automações começam pausadas. Em **Inteligência artificial**, escolha o provedor se for usar sugestões de respostas ou treinos.

## Processos locais

Com o [ambiente local](dev/README.md) ativo, na raiz do projeto use terminais separados. Aguarde as migrações da API antes de iniciar mensagens.

| Comando | Função | Endereço local |
| --- | --- | --- |
| `node backend/dev/api.mjs` | API, migrações, recorrência, prescrição e fila fiscal | `127.0.0.1:18980` |
| `node backend/dev/api.mjs mensagens` | Atendimento e execução das automações | `127.0.0.1:18985` |
| `npm run dev` | Painel Next.js | `127.0.0.1:8082` |

Os processos Go compartilham PostgreSQL, emissor OIDC e configurações de IA. Os scripts locais separam as variáveis de pagamentos, fiscal e mensagens. Ao iniciar os binários diretamente configure `MENSAGENS_ORIGEM` na API, por exemplo `http://127.0.0.1:8081` na mesma máquina. Exemplos de endereços de loopback são para desenvolvimento.

O [encaminhador da API](cmd/api/mensagens.go) preserva os webhooks públicos e encaminha a caixa privada ao [serviço de mensagens](cmd/mensagens). O serviço verifica o token e o vínculo do atendente. Preserve query, cabeçalhos e corpo original dos webhooks. Proteja as chaves de cifragem e a conexão com o serviço. Mantenha credenciais, QR, mensagens, documentos e URLs de autorização fora dos logs e do Git. As variáveis de porta `_QA_PORT` são exclusivas do ensaio.

## Conexão do número

A configuração é por espaço. Só o administrador conecta e desconecta. Há um canal ativo por vez. Para trocar, desconecte o anterior. Se o logout remoto falhar, confira a sessão no provedor e no aparelho. As conversas permanecem vinculadas ao canal de origem.

### Evolution

É a primeira opção quando disponível. A sessão vinculada ao dispositivo usa `WHATSAPP-BAILEYS`. No processo de mensagens, defina as seguintes variáveis.

| Variável | Valor esperado |
| --- | --- |
| `EVOLUTION_URL` | Origem do servidor da Evolution. HTTP somente em loopback. |
| `EVOLUTION_API_KEY` | Credencial dessa instalação |
| `EVOLUTION_WEBHOOK_ORIGIN` | Origem HTTPS pública da API, acessível pelo servidor da Evolution |
| `EVOLUTION_WEBHOOK_SECRET` | Segredo aleatório próprio, com pelo menos 32 caracteres, sem espaços |

Solicite o pareamento, leia o QR com o aparelho e confira o número confirmado. Se houver perda de conexão durante o pareamento, consulte o estado antes de repetir. O serviço configura a URL `/whatsapp/evolution/webhook/{id}` e o cabeçalho de autenticação por instância. Grupos, status, ecos do próprio número e contatos sem telefone identificável ficam fora da caixa.

### WhatsApp oficial pela Cloud API

Configure no serviço de mensagens `WA_APP_SECRET`, `WA_VERIFY_TOKEN` e `WA_TOKEN_KEY`. A última variável é a chave de 32 bytes aleatórios em base64 usada para cifrar tokens. Mantenha a mesma chave nas reinicializações. O adaptador usa `WA_GRAPH_VERSION` com padrão `v26.0`. Configure o webhook HTTPS da aplicação da Meta em `/whatsapp/webhook` na API. O desafio usa o valor de verificação e o servidor confere a assinatura do POST.

Na configuração do painel selecione a alternativa oficial. Informe o ID da conta WhatsApp Business, o ID do número e o token autorizado. O servidor confere o vínculo entre conta e número. O texto livre exige uma mensagem recebida nas últimas 24 horas. As automações usam modelos aprovados do canal.

## Atendimento compartilhado

Cada pessoa sinaliza a própria disponibilidade. O gestor configura a distribuição e cadastra respostas rápidas que a equipe pode inserir e editar. Acompanhe a fila, assuma um atendimento, transfira, encerre ou reabra conforme seu papel. Em caso de conflito, atualize a conversa antes de tentar novamente.

- **Manual** é o padrão para academias. Conversas novas ficam na fila. Quando o aluno volta a escrever, o responsável escolhido é preservado se continuar disponível e habilitado. Reabrir pela ação da equipe devolve à fila.
- **Menor carga** escolhe quem tem menos conversas abertas. Um empate favorece quem está há mais tempo sem receber uma atribuição.
- **Treinador responsável** é o padrão do personal. Se o responsável estiver indisponível, o serviço considera a carga dos demais atendentes habilitados. Sem ninguém apto, a conversa fica na fila.
- O treinador sem papel de gestão só vê as conversas atribuídas a ele. O histórico é separado por espaço, canal e aluno identificado. Uma mudança de titular do telefone bloqueia o envio pela conversa antiga e a nova interação inicia uma conversa separada.

### Consentimento e mensagens programadas

Registre a autorização para o telefone atual do aluno, com origem e referência do comprovante. A regra usa o fuso do espaço. Quem responder `SAIR` ou `PARAR` bloqueia o contato mesmo após troca de provedor. Só uma nova autorização explícita libera o número. Telefones ambíguos e cadastros inativos ficam de fora. Pagamentos já confirmados excluem lembretes daquela mensalidade.

| Regra | Janela de envio | Campos do texto Evolution e ordem dos parâmetros Cloud |
| --- | --- | --- |
| Inatividade | A partir dos dias sem presença ou série, uma vez até a próxima atividade | `{nome}` e `{dias}` do limite |
| Vencimento | Do início da antecedência até o dia do vencimento | `{nome}` e `{vencimento}` em AAAA-MM-DD |
| Atraso | A partir dos dias de atraso configurados | `{nome}` e `{vencimento}` em AAAA-MM-DD |

Cada regra financeira vale uma vez por contato e competência. Para Cloud, informe nome e idioma do modelo aprovado. Ao abrir a confirmação da rodada manual, o painel consulta a quantidade de novas mensagens elegíveis por regra, sem disparos nem reservas. Ao confirmar, a rotina recalcula os critérios e processa até 25 itens, incluindo os já enfileirados. O número de envios pode diferir da prévia. A confirmação pode enviar mensagens reais. Verifique o histórico de envios após uma alteração de configuração. Uma operação com resultado incerto exige conferência junto ao provedor e não tem reenvio automático. Os disparos usam o texto salvo pelo gestor, sem geração por IA.

## Agentes de IA, ChatGPT e Claude

Em **Comunicação → Agentes de IA → Configurar assistente**, o proprietário escolhe ChatGPT ou Claude, o tom, as instruções da academia e em quais funções a equipe pode usar a IA. A configuração começa desligada. A recepção e os treinadores podem usar o chat interno se autorizado. O perfil de aluno não tem acesso. Configure o mesmo ambiente nos processos da API e de mensagens.

- **Credencial da academia**. Defina `IA_CHAVE` com 32 bytes aleatórios em base64, exclusivos para IA. Guarde a chave separadamente do banco e compartilhe-a entre as réplicas. Na execução por `node backend/dev/api.mjs` os dois processos usam o arquivo persistente `.treinopp/ia-dev.key` do perfil local quando a variável não existe. No painel, informe o identificador de um modelo de texto da sua conta e sua chave de API. A gravação protege modelo e chave por academia e provedor. A tela mostra o modelo e a origem da configuração, sem retornar a chave. Para validar o acesso ao provedor, faça uma pergunta sem dados pessoais. O teste pode consumir saldo. Ao remover a credencial pelo painel, as três funções são desativadas. A remoção não revoga a chave no provedor.
- **Credencial do servidor**. Opcionalmente configure `OPENAI_API_KEY` e `OPENAI_MODEL` ou `ANTHROPIC_API_KEY` e `ANTHROPIC_MODEL`. A credencial própria da academia tem prioridade. Se estiver ilegível, restaure a chave original do cofre. Não há troca automática de pagador em caso de erro.
- **Chat da equipe**. Em **Chat geral**, escolha um agente para incluir seu método, suas instruções e suas fontes na conversa. Você pode ajustar as fontes para o chat sem mudar o perfil salvo. No chat geral, cada seleção vale por um pedido. Com um agente, ela continua até trocar de agente ou conversa. A resposta mostra os itens consultados. Até seis trocas anteriores, limitadas por tamanho, acompanham o pedido atual. As conversas ficam na memória do painel, até 12 por vez, e são descartadas ao sair da tela. O proprietário pode revisar e salvar uma resposta rápida em Atendimento. Essa ação não envia WhatsApp. O proprietário e a recepção também podem usar **Preparar aviso**, conferir o texto, informar um título e revisar o público. Somente a confirmação final cria o comunicado interno. Evite dados pessoais ou sigilosos mesmo com a filtragem parcial. As instruções são compartilhadas pela equipe e enviadas ao provedor com os pedidos de chat e atendimento.

- `IA_LIMITE_DIARIO` limita o total de gerações do espaço por dia UTC. O padrão é 100 e o intervalo vai de 1 a 100000.
- `IA_RESPOSTAS_PILOTO` recebe IDs de espaços separados por vírgula. `IA_RESPOSTAS_PERCENTUAL` recebe um inteiro de 0 a 100 e começa em zero. A escolha percentual é estável por espaço. Participar do piloto libera a escolha pelo gestor. Somente o script de desenvolvimento, na ausência das duas variáveis, permite a escolha em todos os espaços locais.
- **Respostas** usam a última entrada de texto e um contexto de até seis mensagens. O serviço filtra nomes cadastrados, identificadores e assuntos sensíveis. A filtragem de texto livre é parcial. Evite pedir sugestões para mensagens com conteúdo pessoal, clínico ou de cobrança. No modo sob demanda, clique em **Sugerir com IA**. Com **Ao abrir uma conversa**, a última entrada de texto pode gerar um rascunho para o atendente responsável, se o editor estiver vazio. Uma mesma mensagem não dispara duas sugestões automáticas durante a permanência na caixa. Recarregar ou sair da tela reinicia essa proteção. Confira a mensagem de origem, insira o rascunho, edite e envie explicitamente.
- **Treinos** usam nível, objetivo, frequência semanal e orientações predefinidas. A seleção pode ser restrita a exercícios MoveKit. A API envia até 18 candidatos e aceita até seis exercícios diferentes, com carga inicial zero. Revise séries, repetições, descanso e instruções. Aplicar a prévia preenche o formulário. Salvar e atribuir o treino são ações separadas.

### Conhecimento e atendimento do personal

Em **Agentes de IA → Biblioteca**, cada pessoa mantém até 64 materiais por espaço. Revise o texto antes de salvar. O painel extrai o texto de PDF, DOCX, TXT e MD no navegador e guarda até 32 mil caracteres por material. Para um MP4 de até 50 MiB, informe a descrição ou importe legendas em VTT, SRT ou TXT. A pesquisa usa o texto fornecido. Arquivos digitalizados exigem texto legível. Não há OCR nem transcrição automática.

1. Inclua **Minha biblioteca** nas fontes do agente. O chat e o quadro encontram até oito trechos por pedido. Marque **Liberar para atendimento pelo WhatsApp** somente nos materiais que podem ser usados com alunos e visitantes.
2. Conecte o canal em **Atendimento → Configuração**. Abra **Agentes de IA → WhatsApp → Meu atendimento**. O atendimento começa desligado e atua somente nas conversas atribuídas ao operador. Escolha o agente com cuidado, pois as instruções e o conhecimento do perfil também orientam o rascunho. Ao editar o perfil, revise e reative o atendimento.
3. Escolha por função **Só humano**, **Com aprovação** ou **Automático**. A recepção usa fontes liberadas e respostas cadastradas. Uma pergunta frequente idêntica após normalização pode receber a resposta aprovada. O texto livre gerado sempre passa pela fila de revisão. Requer provedor configurado, sugestões habilitadas e liberação do espaço em `IA_RESPOSTAS_PILOTO` ou `IA_RESPOSTAS_PERCENTUAL` na API e nas mensagens. A retenção exige uma pessoa.
4. Ao aceitar o convite após consultar os planos, o contato recebe até três horários. Só `CONFIRMAR 1`, `CONFIRMAR 2` ou `CONFIRMAR 3` logo após a oferta, em até 30 minutos, permite reservar. A equipe confere a agenda se a confirmação falhar. Uma visita ocupa a agenda sem criar matrícula. Alunos cadastrados podem marcar e remarcar avaliações.
5. Em um treino atribuído, **Definir duração** aprova a ficha completa para pedidos como “só tenho 30 minutos”. Uma edição exige nova aprovação. O assistente não troca exercícios ou cargas. O envio de vídeo usa um link de cinco minutos com a origem HTTPS de `TREINOPP_API_URL` no processo de mensagens.
6. Para consultar dados individuais, o telefone precisa estar autorizado e o profissional precisa ter acesso ao aluno. A memória opcional guarda turno e último retorno sobre a dificuldade. O aluno pode enviar `ESQUECER PREFERÊNCIAS`. Revogar o consentimento, enviar `SAIR` ou `PARAR` também remove essas preferências.
7. Em **Hoje**, consulte prioridades e encaminhamentos para triagem. **Analisar no chat** prepara uma nova conversa só com os totais permitidos. Sinais reconhecidos de dor vão para revisão humana. A detecção por texto é parcial. A triagem e o mapa corporal continuam no fluxo próprio, com consentimento. Não inclua dados clínicos em materiais ou instruções.

A rotina de respostas consulta a fila a cada três segundos. A cada cinco minutos, o serviço avalia lembretes de avaliação, ausência e retorno após treino, entre 8h e 20h no fuso do espaço. Em uma conversa autorizada com entrada nas últimas 24 horas, prepara no máximo um contato proativo por 24 horas. Fora dessa janela, use o resumo e as automações próprias do canal. Se a entrega for incerta, consulte a conversa antes de repetir.

### Área de trabalho dos agentes

O painel oferece Recepção, Agenda e Comunicação. Administradores e treinadores também têm o **Personal**. Em **Novo agente**, defina o papel e as instruções. Em **Meu conhecimento**, registre métodos, regras e respostas frequentes em até 2.000 caracteres. O texto é enviado ao provedor quando você usa esse agente. Não inclua dados pessoais, informações clínicas nem segredos. Cada agente pessoal e tarefa pertence a um usuário dentro de uma academia. Compartilhar a cota do modelo não compartilha o conteúdo do quadro. O administrador configura o modelo em uso e autoriza as execuções pela opção **Chat da equipe**.

Use **Ver prévia** para consultar os dados do espaço sem chamar o provedor nem usar a cota. O servidor confere as permissões novamente ao gerar o texto.

- A equipe pode consultar planos ativos, próximas aulas, locais das aulas agendadas e especialidades da equipe ativa.
- Administradores e treinadores também consultam exercícios, equipamentos e modelos disponíveis. Presenças e treinos são totais dos últimos 30 dias. O treinador vê apenas os totais de seus alunos. O administrador vê os totais do espaço.
- Apenas o administrador pode anexar produtos com saldo em estoque.

Cada fonte traz até oito itens. Os catálogos priorizam os termos do pedido. Entre exercícios empatados, a seleção intercala grupos musculares e prioriza o que já aparece nos modelos ativos. Cada modelo informa tipo, frequência, quantidade de exercícios e até três movimentos de exemplo. As aulas seguem a ordem dos horários. O tamanho do pedido pode reduzir as listas e o histórico. Cada resposta ou entrega mostra os itens de fato enviados. A seleção e o texto do agente são copiados para a tarefa. Os dados do espaço são consultados novamente em cada execução.

1. Selecione um agente, escolha uma sugestão ou abra **Nova tarefa**. Edite o título e o pedido. É possível salvar sem chamar o modelo.
2. Execute a tarefa ou arraste-a para **Em execução** e confirme. O servidor busca os dados das fontes selecionadas na execução, verifica o acesso e reserva uma chamada do limite diário. A requisição pode ter custo mesmo se o provedor falhar. Você pode retirar da fila antes da reserva.
3. A tarefa vai para **Para revisar** quando o texto fica pronto. Confira os dados e peça ajustes ou edite manualmente. A lista mantém as três entregas mais recentes. Concluir registra a revisão. Nenhum envio ou publicação é automático.
4. Abra uma entrega concluída para usar no chat, repassar a outro agente ou, com a permissão adequada, abrir o formulário de comunicado ou resposta rápida. Uma nova tarefa exige uma nova confirmação de execução. Também é possível delegar o texto de uma conversa pelo botão **Delegar a um agente**.
5. O quadro persiste no PostgreSQL e continua processando com o navegador fechado enquanto a API e as rotinas estiverem ativas. Arquivar retira a tarefa do quadro e conserva o registro. O chat avulso é temporário. Evite dados pessoais no quadro e no chat.

A rotina de agentes consulta a fila a cada três segundos após o lote anterior. Cada instância reserva até três tarefas por rodada, uma por vez. Uma geração interrompida por mais de três minutos exige nova ação do usuário para evitar uma segunda chamada inesperada. O modo de ensaio com rotinas pausadas permite executar uma rodada contra simuladores.

## Cobrança e conciliação

Cada espaço conecta a conta do próprio vendedor por OAuth. Consulte o [guia do Mercado Pago](internal/mercadopago/README.md). Antes de ativar, separe contas e credenciais de teste das de produção.

No painel abra a ficha do aluno e **Mensalidades**. No app, o aluno abre **Mensalidades** e **Pagamento automático**. A autorização ocorre no Mercado Pago. Ao voltar, consulte a situação. O retorno do navegador não confirma o pagamento. O servidor verifica vendedor, competência e valores. Interromper o débito mantém o plano e as mensalidades em aberto. Confira parcelas em conciliação antes de tentar outra cobrança. A recorrência impede baixa manual e checkout avulso para as competências cobertas.

## NFS-e direta na SEFIN Nacional

### Cadastro pelo painel

Em **Financeiro → Fiscal → Configurar emissor**, o administrador informa os dados do prestador, a tributação, a série e a numeração da DPS. Na última etapa, selecione o certificado A1 do titular em `.pfx` ou `.p12` de até 512 KiB e informe a senha. O documento precisa constar no sufixo do nome comum, depois de `:`, ou no número de série do titular quando não há sufixo. O servidor confere a correspondência da chave RSA de pelo menos 2048 bits, a validade e a cadeia para autenticação de cliente. A autorização da SEFIN ainda precisa ser confirmada em homologação.

O cadastro é exclusivo da academia selecionada e não ativa a emissão. A senha e o pacote original não são persistidos. A API grava o perfil, a cadeia e a chave privada cifrados em `fiscal_emissores_a1`. O vínculo com o espaço faz parte da autenticação dos dados cifrados. Para renovar, desative a emissão, atualize o cadastro e confira novamente os planos. Respeite a série e o documento das notas em andamento.

- `NFSE_CHAVE` deve conter 32 bytes aleatórios codificados em base64, exclusivos para esta finalidade e iguais entre réplicas. Mantenha a chave fora do banco, do repositório e do painel. Faça backup separado. Uma chave perdida impede a recuperação do cadastro. Em desenvolvimento, `node backend/dev/api.mjs` usa uma chave persistente no perfil local do usuário em `.treinopp/nfse-dev.key` quando a variável não existe. No Windows, o diretório fica em `%LOCALAPPDATA%`. A execução direta do binário sem chave não habilita envio pelo painel.
- Por padrão a cadeia é conferida pelas raízes do sistema. Para limitar as raízes aceitas ou usar uma cadeia ausente no servidor, defina `NFSE_RAIZES` como o caminho de um arquivo PEM de raízes de confiança gerenciado pelo operador. As intermediárias devem vir no arquivo do titular. Use HTTPS fora do loopback e desative o registro de corpos de requisição no proxy.
- Sem chave válida, o painel informa que o envio está indisponível ou que o cadastro existente está bloqueado. Restaure a chave original antes de atualizar o cadastro. Não envie certificados, senhas nem chaves por chat ou suporte.

### Liberação de produção pelo painel

O destino padrão é homologação. Depois da homologação, confira o perfil com o responsável fiscal, conclua as pendências e desative a emissão. O operador pode informar em `NFSE_A1_PRODUCAO` os IDs de academias autorizadas separados por vírgula e reiniciar a API. A lista vazia não autoriza nenhuma academia. Incluir o ID preserva o ambiente do A1 já importado. Antes de ativar os planos, o proprietário precisa importar de novo o certificado, confirmar a produção explicitamente e conferir o ambiente apresentado. Revogar a liberação bloqueia o uso do A1 de produção. Para recuperar o perfil, restaure a autorização. Não teste em produção.

### Perfil do servidor

A API lê `NFSE_EMISSORES` na inicialização. Aponte para um arquivo JSON privado fora do repositório, com uma lista de objetos, um por espaço. Esse perfil tem prioridade sobre o cadastro do painel e impede a substituição por ele. Para passar de testes para produção, conclua as notas pendentes, desative a emissão, confira o perfil com o responsável fiscal, configure o ambiente e o par PEM, reinicie a API e selecione os planos novamente. Uma configuração de servidor inválida impede o início do serviço.

| Campos de cada objeto | Valor esperado no [adaptador](internal/nacional/perfil.go) |
| --- | --- |
| `academiaId`, `ambiente`, `layout` | Identificador inteiro do espaço, `homologacao` ou `producao` e layout `1.01` ou `NT009` |
| `documento`, `nome`, `inscricaoMunicipal` | CPF ou CNPJ do prestador sem pontuação, nome e inscrição se aplicável |
| `municipio`, `cep`, `logradouro`, `numero`, `bairro` | Município com sete dígitos, CEP de oito e endereço em strings |
| `serie`, `primeiroNumero` | Série de até cinco dígitos como string e primeiro número livre como inteiro positivo. Use série exclusiva por prestador e ambiente |
| `certificado`, `chave` | Caminhos locais de certificado e chave RSA correspondente em PEM. Restrinja leitura à identidade da API |
| `opSimpNac`, `regEspTrib`, `cTribNac`, `cTribMun`, `cNBS` | Enquadramento e códigos do serviço em strings. Os campos municipal e NBS podem ser omitidos pelo adaptador |
| `aliquotaCentesimos`, `retido` | Inteiro em centésimos de ponto percentual e booleano. Confira o tratamento do ISS antes da ativação |
| `ibsCbs` | Quando aplicável, objeto com strings `indFinal`, `cIndOp`, `indDest`, `CST` e `cClassTrib`. O adaptador trata o próprio tomador como destinatário |

O fluxo usa nome e CPF do aluno como tomador e o dia da emissão no fuso do espaço como competência da DPS. A competência financeira permanece no histórico da mensalidade. Verifique em homologação o layout aceito e o tratamento do prestador e do tomador.

Em **Financeiro → Fiscal**, selecione os planos elegíveis. A ativação abrange novos pagamentos confirmados desses planos ativos, inclusive baixas manuais. Desativar a emissão impede novos itens na fila. Pagamentos já enfileirados continuam vinculados ao emissor original. Uma mudança de série, documento ou ambiente exige reativação. Para tratar os itens antigos, restaure o perfil que os originou.

| Situação | Ação |
| --- | --- |
| Pendente ou em envio | Aguardar a rotina. Uma reserva vencida pode ser retomada |
| Dados pendentes | Corrigir o cadastro do tomador ou o perfil antes de reprocessar |
| Incerta | Consultar pelo mesmo identificador de DPS. Após confirmar ausência, a rotina pode reenviar a mesma declaração assinada, com limite de oito tentativas automáticas |
| Rejeitada | Corrigir a causa e retomar manualmente. A API consulta antes de refazer a declaração com o mesmo número |
| Emitida | Conferir a chave. Estorno posterior requer revisão fiscal |
| Bloqueada | O pagamento foi estornado antes da emissão |

Em cada nota emitida, **Baixar XML** obtém o documento autorizado, distinto da declaração enviada. A API verifica a chave, a DPS e o ambiente. Se o XML ainda não estiver salvo, a API consulta a chave com o perfil do prestador no ambiente original e guarda o resultado validado. O download não reemite a nota. O acesso é exclusivo do proprietário do espaço.

A declaração assinada e a nota autorizada contêm dados pessoais. Restrinja o acesso ao histórico e às cópias de segurança. O cancelamento fiscal após estorno exige revisão humana. Acompanhe os itens com aviso de revisão, inclusive os que constam como emitidos.

## Rotinas e ensaios

A API verifica a fila fiscal a cada minuto e procura recorrências a cada cinco minutos. A reserva de consulta de um contrato dura 30 minutos. O serviço de mensagens verifica as automações a cada minuto. Para usar um agendador próprio, `TREINOPP_PAUSAR_ROTINAS=1` pausa os temporizadores no processo. O argumento `-uma-vez` executa uma rodada e encerra. Ele usa as credenciais configuradas e pode produzir efeitos reais.

Para testes use `node qa/testar.mjs` em `backend/` com Docker local. O ensaio cria outro banco, simula os provedores e remove os recursos temporários. Para reproduzir a verificação visual, faça o build do painel com `npm run build` na raiz, instale as dependências de `backend/qa/navegador` e a versão correspondente de Chromium. Em `backend/` execute `node --experimental-strip-types qa/navegador/agentes.mjs`, `node --experimental-strip-types qa/navegador/equipe-ia.mjs`, `node --experimental-strip-types qa/navegador/produto.mjs`, `node --experimental-strip-types qa/navegador/atendimento.mjs`, `node --experimental-strip-types qa/navegador/assistente.mjs` e `node --experimental-strip-types qa/navegador/inicio-fiscal.mjs`. O navegador usa uma sessão efêmera, bloqueia chamadas a sites externos e acessa as aplicações de teste em loopback.

## Adaptações dos projetos existentes

- **Flicapp** · `flicapp-backend/src/evolution` para pareamento, instância, autenticação e eventos. `src/billing/mp-billing-subscription.service.ts` para recorrência. `src/ai/ai.service.ts` e `src/invoices/nfse` para provedores, DPS, assinatura e consulta nacional.
- **Envio Fácil Encomendas** · `envio-facil-messaging-service/src/infrastructure/providers/meta-whatsapp.adapter.ts` e `src/presentation/http/webhooks.controller.ts` para a separação do serviço, Cloud API e recibos. `enviofacil-server/src/bounded-contexts/support/infrastructure/adapters/openai-support-triage.adapter.ts` para sugestões.

Os ensaios locais verificam os contratos dos adaptadores. Antes de usar o sistema com alunos, homologue cada integração com contas, números, credenciais e certificados exclusivos do TreinOPP.
