import test from 'node:test';
import assert from 'node:assert/strict';

import { fusos, nomeFuso } from '../../src/features/academias/fusos.ts';
import { validarFuso, coordenada } from '../../src/features/academias/gestao-regras.ts';

test('cidades oferecem fusos IANA válidos e preservam identificadores anteriores', () => {
  for (const { id, cidade } of fusos) {
    assert.equal(validarFuso(id), true);
    assert.equal(nomeFuso(id), cidade);
  }
  assert.equal(nomeFuso('Europe/Lisbon'), 'Europe/Lisbon');
  assert.equal(validarFuso('Fuso/inexistente'), false);
});

test('coordenadas aceitam zero e negativos e rejeitam limites inválidos', () => {
  assert.equal(coordenada('0', 90), 0);
  assert.equal(coordenada('-23,5', 90), -23.5);
  assert.equal(coordenada('', 180), undefined);
  assert.throws(() => coordenada('91', 90));
  assert.throws(() => coordenada('abc', 180));
});
