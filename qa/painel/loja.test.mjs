import test from 'node:test';
import assert from 'node:assert/strict';

import {
  decimalCentavos,
  filtrarProdutos,
  saldoAposAjuste,
  subtotalVenda,
  reaisDigitados,
  inteiroPositivo,
  moedaLoja,
  dataLoja,
  consultaComissoes,
  opcoesPessoasLoja,
  percentualAtribuivel,
  periodoLojaValido,
} from '../../src/features/central/loja/regras.ts';

test('treinadores sem conta aparecem e vendedores exigem papel da equipe', () => {
  const equipe = [
    { usuarioId: 4, nome: 'Recepção', papeis: ['recepcao'] },
    { usuarioId: 5, nome: 'Aluno', papeis: ['aluno'] },
  ];
  const treinadores = [
    { id: 17, nome: 'Treinador sem conta', status: 'ativo' },
    { id: 18, nome: 'Inativo', status: 'inativo' },
  ];
  assert.deepEqual(opcoesPessoasLoja(equipe, treinadores, 'vendedor'), [
    { id: 4, nome: 'Recepção' },
  ]);
  assert.deepEqual(opcoesPessoasLoja(equipe, treinadores, 'treinador'), [
    { id: 17, nome: 'Treinador sem conta' },
  ]);
});

test('atribuição exige percentual positivo e período válido', () => {
  const pontos = { vendedorPontos: 1000, treinadorPontos: 0 };
  assert.equal(percentualAtribuivel('4', '', pontos), true);
  assert.equal(percentualAtribuivel('4', '17', pontos), false);
  assert.equal(percentualAtribuivel('', '', pontos), false);
  assert.equal(periodoLojaValido('2026-01-01', '2026-01-31', false, false), true);
  assert.equal(periodoLojaValido('2026-01-31', '2026-01-01', false, false), false);
  assert.equal(periodoLojaValido('2026-01-01', '', true, false), false);
});

test('valores brasileiros são convertidos em centavos sem arredondamento', () => {
  assert.equal(decimalCentavos('R$ 1.234,56'), 123456);
  assert.equal(decimalCentavos('0,05'), 5);
  assert.equal(decimalCentavos('12'), 1200);
  assert.equal(decimalCentavos('12,345'), null);
  assert.equal(decimalCentavos('-1'), null);
  assert.equal(decimalCentavos(''), null);
  assert.equal(reaisDigitados(123456), '1234,56');
  assert.match(moedaLoja(123456), /1\.234,56/);
});

test('quantidades exigem inteiros positivos seguros', () => {
  assert.equal(inteiroPositivo('2'), 2);
  for (const valor of ['0', '-1', '1,5', '9007199254740992']) {
    assert.equal(inteiroPositivo(valor), null);
  }
});

test('consulta preserva filtros e datas respeitam o fuso', () => {
  const query = new URLSearchParams(
    consultaComissoes({
      page: 2,
      pessoaTipo: 'treinador',
      pessoaId: '42',
      status: 'pendente',
      inicio: '2026-01-01',
      fim: '2026-01-31',
    })
  );
  assert.equal(query.get('page'), '2');
  assert.equal(query.get('pessoaId'), '42');
  assert.equal(query.get('fim'), '2026-01-31');
  assert.match(dataLoja('2026-01-01T02:00:00Z', 'America/Sao_Paulo'), /31\/12\/2025/);
  assert.equal(dataLoja('invalida', 'UTC'), 'Data indisponível');
});

test('o filtro usa o catálogo todo e busca sem diferenciar caixa ou acento', () => {
  const outros = Array.from({ length: 12 }, (_, i) => ({ nome: 'Água de coco ' + i, saldo: 2 }));
  const semEstoque = { nome: 'Água mineral', saldo: 0 };
  const itens = [...outros, semEstoque, { nome: 'Coqueteleira', saldo: 3 }];
  const busca = filtrarProdutos(itens, '  AGUA  ', 'esgotados');
  assert.deepEqual(busca, { itens: [semEstoque], todos: 13, disponiveis: 12, esgotados: 1 });
  assert.equal(filtrarProdutos(itens, 'coco', 'disponiveis').itens.length, 12);
  assert.equal(filtrarProdutos(itens, '', 'todos').itens.length, 14);
  assert.deepEqual(filtrarProdutos(itens, 'inexistente', 'todos').itens, []);
});

test('a prévia do saldo aceita esgotar o produto e recusa déficit, fração e excesso', () => {
  assert.equal(saldoAposAjuste(12, '12', false), 0);
  assert.equal(saldoAposAjuste(12, '13', false), null);
  assert.equal(saldoAposAjuste(0, '1,5', true), null);
  assert.equal(saldoAposAjuste(999999999, '1', true), 1000000000);
  assert.equal(saldoAposAjuste(999999999, '2', true), null);
});

test('a venda só mostra subtotal em centavos para itens e quantidades disponíveis', () => {
  const produto = { precoCentavos: 1999, saldo: 3 };
  assert.equal(subtotalVenda(produto, '3'), 5997);
  for (const q of ['', '0', '-1', '1.1', '4']) assert.equal(subtotalVenda(produto, q), null);
  assert.equal(subtotalVenda(undefined, '1'), null);
  assert.equal(subtotalVenda({ ...produto, saldo: 1000002 }, '1000001'), null);
});
