import assert from 'node:assert/strict';

export default async function checkMercadoPago({ A, B, owner, second, reception, student, teacher,
  alunos, get, post, request, requestWithStatus, sql, mp }) {
  const conta = A + '/mercadopago';
  assert.deepEqual(await get(owner, conta), { disponivel: true, conectado: false });
  await get(student, conta, 403);
  await get(second, conta, 403);
  await post(reception, conta + '/conectar', undefined, 403);
  const { url } = await post(owner, conta + '/conectar', undefined, 200);
  const auth = mp.authorize(url, '1001');
  await post(second, B + '/mercadopago/callback', auth, 409);
  await post(owner, conta + '/callback', { ...auth, extra: true }, 400);
  await post(owner, conta + '/callback', auth, 204);
  await post(owner, conta + '/callback', auth, 409);
  assert.deepEqual(await get(owner, conta), { disponivel: true, conectado: true });

  const { id: planoId } = await post(owner, A + '/planos', {
    nome: 'Plano checkout de ensaio', valorCentavos: 12345, duracaoMeses: 12, condicoes: '',
  });
  const { id: assinatura } = await post(owner, A + '/assinaturas', { alunoId: alunos[0], planoId, inicio: '2200-01-01' });
  const bills = [];
  for (let mes = 1; mes <= 3; mes++) {
    const { id } = await post(owner, A + '/assinaturas/' + assinatura + '/mensalidades', {
      competencia: '2200-0' + mes,
    });
    bills.push(id);
  }
  const checkout = (id) => A + '/mensalidades/' + id + '/checkout';
  // As duas configurações compartilham apenas a infraestrutura do ensaio.
  const live = await mp.live();
  const liveRequest = async (method, path, input, expected) => (await live.request(owner, method, path, input, expected)).body;
  assert.deepEqual(await liveRequest('GET', conta, undefined, 200), { disponivel: true, conectado: false });
  const sandboxPending = mp.authorize((await post(owner, conta + '/conectar', undefined, 200)).url, '1001');
  await liveRequest('POST', conta + '/callback', sandboxPending, 409);
  const liveAuth = mp.authorize((await liveRequest('POST', conta + '/conectar', undefined, 200)).url, '1002', 'live');
  await liveRequest('POST', conta + '/callback', liveAuth, 204);
  assert.deepEqual(await get(owner, conta), { disponivel: true, conectado: true });
  const liveLink = await liveRequest('POST', checkout(bills[2]), undefined, 200);
  assert.ok(liveLink.url);
  const otherSeller = mp.authorize((await liveRequest('POST', conta + '/conectar', undefined, 200)).url, '1003', 'live');
  await liveRequest('POST', conta + '/callback', otherSeller, 409);
  await liveRequest('DELETE', conta, undefined, 204);
  await post(owner, conta + '/callback', sandboxPending, 204);
  assert.deepEqual(await get(owner, conta), { disponivel: true, conectado: true });
  assert.deepEqual(await liveRequest('GET', conta, undefined, 200), { disponivel: true, conectado: false });
  await post(teacher, checkout(bills[0]), undefined, 403);
  await post(second, B + '/mensalidades/' + bills[0] + '/checkout', undefined, 404);
  await post(owner, checkout(bills[0]), { valorCentavos: 1 }, 400);
  sql(`UPDATE mp_conexoes SET expira_em=now() WHERE academia_id=${Number(A.split('/').at(-1))} AND modo='sandbox';`);
  const links = await Promise.all([student, owner, reception].map((actor) => post(actor, checkout(bills[0]), undefined, 200)));
  assert.equal(new Set(links.map((l) => l.url)).size, 1);
  assert.equal(mp.refreshCount, 1);
  const payment = mp.payment(links[0].url);
  assert.equal((await mp.notify(payment, '1001', { invalid: true })).status, 401);
  mp.changePayment(payment, { collector_id: 1002 });
  assert.equal((await mp.notify(payment, '1001')).status, 409);
  mp.changePayment(payment, { collector_id: 1001, transaction_amount: 123.44 });
  assert.equal((await mp.notify(payment, '1001')).status, 409);
  mp.changePayment(payment, { transaction_amount: 123.45, live_mode: true });
  assert.equal((await mp.notify(payment, '1001')).status, 409);
  mp.changePayment(payment, { live_mode: false });
  assert.equal((await mp.notify(payment, '1001')).status, 200);
  assert.equal((await mp.notify(payment, '1001')).status, 200);
  const pagamentos = (id) => A + '/mensalidades/' + id + '/pagamentos';
  assert.equal((await get(owner, pagamentos(bills[0]))).total, 1);
  await post(student, checkout(bills[0]), undefined, 409);
  mp.chargeback('20001', '1001', payment);
  assert.equal((await mp.notify('20001', '1001', { type: 'topic_chargebacks_wh' })).status, 409);
  mp.changePayment(payment, { status: 'refunded', transaction_amount_refunded: 123.45 });
  assert.equal((await mp.notify(payment, '1001')).status, 200);
  assert.equal((await mp.notify(payment, '1001')).status, 200);
  assert.ok((await get(owner, pagamentos(bills[0]))).items[0].estornadoEm);

  const other = await post(owner, checkout(bills[1]), undefined, 200);
  const otherPayment = mp.payment(other.url);
  await post(reception, A + '/mensalidades/' + bills[1] + '/pagamentos', { forma: 'pix' });
  assert.equal((await mp.notify(otherPayment, '1001')).status, 409);
  assert.equal((await get(owner, pagamentos(bills[1]))).total, 1);
  // Uma resposta antiga de aprovação pode chegar após um estorno já validado.
  const third = await post(owner, checkout(bills[2]), undefined, 200);
  assert.notEqual(third.url, liveLink.url);
  const reversedFirst = mp.payment(third.url, { status: 'refunded', transaction_amount_refunded: 123.45 });
  assert.equal((await mp.notify(reversedFirst, '1001')).status, 409);
  mp.changePayment(reversedFirst, { status: 'approved', transaction_amount_refunded: 0 });
  assert.equal((await mp.notify(reversedFirst, '1001')).status, 409);
  assert.equal((await get(owner, pagamentos(bills[2]))).total, 0);
  const newPayment = mp.payment(third.url);
  assert.equal((await mp.notify(newPayment, '1001')).status, 200);
  assert.equal((await get(owner, pagamentos(bills[2]))).total, 1);
  const academy = Number(A.split('/').at(-1));
  assert.ok(Number(sql(`SELECT count(*) FROM mp_eventos WHERE academia_id=${academy} AND resultado='conflito';`)) >= 3);
  assert.ok(Number(sql(`SELECT max(ocorrencias) FROM mp_eventos WHERE academia_id=${academy};`)) >= 2);
  await request(student, 'DELETE', conta, undefined, 403);
  await request(owner, 'DELETE', conta, undefined, 204);
  assert.deepEqual(await get(owner, conta), { disponivel: true, conectado: false });
  await post(owner, checkout(bills[2]), undefined, 409);
  assert.equal((await mp.notify(payment, '1001')).status, 409);
  const pending = await post(owner, conta + '/conectar', undefined, 200);
  await request(owner, 'DELETE', conta, undefined, 204);
  await post(owner, conta + '/callback', mp.authorize(pending.url, '1001'), 409);
  console.log('Mercado Pago: OAuth, isolamento, renovação, checkout, assinatura, conciliação e reentrega verificados.');
}
