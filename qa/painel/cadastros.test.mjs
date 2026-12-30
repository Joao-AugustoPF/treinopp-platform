import test from 'node:test';
import assert from 'node:assert/strict';
import { academiaDoVinculo } from '../../src/types/vinculo.ts';

const vinculo = { academiaId: 8, nome: 'Academia', papeis: ['admin'] };
const conta = { id: 3, vinculos: [vinculo] };
const selecao = { accountId: 3, academyId: 8, role: 'OWNER' };

test('caminhos e caches exigem vínculo atual da conta, academia e papel', () => {
  assert.equal(academiaDoVinculo(selecao, conta, vinculo), '8');
  assert.equal(academiaDoVinculo(null, conta, vinculo), undefined);
  assert.equal(academiaDoVinculo(selecao, null, vinculo), undefined);
  assert.equal(academiaDoVinculo(selecao, conta, null), undefined);
  assert.equal(academiaDoVinculo({ ...selecao, accountId: 4 }, conta, vinculo), undefined);
  assert.equal(academiaDoVinculo({ ...selecao, academyId: 9 }, conta, vinculo), undefined);
  assert.equal(academiaDoVinculo({ ...selecao, role: 'SUPPORT' }, conta, vinculo), undefined);
  assert.equal(academiaDoVinculo(selecao, { ...conta, vinculos: [] }, vinculo), undefined);
});
