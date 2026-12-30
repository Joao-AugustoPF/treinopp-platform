import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dashboardQueries,
  dashboardRoutes,
  ocupacaoAula,
  upcomingEvents,
} from '../../src/sections/overview/app/dashboard-data.ts';

test('acompanhamento e financeiro permanecem restritos ao administrador', () => {
  for (const role of ['SUPPORT', 'TRAINER', 'USER', undefined]) {
    assert.ok(!dashboardQueries(role, 12, Date.now()).some((query) => query.key === 'inactive'));
  }
  assert.ok(dashboardRoutes.monitoring.startsWith('/acompanhamento/'));
});

test('consulta de acompanhamento aceita três itens e mantém o padrão de um', () => {
  const consulta = (options) =>
    dashboardQueries('OWNER', null, Date.now(), options).find((query) => query.key === 'inactive');
  assert.equal(new URLSearchParams(consulta().path.split('?')[1]).get('pageSize'), '1');
  const filtros = new URLSearchParams(consulta({ pageSizeInativos: 3 }).path.split('?')[1]);
  assert.equal(filtros.get('pageSize'), '3');
  assert.equal(filtros.get('dias'), '14');
  assert.equal(filtros.get('page'), '0');
});

test('ocupação inválida não produz percentual e compromissos cancelados não aparecem', () => {
  assert.equal(ocupacaoAula({ capacidade: 5, vagas: -1 }), null);
  const now = Date.parse('2026-12-22T12:00:00Z');
  const evento = { id: 1, inicio: '2026-12-22T13:00:00Z', canceladaEm: '2026-12-22T12:00:00Z' };
  assert.deepEqual(upcomingEvents([evento], now), []);
});
