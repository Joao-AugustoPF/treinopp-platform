# Navegação do painel

## Uso local

Execute `npm run dev` na raiz com a [pilha local](README.md) ativa. O servidor continua em [127.0.0.1:8082](http://127.0.0.1:8082/). O [inicializador](painel.mjs) aguarda o sinal de prontidão do Next e pede as páginas de Planos, Financeiro e Aulas em sequência, em segundo plano. Cada pedido `HEAD` usa o servidor local sem sessão, corpo, credencial ou redirecionamento. A [lista](preparar-rotas.mjs) é curta para limitar o trabalho inicial. Se uma rota falha, o log identifica o caminho que ficará para o primeiro acesso.

O ganho depende de a compilação terminar antes do clique. Aguarde a mensagem “Planos, Financeiro e Aulas preparados” para medir esse caso. Com o processo em uso, uma alteração no inicializador só entra na próxima partida. Para iniciar mais leve e compilar sob demanda, use `$env:TREINOPP_PREPARAR_ROTAS='0'` na sessão do PowerShell antes de `npm run dev`. Remova a variável com `Remove-Item Env:TREINOPP_PREPARAR_ROTAS` para voltar ao padrão.

Para demonstrar o produto localmente sem recompilar telas durante a navegação, pare somente a instância de desenvolvimento na porta 8082 e rode `npm run preview:local`. Isso gera uma compilação otimizada e executa `next start` com a configuração local de sessão. O comando usa o mesmo banco de desenvolvimento. Edições reais no painel são persistidas. Para refletir alterações de código nesse modo, gere outro build.

## O que foi medido

O pedido de componentes do servidor, identificado por `_rsc`, antecede as consultas de caixa iniciadas pelo navegador. O menu já usava links do Next. Em desenvolvimento, o Turbopack compila a rota ao primeiro acesso e pode recompilá-la ao editar arquivos. A pré-busca automática do Link depende do modo de produção. O tempo de compilação pode aparecer na espera da resposta do navegador, mesmo quando a duração registrada pelo manipulador do Next é curta.

No ensaio local, a mudança transfere a preparação das três rotas para a inicialização. Os formulários de plano e aula, o detalhe da aula e a aba fiscal carregam código ao abrir. Dashboard, Aulas, Caixa e mensalidades usam [uma consulta SWR](../../src/features/academias/use-espaco-atual.ts) para o espaço, com chave por conta, espaço e papel, mantendo a revalidação. Os atalhos internos da dashboard, da ficha de acompanhamento e do caixa usam a navegação do Next. Pagamentos externos continuam no provedor.

### Comparação em desenvolvimento

Windows, Node 22.14, Next 16.5.3, Turbopack, Chromium em 1440 × 960, builds de desenvolvimento independentes sem cache anterior de rotas. Cada execução abriu a dashboard com um personal fictício. A sequência foi Planos, Financeiro e Aulas, seguida de nove repetições. A preparação consumiu 10,34 s antes das medições após a mudança. O ensaio espera essa etapa para separar o custo inicial do clique. No uso normal ela ocorre em segundo plano.

| Tela | Primeiro byte RSC antes → depois | Primeiro clique até conteúdo antes → depois | Mediana de nove revisitas até conteúdo antes → depois |
| --- | ---: | ---: | ---: |
| Planos | 5.786 → 69 ms | 7.235 → 1.524 ms | 403 → 413 ms |
| Financeiro | 1.340 → 42 ms | 1.949 → 500 ms | 273 → 276 ms |
| Aulas | 1.959 → 35 ms | 2.829 → 861 ms | 626 → 460 ms |

A métrica RSC mede o início da requisição até o primeiro byte. A segunda mede do comando de clique até a busca de planos, o resumo mensal ou a pesquisa de aulas visível, mais dois quadros. Outros cartões ainda podem estar carregando. No Financeiro, o JavaScript recebido na primeira visita caiu de 132.479 para 124.069 bytes nesta sequência. Em outra dupla de execuções mais curtas, o primeiro byte de Financeiro passou de 857 para 33 ms e o conteúdo de 1.377 para 426 ms.

O ganho mais consistente ocorreu na primeira visita. O tempo das revisitas de Financeiro ficou próximo e pode aumentar com a carga da máquina. A espera de 3,85 s relatada pelo usuário não se repetiu na mesma escala em Financeiro. O ensaio usa uma sessão de QA, navegador controlado com bloqueio de recursos externos, dados pequenos e serviços locais. A atividade do disco e da CPU não foi isolada de outros processos. Esses números não são uma garantia de desempenho em produção. Outras rotas, alterações de código e a primeira abertura dos módulos adiados ainda podem exigir compilação.

### Amostras de Planos para Financeiro

Tempos em milissegundos. As linhas representam a mesma posição na sequência em cada execução. Nas revisitas, a mediana do primeiro byte passou de 36 para 35 ms.

| Visita | Primeiro byte antes | Primeiro byte depois | Clique até resumo antes | Clique até resumo depois |
| --- | ---: | ---: | ---: | ---: |
| Inicial | 1340 | 42 | 1949 | 500 |
| Revisita 1 | 40 | 37 | 278 | 265 |
| Revisita 2 | 45 | 36 | 273 | 276 |
| Revisita 3 | 39 | 32 | 299 | 198 |
| Revisita 4 | 33 | 31 | 272 | 198 |
| Revisita 5 | 36 | 32 | 269 | 290 |
| Revisita 6 | 36 | 39 | 273 | 293 |
| Revisita 7 | 33 | 35 | 301 | 277 |
| Revisita 8 | 33 | 30 | 272 | 274 |
| Revisita 9 | 62 | 35 | 422 | 289 |

### Execução otimizada local

Com `next build` e `next start` do painel atualizado, em outra execução de Chromium e banco descartável, o primeiro clique de Planos para Financeiro levou 190 ms até o resumo e a mediana de três revisitas foi de 63 ms. O primeiro acesso a Planos levou 744 ms e o de Aulas 253 ms. Os dois formulários abriram e fecharam sem gravar. Esse cenário inclui a otimização dos módulos e a pré-busca disponível no Next de produção. A execução em loopback não mede latência de rede externa.

## Como repetir

Use uma cópia de trabalho isolada, com dependências instaladas e sem servidor `next dev` usando a mesma pasta. Execute o [ensaio](../qa/navegador/navegacao.mjs) em `backend/` com Docker local, Go e Chromium da versão do Playwright do projeto. Se o navegador estiver instalado em um caminho alternativo, configure `CHROMIUM_PATH` na sessão. O roteiro cria um PostgreSQL descartável e inicia os servidores em portas aleatórias.

```powershell
npm --prefix qa/navegador ci --ignore-scripts
node qa/navegador/node_modules/playwright/cli.js install chromium
node --experimental-strip-types qa/navegador/navegacao.mjs dev
node --experimental-strip-types qa/navegador/navegacao.mjs preparado
```

Para comparar primeiras compilações, use uma cópia sem `.next` por execução. Os dois modos acima comparam a preparação desligada e ligada na versão atual. A tabela também inclui as mudanças de carregamento e cache em relação à versão anterior. O roteiro curto faz três revisitas. Para repetir a sequência da tabela, informe `9` depois de `dev` ou `preparado`. Para medir a versão otimizada depois de `npm run build` na raiz, execute `node --experimental-strip-types qa/navegador/navegacao.mjs producao 9` em `backend/`. Um RSC ausente pode significar reaproveitamento ou pré-busca. Os formulários são abertos e fechados sem gravar registros.
