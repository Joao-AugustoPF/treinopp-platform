import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { comPainel, cadastrarAluno } from './contexto.mjs';
import { video } from '../cenarios/arquivos.mjs';

await comPainel(async (ctx) => {
  const { api, req, page, painel, ver, sql } = ctx;
  const { id } = await req(
    'POST',
    '/academias',
    { nome: 'Estúdio Horizonte', tipo: 'personal', emailProfissional: 'contato@example.org' },
    201
  );
  const base = '/academias/' + id;
  const { aluno } = await cadastrarAluno(ctx, base);
  await req('PUT', base + '/ia/assistente', {
    provedor: 'openai',
    respostasHabilitadas: true,
    treinosHabilitados: true,
    chat: true,
    aoAbrir: false,
    tom: 'acolhedor',
    instrucoes: '',
  });
  await req('PUT', base + '/whatsapp', api.wa.config);
  const aba = (name) => page.getByRole('tab', { name, exact: true }).click();
  const botao = (name, area = page) => area.getByRole('button', { name, exact: true });
  const modal = page.getByRole('dialog');
  const fechado = () => modal.waitFor({ state: 'hidden' });
  const quadro = () => page.goto(painel + '/inteligencia/');
  await quadro();
  await aba('Biblioteca');
  await botao('Novo material').click();
  await modal.getByLabel(/Pergunta/).fill('Preciso levar toalha?');
  await modal.getByLabel(/Resposta aprovada/).fill('Traga uma toalha pequena para o treino.');
  await modal.getByLabel(/Liberar para atendimento/).check();
  await botao('Salvar material', modal).click();
  await fechado();
  const pagina = await page.context().browser().newPage();
  await pagina.setContent('<html><body>Ritmo gradual nas primeiras semanas.</body></html>');
  const pdf = await pagina.pdf();
  await pagina.close();
  const docx = Buffer.from(
    zipSync({
      'word/document.xml': strToU8(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>O treino segue o protocolo.</w:t></w:r></w:p></w:body></w:document>'
      ),
    })
  );
  for (const [formato, nome, tipo, buffer, esperado] of [
    ['Documento', 'Processo de adaptação.pdf', 'application/pdf', pdf, 'Ritmo gradual'],
    [
      'Documento',
      'Protocolo de treino.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      docx,
      'segue o protocolo',
    ],
    ['Vídeo', 'Mobilidade.mp4', 'video/mp4', video, ''],
  ]) {
    await botao('Novo material').click();
    await modal.getByRole('combobox').click();
    await page.getByRole('option', { name: formato, exact: true }).click();
    await modal
      .locator('input[type="file"]')
      .first()
      .setInputFiles({ name: nome, mimeType: tipo, buffer });
    if (esperado) {
      await page.waitForFunction(
        (s) => [...document.querySelectorAll('textarea')].some((x) => x.value.includes(s)),
        esperado,
        { timeout: 12000 }
      );
    } else {
      await modal
        .getByLabel(/Descrição ou transcrição/)
        .fill('Demonstração para a sessão de mobilidade.');
    }
    await botao('Salvar material', modal).click();
    await fechado();
  }
  await page.getByText('Mobilidade', { exact: true }).waitFor();
  await ver('biblioteca');
  await botao('Editar Mobilidade').click();
  await modal.getByLabel(/Título/).fill('Mobilidade dinâmica');
  await botao('Cancelar', modal).click();
  await botao('Descartar').click();
  await fechado();
  assert.equal((await req('GET', base + '/ia/materiais')).materiais.length, 4);
  await aba('WhatsApp');
  await botao('Definir regras').click();
  await modal.getByLabel('Atender pelo WhatsApp').check();
  await modal.getByLabel(/rascunhos com IA/).check();
  await ver('regras');
  await botao('Salvar regras').click();
  await fechado();
  await page.getByText('Regras salvas.').waitFor();
  const entrar = async (texto, from) => {
    const m = api.wa.mensagem({ from, texto });
    assert.equal((await api.wa.injetar(api.wa.api, m)).status, 200);
    await api.rodada('mensagens');
  };
  await entrar('Preciso levar toalha?', '+5511900001079');
  await entrar('Estou com dor no ombro', '+5511900001057');
  await quadro();
  await aba('WhatsApp');
  await botao('Revisar').waitFor();
  assert.equal(api.wa.envios.length, 0);
  await ver('fila');
  await botao('Revisar').click();
  await modal.getByLabel('Resposta', { exact: true }).fill('Pode trazer uma toalha pequena.');
  await botao('Aprovar e enviar').click();
  await fechado();
  await page.getByText('Resposta enviada.').waitFor();
  assert.equal(api.wa.envios.at(-1).body.text.body, 'Pode trazer uma toalha pequena.');
  await aba('Hoje');
  await page.getByText('Ana Martins', { exact: true }).first().waitFor();
  const mapa = page.getByRole('link', { name: 'Triagem e mapa' });
  assert.ok((await mapa.getAttribute('href')).endsWith('?tab=triagem'));
  await ver('hoje');
  await botao('Analisar no chat').click();
  const pedido = await page.getByLabel('Pedido ao assistente').inputValue();
  assert.ok(pedido.includes('Organize as três') && !pedido.includes('Ana'));
  await aba('WhatsApp');
  await page.getByRole('link', { name: 'Abrir conversa', exact: true }).first().click();
  await page.getByText('Estou com dor no ombro', { exact: true }).last().waitFor();
  assert.equal(api.ia.chamadas.openai, 0);
  assert.equal(
    sql('SELECT count(*) FROM wa_acoes_agente WHERE academia_id=' + id + " AND estado='humano'"),
    '1'
  );
  await quadro();
  await aba('Hoje');
  await mapa.click();
  await page.getByText('Triagem de treino', { exact: true }).first().waitFor();
  sql(`INSERT INTO modelos_treino(academia_id,nome) VALUES (${id},'Treino pessoal');
  INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome) SELECT ${id},${aluno.id},id,'Treino rápido' FROM modelos_treino WHERE academia_id=${id} LIMIT 1;
  INSERT INTO treino_exercicios(academia_id,treino_id,exercicio_id,nome,descricao,series,repeticoes,peso_gramas,posicao)
  SELECT ${id},tr.id,x.id,'Supino','Controle a descida.',3,8,5000,0 FROM treinos tr JOIN exercicios x ON x.academia_id=tr.academia_id WHERE tr.academia_id=${id} LIMIT 1`);
  const treino = Number(sql('SELECT id FROM treinos WHERE academia_id=' + id + ' LIMIT 1'));
  const duracao = () => req('GET', base + '/whatsapp/assistentes/treinos/' + treino);
  await page.goto(painel + '/treino/' + treino + '/');
  await botao('Definir duração').click();
  const campo = modal.getByLabel('Duração em minutos');
  await campo.fill('4');
  assert.equal(await botao('Aprovar', modal).isEnabled(), false);
  await campo.fill('30');
  await botao('Aprovar', modal).click();
  await fechado();
  assert.equal((await duracao()).minutos, 30);
  await botao('Opção de 30 min').click();
  await ver('duracao');
  await botao('Retirar', modal).click();
  await fechado();
  assert.equal((await duracao()).minutos, 0);
  console.log(
    'Biblioteca, PDF, DOCX, MP4, atendimento, revisão, resumo, triagem, conversa e duração conferidos em 390 e 1440 px.'
  );
});
