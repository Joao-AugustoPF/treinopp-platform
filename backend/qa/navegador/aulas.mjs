import assert from 'node:assert/strict';
import { comPainel, preencherData } from './contexto.mjs';

await comPainel(async ({ page, painel, req, api, owner, sessao, ver }) => {
  await req('GET', '/me');
  const academia = await req(
    'POST',
    '/academias',
    { nome: 'Academia Horizonte', tipo: 'academia' },
    201
  );
  const base = '/academias/' + academia.id;
  const botao = (name, area = page) => area.getByRole('button', { name, exact: true });
  const aula = page.getByRole('dialog', { name: 'Nova Aula' });
  const cadastro = page.getByRole('dialog', { name: 'Novo treinador' });
  const cadastrar = botao('Cadastrar treinador', aula);
  const treinador = aula.getByRole('combobox', { name: 'Treinador' });
  const abrir = async (conta) => {
    await page.context().addCookies([sessao(conta)]);
    await page.goto(painel + '/aula/list/');
    await botao('Nova Aula').click();
    await aula.waitFor();
  };
  const criar = async (rota, acao) => {
    const [resposta] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === 'POST' &&
          new URL(r.url()).pathname.replace(/\/$/, '').endsWith(base + rota)
      ),
      acao.click(),
    ]);
    assert.equal(resposta.status(), 201);
    return (await resposta.json()).id;
  };

  const convite = await req('POST', base + '/equipe/convites', { papel: 'recepcao' }, 201);
  await api.requestWithStatus('recepcao-aulas', 'POST', '/equipe/aceitar', convite, 204);
  await abrir('recepcao-aulas');
  await aula.getByText(/Peça ao administrador/).waitFor();
  assert.equal(await cadastrar.count(), 0);
  assert.ok(await botao('Criar', aula).isDisabled());

  await abrir(owner);
  await cadastrar.waitFor();
  await ver('aula-sem-treinador');
  const nome = aula.getByLabel(/^Nome/);
  await nome.fill('Funcional em grupo');
  const local = aula.getByRole('combobox', { name: /^Local/ });
  await local.fill('Sala 2');
  await page.getByRole('option', { name: /Cadastrar.*Sala 2/ }).click();
  await aula.getByText('Cadastrando local…').waitFor({ state: 'hidden' });
  await aula.getByLabel(/^Capacidade/).fill('12');
  await aula.getByRole('combobox', { name: /Tipo de Aula/ }).click();
  await page.getByRole('option', { name: 'Funcional' }).click();
  await botao('Confirmada', aula).click();
  await cadastrar.press('Enter');
  await cadastro.waitFor();
  await aula.waitFor({ state: 'hidden' });
  await cadastro.getByLabel(/^Nome/).fill('Rascunho');
  await botao('Cancelar', cadastro).click();
  await botao('Descartar').click();
  await cadastrar.waitFor();
  assert.equal(await nome.inputValue(), 'Funcional em grupo');
  assert.ok(await botao('Criar', aula).isDisabled());

  await cadastrar.click();
  await cadastro.getByLabel(/^Nome/).fill('Marina Lima');
  const salvar = botao('Salvar e selecionar', cadastro);
  await salvar.click();
  await cadastro
    .getByRole('alert')
    .getByText(/e-mail válido/)
    .waitFor();
  await cadastro.getByLabel(/^E-mail/).fill('marina@example.org');
  const especialidades = cadastro.getByRole('combobox', { name: 'Especialidades' });
  await especialidades.click();
  await page.getByRole('option', { name: 'Pilates', exact: true }).click();
  await especialidades.fill('Yoga restaurativa');
  await page.getByRole('option', { name: /Adicionar.*Yoga restaurativa/ }).click();
  await especialidades.press('Escape');
  await cadastro.locator('input[type=file]').setInputFiles({
    name: 'foto.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    ),
  });
  await cadastro.getByRole('img', { name: 'Prévia da foto do treinador' }).waitFor();
  const exibirFoto = 'Mostrar esta foto na agenda dos alunos';
  assert.equal(await cadastro.getByLabel(exibirFoto).isChecked(), false);
  await cadastro.getByLabel(exibirFoto).check();
  await botao('Dados complementares', cadastro).click();
  const anoFuturo = new Date().getUTCFullYear() + 1;
  await preencherData(cadastro, 'Nascimento', anoFuturo + '-01-12');
  await cadastro.getByText('Escolha uma data até hoje.').waitFor();
  assert.ok(await salvar.isDisabled());
  await preencherData(cadastro, 'Nascimento', '1995-08-14');
  assert.ok(await salvar.isEnabled());
  const treinadorId = await criar('/treinadores', salvar);
  const ficha = await req('GET', base + '/treinadores/' + treinadorId);
  assert.deepEqual(ficha.especialidades, ['Pilates', 'Yoga restaurativa']);
  assert.equal(ficha.dataNascimento, '1995-08-14');
  assert.ok(ficha.fotoId > 0);
  assert.equal(ficha.fotoAgendaId, ficha.fotoId);
  await aula.locator('input[value="Marina Lima · #' + treinadorId + '"]').waitFor();
  await ver('aula-treinador-selecionado');
  const aulaId = await criar('/aulas', botao('Criar', aula));
  const salva = await req('GET', base + '/aulas/' + aulaId);
  assert.equal(salva.treinadorId, treinadorId);
  assert.equal(salva.nome, 'Funcional em grupo');
  assert.equal(salva.local, 'Sala 2');
  assert.equal(salva.capacidade, 12);
  assert.equal(salva.tipo, 'funcional');
  assert.equal(salva.status, 'confirmed');
  assert.equal((await req('GET', base + '/treinadores')).total, 1);
  assert.deepEqual(await req('GET', base + '/locais-aula'), ['Sala 2']);

  await aula.waitFor({ state: 'hidden' });
  await botao('Nova Aula').click();
  await aula.locator('input[value="Sala 2"]').waitFor();
  await treinador.fill('Busca sem resultado');
  await page.getByText('Nenhum treinador encontrado', { exact: true }).waitFor();
  assert.equal(await cadastrar.count(), 0);

  await req('POST', base + '/locais-aula', { nome: 'Sala 3' }, 200);
  await abrir(owner);
  await nome.fill('Mobilidade');
  await treinador.click();
  await page.getByRole('option', { name: /Marina Lima/ }).click();
  assert.equal(await local.inputValue(), '');
  await botao('Criar', aula).click();
  await aula.getByText('Selecione ou digite o local da aula.').waitFor();
  await aula.locator('input[name="local"]:focus').waitFor();
  assert.equal(await nome.inputValue(), 'Mobilidade');
  await botao('Cancelar', aula).click();
  await page
    .getByRole('row', { name: /Funcional em grupo/ })
    .getByRole('button')
    .click();
  await page.getByRole('menuitem', { name: 'Editar', exact: true }).click();
  const edicao = page.getByRole('dialog', { name: 'Editar Aula' });
  const localEdicao = edicao.getByRole('combobox', { name: /^Local/ });
  assert.equal(await localEdicao.inputValue(), 'Sala 2');
  await localEdicao.fill('');
  await botao('Salvar', edicao).click();
  await edicao.getByText('Selecione ou digite o local da aula.').waitFor();
  assert.equal((await req('GET', base + '/aulas/' + aulaId)).local, 'Sala 2');
  await localEdicao.fill('Sala 3');
  await page.getByRole('option', { name: 'Sala 3', exact: true }).click();
  await botao('Salvar', edicao).click();
  await edicao.waitFor({ state: 'hidden' });
  const atualizada = await req('GET', base + '/aulas/' + aulaId);
  assert.equal(atualizada.local, 'Sala 3');
  assert.equal(atualizada.inicio, salva.inicio);
  assert.equal(atualizada.treinadorId, treinadorId);

  await page.goto(painel + '/treinador/list/');
  await botao('Editar').first().click();
  const editar = page.getByRole('dialog', { name: 'Editar treinador' });
  await editar.getByRole('img', { name: 'Prévia da foto do treinador' }).waitFor();
  assert.ok(await editar.getByLabel(exibirFoto).isChecked());
  await editar.getByLabel(exibirFoto).uncheck();
  await botao('Salvar', editar).click();
  await editar.waitFor({ state: 'hidden' });
  const privada = await req('GET', base + '/treinadores/' + treinadorId);
  assert.equal(privada.fotoId, ficha.fotoId);
  assert.equal(privada.fotoAgendaId, undefined);
  await botao('Editar').first().click();
  await editar.waitFor();
  await botao('Cancelar', editar).click();
  await botao('Novo treinador').click();
  await especialidades.click();
  await page.getByRole('option', { name: 'Yoga restaurativa', exact: true }).waitFor();
  console.log(
    'Permissões, rascunho, foto, especialidades, nascimento, treinador e local da aula verificados.'
  );
});
