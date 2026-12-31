import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { COOKIES, cifrar } from '../../../src/lib/server/oidc/base.ts';
import { prepararRotas } from '../../dev/preparar-rotas.mjs';
import { withDatabase } from '../banco.mjs';
import { withServer } from '../servidor.mjs';

const desktop = { width: 1440, height: 960 };
const celular = { width: 390, height: 844 };

export async function preencherData(area, label, valor) {
  const grupo = area.getByRole('group', { name: label, exact: true }).first();
  const partes = valor.includes(':') ? valor.split(':') : valor.split('-').reverse();
  const campos = grupo.getByRole('spinbutton');
  await campos.first().waitFor();
  assert.equal(await campos.count(), partes.length);
  for (const [i, parte] of partes.entries()) {
    await campos.nth(i).click();
    await campos.nth(i).pressSequentially(parte);
  }
  await campos.last().press('Tab');
}

async function comNext(api, executar, modo) {
  const reserva = createServer();
  reserva.listen(0, '127.0.0.1');
  await once(reserva, 'listening');
  const porta = String(reserva.address().port);
  reserva.close();
  await once(reserva, 'close');
  const painel = 'http://127.0.0.1:' + porta;
  const chave = randomBytes(32);
  const origem = api.wa.api;
  assert.match(origem, /^http:\/\/127\.0\.0\.1:\d+$/);
  const servidor = spawn(
    process.execPath,
    [
      'node_modules/next/dist/bin/next',
      modo === 'producao' ? 'start' : 'dev',
      '-H',
      '127.0.0.1',
      '-p',
      porta,
    ],
    {
      cwd: fileURLToPath(new URL('../../../', import.meta.url)),
      stdio: 'inherit',
      windowsHide: true,
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: '1',
        TREINOPP_SESSION_KEY: chave.toString('base64'),
        TREINOPP_API_URL: origem,
        TREINOPP_PANEL_URL: painel,
        TREINOPP_ISSUER: painel + '/oidc-ensaio',
      },
    }
  );
  await once(servidor, 'spawn');
  try {
    for (let tentativa = 0; tentativa < 100; tentativa++) {
      assert.equal(servidor.exitCode, null, 'O painel encerrou durante a inicialização.');
      try {
        const teste = await fetch(painel + '/api/v1/me/', {
          redirect: 'manual',
          signal: AbortSignal.timeout(35000),
        });
        await teste.arrayBuffer();
        assert.equal(teste.status, 401, 'É preciso recusar a sessão ausente.');
        break;
      } catch (err) {
        if (err.cause?.code !== 'ECONNREFUSED' || tentativa === 99) throw err;
        await delay(200);
      }
    }
    // O login isolado utiliza as mesmas funções da ponte. A chave só existe
    // neste processo de teste e no Next recém-iniciado. Não há conta remota.
    const sessao = (sub) => {
      const exp = Date.now() + 540000;
      const dados = {
        sid: randomUUID(),
        sub,
        access: api.token(sub),
        nonce: randomUUID(),
        refresh: randomUUID(),
        accessExp: exp,
        exp,
      };
      return {
        url: painel,
        name: COOKIES.sessao,
        value: cifrar(dados, 'sessao', { chave }),
        httpOnly: true,
        sameSite: 'Lax',
      };
    };
    if (modo === 'preparado') {
      const inicio = performance.now();
      assert.deepEqual(await prepararRotas(porta, new AbortController().signal), []);
      console.log('Preparo em ms', Math.round(performance.now() - inicio));
    }
    await executar({ painel, sessao });
  } finally {
    if (servidor.exitCode === null && servidor.signalCode === null) {
      const fim = once(servidor, 'exit');
      servidor.kill();
      await fim;
    }
  }
}

export async function comPainel(cenario, modo = 'producao') {
  assert.ok(['producao', 'dev', 'preparado'].includes(modo));
  await withDatabase(({ connection, sql }) =>
    withServer(connection, (api) =>
      comNext(
        api,
        async ({ painel, sessao }) => {
          const browser = await chromium.launch({
            headless: true,
            executablePath: process.env.CHROMIUM_PATH || undefined,
          });
          try {
            const owner = 'personal-navegador';
            const req = async (method, path, data, expected, headers) =>
              (await api.requestWithStatus(owner, method, path, data, expected, headers)).body;
            const page = await browser.newPage({ locale: 'pt-BR', viewport: desktop });
            const erros = [];
            page.on('pageerror', (e) => erros.push(e.name));
            page.on('response', (r) => {
              if (r.status() >= 500)
                erros.push(
                  r.request().method() + ' ' + new URL(r.url()).pathname + ' ' + r.status()
                );
            });
            page.setDefaultTimeout(30000);
            await page.context().addCookies([sessao(owner)]);
            await page
              .context()
              .route('**/*', (route) =>
                new URL(route.request().url()).origin === painel ? route.continue() : route.abort()
              );
            const redimensionar = async (tamanho) => {
              await page.setViewportSize(tamanho);
              await page.evaluate(
                () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
              );
              // O menu e o indicador das abas terminam de se ajustar após o resize.
              await page.waitForFunction(
                (largura) =>
                  innerWidth === largura &&
                  document.documentElement.scrollWidth <= largura + 1 &&
                  [...document.querySelectorAll('.MuiTabs-root')].every((tabs) => {
                    const aba = tabs.querySelector('[role="tab"][aria-selected="true"]');
                    const indicador = tabs.querySelector('.MuiTabs-indicator');
                    if (!aba || !indicador || !indicador.clientWidth) return true;
                    const a = aba.getBoundingClientRect();
                    const b = indicador.getBoundingClientRect();
                    return Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < 2;
                  }),
                tamanho.width,
                { timeout: 3000 }
              );
              assert.ok(
                await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
                'Conteúdo fora da tela em ' + new URL(page.url()).pathname
              );
            };
            const ver = async (nome, alvo, verificarTamanho) => {
              await page.evaluate(() => document.fonts.ready);
              const pasta = process.env.TREINOPP_CAPTURAS_QA;
              for (const tamanho of [celular, desktop]) {
                await redimensionar(tamanho);
                if (verificarTamanho) await verificarTamanho(tamanho);
                if (!pasta) continue;
                if (alvo)
                  await alvo.evaluate((el) =>
                    el.scrollIntoView({ block: 'center', behavior: 'instant' })
                  );
                await page.screenshot({
                  path: join(pasta, nome + '-' + tamanho.width + '.png'),
                  animations: 'disabled',
                });
              }
            };
            try {
              await cenario({ page, ver, api, owner, req, sql, painel, sessao });
            } catch (error) {
              if (process.env.TREINOPP_CAPTURAS_QA)
                await page.screenshot({
                  path: join(process.env.TREINOPP_CAPTURAS_QA, 'falha.png'),
                });
              console.error('Falha na rota', new URL(page.url()).pathname, erros);
              throw error;
            }
            assert.deepEqual(erros, []);
          } finally {
            await browser.close();
          }
        },
        modo
      )
    )
  );
}

export async function cadastrarAluno({ req, sql }, base) {
  const aluno = await req(
    'POST',
    base + '/alunos',
    {
      nome: 'Ana Martins',
      email: 'aluno-web@example.org',
      telefone: '11900001057',
      dataNascimento: '1996-10-06',
      cpf: '52998224725',
    },
    201
  );
  sql("UPDATE alunos SET criado_em=now()-interval '35 days' WHERE id=" + aluno.id);
  const plano = await req(
    'POST',
    base + '/planos',
    {
      nome: 'Acompanhamento individual',
      valorCentavos: 11990,
      duracaoMeses: 6,
      condicoes: '',
    },
    201
  );
  const inicio = sql("SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date::text");
  const assinatura = await req(
    'POST',
    base + '/assinaturas',
    { alunoId: aluno.id, planoId: plano.id, inicio },
    201
  );
  return { aluno, plano, assinatura, inicio };
}
