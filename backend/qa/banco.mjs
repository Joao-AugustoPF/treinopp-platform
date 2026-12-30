import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const docker = (args, input) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    input,
    timeout: 150_000,
    stdio: ['pipe', 'pipe', 'inherit'],
  }).trim();

const bancoOrigem = 'treinopp_teste';
const bancoCopia = 'treinopp_teste_restaurado';
const usuarioTeste = 'treinopp_teste';

export function validarOrigemRecuperacao(identidade) {
  if (identidade !== bancoOrigem + '|' + usuarioTeste) {
    throw new Error('Origem de recuperação recusada.');
  }
}

// O arquivo customizado circula apenas como bytes e nunca é enviado ao terminal.
async function executarBinario(args, entrada) {
  const processo = spawn('docker', args, {
    stdio: ['pipe', 'pipe', 'ignore'],
    signal: AbortSignal.timeout(150_000),
  });
  const encerrado = new Promise((resolve, reject) => {
    processo.once('error', reject);
    processo.once('close', (codigo) => resolve(codigo));
  });
  const saida = (async () => {
    const partes = [];
    let tamanho = 0;
    for await (const parte of processo.stdout) {
      tamanho += parte.length;
      if (tamanho > 64 * 1024 * 1024) throw new Error('Limite do ensaio excedido.');
      partes.push(parte);
    }
    return Buffer.concat(partes);
  })();
  const envio = pipeline(Readable.from(entrada ? [entrada] : []), processo.stdin);
  try {
    const [codigo, bytes] = await Promise.all([encerrado, saida, envio]);
    if (codigo !== 0) throw new Error('Falha no comando.');
    return bytes;
  } catch {
    processo.kill();
    throw new Error('Falha no fluxo binário de recuperação.');
  }
}

export async function withDatabase(test) {
  // O projeto e a senha são exclusivos deste processo de teste.
  const endpoint =
    process.env.DOCKER_HOST ||
    docker(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}']);
  assert.match(endpoint, /^(?:unix:\/\/\/|npipe:\/\/\/\/\.\/pipe\/)/, 'Use um daemon Docker local');
  const project = 'treinopp-qa-' + randomUUID();
  const password = randomBytes(24).toString('hex');
  const override = JSON.stringify({
    services: {
      db: {
        network_mode: 'bridge',
        ports: ['127.0.0.1::5432'],
        environment: { POSTGRES_PASSWORD: password },
      },
    },
  });
  const compose = (...args) =>
    docker(['compose', '-p', project, '-f', 'compose.yaml', '-f', '-', ...args], override);
  const label = 'label=com.docker.compose.project=' + project;
  function assertEmpty() {
    for (const query of [
      ['ps', '-aq'],
      ['volume', 'ls', '-q'],
      ['network', 'ls', '-q'],
    ]) {
      assert.equal(docker([...query, '--filter', label]), '', 'O projeto não está vazio');
    }
  }
  assertEmpty();
  compose('config', '--quiet');
  console.log('Ensaio', project);
  try {
    compose('up', '-d', '--wait', '--wait-timeout', '90', 'db');
    const id = compose('ps', '-q', 'db');
    assert.match(id, /^[a-f0-9]{12,64}$/);
    assert.equal(
      docker(['inspect', '--format', '{{index .Config.Labels "com.docker.compose.project"}}', id]),
      project
    );
    const target = compose('port', 'db', '5432');
    assert.match(target, /^127\.0\.0\.1:\d+$/);
    const sql = (input) =>
      docker(
        [
          'exec',
          '-i',
          id,
          'psql',
          '-X',
          '-qAt',
          '-v',
          'ON_ERROR_STOP=1',
          '-U',
          'treinopp_teste',
          '-d',
          'treinopp_teste',
        ],
        input
      );
    const directory = 'db/migrations';
    const files = readdirSync(directory)
      .filter((name) => name.endsWith('.up.sql'))
      .sort();
    const run = (name) => sql(readFileSync(directory + '/' + name, 'utf8'));
    const tables = () => sql("SELECT count(*) FROM pg_tables WHERE schemaname = 'public'");
    assert.equal(tables(), '0');
    files.forEach(run);
    const count = tables();
    assert.ok(Number(count) > 0);
    files.toReversed().forEach((name) => run(name.replace(/\.up\.sql$/, '.down.sql')));
    assert.equal(tables(), '0');
    files.forEach(run);
    assert.equal(tables(), count);
    console.log(files.length, 'migrações verificadas. Tabelas após reaplicação', count);
    const connection = (database) =>
      'postgres://' + usuarioTeste + ':' + password + '@' + target + '/' + database + '?sslmode=disable';
    async function withBackup(testBackup) {
      function conferirOrigem() {
        assert.equal(
          docker(['inspect', '--format', '{{index .Config.Labels "com.docker.compose.project"}}', id]),
          project
        );
        validarOrigemRecuperacao(sql("SELECT current_database() || '|' || current_user;"));
      }
      conferirOrigem();
      const arquivo = await executarBinario([
        'exec', '-i', id, 'pg_dump', '--format=custom', '--no-owner', '--no-privileges',
        '--username=' + usuarioTeste, '--dbname=' + bancoOrigem,
      ]);
      assert.ok(arquivo.length > 0, 'Cópia vazia');
      let iniciado = false;
      async function restaurar(...args) {
        if (args.length || iniciado) throw new Error('Destino de recuperação recusado.');
        iniciado = true;
        conferirOrigem();
        assert.equal(sql("SELECT count(*) FROM pg_database WHERE datname='" + bancoCopia + "';"), '0');
        sql('CREATE DATABASE ' + bancoCopia + ' TEMPLATE template0;');
        await executarBinario([
          'exec', '-i', id, 'pg_restore', '--exit-on-error', '--no-owner', '--no-privileges',
          '--username=' + usuarioTeste, '--dbname=' + bancoCopia,
        ], arquivo);
        return { connection: connection(bancoCopia) };
      }
      await testBackup({ restaurar });
    }
    await test({
      sql,
      connection: connection(bancoOrigem),
      withBackup,
    });
  } finally {
    compose('down', '--volumes');
    assertEmpty();
  }
}
