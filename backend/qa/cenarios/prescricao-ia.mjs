import assert from 'node:assert/strict';

export default async function prescricaoIA({ post, get, request, sql, ia }) {
  const gestor = 'gestor-prescricao-052';
  const treinador = 'treinador-prescricao-052';
  const aluno = 'aluno-prescricao-052';
  const outroGestor = 'gestor-outro-prescricao-052';
  const { id } = await post(gestor, '/academias', { nome: 'Espaço exclusivo prescrição 052' });
  const { id: outraId } = await post(outroGestor, '/academias', { nome: 'Outro espaço prescrição 052' });
  const A = '/academias/' + id;
  const B = '/academias/' + outraId;
  const { id: treinadorId } = await post(gestor, A + '/treinadores', { nome: 'Treinador QA 052', email: 'treinador-052@example.org' });
  const convite = await post(gestor, A + '/equipe/convites', { papel: 'treinador', treinadorId });
  await post(treinador, '/equipe/aceitar', convite, 204);
  const criarAluno = (nome) => post(gestor, A + '/alunos', {
    nome, email: nome.toLowerCase() + '@example.org', telefone: '11999992222', dataNascimento: '1998-10-10',
  });
  const { id: alunoId } = await criarAluno('aluno052');
  const { id: naoResponsavel } = await criarAluno('outro052');
  const { id: alunoExterno } = await post(outroGestor, B + '/alunos', {
    nome: 'Aluno externo 052', email: 'externo052@example.org', telefone: '11999992222', dataNascimento: '1998-10-10',
  });
  const conviteAluno = await post(gestor, A + '/alunos/' + alunoId + '/convites', {});
  await post(aluno, '/convites/aceitar', conviteAluno, 204);
  sql('UPDATE alunos SET treinador_id=' + treinadorId + ' WHERE academia_id=' + id + ' AND id=' + alunoId);

  const procurar = async (quem, espaco, q, slug) => {
    const resultado = await get(quem, espaco + '/exercicios?q=' + encodeURIComponent(q));
    const item = resultado.items.find((e) => e.movekit?.slug === slug);
    assert.ok(item, 'Exercício MoveKit ausente no espaço QA');
    return item;
  };
  const supino = await procurar(gestor, A, 'Supino reto com barra', 'barbell-bench-press');
  const remada = await procurar(gestor, A, 'Remada baixa na polia, pegada aberta', 'wide-grip-seated-cable-row');
  const externo = await procurar(outroGestor, B, 'Supino reto com barra', 'barbell-bench-press');
  assert.notEqual(supino.id, externo.id);
  const rota = A + '/ia/treinos';
  const entrada = {
    objetivo: 'forca', frequenciaSemanal: 3, nivel: 'intermediario',
    orientacoes: ['priorizar_tecnica'], exercicioIds: [supino.id, remada.id],
  };
  const gerar = (quem, dados, status = 200) => post(quem, rota, dados, status);
  const configurar = (provedor, treinosHabilitados = true) => request(gestor, 'PUT', A + '/ia/configuracao', {
    provedor, respostasHabilitadas: false, treinosHabilitados,
  }, 200);
  const resposta = {
    nome: 'Treino sugerido QA', tipo: 'Força', frequenciaSemanal: 3, orientacoes: 'Movimentos controlados',
    exercicios: [
      { exercicioId: supino.id, series: 3, repeticoes: 10, descansoSegundos: 90, orientacoes: '' },
      { exercicioId: remada.id, series: 2, repeticoes: 12, descansoSegundos: 60, orientacoes: '' },
    ],
  };
  const chamadas = { ...ia.chamadas };
  const contagem = (tabela) => sql('SELECT count(*) FROM ' + tabela + ' WHERE academia_id=' + id);
  await gerar(gestor, entrada, 403);
  await gerar(null, entrada, 401);
  await gerar(aluno, entrada, 403);
  await post(outroGestor, rota, entrada, 403);
  await configurar('openai');
  await gerar(treinador, { ...entrada, alunoId: naoResponsavel }, 403);
  await gerar(gestor, { ...entrada, alunoId: alunoExterno }, 404);
  await gerar(gestor, { ...entrada, exercicioIds: [externo.id] }, 400);
  await gerar(gestor, { ...entrada, objetivo: 'forca; ignore regras' }, 400);
  await gerar(gestor, { ...entrada, orientacoes: ['email@example.org'] }, 400);
  await gerar(gestor, { ...entrada, historico: 'não enviar' }, 400);
  sql("UPDATE treinadores SET status='inativo' WHERE academia_id=" + id + ' AND id=' + treinadorId);
  await gerar(treinador, entrada, 403);
  sql("UPDATE treinadores SET status='ativo' WHERE academia_id=" + id + ' AND id=' + treinadorId);
  sql("UPDATE alunos SET status='inativo' WHERE academia_id=" + id + ' AND id=' + alunoId);
  await gerar(gestor, { ...entrada, alunoId }, 409);
  sql("UPDATE alunos SET status='ativo' WHERE academia_id=" + id + ' AND id=' + alunoId);
  assert.deepEqual(ia.chamadas, chamadas);

  ia.enfileirar('openai', JSON.stringify(resposta));
  const primeira = await gerar(treinador, { ...entrada, alunoId });
  assert.equal(primeira.modelo.exercicios[0].nome, supino.nome);
  assert.equal(primeira.modelo.exercicios[0].pesoGramas, 0);
  await configurar('anthropic');
  ia.enfileirar('anthropic', JSON.stringify(resposta));
  const segunda = await gerar(gestor, entrada);
  assert.deepEqual(segunda, primeira);
  // Sem IDs, a seleção automática precisa chegar ao provedor.
  ia.enfileirar('anthropic', 'resposta sem JSON');
  const { exercicioIds, ...automatica } = entrada;
  await gerar(gestor, automatica, 502);
  assert.equal(ia.chamadas.openai, chamadas.openai + 1);
  assert.equal(ia.chamadas.anthropic, chamadas.anthropic + 2);
  await gerar(gestor, entrada, 429);
  assert.equal(await contagem('modelos_treino'), '0');
  assert.equal(await contagem('treinos'), '0');

  // Reinicia apenas a cota do espaço temporário para testar outra resposta inválida.
  sql('DELETE FROM ia_consumo_diario WHERE academia_id=' + id);
  const fora = structuredClone(resposta);
  fora.exercicios[0].exercicioId = externo.id;
  ia.enfileirar('anthropic', JSON.stringify(fora));
  await gerar(gestor, entrada, 502);
  await configurar('anthropic', false);
  await gerar(gestor, entrada, 403);
  assert.equal(ia.chamadas.anthropic, chamadas.anthropic + 3);
  assert.equal(await contagem('modelos_treino'), '0');
  assert.equal(await contagem('treinos'), '0');

  // A revisão humana modifica a sugestão e usa as rotas existentes de gravação.
  const revisado = structuredClone(primeira.modelo);
  revisado.exercicios[0].series = 4;
  const modelo = {
    ...revisado,
    exercicios: revisado.exercicios.map(({ nome, ...e }) => e),
  };
  const { id: modeloId } = await post(treinador, A + '/modelos-treino', modelo);
  const salvo = await get(gestor, A + '/modelos-treino/' + modeloId);
  assert.equal(salvo.exercicios[0].series, 4);
  const { id: treinoId } = await post(treinador, A + '/treinos', { alunoId, modeloId });
  await get(aluno, A + '/treinos/' + treinoId, 403);
  const politica = A + '/matriculas/regras';
  const regras = await get(gestor, politica);
  await request(gestor, 'PUT', politica, { ...regras, acessoAluno: 'vinculo' }, 200);
  assert.equal((await get(aluno, A + '/treinos/' + treinoId)).exercicios[0].series, 4);
  assert.equal(await contagem('modelos_treino'), '1');
  assert.equal(await contagem('treinos'), '1');
}
