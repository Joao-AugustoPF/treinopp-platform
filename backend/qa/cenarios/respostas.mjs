import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function testarRespostas({ owner, second, student, post, get, request, sql, wa, ia, me }) {
  const { id } = await post(owner, '/academias', { nome: 'Atendimento respostas 055' });
  const { id: outro } = await post(second, '/academias', { nome: 'Outro atendimento 055' });
  const A = '/academias/' + id, B = '/academias/' + outro;
  const base = A + '/whatsapp/respostas-rapidas';
  const entrada = { titulo: 'Horários 055', atalho: '/horarios', conteudo: '  Olá!\nAtendemos às 8h.  ' };
  const convite = await post(owner, A + '/equipe/convites', { papel: 'recepcao' });
  const recepcao = 'recepcao-055';
  await post(recepcao, '/equipe/aceitar', convite, 204);
  assert.deepEqual(await get(owner, base), []);
  await get(student, base, 403);
  await get(second, base, 403);
  await request(recepcao, 'POST', base, entrada, 403);
  await request(owner, 'POST', base, { ...entrada, conteudo: ' ' }, 400);
  const salva = await post(owner, base, entrada);
  assert.equal(salva.conteudo, entrada.conteudo);
  assert.deepEqual(await get(recepcao, base), [salva]);
  await post(owner, base, { ...entrada, titulo: 'HORÁRIOS 055', atalho: '/outro' }, 409);
  await post(owner, base, { ...entrada, titulo: 'Outro título', atalho: 'HORARIOS' }, 409);
  const outra = await post(second, B + '/whatsapp/respostas-rapidas', entrada);
  assert.notEqual(outra.id, salva.id);
  await request(second, 'PUT', B + '/whatsapp/respostas-rapidas/' + salva.id, entrada, 404);
  await request(recepcao, 'DELETE', base + '/' + salva.id, undefined, 403);
  const alterada = await request(owner, 'PUT', base + '/' + salva.id, { ...entrada, conteudo: 'Texto atualizado' });
  assert.equal(alterada.conteudo, 'Texto atualizado');
  assert.equal((await get(recepcao, base))[0].conteudo, 'Texto atualizado');
  await request(owner, 'DELETE', base + '/' + salva.id, undefined, 204);
  assert.deepEqual(await get(recepcao, base), []);

  await wa.conectar(request, owner, A);
  try {
    const evento = await wa.injetar(wa.api, wa.mensagem({ from: '+5511900000155', texto: 'Olá, quais os horários?' }));
    assert.equal(evento.status, 200);
    const conversa = Number(sql('SELECT id FROM wa_conversas WHERE academia_id=' + id));
    const msg = Number(sql("SELECT id FROM wa_mensagens WHERE academia_id=" + id + " AND direcao='entrada'"));
    assert.ok(conversa && msg);
    const caminho = A + '/whatsapp/conversas/' + conversa + '/ia/resposta';
    const sugerir = (ator, status = 200, rota = caminho) => request(ator, 'POST', rota, undefined, status);
    const envios = wa.envios.length;
    const chamadas = { ...ia.chamadas };
    await sugerir(student, 403);
    await sugerir(second, 403);
    await sugerir(second, 404, B + '/whatsapp/conversas/' + conversa + '/ia/resposta');
    await sugerir(owner, 403);
    const config = (provedor, respostasHabilitadas = true) => ({ provedor, respostasHabilitadas, treinosHabilitados: false });
    await request(owner, 'PUT', A + '/ia/configuracao', config('openai'));
    for (const provedor of ['openai', 'anthropic']) {
      await request(owner, 'PUT', A + '/ia/configuracao', config(provedor));
      ia.enfileirar(provedor, 'Olá! Podemos informar os horários disponíveis.');
      const rascunho = await sugerir(owner);
      assert.equal(rascunho.mensagemId, msg);
      assert.equal(rascunho.rascunho, 'Olá! Podemos informar os horários disponíveis.');
      assert.equal(wa.envios.length, envios);
    }
    ia.enfileirar('anthropic', '<b>Resposta</b>');
    await sugerir(owner, 502);
    await sugerir(owner, 429);
    assert.equal(ia.chamadas.openai, chamadas.openai + 1);
    assert.equal(ia.chamadas.anthropic, chamadas.anthropic + 2);
    const responsavel = (await me(owner)).id;
    sql('UPDATE wa_conversas SET responsavel_id=' + responsavel + ' WHERE academia_id=' + id + ' AND id=' + conversa);
    await sugerir(recepcao, 403);
    const texto = 'Olá! Atendemos de segunda a sexta.';
    const chave = randomUUID();
    const enviar = () => request(owner, 'POST', A + '/whatsapp/conversas/' + conversa + '/mensagens',
      { texto }, 200, { 'Idempotency-Key': chave });
    assert.equal(wa.envios.length, envios);
    const enviado = await enviar();
    assert.equal(enviado.estado, 'enviada');
    assert.equal((await enviar()).id, enviado.id);
    assert.equal(wa.envios.length, envios + 1);
    assert.equal(wa.envios.at(-1).body.text.body, texto);
  } finally {
    await request(owner, 'DELETE', A + '/whatsapp', undefined, 204);
  }
  console.log('Respostas rápidas e sugestões revisáveis verificadas.');
}
