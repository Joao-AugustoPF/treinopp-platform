import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { prepararRotas } from '../../backend/dev/preparar-rotas.mjs';

test('preparação local consulta somente as páginas do menu sem credenciais ou redirecionamentos', async (t) => {
  const chamadas = [];
  const servidor = createServer((req, res) => {
    chamadas.push([req.method, req.url, req.headers.cookie, req.headers.authorization]);
    if (req.url === '/plans/list/') res.writeHead(307, { Location: '/outra-pagina/' });
    if (req.url === '/caixa/') res.writeHead(500);
    res.end();
  });
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  t.after(() => servidor.close());
  const { port } = servidor.address();
  const cancelado = AbortSignal.abort();
  await prepararRotas(port, cancelado);
  assert.deepEqual(chamadas, []);
  const falhas = await prepararRotas(port, new AbortController().signal);
  assert.deepEqual(falhas, ['/plans/list/', '/caixa/']);
  assert.deepEqual(
    chamadas,
    ['/plans/list/', '/caixa/', '/aula/list/'].map((url) => ['HEAD', url, undefined, undefined])
  );
});
