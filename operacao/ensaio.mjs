import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import {
  copyFileSync,
  constants,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as esperar } from 'node:timers/promises';
import { preparar } from './preparar.mjs';

const versao = process.argv[2];
const dokploy = process.argv[3] === '--dokploy';
if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(versao ?? '')) {
  throw Error('Informe a etiqueta das duas imagens locais para o ensaio.');
}

const projeto = 'treinopp-qa-' + randomBytes(8).toString('hex');
const tmp = mkdtempSync(join(tmpdir(), projeto + '-'));
const pasta = join(tmp, 'config');
const bloco = 2 * randomInt(1, 126);
const env = {
  ...process.env,
  TREINOPP_CONFIG: pasta.replaceAll('\\', '/'),
  VERSAO: versao,
  PAINEL_HOST: 'painel.example.org',
  API_HOST: 'api.example.org',
  LOGIN_HOST: 'login.example.org',
  QA_PRIVADA: '10.216.' + bloco + '.0/24',
  QA_PUBLICA: '10.216.' + (bloco + 1) + '.0/24',
  QA_ENTRADA: '10.217.' + bloco + '.0/24',
  COMPOSE_PROFILES: '',
};
const base = [
  'compose',
  '--env-file',
  join(pasta, dokploy ? '.env.dokploy' : 'dominios.env'),
  '-p',
  projeto,
  '-f',
  dokploy ? 'dokploy.yaml' : 'compose.yaml',
  '-f',
  'ensaio.yaml',
  ...(dokploy ? ['-f', 'ensaio.dokploy.yaml'] : []),
];
const opcoes = { env, cwd: import.meta.dirname, windowsHide: true };

function compose(...args) {
  return execFileSync('docker', [...base, ...args], {
    ...opcoes,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function prepararEnsaio() {
  preparar(
    pasta,
    {
      ...env,
      SMTP_HOST: 'smtp.example.org',
      SMTP_FROM: 'qa@example.org',
      SMTP_USER: 'qa',
      SMTP_PORT: '587',
      SMTP_PASSWORD: randomBytes(16).toString('hex'),
    },
    { dokploy }
  );
  mkdirSync(join(pasta, 'ca'));
  mkdirSync(join(pasta, 'amostras'));
  const caddy = dokploy
    ? '{\n  admin off\n}\npainel.example.org, login.example.org, api.example.org {\n  reverse_proxy entrada-treinopp:8085\n}\n'
    : readFileSync(new URL('Caddyfile', import.meta.url), 'utf8');
  writeFileSync(join(pasta, 'Caddyfile'), caddy.replace('admin off', 'admin off\n  local_certs'));
  const arquivo = join(pasta, 'treinopp-realm.json');
  const realm = JSON.parse(readFileSync(arquivo, 'utf8'));
  realm.smtpServer = {
    host: 'mailpit',
    port: '1025',
    from: 'qa@example.org',
    auth: 'false',
    ssl: 'false',
    starttls: 'false',
  };
  writeFileSync(arquivo, JSON.stringify(realm));
  if (dokploy) env.TREINOPP_REALM = JSON.stringify(realm);
  const conf = JSON.parse(compose('--profile', 'ensaio', 'config', '--format', 'json'));
  assert.equal(conf.name, projeto);
  assert.ok(Object.values(conf.networks).every((n) => n.internal && !n.external));
  assert.ok(
    Object.values(conf.volumes).every((v) => !v.external && v.name.startsWith(projeto + '_'))
  );
  assert.ok(Object.values(conf.services).every((s) => !s.ports?.length));
}

async function cadastro() {
  // Só o controlador tem acesso ao Docker. O navegador pede a liberação pelo terminal.
  const filho = spawn(
    'docker',
    [...base, 'run', '--no-deps', '--pull', 'never', '--rm', '-T', 'navegador'],
    { ...opcoes, stdio: ['pipe', 'pipe', 'inherit'], timeout: 180000 }
  );
  const encerrado = once(filho, 'close');
  const tipos = new Set(['academia', 'personal']);
  try {
    for await (const linha of createInterface({ input: filho.stdout })) {
      const pedido = /^liberar ([1-9]\d*) (academia|personal)$/.exec(linha);
      if (!pedido) continue;
      const [, id, tipo] = pedido;
      assert.ok(tipos.delete(tipo));
      const operar = (acao) =>
        compose('run', '--no-deps', '--pull', 'never', '--rm', '-T', 'operador', acao, id, tipo);
      operar('liberar');
      operar('revogar');
      operar('liberar');
      filho.stdin.write('ok\n');
    }
    const [codigo] = await encerrado;
    assert.equal(codigo, 0, 'Falha no navegador isolado');
    assert.equal(tipos.size, 0);
  } finally {
    filho.stdin.end();
  }
}

let iniciou = false;
try {
  prepararEnsaio();
  iniciou = true;
  const subir = (...servicos) => compose('up', '-d', '--no-build', '--pull', 'never', ...servicos);
  subir('entrada', 'mailpit', 'db');
  const raiz = '/data/caddy/pki/authorities/local/root.crt';
  for (let tentativa = 1; tentativa <= 30; tentativa++) {
    const pronta = compose(
      'exec',
      '-T',
      'entrada',
      'sh',
      '-c',
      'test -s ' + raiz + ' && echo ok || true'
    );
    if (pronta.trim() === 'ok') break;
    await esperar(500);
  }
  compose('cp', 'entrada:' + raiz, join(pasta, 'ca', 'root.crt'));
  subir('--wait', '--wait-timeout', '200');
  console.log(compose('exec', '-T', 'painel', 'node', '/operacao/verificar.mjs').trim());
  await cadastro();
  if (process.env.TREINOPP_CAPTURAS) {
    mkdirSync(process.env.TREINOPP_CAPTURAS, { recursive: true });
    for (const tipo of ['academia', 'personal']) {
      for (const tela of ['entrar', 'cadastro']) {
        const nome = tela + '-' + tipo + '.png';
        copyFileSync(
          join(pasta, 'amostras', nome),
          join(process.env.TREINOPP_CAPTURAS, nome),
          constants.COPYFILE_EXCL
        );
      }
    }
  }
  console.log('Cadastro, confirmação, liberação manual e acesso de academia e personal aprovados.');
} finally {
  if (iniciou) compose('down', '--volumes', '--timeout', '12');
  rmSync(tmp, { recursive: true });
}
