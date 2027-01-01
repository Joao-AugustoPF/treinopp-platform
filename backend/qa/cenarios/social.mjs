import assert from 'node:assert/strict';
import { imagem } from './arquivos.mjs';

export default async function testarSocial({
  A, B, owner, second, student, teacher, treinadorId, get, post, request, invite, sql,
}) {
  const patch = (who, path, body, status = 200) => request(who, 'PATCH', path, body, status);
  const put = (who, path, status = 200) => request(who, 'PUT', path, undefined, status);
  const del = (who, path, status = 204) => request(who, 'DELETE', path, undefined, status);
  const perfil = A + '/perfil';
  const { id: aluno } = await post(owner, A + '/alunos', {
    nome: 'Aluno social', email: 'social-aluno@example.org', telefone: '11999997777',
    dataNascimento: '1994-04-10', treinadorId,
  });
  const titular = 'social-aluno';
  await invite(aluno, titular);

  const { id: outroTreinador } = await post(owner, A + '/treinadores', {
    nome: 'Outro treinador social', email: 'social-treinador@example.org',
  });
  const convite = await post(owner, A + '/equipe/convites', { papel: 'treinador', treinadorId: outroTreinador });
  await post('social-treinador', '/equipe/aceitar', convite, 204);

  const inicial = await get(titular, perfil);
  assert.equal(inicial.privacidade.showProgress, true);
  const enviarFoto = async (quem) => request(quem, 'POST', A + '/arquivos', imagem, 201, { 'Content-Type': 'image/png' });
  const { id: foto } = await enviarFoto(titular);
  const { id: midia } = await enviarFoto(teacher);
  assert.equal(inicial.telefone, '11999997777');
  assert.equal(inicial.dataNascimento, '1994-04-10');
  const atualizado = await patch(titular, perfil, {
    nome: 'Nome social', fotoId: foto, telefone: '11999996666', dataNascimento: '1993-01-02',
    endereco: { logradouro: 'Rua social', cidade: 'São Paulo', estado: 'SP', cep: '01000-000' },
    preferencias: { darkMode: false, language: 'Português' },
    privacidade: { publicProfile: false, showProgress: false },
  });
  assert.equal(atualizado.fotoId, foto);
  assert.equal(atualizado.preferencias.darkMode, false);
  assert.equal(atualizado.preferencias.notifications, true);
  assert.equal(atualizado.privacidade.publicProfile, false);
  assert.equal(atualizado.endereco.cidade, 'São Paulo');
  assert.equal((await get(owner, A + '/alunos/' + aluno)).telefone, '11999996666');
  await patch(titular, perfil, { usuarioId: 1 }, 400);
  await patch(titular, perfil, { preferencias: { desconhecida: true } }, 400);
  await patch(titular, perfil, { dataNascimento: '2999-01-01' }, 400);
  await patch(owner, perfil, { telefone: '11999999999' }, 403);
  await get(second, B + '/perfil');
  await get(student, B + '/perfil', 403);
  const restaurado = await patch(titular, perfil, { fotoId: null, privacidade: { publicProfile: true } });
  assert.equal(restaurado.fotoId, null);
  assert.equal(restaurado.privacidade.showProgress, false);

  const feed = A + '/comunidade/publicacoes';
  await post(titular, feed, { midiaId: foto, notificar: true }, 403);
  await post(titular, feed, { conteudo: 'Sem imagem' }, 400);
  await post(titular, feed, { conteudo: 'https://example.org', midiaId: foto }, 400);
  await post(titular, feed, { midiaId: midia }, 404);
  await patch(titular, perfil, { privacidade: { publicProfile: false } });
  await post(titular, feed, { midiaId: foto }, 403);
  await patch(titular, perfil, { privacidade: { publicProfile: true } });
  const novo = await post(titular, feed, { conteudo: 'Treino feito!', midiaId: foto });
  assert.equal(novo.autor.papel, 'aluno');
  assert.equal(novo.autor.usuarioId, inicial.usuarioId);
  const meu = feed + '/' + novo.id;
  const comentarios = meu + '/comentarios';
  const comentar = (who, conteudo, chave, status = 201) =>
    request(who, 'POST', comentarios, { conteudo }, status, { 'Idempotency-Key': chave });
  const recados = async (who) => (await get(who, A + '/notificacoes?pageSize=100')).items
    .filter((item) => item.publicacaoId === novo.id);
  assert.equal((await get(teacher, meu)).comentarios, 0);
  await get(second, meu.replace(A, B), 404);
  await get(second, comentarios.replace(A,B), 404);
  await get(teacher, comentarios.replace(A,B), 403);
  await request(second,'POST',comentarios.replace(A,B),{conteudo:'invasão'},404,{'Idempotency-Key':'abc'});
  await post(teacher,comentarios,{conteudo:'sem chave'},400);
  await comentar(teacher, '   ', 'invalido',400);
  await comentar(teacher, 'A'.repeat(501), 'invalido',400);
  await comentar(teacher, 'https://example.org', 'invalido',400);
  await put(titular, meu+'/curtida');
  const proprio = await comentar(titular,'Valeu!', 'proprio');
  assert.equal((await recados(titular)).length,0);
  const [primeiro,reenvio]=await Promise.all([1,2].map(()=>comentar(teacher, '  Muito bom!  ', 'mensagem')));
  assert.equal(primeiro.id,reenvio.id);
  assert.equal(primeiro.conteudo,'Muito bom!');
  await comentar(teacher,'Outra mensagem', 'mensagem',409);
  await Promise.all([1,2].map(()=>put(teacher,meu+'/curtida')));
  const avisos=await recados(titular);
  assert.deepEqual(avisos.map(a=>a.titulo).sort(),['Nova curtida','Novo comentário']);
  assert.ok(avisos.every(a=>!a.lida && !a.mensagem.includes(primeiro.conteudo)));
  assert.equal((await recados(teacher)).length,0);
  const like=avisos.find(a=>a.titulo==='Nova curtida');
  await put(titular,A+'/notificacoes/'+like.id,204);
  await del(teacher,meu+'/curtida',200);
  assert.equal((await recados(titular)).length,1);
  await put(teacher,meu+'/curtida');
  assert.equal((await recados(titular)).find(a=>a.id===like.id).lida,true);
  const pag = await get(teacher,comentarios+'?pageSize=1');
  assert.equal(pag.total,2);
  assert.equal(pag.items[0].id,primeiro.id);
  assert.equal((await get(titular,meu)).comentarios,2);
  const cid = comentarios+'/'+primeiro.id;
  await del('social-treinador',cid,403);
  await del(second,cid.replace(A,B),404);
  await put(teacher,cid+'/denuncia',403);
  await put(titular,cid+'/denuncia',204);
  assert.equal((await get(titular,comentarios)).total,1);
  assert.equal((await recados(titular)).length,1);
  assert.equal((await get(owner,feed+'?denunciadas=true')).items[0].comentariosDenunciados,true);
  assert.equal((await get(owner,comentarios)).items[0].denunciado,true);
  await del(teacher,cid+'/denuncia',403);
  await del(owner,cid+'/denuncia');
  assert.equal((await get(owner,feed+'?denunciadas=true')).total,0);
  await del(teacher,cid);
  await del(titular,comentarios+'/'+proprio.id);
  const outro=await comentar(teacher,'Bom treino!', 'outro');
  await del(titular,comentarios+'/'+outro.id);
  assert.equal((await recados(titular)).length,1);
  await patch(teacher,perfil,{privacidade:{publicProfile:false}});
  await comentar(teacher,'Perfil privado','privado',403);
  assert.equal((await recados(titular))[0].mensagem,'Alguém curtiu sua publicação.');
  await patch(teacher,perfil,{privacidade:{publicProfile:true}});
  await patch(titular, meu, { conteudo: 'https://example.org', midiaId: foto }, 400);
  await put(titular, meu + '/denuncia', 404);
  await put(second, meu.replace(A, B) + '/denuncia', 404);
  await get(teacher, A + '/arquivos/' + foto + '/link');
  await put(teacher, meu + '/denuncia', 204);
  await put(teacher, meu + '/denuncia', 204);
  assert.ok(!(await get(teacher, feed)).items.some(p => p.id === novo.id));
  await get(teacher, A + '/arquivos/' + foto + '/link', 404);
  await get(titular, feed + '?denunciadas=true', 403);
  assert.equal((await get(owner, feed + '?denunciadas=true')).items[0].denunciada,true);
  assert.equal((await get(titular, feed)).items.find(p => p.id === novo.id).denunciada,undefined);
  await del(titular, meu + '/denuncia', 403);
  await del(owner, meu + '/denuncia');
  assert.equal((await get(owner, feed + '?denunciadas=true')).total,0);
  await get(teacher,comentarios,404);
  assert.equal((await recados(titular)).length,0);
  await del(titular, meu);
  await post(teacher, feed, {}, 400);
  await post(teacher, feed, { conteudo: '', midiaId: -1 }, 400);
  await post(teacher, feed, { conteudo: 'Não escolher autor', autorId: 1 }, 400);
  const publicado = await post(teacher, feed, { midiaId: midia, notificar: true });
  assert.equal(publicado.conteudo, '');
  assert.equal(publicado.midiaId, midia);
  assert.equal(publicado.autor.papel, 'treinador');
  assert.equal(sql('SELECT notificar FROM publicacoes_sociais WHERE id=' + publicado.id), 't');
  const path = feed + '/' + publicado.id;
  const page = await get(titular, feed + '?page=0&pageSize=1');
  assert.ok(page.total >= 1 && page.items.length === 1);
  await get(titular, feed + '?pageSize=101', 400);
  await put(titular, path.replace(A, B) + '/curtida', 403);
  await put(second, path.replace(A, B) + '/curtida', 404);
  await patch(titular, path, { conteudo: 'Sem permissão' }, 403);
  const editado = await patch(teacher, path, { conteudo: 'Publicação editada', midiaId: midia });
  assert.equal(editado.conteudo, 'Publicação editada');
  const curtida = await put(titular, path + '/curtida');
  const repetida = await put(titular, path + '/curtida');
  assert.equal(curtida.curtidas, repetida.curtidas);
  assert.equal(repetida.curtida, true);
  assert.equal((await get(teacher, feed)).items.find((p) => p.id === publicado.id).curtida, false);
  assert.equal((await del(titular, path + '/curtida', 200)).curtida, false);
  assert.equal((await del(titular, path + '/curtida', 200)).curtidas, curtida.curtidas - 1);

  await patch(teacher, perfil, { privacidade: { publicProfile: false } });
  await get(titular, A + '/arquivos/' + midia + '/link', 404);
  await get(teacher, A + '/arquivos/' + midia + '/link');
  assert.ok(!(await get(titular, feed)).items.some((p) => p.id === publicado.id));
  await put(titular, path + '/curtida', 404);
  await patch(owner, path, { conteudo: 'Oculta' }, 404);
  await patch(teacher, perfil, { privacidade: { publicProfile: true } });

  const trainers = A + '/comunidade/treinadores';
  const follow = trainers + '/' + treinadorId + '/seguimento';
  assert.ok((await get(titular, trainers)).items.some((t) => t.id === treinadorId));
  await put(titular, follow, 204);
  await put(titular, follow, 204);
  assert.equal((await get(titular, trainers)).items.find((t) => t.id === treinadorId).seguindo, true);
  await put(second, follow.replace(A, B), 404);
  await del(titular, follow);
  await del(titular, follow);
  assert.equal((await get(titular, trainers)).items.find((t) => t.id === treinadorId).seguindo, false);

  const bloqueios = A + '/comunidade/bloqueios';
  const bloquear = bloqueios + '/' + publicado.autor.usuarioId;
  await put(second, bloquear.replace(A, B), 404);
  await put(titular, bloqueios + '/' + inicial.usuarioId, 409);
  await put(titular, follow, 204);
  await put(titular, bloquear, 204);
  await put(titular, bloquear, 204);
  assert.equal((await get(titular,bloqueios)).total,1);
  assert.equal((await get(teacher,bloqueios)).total,0);
  assert.ok(!(await get(titular,feed)).items.some(p => p.id === publicado.id));
  assert.ok(!(await get(titular,trainers)).items.some(t => t.id === treinadorId));
  await put(titular, follow, 404);
  await put(titular, path + '/curtida',404);
  await get(titular, A + '/arquivos/' + midia + '/link',404);
  await del(titular, bloquear);
  assert.equal((await get(titular,trainers)).items.find(t => t.id === treinadorId).seguindo,false);
  await get(titular, A + '/arquivos/' + midia + '/link');

  const base = A + '/alunos/' + aluno;
  const metricas = base + '/metricas';
  const avaliacoes = base + '/avaliacoes-fisicas';
  const data = new Date(Date.now() - 60000).toISOString();
  const peso = { tipo: 'weight', valor: 76.5, unidade: 'kg', registradoEm: data };
  const gordura = { tipo: 'body_fat_pct', valor: 21, unidade: '%' };
  await get(student, metricas, 403);
  await get('social-treinador', metricas, 403);
  await get(owner, metricas, 403);
  await get(second, B + '/alunos/' + aluno + '/metricas', 404);
  await post(titular, metricas, peso, 403);
  await post(titular, avaliacoes, { data, metricas: [gordura] }, 403);
  await post(owner, metricas, peso, 403);
  await post(owner, avaliacoes, { data, metricas: [gordura] }, 403);
  assert.equal((await get(titular, metricas)).total, 0);
  assert.equal((await get(titular, avaliacoes)).total, 0);
  await post(teacher, metricas, { ...peso, unidade: 'cm' }, 400);
  await post(teacher, metricas, { ...peso, registradoEm: '2025-01-01' }, 400);
  await post('social-treinador', metricas, peso, 403);
  const registro = await post(teacher, metricas, peso);
  assert.equal(registro.valor, peso.valor);
  assert.equal((await get(teacher, metricas)).items[0].id, registro.id);
  await post(teacher, avaliacoes, { data, metricas: [gordura, gordura] }, 400);
  await post('social-treinador', avaliacoes, { data, metricas: [gordura] }, 403);
  const avaliacao = await post(teacher, avaliacoes, { data, metricas: [gordura], observacoes: 'Registro privado' });
  assert.equal(avaliacao.metricas[0].avaliacaoId, avaliacao.id);
  assert.equal((await get(titular, avaliacoes)).items[0].observacoes, 'Registro privado');
  assert.equal((await get(titular, metricas)).total, 2);
  await get(student, avaliacoes, 403);
  await get('social-treinador', avaliacoes, 403);
  assert.ok(!(JSON.stringify(await get(titular, feed))).includes('Registro privado'));
  await del(titular, path, 403);
  await del(teacher, path);
  await get(titular, feed + '?page=-1', 400);
  console.log('Perfil, comunidade e progresso privado verificados.');
}
