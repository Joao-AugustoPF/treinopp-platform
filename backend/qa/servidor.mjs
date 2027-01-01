import { execFileSync as run, spawn } from 'node:child_process';
import { generateKeyPairSync, sign, randomUUID as uuid } from 'node:crypto';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { strict as check } from 'node:assert';
import { startMercadoPago } from './mercadopago.mjs';
import { iniciarWhatsApp } from './whatsapp.mjs';
import { iniciarNFSe } from './nfse.mjs';
import { iniciarEvolution } from './evolution.mjs';
import { iniciarIA } from './ia.mjs';

async function localPort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const port = listener.address().port;
  listener.close();
  await once(listener, 'close');
  return port;
}

const issuer = 'https://issuer.example.invalid';
const audience = 'treinopp-test';

function testIssuer(directory) {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = join(directory, 'test-public.pem');
  writeFileSync(pem, publicKey.export({ type: 'spki', format: 'pem' }));
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  function token(subject, overrides = {}, type = 'at+jwt') {
    const now = Math.floor(Date.now() / 1000);
    const header = encode({ alg: 'RS256', typ: type });
    const payload = encode({
      sub: subject,
      iss: issuer,
      aud: audience,
      iat: now,
      exp: now + 600,
      jti: uuid(),
      client_id: 'test',
      ...overrides,
    });
    const content = header + '.' + payload;
    return (
      content + '.' + sign('RSA-SHA256', Buffer.from(content), privateKey).toString('base64url')
    );
  }
  return { pem, token };
}

function client(url, token) {
  return async (subject, method, route, data, expected = 200, headers = {}) => {
    const options = {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: {
        ...(subject && { Authorization: 'Bearer ' + token(subject) }),
        ...(data !== undefined && { 'Content-Type': Buffer.isBuffer(data) ? 'application/octet-stream' : 'application/json' }),
        ...headers,
      },
      body: data === undefined ? undefined : Buffer.isBuffer(data) ? data : JSON.stringify(data),
    };
    const response = await fetch(url + '/v1' + route, options);
    const text = await response.text();
    const expectedCodes = [expected].flat();
    check.ok(
      expectedCodes.includes(response.status),
      method +
        ' ' +
        route +
        ' esperado ' +
        expectedCodes +
        ' recebido ' +
        response.status +
        ' ' +
        (response.status >= 400 ? text.slice(0, 140) : '')
    );
    if (response.status === 204) {
      check.equal(text, '');
      return { status: response.status };
    }
    check.match(response.headers.get('content-type') ?? '', /^application\/json/);
    const body = JSON.parse(text);
    if (response.status >= 400) {
      check.ok(body.code && body.message, 'Erro sem code ou message');
    }
    return { status: response.status, body };
  };
}

async function waitReady(api, url) {
  for (let attempt = 0; attempt < 100; attempt++) {
    check.equal(api.exitCode, null, 'A API encerrou ao iniciar');
    try {
      const res = await fetch(url + '/healthz', { signal: AbortSignal.timeout(1000) });
      check.equal(res.status, 200);
      check.deepEqual(await res.json(), { status: 'ok' });
      return;
    } catch (error) {
      if (attempt === 99 || error.cause?.code !== 'ECONNREFUSED') throw error;
      await delay(100);
    }
  }
}

export async function withServer(connection, test) {
  const root = realpathSync(tmpdir());
  const directory = mkdtempSync(join(root, 'treinopp-http-'));
  const exe = join(directory, process.platform === 'win32' ? 'api.exe' : 'api');
  const operador = join(directory, process.platform === 'win32' ? 'liberacao.exe' : 'liberacao');
  let api;
  const exeMensagens = join(directory, process.platform === 'win32' ? 'mensagens.exe' : 'mensagens');
  let liveApi;
  let mensagens;
  let nfse;
  let evolution;
  let mp;
  let wa;
  let ia;
  try {
    mp = await startMercadoPago();
    wa = await iniciarWhatsApp();
    ia = await iniciarIA();
    nfse = await iniciarNFSe();
    evolution = await iniciarEvolution();
    run('go', ['build', '-tags', 'treinopp_qa', '-o', exeMensagens, './cmd/mensagens'], { stdio: 'inherit' });
    run('go', ['build', '-tags', 'treinopp_qa', '-o', exe, './cmd/api'], { stdio: 'inherit' });
    run('go', ['build', '-o', operador, './cmd/liberacao'], { stdio: 'inherit' });
    const { pem, token } = testIssuer(directory);
    const portaMensagens = await localPort();
    const origemMensagens = 'http://127.0.0.1:' + portaMensagens;
    const identidade = {
      DATABASE_URL: connection, OIDC_ISSUER: issuer, OIDC_AUDIENCE: audience,
      TREINOPP_PAUSAR_ROTINAS: '1',
      OIDC_PUBLIC_KEY_FILE: pem, OIDC_JWKS_URL: '',
    };
    const iaEnv = process.env.IA_QA_SEM_CONTA === '1'
      ? { ...ia.env, OPENAI_API_KEY: '', OPENAI_MODEL: '', ANTHROPIC_API_KEY: '', ANTHROPIC_MODEL: '' }
      : ia.env;
    const envMensagens = {
      ...process.env, ...identidade, PORT: String(portaMensagens), TREINOPP_API_URL: 'https://api.example.invalid', ...wa.env, ...evolution.env, ...iaEnv,
    };
    mensagens = spawn(exeMensagens, [], {
      windowsHide: true, stdio: 'inherit', env: envMensagens,
    });
    await once(mensagens, 'spawn');
    await waitReady(mensagens, origemMensagens);
    const port = await localPort();
    const url = 'http://127.0.0.1:' + port;
    const env = {
      ...process.env,
      PORT: String(port),
      ...identidade,
      MENSAGENS_ORIGEM: origemMensagens,
      ...nfse.env,
      ...iaEnv,
      ...mp.env,
      TREINOPP_PAUSAR_ROTINAS: process.env.TREINOPP_QA_FILA === '1' ? '0' : '1',
    };
    api = spawn(exe, [], { windowsHide: true, stdio: 'inherit', env });
    await once(api, 'spawn');
    await waitReady(api, url);
    let live;
    async function startLive() {
      if (live) return live;
      const port = await localPort();
      const liveUrl = 'http://127.0.0.1:' + port;
      liveApi = spawn(exe, [], { windowsHide: true, stdio: 'inherit', env: { ...env, PORT: String(port), MP_MODE: 'live' } });
      await once(liveApi, 'spawn');
      await waitReady(liveApi, liveUrl);
      live = { request: client(liveUrl, token), notify: (id, seller, options) => mp.notify(liveUrl, id, seller, options) };
      return live;
    }
    const media = async (path, options = {}) => {
      check.match(path, /^\/midia\/[0-9]+\?t=[A-Za-z0-9_-]{43}$/);
      return fetch(url + path, { ...options, signal: AbortSignal.timeout(10000) });
    };
    async function rodada(servico = 'api') {
      check.ok(['api', 'mensagens'].includes(servico));
      const executar = servico === 'api' ? exe : exeMensagens;
      const tarefa = spawn(executar, ['-uma-vez'], {
        windowsHide: true, stdio: 'inherit', env: servico === 'api' ? env : envMensagens,
        signal: AbortSignal.timeout(60000),
      });
      const [codigo] = await once(tarefa, 'exit');
      check.equal(codigo, 0, 'Falha na rodada de ' + servico);
    }
    const request = client(url, token);
    const liberacao = (acao, conta, tipo) =>
      run(operador, [acao, String(conta), tipo], {
        windowsHide: true, env: { ...process.env, DATABASE_URL: connection }, stdio: 'pipe',
      });
    // Os cenários que precisam de um espaço pronto usam o mesmo comando do operador.
    // Para testar a autorização diretamente, use requestSemPreparo.
    const requestWithStatus = async (...args) => {
      const [usuario, metodo, rota, dados, esperado] = args;
      if (metodo === 'POST' && rota === '/academias' && esperado === 201) {
        const { body } = await request(usuario, 'GET', '/me');
        liberacao('liberar', body.id, dados.tipo || 'academia');
      }
      return request(...args);
    };
    await test({ rodada, requestWithStatus, requestSemPreparo: request, liberacao, token, media, wa: { ...wa, api: url }, ia,
      nfse, evolution: { ...evolution, api: url }, mp: { ...mp,
      get refreshCount() { return mp.refreshCount; },
      notify: (id, seller, options) => mp.notify(url, id, seller, options),
      live: startLive,
    } });
  } finally {
    if (liveApi?.pid && liveApi.exitCode === null && liveApi.signalCode === null) {
      const done = once(liveApi, 'exit');
      liveApi.kill();
      await done;
    }
    if (api?.pid && api.exitCode === null && api.signalCode === null) {
      const done = once(api, 'exit');
      api.kill();
      await done;
    }
    if (mensagens?.pid && mensagens.exitCode === null && mensagens.signalCode === null) {
      const done = once(mensagens, 'exit');
      mensagens.kill();
      await done;
    }
    if (nfse) await nfse.close();
    if (evolution) await evolution.close();
    if (mp) await mp.close();
    if (wa) await wa.close();
    if (ia) await ia.close();
    const temp = realpathSync(directory);
    check.equal(dirname(temp), root);
    check.match(basename(temp), /^treinopp-http-[a-zA-Z0-9]{6}$/);
    rmSync(temp, { recursive: true, force: true });
  }
}
