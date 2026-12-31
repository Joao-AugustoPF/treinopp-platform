import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { prepararConfiguracao, validarSubnet } from './ambiente.mjs';
import { ajustesDeTema } from './conta.mjs';

test('o tema entra em instalações existentes sem reenviar contas, clientes ou SMTP', () => {
  const atual = {
    displayName: 'TreinOPP',
    supportedLocales: ['es', 'en'],
    users: [],
    clients: [],
    smtpServer: { host: 'mailpit' },
  };
  const ajustes = ajustesDeTema(atual);
  assert.deepEqual(ajustes, {
    displayNameHtml: 'Trein<span>OPP</span>',
    loginTheme: 'treinopp',
    internationalizationEnabled: true,
    defaultLocale: 'pt-BR',
    supportedLocales: ['es', 'en', 'pt-BR'],
  });
  assert.deepEqual(ajustesDeTema({ ...atual, ...ajustes }), {});
});

test('segredos são exclusivos, persistentes e inválidos são recusados', () => {
  const diretorio = mkdtempSync(join(tmpdir(), 'treinopp-dev-'));
  try {
    const primeira = prepararConfiguracao(diretorio, true);
    const segunda = prepararConfiguracao(diretorio, true);
    assert.deepEqual(segunda, primeira);
    const senhas = Object.entries(primeira)
      .filter(([chave]) => chave.endsWith('PASSWORD'))
      .map(([, valor]) => valor);
    assert.equal(senhas.length, 4);
    assert.equal(new Set(senhas).size, 4);
    assert.ok(senhas.every((senha) => /^[a-f0-9]{64}$/.test(senha)));
    writeFileSync(join(diretorio, 'compose.env'), 'API_DB_PASSWORD=invalida\n');
    assert.throws(() => prepararConfiguracao(diretorio), /incompleta/);
  } finally {
    rmSync(diretorio, { recursive: true, force: true });
  }
});

test('subnet exige endereço de rede IPv4 válido', () => {
  assert.equal(validarSubnet('10.218.52.0/24'), '10.218.52.0/24');
  assert.equal(validarSubnet('172.24.0.0/16'), '172.24.0.0/16');
  for (const subnet of ['10.218.52.1/24', '10.218.52.0/33', 'localhost/24', '::1/128', '']) {
    assert.throws(() => validarSubnet(subnet), /TREINOPP_SUBNET/);
  }
});

test('realm limita clientes, redirecionamentos, audiência e fluxos', () => {
  const realm = JSON.parse(readFileSync(new URL('./keycloak/treinopp-realm.json', import.meta.url)));
  assert.equal(realm.registrationAllowed, true);
  assert.equal(realm.resetPasswordAllowed, true);
  assert.equal(realm.verifyEmail, true);
  assert.equal(realm.smtpServer.host, 'mailpit');
  assert.equal(realm.smtpServer.port, '1025');
  assert.equal(realm.users, undefined);
  const esperado = new Map([
    ['treinopp-web', ['http://127.0.0.1:8082/api/auth/callback/', 'http://127.0.0.1:8082/auth/jwt/sign-in/']],
    ['treinopp-app', ['treinopp://auth/callback', 'treinopp://auth/logout']],
  ]);
  for (const [nome, [callback, logout]] of esperado) {
    const cliente = realm.clients.find((item) => item.clientId === nome);
    assert.ok(cliente);
    assert.equal(cliente.publicClient, true);
    assert.equal(cliente.standardFlowEnabled, true);
    assert.equal(cliente.implicitFlowEnabled, false);
    assert.equal(cliente.directAccessGrantsEnabled, false);
    assert.deepEqual(cliente.redirectUris, [callback]);
    assert.equal(cliente.attributes['post.logout.redirect.uris'], logout);
    assert.equal(cliente.attributes['pkce.code.challenge.method'], 'S256');
    assert.ok(['basic', 'profile', 'email'].every((escopo) => cliente.defaultClientScopes.includes(escopo)));
    const audiencia = cliente.protocolMappers.find((mapper) => mapper.protocolMapper === 'oidc-audience-mapper');
    assert.equal(audiencia.config['included.client.audience'], 'treinopp-api');
    assert.equal(audiencia.config['access.token.claim'], 'true');
    assert.equal(audiencia.config['id.token.claim'], 'false');
  }
  assert.equal(realm.clients.find((cliente) => cliente.clientId === 'treinopp-api').bearerOnly, true);
});
