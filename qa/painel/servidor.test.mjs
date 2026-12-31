import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { register } from 'node:module';
import test from 'node:test';

import { exportJWK, generateKeyPair, SignJWT } from 'jose';

// O Next resolve imports TypeScript sem extensão; o executor isolado do Node precisa da extensão.
register(
  'data:text/javascript,' +
    encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    if (context.parentURL?.includes('/src/lib/server/oidc/') && specifier.startsWith('./')) {
      return nextResolve(specifier + '.ts', context);
    }
    return nextResolve(specifier, context);
  }
`)
);
const { caminhoValido, configuracao, retornoSeguro } =
  await import('../../src/lib/server/oidc/base.ts');
const { callback, login, logout } = await import('../../src/lib/server/oidc/sessao.ts');
const { midia, ponte, retornoMercadoPago } = await import('../../src/lib/server/oidc/ponte.ts');

test('aceita somente retornos internos e segmentos de recurso', () => {
  assert.equal(retornoSeguro('/academias/?page=2'), '/academias/?page=2');
  for (const valor of [
    'https://evil.test',
    '//evil.test',
    '/%2f%2fevil.test',
    '/\\evil.test',
    '/api/auth/callback/',
    '/%0aevil',
  ]) {
    assert.equal(retornoSeguro(valor), '/');
  }
  assert.equal(caminhoValido(['academias', '12', 'alunos']), true);
  for (const partes of [['..'], ['a/b'], ['%2e%2e'], ['https://evil.test'], []]) {
    assert.equal(caminhoValido(partes), false);
  }
});

test('sem cadastro, login funciona e a ponte não inicia registro ou troca de senha', (t) => {
  const original = process.env;
  t.after(() => {
    process.env = original;
  });
  process.env = {
    ...original,
    TREINOPP_CADASTRO: 'fechado',
    TREINOPP_ISSUER: 'https://login.example.org/realms/treinopp',
    TREINOPP_API_URL: 'https://api.example.org',
    TREINOPP_PANEL_URL: 'https://painel.example.org',
    TREINOPP_SESSION_KEY: randomBytes(32).toString('base64'),
  };
  const inicio = 'https://painel.example.org/api/auth/login/';
  assert.match(login(new Request(inicio)).headers.get('location'), /openid-connect\/auth\?/);
  for (const acao of ['register', 'reset']) {
    const res = login(new Request(inicio + '?action=' + acao));
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('location'), 'https://painel.example.org/auth/jwt/sign-in/');
    assert.equal(res.headers.has('set-cookie'), false);
  }
});

test('sessão OIDC, proxy e retorno do Mercado Pago respeitam as fronteiras', async (t) => {
  const painel = 'http://127.0.0.1:8082';
  const issuer = 'http://127.0.0.1:18981/realms/treinopp';
  const api = 'http://127.0.0.1:18980';
  const env = {
    TREINOPP_ISSUER: issuer,
    TREINOPP_API_URL: api,
    TREINOPP_PANEL_URL: painel,
    TREINOPP_SESSION_KEY: randomBytes(32).toString('base64'),
  };
  for (const [nome, valor] of Object.entries(env)) {
    const anterior = process.env[nome];
    process.env[nome] = valor;
    t.after(() => {
      if (anterior === undefined) delete process.env[nome];
      else process.env[nome] = anterior;
    });
  }
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'teste', use: 'sig', alg: 'RS256' };
  let nonce = '',
    nonceInvalido = false,
    refreshes = 0,
    saidas = 0,
    troca = 0,
    aud = 'treinopp-api';
  const chamadas = [];
  async function assinar(tipo, audiencia, segundos, n) {
    return new SignJWT({ typ: tipo, azp: 'treinopp-web', ...(n ? { nonce: n } : {}) })
      .setProtectedHeader({ alg: 'RS256', kid: 'teste' })
      .setIssuer(issuer)
      .setAudience(audiencia)
      .setSubject('usuario-teste')
      .setIssuedAt()
      .setExpirationTime(`${segundos}s`)
      .sign(privateKey);
  }
  t.mock.method(globalThis, 'fetch', async (entrada, opcoes = {}) => {
    const url = String(entrada);
    if (url === issuer + '/protocol/openid-connect/certs') return Response.json({ keys: [jwk] });
    if (url === issuer + '/protocol/openid-connect/token') {
      const params = new URLSearchParams(opcoes.body);
      if (params.get('grant_type') === 'refresh_token') refreshes += 1;
      else troca += 1;
      return Response.json({
        access_token: await assinar('Bearer', aud, refreshes ? 300 : 20),
        id_token: await assinar('ID', 'treinopp-web', 300, nonceInvalido ? 'incorreto' : nonce),
        refresh_token: `refresh-${refreshes}`,
        refresh_expires_in: 1800,
      });
    }
    if (url === issuer + '/protocol/openid-connect/logout') {
      saidas += 1;
      assert.equal(opcoes.body.get('client_id'), 'treinopp-web');
      assert.ok(opcoes.body.get('refresh_token'));
      return new Response(null, { status: 204 });
    }
    if (url.startsWith(api + '/v1/')) {
      chamadas.push({
        url,
        method: opcoes.method,
        headers: new Headers(opcoes.headers),
        body: opcoes.body,
      });
      if (url.endsWith('/mercadopago/conectar'))
        return Response.json({
          url: 'https://auth.mercadopago.com/authorization?state=' + 'a'.repeat(43),
        });
      if (url.endsWith('/mercadopago/callback')) return new Response(null, { status: 204 });
      return Response.json({ id: 1, vinculos: [] });
    }
    if (url.startsWith(api + '/midia/')) {
      assert.equal(new Headers(opcoes.headers).get('range'), 'bytes=0-3');
      assert.equal(new Headers(opcoes.headers).has('cookie'), false);
      return new Response('abcd', {
        status: 206,
        headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-3/8' },
      });
    }
    throw new Error('Destino inesperado.');
  });
  const req = (path, cookie = '', method = 'GET', extra = {}) =>
    new Request(painel + path, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...extra },
    });
  const cookies = (res) =>
    res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
  const inicio = login(req('/api/auth/login/?returnTo=%2Facademias%2F'));
  const authorize = new URL(inicio.headers.get('location'));
  assert.equal(authorize.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(authorize.searchParams.get('client_id'), 'treinopp-web');
  assert.equal(
    new URL(login(req('/api/auth/login/?action=register')).headers.get('location')).pathname,
    '/realms/treinopp/protocol/openid-connect/registrations'
  );
  assert.equal(
    new URL(login(req('/api/auth/login/?action=reset')).headers.get('location')).pathname,
    '/realms/treinopp/protocol/openid-connect/forgot-credentials'
  );
  nonce = authorize.searchParams.get('nonce');
  const state = authorize.searchParams.get('state');
  const fluxo = cookies(inicio);
  const invalido = await callback(req('/api/auth/callback/?state=errado&code=codigo', fluxo));
  assert.match(invalido.headers.get('location'), /erro=1/);
  assert.equal(troca, 0);
  aud = 'outra-api';
  const audienciaErrada = await callback(
    req(`/api/auth/callback/?state=${state}&code=codigo`, fluxo)
  );
  assert.match(audienciaErrada.headers.get('location'), /erro=1/);
  aud = 'treinopp-api';
  nonceInvalido = true;
  const nonceRuim = await callback(req(`/api/auth/callback/?state=${state}&code=codigo`, fluxo));
  assert.match(nonceRuim.headers.get('location'), /erro=1/);
  nonceInvalido = false;
  const entrada = await callback(req(`/api/auth/callback/?state=${state}&code=codigo`, fluxo));
  assert.equal(entrada.headers.get('location'), painel + '/academias/');
  const sessao = cookies(entrada)
    .split('; ')
    .filter((c) => !c.startsWith('treinopp_oidc='))
    .join('; ');
  assert.match(entrada.headers.getSetCookie().join(' '), /HttpOnly; SameSite=Lax/);
  assert.equal(sessao.includes('refresh-'), false);
  assert.equal((await ponte(req('/api/v1/me/'), ['me'])).status, 401);
  assert.equal(
    (
      await ponte(req('/api/v1/academias/', sessao, 'POST', { origin: 'https://evil.test' }), [
        'academias',
      ])
    ).status,
    403
  );
  assert.equal((await logout(req('/api/auth/logout/', sessao, 'POST'))).status, 403);
  const resultados = await Promise.all(
    [0, 1, 2].map(() => ponte(req('/api/v1/me/?page=1', sessao), ['me']))
  );
  assert.deepEqual(
    resultados.map((r) => r.status),
    [200, 200, 200]
  );
  assert.equal(refreshes, 1);
  assert.ok(resultados.every((r) => cookies(r).includes('treinopp_session=')));
  assert.ok(
    chamadas.every(
      (c) =>
        c.url === api + '/v1/me?page=1' &&
        c.headers.has('authorization') &&
        !c.headers.has('cookie')
    )
  );
  const renovada = cookies(resultados[0]);
  const invalida = new Request(painel + '/api/v1/academias/', {
    method: 'POST',
    headers: { cookie: renovada, origin: painel, 'content-type': 'application/json' },
    body: '{',
  });
  assert.equal((await ponte(invalida, ['academias'])).status, 400);
  const grande = new Request(painel + '/api/v1/academias/', {
    method: 'POST',
    headers: { cookie: renovada, origin: painel, 'content-length': String(50 * 1024 * 1024 + 1) },
  });
  assert.equal((await ponte(grande, ['academias'])).status, 413);
  const escrita = new Request(painel + '/api/v1/academias/', {
    method: 'POST',
    headers: {
      cookie: renovada,
      origin: painel,
      'content-type': 'application/json',
      authorization: 'Bearer externo',
      'idempotency-key': 'tentativa-1',
      'x-interno': 'segredo',
    },
    body: '{"nome":"Academia"}',
  });
  assert.equal((await ponte(escrita, ['academias'])).status, 200);
  const encaminhada = chamadas.at(-1);
  assert.notEqual(encaminhada.headers.get('authorization'), 'Bearer externo');
  assert.equal(encaminhada.headers.get('idempotency-key'), 'tentativa-1');
  assert.equal(encaminhada.headers.has('x-interno'), false);
  const conectar = await ponte(
    req('/api/v1/academias/12/mercadopago/conectar/', renovada, 'POST', { origin: painel }),
    ['academias', '12', 'mercadopago', 'conectar']
  );
  assert.equal(conectar.status, 200);
  const tentativa = cookies(conectar);
  assert.match(tentativa, /^treinopp_mp=/);
  const retornoRuim = await retornoMercadoPago(
    req('/api/mercadopago/callback/?code=codigo&state=outro', renovada + '; ' + tentativa)
  );
  assert.match(retornoRuim.headers.get('location'), /mercadopago=erro/);
  const retorno = await retornoMercadoPago(
    req(
      '/api/mercadopago/callback/?code=codigo&state=' + 'a'.repeat(43),
      renovada + '; ' + tentativa
    )
  );
  assert.equal(retorno.headers.get('location'), painel + '/financeiro/?mercadopago=conectado');
  assert.equal(chamadas.at(-1).url, api + '/v1/academias/12/mercadopago/callback');
  assert.deepEqual(JSON.parse(chamadas.at(-1).body.toString()), {
    code: 'codigo',
    state: 'a'.repeat(43),
  });
  const video = await midia(
    req('/api/midia/abc/?assinatura=x', sessao, 'GET', { range: 'bytes=0-3' }),
    ['abc']
  );
  assert.equal(video.status, 206);
  assert.equal(await video.text(), 'abcd');
  assert.equal(video.headers.get('content-range'), 'bytes 0-3/8');
  const saida = await logout(req('/api/auth/logout/', renovada, 'POST', { origin: painel }));
  assert.equal(
    new URL(saida.headers.get('location')).pathname,
    '/realms/treinopp/protocol/openid-connect/logout'
  );
  assert.equal(new URL(saida.headers.get('location')).searchParams.has('id_token_hint'), false);
  assert.equal(saidas, 1);
  assert.equal(saida.headers.getSetCookie().length, 3);
  process.env.TREINOPP_API_URL = 'http://externo.test';
  assert.throws(configuracao);
});
