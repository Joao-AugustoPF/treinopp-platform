# 014 · Homologação local

A implementação do painel, do aplicativo e da API já existe. Vamos tornar a homologação de infraestrutura repetível sem publicar o sistema nem acessar ambientes reais. Leia a tarefa, o código usado e os acordos de execução. Sem commit ou push. Use apenas o seu escopo, sem alterar contratos ou gerados. Não abra .env, .local, credenciais, dados de outros projetos ou recursos reais. Proibido conectar a bancos persistentes, mesmo de desenvolvimento. Não inicie servidores, não instale pacotes e não inicie Docker. O coordenador fará todas as integrações em PostgreSQL temporário e API local.

No PowerShell configure o caminho do Go e Node apenas no processo atual.

```powershell
$env:Path = "$env:LOCALAPPDATA\treinopp-tools\node-v22.14.0-win-x64;$env:LOCALAPPDATA\treinopp-tools\go1.27.5\go\bin;" + $env:Path
```

A API escuta em loopback e usa Go 1.25 ou superior, em backend/. A pasta qa/ usa Node.js 22 e os auxiliares já existentes. Os scripts novos em qa/ são invocados a partir de backend/ por `node qa/recuperacao.mjs` ou `node qa/carga.mjs`. Não os coloque em qa/cenarios, diretório reservado ao ensaio HTTP normal. Para manter as medições independentes de dados reais, use `withDatabase` de qa/banco.mjs e `withServer` de qa/servidor.mjs, sem passar alvos da linha de comando. É permitido importar e reutilizar qa/acesso.mjs para criar os dados. Cada script deve descartar apenas os recursos criados por ele, inclusive em erro. Nada de host de carga configurável, impressão de senha, DSN, token, corpo, cabeçalhos ou dados pessoais.

**Verificação individual** · No backend use gofmt nos arquivos Go próprios, go vet e go test -count=1 nos pacotes tocados ou node --check dos novos scripts e node --test nos testes unitários específicos. Acrescente casos negativos reais. Registre evidências com comando, diretório e resultado. Nunca declare um teste de integração que não executou. Confira ambos os diffs e os arquivos novos. Não toque em .agents salvo a entrega da ficha. Use `node .agents/fluxo.mjs conferir ID` e avise o coordenador ao congelar.

**Integração pelo Codex** · Verificação rápida completa, contrato e cenários HTTP em Docker, cópia e restauração em banco novo, teste de carga de leitura no piloto com isolamento e percentis, prontidão, logs e falha simulada. Painel e Expo devem compilar e usar o mesmo contrato, inclusive a biblioteca de 708 exercícios. Registrar o limite dos testes locais e os passos externos de homologação de lojas, entrega push, dispositivos e gateway. Nenhuma publicação.
