// Executado somente no contêiner de ensaio, com CA e caixa postal descartáveis.
const { chromium } = require('playwright-core');
const { randomBytes, createHash } = require('node:crypto');
const { existsSync, readFileSync } = require('node:fs');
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

// O navegador não tem internet. Quando há amostras verificadas no host, reproduzimos os bytes
// originais. Sem as amostras, o ensaio cobre o funcionamento da tela com o CDN indisponível.
async function fotosDoCatalogo(page) {
  const caminho = '/amostras/equipamentos.json';
  const fotos = existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : null;
  const enderecos = /^https:\/\/(?:cdn\.shopify\.com|images\.unsplash\.com)\//;
  await page.route(enderecos, async (rota) => {
    const pedido = rota.request();
    const foto = fotos?.[pedido.url()];
    if (!foto) return rota.abort();
    const headers = await pedido.allHeaders();
    if (headers.referer || headers.cookie || headers.authorization)
      respostas.push('Dados privados na requisição de foto.');
    await rota.fulfill({
      contentType: foto.tipo,
      body: Buffer.from(foto.corpo, 'base64'),
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  if (!fotos) return false;
  const enderecosFotos = Object.keys(fotos);
  assert.equal(enderecosFotos.length, 155);
  await page.evaluate(async (urls) => {
    for (let inicio = 0; inicio < urls.length; inicio += 12) {
      await Promise.all(
        urls.slice(inicio, inicio + 12).map(async (url) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.referrerPolicy = 'no-referrer';
          img.src = url;
          await img.decode();
          if (img.naturalWidth < 100 || img.naturalHeight < 50) throw Error('Foto pequena demais');
        })
      );
    }
  }, enderecosFotos);
  console.log('155 fotos do catálogo decodificadas no Chromium.');
  return true;
}

async function testarAgentes(page) {
  const url = 'https://painel.example.org/inteligencia/';
  const botao = (nome) => page.getByRole('button', { name: nome, exact: true });
  const agente = 'Acompanhamento de treinos';
  const conhecimento =
    'Na primeira semana, oferecemos uma visita guiada e uma revisão do treino no sábado.';
  const campo = (nome) => page.getByRole('textbox', { name: nome });
  const dialogo = page.getByRole('dialog').last();
  const captura = async (nome, largura) => {
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.ok(
      await dialogo
        .locator('.MuiDialogContent-root')
        .first()
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
    );
    await page.screenshot({
      path: '/amostras/' + nome + '-' + largura + '.png',
      animations: 'disabled',
    });
  };
  const semDialogo = () => page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 6000 });
  for (const largura of [1440, 390]) {
    etapa = 'cadastrar e reabrir perfil do agente em ' + largura;
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto(url);
    if (largura === 1440) {
      await botao('Novo agente').click();
      await campo(/Nome do agente/).fill(agente);
      await campo(/Como o agente deve trabalhar/).fill(
        'Resuma as atividades do mês e sugira ações para a próxima semana.'
      );
      await campo(/Meu conhecimento/).fill(conhecimento);
      assert.equal(await botao('Ver prévia').isDisabled(), true);
      await botao('Para personal').click();
      await botao('Próximas aulas').focus();
      await page.keyboard.press('Space');
    } else {
      await botao('Editar agente ' + agente).click();
      assert.equal(await campo(/Meu conhecimento/).inputValue(), conhecimento);
    }
    assert.equal(await botao('Equipamentos').getAttribute('aria-pressed'), 'true');
    assert.equal(await botao('Próximas aulas').getAttribute('aria-pressed'), 'true');
    assert.equal(await botao('Loja').getAttribute('aria-pressed'), 'false');
    await captura('agente', largura);
    await botao('Ver prévia').scrollIntoViewIfNeeded();
    await captura('fontes', largura);
    etapa = 'prévia das fontes sem IA em ' + largura;
    await botao('Ver prévia').click();
    await dialogo.locator('details[open]').first().waitFor({ timeout: 6000 });
    assert.equal(await dialogo.locator('details').count(), 6);
    assert.ok((await dialogo.innerText()).includes('Exercícios'));
    await captura('previa', largura);
    await botao('Voltar').click();
    if (largura === 1440) await botao('Salvar agente').click();
    else await botao('Cancelar').click();
    await semDialogo();
    etapa = 'montar tarefa e buscar no catálogo em ' + largura;
    await botao('Nova tarefa com ' + agente).click();
    await campo(/Título da tarefa/).fill('Revisão da semana');
    await campo(/O que você precisa/).fill('Quais exercícios de supino reto com barra temos?');
    await botao('Ver prévia').click();
    await dialogo
      .getByText(/Supino reto com barra/i)
      .first()
      .waitFor({ timeout: 7000 });
    await botao('Voltar').click();
    await botao('Cancelar').click();
    await semDialogo();
    etapa = 'usar agente e selecionar fontes no chat em ' + largura;
    await page.getByRole('tab', { name: 'Chat', exact: true }).click();
    await botao('Escolher agente no chat').click();
    await page.getByRole('menuitem', { name: agente, exact: true }).click();
    await botao('Remover Modelos de treino').waitFor();
    await botao('Todas as fontes').click();
    assert.equal(await botao('Treinos dos alunos').getAttribute('aria-pressed'), 'true');
    await botao('Especialidades').click();
    await botao('Pronto').click();
    await botao('Remover Especialidades').click();
    assert.equal(await botao('Remover Especialidades').count(), 0);

    etapa = 'biblioteca pessoal e atendimento sem ativar envios em ' + largura;
    const aba = (nome) => page.getByRole('tab', { name: nome, exact: true }).click();
    await aba('Hoje');
    await page.getByRole('heading', { name: 'Resumo do dia' }).waitFor();
    await botao('Abrir WhatsApp').click();
    await botao('Definir regras').click();
    assert.equal(await dialogo.getByLabel('Atender pelo WhatsApp').isChecked(), false);
    await dialogo.getByText('Recepcionista', { exact: true }).waitFor();
    await dialogo.getByText('Assistente de treino', { exact: true }).waitFor();
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await semDialogo();
    await botao('Gerenciar biblioteca').click();
    const titulo = 'Como funciona a primeira visita?';
    if (largura === 1440) {
      await botao('Novo material').click();
      await dialogo.getByLabel(/Pergunta/).fill(titulo);
      await dialogo.getByLabel(/Resposta aprovada/).fill('Agendamos uma visita guiada.');
      assert.equal(await dialogo.getByLabel(/Liberar para atendimento/).isChecked(), false);
      await botao('Salvar material').click();
      await semDialogo();
    }
    await botao('Editar ' + titulo).click();
    assert.equal(
      await dialogo.getByLabel(/Resposta aprovada/).inputValue(),
      'Agendamos uma visita guiada.'
    );
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await semDialogo();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  assert.deepEqual(respostas, []);
  console.log(
    'Agente, prévia, tarefa, chat, resumo, biblioteca e atendimento desativado em 1440 e 390 px conferidos.'
  );
}

async function testarTreinos(page) {
  const url = 'https://painel.example.org/treino/list/';
  const botao = (nome) => page.getByRole('button', { name: nome, exact: typeof nome === 'string' });
  const campo = (nome) => page.getByRole('textbox', { name: nome });
  const dialogo = page.getByRole('dialog').last();
  const semDialogo = () => page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 7000 });
  const modelo = 'Estabilidade e controle';
  const ana = botao(/Ana Luísa Moraes · cadastro/);
  const ver = botao('Ver modelo ' + modelo);
  const foto = async (nome, largura) => {
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    for (const painel of await page.getByRole('dialog').all()) {
      assert.ok(await painel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      assert.ok(
        await painel
          .locator('.MuiDialogContent-root')
          .first()
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      );
    }
    await page.screenshot({
      path: '/amostras/' + nome + '-' + largura + '.png',
      animations: 'disabled',
    });
  };
  for (const largura of [1440, 390]) {
    etapa = 'abrir modelos de treino em ' + largura;
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto(url);
    await ver.waitFor({ timeout: 9000 });
    await foto('modelos', largura);
    etapa = 'buscar modelos por tipo e nome em ' + largura;
    const busca = campo('Buscar modelo por nome ou tipo');
    await busca.fill('mobilidade controle');
    await ver.waitFor();
    assert.equal(await botao(/^Ver modelo /).count(), 1);
    await busca.fill('sem-esse-modelo');
    await page.getByText('Nenhum modelo encontrado').waitFor();
    await botao('Limpar filtro').click();
    etapa = 'resumo compacto e ficha de exercício em ' + largura;
    await ver.click();
    const primeiro = botao(/Bird dog/i);
    await primeiro.waitFor();
    assert.equal(await dialogo.locator('ol > li').count(), 5);
    assert.equal(await primeiro.getAttribute('aria-expanded'), 'false');
    assert.equal(await botao('Outros nomes').count(), 0);
    await foto('modelo', largura);
    etapa = 'abrir individualmente e revelar outros nomes em ' + largura;
    await primeiro.focus();
    await page.keyboard.press('Enter');
    await botao('Outros nomes').click();
    await dialogo
      .getByText(/perdigueiro/i)
      .first()
      .waitFor();
    await botao(/Dead bug/i).click();
    assert.equal(await primeiro.getAttribute('aria-expanded'), 'false');
    etapa = 'editar modelo em ' + largura;
    await botao('Editar').click();
    const frequencia = page.getByRole('combobox', { name: /Frequência semanal/ });
    await frequencia.waitFor();
    assert.ok(
      await frequencia.evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().width > 140
      )
    );
    assert.equal(await frequencia.innerText(), '2× por semana');
    await primeiro.click();
    await campo('Séries').waitFor();
    await foto('editar-modelo', largura);
    etapa = 'mover exercício e manter alterações em ' + largura;
    await campo('Séries').fill('7');
    await botao('Mover para baixo').click();
    assert.match(await dialogo.locator('ol > li').first().innerText(), /Dead bug/i);
    await page.keyboard.press('Escape');
    await botao('Continuar editando').click();
    assert.equal(await campo('Séries').inputValue(), '7');
    await botao('Cancelar').click();
    await botao('Descartar').click();
    await semDialogo();
    etapa = 'selecionar aluno e voltar em ' + largura;
    await ver.click();
    await botao('Atribuir ao aluno').click();
    await campo('Pesquisar aluno por nome').fill('Ana Luísa Moraes');
    await ana.click();
    await botao('Trocar aluno').waitFor();
    await foto('atribuir', largura);
    await botao('Trocar aluno').click();
    assert.ok(await botao('Atribuir treino').isDisabled());
    await botao('Cancelar').click();
    await semDialogo();
    etapa = 'escolher exercícios em ' + largura;
    await botao('Novo modelo').click();
    await campo('Nome do modelo').fill('Força de teste');
    await botao('Adicionar exercícios').click();
    const rosca = botao(/^Selecionar Rosca de bíceps com halteres$/i);
    await rosca.click();
    await botao(/^Selecionar Agachamento goblet/i)
      .first()
      .click();
    await foto('selecionar', largura);
    if (largura === 390) {
      etapa = 'acessar filtros no celular sem perder seleção';
      const filtros = botao('Filtros de exercícios');
      await filtros.click();
      await page.getByRole('combobox', { name: 'Dificuldade' }).waitFor();
      await filtros.click();
      assert.equal(await botao(/^Desmarcar Rosca de bíceps/i).getAttribute('aria-pressed'), 'true');
    }
    etapa = 'preservar seleção na busca e reordenar em ' + largura;
    await campo('Buscar exercício ou sinônimo').fill('Bird dog');
    await botao(/^Selecionar Bird dog$/i).click();
    await botao('Adicionar (3)').click();
    await campo('Séries').waitFor();
    await botao('Remover').click();
    await botao('Manter').click();
    assert.equal(await campo('Séries').inputValue(), '3');
    if (largura === 1440) {
      await botao('Cancelar').click();
      await botao('Descartar').click();
      await semDialogo();
    }
  }
  etapa = 'validar série em exercício recolhido e salvar modelo';
  await campo('Séries').fill('0');
  await botao(/Rosca de bíceps com halteres/i).click();
  await botao('Criar modelo').click();
  await dialogo
    .getByRole('alert')
    .getByText(/Número de séries/)
    .waitFor();
  await campo('Séries').fill('2');
  await campo('Carga (kg)').fill('4,5');
  etapa = 'priorizar halteres no exercício com halteres';
  const equipamento = page.getByRole('combobox', { name: 'Equipamento da academia' });
  await equipamento.click();
  const indicado = page.getByRole('option').first();
  await indicado.waitFor();
  assert.match(await indicado.innerText(), /Halter/i);
  await indicado.click();
  assert.match(await equipamento.inputValue(), /Halter/i);
  await botao('Mover para baixo').click();
  await botao('Criar modelo').click();
  await semDialogo();
  etapa = 'verificar ordem e carga persistidas';
  await page.reload();
  await botao('Ver modelo Força de teste').click();
  await botao(/Agachamento goblet/i)
    .first()
    .waitFor();
  assert.match(await dialogo.locator('ol > li').first().innerText(), /Agachamento goblet/i);
  assert.match(await dialogo.locator('ol > li').nth(1).innerText(), /4,5 kg/);
  await botao('Editar').click();
  await campo('Nome do modelo').fill('Força revisada');
  await botao('Salvar alterações').click();
  await semDialogo();
  etapa = 'atribuir modelo ao aluno na academia isolada';
  await botao('Ver modelo Força revisada').click();
  await botao('Atribuir ao aluno').click();
  await campo('Pesquisar aluno por nome').fill('Ana Luísa Moraes');
  await ana.click();
  await botao('Atribuir treino').click();
  await page.waitForURL(/\/treino\/\d+\//);
  etapa = 'registrar série, conferir progresso e preservar o histórico';
  await botao(/^Registrar série 1 de Rosca de bíceps/i).click();
  await botao('Registrar').click();
  await semDialogo();
  await page.getByText('1 de 8 séries').waitFor();
  assert.ok(await botao('Concluir treino').isDisabled());
  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await foto('treino', largura);
  }
  await botao('Editar treino').click();
  await dialogo.getByRole('button', { name: /Rosca de bíceps/i }).click();
  await dialogo.getByText('Séries registradas').waitFor();
  assert.equal(await botao('Remover').count(), 0);
  await botao('Cancelar').click();
  await semDialogo();
  etapa = 'concluir as séries na cópia de teste';
  for (let feita = 2; feita <= 8; feita++) {
    await botao(/^Registrar série /)
      .first()
      .click();
    await botao('Registrar').click();
    await semDialogo();
    await page.getByText(feita + ' de 8 séries').waitFor();
  }
  await botao('Concluir treino').click();
  await page.getByText('Concluído', { exact: true }).first().waitFor();
  assert.equal(await botao('Editar treino').count(), 0);
  etapa = 'voltar do treino à ficha correta pelo nome';
  await page.getByRole('link', { name: 'Ana Luísa Moraes', exact: true }).click();
  await page.getByRole('link', { name: 'Ver treino Força revisada' }).waitFor();
  await botao('Trocar aluno').click();
  await campo('Pesquisar aluno por nome').waitFor();
  etapa = 'abrir treinos pelo aluno e escolher outro modelo';
  await page.goto(url);
  await page.getByRole('tab', { name: 'Treinos de alunos' }).click();
  await page.waitForURL(/aba=alunos/);
  await page.reload();
  await campo('Pesquisar aluno por nome').fill('Ana Luísa Moraes');
  await ana.click();
  await page.getByRole('link', { name: 'Ver treino Força revisada' }).waitFor();
  await page.reload();
  await page.getByRole('link', { name: 'Ver treino Força revisada' }).waitFor();
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.waitForFunction(
      () => {
        const grupo = document.querySelector('[role="tablist"][aria-label="Treinos"]');
        const aba = grupo?.querySelector('[aria-selected="true"]')?.getBoundingClientRect();
        const barra = grupo
          ?.closest('.MuiTabs-root')
          ?.querySelector('.MuiTabs-indicator')
          ?.getBoundingClientRect();
        return (
          aba &&
          barra &&
          Math.abs(aba.left - barra.left) < 2 &&
          Math.abs(aba.width - barra.width) < 2
        );
      },
      null,
      { timeout: 4500 }
    );
    await foto('aluno-treinos', largura);
  }
  await botao('Atribuir modelo').click();
  await page.getByRole('combobox', { name: 'Modelo de treino' }).fill('mobilidade');
  await page.getByRole('option', { name: /Estabilidade e controle/ }).click();
  assert.ok(await botao('Atribuir treino').isEnabled());
  await botao('Cancelar').click();
  await semDialogo();
  assert.deepEqual(respostas, []);
  console.log('Modelos, ficha, montagem, atribuição e séries validados em Chromium.');
}

async function testarEquipamentos(page, comFotos) {
  const url = 'https://painel.example.org/treino/list/?aba=equipamentos';
  assert.equal(new URL(page.url()).origin, new URL(url).origin);
  etapa = 'validar fotos dos equipamentos';
  const botao = (nome) => page.getByRole('button', { name: nome, exact: typeof nome === 'string' });
  const item = (nome) => page.getByRole('article', { name: nome, exact: true });
  const busca = page.getByRole('textbox', { name: 'Buscar equipamento' });
  const foto = async (nome, largura) => {
    etapa = 'validar largura ' + nome + ' em ' + largura;
    await page.evaluate(() => document.fonts.ready);
    if (comFotos) {
      const area =
        nome === 'editar-equipamento' ? page.getByRole('dialog') : page.getByRole('article');
      const imagens = area.locator('img[crossorigin="anonymous"]');
      assert.equal(await imagens.count(), await area.count());
      await imagens.evaluateAll((lista) =>
        Promise.all(
          lista.map(async (img) => {
            img.loading = 'eager';
            await img.decode();
            if (getComputedStyle(img).objectFit !== 'contain') throw Error('Foto recortada');
          })
        )
      );
    }
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
    );
    await page.screenshot({
      path: '/amostras/' + nome + '-' + largura + '.png',
      animations: 'disabled',
    });
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  etapa = 'listar equipamentos antigos';
  await page.goto(url);
  await item('Halteres de 2 a 20 kg').waitFor({ timeout: 8000 });
  assert.equal(await page.getByRole('article').count(), 8);
  await item('Leg press 45°')
    .getByRole('button', { name: '4 exercícios' })
    .waitFor({ timeout: 4500 });
  etapa = 'conferir modelos disponíveis';
  await botao(/^Catálogo/).click();
  const todos = page.getByRole('checkbox', { name: /Selecionar disponíveis/ });
  await page.getByText('Selecionar disponíveis (147)').waitFor({ timeout: 7000 });
  await busca.fill('voador');
  await item('Peck deck').waitFor();
  etapa = 'revisar equipamento do catálogo';
  await botao('Revisar sugestão Peck deck').click();
  const form = page.getByRole('dialog', { name: 'Novo equipamento' });
  assert.equal(await form.getByLabel('Nome na academia').inputValue(), 'Peck deck');
  await form.getByRole('button', { name: 'Cancelar' }).click();
  await form.waitFor({ state: 'hidden' });
  etapa = 'preservar seleção entre pesquisas';
  await page.getByRole('checkbox', { name: 'Selecionar Peck deck', exact: true }).check();
  await busca.fill('barra guiada');
  await page.getByRole('checkbox', { name: 'Selecionar Smith machine' }).check();
  await botao('Revisar seleção (2)').click();
  await botao('Retirar Peck deck').click();
  await botao('Cancelar').click();
  await botao('Revisar seleção (1)').waitFor();
  await botao('Limpar seleção').click();
  await botao('Limpar busca').click();
  etapa = 'selecionar todas as páginas e revisar antes de adicionar';
  await todos.check();
  await botao('Revisar seleção (147)').click();
  const revisao = page.getByRole('dialog');
  assert.equal(await revisao.getByRole('button', { name: /^Retirar / }).count(), 147);
  etapa = 'adicionar os 147 modelos que faltam no ensaio';
  await botao('Adicionar 147 equipamentos').click();
  await page.getByText('147 equipamentos adicionados.').waitFor({ timeout: 12000 });
  for (const largura of [1440, 390]) {
    etapa = 'verificar inventário depois da atualização em ' + largura;
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto(url);
    await item('Cadeira extensora').waitFor({ timeout: 7500 });
    await botao(/^Na academia.*155/).waitFor({ timeout: 4500 });
    assert.equal(await page.getByRole('article').count(), 16);
    await foto('equipamentos', largura);
    const abaAtiva = page.getByRole('tab', { name: 'Equipamentos' });
    assert.ok(
      await abaAtiva.evaluate((el) => {
        const area = el.getBoundingClientRect();
        const lista = el.closest('[role="tablist"]').getBoundingClientRect();
        return (
          area.right <= Math.min(window.innerWidth, lista.right) + 1 && area.left >= lista.left - 1
        );
      })
    );
    etapa = 'conferir filtro por categoria';
    await page.getByRole('combobox', { name: /Categoria/ }).click();
    await page.getByRole('option', { name: 'Cardio', exact: true }).click();
    await item('Remo ergométrico').waitFor({ timeout: 5500 });
    assert.equal(await page.getByRole('article').count(), 12);
    await foto('cardio', largura);
    etapa = 'buscar por sinônimo em ' + largura;
    await busca.fill('transport');
    assert.equal(await page.getByRole('article').count(), 1);
    await item('Elíptico').waitFor();
    await botao('Ver em lista').click();
    await botao('Editar equipamento Elíptico').click();
    await page
      .getByRole('dialog', { name: 'Editar equipamento' })
      .getByText(/Exercícios relacionados.*1$/)
      .waitFor({ timeout: 5000 });
    const editar = page.getByRole('dialog', { name: 'Editar equipamento' });
    const fonte = editar.getByRole('link', { name: /Fonte da foto/ });
    const link = await fonte.getAttribute('href');
    assert.match(link, /crosstrainer/);
    await foto('editar-equipamento', largura);
    await botao('Trocar foto').click();
    await editar.getByRole('button', { name: 'Halteres', exact: true }).click();
    assert.notEqual(await fonte.getAttribute('href'), link);
    await botao('Trocar foto').click();
    await botao('Do modelo').click();
    assert.equal(await fonte.getAttribute('href'), link);
    await botao('Cancelar').click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    etapa = 'filtrar exercício por aparelho';
    await item('Elíptico').getByRole('button', { name: '1 exercício' }).click();
    await page.getByRole('heading', { name: /Exercícios.*1$/ }).waitFor({ timeout: 7000 });
    assert.equal(
      await page.getByRole('combobox', { name: 'Equipamento', exact: true }).inputValue(),
      'Elíptico'
    );
    await page.getByRole('tab', { name: 'Equipamentos' }).click();
    await botao(/^Catálogo/).click();
    await page.getByText('155 modelos').waitFor({ timeout: 4500 });
    assert.equal(await todos.count(), 0);
  }
  etapa = 'cadastrar segunda esteira com nome local';
  await botao('Novo equipamento').click();
  await form.getByRole('combobox', { name: 'Modelo do catálogo' }).fill('treadmill');
  await page.getByRole('option', { name: 'Esteira ergométrica', exact: true }).click();
  await form.getByRole('textbox', { name: 'Nome na academia' }).fill('Esteira do mezanino');
  await form.getByRole('button', { name: 'Cadastrar' }).click();
  await form.waitFor({ state: 'hidden', timeout: 7500 });
  await botao(/^Na academia.*156/).waitFor({ timeout: 5000 });
  await busca.fill('esteira do mezanino');
  await item('Esteira do mezanino')
    .getByRole('button', { name: '4 exercícios' })
    .waitFor({ timeout: 5000 });
  etapa = 'manter edição e ações se a foto falhar';
  await page.route('https://cdn.shopify.com/**', (rota) => rota.abort());
  await botao('Editar equipamento Esteira do mezanino').click();
  const edicao = page.getByRole('dialog', { name: 'Editar equipamento' });
  await edicao.getByRole('link', { name: /Fonte da foto/ }).waitFor();
  await edicao
    .locator('img[crossorigin="anonymous"]')
    .waitFor({ state: 'detached', timeout: 5500 });
  assert.equal(await edicao.getByLabel('Nome na academia').inputValue(), 'Esteira do mezanino');
  await botao('Cancelar').click();
  assert.deepEqual(respostas, []);
}

async function testarCentral(page) {
  const painel = 'https://painel.example.org';
  assert.equal(new URL(page.url()).origin, painel);
  const localizar = (role, name) => page.getByRole(role, { name, exact: true });
  const botao = (nome) => localizar('button', nome);
  const ver = async (texto) =>
    page.getByText(texto, { exact: true }).first().waitFor({ timeout: 7500 });
  const abrir = async (aba) => page.goto(painel + '/central/?aba=' + aba);
  const foto = async (area, largura) => {
    etapa = 'conferir largura de ' + area + ' em ' + largura;
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
    );
    await page.screenshot({
      path: '/amostras/' + area + '-' + largura + '.png',
      animations: 'disabled',
    });
  };
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 900 });
    etapa = 'loja vazia em ' + largura;
    await abrir('estoque');
    await ver('Cadastre seu primeiro produto');
    assert.equal(await page.getByLabel('Motivo do ajuste').count(), 0);
    assert.equal(await botao('Nova venda').count(), 0);
    await foto('loja-vazia', largura);
    etapa = 'cadastro rápido e proteção do rascunho em ' + largura;
    await botao('Cadastrar Água mineral 500 ml').click();
    const campo = page.getByLabel('Nome do produto');
    assert.equal(await campo.inputValue(), 'Água mineral 500 ml');
    await page.getByLabel('Preço de venda').fill('5,50');
    await foto('produto', largura);
    etapa = 'preservar rascunho em ' + largura;
    await page.keyboard.press('Escape');
    await botao('Continuar editando').click();
    assert.equal(await campo.inputValue(), 'Água mineral 500 ml');
    await botao('Cancelar').click();
    await botao('Descartar').click();
  }
  etapa = 'cadastrar e dar entrada no banco de ensaio';
  await botao('Cadastrar Água mineral 500 ml').click();
  await page.getByLabel('Preço de venda').fill('5,50');
  await botao('Salvar e dar entrada').click();
  const qtd = page.getByLabel('Quantidade', { exact: false }).filter({ visible: true }).first();
  await qtd.fill('12');
  await ver('0 → 12 un.');
  await foto('entrada', 390);
  await botao('Registrar entrada').click();
  await ver('Entrada registrada.');
  await ver('12 un.');
  etapa = 'criar produto sem saldo';
  await botao('Novo produto').click();
  await page.getByLabel('Nome do produto').fill('Whey protein 900 g');
  await page.getByLabel('Preço de venda').fill('129,90');
  await page.getByLabel('Informar estoque inicial na próxima etapa').uncheck();
  await botao('Cadastrar produto').click();
  await ver('Esgotado');
  etapa = 'filtros e busca de produtos';
  await page.getByLabel('Buscar produto').fill('agua');
  await ver('12 un.');
  assert.equal(await page.getByText('Whey protein 900 g', { exact: true }).count(), 0);
  await botao('Limpar busca').click();
  await page.getByRole('button', { name: /Esgotados/ }).click();
  await ver('Esgotado');
  assert.equal(await botao('Vender').count(), 0);
  await page.getByRole('button', { name: /Todos/ }).first().click();
  await ver('12 un.');
  etapa = 'ajuste não pode retirar além do saldo';
  await botao('Opções de Água mineral 500 ml').click();
  await localizar('menuitem', 'Ajustar estoque').click();
  await botao('Saída').click();
  await qtd.fill('13');
  await page.getByLabel('Motivo do ajuste').fill('Avaria');
  await ver('A saída supera o saldo disponível.');
  assert.ok(await botao('Registrar saída').isDisabled());
  await qtd.fill('2');
  await botao('Registrar saída').click();
  await ver('Saída registrada.');
  await ver('10 un.');
  etapa = 'venda simulada com duas unidades';
  await botao('Vender').click();
  await botao('Aumentar quantidade').click();
  await page
    .getByText(/R\$\s*11,00/)
    .first()
    .waitFor();
  await foto('venda', 390);
  etapa = 'registrar venda no banco de ensaio';
  await botao('Registrar venda').click();
  await ver('Venda registrada.');
  await ver('8 un.');
  etapa = 'validar percentuais da comissão da venda simulada';
  await abrir('comissoes');
  await botao('Configurar percentuais').click();
  await page.getByLabel('Vendedor (%)').fill('95');
  await page.getByLabel('Treinador (%)').fill('15');
  await ver('A soma não pode superar 100%.');
  assert.ok(await botao('Salvar percentuais').isDisabled());
  await page.getByLabel('Vendedor (%)').fill('10');
  await botao('Salvar percentuais').click();
  await ver('Percentuais salvos.');
  etapa = 'atribuir comissão à venda de ensaio';
  await botao('Atribuir comissão').click();
  await page.getByRole('combobox', { name: /Origem/ }).click();
  await localizar('option', 'Venda de produto').click();
  await page.getByRole('combobox', { name: /Recebimento/ }).click();
  await page
    .getByRole('option', { name: /Água mineral/ })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Atribuir comissão' }).click();
  await botao('Registrar acerto').waitFor({ state: 'visible', timeout: 7000 });
  await page
    .getByText(/R\$\s*1,10/)
    .first()
    .waitFor();
  await botao('Registrar acerto').click();
  await ver('Confirmar acerto interno');
  await botao('Cancelar').click();
  etapa = 'estornar no banco de ensaio';
  await abrir('estoque');
  await botao('Histórico de vendas').click();
  await page
    .getByRole('button', { name: /Opções da venda/ })
    .first()
    .click();
  await localizar('menuitem', 'Estornar venda').click();
  assert.ok(await botao('Estornar venda').isDisabled());
  await page.getByLabel('Motivo do estorno').fill('Ensaio isolado');
  await botao('Estornar venda').click();
  await ver('Estornada');
  await botao('Produtos').click();
  await ver('10 un.');
  await botao('Movimentações de Água mineral 500 ml').click();
  await ver('Avaria');
  await botao('Fechar').click();
  etapa = 'editar nome de produto';
  await botao('Opções de Whey protein 900 g').click();
  await localizar('menuitem', 'Editar produto').click();
  await page.getByLabel('Nome do produto').fill('Whey protein 1 kg');
  await botao('Salvar alterações').click();
  await ver('Whey protein 1 kg');
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 900 });
    for (const [aba, titulo] of [
      ['estoque', '10 un.'],
      ['comissoes', 'Estornada'],
      ['alunos', 'Carteira de alunos'],
      ['agenda', 'Próximas aulas'],
      ['historico', 'Evolução por aluno'],
      ['relatorios', 'Faturamento após estornos'],
      ['auditoria', 'Ações da equipe'],
      ['rede', 'Agrupe suas academias'],
    ]) {
      etapa = 'central ' + aba + ' em ' + largura;
      await abrir(aba);
      await ver(titulo);
      await page
        .getByRole('tabpanel')
        .getByRole('progressbar', { name: /Carregando/ })
        .first()
        .waitFor({ state: 'hidden' });
      if (aba === 'historico') await conferirFoto(page, 'Ana Luísa Moraes');
      if (aba === 'alunos') {
        const fotos = page.getByRole('article').getByRole('img');
        await fotos.first().waitFor();
        await fotos.evaluateAll((els) => Promise.all(els.map((el) => el.decode())));
        assert.ok((await fotos.count()) > 0);
      }
      if (aba === 'agenda')
        await page
          .getByText(/vagas ocupadas/)
          .first()
          .waitFor();
      if (aba === 'auditoria')
        await page
          .getByRole('button', { name: /Filtrar por/ })
          .first()
          .waitFor();
      await foto(aba, largura);
    }
  }
  assert.deepEqual(respostas, []);
  console.log('Central validada em duas larguras com estoque, venda e estorno isolados.');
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
        if (rota === 'plans/list') {
          await page.getByRole('button', { name: 'Regras de matrícula' }).click();
          const dialogo = page.getByRole('dialog');
          await dialogo.getByRole('tab', { name: 'App do aluno' }).click();
          const modos = dialogo.getByRole('radio');
          assert.equal(await modos.count(), 3);
          assert.equal(await modos.first().isChecked(), true);
          await dialogo.getByText('Só matrícula vigente', { exact: true }).click();
          assert.equal(await modos.nth(1).isChecked(), true);
          assert.ok(await dialogo.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
          await dialogo.getByText('Matrícula e mensalidades em dia', { exact: true }).click();
          await dialogo.getByRole('button', { name: 'Cancelar' }).click();
          await dialogo.waitFor({ state: 'hidden' });
        }
        if (rota === 'treinador/list')
          await conferirCapa(page, 'Marina Valença', 'treinador', width);
        if (rota === 'comunidade') {
          await conferirFoto(page, 'Imagem da publicação');
          await conferirFoto(page, 'TreinOPP Demo');
          etapa='abrir conversa em '+width;
          const conversa=page.getByRole('dialog',{name:'Comentários',exact:true});
          await page.getByRole('button',{name:'4 comentários',exact:true}).first().click();
          etapa='carregar respostas em '+width;
          await conversa.getByText(/Guarda uma corda/).waitFor();
          assert.ok(await conversa.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
          etapa='fechar conversa em '+width;
          await conversa.getByRole('button',{name:'Fechar'}).click();
          await conversa.waitFor({state:'hidden'});
          await page.getByRole('tab', { name: 'Denúncias' }).click();
          if (width === 1440) {
            etapa='abrir denúncias de comentários';
            await page.getByRole('button',{name:'Revisar comentários'}).click();
            etapa='consultar comentário denunciado';
            const alerta=conversa.getByRole('alert').filter({hasText:'Comentário denunciado'});
            await alerta.waitFor();
            etapa='revisar comentário';
            await alerta.getByRole('button',{name:'Manter'}).click();
            await conversa.waitFor({state:'hidden'});
            etapa='revisar publicação';
            await page.getByText('Publicação denunciada', {exact:true}).waitFor();
            await page.getByRole('button',{name:'Manter',exact:true}).click();
          }
          etapa='confirmar moderação em '+width;
          await page.getByText('Nenhuma denúncia pendente').waitFor();
          await page.getByRole('tab', { name: 'Publicações' }).click();
          await page.getByText(exemplo).first().waitFor();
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
    const comFotos = await fotosDoCatalogo(page);
    await testarAgentes(page);
    await testarTreinos(page);
    await testarCentral(page);
    await testarEquipamentos(page, comFotos);
  }
  assert.equal((await fetch('http://mailpit:8025/api/v1/messages').then((r) => r.json())).total, 0);
}

async function sessaoDoAluno(browser, senha) {
  etapa = 'login do app · PKCE e renovação após sair da sessão interativa';
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  const oidc = 'https://login.example.org/realms/treinopp/protocol/openid-connect/';
  const client_id = 'treinopp-app';
  const redirect_uri = 'treinopp://auth/callback';
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  await page.goto(oidc + 'auth?' + new URLSearchParams({
    client_id, redirect_uri, response_type:'code', scope:'openid profile email offline_access',
    code_challenge:challenge, code_challenge_method:'S256', prompt:'login',
  }));
  etapa = 'app · formulário PKCE com offline_access';
  const url = await page.locator('#kc-form-login').getAttribute('action', {timeout:5000});
  assert.equal(new URL(url).origin, 'https://login.example.org');
  const res = await page.request.post(url, {form:{username:'revisao.ios@demo.treinopp.invalid', password:senha}, maxRedirects:0});
  etapa = 'app · retorno do formulário ' + res.status();
  assert.equal(res.status(),302);
  const callback = new URL(res.headers().location);
  etapa = 'app · callback ' + (callback.searchParams.has('error') ? 'negado':'permitido');
  assert.ok(callback.searchParams.has('code'));
  assert.ok(callback.href.startsWith(redirect_uri + '?'));
  const grant = async (fields, status = 200) => {
    const result = await page.request.post(oidc + 'token', {form:{client_id,...fields}});
    etapa = 'app · ' + fields.grant_type+' HTTP '+result.status()+' esperado '+status;
    assert.equal(result.status(),status);
    return result.json();
  };
  const session = await grant({grant_type:'authorization_code',code:callback.searchParams.get('code'),redirect_uri,code_verifier:verifier});
  etapa = 'app · escopo offline e validade de renovação em segundos ' + Number(session.refresh_expires_in);
  assert.ok(session.scope.split(' ').includes('offline_access'), 'Escopo de renovação prolongada ausente');
  assert.ok(session.refresh_token && (session.refresh_expires_in === 0 || session.refresh_expires_in >= 86400));
  await page.context().clearCookies();
  const refresh = (token,status) => grant({grant_type:'refresh_token',refresh_token:token},status);
  const updated = await refresh(session.refresh_token);
  assert.ok(updated.access_token);
  const token = updated.refresh_token || session.refresh_token;
  const revoked = await page.request.post(oidc + 'revoke', {form:{client_id,token,token_type_hint:'refresh_token'}});
  etapa = 'app · revogação HTTP '+revoked.status();
  assert.equal(revoked.status(),200);
  assert.equal((await refresh(token,400)).error, 'invalid_grant');
  await page.close();
}

async function revisaoAluno(browser) {
  const page = await browser.newPage({ locale: 'pt-BR', ignoreHTTPSErrors: true });
  const host = 'https://painel.example.org';
  const partes = [];
  for await (const parte of process.stdin) partes.push(parte);
  await sessaoDoAluno(browser, Buffer.concat(partes).toString());
  etapa = 'página pública de suporte ao aluno';
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(host + '/suporte/');
    await page.getByRole('heading', { name: 'Suporte ao aluno' }).waitFor();
    const contato = page.getByRole('link', { name: 'Enviar e-mail' });
    assert.match(await contato.getAttribute('href'), /^mailto:[^?]+@/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  etapa = 'revisão · entrar no Keycloak com conta de aluno';
  await page.goto(host + '/api/auth/login/');
  await page.locator('input[name="username"]').fill('revisao.ios@demo.treinopp.invalid');
  await page.locator('input[name="password"]').fill(Buffer.concat(partes).toString());
  await page.locator('form [type="submit"]').first().click();
  await page.waitForURL(url => url.origin === host && !url.pathname.startsWith('/api/'));
  etapa = 'revisão · verificar vínculo e dados do aluno';
  const api = async (path) => {
    const res = await page.request.get(host + '/api/v1' + path + '/');
    assert.equal(res.status(), 200);
    return res.json();
  };
  const { vinculos } = await api('/me');
  assert.equal(vinculos.length, 1);
  const [vinculo] = vinculos;
  assert.deepEqual(vinculo.papeis, ['aluno']);
  assert.equal(vinculo.nome, 'TreinOPP Demo');
  const base = '/academias/' + vinculo.academiaId;
  const aluno = base + '/alunos/' + vinculo.alunoId;
  etapa = 'revisão · avisos do app e atualização do contador';
  const feed = await api(base + '/comunidade/publicacoes');
  const postagem=feed.items.find(p=>p.conteudo.includes('Circuito funcional na Arena'));
  assert.equal(feed.total,8);
  assert.equal(feed.items.reduce((acc,p)=>acc+p.comentarios,0),19);
  const postAluno=feed.items.find(p=>p.conteudo.includes('Fechei dezembro'));
  const caminho=base+'/comunidade/publicacoes/'+postAluno.id+'/comentarios';
  const respostas=await api(caminho);
  assert.equal(respostas.total,2);
  const sinalizar=await page.request.put(host+'/api/v1'+caminho+'/'+respostas.items[0].id+'/denuncia/',{headers:{Origin:host}});
  assert.equal(sinalizar.status(),204);
  assert.equal((await api(caminho)).total,1);
  const denuncia = await page.request.put(host + '/api/v1' + base + '/comunidade/publicacoes/' + postagem.id + '/denuncia/', {
    headers: { Origin: host },
  });
  assert.equal(denuncia.status(), 204);
  assert.equal((await api(base + '/comunidade/publicacoes')).total, feed.total - 1);
  const caixa = await api(base + '/notificacoes');
  const sociais=caixa.items.filter(a=>a.publicacaoId);
  assert.deepEqual(sociais.map(a=>a.titulo).sort(),['Nova curtida','Novo comentário']);
  assert.equal((await api(base+'/comunidade/publicacoes/'+sociais[0].publicacaoId+'/comentarios')).total,4);
  const aviso = caixa.items.find((a) => a.titulo === 'Seu próximo treino');
  assert.ok(aviso && !aviso.lida && caixa.naoLidas >= 3);
  const leitura = await page.request.put(host + '/api/v1' + base + '/notificacoes/' + aviso.id + '/', {
    headers: { Origin: host },
  });
  assert.equal(leitura.status(), 204);
  assert.equal((await api(base + '/notificacoes')).naoLidas, caixa.naoLidas - 1);
  const parcelas = await api(aluno + '/mensalidades');
  assert.equal(parcelas.total, 4);
  assert.ok(parcelas.items.every((m) => m.status === 'pago'));
  const planos = await api(aluno + '/assinaturas');
  assert.equal(planos.total, 1);
  assert.equal(planos.acesso, 'liberado');
  assert.equal(planos.pagamentoOnline, false);
  assert.equal((await api(aluno + '/metricas')).total, 24);
  assert.equal((await api(aluno + '/avaliacoes-fisicas')).total, 6);
  assert.ok((await api(base + '/minhas-reservas')).total >= 2);
  const treinos = await api(aluno + '/treinos');
  assert.equal(treinos.total, 15);
  const ficha = await api(base + '/treinos/' + treinos.items[0].id);
  assert.ok(ficha.exercicios.length >= 2);
  const lista = await page.request.get(host + '/api/v1' + base + '/alunos/');
  assert.equal(lista.status(), 403);
}

async function executar() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: '/ms-playwright/chromium-1208/chrome-linux64/chrome',
  });
  try {
    if (process.env.QA_REVISAO === '1') {
      await revisaoAluno(browser);
      return;
    }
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
