# ENTREGA
Versão 465a70957edea351

## Resultado
- C1 · CRUD de respostas compartilhadas por academia, título e atalho únicos sem distinção de caixa, texto íntegro e gestão exclusiva do administrador. Cenário respostas.mjs cobre isolamento, permissões e alterações.
- C2 · Sugestão para conversa acessível e desbloqueada, com contexto limitado, nomes dos vínculos removidos e descarte de conteúdo sensível. A última entrada precisa ser texto. A permissão e a mensagem são revalidadas após a geração. Retorna mensagemId e rascunho sem enviar ou salvar. Testes de contexto e rascunho em respostas_test.go.
- C3 · Cenário respostas.mjs exercita os dois provedores locais, desabilitação, saída inválida, cota e envio explícito editado com repetição idempotente.

## Verificações
- raiz · gofmt -w backend/internal/whatsapp/respostas.go backend/internal/whatsapp/sugestao.go backend/internal/whatsapp/respostas_test.go · concluído.
- backend/ · go vet ./internal/whatsapp · aprovado.
- backend/ · go test -count=1 ./internal/whatsapp · aprovado.
- backend/ · node --check qa/cenarios/respostas.mjs · aprovado.
- backend/ · node -e "JSON.parse(require('fs').readFileSync('api/partes/respostas.json','utf8'))" · aprovado.
- raiz · git diff --check e git diff --cached --stat no escopo · sem saída. Arquivos novos lidos diretamente.

## Devolução e limites
- Cenário com PostgreSQL e serviços locais aguarda integração do Codex. A ficha reserva execução de Docker ao coordenador.
- A liberação gradual e a cota dependem do serviço de IA e da configuração do espaço. O filtro de dados utiliza termos e padrões locais e nomes vinculados à conversa, com revisão humana obrigatória.
