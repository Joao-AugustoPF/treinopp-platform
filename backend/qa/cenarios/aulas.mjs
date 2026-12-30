import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function testarAulas({
  A, B, owner, second, reception, student, alunos, invite, get, post, request, requestWithStatus, sql,
}) {
  const { id: treinadorId } = await post(owner, A + '/treinadores', {
    nome: 'Treinador da agenda', email: 'agenda-treinador@example.org',
  });
  const dadosAluno = {
    nome: 'Aluno da agenda', email: 'agenda-aluno@example.org',
    telefone: '11999998888', dataNascimento: '1995-01-01', maxReservas: 1,
  };
  const { id: alunoId } = await post(owner, A + '/alunos', dadosAluno);
  const ator = 'aluno-agenda';
  await invite(alunoId, ator);
  const base = Date.now() + 10 * 86400000;
  const hora = (h) => new Date(base + h * 3600000).toISOString();
  const aula = (h, extra = {}) => ({
    nome: 'Yoga da agenda', tipo: 'yoga', status: 'confirmed', treinadorId,
    inicio: hora(h), fim: hora(h + 1), capacidade: 3, local: 'Sala da agenda', ...extra,
  });
  const caminho = (id) => A + '/aulas/' + id;
  const reservar = (who, id, body, expected, key = randomUUID()) =>
    request(who, 'POST', caminho(id) + '/reservas', body, expected, { 'Idempotency-Key': key });
  const put = (who, path, body, expected) => request(who, 'PUT', path, body, expected);
  const del = (who, path, expected) => request(who, 'DELETE', path, undefined, expected);

  const { id } = await post(reception, A + '/aulas', aula(0));
  const criada = await get(student, caminho(id));
  assert.equal(criada.tipo, 'yoga');
  assert.equal(criada.status, 'confirmed');
  assert.ok(criada.criadoEm && criada.atualizadoEm);
  assert.equal(criada.vagas, 3);
  await get(second, B + '/aulas/' + id, 404);
  await put(student, caminho(id), aula(0), 403);
  await del(student, caminho(id), 403);
  await put(second, B + '/aulas/' + id, aula(0), 404);
  await del(second, B + '/aulas/' + id, 404);
  await post(owner, A + '/aulas', aula(0), 409);
  await put(reception, caminho(id), aula(0, { nome: 'Yoga alterada', tipo: 'funcional' }), 200);
  const consulta = (extras) => A + '/aulas?' + new URLSearchParams({ inicio: hora(0), fim: hora(4), ...extras });
  const filtrada = await get(owner, consulta({ q: 'alterada', tipo: 'funcional', status: 'confirmed', treinadorId }));
  assert.equal(filtrada.total, 1);
  assert.equal(filtrada.items[0].id, id);
  await get(owner, consulta({ tipo: 'pilates' }), 400);
  await get(owner, consulta({ status: 'desconhecido' }), 400);
  await get(owner, consulta({ treinadorId: 0 }), 400);
  await get(owner, consulta({ q: '\0' }), 400);
  await get(owner, consulta({}) + '&tipo=yoga&tipo=outro', 400);

  const { id: adjacente } = await post(owner, A + '/aulas', aula(1, { nome: 'Aula adjacente' }));
  await put(owner, caminho(adjacente), aula(0), 409);
  const avaliacao = (h) => ({
    treinadorId, alunoId, inicio: hora(h), fim: hora(h + 1), local: 'Sala da agenda',
  });
  await post(owner, A + '/avaliacoes', avaliacao(0), 409);
  const { id: av } = await post(owner, A + '/avaliacoes', avaliacao(2));
  await post(owner, A + '/aulas', aula(2), 409);
  await del(owner, A + '/avaliacoes/' + av, 204);
  const { id: liberada } = await post(owner, A + '/aulas', aula(2));
  await del(owner, caminho(liberada), 200);
  await post(owner, A + '/avaliacoes', avaliacao(2));

  const disputa = await Promise.all([
    requestWithStatus(owner, 'POST', A + '/aulas', aula(4), [201, 409]),
    requestWithStatus(owner, 'POST', A + '/avaliacoes', avaliacao(4), [201, 409]),
  ]);
  assert.deepEqual(disputa.map((r) => r.status).sort(), [201, 409]);
  if (disputa[0].status === 201) await del(owner, caminho(disputa[0].body.id), 200);
  else await del(owner, A + '/avaliacoes/' + disputa[1].body.id, 204);

  const chaves = [randomUUID(), randomUUID()];
  const reservas = await Promise.all([
    requestWithStatus(ator, 'POST', caminho(id) + '/reservas', {}, [201, 409], { 'Idempotency-Key': chaves[0] }),
    requestWithStatus(ator, 'POST', caminho(adjacente) + '/reservas', {}, [201, 409], { 'Idempotency-Key': chaves[1] }),
  ]);
  assert.deepEqual(reservas.map((r) => r.status).sort(), [201, 409]);
  const vencedor = reservas[0].status === 201 ? id : adjacente;
  const indice = vencedor === id ? 0 : 1;
  assert.equal((await reservar(ator, vencedor, {}, 200, chaves[indice])).id, reservas[indice].body.id);
  const { id: testeStatus } = await post(owner, A + '/aulas', aula(6));
  assert.ok(Number.isSafeInteger(alunoId));
  for (const status of ['inativo', 'bloqueado', 'pendente']) {
    sql(`UPDATE alunos SET status='${status}' WHERE id=${alunoId}`);
    await reservar(owner, testeStatus, { alunoId }, 409);
    await reservar(ator, testeStatus, {}, 409);
    assert.equal((await reservar(ator, vencedor, {}, 200, chaves[indice])).id, reservas[indice].body.id);
  }
  sql(`UPDATE alunos SET status='ativo' WHERE id=${alunoId}`);
  sql(`UPDATE treinadores SET status='inativo' WHERE id=${treinadorId}`);
  await post(owner, A + '/aulas', aula(7), 409);
  sql(`UPDATE treinadores SET status='ativo' WHERE id=${treinadorId}`);

  const reservaId = reservas.find((r) => r.status === 201).body.id;
  await reservar(owner, vencedor, { alunoId: alunos[6] }, 201);
  await put(owner, caminho(vencedor), aula(vencedor === id ? 0 : 1, { capacidade: 1 }), 409);
  const presenca = A + '/reservas/' + reservaId + '/presenca';
  await put(owner, presenca, undefined, 204);
  await put(owner, caminho(vencedor), aula(vencedor === id ? 0 : 1), 409);
  const cancelada = await del(reception, caminho(vencedor), 200);
  assert.equal(cancelada.status, 'cancelled');
  assert.equal(cancelada.vagas, 0);
  assert.equal((await del(owner, caminho(vencedor), 200)).status, 'cancelled');
  await put(owner, presenca, undefined, 409);
  await reservar(owner, vencedor, { alunoId: alunos[7] }, 409);
  const historico = await get(owner, caminho(vencedor) + '/reservas');
  assert.ok(historico.items.some((r) => r.id === reservaId && r.presenca && !r.cancelada && r.nomeAluno === dadosAluno.nome));
  assert.ok(historico.items.some((r) => r.cancelada && !r.presenca));

  const ativas = await get(ator, A + '/minhas-reservas?cancelada=false');
  assert.ok(!ativas.items.some((r) => r.aulaId === vencedor));
  const passadas = await get(ator, A + '/minhas-reservas?cancelada=true');
  assert.ok(passadas.items.some((r) => r.id === reservaId && r.presenca));
  const previsao = { treinadorId, inicio: hora(13), fim: hora(20), proximas: true, pageSize: 1 };
  for (let h = 13; h < 18; h++) {
    const indisponivel = await post(owner, A + '/aulas', aula(h));
    await del(owner, caminho(indisponivel.id), 200);
  }
  const seguinte = await post(owner, A + '/aulas', aula(18, { status: 'scheduled' }));
  const visiveis = await get(reception, consulta(previsao));
  assert.equal(visiveis.total, 1);
  assert.equal(visiveis.items[0].id, seguinte.id);
  assert.equal((await get(owner, consulta({ ...previsao, proximas: false }))).total, 6);
  await get(owner, consulta({ proximas: 'sim' }), 400);
  await get(owner, consulta(previsao) + '&proximas=false', 400);

  const passado = {
    ...aula(8), nome: 'Aula concluída',
    inicio: new Date(Date.now() - 7200000).toISOString(), fim: new Date(Date.now() - 3600000).toISOString(),
  };
  const { id: concluida } = await post(owner, A + '/aulas', passado);
  assert.equal((await get(owner, caminho(concluida))).status, 'completed');
  await put(owner, caminho(concluida), aula(8), 409);
  await del(owner, caminho(concluida), 409);
  const emCurso = {
    ...aula(9), nome: 'Aula em curso',
    inicio: new Date(Date.now() - 600000).toISOString(), fim: new Date(Date.now() + 600000).toISOString(),
  };
  const { id: andamento } = await post(owner, A + '/aulas', emCurso);
  assert.equal((await get(owner, caminho(andamento))).status, 'in_progress');
  await del(owner, caminho(andamento), 409);

  // A disputa entre cancelamento e reserva nunca deixa uma reserva ativa sem presença.
  const { id: corrida } = await post(owner, A + '/aulas', aula(10));
  await Promise.all([
    requestWithStatus(owner, 'DELETE', caminho(corrida), undefined, 200),
    requestWithStatus(owner, 'POST', caminho(corrida) + '/reservas', { alunoId: alunos[8] }, [201, 409]),
  ]);
  const final = await get(owner, caminho(corrida) + '/reservas');
  assert.ok(final.items.every((r) => r.cancelada));
  console.log('Aulas, filtros, horários compartilhados, limites e cancelamento concorrente verificados.');
}
