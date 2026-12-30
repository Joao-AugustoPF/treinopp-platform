# ENTREGA
Versão dfe5c25cdf87e4fb

## Resultado
- C1 · api.d.ts contém paths, components e operations gerados com openapi-typescript 7.10.1, com pacote privado e lockfile independente.
- C2 · gerar.mjs regenera as declarações. verificar.mjs compara a geração temporária sem alterar o arquivo existente. geracao.test.mjs comprova estabilidade e rejeita contrato alterado em cópia.
- C3 · exemplos.mts compila consultas, reservas e saúde em modo estrito, com casos negativos verificados por @ts-expect-error. README.md descreve consumo por importação de tipo e cópia no Expo.
- C4 · Instalação limpa e testes passaram. O ensaio altera o status da saúde em contrato temporário e confirma saída 1 e preservação das declarações.

## Verificações
- backend/ · npm --prefix clientes ci --ignore-scripts · passou, 33 pacotes instalados.
- backend/ · npm --prefix clientes test · passou, comparação, TypeScript estrito e teste de geração e divergência.
- raiz · node .agents/fluxo.mjs conferir 010 · versão dfe5c25cdf87e4fb.

## Devolução e limites
- A integração dos consumidores permanece com o coordenador. As declarações não validam dados em tempo de execução.
