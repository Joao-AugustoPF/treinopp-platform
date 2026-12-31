import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

export default async function testarAvisos({ A, B, owner, second, student, teacher, treinadorId, alunos, reception, request, get, post, sql, me, connection, rodada }) {
  const caixa = A + '/notificacoes';
  const corpo = { titulo: 'Comunicado de ensaio', mensagem: 'Mensagem de ensaio', tipo: 'info' };
  const enviar = (quem, path, body, chave, status = 201) =>
    request(quem, 'POST', path, body, status, chave ? { 'Idempotency-Key': chave } : {});
  const alterar = (quem, metodo, path, body, status = 204) => request(quem, metodo, path, body, status);
  await enviar(student, caixa, corpo, 'sem-permissao', 403);
  await enviar(owner, caixa, corpo, undefined, 400);
  await enviar(owner, caixa, { ...corpo, tipo: 'outro' }, 'invalido', 400);
  const criado = await enviar(owner, caixa, corpo, 'aviso-027');
  assert.equal((await enviar(owner, caixa, corpo, 'aviso-027')).id, criado.id);
  await enviar(owner, caixa, { ...corpo, titulo: 'Diferente' }, 'aviso-027', 409);
  const outro = await enviar(reception, caixa, corpo, 'aviso-027');
  assert.notEqual(outro.id, criado.id);
  await get(second, caixa, 403);
  await get('aluno-revogado', caixa, 403);
  await get(student, B + '/notificacoes', 403);
  await get(student, caixa + '?tipo=outro', 400);
  await get(student, caixa + '?pageSize=101', 400);
  const lista = await get(student, caixa + '?q=ensaio&tipo=info&pageSize=100');
  assert.ok(lista.items.length >= 2);
  assert.ok(lista.items.every((n) => n.tipo === 'info' && !n.lida));
  assert.equal(lista.naoLidas, lista.total);
  assert.deepEqual(lista.porTipo, { info: lista.total, success: 0, warning: 0, error: 0 });
  const reduzida = await get(student, caixa + '?q=ensaio&tipo=info&pageSize=1');
  assert.equal(reduzida.items.length, 1);
  assert.equal(reduzida.naoLidas, lista.total);
  assert.deepEqual(reduzida.porTipo, lista.porTipo);
  await get(student, caixa + '?lida=sim', 400);
  await get(student, caixa + '?lida=true&lida=true', 400);
  const id = lista.items[0].id;
  await alterar(owner, 'PUT', caixa + '/' + id, undefined, 404);
  await alterar(student, 'PUT', caixa + '/' + id);
  assert.equal((await get(student, caixa + '?pageSize=100')).items.find((n) => n.id === id).lida, true);
  const lidas = await get(student, caixa + '?lida=true&q=ensaio');
  assert.equal(lidas.naoLidas, 0);
  assert.deepEqual(lidas.items.map((item) => item.id), [id]);
  const pendentes = await get(student, caixa + '?lida=false&q=ensaio&tipo=info');
  assert.equal(pendentes.total, lista.total - 1);
  assert.equal(pendentes.naoLidas, pendentes.total);
  await alterar(student, 'PUT', caixa);
  await alterar(student, 'DELETE', caixa + '/' + id);
  await alterar(student, 'DELETE', caixa);
  assert.equal((await get(student, caixa)).total, 0);
  await get(student, A + '/comunicados', 403);
  const historico = await get(owner, A + '/comunicados?pageSize=100');
  assert.ok(historico.items.some((c) => c.id === criado.id && c.canceladoEm === null));
  await alterar(second, 'DELETE', B + '/comunicados/' + criado.id, undefined, 404);
  await alterar(reception, 'DELETE', A + '/comunicados/' + criado.id, undefined, 403);
  await alterar(owner, 'DELETE', A + '/comunicados/' + criado.id);
  assert.ok((await get(owner, A + '/comunicados?pageSize=100')).items.find((c) => c.id === criado.id).canceladoEm);

  const dispositivo = A + '/dispositivos';
  const token = { token: 'ExpoPushToken[ensaio-local-027]' };
  await alterar(student, 'PUT', dispositivo, { token: 'invalido' }, 400);
  await alterar(student, 'PUT', dispositivo, token);
  await alterar(student, 'PUT', dispositivo, token);
  await alterar(second, 'PUT', B + '/dispositivos', token);
  await alterar(student, 'DELETE', dispositivo, token);
  const segundaAcademia = B.split('/').at(-1);
  assert.equal(sql('SELECT count(*) FROM dispositivos_avisos WHERE academia_id=' + segundaAcademia + ' AND ativo'), '1');
  await alterar(second, 'DELETE', B + '/dispositivos', token);
  await alterar('aluno-revogado', 'PUT', dispositivo, token, 403);
  await alterar('aluno-revogado', 'DELETE', dispositivo, token, 403);

  // A visibilidade é reavaliada quando o perfil muda depois da publicação.
  const seguir = A + '/comunidade/treinadores/' + treinadorId + '/seguimento';
  const anterior = await post(teacher, A + '/comunidade/publicacoes', { conteudo: 'Antes de seguir', notificar: true });
  await alterar(student, 'PUT', seguir);
  const publicacao = await post(teacher, A + '/comunidade/publicacoes', { conteudo: 'Ensaio', notificar: true });
  const usuario = (await me(student)).id;
  const eventos = (origem, id) => sql(`SELECT count(*) FROM eventos_avisos WHERE origem='${origem}' AND referencia=${id} AND usuario_id=${usuario}`);
  assert.equal(eventos('comunidade', anterior.id), '0');
  assert.notEqual(eventos('comunidade', publicacao.id), '0');
  const avisosDoAluno = (q) => get(student, caixa + '?q=' + encodeURIComponent(q));
  await alterar(student, 'PUT', dispositivo, token);
  await Promise.all([rodada('api'), rodada('api')]);
  const mural = await avisosDoAluno('Há uma nova publicação');
  assert.equal(mural.total, 1, 'a caixa deve funcionar sem processo de push e sem duplicação');
  assert.equal(mural.naoLidas, 1);
  assert.equal(sql('SELECT count(*) FROM entregas_avisos WHERE aviso_id=' + mural.items[0].id), '0');
  await alterar(student, 'DELETE', dispositivo, token);
  await request(teacher, 'PATCH', A + '/perfil', { privacidade: { publicProfile: false } });
  assert.equal(eventos('comunidade', publicacao.id), '0');
  assert.equal((await avisosDoAluno('Há uma nova publicação')).total, 0);
  await request(teacher, 'PATCH', A + '/perfil', { privacidade: { publicProfile: true } });
  await alterar(student, 'DELETE', seguir);

  // A baixa retira a cobrança da seleção de lembretes, inclusive após sua criação.
  const plano = await post(owner, A + '/planos', { nome: 'Plano avisos', valorCentavos: 1000, duracaoMeses: 1 });
  const assinatura = await post(owner, A + '/assinaturas', { alunoId: alunos[0], planoId: plano.id, inicio: '2001-01-01' });
  const mensalidade = await post(owner, A + '/assinaturas/' + assinatura.id + '/mensalidades', { competencia: '2001-01' });
  assert.notEqual(eventos('cobranca', mensalidade.id), '0');
  await rodada('api');
  const cobrancas = (await avisosDoAluno('cobrança pendente')).total;
  assert.ok(cobrancas > 0);
  await post(reception, A + '/mensalidades/' + mensalidade.id + '/pagamentos', { forma: 'pix' });
  assert.equal(eventos('cobranca', mensalidade.id), '0');
  assert.equal((await avisosDoAluno('cobrança pendente')).total, cobrancas - 1);
  // O cancelamento individual não gera aviso de cancelamento de aula.
  const base = Date.now() + 60 * 86400000;
  const aula = async (hora) => post(owner, A + '/aulas', {
    nome: 'Aula avisos', tipo: 'yoga', status: 'confirmed', treinadorId,
    inicio: new Date(base + hora * 3600000).toISOString(),
    fim: new Date(base + (hora + 1) * 3600000).toISOString(), capacidade: 3, local: 'Sala de ensaio',
  });
  const primeira = await aula(0);
  const segundaAula = await aula(1);
  const reservar = (id) => request(student, 'POST', A + '/aulas/' + id + '/reservas', {}, 201,
    { 'Idempotency-Key': 'avisos-027-' + id });
  const reserva = await reservar(primeira.id);
  const individual = await reservar(segundaAula.id);
  await alterar(student, 'DELETE', A + '/reservas/' + individual.id);
  await request(reception, 'DELETE', A + '/aulas/' + primeira.id, undefined, 200);
  await request(reception, 'DELETE', A + '/aulas/' + segundaAula.id, undefined, 200);
  assert.notEqual(eventos('aula', reserva.id), '0');
  assert.equal(eventos('aula', individual.id), '0');
  await rodada('api');
  const canceladas = await avisosDoAluno('Uma aula reservada foi cancelada');
  assert.equal(canceladas.total, 1);
  await alterar(student, 'DELETE', caixa + '/' + canceladas.items[0].id);
  await rodada('api');
  assert.equal((await avisosDoAluno('Uma aula reservada foi cancelada')).total, 0);

  // A conexão fica somente no ambiente do processo de ensaio.
  assert.ok(connection, 'Conexão descartável obrigatória');
  try {
    execFileSync('go', ['test', '-tags', 'treinopp_qa', '-count=1', '-run', '^TestFilaPostgres$', './internal/avisos'], {
      env: { ...process.env, TREINOPP_AVISOS_QA: '1', TREINOPP_AVISOS_QA_URL: connection },
      stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000,
    });
  } catch {
    throw new Error('O ensaio PostgreSQL de avisos falhou. Execute TestFilaPostgres no ambiente descartável para diagnóstico.');
  }
  assert.ok((await me(student)).id);
  console.log('Caixa, comunicados, isolamento e transferência de dispositivo verificados.');
}
