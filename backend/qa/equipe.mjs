import assert from 'node:assert/strict';

export async function checkTeam({
  A,
  B,
  post,
  get,
  me,
  request,
  owner,
  student,
  second,
  teacher,
  treinadorId,
  alunos,
  sql,
}) {
  const invitations = A + '/equipe/convites';
  const accept = '/equipe/aceitar';
  await post(student, invitations, { papel: 'recepcao' }, 403);
  await post(owner, invitations, { papel: 'admin' }, 400);
  await post(owner, invitations, { papel: 'treinador', treinadorId }, 409);
  const { id: trainer } = await post(owner, A + '/treinadores', {
    nome: 'Nova treinadora',
    email: 'nova@example.org',
  });
  await post(second, B + '/equipe/convites', { papel: 'treinador', treinadorId: trainer }, 404);
  const invitation = () => post(owner, invitations, { papel: 'treinador', treinadorId: trainer });
  const replaced = await invitation(),
    current = await invitation();
  await post('nova', accept, replaced, [404, 409]);
  await post('nova', accept, current, 204);
  const newTeacher = await me('nova');
  assert.equal(newTeacher.vinculos[0].treinadorId, trainer);
  assert.equal(newTeacher.vinculos[0].alunoId, undefined);
  assert.deepEqual(newTeacher.vinculos[0].papeis, ['treinador']);
  const reception = () => post(owner, invitations, { papel: 'recepcao' });
  const expired = await reception();
  sql(
    "UPDATE convites_equipe SET criado_em=now()-interval '1 day',expira_em=now()-interval '1 minute' WHERE usado_em IS NULL"
  );
  await post('fora-do-prazo', accept, expired, [404, 409]);
  const other = await reception();
  const responses = await Promise.all(
    ['pessoa1', 'pessoa2'].map((who) => post(who, accept, other, [204, 409]))
  );
  assert.equal(responses.filter((x) => x === undefined).length, 1);
  const winner = responses[0] === undefined ? 'pessoa1' : 'pessoa2';
  const { id } = await me(winner);
  await get(winner, A + '/alunos');
  await get(winner, A + '/equipe', 403);
  await get(student, A + '/equipe', 403);
  const roster = await get(owner, A + '/equipe');
  assert.equal(roster.items.find((item) => item.treinadorId === trainer)?.nome, 'Nova treinadora');
  assert.ok(roster.items.every((item) => !('email' in item)));
  assert.ok(
    roster.items.some((entry) => entry.usuarioId === id && entry.papeis.includes('recepcao'))
  );
  await request(owner, 'DELETE', A + '/vinculos/' + id, undefined, 204);
  await get(winner, A + '/alunos', 403);
  await post(winner, accept, await reception(), 409);
  await request(owner, 'DELETE', A + '/vinculos/' + (await me(owner)).id, undefined, 403);
  const { id: bId } = await post(second, '/academias', { nome: 'Expiração do emissor' });
  const disabled = await post(second, '/academias/' + bId + '/equipe/convites', {
    papel: 'recepcao',
  });
  const anotherId = (await me(second)).id;
  assert.ok(Number.isSafeInteger(anotherId) && Number.isSafeInteger(bId));
  sql('UPDATE vinculos SET ativo=false WHERE academia_id=' + bId + ' AND usuario_id=' + anotherId);
  await post('recepcao-invalida', accept, disabled, 403);
  assert.deepEqual((await me('recepcao-invalida')).vinculos, []);
  const dual = (await me(teacher)).vinculos[0];
  assert.equal(dual.alunoId, alunos[1]);
  assert.equal(dual.treinadorId, treinadorId);
  assert.equal((await me(student)).vinculos[0].alunoId, alunos[0]);
  const path = A + '/minhas-reservas';
  await get(owner, path, 403);
  await get(student, B + '/minhas-reservas', 403);
  const own = await get(student, path);
  assert.ok(own.total > 0);
  const primeiroInicio = own.items.at(-1).inicio;
  const futuras = await get(student, path + '?inicio=' + encodeURIComponent(primeiroInicio));
  assert.deepEqual(futuras.items, own.items.toReversed());
  for (const cancelada of [true, false]) {
    const filtradas = await get(student, path + '?cancelada=' + cancelada + '&pageSize=1');
    const esperadas = own.items.filter((r) => r.cancelada === cancelada);
    assert.equal(filtradas.total, esperadas.length);
    assert.deepEqual(filtradas.items, esperadas.slice(0, 1));
  }
  await get(student, path + '?inicio=ontem', 400);
  await get(student, path + '?cancelada=sim', 400);
  await get(student, path + '?cancelada=true&cancelada=false', 400);
  const mine = await get(teacher, path);
  assert.ok(mine.total > 0);
  assert.ok(mine.items.every((r) => own.items.every((x) => r.id !== x.id)));
  const admins = await Promise.all(['dupla1', 'dupla2'].map(me));
  const academiaDupla = await post('dupla1', '/academias', { nome: 'Dois gestores' });
  const idAcademia = academiaDupla.id,
    idOutro = admins[1].id;
  assert.ok(Number.isSafeInteger(idAcademia) && Number.isSafeInteger(idOutro));
  sql(
    'INSERT INTO vinculos (academia_id,usuario_id) VALUES (' +
      idAcademia +
      ',' +
      idOutro +
      '); INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel) VALUES (' +
      idAcademia +
      ',' +
      idOutro +
      ",'admin')"
  );
  const revogacoes = await Promise.all(
    ['dupla1', 'dupla2'].map((who, i) =>
      request(
        who,
        'DELETE',
        '/academias/' + idAcademia + '/vinculos/' + admins[1 - i].id,
        undefined,
        [204, 403]
      )
    )
  );
  assert.equal(revogacoes.filter((x) => x === undefined).length, 1);
  assert.equal(sql('SELECT count(*) FROM vinculos WHERE ativo AND academia_id=' + idAcademia), '1');
  console.log('Equipe, revogação, convites e reservas individuais verificados.');
}
