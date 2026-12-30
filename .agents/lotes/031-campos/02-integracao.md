# INTEGRADA
Versão 089/04/aaef92155f02e8b5 090/04/6c611b5661a7eedd 091/02/f074383012137fbb

## Resultado
I01 resolvido na repetição com Chromium. Os três campos aceitaram a primeira entrada em modais novos, inclusive colagem. A edição apenas do telefone foi validada com erro/foco e o salvamento após correção manteve os demais dados. Rodei na raiz npm run test (183 passaram), npm run typecheck, npm run build, npm run icones:check (72), npm run lint e npm run fm:check. Tudo aprovado.

Em backend rodei os cenários bCamposAluno, bCamposEndereco e bCamposInicio com node --experimental-strip-types --input-type=module usando comPainel, API local, PostgreSQL descartável e Chromium, com capturas e scripts em campos-e-inicio. Sem overflow nos cenários de 320/390/768/1440 e dashboard também 1024/1280, tema claro e escuro. Confirmados máscara e edição no meio, foco, descarte protegido, CPF com alerta, consulta de CEP sem outras informações, erro de rede, repetição, ausência, resposta inválida, timeout, concorrência, conflito manual, edição, vínculo aluno/perfil, salvar e reabrir sem consulta, cadastro de treinador, agenda com horários e acesso da recepção sem dados financeiros. ViaCEP verificado com exemplo público e simulado no navegador para repetibilidade. Sem contatos ou movimentações externas. Não testado em aparelho físico.
