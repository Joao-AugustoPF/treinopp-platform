import assert from 'node:assert/strict';
import test from 'node:test';
import { academyPath, apiUrl, pages, request } from '../../src/lib/treinopp.ts';

test('rotas e consultas permanecem no painel', () => {
  assert.equal(
    apiUrl(academyPath(8, '/exercicios?q=rosca%20direta')),
    '/api/v1/academias/8/exercicios/?q=rosca%20direta'
  );
  for (const path of ['//site', '/..', '/a/../b', '/%2e%2e', 'http://exemplo.org', '/alunos#id']) {
    assert.throws(() => apiUrl(path));
  }
  for (const id of [0, -1, 'abc', '4/5']) assert.throws(() => academyPath(id));
});

test('lista completa mantém o filtro e respeita a paginação da API', async (t) => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(url);
    return Response.json({ items: [urls.length], total: 2 });
  });
  assert.deepEqual(await pages('/academias/1/treinos?status=ativo'), [1, 2]);
  assert.deepEqual(
    urls,
    [0, 1].map((n) => '/api/v1/academias/1/treinos/?status=ativo&pageSize=100&page=' + n)
  );
});

test('envia a chave de repetição e propaga um conflito sem novo pedido', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async (_, options) => {
    assert.equal(options.headers.get('Idempotency-Key'), 'tentativa-7');
    assert.equal(options.method, 'POST');
    assert.equal(options.body, '{"id":7}');
    return Response.json({ code: 'lotada', message: 'Sem vaga.' }, { status: 409 });
  });
  await assert.rejects(
    request('/aulas', { method: 'POST', body: { id: 7 }, idempotencyKey: 'tentativa-7' }),
    { status: 409, code: 'lotada', message: 'Sem vaga.' }
  );
  assert.equal(send.mock.callCount(), 1);
});
