import assert from 'node:assert/strict';

export default async function testarWhatsApp({ A, B, owner, second, reception, student, teacher,
  get, request, post, sql, me, wa }) {
  const base = A + '/whatsapp';
  const put = (ator, caminho, corpo, status = 200) => request(ator, 'PUT', caminho, corpo, status);
  const academy = Number(A.split('/').at(-1));
  const query = (sqlText) => Number(sql(sqlText));
  const injetar = async (evento, options, expected = 200) => {
    const resposta = await wa.injetar(wa.api, evento, options);
    assert.equal(resposta.status, expected);
    return resposta.body;
  };
  const enviar = (ator, conversa, texto, chave, status = 200, academia = A) =>
    request(ator, 'POST', academia + '/whatsapp/conversas/' + conversa + '/mensagens',
      { texto }, status, chave ? { 'Idempotency-Key': chave } : {});

  const desconectado = { disponivel: true, conectado: false, provedor: 'evolution',
    disponivelEvolution: true, disponivelOficial: true };
  assert.deepEqual(await get(owner, base), desconectado);
  await get(student, base, 403);
  await get(second, base, 403);
  await put(reception, base, wa.config, 403);
  await put(owner, base, { ...wa.config, phoneNumberId: '123', extra: true }, 400);
  await wa.conectar(request, owner, A, { ...wa.config, phoneNumberId: '123' }, 400);
  const conectado = await wa.conectar(request, owner, A);
  assert.equal(conectado.phoneNumberId, wa.config.phoneNumberId);
  assert.equal(conectado.provedor, 'oficial');
  assert.equal(conectado.telefone, '+5511900000048');
  assert.equal(conectado.token, undefined);
  await wa.conectar(request, second, B, wa.config, 409);
  const girado = await wa.conectar(request, owner, A, { ...wa.config, token: wa.tokenNovo });
  assert.deepEqual(girado, conectado);
  assert.deepEqual(await get(owner, base), conectado);

  const challenge = await fetch(wa.api + '/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=' +
    encodeURIComponent(wa.verifyToken) + '&hub.challenge=ensaio');
  assert.equal(challenge.status, 200);
  assert.equal(await challenge.text(), 'ensaio');
  const negado = await fetch(wa.api + '/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=incorreto&hub.challenge=1');
  assert.equal(negado.status, 401);

  const telefone = '+5511900000048';
  const aluno = { nome: 'Contato WhatsApp 048', email: 'whatsapp048@example.org', telefone,
    dataNascimento: '1995-01-01' };
  const { id: alunoId } = await post(owner, A + '/alunos', aluno);
  const agora = Math.floor(Date.now() / 1000);
  const original = wa.mensagem({ from: telefone, timestamp: agora - 120, texto: 'Olá de ensaio' });
  await injetar(original, { invalida: true }, 401);
  await injetar(wa.mensagem({ from: telefone, wabaId: '123' }));
  const contar = () => query('SELECT count(*) FROM wa_mensagens WHERE academia_id=' + academy + " AND direcao='entrada'");
  assert.equal(contar(), 0);
  await injetar(original);
  await injetar(original);
  assert.equal(contar(), 1);
  const conversa = query('SELECT id FROM wa_conversas WHERE academia_id=' + academy + " AND telefone='" + telefone + "'");
  assert.equal(query('SELECT aluno_id FROM wa_conversas WHERE id=' + conversa), alunoId);

  const outroTelefone = '+5511900000148';
  await injetar(wa.mensagem({ from: outroTelefone, type: 'image' }));
  assert.equal(query('SELECT count(*) FROM wa_conversas WHERE academia_id=' + academy +
    " AND telefone='" + outroTelefone + "' AND aluno_id IS NULL"), 1);
  const ambiguo = '+5511900000248';
  for (const n of [1, 2]) {
    await post(owner, A + '/alunos', { ...aluno, email: 'ambig' + n + '048@example.org', telefone: ambiguo });
  }
  await injetar(wa.mensagem({ from: ambiguo }));
  assert.equal(query('SELECT count(*) FROM wa_conversas WHERE academia_id=' + academy +
    " AND telefone='" + ambiguo + "' AND aluno_id IS NULL"), 1);

  await enviar(student, conversa, 'Resposta', 'wa-sem-permissao', 403);
  await enviar(teacher, conversa, 'Resposta', 'wa-sem-atribuicao', 403);
  await enviar(second, conversa, 'Resposta', 'wa-isolado', 404, B);
  await enviar(owner, conversa, 'Resposta', undefined, 400);
  await enviar(owner, conversa, '', 'wa-vazio', 400);
  const primeira = await enviar(owner, conversa, 'Resposta de ensaio', 'wa-texto-048');
  assert.equal(primeira.estado, 'enviada');
  assert.ok(primeira.provedorId);
  const quantidade = wa.envios.length;
  assert.equal((await enviar(owner, conversa, 'Resposta de ensaio', 'wa-texto-048')).id, primeira.id);
  assert.equal(wa.envios.length, quantidade);
  await enviar(owner, conversa, 'Texto diferente', 'wa-texto-048', 409);
  await enviar(reception, conversa, 'Resposta', 'wa-outro-responsavel', 403);

  await injetar(wa.status(primeira.provedorId, 'delivered'));
  await injetar(wa.status(primeira.provedorId, 'read'));
  await injetar(wa.status(primeira.provedorId, 'sent'));
  await injetar(wa.status(primeira.provedorId, 'failed'));
  assert.equal((await enviar(owner, conversa, 'Resposta de ensaio', 'wa-texto-048')).estado, 'lida');

  const treinador = (await me(teacher)).id;
  sql('UPDATE wa_conversas SET responsavel_id=' + treinador + ' WHERE academia_id=' + academy + ' AND id=' + conversa);
  await enviar(owner, conversa, 'Resposta', 'wa-atribuida-048', 403);
  const doTreinador = await enviar(teacher, conversa, 'Resposta do treinador', 'wa-treinador-048');
  assert.equal(doTreinador.estado, 'enviada');
  wa.falharProximo('incerta');
  const incerta = await enviar(teacher, conversa, 'Resposta incerta', 'wa-incerta-048');
  assert.equal(incerta.estado, 'incerta');
  const antes = wa.envios.length;
  assert.equal((await enviar(teacher, conversa, 'Resposta incerta', 'wa-incerta-048')).id, incerta.id);
  assert.equal(wa.envios.length, antes);
  wa.falharProximo('recusar');
  assert.equal((await enviar(teacher, conversa, 'Resposta recusada', 'wa-falha-048')).estado, 'falha');

  sql("UPDATE wa_conversas SET estado='encerrada',encerrada_em=to_timestamp(" + (agora - 60) +
    ') WHERE academia_id=' + academy + ' AND id=' + conversa);
  await injetar(wa.mensagem({ from: telefone, timestamp: agora - 90 }));
  assert.equal(query("SELECT count(*) FROM wa_conversas WHERE id=" + conversa + " AND estado='encerrada'"), 1);
  await enviar(teacher, conversa, 'Fechada', 'wa-fechada-048', 409);
  await injetar(wa.mensagem({ from: telefone, timestamp: agora - 30 }));
  assert.equal(query("SELECT count(*) FROM wa_conversas WHERE id=" + conversa + " AND estado='aberta'"), 1);
  const antigo = '+5511900000348';
  await injetar(wa.mensagem({ from: antigo, timestamp: agora - 25 * 3600 }));
  const conversaAntiga = query("SELECT id FROM wa_conversas WHERE academia_id=" + academy + " AND telefone='" + antigo + "'");
  await enviar(owner, conversaAntiga, 'Fora da janela', 'wa-antiga-048', 409);
  await injetar(wa.mensagem({ from: telefone, texto: 'PARAR' }));
  await enviar(teacher, conversa, 'Opt-out', 'wa-optout-048', 409);

  await request(student, 'DELETE', base, undefined, 403);
  await request(owner, 'DELETE', base, undefined, 204);
  assert.deepEqual(await get(owner, base), desconectado);
  assert.equal(query('SELECT count(*) FROM wa_canais WHERE academia_id=' + academy + ' AND token_enc IS NOT NULL'), 0);
  const total = contar();
  await injetar(wa.mensagem({ from: telefone }));
  assert.equal(contar(), total);
  console.log('WhatsApp: conexão, assinatura, isolamento, histórico, permissões e envios verificados.');
}
