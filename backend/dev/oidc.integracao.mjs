import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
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
  test(cliente + ' abre o formulário com o tema TreinOPP e a foto local', async () => {
    const parametros = new URLSearchParams({
      client_id: cliente,
      redirect_uri: callback,
      response_type: 'code',
      scope: 'openid',
      code_challenge: randomBytes(32).toString('base64url'),
      code_challenge_method: 'S256',
    });
    const resposta = await fetch(oidc + '/auth?' + parametros, { redirect: 'error' });
    assert.equal(resposta.status, 200);
    const html = await resposta.text();
    assert.ok(html.includes('lang="pt-BR"'));
    assert.ok(html.includes('id="kc-form-login"'));
    const caminho = html.match(/href="([^"]+\/login\/treinopp\/css\/treinopp\.css)"/)?.[1];
    assert.ok(caminho, 'Folha de estilo do TreinOPP ausente');
    const url = new URL(caminho, emissor);
    assert.equal(url.origin, new URL(emissor).origin);
    const estilo = await fetch(url, { redirect: 'error' });
    assert.equal(estilo.status, 200);
    assert.ok((await estilo.text()).includes('../img/treino.jpg'));
    const foto = await fetch(new URL('../img/treino.jpg', url), { redirect: 'error' });
    assert.equal(foto.status, 200);
    assert.equal(foto.headers.get('content-type'), 'image/jpeg');
    await foto.body.cancel();
  });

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
