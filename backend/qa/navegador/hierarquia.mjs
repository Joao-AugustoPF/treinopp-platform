import assert from 'node:assert/strict';
import { comPainel, cadastrarAluno } from './contexto.mjs';

await comPainel(async (ctx) => {
  const { page, req, painel, ver } = ctx;
  const { id } = await req('POST', '/academias', { nome: 'Horizonte Centro' }, 201);
  const base = '/academias/' + id;
  const { aluno } = await cadastrarAluno(ctx, base);
  const treinador = await req(
    'POST',
    base + '/treinadores',
    {
      nome: 'Rafael Nunes',
      email: 'rafael@qa.example',
      telefone: '11900001056',
      especialidades: ['Musculação', 'Treino funcional'],
    },
    201
  );
  await req(
    'POST',
    base + '/treinadores',
    { nome: 'Mariana Lopes', email: 'mariana@qa.example' },
    201
  );
  const exercicio = await req('POST', base + '/exercicios', { nome: 'Remada com halteres' }, 201);
  for (const [nome, tipo, frequenciaSemanal] of [
    ['Força e mobilidade', 'Força', 3],
    ['Adaptação ao treino funcional', 'Funcional', 2],
    ['Resistência muscular', 'Resistência', 4],
  ]) {
    await req(
      'POST',
      base + '/modelos-treino',
      {
        nome,
        tipo,
        frequenciaSemanal,
        orientacoes: '',
        exercicios: [{ exercicioId: exercicio.id, series: 3, repeticoes: 8, pesoGramas: 0 }],
      },
      201
    );
  }
  const postagem = 'As inscrições para a aula de sábado estão abertas.';
  await req('PATCH', base + '/perfil', { nome: 'Camila Rocha' }, 200);
  await req(
    'POST',
    base + '/comunidade/publicacoes',
    { conteudo: postagem, notificar: false },
    201
  );
  const ir = async (rota, sinal) => {
    await page.goto(painel + rota);
    await page
      .getByText(sinal, { exact: true })
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: 10000 });
  };
  const botao = (name) => page.getByRole('button', { name, exact: true });
  const item = (name) => page.getByRole('menuitem', { name, exact: true });
  async function cancelarPeloMenu(nome, acao, titulo, fechar) {
    await botao(nome).click();
    await item(acao).click();
    const dialogo = page.getByRole('dialog', { name: titulo, exact: true });
    await dialogo.waitFor();
    if (fechar) await dialogo.getByRole('button', { name: fechar, exact: true }).click();
    else await page.keyboard.press('Escape');
    await dialogo.waitFor({ state: 'detached' });
  }
  await ir('/treino/list/', 'Força e mobilidade');
  await ver('modelos');
  const opcoes = 'Opções de Resistência muscular';
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await botao('Arquivar').count(), 0);
    assert.equal(await botao('Atribuir').count(), 3);
    await page.mouse.move(1, 1);
    await botao(opcoes).focus();
    await page.keyboard.press('Enter');
    const foco = page.locator(':focus');
    await item('Ver modelo').and(foco).waitFor({ timeout: 5000 });
    await page.keyboard.press('ArrowDown');
    await item('Editar').and(foco).waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.getByRole('menu', { includeHidden: true }).waitFor({ state: 'detached' });
    await botao(opcoes).and(foco).waitFor();
    await cancelarPeloMenu(opcoes, 'Arquivar', 'Arquivar modelo', 'Fechar');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await botao(opcoes).click();
  await item('Arquivar').waitFor();
  await ver('opcoes-modelo');
  await page.keyboard.press('Escape');
  await botao('Atribuir').first().click();
  await page.getByRole('dialog', { name: /Atribuir Resistência muscular/ }).waitFor();
  await botao('Cancelar').click();
  await ir('/treinador/list/', 'Rafael Nunes');
  await ver('treinadores');
  await cancelarPeloMenu('Opções de Rafael Nunes', 'Inativar', 'Inativar treinador', 'Cancelar');
  await ir('/treinador/' + treinador.id + '/', 'Ver agenda');
  await ver('perfil-treinador');
  await page.getByRole('link', { name: 'Avaliações', exact: true }).click();
  await page.getByRole('combobox', { name: 'Buscar aluno pelo nome' }).click();
  await page.getByRole('option', { name: /Ana Martins/ }).click();
  await botao('Nova avaliação').waitFor();
  await ver('avaliacoes');
  await ir('/treinador/' + treinador.id + '/agenda/', 'Disponibilidade');
  await botao('Disponibilidade').click();
  await botao('Adicionar período').click();
  await ver('disponibilidade');
  await botao('Remover período 1').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar', exact: true }).click();
  async function verificarIndicadores(nome, rotulo) {
    const regiao = page.getByRole('region', { name: rotulo, exact: true });
    await regiao.waitFor();
    for (const width of [360, 390, 820, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForFunction(
        (titulo) => {
          const grupo = document.querySelector('[aria-label="' + titulo + '"]');
          return (
            grupo &&
            grupo.scrollWidth <= grupo.clientWidth + 1 &&
            [...grupo.querySelectorAll('svg')].every(
              (el) => el.getBoundingClientRect().right <= grupo.getBoundingClientRect().right + 1
            )
          );
        },
        rotulo,
        { timeout: 3500 }
      );
    }
    await ver(nome, undefined, async ({ width }) => {
      if (nome !== 'alunos') return;
      await page
        .locator('[role="gridcell"][data-field="financeiro"]')
        .waitFor({ state: width === 1440 ? 'visible' : 'hidden' });
      // A animação da barra lateral ainda altera a largura disponível para a tabela.
      await page.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a instanceof CSSTransition)
            .map((a) => a.finished)
        );
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      });
      await page.waitForFunction(
        () => {
          const grid = document.querySelector('[role="grid"]');
          const acao = grid?.querySelector('[data-field="actions"][role="gridcell"] button');
          if (!grid || !acao) return false;
          const limite = grid.getBoundingClientRect();
          const pos = acao.getBoundingClientRect();
          const alvo = document.elementFromPoint(pos.x + pos.width / 2, pos.y + pos.height / 2);
          return (
            pos.width > 0 &&
            pos.left >= limite.left - 1 &&
            pos.right <= limite.right + 1 &&
            acao.contains(alvo)
          );
        },
        null,
        { timeout: 5000 }
      );
    });
  }
  await ir('/aluno/list/', 'Novo Aluno');
  await page.getByRole('row').filter({ hasText: 'Ana Martins' }).waitFor();
  await verificarIndicadores('alunos', 'Indicadores de alunos');
  await page.setViewportSize({ width: 360, height: 850 });
  const linha = page.getByRole('row').filter({ hasText: 'Ana Martins' });
  const gerenciar = linha.getByRole('button', { name: 'Gerenciar matrícula', exact: true });
  await gerenciar.waitFor();
  await linha.getByText('Ativo', { exact: true }).waitFor();
  await gerenciar.scrollIntoViewIfNeeded();
  assert.ok(
    await gerenciar.evaluate(
      (el) => el.getBoundingClientRect().right <= innerWidth && el.getBoundingClientRect().left >= 0
    )
  );
  await gerenciar.click();
  const matricula = page.getByRole('dialog', { name: /Ana Martins/ });
  await matricula.getByRole('button', { name: 'Gerenciar matrícula', exact: true }).waitFor();
  await matricula.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.setViewportSize({ width: 1440, height: 960 });
  await ir('/aluno/' + aluno.id + '/', 'Editar');
  await ver('perfil-aluno');
  await cancelarPeloMenu('Opções do aluno', 'Inativar aluno', 'Inativar aluno', 'Cancelar');
  await ir('/acompanhamento/?alunoId=' + aluno.id, 'Salvar nota');
  await ver('acompanhamento');
  await ir('/comunidade/', postagem);
  await ver('comunidade');
  await cancelarPeloMenu(
    'Opções da publicação de Camila Rocha',
    'Excluir',
    'Excluir publicação?',
    'Voltar'
  );
  await ir('/notificacao/list/', 'Novo comunicado');
  await verificarIndicadores('avisos', 'Indicadores de avisos');
  assert.equal(await botao('Limpar caixa').count(), 0);
  await req(
    'POST',
    base + '/notificacoes',
    { titulo: 'Novos horários de sábado', mensagem: 'Confira a agenda.', tipo: 'info' },
    201,
    { 'Idempotency-Key': 'avisos-fluxo' }
  );
  await page.reload();
  await botao('Limpar caixa').waitFor();
  await ver('avisos-recebidos');
  await botao('Limpar caixa').click();
  await page
    .getByRole('dialog', { name: 'Limpar toda a caixa?' })
    .getByRole('button', { name: 'Voltar' })
    .click();
  await ir('/plans/list/', 'Acompanhamento individual');
  await ver('planos');
  await botao('Arquivar Acompanhamento individual').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar', exact: true }).click();
  await ir('/', 'Atalhos');
  await ver('painel');
  await page.getByRole('link', { name: 'Aulas', exact: true }).last().click();
  await page.waitForURL('**/aula/list/');
  assert.equal((await req('GET', base + '/comunidade/publicacoes')).total, 1);
  assert.equal((await req('GET', base + '/modelos-treino')).total, 3);
});
