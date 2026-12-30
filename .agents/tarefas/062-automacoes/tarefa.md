# 062 · Ativar regras, registrar consentimentos e conferir envios

Leia o [acordo comum](../../lotes/021-whatsapp/integracao.md). Escopo exclusivo de escrita em `src/features/automacoes/`, `src/app/(private)/atendimento/automacao/`, `qa/painel/automacoes.test.mjs`.

- C1 · Rota privada /atendimento/automacao/ apenas OWNER. Consultar e salvar regras independentes de aluno sem atividade, aviso de vencimento e atraso por dias e horário no fuso do espaço. Validar modelos aprovados e idioma para Cloud, texto editável com variáveis documentadas e prévia local para Evolution. Manter regras pausáveis e configuração íntegra ao editar. Separar alterações de um disparo real. Indicar restrições por contato, canal, consentimento, fuso e repetição sem gerar envio.
- C2 · Consultar aluno por busca paginada e ?alunoId=, mostrar consentimento, canal, telefone, comprovante e data. Registrar ou revogar com justificativa e confirmação, destacar opt-out e nova autorização explícita. Bloquear troca inadvertida de contato, limpar campos ao trocar de aluno. Navegação não deve enviar mensagens.
- C3 · Histórico paginado de envios com estado e motivo claros, filtros permitidos, nova consulta e rodada manual só com confirmação explícita do risco de envio real para contatos elegíveis. Sem repetição automática. Testes de transformação, dia/hora, restrições de contato, confirmação, envio incerto e troca de aluno.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 062` e `node .agents/fluxo.mjs conferir 062` na raiz.
