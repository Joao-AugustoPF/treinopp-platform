import test from 'node:test';
import assert from 'node:assert/strict';

import {
  editarReaisExibidos,
  normalizarReais,
  textoReaisEmEdicao,
  formatarReaisDigitados,
} from '../../src/components/campos-br/reais.ts';
import { precoDigitadoEmReais } from '../../src/features/gym-plans/preco-plano.ts';
import { centavosDeTexto } from '../../src/features/caixa/caixa-regras.ts';

test('valores preservam centavos ao formatar e colar', () => {
  for (const [entrada, exibicao, centavos] of [
    ['119', '119,00', 11900],
    ['19.9', '19,90', 1990],
    ['0,01', '0,01', 1],
    ['R$ 1.234,56', '1.234,56', 123456],
    ['1.234,56', '1.234,56', 123456],
  ]) {
    for (const texto of [entrada, formatarReaisDigitados(entrada)]) {
      const normalizado = normalizarReais(texto);
      assert.equal(centavosDeTexto(normalizado), centavos);
      assert.equal(Math.round(precoDigitadoEmReais(normalizado) * 100), centavos);
    }
    assert.equal(formatarReaisDigitados(entrada), exibicao);
  }
});

test('valores inválidos não viram valores válidos na formatação', () => {
  for (const entrada of [
    '',
    '0',
    '-1',
    '+2',
    '1,001',
    '1.234',
    '1,2,3',
    '1e3',
    '90071992547410',
    'R$ 1.23,45',
  ]) {
    for (const texto of [entrada, formatarReaisDigitados(entrada)]) {
      assert.throws(() => centavosDeTexto(normalizarReais(texto)));
      assert.ok(Number.isNaN(precoDigitadoEmReais(normalizarReais(texto))));
    }
  }
});

test('colagens inequívocas entram sem símbolo e agrupamento, preservando edição comum', () => {
  assert.equal(textoReaisEmEdicao('R$ 1.234,56'), '1234,56');
  assert.equal(textoReaisEmEdicao('1.234,56'), '1234,56');
  assert.equal(textoReaisEmEdicao('R$ 129,9'), '129,9');
  assert.equal(formatarReaisDigitados(textoReaisEmEdicao('R$ 129,9')), '129,90');
  for (const texto of ['129 ', '1.', '1.234', 'R$ 1.23,45', '1,001'])
    assert.equal(textoReaisEmEdicao(texto), texto);
});

test('substituição integral preserva o decimal e não presume milhares', () => {
  const colagemInvalida = editarReaisExibidos('', '1.23,56', 7).texto;
  assert.equal(colagemInvalida, '1.23,56');
  assert.ok(Number.isNaN(precoDigitadoEmReais(colagemInvalida)));
  assert.equal(editarReaisExibidos('119,00', '129.9', 5).texto, '129.9');
  assert.equal(editarReaisExibidos('1.234,56', '1.23', 4).texto, '1.23');
  const ambiguo = editarReaisExibidos('1.234,56', '1.234', 5).texto;
  assert.equal(ambiguo, '1.234');
  assert.ok(Number.isNaN(precoDigitadoEmReais(ambiguo)));
  assert.deepEqual(editarReaisExibidos('1.234,56', '1.934,56', 3), {
    texto: '1934,56',
    cursor: 2,
  });
  assert.deepEqual(editarReaisExibidos('123,45', '193,45', 2), { texto: '193,45', cursor: 2 });
});
