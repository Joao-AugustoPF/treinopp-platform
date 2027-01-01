import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, renameSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { preparar } from './preparar.mjs';
import { instalar } from './credenciais.mjs';

const destinos = {
  db: ['db'],
  identidade: ['identidade'],
  painel: ['painel'],
  migrar: ['banco'],
  operador: ['banco'],
  'sessao-aluno': ['identidade'],
  'primeira-academia': ['banco', 'identidade'],
  demonstracao: ['banco'],
  'revisao-apple': ['banco', 'identidade'],
  avisos: ['banco'],
  api: ['banco', 'fiscal', 'ia'],
  mensagens: ['banco', 'ia'],
  'entrada-treinopp': [],
};
function volumes(raiz) {
  mkdirSync(raiz);
  for (const volume of new Set(Object.values(destinos).flat())) mkdirSync(join(raiz, volume));
  return (nome) => parseEnv(readFileSync(join(raiz, nome, 'ambiente'), 'utf8'));
}

test('primeira instalação fechada gera uma vez e recusa volumes parciais', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'treinopp-volumes-'));
  t.after(() => rmSync(tmp, { recursive: true }));
  const raiz = join(tmp, 'config');
  const ler = volumes(raiz);
  const env = {
    PAINEL_HOST: 'painel.example.org',
    LOGIN_HOST: 'login.example.org',
    API_HOST: 'api.example.org',
    TREINOPP_CADASTRO: 'fechado',
  };
  assert.throws(
    () => instalar(raiz, { ...env, TREINOPP_CADASTRO: 'aberto' }, 'automatico'),
    /fechado/
  );
  assert.throws(() => instalar(raiz, { ...env, IA_CHAVE: 'parcial' }, 'automatico'), /parcial/);
  instalar(raiz, env, 'automatico');
  const chaves = ['db', 'identidade', 'painel', 'ia', 'fiscal', 'banco'];
  const antes = JSON.stringify(chaves.map(ler));
  const realm = JSON.parse(readFileSync(join(raiz, 'identidade', 'treinopp-realm.json'), 'utf8'));
  assert.equal(realm.registrationAllowed, false);
  assert.equal(realm.resetPasswordAllowed, false);
  assert.equal(realm.verifyEmail, true);
  assert.deepEqual(realm.smtpServer, {});
  assert.ok(ler('ia').IA_CHAVE !== ler('fiscal').NFSE_CHAVE);
  assert.ok(ler('db').API_DB_PASSWORD === new URL(ler('banco').DATABASE_URL).password);
  assert.ok(ler('db').KEYCLOAK_DB_PASSWORD === ler('identidade').KC_DB_PASSWORD);
  instalar(raiz, env, 'automatico');
  assert.ok(JSON.stringify(chaves.map(ler)) === antes);
  renameSync(join(raiz, 'fiscal', 'ambiente'), join(tmp, 'retida'));
  assert.throws(() => instalar(raiz, env, 'automatico'), /incompletos/);
});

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
  function config(arquivo, ...args) {
    const json = execFileSync(
      'docker',
      [
        'compose',
        '--env-file',
        arquivo,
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
  const { services, configs, networks } = config(nome);
  assert.ok(
    !services.avisos &&
      !services.operador &&
      !services['primeira-academia'] &&
      !services['revisao-apple'] &&
      !services.demonstracao
  );
  assert.deepEqual(
    Object.keys(services)
      .filter((id) => services[id].build)
      .sort(),
    ['migrar', 'painel']
  );
  assert.equal(services.migrar.image, services.api.image);
  assert.equal(services.migrar.image, services.mensagens.image);
  assert.ok(networks.privada.internal && networks['dokploy-network'].external);
  for (const [service, s] of Object.entries(services)) {
    assert.ok(!s.ports?.length, service);
    assert.equal(
      Object.hasOwn(s.networks ?? {}, 'dokploy-network'),
      service === 'entrada-treinopp'
    );
    assert.equal(Boolean(s.configs?.length), service === 'preparar');
    assert.equal(Boolean(s.environment?.TREINOPP_SESSION_KEY), service === 'preparar');
    assert.equal(Boolean(s.environment?.NFSE_CHAVE), service === 'preparar');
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
  assert.equal(services.preparar.network_mode, 'none');
  const raiz = join(tmp, 'volumes');
  const ler = volumes(raiz);
  const inicial = services.preparar.environment;
  instalar(raiz, inicial, configs.realm.content);
  assert.throws(
    () =>
      instalar(
        raiz,
        { ...inicial, POSTGRES_PASSWORD: randomBytes(32).toString('hex') },
        configs.realm.content
      ),
    /divergem/
  );
  const url = new URL(ler('banco').DATABASE_URL);
  assert.ok(services.db.networks.privada.aliases.includes(url.hostname));
  assert.ok(url.password === ler('db').API_DB_PASSWORD);
  assert.ok(ler('identidade').KC_DB_PASSWORD === ler('db').KEYCLOAK_DB_PASSWORD);
  assert.ok(ler('painel').TREINOPP_SESSION_KEY === inicial.TREINOPP_SESSION_KEY);
  assert.ok(ler('fiscal').NFSE_CHAVE === inicial.NFSE_CHAVE);
  const realm = JSON.parse(readFileSync(join(raiz, 'identidade', 'treinopp-realm.json'), 'utf8'));
  assert.equal(services.painel.environment.TREINOPP_CADASTRO, 'aberto');
  assert.ok(realm.registrationAllowed && realm.resetPasswordAllowed);
  assert.ok(realm.smtpServer.password === env.SMTP_PASSWORD);
  assert.equal(realm.verifyEmail, true);
  assert.equal(realm.smtpServer.host, env.SMTP_HOST);
  assert.deepEqual(realm.clients.find((c) => c.clientId === 'treinopp-web').webOrigins, [
    services.painel.environment.TREINOPP_PANEL_URL,
  ]);
  const perfis = config(
    nome,
    '--profile',
    'push',
    '--profile',
    'operacao',
    '--profile',
    'primeira-academia',
    '--profile',
    'sessao-aluno',
    '--profile',
    'revisao-apple',
    '--profile',
    'demonstracao'
  ).services;
  const primeira = perfis['primeira-academia'];
  assert.deepEqual(Object.keys(primeira.networks), ['privada']);
  assert.ok(primeira.read_only && !primeira.ports?.length);
  assert.equal(primeira.restart, 'no');
  assert.equal(primeira.build.target, 'primeira');
  assert.deepEqual(primeira.profiles, ['primeira-academia']);
  const aluno = perfis['sessao-aluno'];
  assert.deepEqual(aluno.profiles, ['sessao-aluno']);
  assert.deepEqual(Object.keys(aluno.networks), ['privada']);
  assert.deepEqual(Object.keys(aluno.environment).sort(), ['LOGIN_HOST','TREINOPP_CADASTRO']);
  assert.equal(aluno.entrypoint.at(-1), 'sessao-aluno');
  const revisao = perfis['revisao-apple'];
  assert.deepEqual(revisao.command, ['revisao-apple']);
  assert.deepEqual(revisao.profiles, ['revisao-apple']);
  assert.deepEqual(Object.keys(revisao.networks), ['privada']);
  assert.ok(revisao.read_only && !revisao.ports?.length);
  assert.equal(revisao.restart, 'no');
  assert.ok(!('GESTOR_EMAIL' in revisao.environment));
  const demo = perfis.demonstracao;
  assert.deepEqual(demo.profiles, ['demonstracao']);
  assert.deepEqual(Object.keys(demo.networks), ['privada']);
  assert.ok(demo.read_only && !demo.ports?.length && demo.volumes.every((v) => v.read_only));
  assert.equal(demo.user, '65532:65532');
  assert.equal(demo.restart, 'no');
  assert.equal(demo.image, services.db.image);
  for (const [id, permitidos] of Object.entries(destinos)) {
    const montagens = (perfis[id].volumes ?? []).filter((v) => v.source.startsWith('chave-'));
    assert.ok(montagens.every((v) => v.read_only));
    assert.deepEqual(montagens.map((v) => v.source.slice(6)).sort(), permitidos, id);
  }
  assert.deepEqual(perfis.avisos.profiles, ['push']);
  const fechado = join(tmp, 'fechado');
  preparar(fechado, { ...env, TREINOPP_CADASTRO: 'fechado', SMTP_PASSWORD: '' }, { dokploy: true });
  const piloto = config(join(fechado, '.env.dokploy'));
  const identidade = JSON.parse(piloto.configs.realm.content);
  assert.equal(piloto.services.painel.environment.TREINOPP_CADASTRO, 'fechado');
  assert.equal(identidade.registrationAllowed, false);
  assert.equal(identidade.resetPasswordAllowed, false);
  assert.deepEqual(identidade.smtpServer, {});
});
