import assert from 'node:assert/strict';

export default async function cadastro({ A, B, owner, second, teacher, reception, student, request, post, get, me }) {
  const academia = { nome: 'Academia A', fuso: 'America/Sao_Paulo', telefone: '11912345678',
    endereco: { logradouro: 'Rua do Teste', numero: '42', cidade: 'São Paulo', estado: 'SP', cep: '01001000' },
    latitude: -23.55, longitude: -46.63 };
  const put = (actor, path, body, status = 204) => request(actor, 'PUT', path, body, status);
  const del = (actor, path, status = 204) => request(actor, 'DELETE', path, undefined, status);
  await put(owner, A, academia);
  const a = await get(owner, A);
  assert.equal(a.endereco.numero, '42');
  assert.equal(a.latitude, -23.55);
  assert.ok(a.criadoEm && a.atualizadoEm);
  await put(reception, A, academia, 403);
  await put(owner, A, { ...academia, latitude: 91 }, 400);
  await put(second, A, academia, 403);

  const trainerData = { nome: 'Instrutora de cadastro', email: 'cadastro-t@example.org',
    telefone: '11987654321', dataNascimento: '1990-01-02', cpf: '12345678901',
    endereco: { logradouro: 'Rua Privada', numero: '11' }, status: 'ativo',
    foto: 'https://example.org/foto.png', especialidades: ['Pilates'], biografia: 'Instrutora',
    certificacoes: ['Certificado'] };
  const { id: trainerId } = await post(owner, A + '/treinadores', trainerData);
  const trainerPath = A + '/treinadores/' + trainerId;
  assert.ok((await get(owner, A + '/especialidades')).includes('Pilates'));
  await get(reception, A + '/especialidades', 403);
  await get(second, A + '/especialidades', 403);
  const locais = A + '/locais-aula';
  const novoLocal = (quem, nome, status = 200) => request(quem, 'POST', locais, { nome }, status);
  await get(student, locais, 403);
  await get(second, locais, 403);
  await novoLocal(teacher, 'Outra sala', 403);
  await novoLocal(second, 'Outra sala', 403);
  await novoLocal(owner, '   ', 400);
  await novoLocal(owner, 'a'.repeat(161), 400);
  assert.deepEqual(await novoLocal(owner, ' Sala   Verde '), { nome: 'Sala Verde' });
  assert.deepEqual(await novoLocal(reception, 'sala verde'), { nome: 'Sala Verde' });
  assert.equal((await get(reception, locais)).filter((local) => local === 'Sala Verde').length, 1);
  assert.ok(!(await get(second, B + '/locais-aula')).includes('Sala Verde'));
  assert.equal((await get(owner, trainerPath)).cpf, trainerData.cpf);
  const conferirDocumentos = (perfil, permitido) => {
    for (const campo of ['cpf', 'endereco', 'dataNascimento'])
      assert.deepEqual(perfil[campo], permitido ? trainerData[campo] : undefined);
  };
  const equipe = await get(teacher, trainerPath);
  conferirDocumentos(equipe, false);
  assert.equal(equipe.email, trainerData.email);
  assert.equal(equipe.telefone, trainerData.telefone);
  const listaEquipe = await get(teacher, A + '/treinadores?q=Instrutora%20de%20cadastro');
  assert.equal(listaEquipe.items[0].id, trainerId);
  conferirDocumentos(listaEquipe.items[0], false);
  const porEmail = A + '/treinadores?q=' + encodeURIComponent(trainerData.email);
  assert.equal((await get(reception, porEmail)).items[0].id, trainerId);
  assert.equal((await get(student, porEmail)).total, 0);
  const listaAdmin = await get(owner, A + '/treinadores?q=Instrutora%20de%20cadastro');
  conferirDocumentos(listaAdmin.items[0], true);
  conferirDocumentos(await get(reception, trainerPath), false);
  const publicTrainer = await get(student, trainerPath);
  for (const key of ['email', 'telefone', 'dataNascimento', 'cpf', 'endereco', 'usuarioId'])
    assert.equal(publicTrainer[key], undefined);
  await get(second, B + '/treinadores/' + trainerId, 404);
  await put(reception, trainerPath, trainerData, 403);
  await put(owner, trainerPath, { ...trainerData, usuarioId: 1 }, 400);
  await put(owner, trainerPath, { ...trainerData, nome: 'Instrutora atualizada' });
  assert.equal((await get(owner, A + '/treinadores?status=ativo&q=Instrutora')).total, 1);
  await get(owner, A + '/treinadores?status=desconhecido', 400);

  const alunoData = { nome: 'Aluno de cadastro', email: 'cadastro-a@example.org', telefone: '11912345678',
    dataNascimento: '1995-03-04', cpf: '12345678901', endereco: { logradouro: 'Rua Residencial', numero: '10' },
    treinadorId: trainerId, status: 'pendente', maxReservas: 3 };
  const { id: alunoId } = await post(reception, A + '/alunos', alunoData);
  const alunoPath = A + '/alunos/' + alunoId;
  const detail = await get(reception, alunoPath);
  assert.equal(detail.cpf, alunoData.cpf);
  assert.equal(detail.treinadorId, trainerId);
  assert.equal(detail.maxReservas, 3);
  const teacherView = await get(teacher, alunoPath);
  assert.equal(teacherView.cpf, undefined);
  assert.equal(teacherView.endereco, undefined);
  await get(student, alunoPath, 403);
  await get(second, B + '/alunos/' + alunoId, 404);
  await put(teacher, alunoPath, alunoData, 403);
  await put(reception, alunoPath, { ...alunoData, usuarioId: 1 }, 400);
  await put(reception, alunoPath, { ...alunoData, maxReservas: -1 }, 400);
  const { id: otherTrainer } = await post(second, B + '/treinadores', {
    nome: 'Instrutor de outra academia', email: 'outro-cadastro@example.org'
  });
  await put(reception, alunoPath, { ...alunoData, treinadorId: otherTrainer }, 404);
  await put(reception, alunoPath, { ...alunoData, status: 'ativo' });
  assert.equal((await get(owner, A + '/alunos?status=ativo&q=Aluno%20de%20cadastro')).total, 1);
  await get(owner, A + '/alunos?status=invalid', 400);
  await get(owner, A + '/alunos?orderBy=idade', 400);
  await get(owner, A + '/alunos?direction=asc&direction=desc', 400);
  const turma = await get(owner, A + '/alunos?treinadorId=' + trainerId + '&status=ativo&pageSize=1');
  assert.equal(turma.total, 1);
  assert.equal(turma.items[0].id, alunoId);
  assert.equal((await get(owner, A + '/alunos?treinadorId=' + otherTrainer)).total, 0);
  await get(owner, A + '/alunos?treinadorId=0', 400);
  await get(owner, A + '/alunos?treinadorId=1&treinadorId=2', 400);
  const porCriacao = A + '/alunos?orderBy=criadoEm&direction=desc&pageSize=1';
  const recente = (await get(owner, porCriacao)).items[0];
  const anterior = (await get(owner, porCriacao + '&page=1')).items[0];
  assert.equal(recente.id, alunoId);
  assert.notEqual(anterior.id, recente.id);
  assert.ok(Date.parse(anterior.criadoEm) <= Date.parse(recente.criadoEm));
  const porEstado = A + '/alunos?orderBy=status&direction=desc&status=ativo';
  const ativos = (await get(reception, porEstado + '&pageSize=3')).items;
  assert.equal(ativos.length, 3);
  assert.ok(ativos[0].id > ativos[1].id && ativos[1].id > ativos[2].id);
  assert.equal((await get(reception, porEstado + '&pageSize=1&page=2')).items[0].id, ativos[2].id);
  const invite = await post(owner, alunoPath + '/convites', {});
  await del(reception, alunoPath);
  assert.equal((await get(owner, alunoPath)).status, 'inativo');
  const inativo = await post(owner, alunoPath + '/convites', {}, 409);
  assert.equal(inativo.code, 'conflito');
  assert.match(inativo.message, /inativo/);
  await post('aceite-inativo-cadastro', '/convites/aceitar', invite, 409);
  await put(reception, alunoPath, { ...alunoData, status: 'bloqueado' });
  await post(owner, alunoPath + '/convites', {}, 409);
  await put(reception, alunoPath, { ...alunoData, status: 'ativo' });
  const fresh = await post(owner, alunoPath + '/convites', {});
  const inexistente = await post('titular-cadastro', '/convites/aceitar', { token: Buffer.alloc(32).toString('base64url') }, 404);
  assert.equal(inexistente.code, 'nao_encontrado');
  assert.match(inexistente.message, /convite completo/);
  const substituido = await post('titular-cadastro', '/convites/aceitar', invite, 409);
  assert.equal(substituido.code, 'conflito');
  assert.match(substituido.message, /código mais recente/);
  await post('titular-cadastro', '/convites/aceitar', fresh, 204);
  const vinculado = await post(owner, alunoPath + '/convites', {}, 409);
  assert.match(vinculado.message, /conta vinculada/);
  assert.equal((await get('titular-cadastro', alunoPath)).cpf, alunoData.cpf);

  const teamInvite = await post(owner, A + '/equipe/convites', { papel: 'treinador', treinadorId: trainerId });
  await del(owner, trainerPath);
  assert.equal((await get(owner, trainerPath)).status, 'inativo');
  await post('instrutor-cadastro', '/equipe/aceitar', teamInvite, [404, 409]);
  await post(owner, A + '/equipe/convites', { papel: 'treinador', treinadorId: trainerId }, 409);
  await put(owner, trainerPath, trainerData);
  const newInvite = await post(owner, A + '/equipe/convites', { papel: 'treinador', treinadorId: trainerId });
  await post('titular-cadastro', '/equipe/aceitar', newInvite, 204);
  conferirDocumentos(await get('titular-cadastro', trainerPath), true);
  const listaTitular = await get('titular-cadastro', A + '/treinadores?q=Instrutora%20de%20cadastro');
  assert.equal(listaTitular.items[0].cpf, trainerData.cpf);
  await del(owner, trainerPath);
  const roles = (await me('titular-cadastro')).vinculos[0].papeis;
  assert.ok(roles.includes('aluno') && !roles.includes('treinador'));
  await put(owner, trainerPath, trainerData);
  assert.ok((await me('titular-cadastro')).vinculos[0].papeis.includes('treinador'));
  assert.equal((await get(owner, trainerPath)).usuarioId, (await me('titular-cadastro')).id);

  const ex = { nome: 'Exercício de cadastro', descricao: 'Descrição inicial' };
  const { id: exerciseId } = await post(teacher, A + '/exercicios', ex);
  const exercisePath = A + '/exercicios/' + exerciseId;
  assert.equal((await get(student, exercisePath)).descricao, ex.descricao);
  await get(second, B + '/exercicios/' + exerciseId, 404);
  await put(student, exercisePath, ex, 403);
  await put(teacher, exercisePath, { ...ex, descricao: 'Nova descrição' });
  assert.equal((await get(owner, exercisePath)).descricao, 'Nova descrição');
  await del(student, exercisePath, 403);
  await del(teacher, exercisePath);
  assert.ok((await get(owner, exercisePath)).arquivadoEm);
  await put(owner, exercisePath, ex, 404);
  assert.equal((await get(owner, A + '/exercicios?q=Exerc%C3%ADcio%20de%20cadastro')).total, 0);
  console.log('Cadastros, privacidade, vínculos, convites e arquivamento verificados.');
}
