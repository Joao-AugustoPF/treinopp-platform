# CORRIGIR
Versão 089/04/aaef92155f02e8b5 090/03/2f74b6a04a75cb45 091/02/f074383012137fbb
Reabrir 090

## Impedimentos
- I01 · 090 · P1 · C1/C2 · Em aluno-form.tsx, o primeiro input em campo controlado desaparece. Em Novo Aluno, ir DIRETO a Telefone e digitar 123456 resulta em (23) 456. Idem CPF 234.56 e CEP 23456 em modais novos. Colar telefone como primeira ação deixou vazio. Editar aluno, mudar apenas o telefone e salvar pode enviar o original. Reproduzido também com intervalos de 110 ms. A primeira mutação setAlterouCampo(true) em onInputCapture refaz o render antes de o campo controlado consumir seu evento. Esse sinal só é usado em pedirFechamento e pode ser um ref. Corrigir e preservar a proteção no descarte. Conferir que o primeiro valor digitado ou colado é registrado em novo e em edição, inclusive endereço.
## Conferência
Na raiz passaram npm run test (183/183), typecheck, build, icones:check (72), lint e fm:check. Em backend, Playwright com painel de produção e serviços locais isolados. aCamposInicio e aCamposEndereco passaram em 320–1440, incluindo falhas, atraso, conflito, timeout de CEP, salvar, reabrir e criar treinador. aCamposAluno falhou em I01, reduzido por trilhaAluno e diagnosticoAluno. Não há indicação de regressão no componente compartilhado com Academia e Treinador. Nova integração repetirá tudo inclusive cadastro de perfil vinculado.
