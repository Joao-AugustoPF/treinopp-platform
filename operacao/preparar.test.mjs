import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { configurar, preparar } from './preparar.mjs';
import { conferir } from './verificar.mjs';

const env = {
  PAINEL_HOST: 'painel.example.org',
  API_HOST: 'api.example.org',
  LOGIN_HOST: 'login.example.org',
  SMTP_HOST: 'smtp.example.org',
  SMTP_FROM: 'acesso@example.org',
  SMTP_USER: 'qa',
  SMTP_PASSWORD: randomBytes(16).toString('hex'),
};

test('os dois clientes usam a mesma identidade e somente o painel recebe chave de sessão', () => {
  const arquivos = configurar(env);
  const app = arquivos['aluno.env'];
  const web = arquivos['painel.env'];
  assert.deepEqual(app, {
    EXPO_PUBLIC_TREINOPP_API: web.TREINOPP_API_URL,
    EXPO_PUBLIC_TREINOPP_ISSUER: web.TREINOPP_ISSUER,
  });
  assert.equal(arquivos['oidc.env'].OIDC_ISSUER, web.TREINOPP_ISSUER);
  assert.equal(Buffer.from(web.TREINOPP_SESSION_KEY, 'base64').length, 32);
  assert.equal(arquivos['api.env'].IA_CHAVE, arquivos['mensagens.env'].IA_CHAVE);
  assert.notEqual(arquivos['api.env'].NFSE_CHAVE, arquivos['api.env'].IA_CHAVE);
  assert.ok(!('NFSE_CHAVE' in arquivos['mensagens.env']));
  const realm = arquivos['treinopp-realm.json'];
  assert.equal(realm.loginTheme, 'treinopp');
  assert.equal(realm.displayNameHtml.replace(/<[^>]+>/g, ''), realm.displayName);
  assert.equal(realm.displayName, 'TreinOPP');
  assert.equal(realm.verifyEmail, true);
  assert.equal(realm.smtpServer.starttls, 'true');
  const cliente = (nome) => realm.clients.find((c) => c.clientId === nome);
  assert.deepEqual(cliente('treinopp-app').redirectUris, ['treinopp://auth/callback']);
  assert.deepEqual(cliente('treinopp-web').redirectUris, [
    'https://painel.example.org/api/auth/callback/',
  ]);
  for (const id of ['treinopp-app', 'treinopp-web']) {
    assert.equal(cliente(id).attributes['pkce.code.challenge.method'], 'S256');
    assert.equal(cliente(id).directAccessGrantsEnabled, false);
  }
  for (const [nome, valor] of Object.entries(arquivos)) {
    if (nome !== 'treinopp-realm.json')
      assert.ok(!JSON.stringify(valor).includes(env.SMTP_PASSWORD));
    if (nome !== 'painel.env') assert.ok(!JSON.stringify(valor).includes(web.TREINOPP_SESSION_KEY));
  }
  assert.doesNotMatch(JSON.stringify(realm), /mailpit|localhost|127\.0\.0\.1|http:\/\//);
});

test('o login usa a marca do painel e serve a fonte local', () => {
  const arquivos = new URL('tema/login/resources/', import.meta.url);
  for (const [origem, destino] of [
    ['logo/treinopp.svg', 'img/treinopp.svg'],
    ['favicon.ico', 'img/favicon.ico'],
  ]) {
    assert.deepEqual(
      readFileSync(new URL('../public/' + origem, import.meta.url)),
      readFileSync(new URL(destino, arquivos))
    );
  }
  assert.equal(
    readFileSync(new URL('inter-latin-wght-normal.woff2', arquivos)).subarray(0, 4).toString(),
    'wOF2'
  );
});

test('recusa configuração incompleta, domínios conflitantes e credenciais na origem', () => {
  for (const entrada of [
    { SMTP_PASSWORD: '' },
    { LOGIN_HOST: env.PAINEL_HOST },
    { API_HOST: 'http://localhost' },
    { API_HOST: 'pessoa@api.example.org' },
    { SMTP_PORT: '25' },
  ]) {
    assert.throws(() => configurar({ ...env, ...entrada }));
  }
});

test('o preparo nunca substitui as configurações de uma instalação anterior', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'treinopp-config-'));
  t.after(() => rmSync(tmp, { recursive: true }));
  const pasta = join(tmp, 'privado');
  preparar(pasta, env);
  const banco = () => readFileSync(join(pasta, 'banco.env'), 'utf8');
  const original = banco();
  assert.throws(() => preparar(pasta, env), /já existe/);
  assert.equal(banco(), original);
});

test('a conferência verifica o retorno do login e falha com troca de origem ou banco indisponível', async () => {
  const issuer = 'https://login.example.org/realms/treinopp';
  const oidc = issuer + '/protocol/openid-connect/';
  let retorno = 'https://painel.example.org/api/auth/callback/';
  const testar = async (url, opcoes) => {
    assert.equal(opcoes.redirect, 'manual');
    const { pathname } = new URL(url);
    if (pathname === '/readyz') return Response.json({ status: 'ok' });
    if (pathname === '/v1/me') return Response.json({ code: 'nao_autenticado' }, { status: 401 });
    if (pathname === '/admin/' || pathname.startsWith('/realms/master/')) {
      return new Response(null, { status: 404 });
    }
    if (pathname.endsWith('/openid-configuration')) {
      return Response.json({
        issuer,
        jwks_uri: oidc + 'certs',
        authorization_endpoint: oidc + 'auth',
        token_endpoint: oidc + 'token',
      });
    }
    if (pathname.startsWith('/api/auth/')) {
      const endereco = new URL(oidc + (pathname.endsWith('/login/') ? 'auth' : 'registrations'));
      endereco.search = new URLSearchParams({
        client_id: 'treinopp-web',
        redirect_uri: retorno,
        code_challenge_method: 'S256',
        code_challenge: 'teste',
      });
      return new Response(null, {
        status: 303,
        headers: { 'set-cookie': 'teste=qa; Secure; HttpOnly', location: endereco.href },
      });
    }
    return new Response('TreinOPP', { headers: { 'content-type': 'text/html' } });
  };
  assert.equal((await conferir(env, testar)).length, 9);
  for (const publico of ['/admin/', '/realms/master/']) {
    await assert.rejects(
      conferir(env, (url, opcoes) =>
        new URL(url).pathname.startsWith(publico)
          ? new Response('acesso indevido')
          : testar(url, opcoes)
      ),
      /login\.example\.org/
    );
  }
  retorno = 'https://outro.example.org/api/auth/callback/';
  await assert.rejects(conferir(env, testar), /auth\/login/);
  await assert.rejects(
    conferir(env, async () => new Response(null, { status: 503 })),
    /readyz/
  );
});
