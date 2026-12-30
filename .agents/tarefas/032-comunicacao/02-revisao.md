# APROVADA
Versão 3c8a92aafab77310

- C1 e C4. Revisei a chave compartilhada de cache e as consultas do sino e da caixa. O cabeçalho busca apenas dez itens e usa as contagens da API. Os filtros de leitura e as mudanças de página são enviados ao servidor. Verifiquei o cenário com total superior à página e a invalidacão após alterações.
- C2 e C3. Mantidos a confirmação do envio coletivo, a idempotência, o histórico, a mídia privada, a janela de edição e a autorização por autoria e papel. Inspeção dos fluxos e controles feita nas duas rodadas.
- Conferi novamente a versão e as diferenças na raiz, os sete testes de comunicação, Prettier e ESLint nos arquivos do escopo e TypeScript do painel. Tudo passou. A consulta com os novos totais será testada na integração contra a API da mesma versão.
