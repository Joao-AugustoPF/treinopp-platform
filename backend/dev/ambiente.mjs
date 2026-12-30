import { spawnSync } from 'node:child_process';
import { createPublicKey, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as esperar } from 'node:timers/promises';

import { configurarContaLocal } from './conta.mjs';

const pasta = dirname(fileURLToPath(import.meta.url));
const projeto = 'treinopp-local';
const emissor = 'http://127.0.0.1:18981/realms/treinopp';
const rotulo = 'org.treinopp.local.instancia';
const chaves = [
  'TREINOPP_INSTANCIA',
  'POSTGRES_ADMIN_PASSWORD',
  'API_DB_PASSWORD',
  'KEYCLOAK_DB_PASSWORD',
  'KEYCLOAK_ADMIN_USER',
  'KEYCLOAK_ADMIN_PASSWORD',
];

export function prepararConfiguracao(diretorio, criar = false) {
  const arquivo = resolve(diretorio, 'compose.env');
  if (criar && !existsSync(arquivo)) {
    mkdirSync(diretorio, { recursive: true, mode: 0o700 });
    const segredo = () => randomBytes(32).toString('hex');
    const valores = {
      TREINOPP_INSTANCIA: randomUUID(),
      POSTGRES_ADMIN_PASSWORD: segredo(),
      API_DB_PASSWORD: segredo(),
      KEYCLOAK_DB_PASSWORD: segredo(),
      KEYCLOAK_ADMIN_USER: 'treinopp_admin',
      KEYCLOAK_ADMIN_PASSWORD: segredo(),
    };
    try {
      writeFileSync(arquivo, chaves.map((chave) => chave + '=' + valores[chave]).join('\n') + '\n', {
        flag: 'wx',
        mode: 0o600,
      });
    } catch (erro) {
      if (erro.code !== 'EEXIST') throw erro;
    }
  }
  const valores = Object.fromEntries(
    readFileSync(arquivo, 'utf8').trim().split(/\r?\n/).map((linha) => {
      const partes = /^([A-Z_]+)=([a-zA-Z0-9_-]+)$/.exec(linha);
      if (!partes) throw new Error('Configuração local inválida');
      return [partes[1], partes[2]];
    })
  );
  if (Object.keys(valores).length !== chaves.length || chaves.some((chave) => !valores[chave])) {
    throw new Error('Configuração local incompleta');
  }
  if (!/^[a-f0-9-]{36}$/.test(valores.TREINOPP_INSTANCIA) ||
      ['POSTGRES_ADMIN_PASSWORD', 'API_DB_PASSWORD', 'KEYCLOAK_DB_PASSWORD', 'KEYCLOAK_ADMIN_PASSWORD']
        .some((chave) => !/^[a-f0-9]{64}$/.test(valores[chave]))) {
    throw new Error('Credenciais locais inválidas');
  }
  return valores;
}

export function validarSubnet(subnet) {
  const [ip, prefixo, ...resto] = subnet.split('/');
  if (!isIPv4(ip) || !/^\d{1,2}$/.test(prefixo ?? '') || Number(prefixo) > 32 || resto.length) {
    throw new Error('TREINOPP_SUBNET precisa ser uma rede IPv4 em CIDR');
  }
  const endereco = ip.split('.').reduce((total, octeto) => total * 256 + Number(octeto), 0);
  if (endereco % (2 ** (32 - Number(prefixo))) !== 0) {
    throw new Error('TREINOPP_SUBNET precisa indicar o endereço da rede');
  }
  return subnet;
}

function docker(args, env = process.env) {
  const resultado = spawnSync('docker', args, {
    encoding: 'utf8',
    env,
    timeout: 360_000,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  });
  if (resultado.error || resultado.status !== 0) {
    let detalhe = resultado.stderr?.trim() || resultado.error?.message || 'sem diagnóstico';
    for (const chave of chaves) {
      if (env[chave]) detalhe = detalhe.replaceAll(env[chave], '[omitido]');
    }
    throw new Error('Docker ' + args[0] + ' falhou. ' + detalhe);
  }
  return resultado.stdout.trim();
}

function conferirDaemon() {
  const contexto = docker(['context', 'show']);
  const host = process.env.DOCKER_HOST && !process.env.DOCKER_CONTEXT
    ? process.env.DOCKER_HOST
    : docker(['context', 'inspect', contexto, '--format', '{{.Endpoints.docker.Host}}']);
  if (!/^(unix:\/\/\/|npipe:\/\/\/\/\.\/pipe\/)/.test(host) ||
      docker(['info', '--format', '{{.OSType}}']) !== 'linux') {
    throw new Error('Use um daemon Docker Linux local');
  }
}

function conferirRecursos(instancia) {
  const consultas = [
    { tipo: 'container', listar: ['ps', '-aq'], formato: '{{index .Config.Labels "org.treinopp.local.instancia"}}' },
    { tipo: 'volume', listar: ['volume', 'ls', '-q'], formato: '{{index .Labels "org.treinopp.local.instancia"}}' },
    { tipo: 'network', listar: ['network', 'ls', '-q'], formato: '{{index .Labels "org.treinopp.local.instancia"}}' },
  ];
  for (const { tipo, listar, formato } of consultas) {
    const ids = docker([...listar, '--filter', 'label=com.docker.compose.project=' + projeto]);
    for (const id of ids.split(/\s+/).filter(Boolean)) {
      const dono = docker([tipo, 'inspect', id, '--format', formato]);
      if (!instancia || dono !== instancia) {
        throw new Error('O projeto Docker ' + projeto + ' contém recursos de outra instância');
      }
    }
  }
}

async function conferirServicos() {
  let ultimoErro;
  const limite = Date.now() + 300_000;
  while (Date.now() < limite) {
    try {
      const descoberta = await fetch(emissor + '/.well-known/openid-configuration', {
        signal: AbortSignal.timeout(3000),
      });
      if (!descoberta.ok) throw new Error('Descoberta indisponível');
      const metadata = await descoberta.json();
      if (metadata.issuer !== emissor || metadata.jwks_uri !== emissor + '/protocol/openid-connect/certs') {
        throw new Error('Emissor ou endereço JWKS inesperado');
      }
      const resposta = await fetch(metadata.jwks_uri, { signal: AbortSignal.timeout(3000) });
      if (!resposta.ok) throw new Error('JWKS indisponível');
      const { keys } = await resposta.json();
      if (!Array.isArray(keys) || !keys.some((chave) => {
        if (chave.kty !== 'RSA' || chave.use !== 'sig' || chave.alg !== 'RS256' || !chave.kid) return false;
        return createPublicKey({ key: chave, format: 'jwk' }).asymmetricKeyType === 'rsa';
      })) throw new Error('JWKS sem chave de assinatura RSA');
      const correio = await fetch('http://127.0.0.1:18984/api/v1/messages', {
        signal: AbortSignal.timeout(3000),
      });
      if (!correio.ok || !Array.isArray((await correio.json()).messages)) {
        throw new Error('Mailpit indisponível');
      }
      return;
    } catch (erro) {
      ultimoErro = erro;
      await esperar(1000);
    }
  }
  throw new Error('Serviços locais não ficaram prontos. ' + ultimoErro?.message);
}

async function executar(acao) {
  if (!['up', 'down', 'check'].includes(acao)) {
    throw new Error('Uso: node dev/ambiente.mjs up|down|check');
  }
  conferirDaemon();
  const local = resolve(pasta, '.local');
  const valores = prepararConfiguracao(local, acao === 'up');
  conferirRecursos(valores.TREINOPP_INSTANCIA);
  const subnet = validarSubnet(process.env.TREINOPP_SUBNET || '10.218.52.0/24');
  const env = { ...process.env, ...valores, TREINOPP_SUBNET: subnet };
  const compose = (...args) => docker([
    'compose', '-p', projeto, '--env-file', resolve(local, 'compose.env'),
    '-f', resolve(pasta, 'compose.yaml'), ...args,
  ], env);
  compose('config', '--quiet');
  if (acao === 'down') {
    compose('down');
    console.log('Projeto treinopp-local parado. Volumes preservados.');
    return;
  }
  if (acao === 'up') {
    compose('up', '-d', '--wait', '--wait-timeout', '300');
    conferirRecursos(valores.TREINOPP_INSTANCIA);
  }
  await conferirServicos();
  if (acao === 'up') {
    await configurarContaLocal(valores);
    const painel = resolve(local, 'painel.env');
    if (!existsSync(painel)) {
      writeFileSync(painel, [
        'TREINOPP_PANEL_URL=http://127.0.0.1:8082',
        'TREINOPP_API_URL=http://127.0.0.1:18980',
        'TREINOPP_ISSUER=' + emissor,
        'TREINOPP_SESSION_KEY=' + randomBytes(32).toString('base64'),
        '',
      ].join('\n'), { flag: 'wx', mode: 0o600 });
    }
    const url = 'postgres://treinopp_api:' + valores.API_DB_PASSWORD +
      '@127.0.0.1:18983/treinopp?sslmode=disable';
    writeFileSync(resolve(local, 'api.env'), [
      'DATABASE_URL=' + url,
      'OIDC_ISSUER=' + emissor,
      'OIDC_AUDIENCE=treinopp-api',
      'OIDC_JWKS_URL=' + emissor + '/protocol/openid-connect/certs',
      'PORT=18980',
      '',
    ].join('\n'), { mode: 0o600 });
  }
  console.log('Keycloak e Mailpit disponíveis. Projeto treinopp-local.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  executar(process.argv[2]).catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
  });
}
