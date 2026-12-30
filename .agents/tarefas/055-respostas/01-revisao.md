# CORRIGIR
Versão 465a70957edea351

## Impedimentos
- R01 · P2 · C1/C3 · GET de respostas-rapidas na parte respostas.json. Reproduzi o cenário respostas.mjs em PostgreSQL com o verificador real, que interrompeu com `MissingRefError: can't resolve reference #/components/schemas/RespostaRapida from id #`. A resposta inline de array com $ref aninhado perde a base do contrato em api/contrato.mjs. Use um schema nomeado de coleção em components.schemas e faça o GET referenciá-lo no nível raiz, preservando a lista. Confira `createContractCheck().verify('GET','/academias/1/whatsapp/respostas-rapidas',undefined,{status:200,body:[]})` em backend, além das verificações habituais. Não altere o validador compartilhado.

## Conferência
- Conferi arquivos novos, entrega, versão, diff e índice. O CRUD respeita as permissões. Revisei filtros de contexto, histórico e revalidação do rascunho. gofmt da ficha, go vet e go test -count=1 do pacote, repetição -count=3 -run Resposta, JSON.parse e node --check passaram. Pendência reproduzida acima.
