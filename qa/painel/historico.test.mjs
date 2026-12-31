import assert from 'node:assert/strict';
import test from 'node:test';

import {
  chaveRegistro,
  compararHistorico,
  consultaHistorico,
  consultaAlunosHistorico,
  acessoHistoricoConfirmado,
} from '../../src/features/central/historico/comparacao.ts';

const avaliacao = (id, data, metricas) => ({
  id, data, tipo: 'avaliacao', metricas, respostas: [], pontos: [],
});
const peso = (valor) => ({ tipo: 'weight', unidade: 'kg', valor });

test('compara medidas reais por tipo e unidade em ordem cronológica', () => {
  const antes = avaliacao(1, '2025-01-10T12:00:00Z', [peso(70), { tipo: 'waist_circ', unidade: 'cm', valor: 80 }]);
  const depois = avaliacao(2, '2025-02-10T12:00:00Z', [peso(72.5)]);
  const result = compararHistorico(depois, antes);
  assert.equal(result.antes.id, 1);
  assert.deepEqual(result.metricas.find((m) => m.tipo === 'weight'), {
    tipo: 'weight', unidade: 'kg', antes: 70, depois: 72.5, variacao: 2.5,
  });
  assert.deepEqual(result.metricas.find((m) => m.tipo === 'waist_circ'), {
    tipo: 'waist_circ', unidade: 'cm', antes: 80, depois: null, variacao: null,
  });
  assert.throws(() => compararHistorico(antes, antes));
  assert.throws(() => compararHistorico(antes, { ...depois, tipo: 'triagem' }));
  assert.notEqual(chaveRegistro(antes), chaveRegistro({ ...antes, tipo: 'triagem' }));
});

test('triagens mantêm respostas ausentes sem inferir sintomas', () => {
  const a = { id: 1, tipo: 'triagem', data: '2025-01-01T12:00:00Z', metricas: [], pontos: [], respostas: [{ campo: 'Sensações', resposta: 'Sim' }] };
  const b = { ...a, id: 2, data: '2025-02-01T12:00:00Z', respostas: [] };
  assert.deepEqual(compararHistorico(a, b).respostas, [{ campo: 'Sensações', antes: 'Sim', depois: null }]);
});

test('busca e histórico enviam filtros e páginas válidos', () => {
  const busca = new URLSearchParams(consultaAlunosHistorico(2, ' Ana & Bia '));
  assert.equal(busca.get('q'), 'Ana & Bia');
  assert.equal(busca.get('page'), '2');
  const historico = new URLSearchParams(consultaHistorico(0, 10, 'triagem'));
  assert.equal(historico.get('tipo'), 'triagem');
  assert.equal(historico.get('pageSize'), '10');
  assert.throws(() => consultaHistorico(-1, 10));
  assert.throws(() => consultaHistorico(0, 10, 'outro'));
  assert.throws(() => consultaAlunosHistorico(0, 'x'.repeat(161)));
});

test('dados em cache não liberam a comparação durante revalidação ou erro', () => {
  const consulta = { data: { items: [], total: 0 }, isValidating: false };
  assert.equal(acessoHistoricoConfirmado(consulta, false), true);
  assert.equal(acessoHistoricoConfirmado({ ...consulta, isValidating: true }, false), false);
  assert.equal(acessoHistoricoConfirmado({ ...consulta, error: new Error('Acesso negado') }, false), false);
  assert.equal(acessoHistoricoConfirmado(consulta, true), false);
  assert.equal(acessoHistoricoConfirmado({ isValidating: false }, false), false);
});
