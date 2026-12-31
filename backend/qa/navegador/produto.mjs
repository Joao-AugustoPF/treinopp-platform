import assert from 'node:assert/strict';
import { comPainel, cadastrarAluno, preencherData } from './contexto.mjs';

await comPainel(async (ctx) => {
  const { page, painel, req, ver, sql, api } = ctx;
  const botao = (name, area = page) => area.getByRole('button', { name, exact: true });
  const texto = (value) => page.getByText(value, { exact: true }).first();
  const ir = (path) => page.goto(painel + path);
  const enviar = async (method, rota, botao, status = 200) => {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === method &&
          new URL(r.url()).pathname.replace(/\/$/, '').endsWith(rota)
      ),
      botao.click(),
    ]);
    assert.equal(res.status(), status, method + ' ' + rota);
    return status === 204 || rota === '/academias' ? null : res.json();
  };
  await ir('/');
  await texto('Aguardando liberação').waitFor();
  assert.equal(await botao('Criar espaço').count(), 0);
  await botao('Verificar liberação').click();
  await texto('Ainda aguardando a liberação.').waitFor();
  await ver('liberacao');
  const conta = await req('GET', '/me');
  api.liberacao('liberar', conta.id, 'academia');
  api.liberacao('liberar', conta.id, 'personal');
  await botao('Verificar liberação').click();
  await texto('Acesso liberado').waitFor();
  await botao('Criar espaço').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Personal trainer' }).click();
  await dialog.getByLabel(/E-mail profissional/).fill('estudio@example.org');
  await dialog.getByLabel(/Nome do personal/).fill('Estúdio de ensaio');
  await ver('criacao');
  await enviar('POST', '/academias', botao('Criar espaço', dialog), 201);
  const [vinculo] = (await req('GET', '/me')).vinculos;
  const espaco = await req('GET', '/academias/' + vinculo.academiaId);
  assert.equal(espaco.tipo, 'personal');
  const base = '/academias/' + espaco.id;
  await texto('Atalhos').waitFor();
  await ver('inicio');
  const { aluno, plano, assinatura, inicio } = await cadastrarAluno(ctx, base);
  const { url } = await req('POST', base + '/mercadopago/conectar');
  await req('POST', base + '/mercadopago/callback', api.mp.authorize(url, '41001'), 204);
  console.log('Personal criado pelo painel. Cadastro e vínculo de teste prontos.');

  await ir('/acompanhamento/');
  await texto('Ana Martins').waitFor();
  const dias = page.getByLabel('Dias sem atividade');
  await dias.fill('60');
  await botao('Filtrar').click();
  await texto('Nenhum aluno neste período.').waitFor();
  await dias.fill('21');
  await botao('Filtrar').click();
  await botao('Ver acompanhamento').waitFor();
  await ver('inativos');
  await botao('Ver acompanhamento').click();
  const anotacao = 'Confirmar os horários na semana de retorno.';
  await page.getByLabel(/^Nota/).fill(anotacao);
  await preencherData(page, 'Próximo contato', '2030-01-10');
  const historico = base + '/alunos/' + aluno.id + '/acompanhamento';
  await enviar('POST', historico, botao('Salvar nota'), 201);
  await texto(anotacao).waitFor();
  assert.equal((await req('GET', historico)).items[0].retornoEm, '2030-01-10');
  await ver('historico');
  await botao('Voltar ao acompanhamento').click();
  await dias.waitFor();
  assert.equal(await dias.inputValue(), '21');
  console.log('Inatividade e retorno ao filtro verificados com histórico persistido.');

  await ir('/inteligencia/');
  await page.getByRole('tabpanel', { name: 'Quadro' }).getByText('3/3', { exact: true }).waitFor();
  const configuracao = await req('GET', base + '/ia/assistente');
  await botao(configuracao.chat ? 'Configurar assistente' : 'Ativar chat').click();
  await page.getByRole('combobox', { name: /Provedor/ }).click();
  await page.getByRole('option', { name: /Claude/ }).click();
  await dialog.getByText('Sugestões no WhatsApp', { exact: true }).click();
  await dialog.getByText('Sugestões de treino', { exact: true }).click();
  const ia = await enviar('PUT', base + '/ia/assistente', botao('Salvar configuração'));
  assert.ok(ia.respostasLiberadas && ia.respostasElegiveis && ia.treinosHabilitados);
  assert.equal(ia.provedor, 'anthropic');
  await texto('Configuração salva.').waitFor();
  await ver('inteligencia');

  const exercicioId = Number(
    sql(`SELECT e.id FROM exercicios e JOIN catalogo_movekit c ON c.id=e.movekit_id
    WHERE e.academia_id=${espaco.id} AND c.ficha->>'dificuldade'='Iniciante' AND jsonb_array_length(c.ficha->'principais')>0
    AND EXISTS(SELECT FROM jsonb_array_elements_text(c.ficha->'movimentos') m WHERE m NOT IN ('Alongamento','Mobilidade'))
    ORDER BY e.id LIMIT 1`)
  );
  assert.ok(exercicioId > 0);
  const resposta = {
    nome: 'Treino sugerido',
    tipo: 'Geral',
    frequenciaSemanal: 3,
    orientacoes: 'Movimentos controlados',
    exercicios: [{ exercicioId, series: 3, repeticoes: 10, descansoSegundos: 90, orientacoes: '' }],
  };
  api.ia.enfileirar('anthropic', JSON.stringify(resposta));
  await ir('/treino/list/');
  await botao('Novo modelo').click();
  await botao('Sugerir com IA').click();
  await enviar('POST', base + '/ia/treinos', botao('Gerar sugestão'));
  await texto('Prévia editável').waitFor();
  assert.equal((await req('GET', base + '/modelos-treino')).total, 0);
  const edicao = page.getByRole('dialog', { name: /Sugestão de treino/ });
  await edicao.getByLabel('Nome', { exact: true }).fill('Treino revisado');
  await edicao.getByLabel('Séries', { exact: true }).fill('4');
  await ver('sugestao');
  await botao('Aplicar ao formulário').click();
  await botao('Confirmar aplicação').click();
  await page.getByRole('dialog', { name: 'Novo modelo de treino' }).waitFor();
  assert.equal((await req('GET', base + '/modelos-treino')).total, 0);
  const modelo = await enviar('POST', base + '/modelos-treino', botao('Salvar prescrição'), 201);
  const salvo = await req('GET', base + '/modelos-treino/' + modelo.id);
  assert.equal(salvo.nome, 'Treino revisado');
  assert.equal(salvo.exercicios[0].series, 4);
  assert.equal(salvo.exercicios[0].pesoGramas, 0);
  assert.equal(api.ia.chamadas.anthropic, 1);
  assert.equal((await req('GET', base + '/ia/configuracao')).consumoDiario, 1);
  console.log('Configuração e revisão humana de treino com Claude simulado verificadas.');

  await ir('/caixa/');
  await botao('Nova despesa').click();
  await preencherData(dialog, 'Data', inicio);
  await dialog.getByLabel('Categoria').fill('Material');
  await dialog.getByLabel('Descrição').fill('Faixas elásticas');
  await dialog.getByLabel('Valor em reais').fill('47,90');
  await enviar('POST', base + '/despesas', botao('Registrar despesa'), 201);
  await botao('Cancelar despesa').waitFor();
  const caixa = () => req('GET', base + '/caixa?mes=' + inicio.slice(0, 7));
  assert.equal((await caixa()).despesasCentavos, 4790);
  await ver('caixa');
  await page.getByRole('tab', { name: 'Fiscal' }).click();
  await texto('Emissão automática ativa').click();
  await page.getByLabel(/Acompanhamento individual/).check();
  await botao('Revisar alteração').click();
  const perfil = await enviar('PUT', base + '/fiscal/configuracao', botao('Confirmar'));
  assert.ok(perfil.ativa);
  assert.deepEqual(perfil.planosIds, [plano.id]);
  await ver('fiscal');
  console.log('Despesa em centavos e planos elegíveis para a nota verificados.');

  await ir('/aluno/' + aluno.id + '/?tab=financeiro');
  await botao('Pagamento automático').click();
  await botao('Iniciar débito').click();
  const rota = base + '/assinaturas/' + assinatura.id + '/recorrencia';
  const cobranca = await enviar('POST', rota, botao('Confirmar'));
  const link = page.getByRole('link', { name: 'Abrir autorização' });
  await link.waitFor();
  assert.equal(await link.getAttribute('href'), cobranca.url);
  await ver('recorrencia');
  api.mp.authorizeRecurring(cobranca.url);
  await botao('Consultar situação').click();
  await page
    .getByText(/Autorizado/)
    .first()
    .waitFor();
  await botao('Interromper débito').click();
  await enviar('DELETE', rota, botao('Confirmar'), 204);
  assert.equal((await req('GET', rota)).situacao, 'cancelada');
  console.log('Recorrência pelo painel com vendedor simulado, revisão e cancelamento verificados.');
});
