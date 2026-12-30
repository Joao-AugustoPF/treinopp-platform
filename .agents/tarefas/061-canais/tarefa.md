# 061 · Configurar canais, distribuição e respostas rápidas

Leia o [acordo comum](../../lotes/021-whatsapp/integracao.md). Escopo exclusivo de escrita em `src/features/canais/`, `src/app/(private)/atendimento/configuracao/`, `qa/painel/canais.test.mjs`.

- C1 · Rota privada /atendimento/configuracao/ apenas OWNER. Mostrar conexão, provedor disponível, telefone, ações de conectar e desconectar com confirmação. Evolution padrão se disponível. Parear via POST sem corpo, exibir QR PNG validado do servidor sem persistir, atualizar o estado enquanto aguarda e renovar sob comando, reter QR ao consultar até completar e limpar ao sair/trocar espaço. Tratar tentativa perdida, provedor indisponível ou número em uso. Alternativa WhatsApp Cloud API oficial pede wabaId, phoneNumberId e token em campo de senha somente no PUT, sem log, storage, reexibição nem cache de segredo. Troca requer desconexão explícita. Nada de chaves de servidor no navegador.
- C2 · Modo de distribuição (manual, menor carga, preferência ao treinador com alternativa) com resumo compreensível e equipe disponível. O modo vem da API inclusive no personal.
- C3 · Gerenciar respostas rápidas compartilhadas com nome, atalho e conteúdo, listagem, criação, edição e confirmação de remoção. Tratar duplicata e preservar campos após erro. Links entre caixa, IA, distribuição e automações. Testes de seleção de provedor, validação de QR e formulários, troca de estado e atalhos.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 061` e `node .agents/fluxo.mjs conferir 061` na raiz.
