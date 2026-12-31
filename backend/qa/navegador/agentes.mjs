import assert from 'node:assert/strict';
import { comPainel, cadastrarAluno } from './contexto.mjs';

process.env.TREINOPP_QA_FILA = '1';
await comPainel(async (ctx) => {
  const { req, api, painel, page, ver } = ctx;
  const academia = await req('POST', '/academias', { nome: 'Estúdio Horizonte' }, 201);
  const base = '/academias/' + academia.id;
  await cadastrarAluno(ctx, base);
  const config = {
    provedor: 'openai',
    respostasHabilitadas: false,
    treinosHabilitados: false,
    chat: true,
    aoAbrir: false,
    tom: 'acolhedor',
    instrucoes: 'Converse em português brasileiro.',
  };
  await req('PUT', base + '/ia/assistente', config);
  const abrir = () => page.goto(painel + '/inteligencia/');
  const botao = (name, area = page) => area.getByRole('button', { name, exact: true });
  const modal = page.getByRole('dialog');
  const quadro = () => req('GET', base + '/ia/mesa');
  const coluna = (name) => page.getByRole('region', { name, exact: true });
  const item = (fase, nome) => coluna(fase).getByRole('button', { name: new RegExp(nome) });
  const fechar = async () => modal.waitFor({ state: 'hidden' });
  await abrir();
  await botao('Novo agente').waitFor();
  await page.setViewportSize({ width: 320, height: 750 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await ver('inicio');
  await botao('Apresentar os planos').click();
  assert.equal(await modal.getByLabel(/Título da tarefa/).inputValue(), 'Apresentar os planos');
  await botao('Cancelar', modal).click();
  await fechar();
  assert.equal((await quadro()).tarefas.length, 0);
  await botao('Novo agente').click();
  await modal.getByLabel(/Nome do agente/).fill('Consultor de planos');
  const estilo =
    'Converta os preços em uma explicação curta. Sugira uma visita como próximo passo.';
  await modal.getByLabel(/Como o agente deve trabalhar/).fill(estilo);
  const conhecimento = 'Organizamos a primeira visita após a aula de apresentação.';
  await modal.getByLabel('Meu conhecimento').fill(conhecimento);
  await botao('Planos ativos', modal).click();
  await botao('Para personal', modal).click();
  await ver('criar-agente');
  await botao('Salvar agente').click();
  await fechar();
  await abrir();
  await botao('Nova tarefa com Consultor de planos').click();
  const nome = 'Convite para aula experimental';
  await modal.getByLabel(/Título da tarefa/).fill(nome);
  await modal
    .getByLabel(/O que você precisa/)
    .fill('Prepare um convite para visitar a academia explicando o plano de seis meses.');
  await ver('criar-tarefa');
  await botao('Salvar').click();
  await fechar();
  assert.equal(api.ia.chamadas.openai, 0);
  const cartao = item('A fazer', nome);
  assert.ok(!(await cartao.innerText()).includes('Prepare um convite'));
  await cartao.dragTo(coluna('Em execução'));
  await modal
    .getByText('Prepare um convite para visitar a academia explicando o plano de seis meses.', {
      exact: true,
    })
    .waitFor();
  const texto =
    'Que tal conhecer nosso espaço? O plano de seis meses inclui acompanhamento individual por R$ 119,90.';
  api.ia.enfileirar('openai', texto);
  await botao('Executar tarefa', modal).click();
  await fechar();
  await page.goto(painel + '/atendimento/');
  const fim = Date.now() + 15000;
  while ((await quadro()).tarefas[0].estado !== 'revisar' && Date.now() < fim)
    await new Promise((r) => setTimeout(r, 250));
  assert.equal(api.ia.chamadas.openai, 1);
  assert.ok(api.ia.entradas.at(-1).includes(estilo));
  assert.ok(api.ia.entradas.at(-1).includes(conhecimento));
  assert.ok(api.ia.entradas.at(-1).includes('equipamentos'));
  assert.ok(api.ia.entradas.at(-1).includes('Acompanhamento individual'));
  await abrir();
  await item('Para revisar', nome).click();
  const rascunho = modal.getByLabel(/Revisar texto/);
  assert.equal(await rascunho.inputValue(), texto);
  await modal.getByLabel(/Pedir ajuste/).fill('Termine com uma pergunta.');
  const ajustado = 'O plano de seis meses custa R$ 119,90. Quer agendar uma aula experimental?';
  api.ia.enfileirar('openai', ajustado);
  await botao('Enviar ajuste', modal).click();
  await fechar();
  await item('Para revisar', nome).click();
  assert.equal(await rascunho.inputValue(), ajustado);
  await modal.getByText('Versões anteriores').click();
  await modal.getByText(texto, { exact: true }).waitFor();
  await ver('revisao');
  const revisado = 'Olá! ' + ajustado;
  await rascunho.fill(revisado);
  await botao('Concluir revisão').click();
  await fechar();
  await item('Concluídas', nome).click();
  await botao('Repassar').click();
  assert.ok((await modal.getByLabel(/O que você precisa/).inputValue()).includes(revisado));
  assert.ok(!(await modal.getByRole('combobox').innerText()).includes('Consultor'));
  await ver('repassar');
  await botao('Cancelar', modal).click();
  await fechar();
  await item('Concluídas', nome).click();
  await botao('Usar entrega').click();
  await ver('acoes-entrega');
  await page.getByRole('menuitem', { name: 'Levar ao chat', exact: true }).click();
  const pedido = page.getByLabel('Pedido ao assistente');
  assert.equal(await pedido.inputValue(), revisado);
  await page.getByRole('tab', { name: 'Quadro' }).click();
  await botao('Nova tarefa com Recepção').click();
  await botao('Salvar').click();
  await fechar();
  await botao('Nova tarefa com Agenda').click();
  api.ia.enfileirar(
    'openai',
    'Confira o local, a capacidade, o horário e o treinador responsável pela primeira turma.'
  );
  await botao('Executar').click();
  await fechar();
  await page.getByRole('tab', { name: 'Chat', exact: true }).click();
  await page.getByRole('tab', { name: 'Quadro' }).getByText('1', { exact: true }).waitFor();
  await page.getByRole('tab', { name: 'Quadro' }).click();
  await item('Para revisar', 'Preparar a próxima turma').waitFor();

  await abrir();
  await botao('Nova tarefa com Comunicação').click();
  await botao('Salvar').click();
  await fechar();
  await item('A fazer', 'Incentivar o retorno').waitFor();
  await page
    .getByRole('alert')
    .filter({ hasText: 'Tarefa salva para depois.' })
    .waitFor({ state: 'hidden' });
  await ver('area');
  await botao('1 para revisar').click();
  assert.equal(await coluna('Concluídas').count(), 0);
  await botao('Mostrar todas').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('Buscar tarefa').fill('experimental');
  assert.equal(await item('A fazer', 'Incentivar o retorno').count(), 0);
  await item('Concluídas', nome).click();
  await botao('Reabrir tarefa', modal).click();
  await fechar();
  await item('Para revisar', nome).waitFor();
  await page.getByLabel('Buscar tarefa').fill('');
  await page.setViewportSize({ width: 320, height: 740 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.equal((await quadro()).tarefas.length, 4);
  assert.equal(api.ia.chamadas.openai, 3);
  assert.equal(api.evolution.envios.length, 0);
  assert.equal((await req('GET', base + '/comunicados')).total, 0);
  console.log(
    'Agente pessoal, arrastar, execução fora da página, ajuste, revisão e retomada sem envios conferidos.'
  );
});
