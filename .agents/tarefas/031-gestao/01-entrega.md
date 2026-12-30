# ENTREGA
Versão 8f56d92aec7b8ca0

## Resultado
- C1 · AcademiasGestao lista os vínculos de /me, permite seleção explícita e abre o MembershipDialog para criação e aceite. AcademiaFormulario lê e substitui o cadastro autorizado, valida endereço, telefone, fuso e coordenadas e revalida sessão e caches do vínculo. Rotas de unidade encaminham à lista autorizada. Os tipos legados usados pelas rotas antigas foram preservados. Os testes cobrem papel ativo e formatos.
- C2 · PerfilGestao lê e altera /academias/{id}/perfil para qualquer papel ativo, incluindo preferências, privacidade, dados do aluno quando vinculados e foto privada. O preview é revogado ao desmontar e os dados locais são descartados ao perder o vínculo. O e-mail permanece somente para leitura. Os testes cobrem alterações parciais, datas e mídia local.
- C3 · EquipeGestao exige administrador selecionado, pagina os vínculos, lista papéis, gera convites de recepção ou treinador livre pesquisável e permite cópia manual. O código permanece apenas no diálogo e informa o prazo de 24 horas. A revogação confirma o efeito sobre todos os papéis. Os testes cobrem validação dos convites.
- C4 · Formulários, regras, componentes de campos e consulta estão separados. Erros de acesso, conflito e indisponibilidade têm feedback. Foram removidos os componentes e hooks antigos sem consumidores nos fluxos substituídos.

## Verificações
- C:/src/treinopp · node --experimental-transform-types --test qa/painel/gestao.test.mjs · 7 testes passaram. Node emitiu avisos de tipos experimentais e detecção de módulos.
- C:/src/treinopp · node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/031.tsbuildinfo · passou.
- C:/src/treinopp · Prettier e ESLint --fix somente nos arquivos TS/TSX alterados da ficha · passaram sem avisos de lint.
- C:/src/treinopp · git diff --check e leitura do diff do escopo · sem erros de espaços. Git avisou sobre conversão LF/CRLF. O índice não foi alterado.

## Devolução e limites
- A validação visual em desktop e celular e os fluxos reais com Keycloak e PostgreSQL ficam para a integração do lote, conforme o acordo. Não foram iniciados servidores ou contêineres.
- O contrato de equipe retorna IDs e papéis, sem nomes de conta. A tela identifica os integrantes pelo ID e pelo treinador vinculado, quando houver.
