import assert from 'node:assert/strict';
import test from 'node:test';

import { podeEntrarNaFila } from '../../src/features/aulas/aulas-dados.ts';
import { consultaAgendaCentral, ocupacaoAula, podeCriarAulaCentral } from '../../src/features/central/agenda/agenda-dados.ts';

test('agenda central limita treinador às próprias aulas e exige vínculo', () => {
  const agora = Date.parse('2026-12-01T12:00:00Z');
  const trainer = new URLSearchParams(consultaAgendaCentral('TRAINER', 42, agora, 2));
  assert.equal(trainer.get('treinadorId'), '42');
  assert.equal(trainer.get('proximas'), 'true');
  assert.equal(trainer.get('page'), '2');
  assert.equal(trainer.get('inicio'), '2026-12-01T12:00:00.000Z');
  assert.equal(trainer.get('fim'), '2026-12-31T12:00:00.000Z');
  assert.equal(new URLSearchParams(consultaAgendaCentral('OWNER', null, agora, 0)).has('treinadorId'), false);
  for (const papel of ['USER', 'SUPPORT']) assert.equal(consultaAgendaCentral(papel, 42, agora, 0), null);
  assert.equal(consultaAgendaCentral('TRAINER', null, agora, 0), null);
});

test('ocupação usa vagas informadas e não fica negativa', () => {
  assert.equal(ocupacaoAula(4, 1), 3);
  assert.equal(ocupacaoAula(4, 8), 0);
  assert.equal(ocupacaoAula(4, -1), 4);
});

test('fila aceita apenas aulas futuras, ativas e cheias', () => {
  const agora = Date.parse('2026-12-01T12:00:00Z');
  const aula = { status: 'scheduled', inicio: '2026-12-01T13:00:00Z', vagas: 0 };
  assert.equal(podeEntrarNaFila(aula, agora), true);
  assert.equal(podeEntrarNaFila({ ...aula, status: 'confirmed' }, agora), true);
  for (const status of ['cancelled', 'in_progress', 'completed'])
    assert.equal(podeEntrarNaFila({ ...aula, status }, agora), false);
  assert.equal(podeEntrarNaFila({ ...aula, inicio: '2026-12-01T12:00:00Z' }, agora), false);
  assert.equal(podeEntrarNaFila({ ...aula, vagas: 1 }, agora), false);
});

test('somente o administrador cria aulas na central', () => {
  assert.equal(podeCriarAulaCentral('OWNER'), true);
  for (const papel of ['TRAINER', 'SUPPORT', 'USER', '']) assert.equal(podeCriarAulaCentral(papel), false);
});
