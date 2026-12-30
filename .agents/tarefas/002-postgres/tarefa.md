# 002 · Banco PostgreSQL descartável

**Resultado** · Um desenvolvedor cria um banco vazio para desenvolvimento e demonstra isolamento dos vínculos de duas academias. Leia o [acordo do lote](../../lotes/001-fundacao/integracao.md).

**Escrita exclusiva** · `backend/compose.yaml` e `backend/db/`. Coloque migrações em `backend/db/migrations/`, testes SQL e documentação em `backend/db/`. Sem editar o módulo Go, servidor, contratos, painel ou arquivos da raiz. Sem acesso ao Appwrite.

## Critérios de aceite

- C1 · O serviço `db` do Compose usa versão explícita de PostgreSQL com verificação de saúde. Isolar cada ensaio por projeto. Sem nome de contêiner fixo, volume compartilhado ou porta pública. Usar configuração local de teste sem credenciais reais no Git.
- C2 · Uma migração SQL versionada cria `academias`, `usuarios` e `vinculos`. Cada vínculo referencia uma academia e um usuário válidos, tem estado ativo e é único por par. Permitir a mesma pessoa em duas academias com vínculos independentes. Não definir identidade definitiva ou papéis por conta própria.
- C3 · Testes com dados fictícios provam que uma duplicata e referências inexistentes falham pela restrição esperada. Desativar o vínculo de uma academia preserva o outro. O teste falha se uma operação indevida passar. Não deixar dados de exemplo na migração.
- C4 · Documentar aplicação, verificação, reversão e reaplicação em banco descartável, inclusive como garantir que o ambiente alvo pertence ao ensaio. O banco real do usuário permanece intocado.

## Verificação obrigatória

Em `backend/`, verificar `docker compose version` e validar o Compose com `docker compose -p <projeto-exclusivo> config --quiet`. Criar instância nova, verificar saúde, aplicar a migração, executar testes com `psql` configurado para falhar em erros inesperados e provar reversão e reaplicação. Registrar os comandos exatos, com valores sensíveis omitidos. Encerrar só os recursos criados por este ensaio. Se Docker não estiver acessível, informar a limitação e manter o teste pendente.

Na raiz, `node .agents/fluxo.mjs conferir 002`. A integração com Go é outra tarefa.

**Reversão** · Usar apenas a instância descartável identificada no início. Não operar em um projeto Docker ou volume preexistente.
