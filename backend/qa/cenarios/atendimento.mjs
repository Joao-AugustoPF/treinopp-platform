import assert from 'node:assert/strict';

export default async function testarAtendimento054({ owner, second, student, post, get, request,
  requestWithStatus, me, sql, wa, evolution }) {
  const academia = await post(owner, '/academias', { nome: 'Atendimento 054' });
  const outra = await post(second, '/academias', { nome: 'Outro atendimento 054' });
  const A = '/academias/' + academia.id, B = '/academias/' + outra.id;
  const base = A + '/whatsapp', numero = academia.id;
  const donoId = (await me(owner)).id;
  const recepcao = 'wa054-recepcao', professorA = 'wa054-professor-a', professorB = 'wa054-professor-b';
  const convite = async (ator, papel, treinadorId) => {
    const token = await post(owner, A + '/equipe/convites', { papel, ...(treinadorId && { treinadorId }) });
    await post(ator, '/equipe/aceitar', token, 204);
    return (await me(ator)).id;
  };
  const recepcaoId = await convite(recepcao, 'recepcao');
  const criarTreinador = async (ator, sufixo) => {
    const treinador = await post(owner, A + '/treinadores', {
      nome: 'Treinador 054 ' + sufixo, email: 'treinador054' + sufixo + '@example.org',
    });
    return { treinadorId: treinador.id, usuarioId: await convite(ator, 'treinador', treinador.id) };
  };
  const treA = await criarTreinador(professorA, 'a'), treB = await criarTreinador(professorB, 'b');
  const aluno = async (sufixo, telefone, treinadorId) => post(owner, A + '/alunos', {
    nome: 'Aluno 054 ' + sufixo, email: 'aluno054' + sufixo + '@example.org', telefone,
    dataNascimento: '1995-01-01', treinadorId,
  });
  const telefone = '+5511900004054', contato = await aluno('a', telefone, treA.treinadorId);
  const contatoB = await aluno('b', '+5511900004154', treB.treinadorId);
  const listar = (ator, query = '') => get(ator, base + '/conversas' + query);
  const detalhe = (ator, id, query = '', status = 200) => get(ator, base + '/conversas/' + id + query, status);
  const acao = (ator, id, acao, estadoEsperado, responsavelEsperadoId, responsavelId, status = 200) =>
    request(ator, 'POST', base + '/conversas/' + id + '/acao',
      { acao, estadoEsperado, responsavelEsperadoId, ...(responsavelId && { responsavelId }) }, status);
  const modo = (valor) => request(owner, 'PUT', base + '/distribuicao', { modo: valor });
  const disponivel = (ator, valor) => request(ator, 'PUT', base + '/equipe/disponibilidade', { disponivel: valor });
  const injetar = async (dados) => {
    const r = await wa.injetar(wa.api, wa.mensagem(dados));
    assert.equal(r.status, 200);
  };
  const descobrir = async (alunoId) => {
    const r = await listar(owner, '?alunoId=' + alunoId);
    assert.equal(r.total, 1);
    return r.items[0];
  };
  const agora = Math.floor(Date.now() / 1000);
  const query = (texto) => Number(sql(texto));

  assert.deepEqual(await get(owner, base + '/distribuicao'), { modo: 'manual' });
  await get(recepcao, base + '/distribuicao', 403);
  await request(recepcao, 'PUT', base + '/distribuicao', { modo: 'manual' }, 403);
  await request(owner, 'PUT', base + '/distribuicao', { modo: 'outro' }, 400);
  await get(student, base + '/equipe', 403);
  const equipe = await get(recepcao, base + '/equipe');
  assert.deepEqual(new Set(equipe.items.map(x => x.usuarioId)), new Set([donoId, recepcaoId, treA.usuarioId, treB.usuarioId]));
  assert.ok(equipe.items.every(x => !('email' in x) && x.disponivel && x.carga === 0));
  await request(professorA, 'PUT', base + '/equipe/disponibilidade', {}, 400);
  await get(owner, base + '/conversas?minhas=sim', 400);
  await get(owner, base + '/conversas?alunoId=0', 400);
  await get(owner, base + '/conversas?pageSize=101', 400);
  await get(second, base + '/conversas', 403);

  let conectado = false;
  try {
    await wa.conectar(request, owner, A);
    conectado = true;
    const original = wa.mensagem({ from: telefone, texto: 'Primeira mensagem', timestamp: agora - 120 });
    for (let i = 0; i < 2; i++) assert.equal((await wa.injetar(wa.api, original)).status, 200);
    let conversa = await descobrir(contato.id);
    const id = conversa.id;
    assert.equal(conversa.alunoNome, 'Aluno 054 a');
    assert.equal(conversa.provedor, 'oficial');
    assert.equal(conversa.responsavelId, null);
    assert.equal(conversa.bloqueio, null);
    assert.equal((await listar(professorA)).total, 0);
    await detalhe(professorA, id, '', 403);
    await detalhe(second, id, '', 403);
    await get(second, B + '/whatsapp/conversas/' + id, 404);
    await request(second, 'POST', B + '/whatsapp/conversas/' + id + '/acao',
      { acao: 'assumir', estadoEsperado: 'aberta', responsavelEsperadoId: null }, 404);
    const detalheInicial = await detalhe(recepcao, id, '?pageSize=1');
    assert.equal(detalheInicial.mensagens.total, 1);
    assert.equal(detalheInicial.mensagens.items[0].direcao, 'entrada');
    assert.equal(detalheInicial.mensagens.items[0].autorId, null);
    assert.equal((await detalhe(owner, id, '?page=1&pageSize=1')).mensagens.items.length, 0);

    const disputa = await Promise.all([owner, recepcao].map(ator =>
      requestWithStatus(ator, 'POST', base + '/conversas/' + id + '/acao',
        { acao: 'assumir', estadoEsperado: 'aberta', responsavelEsperadoId: null }, [200, 409])));
    assert.deepEqual(disputa.map(x => x.status).sort(), [200, 409]);
    conversa = (await detalhe(owner, id)).conversa;
    assert.ok([donoId, recepcaoId].includes(conversa.responsavelId));
    await acao(owner, id, 'transferir', 'aberta', conversa.responsavelId, treA.usuarioId);
    await acao(professorA, id, 'enfileirar', 'aberta', treA.usuarioId);
    assert.equal((await detalhe(owner, id)).conversa.responsavelId, null);
    await acao(owner, id, 'transferir', 'aberta', null, treA.usuarioId);
    assert.equal((await listar(professorA, '?minhas=true')).total, 1);
    await detalhe(professorB, id, '', 403);
    await acao(recepcao, id, 'transferir', 'aberta', treA.usuarioId, donoId, 403);
    await acao(owner, id, 'transferir', 'aberta', treA.usuarioId, treB.usuarioId, 409);
    await acao(professorA, id, 'transferir', 'aberta', treA.usuarioId, treB.usuarioId, 409);
    await acao(owner, id, 'encerrar', 'aberta', null, undefined, 409);
    const enviada = await request(professorA, 'POST', base + '/conversas/' + id + '/mensagens',
      { texto: 'Resposta 054' }, 200, { 'Idempotency-Key': 'atendimento-054' });
    assert.equal(enviada.estado, 'enviada');
    const historico = (await detalhe(recepcao, id, '?pageSize=1')).mensagens;
    assert.equal(historico.total, 2);
    assert.equal(historico.items[0].autorId, treA.usuarioId);
    assert.equal(historico.items[0].direcao, 'saida');
    assert.equal((await detalhe(owner, id, '?page=1&pageSize=1')).mensagens.items[0].conteudo, 'Primeira mensagem');
    await acao(professorA, id, 'encerrar', 'aberta', treA.usuarioId);
    await acao(professorA, id, 'reabrir', 'encerrada', treA.usuarioId);
    assert.equal((await detalhe(owner, id)).conversa.responsavelId, null);
    await acao(owner, id, 'transferir', 'aberta', null, treA.usuarioId);
    await acao(professorA, id, 'encerrar', 'aberta', treA.usuarioId);
    await injetar({ from: telefone, timestamp: agora - 180, texto: 'Atrasada' });
    assert.equal((await detalhe(owner, id)).conversa.estado, 'encerrada');

    // O modo manual conserva a escolha válida na entrada e devolve à fila se indisponível.
    await injetar({ from: telefone, timestamp: Math.floor(Date.now() / 1000) + 10, texto: 'Retorno manual' });
    conversa = (await detalhe(owner, id)).conversa;
    assert.equal(conversa.estado, 'aberta');
    assert.equal(conversa.responsavelId, treA.usuarioId);
    await disponivel(professorA, false);
    await acao(professorA, id, 'encerrar', 'aberta', treA.usuarioId);
    await injetar({ from: telefone, timestamp: Math.floor(Date.now() / 1000) + 20, texto: 'Retorno à fila' });
    assert.equal((await detalhe(owner, id)).conversa.responsavelId, null);
    await disponivel(professorA, true);
    await acao(owner, id, 'transferir', 'aberta', null, treA.usuarioId);
    await acao(professorA, id, 'encerrar', 'aberta', treA.usuarioId);

    await modo('treinador');
    await injetar({ from: telefone, timestamp: Math.floor(Date.now() / 1000) + 30, texto: 'Reabertura' });
    conversa = (await detalhe(owner, id)).conversa;
    assert.equal(conversa.estado, 'aberta');
    assert.equal(conversa.responsavelId, treA.usuarioId);
    await disponivel(professorA, false);
    await acao(professorA, id, 'encerrar', 'aberta', treA.usuarioId);
    await injetar({ from: telefone, timestamp: Math.floor(Date.now() / 1000) + 40, texto: 'Novo atendimento' });
    conversa = (await detalhe(owner, id)).conversa;
    assert.ok([donoId, recepcaoId].includes(conversa.responsavelId));
    await acao(owner, id, 'transferir', 'aberta', conversa.responsavelId, treA.usuarioId, 409);
    await injetar({ from: '+5511900004154', timestamp: agora - 60 });
    const conversaB = await descobrir(contatoB.id);
    assert.equal(conversaB.responsavelId, treB.usuarioId);
    await disponivel(professorB, false);
    await disponivel(owner, true);
    await modo('menor_carga');
    for (let i = 0; i < 6; i++) await injetar({ from: '+55119000042' + String(i).padStart(2, '0'), timestamp: agora - 3600 });
    const cargas = (await get(owner, base + '/equipe')).items;
    assert.equal(cargas.find(x => x.usuarioId === treA.usuarioId).disponivel, false);
    assert.equal(cargas.find(x => x.usuarioId === treB.usuarioId).disponivel, false);
    assert.ok(Math.abs(cargas.find(x => x.usuarioId === donoId).carga - cargas.find(x => x.usuarioId === recepcaoId).carga) <= 1);
    const antes = query('SELECT count(*) FROM wa_conversas WHERE academia_id=' + numero + ' AND responsavel_id=' + treA.usuarioId + " AND estado='aberta'");
    assert.equal(antes, 0);
    await request(owner, 'DELETE', A + '/vinculos/' + recepcaoId, undefined, 204);
    await get(recepcao, base + '/conversas', 403);
    await injetar({ from: '+5511900004354', timestamp: agora - 26 * 3600, texto: 'Contato antigo' });
    let pagina = await listar(owner, '?pageSize=100');
    let antiga = pagina.items.find(x => x.telefone === '+5511900004354');
    assert.equal(antiga.responsavelId, donoId);
    assert.equal(antiga.bloqueio, 'janela');
    await injetar({ from: '+5511900004454', texto: 'PARAR' });
    pagina = await listar(owner, '?pageSize=100');
    const optout = pagina.items.find(x => x.telefone === '+5511900004454');
    assert.equal(optout.bloqueio, 'opt_out');
    await request(owner, 'DELETE', base, undefined, 204);
    conectado = false;
    assert.equal((await detalhe(owner, id)).conversa.bloqueio, 'desconectado');

    await evolution.parear(request, owner, A);
    conectado = true;
    assert.equal((await evolution.conectar(A, '+5511900004554')).status, 200);
    const evento = evolution.mensagem({ from: telefone, timestamp: agora - 26 * 3600 });
    for (let i = 0; i < 2; i++) assert.equal((await evolution.injetar(evolution.api, A, evento)).status, 200);
    pagina = await listar(owner, '?pageSize=100');
    const nova = pagina.items.find(x => x.provedor === 'evolution' && x.telefone === telefone);
    assert.ok(nova);
    assert.equal(nova.responsavelId, donoId);
    assert.equal(nova.bloqueio, null);
    assert.equal((await detalhe(owner, nova.id)).mensagens.total, 1);
  } finally {
    if (conectado) await request(owner, 'DELETE', base, undefined, 204);
  }
  const personal = await post(owner, '/academias', {
    nome: 'Personal 054', tipo: 'personal', emailProfissional: 'personal054@example.org',
  });
  assert.deepEqual(await get(owner, '/academias/' + personal.id + '/whatsapp/distribuicao'), { modo: 'treinador' });
  console.log('Atendimento 054: caixa, equipe, distribuição e provedores verificados.');
}
