import assert from 'node:assert/strict';
import { emissorDeEnsaio } from '../nfse.mjs';
import { readFile } from 'node:fs/promises';
import { comPainel, cadastrarAluno } from './contexto.mjs';

// O adaptador continua restrito ao simulador de loopback, mas a academia
// começa sem o prestador padrão para testar a primeira configuração.
process.env.NFSE_QA_SEM_PERFIL = '1';
await comPainel(async ({ req, page, painel, ver, api, sql }) => {
  const espaco = await req('POST', '/academias', { nome: 'Academia de ensaio fiscal' }, 201);
  const base = '/academias/' + espaco.id;
  const { arquivo, senha, prestador } = emissorDeEnsaio();
  const botao = (name) => page.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog');
  const campo = (nome) => dialog.locator('input[name="' + nome + '"]');
  const selecionar = async (name, opcao) => {
    await dialog.getByRole('combobox', { name }).click();
    await page.getByRole('option', { name: opcao, exact: true }).click();
  };
  await page.goto(painel + '/');
  await page.getByRole('heading', { name: 'Vamos abrir uma turma?' }).waitFor();
  await botao('Destaque anterior').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'Conferir emissão' }).click();
  await botao('Configurar emissor').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('aba'), 'fiscal');
  const planos = page.getByRole('link', { name: 'Gerenciar planos' });
  await planos.waitFor();
  assert.equal(await planos.getAttribute('href'), '/plans/list/');
  await ver('fiscal-sem-perfil');
  await botao('Configurar emissor').click();
  await botao('Continuar').click();
  await page.getByText('Informe o CPF ou CNPJ do titular.').waitFor();
  for (const k of ['nome', 'documento', 'cep', 'logradouro', 'numero', 'bairro', 'municipio']) {
    await campo(k).fill(prestador[k]);
  }
  await page.keyboard.press('Escape');
  await botao('Continuar editando').click();
  assert.equal(await campo('nome').inputValue(), prestador.nome);
  await botao('Continuar').click();
  await selecionar(/Simples Nacional/, 'ME ou EPP');
  await selecionar(/ISS retido/, 'Não');
  await selecionar(/Layout da DPS/, prestador.layout);
  for (const k of ['regEspTrib', 'cTribNac', 'serie', 'primeiroNumero']) {
    await campo(k).fill(String(prestador[k]));
  }
  await campo('aliquotaCentesimos').fill('0');
  await botao('Continuar').click();
  await dialog.getByRole('button', { name: /Selecionar certificado A1/ }).waitFor();
  await ver('fiscal-certificado');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'temporario.pfx',
    mimeType: 'application/x-pkcs12',
    buffer: Buffer.from(arquivo, 'base64'),
  });
  const campoSenha = dialog.getByLabel(/Senha do certificado/);
  await campoSenha.fill('incorreta');
  await botao('Salvar emissor').click();
  await dialog.getByText(/^Confira o arquivo A1/).waitFor();
  assert.equal(await campoSenha.inputValue(), '');
  await campoSenha.fill(senha);
  await botao('Salvar emissor').click();
  await botao('Atualizar emissor e certificado').waitFor();
  await page.reload();
  await botao('Atualizar emissor e certificado').waitFor();
  const perfil = await req('GET', base + '/fiscal/configuracao');
  assert.equal(perfil.ambiente, 'homologacao');
  assert.equal(perfil.ativa, false);
  assert.equal(perfil.prestador.serie, prestador.serie);
  assert.equal(api.nfse.pedidos.length, 0);
  await ver('fiscal-configurado');
  const { assinatura, inicio } = await cadastrarAluno({ req, sql }, base);
  await page.reload();
  await page.getByLabel('Emissão automática ativa').check();
  await page.getByLabel(new RegExp('Acompanhamento individual')).check();
  await botao('Revisar alteração').click();
  const [ativar] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().includes('/fiscal/configuracao')
    ),
    botao('Confirmar').click(),
  ]);
  assert.ok((await ativar.json()).ativa);
  const mensal = await req(
    'POST',
    base + '/assinaturas/' + assinatura.id + '/mensalidades',
    { competencia: inicio.slice(0, 7) },
    201
  );
  await req('POST', base + '/mensalidades/' + mensal.id + '/pagamentos', { forma: 'pix' }, 201);
  await api.rodada('api');
  const [nota] = (await req('GET', base + '/fiscal/notas')).items;
  assert.equal(nota.situacao, 'emitida');
  await page.reload();
  await botao('Baixar XML').waitFor();
  await ver('fiscal-autorizada', botao('Baixar XML'));
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    botao('Baixar XML').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'NFSe-' + nota.chave + '.xml');
  assert.ok((await readFile(await download.path(), 'utf8')).includes('NFS' + nota.chave));
  assert.equal(api.nfse.pedidos.length, 1);
  console.log(
    'Plano elegível, pagamento de ensaio, emissão automática e download do XML sem reemissão verificados.'
  );
  console.log('Destaques, cadastro A1, senha incorreta e persistência sem ativação conferidos.');
});
