import assert from 'node:assert/strict';
import test from 'node:test';

import { horarioLocal, instanteDaAcademia } from '../../src/lib/horarios.ts';

test('agenda respeita o fuso da academia mesmo na virada de ano', () => {
  const inicio = '2027-01-01T03:30:00.000Z';
  assert.equal(horarioLocal(inicio, 'America/Sao_Paulo'), '2027-01-01T00:30');
  assert.equal(horarioLocal(new Date(inicio), 'America/Rio_Branco'), '2026-12-31T22:30');
  assert.equal(instanteDaAcademia('2026-12-31T22:30', 'America/Rio_Branco'), inicio);
  assert.equal(horarioLocal('2026-12-31T22:30:00-05:00', 'America/Sao_Paulo'), '2027-01-01T00:30');
});

test('rejeita hora sem deslocamento na leitura, datas inválidas e hora local inexistente', () => {
  assert.throws(() => horarioLocal('2026-12-21T12:30', 'America/Sao_Paulo'));
  for (const local of ['2026-02-29T11:20', '2026-05-03T24:00', '2026-13-01T10:00', '2026-12-21']) {
    assert.throws(() => instanteDaAcademia(local, 'America/Sao_Paulo'));
  }
  assert.throws(() => instanteDaAcademia('2026-03-08T02:30', 'America/New_York'));
});
