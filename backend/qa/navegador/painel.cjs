const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const painel = 'http://127.0.0.1:8082';
const provedor = 'http://127.0.0.1:18981';
const desktop = { width: 1440, height: 980 };
const celular = { width: 390, height: 844 };
const exercicio = 'Supino reto com barra';

async function entrar(page, email, senha) {
  await page.goto(painel + '/auth/jwt/sign-in/');
  await page.getByRole('link', { name: 'Entrar', exact: true }).click();
  await page.waitForURL((u) => u.origin === provedor && u.pathname.startsWith('/realms/treinopp/'));
  await page.locator('input[name=username]').fill(email);
  await page.locator('input[name=password]').fill(senha);
  await page.locator('[name=login]').click();
  await page.waitForURL(painel + '/');
  await page.getByRole('button', { name: 'Selecionar academia' }).waitFor();
  const sessao = (await page.context().cookies(painel)).find((c) => c.name === 'treinopp_session');
  assert.ok(sessao?.httpOnly && sessao.sameSite === 'Lax');
}

async function biblioteca(page) {
  await page.goto(painel + '/treino/list/');
  await page.getByRole('tab', { name: 'Exercícios', exact: true }).click();
  const busca = page.getByLabel('Buscar exercício ou sinônimo', { exact: true });
  const rota = /\/api\/v1\/academias\/\d+\/exercicios\/?\?.*barbell/;
  // A indisponibilidade é simulada só nesta aba, na primeira consulta do termo.
  await page.route(
    rota,
    (route) =>
      route.fulfill({
        status: 503,
        json: { code: 'indisponivel', message: 'Serviço indisponível.' },
      }),
    { times: 1 }
  );
  await busca.fill('barbell bench press');
  await page.getByRole('button', { name: 'Tentar novamente' }).last().click();
  const abrir = page.getByRole('button', { name: exercicio, exact: true });
  await page.getByText(exercicio, { exact: true }).first().waitFor();
  const credito = page.getByRole('link', { name: 'MoveKit', exact: true }).first();
  assert.equal(await credito.getAttribute('href'), 'https://movekit.com');
  for (const tamanho of [desktop, celular]) {
    await page.setViewportSize(tamanho);
    if (tamanho === celular)
      await page.getByRole('button', { name: 'Abrir menu de navegação' }).waitFor();
    await abrir.click();
    const ficha = page.getByRole('dialog', { name: 'Ficha do exercício' });
    await ficha.waitFor();
    assert.equal(await ficha.count(), 1);
    await ficha.getByRole('heading', { name: exercicio, exact: true }).waitFor();
    await ficha
      .getByText(/Músculos principais/)
      .first()
      .waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await ficha.getByRole('button', { name: 'Fechar' }).click();
    await ficha.waitFor({ state: 'hidden' });
    assert.equal(await ficha.count(), 0);
  }
}

async function run() {
  const { QA_EMAIL, QA_SENHA } = process.env;
  if (!QA_EMAIL || !QA_SENHA) throw new Error('Faltam as variáveis do usuário local de teste.');
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage({ viewport: desktop, locale: 'pt-BR' });
    const erros = [];
    page.on('pageerror', (e) => erros.push(e.name));
    page.setDefaultTimeout(45000);
    await page
      .context()
      .route('**/*', (route) =>
        [painel, provedor].includes(new URL(route.request().url()).origin)
          ? route.continue()
          : route.abort()
      );
    await page.context().addCookies([{ name: 'app-settings', value: '%7B', url: painel }]);
    await entrar(page, QA_EMAIL, QA_SENHA);
    await page
      .getByText(/Bem-vindo de volta/)
      .first()
      .waitFor();
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog').getByLabel('Buscar páginas').fill('treino');
    await page.keyboard.press('Escape');
    await biblioteca(page);
    assert.equal(erros.length, 0);
    console.log(
      'Login, dashboard, busca por teclado, recuperação da consulta e ficha em duas larguras verificados.'
    );
  } finally {
    await browser.close();
  }
}

run().catch((erro) => {
  // URLs de retorno do Keycloak podem conter códigos temporários.
  console.error('Falha no ensaio local do painel.', erro.name, erro.code ?? '');
  process.exitCode = 1;
});
