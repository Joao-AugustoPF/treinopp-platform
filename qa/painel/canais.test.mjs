import test from 'node:test';
import assert from 'node:assert/strict';
import { provedorInicial, qrValido, dadosOficiais, dadosResposta } from '../../src/features/canais/regras.ts';

test('prioriza Evolution disponível e respeita provedor conectado', () => {
  assert.equal(provedorInicial({ disponivelEvolution: true, disponivelOficial: true }), 'evolution');
  assert.equal(provedorInicial({ disponivelEvolution: true, disponivelOficial: true, provedor: 'oficial' }), 'oficial');
  assert.equal(provedorInicial({ disponivelEvolution: false, disponivelOficial: true }), 'oficial');
  assert.equal(provedorInicial({ disponivelEvolution: false, disponivelOficial: false }), undefined);
});
test('aceita somente dados PNG com assinatura e cabeçalho', () => {
  const png = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1]).toString('base64');
  assert.equal(qrValido('data:image/png;base64,' + png), true);
  for (const valor of ['https://example.org/qr.png', 'data:image/svg+xml;base64,' + png, 'data:image/png;base64,AAAA', null])
    assert.equal(qrValido(valor), false);
});
test('valida conexão oficial e respostas sem perder conteúdo', () => {
  assert.equal(dadosOficiais('0', '123', 'abcdefgh'), undefined);
  assert.equal(dadosOficiais('12', '123', ''), undefined);
  assert.deepEqual(dadosOficiais('12', '123', 'abcdefgh'), { wabaId: '12', phoneNumberId: '123', token: 'abcdefgh' });
  assert.equal(dadosResposta('Nome', '/com espaço', 'Texto'), undefined);
  assert.equal(dadosResposta(' ', '/nome', 'Texto'), undefined);
  assert.deepEqual(dadosResposta(' Nome ', '/nome', '  Texto\n'), { titulo: 'Nome', atalho: '/nome', conteudo: '  Texto\n' });
});

test('limita respostas por pontos de código e rejeita controles', () => {
  assert.ok(dadosResposta('😀'.repeat(100), '', '😀'.repeat(4096)));
  assert.equal(dadosResposta('😀'.repeat(101), '', 'Texto'), undefined);
  assert.equal(dadosResposta('Nome', '', '😀'.repeat(4097)), undefined);
  for (const controle of ['\u0000', '\u007f', '\u0085', '\u200b', '\u202e']) {
    assert.equal(dadosResposta('Nome' + controle, '', 'Texto'), undefined);
    assert.equal(dadosResposta('Nome', '', 'Texto' + controle), undefined);
  }
  assert.equal(dadosResposta('Nome\nOutro', '', 'Texto'), undefined);
  assert.ok(dadosResposta('Nome', '', 'Linha\n\tOutra'));
});

test('pareamento oferece uma ação válida ao voltar à tela e ao trocar disponibilidade', async () => {
  const { acaoPareamento, selecionarProvedor } = await import('../../src/features/canais/regras.ts');
  const canal = { conectado: false, disponivelEvolution: true, provedor: 'evolution', estado: 'conectando' };
  assert.equal(acaoPareamento(canal, false), 'Renovar QR');
  assert.equal(acaoPareamento(canal, true), 'Renovar QR');
  assert.equal(acaoPareamento({ ...canal, conectado: true }, true), undefined);
  assert.equal(acaoPareamento({ ...canal, disponivelEvolution: false }, true), undefined);
  assert.equal(acaoPareamento({ ...canal, provedor: 'oficial' }, true), undefined);
  assert.equal(acaoPareamento({ ...canal, estado: 'desconectado' }, false), undefined);
  assert.equal(selecionarProvedor('oficial'), 'oficial');
  assert.equal(selecionarProvedor('outro'), undefined);
  assert.equal(selecionarProvedor(null), undefined);
});
