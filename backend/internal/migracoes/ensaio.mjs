import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';

const backend = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const docker = (args, env = process.env) =>
  execFileSync('docker', args, {
    encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000,
  }).trim();
const aleatorio = () => randomBytes(12).toString('hex');
const idEnsaio = aleatorio();
const nome = 'treinopp-migracoes-' + idEnsaio;
const banco = 'treinopp_mig_' + idEnsaio;
const senha = randomBytes(24).toString('hex');
const marca = randomBytes(24).toString('hex');
const rotulo = 'treinopp.migracoes.ensaio';
let container;

try {
  const contexto = docker(['context', 'show']);
  const endpoint = docker(['context', 'inspect', contexto, '--format', '{{.Endpoints.docker.Host}}']);
  for (const host of [endpoint, process.env.DOCKER_HOST].filter(Boolean)) {
    if (!host.startsWith('unix:///') && !host.startsWith('npipe:////./pipe/')) {
      throw new Error('Use um daemon Docker local.');
    }
  }
  if (docker(['ps', '-aq', '--filter', 'name=^/' + nome + '$'])) {
    throw new Error('O nome do contêiner já existe.');
  }
  container = docker([
    'create', '--name', nome, '--label', rotulo + '=' + marca,
    '--network', 'bridge', '-p', '127.0.0.1::5432',
    '-e', 'POSTGRES_USER=treinopp_ensaio', '-e', 'POSTGRES_DB=' + banco,
    '-e', 'POSTGRES_PASSWORD', 'postgres:17.10-alpine',
  ], { ...process.env, POSTGRES_PASSWORD: senha });
  if (!/^[a-f0-9]{64}$/.test(container) ||
      docker(['inspect', '--format', '{{index .Config.Labels "' + rotulo + '"}}', container]) !== marca) {
    throw new Error('Não foi possível confirmar a propriedade do contêiner.');
  }
  docker(['start', container]);
  let pronto = false;
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    try {
      docker(['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'treinopp_ensaio', '-d', banco]);
      pronto = true;
      break;
    } catch {
      await esperar(1000);
    }
  }
  if (!pronto) throw new Error('PostgreSQL não ficou pronto.');
  docker([
    'exec', container, 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'treinopp_ensaio',
    '-d', banco, '-c', "ALTER DATABASE " + banco + " SET treinopp_ensaio.propriedade = '" + marca + "'",
  ]);
  const porta = docker(['port', container, '5432/tcp']);
  if (!/^127\.0\.0\.1:\d+$/.test(porta)) throw new Error('Porta local inválida.');
  console.log('Ensaio PostgreSQL descartável:', nome);
  execFileSync('go', ['test', '-count=1', '-run', '^TestPostgres$', './internal/migracoes'], {
    cwd: backend, stdio: 'inherit',
    env: {
      ...process.env,
      TREINOPP_URL_MIGRACOES: 'postgres://treinopp_ensaio:' + senha + '@' + porta + '/' + banco + '?sslmode=disable',
      TREINOPP_ENSAIO_MIGRACOES: marca,
    },
  });
} catch (erro) {
  console.error('Falha no ensaio de migrações. Confira o Docker local e o resultado dos testes.');
  process.exitCode = 1;
} finally {
  if (container) {
    try {
      if (/^[a-f0-9]{64}$/.test(container) &&
          docker(['inspect', '--format', '{{index .Config.Labels "' + rotulo + '"}}', container]) === marca) {
        docker(['rm', '-f', '-v', container]);
      } else {
        throw new Error('Propriedade não confirmada.');
      }
    } catch {
      console.error('Não foi possível remover o contêiner do ensaio:', nome);
      process.exitCode = 1;
    }
  }
}
