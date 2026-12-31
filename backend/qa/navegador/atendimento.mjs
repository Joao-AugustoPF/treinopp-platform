import assert from 'node:assert/strict';
import { comPainel, cadastrarAluno, preencherData } from './contexto.mjs';

process.env.IA_QA_SEM_CONTA = '1';
await comPainel(async (ctx) => {
  const { page, painel, req, api, ver } = ctx;
  const ir = (path) => page.goto(painel + path);
  const botao = (name, escopo = page) => escopo.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog');

  const acao = async (method, rota, elemento, status = 200) => {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === method &&
          new URL(r.url()).pathname.replace(/\/$/, '').endsWith(rota)
      ),
      elemento.click(),
    ]);
    assert.equal(res.status(), status, method + ' ' + rota);
    return status === 204 ? null : res.json();
  };
  const owner = await req('GET', '/me');
  const espaco = await req(
    'POST',
    '/academias',
    { nome: 'Equipe do estúdio', tipo: 'personal', emailProfissional: 'contato@example.org' },
    201
  );
  const base = '/academias/' + espaco.id;
  const wa = base + '/whatsapp';
  const { aluno } = await cadastrarAluno(ctx, base);
  const telefone = '+5511900001057';
  await req('PUT', base + '/ia/assistente', {
    credencial: { modelo: api.ia.env.OPENAI_MODEL, chave: api.ia.env.OPENAI_API_KEY },
    tom: 'acolhedor',
    instrucoes: '',
    aoAbrir: false,
    chat: false,
    provedor: 'openai',
    treinosHabilitados: true,
    respostasHabilitadas: true,
  });
  const rotaCanal = painel + '/api/v1' + wa + '/';
  const desligado = {
    ...(await req('GET', wa)),
    disponivel: false,
    disponivelEvolution: false,
    disponivelOficial: false,
  };
  await page.route(rotaCanal, (route) => route.fulfill({ json: desligado }));
  await ir('/atendimento/configuracao/');
  await botao('Como ativar').waitFor();
  await page.getByText('Nenhuma resposta salva').waitFor();
  assert.equal(await botao('Conectar').count(), 0);
  assert.equal(await page.getByRole('combobox', { name: /Provedor/ }).count(), 0);
  await page.setViewportSize({ width: 320, height: 740 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  for (const width of [360, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await ver('sem-provedor');
  await botao('Como ativar').click();
  await dialog.getByText(/EVOLUTION_URL/).waitFor();
  await dialog.getByText(/WA_VERIFY_TOKEN/).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await botao('Verificar').click();
  await page.getByText('Nenhum provedor ativo.').waitFor();
  await page.unroute(rotaCanal);
  await botao('Verificar').click();
  await botao('Conectar').waitFor();
  await ver('disponivel');
  await acao('POST', wa + '/evolution', botao('Conectar'));
  await page.getByAltText(/QR/).waitFor();
  await ver('pareamento');
  assert.equal((await api.evolution.conectar(base, '+5511900000060')).status, 200);
  await page
    .getByText(/^Conectado/)
    .first()
    .waitFor();
  await page.getByAltText(/QR/).waitFor({ state: 'hidden' });
  const combo = page.getByRole('combobox', { name: /Modo de distribuição/ });
  if (!/Preferência ao treinador/.test(await combo.innerText())) {
    await combo.click();
    await acao(
      'PUT',
      wa + '/distribuicao',
      page.getByRole('option', { name: 'Preferência ao treinador' })
    );
  }
  assert.equal((await req('GET', wa + '/distribuicao')).modo, 'treinador');
  await botao('Nova resposta').click();
  const resposta = 'Olá! Como podemos ajudar?';
  await dialog.getByLabel('Nome').fill('Saudação');
  await dialog.getByLabel(/Atalho/).fill('/oi');
  await dialog.getByLabel('Conteúdo').fill(resposta);
  await acao('POST', wa + '/respostas-rapidas', botao('Salvar', dialog), 201);
  await page
    .getByText(/Saudação.*\/oi/)
    .first()
    .waitFor();
  await ver('canal');
  const prontaNaLista = page.getByRole('button', { name: /Saudação.*\/oi/ });
  assert.equal(await prontaNaLista.getAttribute('aria-expanded'), 'false');
  await prontaNaLista.click();
  assert.equal(await prontaNaLista.getAttribute('aria-expanded'), 'true');
  await botao('Editar Saudação').click();
  assert.equal(await dialog.getByLabel('Conteúdo').inputValue(), resposta);
  await botao('Cancelar', dialog).click();
  await botao('Remover Saudação').click();
  await botao('Cancelar', dialog).click();
  assert.equal((await req('GET', wa + '/respostas-rapidas')).length, 1);
  console.log(
    'Evolution simulada conectada, equipe com preferência pelo treinador e resposta salva.'
  );

  const modelos = [];
  for (let i = 1; i <= 5; i++) {
    modelos.push(
      await req(
        'POST',
        wa + '/respostas-rapidas',
        {
          titulo: 'Modelo ' + i,
          conteudo: 'Primeira linha\n' + 'Instrução completa '.repeat(12),
          atalho: '/teste' + i,
        },
        201
      )
    );
  }
  await page.reload();
  const buscar = page.getByLabel('Buscar resposta');
  await buscar.fill('inexistente');
  await page.getByText('Nenhuma resposta encontrada').waitFor();
  await buscar.fill('/teste3');
  assert.equal(await botao('Editar Saudação').count(), 0);
  const longa = page.getByRole('button', { name: /Modelo 3.*\/teste3/ });
  await page.setViewportSize({ width: 390, height: 844 });
  await longa.press('Enter');
  assert.equal(await longa.getAttribute('aria-expanded'), 'true');
  assert.ok(await longa.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await botao('Editar Modelo 3').click();
  await dialog.getByLabel('Conteúdo').fill('Resposta atualizada');
  await acao('PUT', wa + '/respostas-rapidas/' + modelos[2].id, botao('Salvar', dialog));
  await page.getByText('Resposta atualizada').waitFor();
  await botao('Remover Modelo 3').click();
  await acao('DELETE', wa + '/respostas-rapidas/' + modelos[2].id, botao('Remover', dialog), 204);
  await botao('Editar Modelo 3').waitFor({ state: 'hidden' });
  assert.equal((await req('GET', wa + '/respostas-rapidas')).length, 5);
  await page.setViewportSize({ width: 1440, height: 960 });
  await ir('/acompanhamento/?alunoId=' + aluno.id);
  await page.getByRole('link', { name: 'Consentimento', exact: true }).click();
  await page.getByRole('combobox', { name: /Ação de consentimento/ }).click();
  await page.getByRole('option', { name: 'Registrar nova autorização' }).click();
  await page.getByLabel(/Confirme o telefone/).fill(telefone);
  await page.getByLabel(/Comprovante da autorização/).fill('Cadastro presencial de teste');
  await botao('Revisar registro').click();
  const consent = await acao('PUT', wa + '/consentimento/' + aluno.id, botao('Confirmar', dialog));
  assert.ok(consent.autorizado);
  await page.getByText('Autorizado', { exact: true }).waitFor();
  await dialog.waitFor({ state: 'hidden' });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await ver('consentimento');
  await page.getByRole('tab', { name: 'Regras' }).click();
  await page.getByRole('tabpanel', { name: 'Regras' }).waitFor();
  await botao('Salvar regras').waitFor();
  await page.setViewportSize({ width: 320, height: 740 });
  await page.waitForFunction(() => {
    const abas = document.querySelector('[role="tablist"][aria-label="Automações"]');
    return abas && abas.scrollWidth <= abas.clientWidth + 1;
  });
  await ver('regras');
  await page.getByLabel('Aluno sem atividade', { exact: true }).check();
  await page.getByLabel('Dias após', { exact: true }).first().fill('14');
  await preencherData(page, 'Horário', '00:00');
  await page
    .getByLabel('Texto Evolution', { exact: true })
    .first()
    .fill('Olá, {nome}! Vamos voltar a treinar?');
  await page.getByRole('tab', { name: 'Consentimentos' }).click();
  await page.getByRole('tabpanel', { name: 'Consentimentos' }).waitFor();
  await page.getByRole('tab', { name: 'Regras' }).click();
  await page.getByRole('tabpanel', { name: 'Regras' }).waitFor();
  assert.equal(await page.getByLabel('Dias após', { exact: true }).first().inputValue(), '14');
  const regras = await acao('PUT', wa + '/automacao', botao('Salvar regras'));
  assert.equal(regras.inatividade.ativa, true);
  assert.equal(api.evolution.envios.length, 0);
  await ver('automacao');
  await page.getByRole('tab', { name: 'Envios' }).click();
  await botao('Executar rodada manual').click();
  await dialog.getByText('Inatividade · 1').waitFor();
  await ver('previa');
  await botao('Cancelar', dialog).click();
  assert.equal(api.evolution.envios.length, 0);
  await botao('Executar rodada manual').click();
  await dialog.getByText('Inatividade · 1').waitFor();
  assert.equal(api.evolution.envios.length, 0);
  await acao('POST', wa + '/automacao/executar', botao('Confirmar rodada', dialog));
  assert.equal(api.evolution.envios.length, 1);
  assert.match(api.evolution.envios[0].body.text, /Ana Martins/);
  await api.rodada('mensagens');
  assert.equal(api.evolution.envios.length, 1);
  assert.equal((await req('GET', wa + '/automacao/envios')).items[0].situacao, 'enviada');
  console.log('Registro, prévia, rodada manual simulada e ausência de duplicidade confirmados.');

  const pergunta = 'Como agendar uma aula?';
  assert.equal(
    (
      await api.evolution.injetar(
        api.evolution.api,
        base,
        api.evolution.mensagem({ from: telefone, texto: pergunta })
      )
    ).status,
    200
  );
  const [conversa] = (await req('GET', wa + '/conversas?alunoId=' + aluno.id)).items;
  assert.equal(conversa.responsavelId, owner.id);
  api.ia.enfileirar('openai', 'Podemos consultar os horários disponíveis.');
  await ir('/atendimento/?alunoId=' + aluno.id);
  await page.getByRole('button', { name: /Ana Martins.*Evolution/ }).click();
  await page
    .getByRole('region', { name: 'Histórico de mensagens' })
    .getByText(pergunta, { exact: true })
    .waitFor();
  await botao('Sugerir com IA').waitFor();
  await ver('atendimento');
  await botao('Opções da conversa').click();
  await page.getByRole('menuitem', { name: 'Encerrar', exact: true }).waitFor();
  await page.getByRole('menuitem', { name: 'Transferir', exact: true }).click();
  assert.ok(await botao('Confirmar transferência').isDisabled());
  await botao('Cancelar').click();
  const rota = wa + '/conversas/' + conversa.id;
  const editor = page.getByLabel('Mensagem', { exact: true });
  await page.getByRole('combobox', { name: /Resposta compartilhada/ }).click();
  await page.getByRole('option', { name: /Saudação/ }).click();
  await botao('Inserir resposta').click();
  assert.equal(await editor.inputValue(), resposta);
  await acao('POST', rota + '/ia/resposta', botao('Sugerir com IA'));
  const sugestao = page.getByLabel('Editar sugestão');
  await sugestao.waitFor();
  assert.equal(await sugestao.inputValue(), 'Podemos consultar os horários disponíveis.');
  const revisada = 'Qual turno funciona melhor para você?';
  await sugestao.fill(revisada);
  assert.ok(await botao('Sugerir com IA').isDisabled());
  await ver('rascunho', sugestao);
  await botao('Inserir no editor').click();
  const pronta = resposta + '\n' + revisada;
  assert.equal(await editor.inputValue(), pronta);
  assert.equal(api.evolution.envios.length, 1);
  await acao('POST', rota + '/mensagens', botao('Enviar mensagem'));
  assert.equal(api.evolution.envios.length, 2);
  assert.equal(api.evolution.envios.at(-1).body.text, pronta);
  assert.equal(api.ia.chamadas.openai, 1);
  console.log(
    'Aluno encaminhado ao titular. Resposta compartilhada e sugestão editada enviadas somente após ação manual.'
  );

  const instrucoes = 'Termine com uma pergunta curta.';
  await req('PUT', base + '/ia/assistente', {
    provedor: 'openai',
    respostasHabilitadas: true,
    treinosHabilitados: true,
    chat: true,
    aoAbrir: true,
    tom: 'direto',
    instrucoes,
  });
  assert.equal(
    (
      await api.evolution.injetar(
        api.evolution.api,
        base,
        api.evolution.mensagem({
          from: telefone,
          timestamp: Math.floor(Date.now() / 1000) + 1,
          texto: 'Vocês abrem à noite?',
        })
      )
    ).status,
    200
  );
  const rascunho = 'Quer que eu confira o horário da turma da noite?';
  api.ia.enfileirar('openai', rascunho);
  await ir('/atendimento/?alunoId=' + aluno.id);
  const abrir = page.getByRole('button', { name: /Ana Martins.*Evolution/ });
  await abrir.click();
  await sugestao.waitFor();
  assert.equal(await sugestao.inputValue(), rascunho);
  await sugestao.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await ver('automatico');
  assert.ok(api.ia.entradas.at(-1).includes(instrucoes));
  assert.equal(await editor.inputValue(), '');
  await botao('Descartar').click();
  await botao('Voltar à caixa').click();
  await abrir.click();
  await botao('Sugerir com IA').waitFor();
  assert.equal(api.ia.chamadas.openai, 2);
  assert.equal(api.evolution.envios.length, 2);
  console.log('Rascunho ao abrir a conversa atribuída, sem duplicar ou enviar.');
  await ir('/atendimento/configuracao/');
  await botao('Desconectar').click();
  await acao('DELETE', wa, botao('Desconectar', dialog), 204);
  await page.getByRole('combobox', { name: /Provedor/ }).click();
  await page.getByRole('option', { name: /Cloud API/ }).click();
  const { wabaId, phoneNumberId, token } = api.wa.config;
  await page.getByLabel(/ID da conta/).fill(wabaId);
  await page.getByLabel('ID do número').fill(phoneNumberId);
  await page.getByLabel('Token de acesso').fill(token);
  assert.equal(await page.getByLabel('Token de acesso').getAttribute('type'), 'password');
  await acao('PUT', wa, botao('Conectar'));
  await page
    .getByText(/^Conectado$/)
    .first()
    .waitFor();
  await page.getByText('WhatsApp Cloud API oficial', { exact: true }).waitFor();
  assert.equal((await req('GET', wa)).provedor, 'oficial');
  assert.equal(api.wa.envios.length, 0);
  await ver('cloud');
  console.log('Troca de provedor com desconexão e conexão da Cloud API simulada confirmadas.');
});
