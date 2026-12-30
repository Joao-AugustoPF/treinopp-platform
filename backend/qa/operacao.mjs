import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

async function checkFinance({
  A,
  B,
  owner,
  student,
  second,
  teacher,
  alunos,
  get,
  post,
  requestWithStatus,
  reception,
  sql,
}) {
  const data = { nome: 'Plano mensal', valorCentavos: 15990, duracaoMeses: 12 };
  const { id: planoId } = await post(owner, A + '/planos', data);
  await post(student, A + '/planos', data, 403);
  await post(reception, A + '/planos', data, 403);
  await post(owner, A + '/planos', { ...data, valorCentavos: 5.5 }, 400);
  assert.equal((await get(student, A + '/planos')).total, 1);
  const sub = { planoId, alunoId: alunos[0], inicio: '2028-01-31' };
  const { id: assinaturaId } = await post(reception, A + '/assinaturas', sub);
  await post(second, B + '/assinaturas', sub, 404);
  // A assinatura precisa preservar o valor e a duração após uma alteração no plano.
  assert.ok(Number.isSafeInteger(planoId));
  sql(`UPDATE planos SET valor_centavos=20000, duracao_meses=1 WHERE id=${planoId}`);
  const path = A + '/assinaturas/' + assinaturaId + '/mensalidades';
  await post(owner, path, { competencia: '2027-12' }, 400);
  const charges = await Promise.all(
    [owner, reception].map((actor) =>
      requestWithStatus(actor, 'POST', path, { competencia: '2028-02' }, [200, 201])
    )
  );
  assert.deepEqual(charges.map((c) => c.status).sort(), [200, 201]);
  assert.equal(charges[0].body.id, charges[1].body.id);
  const bills = A + '/alunos/' + alunos[0] + '/mensalidades';
  const list = await get(student, bills);
  assert.equal(list.total, 1);
  assert.equal(list.items[0].vencimento, '2028-02-29');
  assert.equal(list.items[0].valorCentavos, 15990);
  await get(teacher, bills, 403);
  const payments = A + '/mensalidades/' + charges[0].body.id + '/pagamentos';
  await get(teacher, payments, 403);
  const receipts = await Promise.all(
    [1, 2].map(() => requestWithStatus(owner, 'POST', payments, { forma: 'pix' }, [201, 409]))
  );
  assert.deepEqual(receipts.map((c) => c.status).sort(), [201, 409]);
  const payId = receipts.find((r) => r.status === 201).body.id;
  await post(owner, payments, { forma: 'pix' }, 409);
  await post(reception, A + '/pagamentos/' + payId + '/estorno', { motivo: 'Sem permissão' }, 403);
  assert.equal((await get(student, bills)).items[0].status, 'pago');
  await post(
    owner,
    A + '/pagamentos/' + payId + '/estorno',
    { motivo: 'Lançamento indevido' },
    204
  );
  assert.notEqual((await get(student, bills)).items[0].status, 'pago');
  const history = await get(student, payments);
  assert.equal(history.total, 1);
  assert.ok(history.items[0].estornadoEm);
  assert.equal(history.items[0].motivoEstorno, 'Lançamento indevido');
  await post(reception, payments, { forma: 'dinheiro' });
  assert.equal((await get(student, payments)).total, 2);
  console.log('Cobrança concorrente, data bissexta, baixa, estorno e histórico verificados.');
}

async function checkBookings({
  A,
  B,
  request,
  owner,
  reception,
  student,
  teacher,
  second,
  treinadorId,
  alunos,
  get,
  post,
  sql,
}) {
  const inicio = new Date(Date.now() + 86400000).toISOString();
  const fim = new Date(Date.parse(inicio) + 3600000).toISOString();
  const data = { nome: 'Pilates', local: 'Sala 1', capacidade: 1, inicio, fim, treinadorId };
  await post(student, A + '/aulas', data, 403);
  await post(owner, A + '/aulas', { ...data, capacidade: 0 }, 400);
  await post(second, B + '/aulas', data, 404);
  const { id: aula } = await post(reception, A + '/aulas', data);
  const agenda = A + '/aulas?' + new URLSearchParams({ inicio, fim });
  const vagas = async () => (await get(student, agenda)).items.find((i) => i.id === aula).vagas;
  assert.equal(await vagas(), 1);
  const path = '/aulas/' + aula + '/reservas';
  const reserve = (actor, key, expected) =>
    request(actor, 'POST', A + path, {}, expected, { 'Idempotency-Key': key });
  const actors = [student, teacher];
  const keys = [randomUUID(), randomUUID()];
  const results = await Promise.all(actors.map((actor, i) => reserve(actor, keys[i], [201, 409])));
  const winner = results.findIndex((item) => item.id > 0);
  assert.ok(winner >= 0);
  assert.equal(results.filter((item) => item.id > 0).length, 1);
  const loser = 1 - winner;
  const reservation = results[winner].id;
  assert.equal((await reserve(actors[winner], keys[winner], 200)).id, reservation);
  assert.equal(await vagas(), 0);
  await get(student, A + path, 403);
  await post(student, B + path, {}, 403);
  const cancel = A + '/reservas/' + reservation;
  await request(actors[loser], 'DELETE', cancel, undefined, 403);
  await request(actors[winner], 'DELETE', cancel, undefined, 204);
  await request(actors[winner], 'DELETE', cancel, undefined, 204);
  assert.equal(await vagas(), 1);
  await request(owner, 'PUT', cancel + '/presenca', undefined, 409);
  const { id: next } = await reserve(actors[loser], randomUUID(), 201);
  const booking = A + '/reservas/' + next;
  await request(student, 'PUT', booking + '/presenca', undefined, 403);
  await request(teacher, 'PUT', booking + '/presenca', undefined, 204);
  await request(owner, 'PUT', booking + '/presenca', undefined, 204);
  await request(owner, 'DELETE', booking, undefined, 409);
  assert.equal(await vagas(), 0);
  assert.equal(sql('SELECT COUNT(*) FROM presencas'), '1');
  assert.equal(
    sql('SELECT u.subject FROM presencas p JOIN usuarios u ON u.id=p.usuario_id'),
    teacher
  );
  const booked = await get(teacher, A + path);
  assert.equal(booked.total, 2);
  assert.equal(booked.items.filter((item) => item.presenca && !item.cancelada).length, 1);
  const { id: other } = await post(owner, A + '/aulas', {
    ...data,
    capacidade: 4,
    inicio: fim,
    fim: new Date(Date.parse(fim) + 3600000).toISOString(),
  });
  const otherPath = A + '/aulas/' + other + '/reservas';
  await request(actors[winner], 'POST', otherPath, {}, 409, { 'Idempotency-Key': keys[winner] });
  const staffKey = { 'Idempotency-Key': randomUUID() };
  const staffReservation = (id) =>
    request(owner, 'POST', otherPath, { alunoId: id }, [200, 201], staffKey);
  const retried = await Promise.all([staffReservation(alunos[0]), staffReservation(alunos[0])]);
  assert.equal(retried[0].id, retried[1].id);
  await request(owner, 'POST', otherPath, { alunoId: alunos[1] }, 409, staffKey);
  await post(student, otherPath, { alunoId: alunos[1] }, 403);
  assert.equal((await get(owner, otherPath)).total, 1);
  const { id: past } = await post(owner, A + '/aulas', {
    ...data,
    inicio: '2020-02-01T10:00:00Z',
    fim: '2020-02-01T11:00:00Z',
  });
  await post(student, A + '/aulas/' + past + '/reservas', {}, 409);
  console.log(
    'Última vaga concorrente, repetição, cancelamento, lotação e presença única verificados.'
  );
}

async function checkTraining({
  A,
  B,
  request,
  owner,
  invite,
  second,
  student,
  teacher,
  treinadorId,
  exercicioId,
  alunos,
  get,
  post,
}) {
  await invite(alunos[5], 'outro-aluno');
  const prescricao = {
    nome: 'Treino costas',
    exercicios: [{ exercicioId, series: 3, repeticoes: 12, pesoGramas: 15000 }],
  };
  const { id: modeloId } = await post(teacher, A + '/modelos-treino', prescricao);
  const { id: outroExercicio } = await post(second, B + '/exercicios', { nome: 'Agachamento' });
  await request(
    teacher,
    'PUT',
    A + '/modelos-treino/' + modeloId,
    {
      nome: 'Alteração que deve ser revertida',
      exercicios: [
        prescricao.exercicios[0],
        { ...prescricao.exercicios[0], exercicioId: outroExercicio },
      ],
    },
    404
  );
  const alunoId = alunos[0];
  const { id: treinoId } = await post(owner, A + '/treinos', { alunoId, modeloId });
  const path = A + '/treinos/' + treinoId;
  const series = { exercicioId, serie: 1, repeticoes: 10, pesoGramas: 12000 };
  await get('outro-aluno', path, 403);
  await get(second, B + '/treinos/' + treinoId, 404);
  await post(student, path + '/series', { ...series, serie: 4 }, 400);
  await post(student, path + '/series', series);
  await post(student, path + '/series', series, 409);
  await request(
    teacher,
    'PUT',
    A + '/modelos-treino/' + modeloId,
    { ...prescricao, exercicios: [{ ...prescricao.exercicios[0], repeticoes: 15 }] },
    204
  );
  const treino = await get(student, path);
  assert.equal(treino.nome, prescricao.nome);
  assert.equal(treino.exercicios.length, 1);
  assert.equal(treino.exercicios[0].repeticoes, 12);
  assert.equal(treino.seriesRealizadas.length, 1);
  assert.equal(treino.seriesRealizadas[0].repeticoes, 10);
  assert.equal((await get(student, A + '/alunos/' + alunoId + '/treinos')).total, 1);
  const inicio = new Date(Date.now() + 172800000).toISOString();
  const fim = new Date(Date.parse(inicio) + 3600000).toISOString();
  const dados = { treinadorId, alunoId, inicio, fim, local: 'Sala 2' };
  const avaliacoes = A + '/avaliacoes';
  await post(owner, avaliacoes, { ...dados, inicio: '2027-01-02T10:00:00+24:00' }, 400);
  await post(
    owner,
    avaliacoes,
    { ...dados, inicio: '2027-01-02T10:00:00.0000001Z', fim: '2027-01-02T10:00:00.0000002Z' },
    400
  );
  const history = A + '/alunos/' + alunoId + '/avaliacoes';
  for (let i = 0; i < 6; i++) {
    const attempts = await Promise.all(
      [owner, teacher, owner, teacher].map((actor) => post(actor, avaliacoes, dados, [201, 409]))
    );
    assert.equal(attempts.filter((item) => item.id).length, 1);
    assert.equal(attempts.filter((item) => item.code === 'conflito').length, 3);
    const { id } = attempts.find((item) => item.id);
    await post(owner, avaliacoes, { ...dados, alunoId: alunos[1] }, 409);
    const list = await get(student, history);
    assert.equal(list.total, i + 1);
    assert.equal(list.items.filter((item) => !item.canceladaEm).length, 1);
    await request(owner, 'DELETE', avaliacoes + '/' + id, undefined, 204);
  }
  await post(owner, avaliacoes, { ...dados, alunoId: alunos[1] });
  await post(teacher, avaliacoes, {
    ...dados,
    inicio: fim,
    fim: new Date(Date.parse(fim) + 3600000).toISOString(),
  });
  await get('outro-aluno', history, 403);
  console.log('Treino, preservação de séries e bloqueio de avaliações sobrepostas verificados.');
}

export async function checkOperations(context) {
  await checkFinance(context);
  await checkBookings(context);
  await checkTraining(context);
}
