import assert from 'node:assert/strict';

export default async function personalOnline({ owner, second, B, post, get, request, me }) {
  const espaco = await post(owner, '/academias', {
    nome: 'Personal online QA 097', tipo: 'personal', emailProfissional: 'personal-097@example.org',
  });
  const P = '/academias/' + espaco.id;
  const vinculo = (await me(owner)).vinculos.find((v) => v.academiaId === espaco.id);
  assert.deepEqual([...vinculo.papeis].sort(), ['admin', 'treinador']);
  assert.ok(vinculo.treinadorId);

  // Este profissional faz a cobrança fora da plataforma.
  const politica = P + '/matriculas/regras';
  const regras = await get(owner, politica);
  await request(owner, 'PUT', politica, { ...regras, acessoAluno: 'vinculo' }, 200);

  const criarAluno = async (letra) => {
    const aluno = await post(owner, P + '/alunos', {
      nome: 'Aluno online ' + letra, email: 'online-097-' + letra + '@example.org',
      telefone: '11999991111', dataNascimento: '1995-01-01',
    });
    assert.equal(aluno.treinadorId, vinculo.treinadorId);
    const convite = await post(owner, P + '/alunos/' + aluno.id + '/convites', {});
    await post('online-097-' + letra, '/convites/aceitar', convite, 204);
    const conta = await me('online-097-' + letra);
    assert.equal(conta.vinculos.find((v) => v.academiaId === espaco.id).alunoId, aluno.id);
    return { id: aluno.id, usuario: 'online-097-' + letra, conta: conta.id };
  };
  const a = await criarAluno('a');
  const b = await criarAluno('b');
  assert.notEqual(a.conta, b.conta);

  const exercicio = (await post(owner, P + '/exercicios', { nome: 'Remada online 097' })).id;
  const prescricao = (nome) => ({
    nome, tipo: 'Força', frequenciaSemanal: 2, orientacoes: '',
    exercicios: [{ exercicioId: exercicio, series: 2, repeticoes: 10, pesoGramas: 0 }],
  });
  const modeloA = (await post(owner, P + '/modelos-treino', prescricao('Prescrição A'))).id;
  const modeloB = (await post(owner, P + '/modelos-treino', prescricao('Prescrição B'))).id;
  const treinoA = (await post(owner, P + '/treinos', { alunoId: a.id, modeloId: modeloA })).id;
  const treinoB = (await post(owner, P + '/treinos', { alunoId: b.id, modeloId: modeloB })).id;
  const caminho = (id) => P + '/treinos/' + id;
  const lista = (id) => P + '/alunos/' + id + '/treinos';

  assert.equal((await get(a.usuario, caminho(treinoA))).nome, 'Prescrição A');
  assert.equal((await get(b.usuario, caminho(treinoB))).nome, 'Prescrição B');
  await get(a.usuario, caminho(treinoB), 403);
  await get(b.usuario, caminho(treinoA), 403);
  await get(a.usuario, lista(b.id), 403);
  await request(a.usuario, 'PUT', caminho(treinoB), prescricao('Alteração indevida'), 403);
  const serie = { exercicioId: exercicio, serie: 1, repeticoes: 10, pesoGramas: 1000 };
  await post(a.usuario, caminho(treinoB) + '/series', serie, 403);
  await post(b.usuario, caminho(treinoA) + '/conclusao', undefined, 403);

  await Promise.all([
    post(a.usuario, caminho(treinoA) + '/series', serie),
    post(b.usuario, caminho(treinoB) + '/series', { ...serie, pesoGramas: 2000 }),
  ]);
  const [detalheA, detalheB] = await Promise.all([
    get(owner, caminho(treinoA)), get(owner, caminho(treinoB)),
  ]);
  assert.equal(detalheA.seriesRealizadas.length, 1);
  assert.equal(detalheB.seriesRealizadas.length, 1);
  assert.equal(detalheA.seriesRealizadas[0].pesoGramas, 1000);
  assert.equal(detalheB.seriesRealizadas[0].pesoGramas, 2000);
  for (const [aluno, treino] of [[a, treinoA], [b, treinoB]]) {
    const pagina = await get(owner, lista(aluno.id) + '?page=0&pageSize=1');
    assert.equal(pagina.total, 1);
    assert.equal(pagina.items[0].id, treino);
    const vazia = await get(owner, lista(aluno.id) + '?page=1&pageSize=1');
    assert.equal(vazia.total, 1);
    assert.deepEqual(vazia.items, []);
  }
  await get(second, P + '/treinos/' + treinoA, 403);
  await get(second, P + '/alunos/' + a.id + '/treinos', 403);
  await get(second, B + '/treinos/' + treinoA, 404);
  await get(second, B + '/alunos/' + a.id + '/treinos', 404);
  console.log('Personal online 097: titular, dois alunos, prescrições, séries concorrentes, autorização e paginação verificados.');
}
