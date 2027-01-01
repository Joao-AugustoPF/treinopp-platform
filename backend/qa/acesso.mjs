import assert from 'node:assert/strict';

async function provisionReception(me, post, owner, A) {
  const subject = 'recepcao-A';
  const token = await post(owner, A + '/equipe/convites', { papel: 'recepcao' });
  await post(subject, '/equipe/aceitar', token, 204);
  assert.deepEqual((await me(subject)).vinculos[0].papeis, ['recepcao']);
  return subject;
}

export async function checkAccess({ request, token }) {
  const owner = 'gestor';
  const second = 'segunda';
  const student = 'aluno-A';
  const teacher = 'treinador-A';
  const get = (actor, path, expected) => request(actor, 'GET', path, undefined, expected);
  const post = (actor, path, body, expected = 201) => request(actor, 'POST', path, body, expected);
  const me = (actor) => get(actor, '/me');
  await get(null, '/me', 401);
  for (const jwt of [
    token(owner, { exp: 1 }),
    token(owner, { aud: 'outro' }),
    token(owner, { iss: 'https://outro.invalid' }),
    token(owner, {}, 'JWT'),
    'incorreto',
  ]) {
    await request(null, 'GET', '/me', undefined, 401, { Authorization: 'Bearer ' + jwt });
  }
  const admin = await me(owner);
  assert.deepEqual(admin.vinculos, []);
  const { id: a } = await post(owner, '/academias', { nome: 'Academia A' });
  const { id: b } = await post(second, '/academias', {
    nome: 'Academia B',
    fuso: 'America/Sao_Paulo',
  });
  const A = '/academias/' + a,
    B = '/academias/' + b;
  assert.notEqual(a, b);
  // Esta unidade exercita reservas e treinos com pagamentos externos. A regra
  // padrão e as mudanças de política têm cobertura em acesso-atividades.mjs.
  const politica = A + '/matriculas/regras';
  const regras = await get(owner, politica);
  assert.equal(regras.acessoAluno, 'em_dia');
  await request(owner, 'PUT', politica, { ...regras, acessoAluno: 'vinculo' }, 200);
  assert.equal((await get(owner, A)).nome, 'Academia A');
  assert.ok(
    (await me(owner)).vinculos.some((v) => v.academiaId === a && v.papeis.includes('admin'))
  );
  await get(second, A, 403);
  await get(owner, B + '/alunos', 403);
  await post(owner, '/academias', { nome: 'Outra', adminId: 1 }, 400);
  await post(owner, A + '/alunos', {}, 400);
  const aluno = (i) => ({
    nome: 'Pessoa ' + i,
    email: 'p' + i + '@example.org',
    telefone: '11999992222',
    dataNascimento: '1998-10-10',
  });
  const alunos = [];
  for (let i = 0; i < 23; i++) alunos.push((await post(owner, A + '/alunos', aluno(i))).id);
  assert.equal(new Set(alunos).size, 23);
  await post(owner, A + '/alunos', aluno(1), 409);
  await post(second, B + '/alunos', aluno(1));
  const ids = [];
  for (const [page, count] of [10, 10, 3, 0].entries()) {
    const list = await get(owner, A + '/alunos?page=' + page + '&pageSize=10');
    assert.equal(list.total, 23);
    assert.equal(list.items.length, count);
    ids.push(...list.items.map((row) => row.id));
  }
  assert.deepEqual(new Set(ids), new Set(alunos));
  assert.equal((await get(owner, A + '/alunos?q=Pessoa%201&pageSize=2')).total, 11);
  assert.equal((await get(owner, A + '/alunos?q=%25')).total, 0);
  await get(owner, A + '/alunos?pageSize=101', 400);
  await get(owner, A + '/alunos?page=-1', 400);
  await post(second, B + '/alunos/' + alunos[0] + '/convites', {}, 404);
  const invite = async (id, who) => {
    const { token } = await post(owner, A + '/alunos/' + id + '/convites', {});
    assert.ok(token);
    await post(who, '/convites/aceitar', { token }, 204);
    await post('outra-pessoa', '/convites/aceitar', { token }, [400, 403, 404, 409, 410]);
  };
  const pathInvite = A + '/alunos/' + alunos[3] + '/convites';
  const antigo = await post(owner, pathInvite, {});
  const novo = await post(owner, pathInvite, {});
  await post('participante-1', '/convites/aceitar', antigo, [404, 409]);
  const claims = await Promise.all(
    ['participante-1', 'participante-2'].map((who) =>
      post(who, '/convites/aceitar', novo, [204, 409])
    )
  );
  assert.equal(claims.filter((v) => v === undefined).length, 1);
  await invite(alunos[0], student);
  await invite(alunos[1], teacher);
  const trainerUser = await me(teacher);
  const { id: treinadorId } = await post(owner, A + '/treinadores', {
    nome: 'Professor',
    email: 'docente@example.org',
    usuarioId: trainerUser.id,
  });
  await post(
    second,
    B + '/treinadores',
    { nome: 'Outro', email: 'outro@example.org', usuarioId: trainerUser.id },
    [400, 403, 404, 409]
  );
  await post(student, A + '/exercicios', { nome: 'Sem acesso' }, 403);
  const { id: exercicioId } = await post(teacher, A + '/exercicios', { nome: 'Remada' });
  await post(teacher, A + '/exercicios', { nome: ' remada ' }, 409);
  assert.equal((await get(student, A + '/exercicios')).total, 709);
  assert.equal((await get(second, B + '/exercicios')).total, 708);
  assert.equal((await get(student, A + '/treinadores')).items[0].email, undefined);
  await get(student, A + '/alunos', 403);
  await get(student, B, 403);
  const reception = await provisionReception(me, post, owner, A);
  assert.equal((await get(reception, A + '/alunos')).total, 23);
  await get(reception, B + '/alunos', 403);
  await request(reception, 'DELETE', A + '/vinculos/' + admin.id, undefined, 403);
  const revoked = 'aluno-revogado';
  await invite(alunos[2], revoked);
  const before = await me(revoked);
  await request(owner, 'DELETE', A + '/vinculos/' + before.id, undefined, 204);
  await get(revoked, A, 403);
  assert.deepEqual((await me(revoked)).vinculos, []);
  const outro = await post(owner, A + '/alunos/' + alunos[4] + '/convites', {});
  await post(revoked, '/convites/aceitar', outro, [403, 409]);
  await get(revoked, A, 403);
  await get(student, A + '/exercicios?q=%00', 400);
  await get(owner, A + '/alunos?q=%00', 400);
  console.log('Identidade, isolamento, 23 alunos, convite, revogação e catálogo verificados.');
  return {
    owner,
    reception,
    second,
    student,
    teacher,
    treinadorId,
    exercicioId,
    alunos,
    invite,
    A,
    B,
    get,
    post,
    me,
  };
}
