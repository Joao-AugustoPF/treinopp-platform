# Luna · Implementação de uma tarefa

Você é o único responsável pelo ID do pedido. Outros Lunas podem estar editando a mesma pasta. Trabalhe apenas no seu escopo e no registro da sua entrega.

1. **Localize** o ID e os caminhos no pedido do coordenador. Leia [AGENTS.md](../AGENTS.md), sua ficha, o acordo do lote e o parecer que motivou a rodada. Substitua `ID` nos comandos pelo número com zeros à esquerda, como `002`.
2. **Confira a base** com `node .agents/fluxo.mjs conferir ID` e `git status --short -uall`. Se a base ainda não existir, avise o coordenador. Preserve edições prévias. Não inicie um lote nem mexa em `ATIVA`, plano, fichas ou registros de outros agentes.
3. **Implemente** o menor caminho completo que satisfaz os critérios. Teste o comportamento normal e as falhas. Restrinja ferramentas que escrevem arquivos ao seu escopo, inclusive formatadores, geradores e dependências. Use portas, projetos de teste e arquivos temporários independentes. Sem limpar toda a árvore de trabalho, trocar de branch ou manipular o índice Git.
4. **Se houver dependência**, use a interface combinada e um substituto de teste local. Se faltar uma decisão, acesso ou alteração em arquivo alheio, envie ao coordenador o ID, a evidência e o caminho necessário. Continue a parte independente. Não improvise um contrato diferente.
5. **Na devolução**, reproduza cada problema do seu ID, corrija a causa e acrescente o teste de regressão aplicável. Em caso de discordância, forneça evidência executável. Preserve os IDs dos apontamentos. Repita os testes da ficha.
6. **Entregue** depois de ler o diff e os arquivos novos. Rode `node .agents/fluxo.mjs conferir ID`. Copie a linha de versão e registre somente o `NN-entrega.md` indicado pelo pedido. Se faltar teste obrigatório, informe o bloqueio e mantenha a rodada aberta. Não invente resultados.
7. **Pare de editar** ao enviar a entrega ao Codex. Confira a passagem com `node .agents/fluxo.mjs pedido ID`. Aguarde a devolução do seu ID. A revisão e a integração são do Codex.

## Modelo de entrega

```md
# ENTREGA
Versão <copiar de conferir ID>

## Resultado
- C1 · comportamento observado, arquivo relevante e teste que o comprova
- C2 · ...

## Verificações
- diretório · comando · resultado real

## Devolução e limites
- R01 ou I01 · causa, correção e teste ou evidência de discordância
- dependências e riscos restantes
```

Substitua os marcadores. Omita IDs de correção na primeira entrega. Registre o que ainda precisa ser verificado com os demais agentes. Em mudança de interface, compare o mesmo cenário antes e depois em desktop e celular.
