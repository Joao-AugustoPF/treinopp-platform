// Executado somente no contêiner de ensaio, com CA e caixa postal descartáveis.
const { chromium } = require('playwright-core');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { setTimeout: esperar } = require('node:timers/promises');
const assert = require('node:assert/strict');

let etapa = 'abrir navegador';
const respostas = [];
async function confirmar(email) {
  const base = 'http://mailpit:8025/api/v1';
  for (let i = 0; i < 35; i++) {
    const caixa = await fetch(base + '/messages').then((r) => r.json());
    const envio = caixa.messages.find((item) => item.To.some((dest) => dest.Address === email));
    if (envio) {
      const carta = await fetch(base + '/message/' + envio.ID).then((r) => r.json());
      const link = (carta.Text + ' ' + carta.HTML).match(
        /https:\/\/login\.example\.org\/realms\/treinopp\/login-actions\/action-token\?[^\s<>"]+/
      );
      assert.ok(link);
      return link[0].replaceAll('&amp;', '&');
    }
    await esperar(500);
  }
  throw Error('E-mail de verificação ausente.');
}

async function pedirAoControlador(...pedido) {
  const resposta = once(process.stdin, 'data');
  process.stdin.resume();
  console.log(...pedido);
  const [sinal] = await resposta;
  process.stdin.pause();
  assert.equal(sinal.toString().trim(), 'ok');
}

async function cadastrar(browser, tipo) {
  const personal = tipo === 'personal';
  const page = await browser.newPage({
    locale: 'pt-BR',
    ignoreHTTPSErrors: true,
    viewport: personal ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(25000);
  page.on('response', (res) => {
    const url = new URL(res.url());
    if (
      res.request().isNavigationRequest() ||
      url.pathname.startsWith('/api/') ||
      res.status() >= 400
    ) {
      respostas.push(res.status() + ' ' + url.pathname);
    }
  });
  page.on('pageerror', (erro) => respostas.push('JS · ' + erro.name));
  const botao = (name) => page.getByRole('button', { name, exact: true });
  const host = 'https://painel.example.org';
  async function conferirTela(tela) {
    await page.locator('#kc-header-wrapper').waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal((await page.locator('#kc-header-wrapper').textContent()).trim(), 'TreinOPP');
    assert.ok(
      await page
        .locator('#kc-header-wrapper')
        .evaluate((el) => getComputedStyle(el).fontFamily.includes('Inter'))
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const caixa = await page.getByRole('main').boundingBox();
    assert.ok(caixa && Math.abs(caixa.x * 2 + caixa.width - page.viewportSize().width) <= 2);
    await page.screenshot({ path: '/amostras/' + tela + '-' + tipo + '.png', fullPage: true });
  }
  if (process.env.TREINOPP_CADASTRO === 'fechado') {
    const acesso = host + '/auth/jwt/sign-in/';
    for (const rota of ['sign-in', 'sign-up', 'reset-password', 'update-password']) {
      etapa = tipo + ' · piloto fechado · ' + rota;
      await page.goto(host + '/auth/jwt/' + rota + '/');
      await page.waitForURL(acesso);
      await page.getByText(/Piloto fechado/).waitFor();
      assert.equal(await page.getByRole('link', { name: /Criar uma conta|Esqueceu/ }).count(), 0);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      );
    }
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: '/amostras/fechado-' + tipo + '.png', fullPage: true });
    etapa = tipo + ' · login do piloto';
    await page.getByRole('link', { name: 'Entrar', exact: true }).click();
    await conferirTela('entrar');
    await page.locator('input[name="username"]').waitFor();
    assert.equal(
      await page.locator('a[href*="registration"],a[href*="reset-credentials"]').count(),
      0
    );
    const oidc = new URL(page.url());
    assert.equal(oidc.origin, 'https://login.example.org');
    for (const op of ['registrations', 'forgot-credentials']) {
      etapa = tipo + ' · Keycloak fechado · ' + op;
      oidc.pathname = '/realms/treinopp/protocol/openid-connect/' + op;
      if (personal) {
        oidc.searchParams.set('client_id', 'treinopp-app');
        oidc.searchParams.set('redirect_uri', 'treinopp://auth/callback');
      }
      const r = await page.request.get(oidc.href, { maxRedirects: 0 });
      respostas.push(op + ' HTTP ' + r.status());
      assert.ok([400, 403].includes(r.status()));
    }
    const caixa = await fetch('http://mailpit:8025/api/v1/messages').then((r) => r.json());
    assert.equal(caixa.total, 0);
    return page;
  }
  etapa = tipo + ' · visualizar o login';
  await page.goto(host + '/api/auth/login/');
  await conferirTela('entrar');
  etapa = tipo + ' · entrar no cadastro';
  const resposta = await page.goto(host + '/api/auth/sign-up/');
  etapa += ' (HTTP ' + resposta.status() + ' em ' + new URL(page.url()).pathname + ')';
  await page.locator('input[name="email"]').waitFor({ timeout: 10000 });
  await conferirTela('cadastro');
  const senha = randomBytes(24).toString('hex') + '!Aa3';
  const email = tipo + '@example.org';
  for (const [key, value] of Object.entries({
    firstName: 'Equipe',
    lastName: 'TreinOPP',
    email,
    password: senha,
    'password-confirm': senha,
  })) {
    const campo = page.locator('input[name="' + key + '"]').first();
    if (await campo.count()) await campo.fill(value);
  }
  etapa = tipo + ' · confirmar o e-mail no Mailpit';
  await page.locator('button[type="submit"],input[type="submit"]').first().click();
  await page.goto(await confirmar(email));
  const senhaNova = page.locator('input[name="password-new"]');
  if (await senhaNova.count()) {
    etapa = tipo + ' · escolher a senha após a confirmação do e-mail';
    await senhaNova.fill(senha);
    await page.locator('input[name="password-confirm"]').fill(senha);
    await page.locator('button[type="submit"],input[type="submit"]').first().click();
    await page.waitForLoadState('domcontentloaded');
  }
  if (new URL(page.url()).pathname.includes('/login-actions/required-action')) {
    respostas.push(
      'Campos da confirmação · ' +
        (await page
          .locator('input:visible')
          .evaluateAll((items) => items.map((item) => item.name).join(', ')))
    );
  }
  etapa = tipo + ' · retornar pelo callback e aguardar a liberação';
  if (await page.locator('#kc-info-message a, a#backToApplication').count()) {
    await page.locator('#kc-info-message a, a#backToApplication').first().click();
  }
  await page.getByText('Aguardando liberação', { exact: true }).waitFor();
  assert.equal(await botao('Criar espaço').count(), 0);
  const conta = await page.getByText(/^Conta #\d+$/).textContent();
  etapa = tipo + ' · liberar e recarregar permissões';
  await pedirAoControlador('liberar', conta.split('#')[1], tipo);
  await botao('Verificar liberação').click();
  await botao('Criar espaço').click();
  etapa = tipo + ' · cadastrar o espaço';
  const dialog = page.getByRole('dialog');
  if (personal) await dialog.getByLabel(/E-mail profissional/).fill(email);
  await dialog
    .getByLabel(personal ? /Nome do personal/ : /Nome da academia/)
    .fill('Espaço de ensaio');
  await dialog.getByRole('button', { name: 'Criar espaço', exact: true }).click();
  etapa = tipo + ' · abrir o painel e retomar a sessão';
  await page.getByText('Atalhos', { exact: true }).first().waitFor();
  await page.reload();
  await page.getByText('Atalhos', { exact: true }).first().waitFor();
  return page;
}

async function conferirFoto(page, nome) {
  const img = page.getByRole('img', { name: nome, exact: true }).first();
  await img.waitFor({ timeout: 10000 });
  await img.evaluate((el) => el.decode());
  assert.ok(await img.evaluate((el) => el.naturalWidth > 0 && el.naturalHeight > 0));
}

async function conferirCapa(page, nome, arquivo, largura) {
  etapa = 'verificar capa de ' + arquivo + ' com largura ' + largura;
  await page.getByRole('link', { name: nome, exact: true }).first().click();
  await page.waitForURL(new RegExp('/' + arquivo + '/[0-9]+/?$'));
  await page.getByRole('heading', { name: nome, exact: true }).first().waitFor();
  await conferirFoto(page, nome);
  if (arquivo === 'aluno') await conferirFoto(page, 'Marina Valença');
  const capa = page.getByRole('img', { name: nome, exact: true }).first();
  assert.ok(
    await capa.evaluate(async (img, arq) => {
      const foto = img.currentSrc;
      let atual = img.parentElement;
      while (atual) {
        const fundo = getComputedStyle(atual).backgroundImage;
        if (fundo.includes('/banners/' + arq + '.webp')) {
          const imagem = new Image();
          imagem.src = fundo.match(/url\("([^"]+)"\)/)[1];
          await imagem.decode();
          return foto.includes('/midia/') && imagem.naturalWidth >= 1200;
        }
        atual = atual.parentElement;
      }
      return false;
    }, arquivo)
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: '/amostras/' + arquivo + '-' + largura + '.png' });
}

async function primeiraAcademia(browser) {
  const page = await browser.newPage({ locale: 'pt-BR', ignoreHTTPSErrors: true });
  const partes = [];
  for await (const parte of process.stdin) partes.push(parte);
  const temporaria = Buffer.concat(partes).toString();
  assert.ok(temporaria.length >= 20);
  etapa = 'login do primeiro gestor';
  await page.goto('https://painel.example.org/api/auth/login/');
  await page.locator('input[name="username"]').fill('gestor@example.org');
  await page.locator('input[name="password"]').fill(temporaria);
  await page.locator('form [type="submit"]').first().click();
  etapa = 'troca obrigatória da senha';
  const nova = randomBytes(24).toString('hex') + '!Aa3';
  await page.locator('input[name="password-new"]').fill(nova);
  await page.locator('input[name="password-confirm"]').fill(nova);
  await page.locator('form [type="submit"]').first().click();
  etapa = 'abrir a primeira academia';
  await page.getByText('Atalhos', { exact: true }).first().waitFor();
  const demo = process.env.QA_DEMO === '1';
  await page
    .getByText(demo ? 'TreinOPP Demo' : 'Academia Inicial', { exact: true })
    .first()
    .waitFor();
  await page.getByText('Administrador', { exact: true }).first().waitFor();
  if (demo) {
    const aulas = /Yoga • Despertar|Circuito funcional|Força em grupo|Mobilidade express/;
    etapa = 'conferir agenda no painel';
    await page.getByText(aulas).filter({ visible: true }).first().waitFor();
    const telas = [
      ['aluno/list', /Ana Luísa Moraes|Mateus Barros|Arthur Peixoto/],
      ['treinador/list', /Marina Valença/],
      ['plans/list', /Total anual/],
      ['treino/list', /Adaptação • Corpo inteiro/],
      ['aula/list', aulas],
      ['caixa', /Aluguel do espaço/],
      ['comunidade', /Circuito funcional na Arena/],
    ];
    page.on('pageerror', (erro) => respostas.push('JS · ' + erro.name));
    page.on('response', (res) => {
      if (res.status() >= 400) respostas.push(res.status() + ' ' + new URL(res.url()).pathname);
    });
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [rota, exemplo] of telas) {
        etapa = 'verificar demonstração em ' + rota + ' com largura ' + width;
        await page.goto('https://painel.example.org/' + rota + '/');
        await page.getByText(exemplo).filter({ visible: true }).first().waitFor({ timeout: 12000 });
        if (rota === 'treinador/list')
          await conferirCapa(page, 'Marina Valença', 'treinador', width);
        if (rota === 'comunidade') {
          await conferirFoto(page, 'Imagem da publicação');
          await conferirFoto(page, 'TreinOPP Demo');
        }
        if (rota === 'treino/list') {
          etapa = 'vídeo no exercício com largura ' + width;
          await page.getByRole('tab', { name: 'Exercícios' }).click();
          await page
            .getByRole('button', { name: /Ver ficha com vídeo de Agachamento goblet/i })
            .first()
            .click();
          const video = page.locator('video[aria-label="Vídeo do exercício da academia"]');
          await video.waitFor({ timeout: 10000 });
          await video.evaluate(async (el) => {
            el.muted = true;
            await el.play();
          });
          await page.waitForFunction(
            () => document.querySelector('video')?.currentTime > 0.2,
            null,
            { timeout: 9000 }
          );
          assert.ok(await video.evaluate((el) => el.videoWidth > 0 && el.videoHeight > 0));
        }
        if (rota === 'aluno/list') {
          await page.getByLabel('Buscar aluno').fill('Ana Luísa Moraes');
          await conferirCapa(page, 'Ana Luísa Moraes', 'aluno', width);
          await page.goto('https://painel.example.org/aluno/list/');
          const [nome, pausa] =
            width === 1440 ? ['Letícia Soares', 'Trancada'] : ['Miguel Paiva', 'Congelada'];
          etapa = 'conferir matrícula ' + pausa + ' com largura ' + width;
          await page.getByLabel('Buscar aluno').fill(nome);
          await page.getByRole('link', { name: nome }).first().click();
          await page.getByRole('tab', { name: /Matrícula/ }).click();
          await page.getByText(pausa, { exact: true }).first().waitFor({ timeout: 12000 });
          await page.getByRole('heading', { name: 'Mensalidades', exact: true }).waitFor();
        }
      }
    }
  }
  assert.equal((await fetch('http://mailpit:8025/api/v1/messages').then((r) => r.json())).total, 0);
}

async function executar() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: '/ms-playwright/chromium-1208/chrome-linux64/chrome',
  });
  try {
    if (process.env.QA_PRIMEIRA === '1') {
      await primeiraAcademia(browser);
      return;
    }
    const paginas = [];
    for (const tipo of ['academia', 'personal']) {
      paginas.push(await cadastrar(browser, tipo));
    }
    if (process.env.QA_REIMPLANTAR === '1') {
      etapa = 'reimplantar preservando os volumes';
      await pedirAoControlador('reimplantar');
      for (const page of paginas) {
        etapa = 'conferir acesso após a atualização';
        if (process.env.TREINOPP_CADASTRO === 'fechado') {
          await page.goto('https://painel.example.org/auth/jwt/sign-in/');
          await page.getByText(/Piloto fechado/).waitFor();
        } else {
          await page.reload();
          await page.getByText('Atalhos', { exact: true }).first().waitFor();
        }
      }
    }
  } finally {
    await browser.close();
  }
}

executar().catch(() => {
  // Erros de navegação podem conter códigos de autorização e links de confirmação.
  console.error('Falha na etapa de teste · ' + etapa);
  console.error(respostas.slice(-16).join('\n'));
  process.exitCode = 1;
});
