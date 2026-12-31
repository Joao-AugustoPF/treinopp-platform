import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { preparar } from './preparar.mjs';

test('Dokploy preserva o realm e separa rede, senhas e perfis por serviço', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'treinopp-dokploy-'));
  t.after(() => rmSync(tmp, { recursive: true }));
  const pasta = join(tmp, 'privado');
  const env = {
    PAINEL_HOST: 'painel.example.org',
    LOGIN_HOST: 'login.example.org',
    API_HOST: 'api.example.org',
    SMTP_HOST: 'smtp.example.org',
    SMTP_FROM: 'qa@example.org',
    SMTP_USER: 'qa',
    SMTP_PASSWORD: randomBytes(16).toString('hex') + "'# $NAO_EXPANDIR \\ !",
  };
  preparar(pasta, env, { dokploy: true });
  const nome = join(pasta, '.env.dokploy');
  const processo = { ...process.env, COMPOSE_PROFILES: '' };
  for (const linha of readFileSync(nome, 'utf8').trim().split('\n')) {
    delete processo[linha.split('=')[0]];
  }
  function config(...args) {
    const json = execFileSync(
      'docker',
      [
        'compose',
        '--env-file',
        nome,
        '-p',
        'treinopp-verificacao',
        '-f',
        'dokploy.yaml',
        ...args,
        'config',
        '--format',
        'json',
      ],
      { cwd: import.meta.dirname, env: processo, encoding: 'utf8', windowsHide: true }
    );
    return JSON.parse(json);
  }
  const { services, configs, networks } = config();
  assert.ok(!services.avisos && !services.operador);
  assert.ok(networks.privada.internal && networks['dokploy-network'].external);
  for (const [service, s] of Object.entries(services)) {
    assert.ok(!s.ports?.length, service);
    assert.equal(
      Object.hasOwn(s.networks ?? {}, 'dokploy-network'),
      service === 'entrada-treinopp'
    );
    assert.equal(Boolean(s.configs?.length), service === 'identidade');
    assert.equal(Boolean(s.environment?.TREINOPP_SESSION_KEY), service === 'painel');
    assert.equal(Boolean(s.environment?.NFSE_CHAVE), service === 'api');
    assert.ok(!JSON.stringify(s).includes(env.SMTP_PASSWORD.slice(0, 24)));
  }
  const entrada = services['entrada-treinopp'];
  assert.deepEqual(entrada.expose, ['8085']);
  assert.ok(
    Object.hasOwn(entrada.networks, 'privada') && Object.hasOwn(entrada.networks, 'publica')
  );
  assert.deepEqual(Object.keys(services.db.networks), ['privada']);
  assert.equal(services.api.network_mode, 'service:entrada-treinopp');
  assert.equal(services.mensagens.network_mode, services.api.network_mode);
  assert.equal(services.api.environment.OIDC_ISSUER, services.painel.environment.TREINOPP_ISSUER);
  const url = new URL(services.api.environment.DATABASE_URL);
  assert.ok(services.db.networks.privada.aliases.includes(url.hostname));
  assert.ok(url.password === services.db.environment.API_DB_PASSWORD);
  assert.ok(
    services.identidade.environment.KC_DB_PASSWORD === services.db.environment.KEYCLOAK_DB_PASSWORD
  );
  const realm = JSON.parse(configs.realm.content);
  assert.ok(realm.smtpServer.password === env.SMTP_PASSWORD);
  assert.equal(realm.verifyEmail, true);
  assert.equal(realm.smtpServer.host, env.SMTP_HOST);
  assert.deepEqual(realm.clients.find((c) => c.clientId === 'treinopp-web').webOrigins, [
    services.painel.environment.TREINOPP_PANEL_URL,
  ]);
  const perfis = config('--profile', 'push', '--profile', 'operacao').services;
  assert.deepEqual(perfis.operador.environment, services.migrar.environment);
  assert.deepEqual(perfis.avisos.profiles, ['push']);
});
