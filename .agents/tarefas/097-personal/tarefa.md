# 097 · Revisão para personal online

C1 · Revisar a arquitetura real de API, painel e Expo para um personal online com vários alunos. Registrar em ARQUITETURA.md seção concisa com evidências por caminhos, limites existentes, riscos priorizados, recomendações verificáveis. Verificar seleção de espaço, vínculos, acesso aos treinos e registros, isolamento, paginação e escala. Avisar imediatamente o coordenador de falhas concretas. Sem edições de produto.

C2 · Criar backend/qa/cenarios/personal-online.mjs no padrão do projeto com um titular, ao menos dois alunos com identidades distintas, prescrições próprias e registros concorrentes independentes. Assegurar que aluno A não consegue ler ou alterar dados de B e que outro espaço é isolado. Usar API real, dados descartáveis, sem mexer em cenários alheios. Não enfraquecer a verificação diante de falha.

C3 · Em backend rodar node qa/testar.mjs com Docker local, identificar evidências por operação e informar qualquer bloqueio. Só você usa esse ensaio enquanto implementa. Não editar outros arquivos.
