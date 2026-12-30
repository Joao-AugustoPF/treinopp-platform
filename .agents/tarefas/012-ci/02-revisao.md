# APROVADA
Versão 8541a859bf7e52f9

- R01 resolvido. Em `backend/ci`, instalação limpa de `yaml@2.9.1`, `npm audit` sem apontamentos e três testes aprovados. Repeti a inspeção de lockfile, escopos e versão. A falha injetada na cópia do roteiro impediu que a etapa seguinte escrevesse no disco.
- C1 a C4 · O workflow restringe o acesso a leitura e não persiste credenciais. Conferi eventos, versões e os roteiros separados. Verificações Go e testes do fluxo e do contrato foram repetidos na primeira revisão. A execução completa local fica na integração. Não houve disparo de workflow remoto.
