import assert from 'node:assert/strict';

export default async function checkRecorrencia({ owner, second, get, post, request, sql, mp }) {
  const { id: academia } = await post(owner, '/academias', { nome: 'Academia recorrência' });
  const base = '/academias/' + academia;
  const estudante = 'aluno-recorrencia', terceiro = 'terceiro-recorrencia', recepcao = 'recepcao-recorrencia';
  const criarAluno = (nome, email) => post(owner, base + '/alunos', {
    nome, email, telefone: '11999992222', dataNascimento: '1998-10-10',
  });
  const aluno = await criarAluno('Aluno recorrência', 'recorrencia@example.org');
  const outro = await criarAluno('Outro aluno', 'outro-recorrencia@example.org');
  for (const [id, actor] of [[aluno.id, estudante], [outro.id, terceiro]]) {
    const convite = await post(owner, base + '/alunos/' + id + '/convites', {});
    await post(actor, '/convites/aceitar', convite, 204);
  }
  const convite = await post(owner, base + '/equipe/convites', { papel: 'recepcao' });
  await post(recepcao, '/equipe/aceitar', convite, 204);
  const { url: conectar } = await post(owner, base + '/mercadopago/conectar', undefined, 200);
  await post(owner, base + '/mercadopago/callback', mp.authorize(conectar, '40001'), 204);

  const plano = await post(owner, base + '/planos', {
    nome: 'Plano recorrente', valorCentavos: 18765, duracaoMeses: 6, condicoes: '',
  });
  const inicio = new Date();
  inicio.setUTCDate(1);
  inicio.setUTCMonth(inicio.getUTCMonth() + 2);
  inicio.setUTCDate(15);
  const assinatura = await post(owner, base + '/assinaturas', {
    alunoId: aluno.id, planoId: plano.id, inicio: inicio.toISOString().slice(0, 10),
  });
  const path = base + '/assinaturas/' + assinatura.id + '/recorrencia';
  const mes = (n) => {
    const d = new Date(inicio);
    d.setUTCMonth(d.getUTCMonth() + n);
    return d.toISOString().slice(0, 7);
  };
  assert.deepEqual(await get(estudante, path), { situacao: 'inativa' });
  for (const ator of [recepcao, terceiro, second]) {
    await get(ator, path, 403);
    await post(ator, path, undefined, 403);
    await request(ator, 'DELETE', path, undefined, 403);
  }
  await post(estudante, path, { valorCentavos: 1 }, 400);
  const mensal = (competencia) => post(owner, base + '/assinaturas/' + assinatura.id + '/mensalidades', { competencia });
  const primeira = await mensal(mes(0));
  await post(recepcao, base + '/mensalidades/' + primeira.id + '/pagamentos', { forma: 'pix' });
  const segunda = await mensal(mes(1));
  const checkout = base + '/mensalidades/' + segunda.id + '/checkout';
  await post(estudante, checkout, undefined, 200);
  await post(estudante, path, undefined, 409);
  // Simula o vencimento da tentativa avulsa no banco de ensaio.
  sql('UPDATE mp_checkouts SET expira_em=now()-interval \'1 second\' WHERE academia_id=' + academia + ' AND mensalidade_id=' + segunda.id);
  const anterior = mp.recurringCount();
  const tentativas = await Promise.all([estudante, owner, estudante].map((ator) =>
    post(ator, path, undefined, 200)));
  assert.equal(new Set(tentativas.map((r) => r.url)).size, 1);
  assert.equal(mp.recurringCount(), anterior + 1);
  const url = tentativas[0].url;
  assert.equal(tentativas[0].situacao, 'pendente');
  assert.equal((await get(owner, path)).url, url);
  await post(estudante, checkout, undefined, 409);
  await request(owner, 'DELETE', base + '/mercadopago', undefined, 409);
  // A autorização de débito também protege contra cancelamento local e baixa manual duplicada.
  await request(owner, 'DELETE', base + '/assinaturas/' + assinatura.id, undefined, 409);
  await post(recepcao, base + '/mensalidades/' + segunda.id + '/pagamentos', { forma: 'pix' }, 409);
  assert.equal((await get(estudante, base + '/mensalidades/' + segunda.id + '/pagamentos')).total, 0);
  const preapproval = mp.authorizeRecurring(url);
  assert.equal((await mp.notify(preapproval, '40001', { type: 'subscription_preapproval', invalid: true })).status, 401);
  assert.equal((await mp.notify(preapproval, '40001', { type: 'subscription_preapproval' })).status, 200);
  assert.deepEqual(await get(estudante, path), { situacao: 'autorizada' });
  const debit = mes(1) + '-15T15:00:00Z';
  const { parcela, payment } = mp.recurringPayment(url, mes(1) + '-01T15:00:00Z');
  assert.equal((await mp.notify(parcela, '40001', { type: 'subscription_authorized_payment' })).status, 409);
  mp.changeRecurringDebit(parcela, debit);
  mp.changePayment(payment, { transaction_amount: 1 });
  assert.equal((await mp.notify(parcela, '40001', { type: 'subscription_authorized_payment' })).status, 409);
  mp.changePayment(payment, { transaction_amount: 187.65, collector_id: 40002 });
  assert.equal((await mp.notify(parcela, '40001', { type: 'subscription_authorized_payment' })).status, 409);
  mp.changePayment(payment, { collector_id: 40001 });
  assert.equal((await mp.notify(parcela, '40001', { type: 'subscription_authorized_payment' })).status, 200);
  assert.equal((await mp.notify(parcela, '40001', { type: 'subscription_authorized_payment' })).status, 200);
  const pagamentos = base + '/mensalidades/' + segunda.id + '/pagamentos';
  assert.equal((await get(estudante, pagamentos)).total, 1);
  mp.changePayment(payment, { status: 'refunded', transaction_amount_refunded: 187.65 });
  assert.equal((await mp.notify(payment, '40001')).status, 200);
  assert.ok((await get(estudante, pagamentos)).items[0].estornadoEm);
  mp.changePayment(payment, { status: 'approved', transaction_amount_refunded: 0 });
  assert.equal((await mp.notify(parcela, '40001', { type: 'subscription_authorized_payment' })).status, 409);
  assert.equal((await get(estudante, pagamentos)).total, 1);
  mp.changePayment(payment, { status: 'refunded', transaction_amount_refunded: 187.65 });

  // A consulta administrativa descobre uma parcela cuja notificação se perdeu.
  const perdida = mp.recurringPayment(url, mes(2) + '-15T15:00:00Z');
  mp.changePayment(payment, { transaction_amount: 1 });
  assert.equal((await get(owner, path)).situacao, 'autorizada');
  const mensalPerdida = Number(sql('SELECT id FROM mensalidades WHERE academia_id=' + academia +
    ' AND assinatura_id=' + assinatura.id + " AND competencia='" + mes(2) + "-01'"));
  assert.ok(mensalPerdida > 0);
  assert.equal((await get(estudante, base + '/mensalidades/' + mensalPerdida + '/pagamentos')).total, 1);
  mp.changePayment(payment, { transaction_amount: 187.65 });
  mp.changePayment(perdida.payment, { status: 'charged_back' });
  mp.chargeback('40009', '40001', perdida.payment);
  assert.equal((await mp.notify('40009', '40001', { type: 'topic_chargebacks_wh' })).status, 200);
  assert.ok((await get(estudante, base + '/mensalidades/' + mensalPerdida + '/pagamentos')).items[0].estornadoEm);

  mp.failRecurring('cancel-response');
  await request(estudante, 'DELETE', path, undefined, 503);
  await request(owner, 'DELETE', base + '/mercadopago', undefined, 409);
  await request(owner, 'DELETE', path, undefined, 204);
  assert.deepEqual(await get(estudante, path), { situacao: 'cancelada' });
  await request(owner, 'DELETE', path, undefined, 204);
  await request(owner, 'DELETE', base + '/mercadopago', undefined, 204);

  // A resposta perdida na criação é recuperada pela referência, sem outro POST.
  const { url: reabertura } = await post(owner, base + '/mercadopago/conectar', undefined, 200);
  await post(owner, base + '/mercadopago/callback', mp.authorize(reabertura, '40001'), 204);
  mp.failRecurring('create-response');
  const contagem = mp.recurringCount();
  await post(estudante, path, undefined, 503);
  assert.ok((await post(estudante, path, undefined, 200)).url);
  assert.equal(mp.recurringCount(), contagem + 1);
  mp.failRecurring('preapproval-get');
  await get(owner, path, 503);
  await request(owner, 'DELETE', path, undefined, 204);

  // Uma falha antes do despacho permite cancelar sem criar recurso remoto.
  const outraAssinatura = await post(owner, base + '/assinaturas', { alunoId: outro.id, planoId: plano.id,
    inicio: inicio.toISOString().slice(0, 10) });
  const outroPath = base + '/assinaturas/' + outraAssinatura.id + '/recorrencia';
  sql('UPDATE mp_conexoes SET expira_em=now() WHERE academia_id=' + academia + " AND modo='sandbox'");
  mp.failRecurring('refresh');
  const antesFalha = mp.recurringCount();
  await post(owner, outroPath, undefined, 503);
  await request(owner, 'DELETE', outroPath, undefined, 204);
  assert.equal(mp.recurringCount(), antesFalha);
  assert.ok((await post(owner, outroPath, undefined, 200)).url);
  await request(owner, 'DELETE', outroPath, undefined, 204);
  await request(owner, 'DELETE', base + '/mercadopago', undefined, 204);
  console.log('Recorrência: autorização, isolamento, concorrência, parcelas, estorno e recuperação verificados.');
}
