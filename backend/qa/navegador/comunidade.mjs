import assert from 'node:assert/strict';
import { comPainel } from './contexto.mjs';

await comPainel(async ({ page, painel, req, sql, ver }) => {
  const { id } = await req('POST', '/academias', { nome: 'Academia Horizonte' }, 201);
  const base = '/academias/' + id;
  const feed = base + '/comunidade/publicacoes';
  const semNome = await req('POST', feed, { conteudo: 'Aviso' }, 409);
  assert.equal(semNome.code, 'perfil_sem_nome');
  const antes = await req('PATCH', base + '/perfil', { privacidade: { publicProfile: false } });
  const abrir = page.getByRole('button', { name: 'Nova publicação' });
  const dialog = page.getByRole('dialog');
  const nome = dialog.getByLabel(/^Seu nome no mural/);
  const texto = dialog.getByLabel('Texto');
  const publicar = dialog.getByRole('button', { name: 'Salvar nome e publicar' });
  const notificar = dialog.getByRole('checkbox', { name: 'Solicitar notificação aos seguidores' });
  const aviso = 'A nova grade de aulas já está disponível.';
  await page.goto(painel + '/comunidade/');
  await abrir.click();
  await nome.waitFor();
  await texto.fill(aviso);
  await ver('mural-nome', nome);
  await nome.fill('   ');
  await publicar.click();
  assert.equal(await nome.getAttribute('aria-invalid'), 'true');
  await nome.fill('  Camila Rocha  ');
  await notificar.check();
  await page.route(
    '**/api/v1' + base + '/perfil/',
    (route) =>
      route.fulfill({
        status: 400,
        json: { code: 'perfil_invalido', message: 'Falha ao salvar o nome.' },
      }),
    { times: 1 }
  );
  await publicar.click();
  await dialog.getByText('Falha ao salvar o nome.').waitFor();
  assert.equal(await texto.inputValue(), aviso);
  assert.ok(await notificar.isChecked());
  assert.equal((await req('GET', feed)).total, 0);
  await publicar.click();
  await dialog.waitFor({ state: 'hidden' });
  const perfil = await req('GET', base + '/perfil');
  assert.equal(perfil.nome, 'Camila Rocha');
  assert.deepEqual(perfil.privacidade, antes.privacidade);
  const publicacoes = await req('GET', feed);
  assert.equal(publicacoes.total, 1);
  assert.equal(publicacoes.items[0].autor.nome, perfil.nome);
  assert.equal(publicacoes.items[0].conteudo, aviso);
  assert.equal(sql('SELECT count(*) FROM publicacoes_sociais WHERE notificar'), '1');

  // O perfil ficou sem nome depois de o painel carregar. O upload deve sobreviver ao 409.
  await abrir.click();
  const salvar = dialog.getByRole('button', { name: 'Salvar', exact: true });
  await salvar.waitFor();
  assert.equal(await nome.count(), 0);
  let uploads = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith(base + '/arquivos/')) uploads++;
  });
  sql(
    'UPDATE perfis_sociais SET nome=NULL WHERE academia_id=' +
      id +
      ' AND usuario_id=' +
      perfil.usuarioId
  );
  await texto.fill('Confira o mural');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'aviso.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    ),
  });
  await salvar.click();
  await dialog.getByText('Informe seu nome para publicar.').waitFor();
  await dialog.getByRole('img', { name: 'Prévia da imagem selecionada' }).waitFor();
  assert.equal(await texto.inputValue(), 'Confira o mural');
  await nome.fill(perfil.nome);
  await publicar.click();
  await dialog.waitFor({ state: 'hidden' });
  const atualizado = await req('GET', feed);
  assert.equal(atualizado.total, 2);
  assert.ok(atualizado.items.some((p) => p.conteudo === 'Confira o mural' && p.midiaId > 0));
  assert.equal(uploads, 1);
  console.log(
    'Mural, perfil sem nome, recuperação de falhas e publicação sem duplicação verificados.'
  );
});
