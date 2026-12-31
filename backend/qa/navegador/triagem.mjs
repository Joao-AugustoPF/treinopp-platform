import assert from 'node:assert/strict';
import { comPainel, cadastrarAluno } from './contexto.mjs';

await comPainel(async (ctx) => {
  const { api, req, page, painel, ver, sql } = ctx;
  const { id } = await req('POST', '/academias', { nome: 'Estúdio Horizonte' }, 201);
  const base = '/academias/' + id;
  const { aluno } = await cadastrarAluno(ctx, base);
  const rota = base + '/alunos/' + aluno.id;
  await req('PUT', base + '/ia/configuracao', {
    provedor: 'openai',
    respostasHabilitadas: false,
    treinosHabilitados: true,
  });
  const botao = (name, area = page) => area.getByRole('button', { name, exact: true });
  const clicar = async (...rotulos) => {
    for (const r of rotulos) await botao(r).click();
  };
  const dialog = page.getByRole('dialog').last();
  const selecionar = async () => {
    await botao('Ana Martins · cadastro #' + aluno.id).click();
  };
  await page.goto(painel + '/inteligencia/');
  await page.getByRole('link', { name: /Triagem de treino/ }).click();
  await selecionar();
  await botao('No balcão').waitFor();
  await ver('canais');
  await clicar('WhatsApp');
  await dialog.getByRole('link', { name: 'Abrir atendimento' }).waitFor();
  await botao('Fechar', dialog).click();
  await clicar('No balcão', 'Autorizo', 'Pausar', 'Continuar ficha');
  await botao('Força').waitFor();
  await clicar('Pausar', 'Cancelar triagem', 'Descartar respostas');
  await page.getByLabel(/Perguntas extras com IA/).check();
  api.ia.enfileirar('openai', JSON.stringify(['apoio', 'barreira']));
  await clicar('Gerar link');
  const url = await dialog.getByLabel('Link individual').inputValue();
  assert.ok(url.startsWith(painel + '/triagem/#'));
  await botao('Fechar', dialog).click();
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.goto(url);
  await botao('Autorizo').waitFor();
  assert.equal(new URL(page.url()).hash, '');
  await clicar('Autorizo', 'Bem-estar', 'Iniciante', 'Estou voltando');
  await botao('Mais de 6 meses').waitFor();
  await ver('pergunta');
  await clicar('Mais de 6 meses', '3 dias', '45 minutos');
  await botao('Aprender os movimentos').waitFor();
  await ver('pergunta-ia');
  await clicar('Aprender os movimentos', 'Falta de tempo', 'Não', 'Sim');
  await botao('Feminino').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const area = (id, lado) =>
    page.locator('g[data-area="' + id + '"][data-lado="' + lado + '"] path').first();
  await area('chest', 'direito').click();
  await ver('masculino', page.getByRole('img', { name: /Corpo masculino/ }));
  await clicar('Feminino');
  const mapa = page.getByRole('group', { name: /^Mapa corporal\./ });
  const joelho = area('knees', 'esquerdo');
  const normal = await joelho.boundingBox();
  await clicar('Ampliar mapa');
  const ampliado = await joelho.boundingBox();
  assert.ok(ampliado.width > normal.width * 1.9);
  await mapa.press('ArrowDown');
  assert.ok((await joelho.boundingBox()).y < ampliado.y - 40);
  await clicar('Reduzir mapa');
  assert.ok(await botao('Reduzir mapa').isDisabled());
  await page.setViewportSize({ width: 390, height: 844 });
  await mapa.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await clicar('Ampliar mapa', 'Ampliar mapa');
  const caixa = await mapa.boundingBox();
  const x = caixa.x + caixa.width / 2;
  const y = caixa.y + caixa.height / 2;
  const antes = await joelho.boundingBox();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 140, { steps: 8 });
  await page.mouse.up();
  assert.ok((await joelho.boundingBox()).y < antes.y - 110);
  assert.equal(await page.getByRole('combobox', { name: 'Região' }).innerText(), 'Peitoral');
  await joelho.click();
  assert.equal(await page.getByRole('combobox', { name: 'Região' }).innerText(), 'Joelho');
  assert.equal(await page.getByRole('combobox', { name: 'Lado' }).innerText(), 'Esquerdo');
  await ver('zoom-joelho', mapa, async () => {
    if (await botao('Restaurar zoom').isDisabled()) {
      await clicar('Ampliar mapa', 'Ampliar mapa');
      for (let i = 0; i < 3; i++) await mapa.press('ArrowDown');
    }
    await page.getByText('300%', { exact: true }).waitFor();
  });
  await clicar('Restaurar zoom');
  assert.ok(await botao('Restaurar zoom').isDisabled());
  await ver('feminino', page.getByRole('img', { name: /Corpo feminino/ }));
  await clicar('Continuar', 'Dor', 'Moderada', 'Durante o treino');
  await page.getByText('É aqui que dói?').waitFor();
  await page.getByText('Joelho · Esquerdo').waitFor();
  await ver('confirmar');
  await clicar('Corrigir marcação', 'Costas');
  await area('lower-back', 'direito').click();
  await clicar('Continuar', 'Rigidez', 'Leve', 'Em repouso', 'Sim, confirmar', 'Sim, marcar outra');
  await clicar('Geral');
  await area('knees', 'esquerdo').click();
  await clicar(
    'Continuar',
    'Dor',
    'Moderada',
    'Durante o treino',
    'Sim, confirmar',
    'Não, continuar',
    'Não'
  );
  await page.getByText('Ficha recebida', { exact: true }).waitFor();
  await page.goto(url);
  await page.getByText(/Link inválido/).waitFor();
  await page.context().addCookies(cookies);
  await page.goto(painel + '/treino/list/?triagem=1');
  await selecionar();
  await page.getByText('Mapa corporal', { exact: true }).waitFor();
  await ver('resumo', page.getByText('Mapa corporal', { exact: true }));
  await page.getByRole('button', { name: /Joelho · Esquerdo/ }).click();
  assert.equal(
    await page.getByRole('button', { name: /Joelho · Esquerdo/ }).getAttribute('aria-pressed'),
    'true'
  );
  await page.getByRole('button', { name: /Joelho · Esquerdo/ }).click();
  await clicar('Sugerir com IA');
  assert.ok(await botao('Gerar sugestão').isDisabled());
  await dialog.getByLabel('Revisei os cuidados com o aluno').check();
  assert.ok(await botao('Gerar sugestão').isDisabled());
  await clicar('Selecionar do catálogo');
  await dialog.getByText('Agachamento goblet com halter', { exact: true }).first().waitFor();
  const exercicioId = Number(
    sql(
      'SELECT id FROM exercicios WHERE academia_id=' +
        id +
        " AND nome='Agachamento goblet com halter' ORDER BY id LIMIT 1"
    )
  );
  assert.ok(exercicioId > 0);
  await botao('Adicionar', dialog).first().click();
  api.ia.enfileirar(
    'openai',
    JSON.stringify({
      nome: 'Treino revisável',
      tipo: 'Geral',
      frequenciaSemanal: 3,
      orientacoes: '',
      exercicios: [
        { exercicioId, series: 2, repeticoes: 10, descansoSegundos: 60, orientacoes: '' },
      ],
    })
  );
  await clicar('Gerar sugestão');
  await page.getByText('Prévia editável').waitFor();
  assert.equal((await req('GET', rota + '/treinos')).total, 0);
  await clicar('Aplicar ao formulário', 'Confirmar aplicação');
  await dialog.getByLabel('Nome', { exact: true }).fill('Treino individual revisado');
  await clicar('Aprovar e salvar treino');
  await page.getByText('Treino individual revisado', { exact: true }).waitFor();
  assert.equal((await req('GET', rota + '/treinos')).total, 1);
  assert.equal((await req('GET', base + '/modelos-treino')).total, 0);
  await ver('treino', page.getByText('Treino individual revisado', { exact: true }));
  await page.goto(painel + '/aluno/' + aluno.id + '/');
  await page.getByRole('tab', { name: 'Triagem', exact: true }).click();
  await page.getByText('Mapa corporal', { exact: true }).waitFor();
  await ver('perfil', page.getByText('Mapa corporal', { exact: true }));
  console.log(
    'Triagem presencial, ficha sem sessão, mapa, correção, revisão de IA e prescrição validados.'
  );
});
