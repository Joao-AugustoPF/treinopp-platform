# Triagem de treino

O administrador ou treinador responsável abre **Alunos → perfil → Triagem**, **Treinos → Treinos de alunos** ou o atalho em **Agentes de IA**. A identidade e o vínculo do aluno são conferidos na API. A ficha começa com autorização. Para menores de 18 anos, o fluxo é presencial com o responsável.

## Como responder

- **Balcão** permite pausar e retomar pelo cadastro.
- **Link individual** vale por 48 horas. Copie o link na criação e compartilhe só com o aluno. Quem receber o link pode responder. O servidor guarda o resumo criptográfico da chave. A página retira a chave da barra de endereço e a envia no corpo da requisição. A conclusão, a recusa e o cancelamento invalidam a chave. Para outro dispositivo, configure a origem pública HTTPS do painel.
- **WhatsApp** usa uma conversa aberta atribuída ao profissional com contato único, canal disponível e autorização vigente. Confirme o envio. O serviço de mensagens envia uma pergunta por vez e espera o código da opção. O aluno pode usar `CANCELAR` para encerrar a triagem. `SAIR` e `PARAR` continuam bloqueando os envios. Os textos da triagem ficam no WhatsApp. Na caixa compartilhada do painel, a conversa mostra marcadores privados. O mapa clicável fica na página do link e no balcão. Pelo chat, o aluno indica região e lado por código.

A entrevista admite seis marcações, com região, lado, sensação, intensidade, momento e confirmação. A silhueta é uma escolha de exibição. Os desenhos são adaptações dos [vetores do Body Highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) com [licença incluída](../../src/features/treinos/anatomia/LICENSE.txt).

## Personalização e gravação

Ao habilitar **Perguntas extras com IA**, uma geração seleciona duas perguntas de rotina aprovadas. Falha ou seleção inválida mantém a entrevista padrão. A confirmação de cada ponto usa regras locais. A sugestão de treino usa outra geração, com preferências, faixa etária e exercícios do catálogo. As respostas de saúde e o mapa ficam fora das duas chamadas. Quando há alerta, o profissional precisa revisar a ficha e selecionar os exercícios antes de solicitar uma sugestão. Também pode montar o treino manualmente.

Cada aluno tem uma ficha atual por academia. Começar outra após a confirmação substitui a ficha anterior. O treino salvo permanece. A versão da ficha protege o envio das respostas e a aprovação da prescrição. A aprovação repetida da mesma ficha devolve o mesmo treino.

## Validação local

Comandos executados com Node 22, Go, Docker local e Chromium. As integrações externas usaram provedores simulados e bases temporárias.

| Diretório | Comandos | Resultado |
| --- | --- | --- |
| Raiz | `npm run test`, `npm run typecheck`, `npm run build` | 197 testes passaram. Tipos e compilação aprovados. |
| Raiz | `npm run icones:check`, `npm run lint`, `npm run fm:check` | Ícones, ESLint e formatação aprovados. |
| `backend/` | `npm --prefix api ci --ignore-scripts`, `node api/gerar.mjs --check`, `npm --prefix clientes test` | Contrato e cliente gerado conferidos. |
| `backend/` | `gofmt -l cmd internal`, `go mod verify`, `go mod tidy -diff`, `go vet ./...`, `go test -count=1 ./...`, `go build ./...` | Sem arquivos a formatar ou divergências de módulos. Testes e compilação passaram. |
| `backend/` | `node --test api/verificar.test.mjs api/contrato.test.mjs`, `node qa/testar.mjs` | 13 testes, 41 migrações e 162 operações privadas verificadas. |
| `backend/` | `node --experimental-strip-types qa/navegador/triagem.mjs` | 390 e 1440 px. Balcão, link sem sessão, perguntas extras, lateralidade, correção, revisão, gravação e acesso no perfil passaram. |
| `backend/` | `node --experimental-strip-types qa/navegador/produto.mjs`, `node --experimental-strip-types qa/navegador/agentes.mjs`, `node --experimental-strip-types qa/navegador/atendimento.mjs` | Fluxos existentes verificados durante a implementação. |

O cenário [triagem.mjs](cenarios/triagem.mjs) cobre ainda autorização cruzada, expiração, reenvio, versão desatualizada, sigilo do contexto da IA, gravação concorrente, respostas via Evolution, revogação e interrupção por `PARAR`. Nenhuma mensagem real foi disparada nos ensaios.
