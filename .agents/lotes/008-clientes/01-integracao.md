# INTEGRADA
Versão 022/01/f6439525e6052563 023/02/2616cdaf5fec68d2 024/01/8d4a7445ad2bf797

## Resultado

- O ensaio do painel foi feito sobre uma cópia com os ajustes nos dois consumidores de agenda e avaliação que ainda liam os campos da sessão anterior. Os 15 testes de qa/painel e o tsc passaram. A correção de 023 mantém os campos do diálogo depois de sair e voltar à aba.
- No navegador com o Next, o Keycloak e a API reais do lote 007, o acesso sem sessão devolveu 401, a tentativa de escrita de outra origem recebeu 403 e a sessão foi mantida em cookie HttpOnly de 2720 bytes. Verifiquei a entrada, o acesso a cadastro e recuperação, a leitura de /me, os 23 alunos e o catálogo com 708 exercícios da primeira academia. A troca para a academia sem alunos e a volta à primeira funcionaram em 1440×980 e 390×844. O logout retirou o acesso. Inspecionei dashboard e seletor nos dois tamanhos.
- Em outra cópia, a composição do contrato acrescentou videoId a exercícios. O primeiro ensaio identificou a falta de 404 na resposta ao tentar anexar mídia alheia em POST de exercício. Corrigi a parte compartilhada de cadastro na composição. Com npm ci, geração do contrato e dos tipos, testes dos clientes, gofmt, go vet, go test e node qa/testar.mjs, o servidor compilado passou pelos cenários completos em PostgreSQL isolado, incluindo privacidade, expiração, vídeo e limpeza. Foram 16 migrações, 39 tabelas após reaplicação e 93 operações /v1 conferidas.
- Incorporação dos ajustes de composição, geração dos tipos e preparação do ambiente local a seguir. O fluxo de negócio do painel ainda usa telas antigas. Não houve transação externa nem publicação.
