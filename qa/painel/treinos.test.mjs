import assert from 'node:assert/strict';
import test from 'node:test';
import { urlMidiaLocal } from '../../src/lib/midia.ts';

import {
  cargaEmGramas,
  cargaEmKg,
  consultaExercicios,
  consultaAlunosTreino,
  formularioPrescricao,
  frequenciaSemanal,
  incluirExercicios,
  moverExercicio,
  ErroExercicio,
  prescricaoApi,
  podeAtribuir,
  podeEditarExercicio,
  podeConcluir,
} from '../../src/features/treinos/regras.ts';

test('carga em kg preserva cada grama e rejeita valores inválidos', () => {
  for (const gramas of [0, 1, 12345, 2000000]) {
    assert.equal(cargaEmGramas(cargaEmKg(gramas)), gramas);
  }
  for (const valor of ['', '-1', '1.0001', '2000.001', 'NaN', '1e2']) {
    assert.throws(() => cargaEmGramas(valor));
  }
  assert.equal(cargaEmGramas('12,345'), 12345);
});

test('consulta remota usa páginas a partir de zero e escapa a busca', () => {
  const params = new URLSearchParams(consultaExercicios(2, 20, '  supino & barra '));
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('pageSize'), '20');
  assert.equal(params.get('q'), 'supino & barra');
});

test('dificuldade é enviada junto com busca e paginação ao servidor', () => {
  const params = new URLSearchParams(consultaExercicios(0, 25, 'supino & barra', 'Avançado'));
  assert.equal(params.get('page'), '0');
  assert.equal(params.get('pageSize'), '25');
  assert.equal(params.get('q'), 'supino & barra');
  assert.equal(params.get('dificuldade'), 'Avançado');
  assert.equal(new URLSearchParams(consultaExercicios(1, 10, '')).has('dificuldade'), false);
});

test('busca de alunos limita a consulta ao treinador ativo e bloqueia vínculo ausente', () => {
  const consulta = consultaAlunosTreino(2, 10, ' Ana ', true, 'TRAINER', 17);
  const params = new URLSearchParams(consulta);
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('q'), 'Ana');
  assert.equal(params.get('status'), 'ativo');
  assert.equal(params.get('treinadorId'), '17');
  assert.equal(consultaAlunosTreino(0, 10, '', false, 'TRAINER', undefined), null);
  assert.equal(consultaAlunosTreino(0, 10, '', false, 'TRAINER', 0), null);
  assert.equal(
    new URLSearchParams(consultaAlunosTreino(0, 10, '', false, 'OWNER', 17)).has('treinadorId'),
    false
  );
});

test('prescrição editada é uma cópia e mantém valores e referências', () => {
  const original = {
    nome: 'A',
    tipo: 'Força',
    frequenciaSemanal: 3,
    orientacoes: 'Devagar',
    exercicios: [
      {
        exercicioId: 4,
        nome: 'Remada',
        series: 3,
        repeticoes: 8,
        pesoGramas: 12345,
        descansoSegundos: 90,
        equipamentoId: 9,
      },
    ],
  };
  const form = formularioPrescricao(original);
  form.exercicios[0].series = '4';
  assert.equal(original.exercicios[0].series, 3);
  const body = prescricaoApi(form);
  assert.equal(body.exercicios[0].pesoGramas, 12345);
  assert.equal(body.exercicios[0].equipamentoId, 9);
  assert.equal(body.exercicios[0].series, 4);
  assert.throws(() => prescricaoApi({ ...form, exercicios: [] }));
  assert.throws(() =>
    prescricaoApi({ ...form, exercicios: [...form.exercicios, ...form.exercicios] })
  );
  assert.throws(() =>
    prescricaoApi({ ...form, exercicios: [{ ...form.exercicios[0], series: '0' }] })
  );
});

test('mídia aceita somente a capacidade relativa do arquivo esperado', () => {
  const token = 'a'.repeat(43);
  assert.equal(urlMidiaLocal('/midia/12?t=' + token, 12), '/api/midia/12/?t=' + token);
  for (const url of [
    'https://exemplo.com/midia/12?t=' + token,
    '//evil/midia/12',
    '/midia/13?t=' + token,
    '/midia/12?t=x',
    '/midia/12?t=' + token + '&x=1',
    '/api/midia/../12?t=' + token,
  ]) {
    assert.throws(() => urlMidiaLocal(url, 12));
  }
});

test('atribuição respeita vínculo e aluno ativo, edição preserva séries realizadas', () => {
  const aluno = { status: 'ativo', treinadorId: 7 };
  assert.equal(podeAtribuir('OWNER', undefined, aluno), true);
  assert.equal(podeAtribuir('TRAINER', 7, aluno), true);
  assert.equal(podeAtribuir('TRAINER', 8, aluno), false);
  assert.equal(podeAtribuir('OWNER', undefined, { ...aluno, status: 'inativo' }), false);
  assert.equal(podeAtribuir('USER', 7, aluno), false);
  const feitas = [{ exercicioId: 4, serie: 2 }];
  assert.equal(podeEditarExercicio(4, 1, feitas), false);
  assert.equal(podeEditarExercicio(4, 2, feitas), true);
  assert.equal(podeConcluir([{ exercicioId: 4, series: 2 }], feitas), false);
  assert.equal(podeConcluir([{ exercicioId: 4, series: 1 }], [{ exercicioId: 4, serie: 1 }]), true);
});

test('montagem preserva a ordem, descarta duplicatas e mantém os vínculos na troca', () => {
  const inicial = formularioPrescricao({
    nome: 'Mobilidade',
    exercicios: [
      {
        exercicioId: 15,
        nome: 'Alongamento',
        series: 1,
        repeticoes: 6,
        pesoGramas: 0,
        equipamentoId: 88,
      },
    ],
  });
  const itens = incluirExercicios(inicial.exercicios, [
    { id: 15, nome: 'Repetido' },
    { id: 9, nome: 'Remada', movekit: { principais: ['Costas'] } },
    { id: 9, nome: 'Repetido' },
    { id: 7, nome: 'Rosca' },
  ]);
  const ordem = moverExercicio(itens, 0, 1);
  const body = prescricaoApi({ ...inicial, exercicios: ordem });
  assert.deepEqual(
    body.exercicios.map((e) => e.exercicioId),
    [9, 15, 7]
  );
  assert.equal(body.exercicios[1].equipamentoId, 88);
  assert.equal('movekit' in body.exercicios[0], false);
  assert.equal('equipamentoId' in body.exercicios[0], false);
  assert.equal(body.exercicios[0].series, 3);
  assert.equal(body.exercicios[0].repeticoes, 10);
  assert.equal(body.exercicios[0].descansoSegundos, 60);
  assert.equal(inicial.exercicios.length, 1);
  assert.equal(itens[0].exercicioId, 15);
  assert.deepEqual(moverExercicio(ordem, 1, -1), itens);
  assert.deepEqual(moverExercicio(itens, 0, -1), itens);
  assert.deepEqual(moverExercicio(itens, 2, 1), itens);
});

test('edição identifica o exercício inválido e conserva os limites da prescrição', () => {
  const form = formularioPrescricao();
  form.nome = 'Treino';
  form.exercicios = incluirExercicios(
    [],
    Array.from({ length: 100 }, (_, i) => ({ id: i + 1, nome: 'Exercício ' + (i + 1) }))
  );
  assert.equal(prescricaoApi(form).exercicios.length, 100);
  assert.throws(() =>
    prescricaoApi({
      ...form,
      exercicios: incluirExercicios(form.exercicios, [{ id: 101, nome: 'Extra' }]),
    })
  );
  for (const invalido of [
    { series: '0' },
    { repeticoes: '1001' },
    { carga: '-5' },
    { descanso: '3601' },
  ]) {
    const exercicios = form.exercicios.map((item, i) =>
      i === 7 ? { ...item, ...invalido } : item
    );
    assert.throws(
      () => prescricaoApi({ ...form, exercicios }),
      (e) => e instanceof ErroExercicio && e.exercicioId === 8 && e.message.includes('Exercício 8')
    );
  }
  assert.equal(frequenciaSemanal(0), 'Frequência livre');
  assert.equal(prescricaoApi(form).frequenciaSemanal, 0);
  assert.equal(frequenciaSemanal(7), '7× por semana');
  assert.throws(() => prescricaoApi({ ...form, frequencia: '8' }));
});
