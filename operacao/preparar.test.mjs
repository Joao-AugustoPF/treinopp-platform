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
    { TREINOPP_CADASTRO: 'fehchado' },
  ]) {
    assert.throws(() => configurar({ ...env, ...entrada }));
  }
});

test('o piloto fechado dispensa SMTP sem liberar cadastro ou recuperação no Keycloak', () => {
  const { PAINEL_HOST, API_HOST, LOGIN_HOST } = env;
  const semEmail = { PAINEL_HOST, API_HOST, LOGIN_HOST };
  assert.throws(() => configurar(semEmail), /SMTP/);
  for (const origem of [semEmail, env]) {
    const arquivos = configurar({ ...origem, TREINOPP_CADASTRO: 'fechado' });
    const realm = arquivos['treinopp-realm.json'];
    assert.equal(realm.registrationAllowed, false);
    assert.equal(realm.resetPasswordAllowed, false);
    assert.equal(realm.verifyEmail, true);
    assert.deepEqual(realm.smtpServer, {});
    assert.equal(arquivos['painel.env'].TREINOPP_CADASTRO, 'fechado');
    assert.equal(arquivos['dominios.env'].TREINOPP_CADASTRO, 'fechado');
    assert.ok(!JSON.stringify(arquivos).includes(env.SMTP_PASSWORD));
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
  const login = (bloqueado) =>
    new Response('<div id="kc-header-wrapper"></div>' + (bloqueado ? '' : '<form></form>'), {
      status: bloqueado ? 400 : 200,
      headers: { 'content-type': 'text/html' },
    });
  let retorno = 'https://painel.example.org/api/auth/callback/';
  const testar = async (url, opcoes) => {
    assert.equal(opcoes.redirect, 'manual');
    const { pathname } = new URL(url);
    if (opcoes.method === 'HEAD') {
      assert.ok(['/', '/readyz', '/healthz'].includes(pathname));
      return new Response(null, { headers: { 'content-type': 'application/json' } });
    }
    if (url.startsWith('https://login.example.org/?'))
      return Response.redirect('https://painel.example.org/api/auth/login/', 302);
    if (pathname === '/readyz' || url === 'https://api.example.org/')
      return Response.json({ status: 'ok' });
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
    if (url.startsWith(oidc)) return login(false);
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
  assert.equal((await conferir(env, testar)).length, 20);
  await assert.rejects(
    conferir(env, (url, opcoes) =>
      opcoes.method === 'HEAD' ? new Response(null, { status: 405 }) : testar(url, opcoes)
    ),
    /HEAD .*405/
  );
  const fechado = { ...env, TREINOPP_CADASTRO: 'fechado' };
  await assert.rejects(conferir(fechado, testar), /sign-up/);
  const testarFechado = (url, opcoes) => {
    if (url.endsWith('/sign-up/') || url.includes('?action='))
      return Response.redirect('https://painel.example.org/auth/jwt/sign-in/', 303);
    if (url.startsWith(oidc) && !url.startsWith(oidc + 'auth?')) return login(true);
    return testar(url, opcoes);
  };
  const urls = await conferir(fechado, testarFechado);
  assert.equal(urls.length, 22);
  assert.ok(urls.every((endereco) => !endereco.includes('?')));
  // A interface pode esconder o link e o realm antigo ainda permitir cadastro pelo aplicativo.
  await assert.rejects(
    conferir(fechado, (url, opcoes) =>
      url.startsWith(oidc + 'registrations?') && url.includes('client_id=treinopp-app')
        ? login(false)
        : testarFechado(url, opcoes)
    ),
    /registrations/
  );
  await assert.rejects(conferir(env, testarFechado), /sign-up/);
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
