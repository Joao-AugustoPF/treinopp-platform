# CORRIGIR
Versão 359fadf9bef93601

## Impedimentos

- R01 · P1 · C1 · PerfilTreinador chama caminhoTreinador antes de validar a faixa do identificador. /treinador/999999999999999999999/ passa na expressão regular e a função lança erro durante a renderização. Faça a mesma validação completa feita na agenda e exiba o alerta. A capa aponta para public/assets/images/banners/treinador-banner.jpg, ausente no checkout. Use uma imagem local existente e confirme altura e contraste do nome. O perfil mostra Treinos para SUPPORT mas /treino/list é restrita a OWNER e TRAINER. Esconda essa ação da recepção. Treinadores não acessam /treinador/list, ajuste breadcrumbs para esse papel.
- R02 · P1 · C3 · SeletorAluno e HistoricoAluno filtram depois da paginação. Se o aluno ou a avaliação só estiver na página 3, as duas primeiras páginas indicam ausência de resultados. O servidor passará a aceitar treinadorId positivo como filtro tanto no GET /alunos como no GET /alunos/{alunoId}/avaliacoes. Use no seletor de alunos quando TRAINER, tanto na página de histórico quanto no caminho usado para reagendar. Admin e recepção podem escolher qualquer aluno para agendar. Inclua número de cadastro para distinguir homônimos. Teste as consultas compostas. O link "Alunos vinculados" deve apontar a /aluno/list?treinadorId=ID (o coordenador aplicará o filtro nessa página).
- R03 · P1 · C2/C3 · useAcaoTreinadores passa undefined como valor explícito ao mutate de todas as chaves do módulo, inclusive a de fuso e a do treinador. Isso apaga dados de telas pai durante gravações e pode desmontar os componentes com o aluno selecionado ao salvar ou cancelar uma avaliação. Use a sobrecarga de revalidação sem sobrescrever dados das telas ou invalide chaves específicas. Garanta que abrir um aluno e salvar um compromisso mantenha esse aluno e atualize o histórico sem perder seleção. Na exibição de datas de detalhe e agenda use dia/mês/ano e hora local formatada em português.

## Conferência
Sete testes, TypeScript, lint e formatação repetidos com sucesso. Perfil clínico separado e conversão de horários compatível. Os dois filtros de servidor e a listagem de alunos são responsabilidade do coordenador.
