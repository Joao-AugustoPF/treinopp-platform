import assert from 'node:assert/strict';
import test from 'node:test';

import { converterSugestao, entradaSugestao } from '../../src/features/treinos/sugestao-regras.ts';
import { prescricaoApi } from '../../src/features/treinos/regras.ts';

test('prévia é convertida em formulário editável com carga zero', () => {
  const modelo = {
    nome: 'Força',
    tipo: 'Força',
    frequenciaSemanal: 3,
    orientacoes: 'Técnica',
    exercicios: [
      {
        exercicioId: 2,
        nome: 'Supino',
        series: 3,
        repeticoes: 10,
        pesoGramas: 0,
        descansoSegundos: 90,
        orientacoes: 'Controlar',
      },
    ],
  };
  const form = converterSugestao(modelo);
  assert.equal(form.exercicios[0].carga, '0');
  assert.equal(form.exercicios[0].nome, 'Supino');
  form.exercicios[0].series = '4';
  assert.equal(prescricaoApi(form).exercicios[0].series, 4);
  assert.equal(modelo.exercicios[0].series, 3);
  assert.equal(converterSugestao(modelo).exercicios[0].series, '3');
  form.exercicios[0].descanso = '3601';
  assert.throws(() => prescricaoApi(form));
});

test('entrada aceita modelo sem aluno e rejeita limites e duplicatas', () => {
  const entrada = { objetivo: 'forca', nivel: 'iniciante', frequenciaSemanal: 3 };
  assert.equal(entradaSugestao(entrada).alunoId, undefined);
  assert.equal(entradaSugestao({ ...entrada, alunoId: 5 }).alunoId, 5);
  for (const frequenciaSemanal of [0, 8, 1.5, NaN])
    assert.throws(() => entradaSugestao({ ...entrada, frequenciaSemanal }));
  for (const exercicioIds of [[], [1, 1], [0], Array.from({ length: 101 }, (_, i) => i + 1)])
    assert.throws(() => entradaSugestao({ ...entrada, exercicioIds }));
  assert.throws(() => entradaSugestao({ ...entrada, alunoId: 0 }));
  assert.equal('historico' in entradaSugestao({ ...entrada, historico: 'ignorar' }), false);
});

import {
  aceitaExercicioSugestao,
  podeGerarSugestao,
} from '../../src/features/treinos/sugestao-regras.ts';

test('somente exercícios MoveKit podem restringir a sugestão', () => {
  assert.equal(aceitaExercicioSugestao({}), false);
  assert.equal(aceitaExercicioSugestao({ movekit: { id: 1 } }), true);
});

test('revisão bloqueia nova geração até descarte explícito', () => {
  assert.equal(podeGerarSugestao(true, false), false);
  assert.equal(podeGerarSugestao(true, true), false);
  assert.equal(podeGerarSugestao(false, true), false);
  assert.equal(podeGerarSugestao(false, false), true);
});
