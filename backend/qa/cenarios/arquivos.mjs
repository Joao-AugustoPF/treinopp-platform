import assert from 'node:assert/strict';

// Imagem PNG de 16 × 16 e vídeo MP4 de dois quadros, gerados para o ensaio.
export const imagem = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAANUlEQVQoFZXBAQEAAAABIL72f4MNqsijyKPIo8ijyKPIo8ijyKPIo8ijyKPIo8ijyKPIo8hjeroS0UezU3QAAAAASUVORK5CYII=', 'base64');
export const video = Buffer.from('AAAAHGZ0eXBpc29tAAACAGlzb21pc28ybXA0MQAAAAhmcmVlAAAAKm1kYXQAAAGzABAHAAABthYHGCPbfgAAAbMAEAcAAAG2HgcYkbcjAAADMG1vb3YAAABsbXZoZAAAAAAAAAAAAAAAAAAAA+gAAAPoAAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAJbdHJhawAAAFx0a2hkAAAAAwAAAAAAAAAAAAAAAQAAAAAAAAPoAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAQAAAAEAAAAAAAJGVkdHMAAAAcZWxzdAAAAAAAAAABAAAD6AAAAAAAAQAAAAAB021kaWEAAAAgbWRoZAAAAAAAAAAAAAAAAAAAQAAAAEAAVcQAAAAAAC1oZGxyAAAAAAAAAAB2aWRlAAAAAAAAAAAAAAAAVmlkZW9IYW5kbGVyAAAAAX5taW5mAAAAFHZtaGQAAAABAAAAAAAAAAAAAAAkZGluZgAAABxkcmVmAAAAAAAAAAEAAAAMdXJsIAAAAAEAAAE+c3RibAAAANpzdHNkAAAAAAAAAAEAAADKbXA0dgAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAQABAASAAAAEgAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABj//wAAAGBlc2RzAAAAAAOAgIBPAAEABICAgEEgEQAAAAAABAAAAAEQBYCAgC8AAAGwAQAAAbWJEwAAAQAAAAEgAMSNiAAVAIQCFGMAAAGyTGF2YzYxLjE5LjEwMAaAgIABAgAAABRidHJ0AAAAAAAABAAAAAEQAAAAGHN0dHMAAAAAAAAAAQAAAAIAACAAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAACAAAAAQAAABRzdHN6AAAAAAAAABEAAAACAAAAFHN0Y28AAAAAAAAAAQAAACwAAABhdWR0YQAAAFltZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAACxpbHN0AAAAJKl0b28AAAAcZGF0YQAAAAEAAAAATGF2ZjYxLjcuMTAw', 'base64');

export default async function arquivos({ A, B, owner, second, teacher, treinadorId, reception, student, alunos, request, get, post, me, invite, sql, media }) {
  const enviar = (quem, academia, dados, tipo, status = 201) =>
    request(quem, 'POST', academia + '/arquivos', dados, status, { 'Content-Type': tipo });
  const link = (quem, academia, id, status = 200) => get(quem, academia + '/arquivos/' + id + '/link', status);
  const { id: foto } = await enviar(student, A, imagem, 'image/png');
  await enviar(student, A, imagem, 'image/jpeg', 400);
  await enviar(student, A, Buffer.from('texto'), 'text/plain', 415);
  await enviar(student, A, Buffer.alloc(10 * 1024 * 1024 + 1), 'image/png', 413);
  await enviar(student, A, video, 'video/mp4', 403);
  const { id: videoId } = await enviar(teacher, A, video, 'video/mp4');
  const { id: outraFoto } = await enviar(second, B, imagem, 'image/png');
  await request(student, 'PATCH', A + '/perfil', { fotoId: outraFoto }, 404);
  await request(student, 'PATCH', A + '/perfil', { fotoId: foto, privacidade: { publicProfile: false } });
  await link(owner, A, foto, 404);
  await link(second, B, foto, 404);
  const { url } = await link(student, A, foto);
  const resposta = await media(url);
  assert.equal(resposta.status, 200);
  assert.equal(resposta.headers.get('content-type'), 'image/png');
  assert.equal(resposta.headers.get('cache-control'), 'no-store');
  assert.equal(resposta.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await resposta.arrayBuffer()), imagem);
  const trecho = await media(url, { headers: { Range: 'bytes=0-7' } });
  assert.equal(trecho.status, 206);
  assert.equal((await trecho.arrayBuffer()).byteLength, 8);
  sql('UPDATE links_arquivos SET expira_em=clock_timestamp()-interval \'1 second\' WHERE arquivo_id=' + foto);
  assert.equal((await media(url)).status, 404);
  await request(student, 'PATCH', A + '/perfil', { privacidade: { publicProfile: true } });
  await link(owner, A, foto);

  const { id: alunoRevogado } = await post(owner, A + '/alunos', {
    nome: 'Perfil revogável QA', email: 'arquivo-revogavel@example.org', telefone: '11999998888', dataNascimento: '1995-01-01',
  });
  const revogado = 'arquivo-revogavel';
  await invite(alunoRevogado, revogado);
  const { id: fotoRevogada } = await enviar(revogado, A, imagem, 'image/png');
  await request(revogado, 'PATCH', A + '/perfil', { fotoId: fotoRevogada });
  await link(student, A, fotoRevogada);
  const contaRevogada = await me(revogado);
  await request(owner, 'DELETE', A + '/vinculos/' + contaRevogada.id, undefined, 204);
  await link(student, A, fotoRevogada, 404);

  const dadosAluno = { nome: 'Aluno foto QA', email: 'foto-aluno@example.org', telefone: '11999998888', dataNascimento: '1995-01-01' };
  const { id: fotoCadastro } = await enviar(reception, A, imagem, 'image/png');
  const { id: fotoAdmin } = await enviar(owner, A, imagem, 'image/png');
  const { id: alunoFoto } = await post(reception, A + '/alunos', { ...dadosAluno, treinadorId, fotoId: fotoCadastro });
  for (const area of ['/central/alunos', '/historico/alunos']) {
    const rota = A + area + '?q=Aluno%20foto%20QA';
    assert.equal((await get(owner, rota)).items[0].fotoId, fotoCadastro);
    const carteira = await get(teacher, rota);
    assert.equal(carteira.items[0].id, alunoFoto);
    assert.equal(carteira.items[0].fotoId, undefined);
    await get(second, rota, 403);
  }
  const alunoPath = A + '/alunos/' + alunoFoto;
  const putAluno = (quem, dados, status = 204) => request(quem, 'PUT', alunoPath, { ...dadosAluno, ...dados }, status);
  assert.equal((await get(owner, alunoPath)).fotoId, fotoCadastro);
  assert.equal((await get(teacher, alunoPath)).fotoId, undefined);
  const listaTreinador = await get(teacher, A + '/alunos?q=Aluno%20foto%20QA');
  assert.equal(listaTreinador.items[0].id, alunoFoto);
  assert.equal(listaTreinador.items[0].fotoId, undefined);
  assert.equal((await get(reception, A + '/alunos?q=Aluno%20foto%20QA')).items[0].fotoId, fotoCadastro);
  await request(reception, 'PATCH', A + '/perfil', { fotoId: fotoCadastro }, 404);
  // Simula referência legada dupla para conferir a autorização na leitura.
  await request(reception, 'PATCH', A + '/perfil', { nome: 'Recepção QA', privacidade: { publicProfile: true } });
  const recepcaoId = (await me(reception)).id;
  const academiaFotoId = Number(A.split('/').at(-1));
  sql(`ALTER TABLE perfis_sociais DISABLE TRIGGER perfis_foto_exclusiva;
    UPDATE perfis_sociais SET foto_id=${fotoCadastro} WHERE academia_id=${academiaFotoId} AND usuario_id=${recepcaoId};`);
  try {
    await link(student, A, fotoCadastro, 404);
    await link(teacher, A, fotoCadastro, 404);
    await link(owner, A, fotoCadastro);
  } finally {
    sql(`UPDATE perfis_sociais SET foto_id=NULL WHERE academia_id=${academiaFotoId} AND usuario_id=${recepcaoId};
      ALTER TABLE perfis_sociais ENABLE TRIGGER perfis_foto_exclusiva;`);
  }

  await link(teacher, A, fotoCadastro, 404);
  await link(student, A, fotoCadastro, 404);
  await link(owner, A, fotoCadastro);
  await link(reception, A, fotoAdmin, 404);
  await putAluno(reception, { fotoId: fotoAdmin }, 404);
  await request(owner, 'PATCH', A + '/perfil', { nome: 'Gestão QA', fotoId: fotoAdmin });
  const capa = (ator, capaId, anteriorId, status = 204) =>
    request(ator, 'PUT', A + '/capa', { capaId, anteriorId }, status);
  const { id: primeira } = await enviar(owner, A, imagem, 'image/png');
  const { id: segunda } = await enviar(owner, A, imagem, 'image/png');
  const anterior = await get(owner, A);
  await request(owner, 'PUT', A + '/capa', {}, 400);
  await capa(second, primeira, null, 403);
  await capa(reception, primeira, null, 403);
  await capa(student, primeira, null, 403);
  await capa(owner, fotoAdmin, null, 404);
  await capa(owner, outraFoto, null, 404);
  await capa(owner, fotoCadastro, null, 404);
  await capa(owner, videoId, null, 404);
  await capa(owner, primeira, null);
  await capa(owner, primeira, null);
  assert.deepEqual(await get(student,A), { ...anterior, capaId: primeira, atualizadoEm: (await get(owner,A)).atualizadoEm });
  await link(student, A, primeira);
  await link(second, B, primeira, 404);
  await request(owner, 'PATCH', A + '/perfil', { fotoId: primeira }, 404);
  await putAluno(owner, { fotoId: primeira }, 404);
  await capa(owner, segunda, null, 409);
  await capa(owner, segunda, primeira);
  await link(student, A, primeira, 404);
  await link(student, A, segunda);
  await capa(owner, null, primeira, 409);
  await capa(owner, null, segunda);
  await link(student, A, segunda, 404);
  assert.equal((await get(owner,A)).capaId, undefined);
  await putAluno(owner, { fotoId: fotoAdmin }, 404);
  await request(owner, 'PATCH', A + '/perfil', { fotoId: null });
  const feed = A + '/comunidade/publicacoes';
  const publicado = await post(owner, feed, { conteudo: 'Foto social QA', midiaId: fotoAdmin });
  await putAluno(owner, { fotoId: fotoAdmin }, 404);
  await request(owner, 'DELETE', feed + '/' + publicado.id, undefined, 204);

  await putAluno(reception, { fotoId: outraFoto }, 404);
  const { id: videoAdmin } = await enviar(owner, A, video, 'video/mp4');
  const treinador = { nome: 'Treinador com foto', email: 'treinador-foto@example.org' };
  const { id: imagemTreinador } = await enviar(owner, A, imagem, 'image/png');
  const { id: treinadorFoto } = await post(owner, A + '/treinadores', { ...treinador, fotoId: imagemTreinador });
  const caminho = A + '/treinadores/' + treinadorFoto;
  const editarFoto = (dados, codigo = 204) => request(owner, 'PUT', caminho, { ...treinador, ...dados }, codigo);
  await editarFoto({});
  assert.equal((await get(reception, caminho)).fotoId, imagemTreinador);
  assert.equal((await get(student, caminho)).fotoId, undefined);
  assert.equal((await get(student, caminho)).fotoAgendaId, undefined);
  await link(reception, A, imagemTreinador);
  await link(student, A, imagemTreinador, 404);
  await editarFoto({ fotoAgendaId: outraFoto }, 409);
  await editarFoto({ fotoAgendaId: 0 }, 400);
  await request(student, 'PUT', caminho, { ...treinador, fotoAgendaId: imagemTreinador }, 403);
  await editarFoto({ fotoAgendaId: imagemTreinador });
  await editarFoto({});
  const retrato = await get(student, caminho);
  assert.equal(retrato.fotoAgendaId, imagemTreinador);
  assert.equal(retrato.fotoId, undefined);
  assert.equal(retrato.email, undefined);
  assert.deepEqual(retrato.diasAvaliacao, []);
  const lista = await get(student, A + '/treinadores?status=ativo&pageSize=100');
  assert.equal(lista.items.find((t) => t.id === treinadorFoto).fotoAgendaId, imagemTreinador);
  assert.equal((await media((await link(student, A, imagemTreinador)).url)).status, 200);
  await link(second, B, imagemTreinador, 404);
  await editarFoto({ status: 'ferias' });
  assert.equal((await get(student, caminho)).fotoAgendaId, undefined);
  await link(student, A, imagemTreinador, 404);
  await editarFoto({ fotoAgendaId: null });
  await link(student, A, imagemTreinador, 404);
  await editarFoto({ fotoAgendaId: imagemTreinador });
  await request(owner, 'PATCH', A + '/perfil', { fotoId: imagemTreinador }, 404);
  await putAluno(owner, { fotoId: imagemTreinador }, 404);
  for (const fotoId of [fotoCadastro, outraFoto, videoAdmin]) await editarFoto({ fotoId }, 404);
  await editarFoto({ fotoId: -1 }, 400);
  await editarFoto({ fotoId: imagemTreinador, foto: 'https://example.org/a.png' }, 400);
  await editarFoto({ fotoId: null });
  assert.equal((await get(student, caminho)).fotoAgendaId, undefined);
  assert.equal((await get(owner, caminho)).fotoId, undefined);
  await link(reception, A, imagemTreinador, 404);
  await editarFoto({ fotoId: imagemTreinador });
  await link(student, A, imagemTreinador, 404);
  await putAluno(owner, { fotoId: videoAdmin }, 404);
  for (const fotoId of [0, -1, '1', 1.5]) await putAluno(reception, { fotoId }, 400);
  await putAluno(reception, {});
  assert.equal((await get(owner, alunoPath)).fotoId, fotoCadastro);
  const academiaId = Number(A.split('/').at(-1));
  const recepcionista = (await me(reception)).id;
  sql(`DELETE FROM papeis_do_vinculo WHERE academia_id=${academiaId} AND usuario_id=${recepcionista} AND papel='recepcao'`);
  sql(`INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel) VALUES (${academiaId},${recepcionista},'treinador') ON CONFLICT DO NOTHING`);
  try {
    await link(reception, A, fotoCadastro, 404);
    await link(teacher, A, fotoCadastro, 404);
  } finally {
    sql(`DELETE FROM papeis_do_vinculo WHERE academia_id=${academiaId} AND usuario_id=${recepcionista} AND papel='treinador'`);
    sql(`INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel) VALUES (${academiaId},${recepcionista},'recepcao') ON CONFLICT DO NOTHING`);
  }
  sql(`UPDATE arquivos_privados SET criado_em=clock_timestamp()-interval '2 days' WHERE id=${fotoCadastro}`);
  sql(`UPDATE links_arquivos SET expira_em=clock_timestamp()-interval '1 second' WHERE arquivo_id=${fotoCadastro}`);
  await enviar(owner, A, imagem, 'image/png');
  assert.equal(sql(`SELECT count(*) FROM arquivos_privados WHERE id=${fotoCadastro}`), '1');
  await putAluno(owner, { fotoId: fotoAdmin });
  assert.equal((await get(owner, alunoPath)).fotoId, fotoAdmin);
  await request(owner, 'PATCH', A + '/perfil', { fotoId: fotoAdmin }, 404);
  await request(owner, 'POST', feed, { conteudo: 'Foto privada QA', midiaId: fotoAdmin }, 404);
  await putAluno(owner, { fotoId: null });
  assert.equal((await get(owner, alunoPath)).fotoId, undefined);

  const exercicios = A + '/exercicios';
  await post(owner, exercicios, { nome: 'Vídeo inválido QA', videoId: foto }, 404);
  await post(owner, exercicios, { nome: 'Vídeo cruzado QA', videoId: outraFoto }, 404);
  await post(owner, exercicios, { nome: 'Vídeo de terceiro QA', videoId }, 404);
  const { id: exercicioId } = await post(teacher, exercicios, { nome: 'Vídeo QA 024', videoId });
  const { id: outroExercicio } = await post(owner, exercicios, { nome: 'Outro exercício QA 024' });
  await request(owner, 'PUT', exercicios + '/' + outroExercicio, { nome: 'Outro exercício QA 024', videoId }, 404);
  await request(owner, 'PUT', exercicios + '/' + exercicioId, { nome: 'Vídeo QA 024', videoId }, 204);
  assert.equal((await get(student, exercicios + '/' + exercicioId)).videoId, videoId);
  const { id: modeloId } = await post(owner, A + '/modelos-treino', {
    nome: 'Treino com vídeo QA 024', exercicios: [{ exercicioId, series: 1, repeticoes: 10, pesoGramas: 0 }],
  });
  const { id: treinoId } = await post(owner, A + '/treinos', { alunoId: alunos[0], modeloId });
  await request(owner, 'PUT', exercicios + '/' + exercicioId, { nome: 'Vídeo QA 024' }, 204);
  assert.equal((await get(student, A + '/treinos/' + treinoId)).exercicios[0].videoId, videoId);
  const videoLink = await link(student, A, videoId);
  const videoResposta = await media(videoLink.url, { headers: { Range: 'bytes=0-15' } });
  assert.equal(videoResposta.status, 206);
  assert.equal(videoResposta.headers.get('content-type'), 'video/mp4');

  const { id: orfao } = await enviar(student, A, imagem, 'image/png');
  sql(`UPDATE arquivos_privados SET criado_em=clock_timestamp()-interval '2 days' WHERE id IN (${orfao},${foto},${videoId})`);
  await enviar(student, A, imagem, 'image/png');
  assert.equal(sql(`SELECT count(*) FROM arquivos_privados WHERE id=${orfao}`), '0');
  assert.equal(sql(`SELECT count(*) FROM arquivos_privados WHERE id IN (${foto},${videoId})`), '2');
  console.log('Arquivos privados, privacidade, expiração, vídeo e limpeza verificados.');
}
