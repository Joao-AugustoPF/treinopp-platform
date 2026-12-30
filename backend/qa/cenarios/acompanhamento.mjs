import assert from 'node:assert/strict';

export default async function acompanhar({ A, B, owner, second, teacher, reception, student, treinadorId, post, get, request, sql, me }) {
  const criar = async (nome) => (await post(owner, A + '/alunos', {
    nome: 'Acompanhamento ' + nome, email: 'acompanhamento-' + nome + '@example.org',
    telefone: '11999991111', dataNascimento: '1995-01-01',
  })).id;
  const id = await criar('responsavel');
  const sem = await criar('sem');
  const inativo = await criar('inativo');
  const bloqueado = await criar('bloqueado');
  sql("UPDATE alunos SET criado_em=now()-interval '30 days' WHERE id IN (" + [id, sem, inativo, bloqueado].join(',') + ");");
  sql("UPDATE alunos SET treinador_id=" + treinadorId + " WHERE id=" + id + ";");
  sql("UPDATE alunos SET status='inativo' WHERE id=" + inativo + ";");
  sql("UPDATE alunos SET status='bloqueado' WHERE id=" + bloqueado + ";");
  const lista = A + '/acompanhamento/inativos';
  const detalhe = (n) => A + '/alunos/' + n + '/acompanhamento';
  const resultado = await get(owner, lista + '?dias=14&pageSize=100');
  const todos = resultado.items;
  assert.ok(todos.some(x => x.id === id && x.ultimaAtividade === null && x.diasSemAtividade >= 30));
  assert.ok(todos.some(x => x.id === inativo && x.status === 'inativo'));
  assert.ok(!todos.some(x => x.id === bloqueado));
  const primeira = (await get(owner, lista + '?dias=14&pageSize=1&page=0')).items;
  const segunda = (await get(owner, lista + '?dias=14&pageSize=1&page=1')).items;
  assert.equal(primeira[0].id, todos[0].id);
  assert.equal(segunda[0].id, todos[1].id);
  assert.ok(primeira[0].id !== segunda[0].id);
  const resultadoTreinador = await get(teacher, lista + '?pageSize=100');
  const meus = resultadoTreinador.items;
  assert.equal(resultado.total, todos.length);
  assert.equal(resultadoTreinador.total, meus.length);
  const paginaVazia = await get(teacher, lista + '?page=1000&pageSize=1');
  assert.equal(paginaVazia.total, resultadoTreinador.total);
  assert.deepEqual(paginaVazia.items, []);
  assert.ok(meus.some(x => x.id === id));
  assert.ok(!meus.some(x => x.id === sem));
  await get(teacher, detalhe(sem), 403);
  await get(student, detalhe(id), 403);
  await get(second, detalhe(id), 403);
  await get(second, B + '/alunos/' + id + '/acompanhamento', 404);
  await get(owner, lista + '?dias=0', 400);
  await get(owner, lista + '?dias=366', 400);
  await get(owner, lista + '?pageSize=101', 400);
  const dados = { texto: 'Contato interno', retornoEm: '2030-01-10', chave: 'contato-046' };
  const criado = await post(reception, detalhe(sem), dados);
  assert.deepEqual(await post(reception, detalhe(sem), dados), criado);
  await post(reception, detalhe(sem), { ...dados, texto: 'Outro' }, 409);
  await post(teacher, detalhe(sem), dados, 403);
  await post(student, detalhe(id), dados, 403);
  await post(second, B + '/alunos/' + id + '/acompanhamento', dados, 404);
  await post(owner, detalhe(id), { ...dados, chave: 'data-invalida', retornoEm: '2027-02-29' }, 400);
  await post(teacher, detalhe(id), { texto: 'Retorno treinador', chave: 'treinador-046' });
  const historico = await get(reception, detalhe(sem) + '?pageSize=1');
  assert.equal(historico.items[0].texto, dados.texto);
  assert.equal(historico.items[0].autorId, (await me(reception)).id);
  assert.equal(historico.aluno.proximoRetorno, dados.retornoEm);
  const historicoVazio = await get(reception, detalhe(sem) + '?page=1&pageSize=1');
  assert.equal(historico.total, 1);
  assert.equal(historicoVazio.total, 1);
  assert.equal(historicoVazio.items.length, 0);
  const exercicio = (await post(owner, A + '/exercicios', { nome: 'Exercício acompanhamento 046' })).id;
  const modelo = (await post(owner, A + '/modelos-treino', {
    nome: 'Modelo acompanhamento 046', tipo: 'Força', frequenciaSemanal: 2, orientacoes: '',
    exercicios: [{ exercicioId: exercicio, series: 1, repeticoes: 10, pesoGramas: 0 }],
  })).id;
  const treino = (await post(owner, A + '/treinos', { alunoId: id, modeloId: modelo })).id;
  await post(owner, A + '/treinos/' + treino + '/series', {
    exercicioId: exercicio, serie: 1, repeticoes: 10, pesoGramas: 0,
  });
  sql("UPDATE series_realizadas SET realizada_em=now()-interval '5 days' WHERE treino_id=" + treino);
  assert.ok((await get(owner, detalhe(id))).aluno.diasSemAtividade <= 6);
  const inicio = new Date(Date.now() + 86400000 * 7).toISOString();
  const fim = new Date(Date.now() + 86400000 * 7 + 3600000).toISOString();
  const aula = (await post(owner, A + '/aulas', {
    nome: 'Aula acompanhamento 046', tipo: 'funcional', status: 'confirmed',
    treinadorId, inicio, fim, capacidade: 2, local: 'Sala 046',
  })).id;
  const reserva = await request(owner, 'POST', A + '/aulas/' + aula + '/reservas',
    { alunoId: id }, 201, { 'Idempotency-Key': 'acompanhamento-046' });
  await request(owner, 'PUT', A + '/reservas/' + reserva.id + '/presenca', undefined, 204);
  assert.equal((await get(owner, detalhe(id))).aluno.diasSemAtividade, 0);
  assert.ok(!(await get(owner, lista + '?dias=14&pageSize=100')).items.some(x => x.id === id));
}
