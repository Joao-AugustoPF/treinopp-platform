import assert from 'node:assert/strict';
import { imagem } from '../cenarios/arquivos.mjs';
import { comPainel } from './contexto.mjs';

await comPainel(async ({ req, page, painel, ver, api, sessao, owner }) => {
  const academia = await req('POST', '/academias', { nome: 'Academia Horizonte' }, 201);
  const base = '/academias/' + academia.id;
  const perfil = () => req('GET', base + '/perfil');
  const abrir = (aba = '') => page.goto(painel + '/account/' + aba);
  const botao = (name) => page.getByRole('button', { name, exact: true });
  const texto = (value) => page.getByText(value, { exact: true }).first().waitFor();
  const aba = (name) => page.getByRole('tab', { name, exact: true });
  const arquivo = page.locator('input[type=file]');
  const png = { name: 'imagem.png', mimeType: 'image/png', buffer: imagem };
  const salvos = [];
  const envios = [];
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname;
    if (r.method() === 'POST' && path.endsWith('/arquivos/')) envios.push(path);
    if (r.method() === 'PATCH' && path.endsWith('/perfil/')) salvos.push(r.postDataJSON());
  });

  await abrir();
  const nome = page.getByRole('textbox', { name: /^Nome/ });
  await nome.fill('Camila Rocha');
  await aba('Minha academia').click();
  await botao('Continuar editando').click();
  assert.equal(await nome.inputValue(), 'Camila Rocha');
  const anterior = await perfil();
  const privado = anterior.privacidade.publicProfile;
  await page.getByRole('radio', { name: privado ? /Só eu/ : /Comunidade/ }).check();
  await arquivo.setInputFiles(png);
  await texto('Prévia da nova foto. Salve para aplicar.');
  await botao('Salvar alterações').click();
  await texto('Perfil atualizado.');
  const atual = await perfil();
  assert.equal(atual.nome, 'Camila Rocha');
  assert.ok(atual.fotoId);
  assert.equal(atual.privacidade.publicProfile, !privado);
  assert.deepEqual(atual.preferencias, anterior.preferencias);
  assert.equal(envios.length, 1);
  await abrir();
  await botao('Remover foto').waitFor();
  await ver('perfil');
  await botao('Remover foto').click();
  await botao('Salvar alterações').click();
  await texto('Perfil atualizado.');
  assert.deepEqual(salvos.at(-1), { fotoId: null });

  await aba('Minha academia').click();
  const nomeAcademia = page.getByRole('textbox', { name: /^Nome da academia/ });
  await nomeAcademia.fill('Rascunho');
  await botao('Editar capa').click();
  const dialog = page.getByRole('dialog', { name: 'Editar capa' });
  await arquivo.setInputFiles({
    name: 'texto.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('texto'),
  });
  await texto('Escolha uma imagem JPEG, PNG ou WebP.');
  assert.ok(await botao('Salvar capa').isDisabled());
  await arquivo.setInputFiles(png);
  await dialog.getByRole('button', { name: 'Desfazer' }).waitFor();
  await ver('editar-capa');
  await botao('Cancelar').click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(envios.length, 1);
  await botao('Editar capa').click();
  await arquivo.setInputFiles(png);
  await botao('Salvar capa').click();
  await texto('Capa atualizada.');
  const { capaId, nome: salvo } = await req('GET', base);
  assert.equal(salvo, academia.nome);
  assert.equal(await nomeAcademia.inputValue(), 'Rascunho');
  assert.ok(capaId);
  assert.equal(envios.length, 2);
  await botao('Desfazer').click();
  await abrir('academia/');
  const capa = page.getByRole('tabpanel').locator('img[src^="/api/midia/' + capaId + '/"]');
  await capa.waitFor();
  await capa.evaluate((img) => img.decode());
  await ver('minha-academia');

  const convite = await req('POST', base + '/equipe/convites', { papel: 'recepcao' }, 201);
  await api.requestWithStatus('recepcao-conta', 'POST', '/equipe/aceitar', convite, 204);
  await page.context().addCookies([sessao('recepcao-conta')]);
  await abrir('academia/');
  await capa.waitFor();
  assert.equal(await botao('Editar capa').count(), 0);
  assert.ok(await nomeAcademia.isDisabled());

  await page.context().addCookies([sessao(owner)]);
  await abrir('academia/');
  await botao('Editar capa').click();
  await botao('Usar capa padrão').click();
  await botao('Salvar capa').click();
  await texto('Capa atualizada.');
  await capa.waitFor({ state: 'detached' });
  assert.equal((await req('GET', base)).capaId, undefined);

  await abrir('notifications/');
  const exibir = page.getByLabel('Mostrar sino no painel', { exact: true });
  const sino = botao('Abrir notificações');
  const avisos = page.getByRole('link', { name: 'Abrir avisos' });
  await texto('Tudo em dia');
  await aba('Meu perfil').click();
  await nome.waitFor();
  await req(
    'POST',
    base + '/notificacoes',
    { titulo: 'Novos horários de sábado', mensagem: 'Confira a agenda.', tipo: 'info' },
    201,
    { 'Idempotency-Key': 'avisos-conta' }
  );
  await aba('Notificações').click();
  await texto('1 aviso não lido');
  await texto('Novos horários de sábado');
  await ver('preferencias');
  const inicio = await exibir.isChecked();
  await exibir.click();
  await avisos.click();
  await botao('Continuar editando').click();
  await botao('Desfazer').click();
  assert.equal(await exibir.isChecked(), inicio);
  await exibir.click();
  await botao('Salvar preferências').click();
  await texto('Preferências atualizadas.');
  assert.deepEqual(salvos.at(-1), { preferencias: { showNotificationIcon: !inicio } });
  assert.equal(await sino.count(), Number(!inicio));
  await abrir('notifications/');
  await exibir.waitFor();
  assert.equal(await exibir.isChecked(), !inicio);
  assert.equal(await sino.count(), Number(!inicio));
  await avisos.click();
  await page.waitForURL('**/notificacao/list/**');
});
