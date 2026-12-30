import assert from 'node:assert/strict';
import test from 'node:test';

const emissor = 'http://127.0.0.1:18981/realms/treinopp';
const oidc = emissor + '/protocol/openid-connect';
const clientes = [
  ['treinopp-web', 'http://127.0.0.1:8082/api/auth/callback/'],
  ['treinopp-app', 'treinopp://auth/callback'],
];

test('descoberta aponta para o emissor e as chaves locais', async () => {
  const resposta = await fetch(emissor + '/.well-known/openid-configuration');
  assert.equal(resposta.status, 200);
  const metadata = await resposta.json();
  assert.equal(metadata.issuer, emissor);
  assert.equal(metadata.jwks_uri, oidc + '/certs');
  const jwks = await fetch(metadata.jwks_uri);
  assert.equal(jwks.status, 200);
  assert.ok((await jwks.json()).keys.some((chave) =>
    chave.kty === 'RSA' && chave.use === 'sig' && chave.alg === 'RS256' && chave.kid
  ));
});

for (const [cliente, callback] of clientes) {
  test(cliente + ' rejeita senha direta e autorização sem PKCE', async () => {
    const senha = await fetch(oidc + '/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: cliente,
        username: 'conta-inexistente',
        password: 'invalida',
      }),
    });
    assert.equal(senha.status, 400);
    assert.equal((await senha.json()).error, 'unauthorized_client');
    const autorizacao = await fetch(oidc + '/auth?' + new URLSearchParams({
      response_type: 'code',
      client_id: cliente,
      redirect_uri: callback,
      scope: 'openid',
    }), { redirect: 'manual' });
    assert.ok(autorizacao.status === 400 ||
      (autorizacao.status >= 300 && autorizacao.status < 400 &&
        autorizacao.headers.get('location')?.includes('error=')));
  });
}
