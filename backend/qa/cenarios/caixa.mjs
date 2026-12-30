import assert from 'node:assert/strict';

export default async function testarCaixa({ A, B, owner, second, student, reception, alunos, request, get, post, sql }) {
  const academia = Number(A.split('/').at(-1));
  const hoje = sql("SELECT (now() AT TIME ZONE fuso)::date::text FROM academias WHERE id=" + academia);
  const mes = hoje.slice(0, 7);
  const caminho = A + '/despesas';
  const caixa = A + '/caixa?mes=' + mes;
  const dados = { data: hoje, categoria: 'Ensaio', descricao: 'Despesa de ensaio 047', valorCentavos: 12345 };
  const criar = (body, chave, status = 201) => request(owner, 'POST', caminho, body, status,
    chave ? { 'Idempotency-Key': chave } : {});
  await get(student, caixa, 403);
  await get(reception, caixa, 403);
  await get(second, caixa, 403);
  await get(owner, A + '/caixa?mes=2026-13', 400);
  await get(owner, caminho + '?mes=2026-02&mes=2026-03', 400);
  await criar(dados, '', 400);
  await criar({ ...dados, data: '2025-02-29' }, 'caixa-data', 400);
  await criar({ ...dados, valorCentavos: 0 }, 'caixa-valor', 400);
  await request(student, 'POST', caminho, dados, 403, { 'Idempotency-Key': 'caixa-negado' });
  const antes = await get(owner, caixa);
  const [d, repetida] = await Promise.all([criar(dados, 'caixa-047'), criar(dados, 'caixa-047')]);
  assert.equal(d.id, repetida.id);
  await criar({ ...dados, valorCentavos: 12346 }, 'caixa-047', 409);
  const comDespesa = await get(owner, caixa);
  assert.equal(comDespesa.despesasCentavos, antes.despesasCentavos + 12345);
  assert.equal(comDespesa.saldoLiquidoCentavos, antes.saldoLiquidoCentavos - 12345);
  const lista = await get(owner, caminho + '?mes=' + mes + '&pageSize=100');
  assert.equal(lista.items.find(x => x.id === d.id).valorCentavos, 12345);
  await request(second, 'DELETE', B + '/despesas/' + d.id, undefined, 404);
  await request(reception, 'DELETE', caminho + '/' + d.id, undefined, 403);
  await request(owner, 'DELETE', caminho + '/' + d.id, undefined, 204);
  await request(owner, 'DELETE', caminho + '/' + d.id, undefined, 204);
  assert.equal((await get(owner, caixa)).despesasCentavos, antes.despesasCentavos);
  const cancelada = (await get(owner, caminho + '?mes=' + mes + '&pageSize=100')).items.find(x => x.id === d.id);
  assert.ok(cancelada.canceladaEm && cancelada.canceladaPor && cancelada.autorId);
  const plano = await post(owner, A + '/planos', { nome: 'Plano caixa 047', valorCentavos: 6789, duracaoMeses: 1 });
  const assinatura = await post(owner, A + '/assinaturas', { alunoId: alunos[0], planoId: plano.id, inicio: hoje });
  const mensalidade = await post(owner, A + '/assinaturas/' + assinatura.id + '/mensalidades', { competencia: mes });
  const pagamento = await post(owner, A + '/mensalidades/' + mensalidade.id + '/pagamentos', { forma: 'pix' });
  assert.equal((await get(owner, caixa)).recebimentosCentavos, antes.recebimentosCentavos + 6789);
  await request(owner, 'POST', A + '/pagamentos/' + pagamento.id + '/estorno', { motivo: 'Ensaio' }, 204);
  const estornado = await get(owner, caixa);
  assert.equal(estornado.estornosCentavos, antes.estornosCentavos + 6789);
  assert.ok(estornado.aReceberCentavos >= 6789);
  await post(owner, A + '/mensalidades/' + mensalidade.id + '/pagamentos', { forma: 'dinheiro' });
  const novo = await get(owner, caixa);
  assert.equal(novo.recebimentosCentavos, antes.recebimentosCentavos + 13578);
  assert.equal(novo.aReceberCentavos, estornado.aReceberCentavos - 6789);
  const vazio = await get(owner, A + '/caixa?mes=1900-01');
  assert.deepEqual(vazio, { recebimentosCentavos: 0, estornosCentavos: 0, despesasCentavos: 0, saldoLiquidoCentavos: 0, aReceberCentavos: 0, vencidosCentavos: 0 });
}


