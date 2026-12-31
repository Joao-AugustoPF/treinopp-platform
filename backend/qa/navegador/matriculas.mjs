import assert from 'node:assert/strict';
import { comPainel, cadastrarAluno, preencherData } from './contexto.mjs';

await comPainel(async (ctx) => {
  const { page, painel, req, sql, ver } = ctx;
  const botao = (name, area = page) => area.getByRole('button', { name, exact: true });
  const dlg = page.getByRole('dialog').last();
  const verTexto = (v) => page.getByText(v, { exact: true }).first().waitFor();
  const enviar = async (metodo, rota, nome) => {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === metodo &&
          new URL(r.url()).pathname.replace(/\/$/, '').endsWith(rota)
      ),
      botao(nome, dlg).click(),
    ]);
    assert.equal(res.status(), 200, metodo + ' ' + rota);
    return res.json();
  };
  const revisar = () => enviar('POST', '/movimentos/previsao', 'Revisar');
  const confirmar = async () => {
    await enviar('POST', '/movimentos', 'Confirmar alteração');
    await dlg.waitFor({ state: 'hidden' });
  };
  const { id } = await req('POST', '/academias', { nome: 'Horizonte Centro' }, 201);
  const base = '/academias/' + id;
  const { aluno, assinatura } = await cadastrarAluno(ctx, base);
  const inicio = sql(
    "SELECT (date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') - interval '2 months' + interval '4 days')::date::text"
  );
  sql(
    `UPDATE assinaturas SET inicio='${inicio}', fim=('${inicio}'::date+interval '6 months')::date-1 WHERE id=${assinatura.id}`
  );
  for (const offset of [0, 1, 2]) {
    const competencia = sql(
      `SELECT to_char('${inicio}'::date+make_interval(months=>${offset}),'YYYY-MM')`
    );
    const parcela = await req(
      'POST',
      base + '/assinaturas/' + assinatura.id + '/mensalidades',
      { competencia },
      201
    );
    if (offset < 2)
      await req(
        'POST',
        base + '/mensalidades/' + parcela.id + '/pagamentos',
        { forma: 'pix' },
        201
      );
  }
  const bia = await req(
    'POST',
    base + '/alunos',
    {
      nome: 'Bianca Santos',
      dataNascimento: '1999-07-15',
      telefone: '48987651234',
      email: 'bianca@qa.example',
    },
    201
  );
  const plano = await req(
    'POST',
    base + '/planos',
    {
      nome: 'Força e mobilidade',
      valorCentavos: 17990,
      duracaoMeses: 12,
      condicoes: 'Acesso a todas as modalidades',
    },
    201
  );
  await page.goto(painel + '/plans/list/');
  await botao('Regras de matrícula').click();
  await dlg.getByLabel('Máximo de dias').fill('60');
  await dlg.getByLabel('Nº de pausas').fill('3');
  await ver('matriculas-regras');
  await dlg.getByRole('tab', { name: 'Alterações' }).click();
  await dlg.getByText('Outro aluno', { exact: true }).waitFor();
  await dlg.getByRole('tab', { name: 'Equipe' }).click();
  await dlg.getByText('Exigir motivo', { exact: true }).click();
  const config = await enviar('PUT', '/matriculas/regras', 'Salvar regras');
  assert.equal(config.maximoDias, 60);
  assert.equal(config.exigirMotivo, true);
  await page.goto(painel + '/aluno/list/');
  await botao('Gerenciar', page.getByRole('row').filter({ hasText: 'Ana Martins' })).click();
  await botao('Gerenciar matrícula', dlg).waitFor();
  await ver('matriculas-balcao');
  await page.setViewportSize({ width: 390, height: 844 });
  await botao('Gerenciar matrícula', dlg).click();
  await page.getByRole('menuitem', { name: 'Trocar plano', exact: true }).click();
  await dlg.getByRole('combobox', { name: /Novo plano/ }).waitFor();
  await botao('Cancelar', dlg).click();
  await botao('Fechar', dlg).click();
  await page.setViewportSize({ width: 1440, height: 960 });
  const abrir = async (nome) => {
    if (nome === 'Reativar') await botao(nome).click();
    else {
      await botao('Gerenciar matrícula').click();
      await page.getByRole('menuitem', { name: nome, exact: true }).click();
    }
    await dlg.getByLabel(/Motivo/).fill('Solicitação no balcão');
  };
  const ficha = (i) => page.goto(painel + '/aluno/' + i + '/?tab=financeiro');
  await ficha(aluno.id);
  await botao('Gerenciar matrícula').waitFor();
  await botao('Aluno').click();
  await page.getByRole('menuitem', { name: 'Editar cadastro' }).waitFor();
  await page.keyboard.press('Escape');
  await verTexto('Paga');
  await ver('matriculas');
  await botao('Receber').click();
  await page.getByRole('menuitem', { name: 'Baixa manual' }).click();
  await verTexto('Registrar baixa manual');
  await botao('Cancelar', dlg).click();
  await botao('Histórico de baixas').nth(1).click();
  await page.getByText(/pix · .*manual/).waitFor();
  await botao('Ocultar histórico de baixas').click();
  await botao('Gerar mensalidade').click();
  await dlg.getByText('Gerar mensalidade').waitFor();
  await botao('Cancelar', dlg).click();
  await botao('Gerenciar matrícula').press('Enter');
  await page.getByRole('menuitem', { name: 'Congelar' }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(
    () => {
      const menu = document.querySelector('[role="menu"]')?.getBoundingClientRect();
      return (
        menu &&
        menu.width > 320 &&
        menu.top >= 0 &&
        menu.bottom <= innerHeight &&
        menu.left >= 0 &&
        menu.right <= innerWidth
      );
    },
    null,
    { timeout: 4000 }
  );
  await ver('matriculas-menu');
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'hidden' });
  assert.ok(await botao('Gerenciar matrícula').evaluate((el) => el === document.activeElement));
  await botao('Gerenciar matrícula').click();
  await page.getByRole('menuitem', { name: 'Encerrar matrícula' }).click();
  await verTexto('Encerrar matrícula?');
  await botao('Cancelar', dlg).click();
  await abrir('Congelar');
  assert.ok(await botao('Revisar', dlg).isDisabled());
  const retorno = sql("SELECT ((now() AT TIME ZONE 'America/Sao_Paulo')::date + 14)::text");
  await preencherData(
    dlg,
    /Retorno do aluno/,
    sql("SELECT ((now() AT TIME ZONE 'America/Sao_Paulo')::date + 61)::text")
  );
  const [invalida] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/movimentos/previsao')),
    botao('Revisar', dlg).click(),
  ]);
  assert.equal(invalida.status(), 409);
  await dlg.getByRole('alert').waitFor();
  await preencherData(dlg, /Retorno do aluno/, retorno);
  const prev = await revisar();
  assert.equal(prev.fim, sql('SELECT (fim + 14)::text FROM assinaturas WHERE id=' + assinatura.id));
  await verTexto('Revisar alteração');
  await ver('matriculas-congelar');
  await confirmar();
  await verTexto('Congelada');
  await page.reload();
  await verTexto('Congelada');
  await abrir('Reativar');
  await revisar();
  await confirmar();
  await verTexto('Ativa');
  await page.setViewportSize({ width: 360, height: 800 });
  const abas = page.getByRole('tablist', { name: 'Seções do aluno' });
  await abas.getByRole('tab', { name: 'Matrícula', exact: true }).waitFor();
  assert.ok(
    await abas.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll('[role=tab]')].every((t) => t.scrollWidth <= t.clientWidth + 1)
    )
  );
  await abrir('Trancar');
  await revisar();
  await confirmar();
  await verTexto('Trancada');
  assert.equal(await botao('Gerar mensalidade').count(), 0);
  await ver('matriculas-trancada');
  await abrir('Reativar');
  await revisar();
  await confirmar();
  await abrir('Trocar plano');
  await dlg.getByRole('combobox', { name: /Novo plano/ }).click();
  await page
    .getByRole('option', { name: /Força e mobilidade/ })
    .first()
    .click();
  assert.equal((await revisar()).valorCentavos, 17990);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await confirmar();
  await verTexto('Plano substituído');
  const atu = (await req('GET', base + '/alunos/' + aluno.id + '/assinaturas')).items.find(
    (v) => v.ativa
  );
  assert.equal(atu.planoId, plano.id);
  await abrir('Transferir');
  await dlg.getByRole('combobox', { name: /Aluno de destino/ }).fill('Bianca');
  await page.getByRole('option', { name: /Bianca Santos/ }).click();
  await revisar();
  await botao('Voltar', dlg).click();
  assert.match(
    await dlg.getByRole('combobox', { name: /Aluno de destino/ }).inputValue(),
    /Bianca/
  );
  await revisar();
  await confirmar();
  await verTexto('Transferida');
  await botao(
    'Histórico',
    page.getByRole('article', { name: 'Matrícula Acompanhamento individual' })
  ).click();
  await dlg.getByText('Congelamento', { exact: true }).waitFor();
  await ver('matriculas-historico');
  await botao('Fechar', dlg).click();
  const outra = (await req('POST', '/academias', { nome: 'Horizonte Praia' }, 201)).id;
  const praia = '/academias/' + outra;
  const sul = await req(
    'POST',
    praia + '/alunos',
    {
      nome: 'Bianca Santos',
      dataNascimento: '1999-07-15',
      telefone: '48987651234',
      email: 'bianca@qa.example',
    },
    201
  );
  await req(
    'POST',
    praia + '/planos',
    { nome: 'Plano Praia', valorCentavos: 19000, duracaoMeses: 6, condicoes: '' },
    201
  );
  await ficha(bia.id);
  await abrir('Transferir');
  await botao('Outra unidade', dlg).click();
  await dlg.getByRole('combobox', { name: /Unidade de destino/ }).click();
  await page.getByRole('option', { name: 'Horizonte Praia' }).click();
  await dlg.getByRole('combobox', { name: /Plano de destino/ }).click();
  await page.getByRole('option', { name: 'Plano Praia' }).click();
  await revisar();
  await verTexto('Revisar alteração');
  await ver('matriculas-unidade');
  await confirmar();
  const recebida = (await req('GET', praia + '/alunos/' + sul.id + '/assinaturas')).items[0];
  assert.ok(recebida.ativa);
  assert.equal(recebida.valorCentavos, 17990);
  const nova = await req(
    'POST',
    base + '/alunos',
    {
      nome: 'Mariana Costa',
      dataNascimento: '1994-03-05',
      telefone: '48998765432',
      email: 'matricula@qa.example',
    },
    201
  );
  await ficha(nova.id);
  await botao('Nova matrícula').click();
  assert.ok(await botao('Criar matrícula', dlg).isDisabled());
  await dlg.getByRole('combobox', { name: /Plano/ }).fill('Força');
  await page.getByRole('option', { name: /Força e mobilidade/ }).click();
  await ver('matriculas-nova');
  const [criacao] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname.replace(/\/$/, '').endsWith('/assinaturas')
    ),
    botao('Criar matrícula', dlg).click(),
  ]);
  assert.equal(criacao.status(), 201);
  await botao('Gerenciar matrícula').waitFor();
  assert.equal((await req('GET', base + '/alunos/' + nova.id + '/mensalidades')).total, 0);
  await ver('matriculas-sem-cobranca');
  console.log(
    'Regras, trancamento, retorno, congelamento, troca, histórico e duas transferências verificados no Chromium.'
  );
});
