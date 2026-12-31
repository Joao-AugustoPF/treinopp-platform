import assert from 'node:assert/strict';

export default async function testarLoja({
  owner,
  second,
  reception,
  alunos,
  get,
  post,
  request,
  me,
}) {
  const { id } = await post(owner, '/academias', { nome: 'Loja QA' });
  const { id: outra } = await post(second, '/academias', { nome: 'Outra loja QA' });
  const base = '/academias/' + id;
  const outraBase = '/academias/' + outra;
  const vendedorId = (await me(owner)).id;
  const treinador = await post(owner, base + '/treinadores', {
    nome: 'Treinador QA',
    email: 'loja@example.org',
  });
  const req = (method, path, body, status, headers) =>
    request(owner, method, base + path, body, status, headers);
  const key = (k) => ({ 'Idempotency-Key': k });
  await get(reception, base + '/produtos', 403);
  await get(second, base + '/produtos', 403);
  await req('POST', '/produtos', { nome: '', precoCentavos: 1 }, 400);
  const produto = await req('POST', '/produtos', { nome: 'Garrafa', precoCentavos: 1999 }, 201);
  const mov = '/produtos/' + produto.id + '/movimentacoes';
  await req('PUT', '/produtos/' + produto.id, { nome: 'Garrafa', precoCentavos: 2001 }, 200);
  assert.equal((await get(owner, base + '/produtos?q=Garrafa')).items[0].saldo, 0);
  await req('GET', '/produtos?pageSize=101', undefined, 400);
  await req('POST', mov, { variacao: -1, motivo: 'Saída' }, 409, key('saida-invalida'));
  await req('POST', mov, { variacao: 1, motivo: 'Entrada' }, 400);
  const ajuste = await req('POST', mov, { variacao: 1, motivo: 'Entrada' }, 201, key('entrada-qa'));
  assert.equal(
    (await req('POST', mov, { variacao: 1, motivo: 'Entrada' }, 200, key('entrada-qa'))).id,
    ajuste.id
  );
  await req('POST', mov, { variacao: 2, motivo: 'Entrada' }, 409, key('entrada-qa'));
  const venda = { produtoId: produto.id, quantidade: 1, vendedorId, treinadorId: treinador.id };
  const resultados = await Promise.all(
    ['venda-qa-1', 'venda-qa-2'].map((k) =>
      req('POST', '/vendas', venda, [201, 409], key(k)).then((v) => ({ v, k }))
    )
  );
  assert.equal(resultados.filter((x) => x.v?.id).length, 1);
  const sucesso = resultados.find((x) => x.v?.id);
  const vendaId = sucesso.v.id;
  assert.equal((await req('POST', '/vendas', venda, 200, key(sucesso.k))).id, vendaId);
  await req('POST', '/vendas', { ...venda, quantidade: 2 }, 409, key(sucesso.k));
  await request(second, 'POST', outraBase + '/vendas', venda, 400, key('outra-venda'));
  const lista = await get(owner, base + '/vendas');
  assert.equal(lista.items[0].valorCentavos, 2001);
  assert.equal((await get(owner, base + '/produtos/' + produto.id + '/movimentacoes')).total, 2);
  await get(owner, base + '/comissoes/configuracao');
  await req('PUT', '/comissoes/configuracao', { vendedorPontos: 8000, treinadorPontos: 3000 }, 400);
  await req('PUT', '/comissoes/configuracao', { vendedorPontos: 1000, treinadorPontos: 500 }, 200);
  const atrib = { tipo: 'venda', origemId: vendaId, vendedorId, treinadorId: treinador.id };
  const { ids } = await req('POST', '/comissoes', atrib, 200);
  assert.deepEqual((await req('POST', '/comissoes', atrib, 200)).ids, ids);
  const comissoes = await get(
    owner,
    base + '/comissoes?pessoaTipo=vendedor&pessoaId=' + vendedorId
  );
  assert.equal(comissoes.total, 1);
  assert.equal(comissoes.items[0].valorCentavos, 200);
  assert.equal(comissoes.totais[0].valorCentavos, 200);
  await req('GET', '/comissoes?inicio=2026-02-30', undefined, 400);
  await req('POST', '/comissoes/' + ids[0] + '/acerto', { confirmado: false }, 400);
  await req('POST', '/comissoes/' + ids[0] + '/acerto', { confirmado: true }, 200);
  assert.equal((await get(owner, base + '/comissoes?status=acertada')).total, 1);
  await req('POST', '/vendas/' + vendaId + '/estorno', { motivo: 'Devolução' }, 200);
  await req('POST', '/vendas/' + vendaId + '/estorno', { motivo: 'Devolução' }, 200);
  assert.equal((await get(owner, base + '/produtos')).items[0].saldo, 1);
  assert.equal((await get(owner, base + '/comissoes?status=estornada')).total, 2);
  await req('POST', '/comissoes/' + ids[1] + '/acerto', { confirmado: true }, 409);
  await req('POST', '/comissoes', atrib, 409);
  const hoje = new Date().toISOString().slice(0, 10);
  const aluno = await post(owner, base + '/alunos', {
    nome: 'Aluno Loja QA',
    email: 'aluno-loja@example.org',
    telefone: '11999998888',
    dataNascimento: '1990-01-01',
  });
  const plano = await post(owner, base + '/planos', {
    nome: 'Plano Loja QA',
    valorCentavos: 12345,
    duracaoMeses: 1,
  });
  const assinatura = await post(owner, base + '/assinaturas', {
    alunoId: aluno.id,
    planoId: plano.id,
    inicio: hoje,
  });
  const mensalidade = await post(owner, base + '/assinaturas/' + assinatura.id + '/mensalidades', {
    competencia: hoje.slice(0, 7),
  });
  const pagamento = await post(owner, base + '/mensalidades/' + mensalidade.id + '/pagamentos', {
    forma: 'pix',
  });
  assert.ok(
    (await get(owner, base + '/recebimentos-comissionaveis')).items.some(
      (p) => p.id === pagamento.id
    )
  );
  const pago = await req(
    'POST',
    '/comissoes',
    { tipo: 'pagamento', origemId: pagamento.id, vendedorId },
    200
  );
  assert.equal(pago.ids.length, 1);
  await request(
    owner,
    'POST',
    base + '/pagamentos/' + pagamento.id + '/estorno',
    { motivo: 'Correção' },
    204
  );
  assert.equal((await get(owner, base + '/comissoes?status=estornada')).total, 3);
}
