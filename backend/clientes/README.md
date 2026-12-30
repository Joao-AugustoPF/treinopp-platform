# Tipos da API

O pacote privado contém declarações TypeScript geradas de `../api/openapi.yaml`. Nenhum código de execução é importado pelos consumidores.

Em `backend/`, execute `npm --prefix clientes ci --ignore-scripts` e `npm --prefix clientes test`. Para atualizar as declarações após uma alteração aprovada do contrato, execute `npm --prefix clientes run gerar` e confira o diff de `api.d.ts`. O teste compara a geração em um diretório temporário e verifica a compilação estrita e a detecção de divergência.

No painel, use uma importação apenas de tipo com caminho relativo ao arquivo consumidor, por exemplo em `src/`:

```ts
import type { operations } from "../backend/clientes/api";
type Consulta = operations["listarAulas"]["parameters"];
```

No app Expo, importe os tipos de `types/treinopp-api.d.ts` pelo caminho local. O consumidor usa `components["schemas"]` para os modelos. Não é necessário instalar o gerador nos consumidores. As declarações não validam respostas recebidas pela rede.

Em `backend/`, com os dois checkouts lado a lado, use os comandos abaixo após gerar o contrato com `node api/gerar.mjs`.

```sh
npm --prefix clientes run gerar
node clientes/sincronizar.mjs ../../treinup-app
node clientes/sincronizar.mjs ../../treinup-app --check
```

O caminho do app deve apontar para a raiz do repositório `treinup-app` com o arquivo de tipos existente. O comando `--check` verifica a geração sem alterar arquivos e retorna erro em caso de divergência. Para conferir apenas o painel, execute `npm --prefix clientes test`. Os testes e a CI de cada repositório permanecem independentes do checkout vizinho.
