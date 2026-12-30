import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function testarEvolution({ owner, second, student, get, post, request, sql, evolution, wa }) {
  const { id } = await post(owner, '/academias', { nome: 'Espaço Evolution 051' });
  const { id: outroId } = await post(second, '/academias', { nome: 'Outro espaço Evolution 051' });
  const A = '/academias/' + id, B = '/academias/' + outroId;
  const base = A + '/whatsapp';
  const query = consulta => Number(sql(consulta));
  const enviar = (ator, conversa, texto, chave, status = 200, academia = A) =>
    request(ator, 'POST', academia + '/whatsapp/conversas/' + conversa + '/mensagens', { texto }, status,
      { 'Idempotency-Key': chave });
  const injetar = async (payload, options, status = 200) => {
    const resposta = await evolution.injetar(evolution.api, A, payload, options);
    assert.equal(resposta.status, status);
    return resposta.body;
  };
  const inicial = await get(owner, base);
  assert.equal(inicial.provedor, 'evolution');
  assert.equal(inicial.disponivelEvolution, true);
  assert.equal(inicial.disponivelOficial, true);
  await evolution.parear(request, student, A, 403);
  await evolution.parear(request, second, A, 403);
  // A resposta se perde depois da criação remota. A próxima tentativa usa o mesmo nome.
  evolution.falharProximo('perderCriacao');
  await evolution.parear(request, owner, A, 503);
  const nome = sql('SELECT evolution_instancia FROM wa_canais WHERE academia_id=' + id + ' AND ativo');
  assert.match(nome, /^tp_[a-f0-9]{32}$/);
  const quantidade = evolution.instancias.size;
  const qr = await evolution.parear(request, owner, A);
  assert.equal(qr.estado, 'conectando');
  assert.match(qr.qrCode, /^data:image\/png;base64,/);
  assert.equal(evolution.instancias.size, quantidade);
  assert.equal(query('SELECT count(*) FROM wa_canais WHERE academia_id=' + id + ' AND ativo'), 1);
  await request(owner, 'PUT', base, wa.config, 409);
  assert.equal((await evolution.conectar(A, '+5511900000051')).status, 200);
  const conectado = await get(owner, base);
  assert.equal(conectado.conectado, true);
  assert.equal(conectado.telefone, '+5511900000051');
  assert.equal(conectado.qrCode, undefined);

  const aluno = await post(owner, A + '/alunos', { nome: 'Aluno Evolution 051', email: 'evolution051@example.org',
    telefone: '+5511900000151', dataNascimento: '1995-01-01' });
  const agora = Math.floor(Date.now() / 1000);
  const mensagem = evolution.mensagem({ from: '+5511900000151', texto: 'Olá de ensaio', timestamp: agora - 26 * 3600 });
  const contar = () => query("SELECT count(*) FROM wa_mensagens WHERE academia_id=" + id + " AND direcao='entrada'");
  await injetar(mensagem, { invalida: true }, 401);
  for (const opcoes of [
    { remoteJid: '123@g.us' }, { remoteJid: 'status@broadcast' },
    { remoteJid: '123@lid' }, { from: '+5511900000151', fromMe: true },
  ]) {
    await injetar(evolution.mensagem(opcoes));
  }
  assert.equal(contar(), 0);
  await injetar(mensagem);
  await injetar(mensagem);
  assert.equal(contar(), 1);
  const conversa = query('SELECT id FROM wa_conversas WHERE academia_id=' + id + ' AND aluno_id=' + aluno.id);
  assert.ok(conversa > 0);
  await injetar(evolution.mensagem({ remoteJid: '123@lid', remoteJidAlt: '5511900000251@s.whatsapp.net' }));
  assert.equal(contar(), 2);
  await enviar(second, conversa, 'Sem acesso', randomUUID(), 403);
  await enviar(second, conversa, 'Outro espaço', randomUUID(), 404, B);
  // O texto Evolution não exige a janela de 24 horas da API oficial.
  const chave = randomUUID();
  const saida = await enviar(owner, conversa, 'Resposta Evolution', chave);
  assert.equal(saida.estado, 'enviada');
  const enviados = evolution.envios.length;
  assert.equal((await enviar(owner, conversa, 'Resposta Evolution', chave)).id, saida.id);
  assert.equal(evolution.envios.length, enviados);
  assert.equal(evolution.envios.at(-1).instancia, nome);
  await enviar(owner, conversa, 'Outra resposta', chave, 409);
  await injetar(evolution.status(saida.provedorId, 'READ'));
  await injetar(evolution.status(saida.provedorId, 'SERVER_ACK'));
  assert.equal((await enviar(owner, conversa, 'Resposta Evolution', chave)).estado, 'lida');
  evolution.falharProximo('incerta');
  const chaveIncerta = randomUUID();
  const incerta = await enviar(owner, conversa, 'Resposta incerta', chaveIncerta);
  assert.equal(incerta.estado, 'incerta');
  const depois = evolution.envios.length;
  assert.equal((await enviar(owner, conversa, 'Resposta incerta', chaveIncerta)).id, incerta.id);
  assert.equal(evolution.envios.length, depois);
  evolution.falharProximo('recusar');
  assert.equal((await enviar(owner, conversa, 'Resposta recusada', randomUUID())).estado, 'falha');
  await injetar(evolution.mensagem({ from: '+5511900000151', texto: 'PARAR' }));
  await enviar(owner, conversa, 'Bloqueada', randomUUID(), 409);

  // O número real é único mesmo em espaços diferentes.
  await evolution.parear(request, second, B);
  assert.equal((await evolution.conectar(B, '+5511900000051')).status, 409);
  await request(second, 'DELETE', B + '/whatsapp', undefined, 204);
  await request(owner, 'DELETE', base, undefined, 204);
  await injetar(mensagem, { instancia: nome }, 401);
  await injetar({ event: 'connection.update', data: { state: 'open' } }, { instancia: nome }, 401);
  await enviar(owner, conversa, 'Canal encerrado', randomUUID(), 409);
  const oficial = await request(owner, 'PUT', base, wa.config);
  assert.equal(oficial.provedor, 'oficial');
  await enviar(owner, conversa, 'Não redirecionar', randomUUID(), 409);
  await request(owner, 'DELETE', base, undefined, 204);
  console.log('Evolution: pareamento, recuperação, isolamento, eventos, envio e desligamento verificados.');
}
