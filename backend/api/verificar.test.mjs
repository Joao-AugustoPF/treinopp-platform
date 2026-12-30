import { test } from 'node:test';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { verificarContrato, validarSchema } from './verificar.mjs';

async function comServidor(opcoes, verificar) {
  const servidor = createServer((req, res) => {
    if (req.url !== '/healthz') {
      res.writeHead(404).end();
      return;
    }
    if (req.method !== 'GET') {
      const headers = opcoes.allow === null ? {} : { Allow: opcoes.allow ?? 'GET' };
      res.writeHead(opcoes.metodoStatus ?? 405, headers).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(opcoes.corpo));
  });
  await new Promise((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolve);
  });
  try {
    await verificar('http://127.0.0.1:' + servidor.address().port);
  } finally {
    await new Promise((resolve, reject) => servidor.close(erro => erro ? reject(erro) : resolve()));
  }
}

test('aceita resposta compatível', async () => {
  await comServidor({ corpo: { status: 'ok' } }, verificarContrato);
});

for (const corpo of [{ status: 'indisponível' }, { status: 'ok', extra: true }, {}]) {
  test('rejeita corpo incompatível ' + JSON.stringify(corpo), async () => {
    await comServidor({ corpo }, url => assert.rejects(verificarContrato(url), /incompatível/));
  });
}

test('rejeita status incorreto para método não permitido', async () => {
  await comServidor({ corpo: { status: 'ok' }, metodoStatus: 200 }, url =>
    assert.rejects(verificarContrato(url), /esperado 405/));
});

for (const allow of [null, 'POST']) {
  test('rejeita Allow ' + String(allow), async () => {
    await comServidor({ corpo: { status: 'ok' }, allow }, url =>
      assert.rejects(verificarContrato(url), /Allow deve incluir GET/));
  });
}

test('aceita anotações de JSON Schema', () => {
  validarSchema('ok', { type: 'string', const: 'ok', description: 'Estado', examples: ['ok'] });
});

test('rejeita endereço fora do loopback', async () => {
  await assert.rejects(verificarContrato('http://example.com'), /loopback/);
});
