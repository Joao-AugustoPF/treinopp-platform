import assert from 'node:assert/strict';
import { comPainel, cadastrarAluno } from './contexto.mjs';

await comPainel(async (ctx) => {
  const { page, req, ver, api, painel, sessao, sql } = ctx;
  const botao = (name, area = page) => area.getByRole('button', { name, exact: true });
  const aba = async (name) => {
    await page.getByRole('tab', { name, exact: true }).click();
    await page.getByRole('tabpanel', { name, exact: true }).waitFor();
  };
  const clicar = async (method, rota, botaoAlvo, status = 200) => {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === method &&
          new URL(r.url()).pathname.replace(/\/$/, '').endsWith(rota)
      ),
      botaoAlvo.click(),
    ]);
    assert.equal(res.status(), status, method + ' ' + rota);
    return status === 204 ? null : res.json();
  };
  const escolher = async (name, opcao) => {
    await page.getByRole('combobox', { name }).click();
    await page.getByRole('option', { name: opcao }).first().click();
  };
  const { id } = await req('POST', '/academias', { nome: 'Academia Horizonte' }, 201);
  const base = '/academias/' + id;
  const { aluno } = await cadastrarAluno(ctx, base);
  const ficha = base + '/alunos/' + aluno.id;
  const exercicio = await req('POST', base + '/exercicios', { nome: 'Remada do modelo QA' }, 201);
  await req(
    'POST',
    base + '/modelos-treino',
    {
      nome: 'Força e mobilidade',
      tipo: 'Força',
      frequenciaSemanal: 3,
      orientacoes: '',
      exercicios: [{ exercicioId: exercicio.id, series: 3, repeticoes: 8, pesoGramas: 0 }],
    },
    201
  );
  const outro = await req(
    'POST',
    base + '/alunos',
    {
      nome: 'Luana Monteiro',
      email: 'luana@central.example',
      telefone: '11989898989',
      dataNascimento: '1996-01-04',
    },
    201
  );
  const convite = await req('POST', base + '/alunos/' + outro.id + '/convites', {}, 201);
  await api.requestWithStatus('prof-central', 'POST', '/convites/aceitar', convite, 204);
  const prof = (await api.requestWithStatus('prof-central', 'GET', '/me')).body;
  const treinador = await req(
    'POST',
    base + '/treinadores',
    { nome: 'Luana Monteiro', email: 'luana.treinadora@example.org', usuarioId: prof.id },
    201
  );
  await req(
    'POST',
    base + '/treinadores',
    { nome: 'Marina Lopes', email: 'marina.central@example.org' },
    201
  );
  sql('UPDATE alunos SET treinador_id=' + treinador.id + ' WHERE id=' + aluno.id);
  await req(
    'POST',
    ficha + '/acompanhamento',
    { texto: 'Revisar a ficha', retornoEm: '2023-01-01', chave: 'qa-central' },
    201
  );
  for (const [data, valor] of [
    ['2025-01-10T12:00:00Z', 70],
    ['2025-02-10T12:00:00Z', 72.5],
  ]) {
    await api.requestWithStatus(
      'prof-central',
      'POST',
      ficha + '/avaliacoes-fisicas',
      { data, metricas: [{ tipo: 'weight', valor, unidade: 'kg' }], observacoes: 'Ensaio' },
      201
    );
  }
  await page.goto(painel + '/');
  await page.getByRole('link', { name: 'Central de gestão', exact: true }).first().click();
  const ana = page.getByRole('article', { name: 'Ana Martins' });
  await ana.waitFor();
  await ana.getByText('Sem treino', { exact: true }).waitFor();
  await botao('Atribuir treino', ana).click();
  const atribuir = page.getByRole('dialog', { name: 'Treino de Ana Martins' });
  await atribuir.getByText('Força e mobilidade').click();
  const treino = await clicar('POST', '/treinos', botao('Atribuir treino', atribuir), 201);
  await ana.getByText('0/3 séries').waitFor();
  assert.equal(
    await ana.getByRole('link', { name: 'Força e mobilidade' }).getAttribute('href'),
    '/treino/' + treino.id + '/'
  );
  await ver('central-carteira');
  const conviteAna = await req('POST', ficha + '/convites', {}, 201);
  await api.requestWithStatus('ana-central', 'POST', '/convites/aceitar', conviteAna, 204);
  const rotaTreino = base + '/treinos/' + treino.id;
  for (let serie = 1; serie <= 3; serie++) {
    await api.requestWithStatus(
      'ana-central',
      'POST',
      rotaTreino + '/series',
      { exercicioId: exercicio.id, serie, repeticoes: 8, pesoGramas: 0 },
      201
    );
  }
  await api.requestWithStatus('ana-central', 'POST', rotaTreino + '/conclusao', undefined, 204);
  await page.getByRole('button', { name: /Sem treino ativo/ }).click();
  await ana.getByText('Treino concluído', { exact: true }).waitFor();
  await ver('central-treino-concluido', undefined, async ({ width, height }) => {
    const secoes =
      width < 600
        ? page.getByRole('combobox', { name: 'Seção' })
        : page.getByRole('tablist', { name: 'Seções da central' });
    await secoes.waitFor();
    const acao = await botao('Atribuir próximo treino', ana).boundingBox();
    assert.ok(acao && acao.x >= 0 && acao.x + acao.width <= width);
    assert.ok(acao.y >= 0 && acao.y + acao.height <= height);
  });
  await botao('Atribuir próximo treino', ana).click();
  await atribuir.getByText('Força e mobilidade').click();
  const proximo = await clicar('POST', '/treinos', botao('Atribuir treino', atribuir), 201);
  await ana.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: /Todos \d/ }).click();
  await ana.locator('a[href="/treino/' + proximo.id + '/"]').waitFor();
  await ana.getByText('0/3 séries').waitFor();
  assert.equal(await ana.getByText('Treino concluído').count(), 0);
  await page.getByRole('button', { name: /Retornos 1/ }).click();
  await page.getByRole('article', { name: 'Luana Monteiro' }).waitFor({ state: 'hidden' });
  await page.getByRole('searchbox', { name: 'Buscar aluno' }).fill('Inexistente');
  await page.getByText('Nenhum aluno encontrado', { exact: true }).waitFor();
  await botao('Limpar filtros').click();
  const opcoesAna = botao('Opções de Ana Martins', ana);
  await opcoesAna.click();
  await page.getByRole('menuitem', { name: 'Triagem', exact: true }).click();
  await botao('No balcão').waitFor();
  await botao('Fechar triagem').click();
  await opcoesAna.click();
  await page.getByRole('menuitem', { name: 'Evolução', exact: true }).click();
  await botao('Comparar').first().click();
  await botao('Comparar').first().click();
  await page.getByText(/Variação.*2,5 kg/).waitFor();
  await ver('central-comparacao', page.getByText('Comparação', { exact: true }));
  await aba('Relatórios');
  await page.getByText('Faturamento líquido de estornos').waitFor();
  await ver('central-relatorios');
  await req('POST', '/academias', { nome: 'Unidade Norte' }, 201);
  await aba('Redes');
  await botao('Nova rede').click();
  const dialog = page.getByRole('dialog').last();
  await dialog.getByLabel(/Nome da rede/).fill('Rede Horizonte');
  await dialog.getByRole('checkbox', { name: 'Unidade Norte' }).check();
  const rede = await clicar('POST', '/central/redes', botao('Salvar rede'), 201);
  const tabela = page.getByRole('table', { name: 'Indicadores por unidade' });
  await tabela.getByText('Unidade Norte').waitFor();
  await ver('central-rede');
  await botao('Editar rede').click();
  await dialog.getByLabel(/Nome da rede/).fill('Rede atualizada');
  await clicar('PUT', '/central/redes/' + rede.id, botao('Salvar rede'));
  await page.getByText('Rede atualizada', { exact: true }).first().waitFor();
  await botao('Excluir rede').click();
  await clicar('DELETE', '/central/redes/' + rede.id, botao('Excluir', dialog), 204);
  await page.getByText('Nenhuma rede cadastrada').waitFor();
  await aba('Auditoria');
  await page
    .getByText('Central · Redes #' + rede.id)
    .first()
    .waitFor();
  await ver('central-auditoria');
  await page
    .getByRole('button', { name: /Filtrar por/ })
    .first()
    .click();
  await page
    .getByText('Central · Redes #' + rede.id)
    .first()
    .waitFor();
  await aba('Agenda');
  await page.getByText(/Nenhuma aula futura/).waitFor();
  await botao('Nova aula').click();
  const aula = page.getByRole('dialog', { name: 'Nova Aula' });
  await aula.getByLabel(/^Nome/).fill('Funcional online');
  await aula.getByRole('combobox', { name: /Treinador/ }).click();
  await page
    .getByRole('option', { name: /Luana Monteiro/ })
    .first()
    .click();
  await aula.getByRole('combobox', { name: /^Local/ }).fill('Sala 1');
  await page.getByRole('option', { name: /Cadastrar.*Sala 1/ }).click();
  await aula.getByText('Cadastrando local…').waitFor({ state: 'hidden' });
  await aula.getByLabel(/^Capacidade/).fill('1');
  await aula.getByRole('checkbox', { name: 'Repetir semanalmente' }).check();
  await aula.getByLabel('Quantidade de aulas').fill('3');
  await ver('central-recorrencia');
  const local = aula.getByRole('combobox', { name: /^Local/ });
  await local.fill('   ');
  await botao('Criar', aula).click();
  await aula.getByText('Selecione ou digite o local da aula.').waitFor();
  assert.equal(await local.getAttribute('aria-invalid'), 'true');
  await aula.locator('input[name="local"]:focus').waitFor();
  assert.ok(await local.getAttribute('aria-describedby'));
  await ver('aula-local-obrigatorio', local);
  await local.fill('Sala');
  await page.getByRole('option', { name: 'Sala 1', exact: true }).click();
  assert.equal(await local.getAttribute('aria-invalid'), 'false');
  const serie = await clicar('POST', '/aulas/series', botao('Criar', aula), 201);
  assert.equal(serie.aulas.length, 3);
  const rota = base + '/aulas/' + serie.aulas[0];
  await req('POST', rota + '/reservas', { alunoId: aluno.id }, 201);
  await botao('Gerenciar aula').first().click();
  const campoFila = dialog.getByRole('combobox', { name: 'Selecionar aluno para a fila' });
  await campoFila.click();
  await page
    .getByRole('option', { name: /Luana Monteiro/ })
    .first()
    .click();
  await clicar('POST', rota + '/espera', botao('Adicionar à fila'), 201);
  await page.getByText('1º · Luana Monteiro').waitFor();
  await ver('central-fila');
  await botao('Remover da fila', dialog).click();
  await botao('Cancelar', page.getByRole('dialog', { name: 'Remover da fila?' })).click();
  assert.equal((await req('GET', rota + '/espera')).total, 1);
  await botao('Cancelar reserva', dialog).first().click();
  await botao('Confirmar', dialog).click();
  await page.getByText('Fila vazia.').waitFor();
  assert.equal((await req('GET', rota)).vagas, 0);
  assert.equal((await req('GET', rota + '/espera')).total, 0);
  await botao('Cancelar próximas da série').click();
  await clicar(
    'DELETE',
    '/series-aulas/' + serie.id + '/proximas',
    botao('Confirmar cancelamento'),
    204
  );
  await botao('Fechar', dialog).click();
  await aba('Loja');
  await botao('Novo produto').click();
  await page.getByLabel('Nome do produto').fill('Garrafa');
  await page.getByLabel('Preço de venda').fill('25,00');
  const produto = await clicar('POST', '/produtos', botao('Salvar produto'), 201);
  await botao('Movimentações').first().click();
  await page.getByLabel('Quantidade', { exact: true }).fill('3');
  await page.getByLabel('Motivo do ajuste').fill('Entrada de ensaio');
  await clicar(
    'POST',
    '/produtos/' + produto.id + '/movimentacoes',
    botao('Registrar ajuste'),
    201
  );
  await page
    .getByText(/Saldo 3/)
    .first()
    .waitFor();
  await ver('central-loja');
  await escolher('Produto da venda', /Garrafa/);
  await page.getByLabel('Quantidade da venda').fill('2');
  await escolher(/^Vendedor/, /Vendedor #|Administrador/);
  await escolher(/^Treinador/, /Marina Lopes/);
  const venda = await clicar('POST', '/vendas', botao('Registrar venda'), 201);
  await page
    .getByText(/Saldo 1/)
    .first()
    .waitFor();
  await aba('Comissões');
  const porcentagem = page.getByLabel('Vendedor (%)');
  await page.locator('input[value="0,00"]').first().waitFor();
  await porcentagem.fill('10');
  await page.getByLabel('Treinador (%)').fill('5');
  await clicar('PUT', '/comissoes/configuracao', botao('Salvar percentuais'));
  await escolher('Origem', /Venda de produto/);
  await escolher('Recebimento', /Venda #/);
  const comissoes = await clicar('POST', '/comissoes', botao('Atribuir comissão'));
  assert.equal(comissoes.ids.length, 2);
  await botao('Marcar acerto interno').first().click();
  await clicar('POST', '/acerto', botao('Confirmar', dialog));
  await page
    .getByText(/acertada/i)
    .first()
    .waitFor();
  await ver('central-comissoes');
  await aba('Relatórios');
  await page
    .getByText(/R\$\s*50,00/)
    .first()
    .waitFor();
  await aba('Loja');
  await botao('Estornar venda').click();
  await dialog.getByLabel('Motivo do estorno').fill('Cancelamento de ensaio');
  await clicar('POST', '/vendas/' + venda.id + '/estorno', botao('Confirmar', dialog));
  await page
    .getByText(/Saldo 3/)
    .first()
    .waitFor();
  const conta = 'personal-central';
  await api.requestWithStatus(
    conta,
    'POST',
    '/academias',
    {
      nome: 'Estúdio presencial e online',
      tipo: 'personal',
      emailProfissional: 'profissional@example.org',
    },
    201
  );
  await page.context().addCookies([sessao(conta)]);
  await page.goto(painel + '/central/');
  await page.getByRole('heading', { name: 'Central do personal' }).waitFor();
  await page.getByText('Nenhum aluno cadastrado').waitFor();
  assert.equal(await page.getByRole('tab', { name: 'Redes' }).count(), 0);
  await ver('central-personal');
  await page.setViewportSize({ width: 360, height: 800 });
  await escolher('Seção', /^Agenda$/);
  await botao('Nova aula').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.goto(painel + '/central/?aba=rede');
  await page.getByText('Esta seção não está disponível para o seu perfil.').waitFor();
  console.log(
    'Central no Chromium, carteira, triagem, histórico, rede, fila, venda, comissões e estorno verificados.'
  );
});
