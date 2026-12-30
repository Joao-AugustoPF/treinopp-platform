import test from 'node:test';
import assert from 'node:assert/strict';

import {
  moeda,
  centavosDeTexto,
  dataCivilValida,
  dadosDespesa,
  consultaMes,
  consultaPagina,
  acaoNota,
  podeIniciarRecorrencia,
  urlAutorizacao,
  TentativaDespesa,
} from '../../src/features/caixa/caixa-regras.ts';

test('valores são transportados em centavos sem arredondamento', () => {
  assert.equal(centavosDeTexto('123,45'), 12345);
  assert.equal(centavosDeTexto('0.1'), 10);
  assert.equal(centavosDeTexto('90071992547409,91'), Number.MAX_SAFE_INTEGER);
  for (const valor of ['', '0', '-1', '1,001', '1e3', '90071992547409,92', '1.234,56'])
    assert.throws(() => centavosDeTexto(valor));
  assert.match(moeda(-1), /-.*0,01/);
  assert.match(moeda(Number.MAX_SAFE_INTEGER), /90\.071\.992\.547\.409,91/);
  assert.throws(() => moeda(1.5));
});

test('datas civis e meses preservam o calendário', () => {
  assert.equal(dataCivilValida('2024-02-29'), true);
  for (const data of [
    '2025-02-29',
    '2026-04-31',
    '0000-01-01',
    '2026-1-01',
    '2026-01-01T00:00:00Z',
  ])
    assert.equal(dataCivilValida(data), false);
  assert.equal(consultaMes('2026-12'), 'mes=2026-12');
  for (const mes of ['0000-01', '2026-13', '2026-00', '2026-1'])
    assert.throws(() => consultaMes(mes));
  assert.deepEqual(dadosDespesa('2026-12-22', ' Aluguel ', ' Sala ', '10,05'), {
    data: '2026-12-22',
    categoria: 'Aluguel',
    descricao: 'Sala',
    valorCentavos: 1005,
  });
  assert.throws(() => dadosDespesa('2026-02-30', 'A', 'B', '1'));
  assert.throws(() => dadosDespesa('2026-02-28', ' ', 'B', '1'));
  assert.throws(() => dadosDespesa('2026-02-28', 'A', 'B'.repeat(501), '1'));
});

test('paginação e filtro usam páginas a partir de zero', () => {
  const consulta = new URLSearchParams(consultaPagina(2, 'incerta'));
  assert.equal(consulta.get('page'), '2');
  assert.equal(consulta.get('situacao'), 'incerta');
  assert.equal(new URLSearchParams(consultaPagina(0)).has('situacao'), false);
  assert.throws(() => consultaPagina(-1));
  assert.throws(() => consultaPagina(0, 'inexistente'));
});

test('notas emitidas, bloqueadas ou para revisão não oferecem nova emissão', () => {
  for (const situacao of ['emitida', 'bloqueada'])
    assert.equal(acaoNota({ situacao, precisaRevisao: false }), null);
  assert.equal(acaoNota({ situacao: 'incerta', precisaRevisao: false }), 'Consultar');
  assert.equal(acaoNota({ situacao: 'enviando', precisaRevisao: false }), 'Consultar');
  for (const situacao of ['pendente', 'dados_pendentes', 'rejeitada'])
    assert.equal(acaoNota({ situacao, precisaRevisao: false }), 'Retomar');
  assert.equal(acaoNota({ situacao: 'pendente', precisaRevisao: true }), null);
});

test('recorrência só inicia quando inativa ou cancelada e valida o destino', () => {
  for (const situacao of ['inativa', 'cancelada'])
    assert.equal(podeIniciarRecorrencia(situacao), true);
  for (const situacao of ['pendente', 'autorizada', 'pausada', 'cancelando'])
    assert.equal(podeIniciarRecorrencia(situacao), false);
  const url = 'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc_123';
  assert.equal(urlAutorizacao(url), url);
  assert.ok(urlAutorizacao(url.replace('www.', 'sandbox.')));
  for (const invalida of [
    url.replace('https:', 'http:'),
    url.replace('.br/', '.br.evil.test/'),
    url.replace('www.', 'user@www.'),
    url.replace('.br/', '.br:443/'),
    url.replace('/subscriptions/checkout', '/checkout'),
    url + '&preapproval_id=outro',
    url + '&outro=1',
    url + '#x',
    url.replace('abc_123', ''),
    url.replace('abc_123', 'a%2Fb'),
  ])
    assert.equal(urlAutorizacao(invalida), null);
});

test('repetição da mesma despesa usa a mesma chave até a confirmação', () => {
  const tentativa = new TentativaDespesa();
  const dados = dadosDespesa('2026-12-22', 'Aluguel', 'Sala', '10');
  let geradas = 0;
  const gerar = () => 'chave-' + ++geradas;
  assert.equal(tentativa.chave(dados, gerar), 'chave-1');
  assert.equal(tentativa.chave({ ...dados }, gerar), 'chave-1');
  assert.equal(tentativa.chave({ ...dados, valorCentavos: 2000 }, gerar), 'chave-2');
  tentativa.concluir();
  assert.equal(tentativa.chave(dados, gerar), 'chave-3');
});
