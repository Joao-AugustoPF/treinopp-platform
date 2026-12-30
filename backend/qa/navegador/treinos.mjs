import assert from 'node:assert/strict';

import { comPainel } from './contexto.mjs';

await comPainel(async ({ page, painel, req, ver }) => {
  await req('GET', '/me');
  await req(
    'POST',
    '/academias',
    { nome: 'Estúdio de treinos', tipo: 'personal', emailProfissional: 'treinos@example.org' },
    201
  );
  const [vinculo] = (await req('GET', '/me')).vinculos;
  const base = '/academias/' + vinculo.academiaId;
  const equipamentos = () => req('GET', base + '/equipamentos-treino');
  const botao = (nome, area = page) => area.getByRole('button', { name: nome, exact: true });
  const aba = (nome) => page.getByRole('tab', { name: nome, exact: true });

  await page.goto(painel + '/treino/list/');
  const titulo = page.getByRole('heading', { name: /Modelos de treino/ });
  await titulo.waitFor();
  assert.equal(new URL(page.url()).pathname, '/treino/list/');
  const inter = await titulo.evaluate(async (elemento) => {
    await document.fonts.ready;
    const estilo = getComputedStyle(elemento);
    const fontes = await document.fonts.load('800 30px "Inter Variable"', elemento.textContent);
    return (
      estilo.fontFamily.includes('Inter Variable') && fontes.some((f) => f.status === 'loaded')
    );
  });
  assert.ok(inter, 'O título deve usar a fonte Inter carregada.');

  const marca = page.getByRole('link', { name: 'TreinOPP, início' }).filter({ visible: true });
  await marca.waitFor();
  assert.match(await marca.innerText(), /TreinOPP/);
  assert.equal(await marca.locator('img').count(), 1);
  await botao('Recolher menu lateral').click();
  await botao('Expandir menu lateral').waitFor();
  await marca.waitFor();
  assert.equal((await marca.innerText()).trim(), '');
  assert.equal(await marca.locator('img').count(), 1);
  await botao('Expandir menu lateral').click();
  await botao('Recolher menu lateral').waitFor();
  assert.match(await marca.innerText(), /TreinOPP/);

  assert.equal(await page.getByRole('tab').count(), 4);
  for (const nome of ['Modelos', 'Treinos de alunos', 'Exercícios', 'Equipamentos'])
    await aba(nome).waitFor();
  await botao('Explorar exercícios').waitFor();
  await ver('treinos-modelos');
  await botao('Explorar exercícios').click();
  await page.getByRole('heading', { name: /Exercícios/ }).waitFor();
  await aba('Equipamentos').click();
  const sugestao = botao('Revisar sugestão Halteres');
  await sugestao.waitFor();
  assert.equal((await equipamentos()).total, 0);
  await ver('treinos-sugestoes');
  await sugestao.click();
  const formulario = page.getByRole('dialog', { name: 'Novo equipamento' });
  await formulario.waitFor();
  assert.equal((await equipamentos()).total, 0, 'Abrir a sugestão não deve cadastrar.');
  const [resposta] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname.replace(/\/$/, '').endsWith('/equipamentos-treino')
    ),
    botao('Cadastrar', formulario).click(),
  ]);
  assert.equal(resposta.status(), 201);
  await formulario.waitFor({ state: 'hidden' });
  const salvos = await equipamentos();
  assert.equal(salvos.total, 1);
  assert.equal(salvos.items[0].nome, 'Halteres');
  assert.ok(salvos.items[0].totalExercicios > 0);
  await ver('treinos-equipamentos');
  await botao(new RegExp('^' + salvos.items[0].totalExercicios + ' exercícios')).click();
  await aba('Exercícios')
    .getAttribute('aria-selected')
    .then((v) => assert.equal(v, 'true'));
  const nome = 'Agachamento goblet com halter';
  await botao(nome).click();
  const ficha = page.getByRole('dialog', { name: 'Ficha do exercício' });
  await ficha.getByRole('heading', { name: nome, exact: true }).waitFor();
  await ver('treinos-ficha');
  await botao('Fechar', ficha).click();
  await ficha.waitFor({ state: 'hidden' });

  const recolher = botao('Recolher menu lateral');
  const alternador = await recolher.boundingBox();
  assert.ok(alternador);
  const editar = botao('Editar').first();
  const editor = page.getByRole('dialog', { name: 'Editar exercício' });
  await editar.click();
  await editor.waitFor();
  assert.equal(await editor.getAttribute('aria-modal'), 'true');
  await ver('treinos-edicao');

  // Um clique sobre o alternador deve alcançar só o fundo do editor.
  await page.mouse.click(alternador.x + alternador.width / 2, alternador.y + alternador.height / 2);
  await editor.waitFor({ state: 'hidden' });
  assert.ok(await recolher.isVisible(), 'A navegação não deve mudar ao fechar a edição.');
  assert.ok(await editar.evaluate((el) => el === document.activeElement));

  await editar.press('Enter');
  const campo = editor.getByRole('textbox', { name: /Nome do exercício/ });
  await campo.fill('Rascunho de exercício');
  await botao('Arquivar', editor).click();
  const confirmacao = page.getByRole('dialog', { name: 'Arquivar exercício' });
  await confirmacao.waitFor();
  assert.equal(await page.getByRole('dialog').count(), 1);
  await page.keyboard.press('Escape');
  await confirmacao.waitFor({ state: 'hidden' });
  assert.equal(await campo.inputValue(), 'Rascunho de exercício');
  assert.ok(await editor.evaluate((el) => el.contains(document.activeElement)));
  await botao('Cancelar', editor).click();
  await editor.waitFor({ state: 'hidden' });
});
