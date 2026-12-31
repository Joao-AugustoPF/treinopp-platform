import assert from 'node:assert/strict';

export default async function checkSubscriptions({
  A,
  B,
  owner,
  second,
  reception,
  student,
  teacher,
  alunos,
  get,
  post,
  request,
  requestWithStatus,
  me,
  sql,
}) {
  const dados = {
    nome: 'Plano histórico de ensaio',
    valorCentavos: 12345,
    duracaoMeses: 1200,
    condicoes: 'Condições contratadas',
  };
  const { id: planoId } = await post(owner, A + '/planos', dados);
  const plano = A + '/planos/' + planoId;
  assert.equal((await get(student, plano)).ativo, true);
  await get(second, B + '/planos/' + planoId, 404);
  await request(reception, 'PUT', plano, { ...dados, ativo: true }, 403);
  await request(second, 'DELETE', B + '/planos/' + planoId, undefined, 404);
  assert.equal((await get(owner, A + '/planos?q=histórico%20de%20ensaio&ativo=true')).total, 1);
  await get(owner, A + '/planos?ativo=sim', 400);
  await get(owner, A + '/planos?q=%00', 400);

  const assinatura = { alunoId: alunos[6], planoId, inicio: '2000-01-31' };
  const { id: assinaturaId } = await post(reception, A + '/assinaturas', assinatura);
  await post(owner, A + '/assinaturas', assinatura, 409);
  await post(second, B + '/assinaturas', assinatura, 404);
  await request(owner, 'PUT', plano, {
    nome: 'Plano revisado',
    valorCentavos: 23456,
    duracaoMeses: 2,
    condicoes: 'Novas condições',
    ativo: true,
  }, 204);
  await request(owner, 'DELETE', plano, undefined, 204);
  assert.equal((await get(owner, plano)).ativo, false);
  assert.equal((await get(owner, A + '/planos?q=revisado&ativo=false')).total, 1);
  await post(owner, A + '/assinaturas', { ...assinatura, alunoId: alunos[8] }, 409);
  await request(owner, 'PUT', plano, { ...dados, ativo: true }, 204);

  const historico = A + '/alunos/' + alunos[6] + '/assinaturas';
  const lista = await get(reception, historico + '?page=0&pageSize=1');
  assert.equal(lista.total, 1);
  assert.deepEqual(
    { ...lista.items[0] },
    {
      id: assinaturaId,
      planoId,
      nome: dados.nome,
      inicio: '2000-01-31',
      fim: '2100-01-30',
      proximoVencimento: sql("SELECT (date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 month - 1 day')::date::text"),
      valorCentavos: 12345,
      duracaoMeses: 1200,
      condicoes: dados.condicoes,
      ativa: true,
    }
  );
  await get(student, historico, 403);
  await get(teacher, historico, 403);
  await get(second, B + '/alunos/' + alunos[6] + '/assinaturas', 404);

  const mensalidade = A + '/assinaturas/' + assinaturaId + '/mensalidades';
  const first = await Promise.all(
    [owner, reception].map((actor) =>
      requestWithStatus(actor, 'POST', mensalidade, { competencia: '2000-02' }, [200, 201])
    )
  );
  assert.deepEqual(first.map((r) => r.status).sort(), [200, 201]);
  assert.equal(first[0].body.id, first[1].body.id);
  const batch = A + '/mensalidades/gerar';
  await post(student, batch, { competencia: '2000-03' }, 403);
  await post(owner, batch, { competencia: '2000-13' }, 400);
  const batches = await Promise.all(
    [owner, reception].map((actor) => post(actor, batch, { competencia: '2000-03' }, 200))
  );
  assert.equal(batches.reduce((sum, result) => sum + result.criadas, 0), 1);
  assert.equal((await post(owner, batch, { competencia: '2000-03' }, 200)).criadas, 0);

  const onlineBill = await post(owner, mensalidade, { competencia: '2000-04' });
  const onlineId = Number(sql(`INSERT INTO pagamentos
    (academia_id,mensalidade_id,forma,origem,provedor,conta_externa,referencia_externa)
    SELECT academia_id,id,'cartao_credito','online','mercado_pago','conta-ensaio','referencia-ensaio'
    FROM mensalidades WHERE id=${onlineBill.id} RETURNING id;`));
  assert.ok(Number.isSafeInteger(onlineId));
  assert.equal((await get(owner, A + '/mensalidades/' + onlineBill.id + '/pagamentos')).items[0].origem, 'online');
  await post(owner, A + '/pagamentos/' + onlineId + '/estorno', { motivo: 'Manual' }, 409);

  const cancel = A + '/assinaturas/' + assinaturaId;
  await request(student, 'DELETE', cancel, undefined, 403);
  await request(second, 'DELETE', B + '/assinaturas/' + assinaturaId, undefined, 404);
  await request(reception, 'DELETE', cancel, undefined, 204);
  await request(reception, 'DELETE', cancel, undefined, 204);
  assert.ok((await get(owner, historico)).items[0].canceladaEm);
  assert.equal((await get(owner, historico)).items[0].ativa, true);
  assert.equal((await post(owner, mensalidade, { competencia: '2000-04' }, 200)).id, onlineBill.id);
  await post(owner, mensalidade, { competencia: '2090-01' }, 409);
  assert.equal((await post(owner, batch, { competencia: '2090-01' }, 200)).criadas, 0);
  sql(`UPDATE assinaturas s SET cancelamento_efetivo=(now() AT TIME ZONE a.fuso)::date
    FROM academias a WHERE a.id=s.academia_id AND s.id=${assinaturaId};`);
  assert.equal((await get(owner, historico)).items[0].ativa, false);

  const concurrent = await Promise.all(
    [owner, reception].map((actor) =>
      requestWithStatus(actor, 'POST', A + '/assinaturas',
        { alunoId: alunos[8], planoId, inicio: '2080-01-01' }, [201, 409])
    )
  );
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);

  const own = { alunoId: alunos[0], planoId, inicio: '2091-01-01' };
  const { id: ownId } = await post(owner, A + '/assinaturas', own);
  const ownHistory = A + '/alunos/' + alunos[0] + '/assinaturas';
  assert.equal((await get(student, ownHistory + '?pageSize=1')).items[0].id, ownId);
  assert.equal((await get(student, ownHistory + '?pageSize=1')).items[0].ativa, false);
  const ownBill = await post(owner, A + '/assinaturas/' + ownId + '/mensalidades', {
    competencia: '2091-01',
  });
  const payments = A + '/mensalidades/' + ownBill.id + '/pagamentos';
  const paid = await post(reception, payments, { forma: 'pix', motivo: 'Recebido no balcão' });
  const actor = (await me(reception)).id;
  const admin = (await me(owner)).id;
  const audit = (await get(owner, payments)).items[0];
  assert.equal(audit.origem, 'manual');
  assert.equal(audit.baixadoPor, actor);
  assert.equal(audit.motivoBaixa, 'Recebido no balcão');
  const privateView = (await get(student, payments)).items[0];
  assert.equal(privateView.baixadoPor, undefined);
  assert.equal(privateView.motivoBaixa, undefined);
  await post(owner, A + '/pagamentos/' + paid.id + '/estorno', { motivo: 'Correção' }, 204);
  const reversed = (await get(reception, payments)).items[0];
  assert.equal(reversed.estornadoPor, admin);
  assert.equal(reversed.motivoEstorno, 'Correção');
  await post(owner, A + '/pagamentos/' + paid.id + '/estorno', { motivo: 'Correção' }, 409);
  await post(owner, payments, { forma: 'dinheiro' });
  assert.equal((await get(owner, payments)).total, 2);
}
