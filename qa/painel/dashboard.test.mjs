import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  dashboardNavigation,
  dashboardQueries,
  dashboardRoutes,
  chaveEventoDashboard,
  escalaCaixa,
  ocupacaoAula,
  podeConsultarCaixa,
  upcomingEvents,
} from '../../src/sections/overview/app/dashboard-data.ts';

const now = Date.parse('2026-12-22T12:00:00Z');
const pathsFor = (role, id) =>
  dashboardNavigation(role, id).flatMap((group) => group.items.map((item) => item.path));

test('menu contém apenas destinos reais permitidos ao papel selecionado', () => {
  for (const role of ['OWNER', 'SUPPORT', 'TRAINER', 'USER']) {
    const paths = pathsFor(role, 42);
    for (const path of [
      dashboardRoutes.home,
      dashboardRoutes.account,
      dashboardRoutes.notifications,
      dashboardRoutes.community,
    ]) {
      assert.ok(paths.includes(path), role + ' deve acessar ' + path);
    }
    for (const path of paths) {
      const route = path.replace(/^\/treinador\/42\//, '/treinador/[id]/');
      assert.ok(existsSync('src/app/(private)' + route + 'page.tsx'), route);
    }
    assert.equal(paths.includes(dashboardRoutes.plans), role === 'OWNER');
    assert.equal(paths.includes(dashboardRoutes.central), role === 'OWNER' || role === 'TRAINER');
    assert.equal(paths.includes(dashboardRoutes.monitoring), role !== 'USER');
    assert.equal(paths.includes(dashboardRoutes.inbox), role !== 'USER');
    assert.equal(paths.includes(dashboardRoutes.cash), role === 'OWNER');
    assert.equal(paths.includes(dashboardRoutes.ai), role !== 'USER');
    assert.equal(paths.includes(dashboardRoutes.team), role === 'OWNER');
    assert.equal(paths.includes(dashboardRoutes.workouts), role === 'OWNER' || role === 'TRAINER');
    assert.equal(paths.includes(dashboardRoutes.students), role !== 'USER');
    assert.equal(paths.includes(dashboardRoutes.classes), role !== 'USER');
    assert.equal(paths.includes(dashboardRoutes.trainers), role === 'OWNER' || role === 'SUPPORT');
  }
  assert.deepEqual(pathsFor(undefined), []);
});

test('o perfil do personal preserva a rota de gestão do espaço', () => {
  const link = (tipo) =>
    dashboardNavigation('OWNER', 42, tipo)
      .flatMap((group) => group.items)
      .find((item) => item.path === dashboardRoutes.academy);
  assert.equal(link('personal').title, 'Meu espaço');
  assert.equal(link('academia').title, 'Minha academia');
});

test('agenda e avaliações usam o treinador do vínculo e desaparecem sem associação', () => {
  assert.ok(pathsFor('TRAINER', 42).includes('/treinador/42/agenda/'));
  assert.ok(pathsFor('TRAINER', 42).includes('/treinador/42/avaliacoes/'));
  for (const role of ['OWNER', 'SUPPORT', 'USER']) {
    assert.ok(!pathsFor(role, 42).includes('/treinador/42/agenda/'));
  }
  for (const id of [undefined, null, 0, -1, NaN]) {
    assert.ok(!pathsFor('TRAINER', id).some((path) => path.includes('/agenda/')));
    assert.deepEqual(dashboardQueries('TRAINER', id, now), []);
  }
});

test('consultas usam paginação pequena, período e filtros do papel', () => {
  const student = dashboardQueries('USER', 42, now);
  assert.equal(student.length, 1);
  const studentParams = new URLSearchParams(student[0].path.split('?')[1]);
  assert.equal(studentParams.get('inicio'), new Date(now).toISOString());
  assert.equal(studentParams.get('cancelada'), 'false');
  assert.equal(studentParams.get('pageSize'), '5');
  const trainer = dashboardQueries('TRAINER', 42, now);
  assert.match(trainer[0].path, /treinadorId=42/);
  assert.match(trainer[1].path, /^\/treinadores\/42\/agenda\?/);
  for (const query of dashboardQueries('OWNER', null, now)) {
    const params = new URLSearchParams(query.path.split('?')[1]);
    assert.equal(params.get('page'), '0');
    assert.ok(Number(params.get('pageSize')) <= 5);
  }
  for (const role of ['OWNER', 'SUPPORT']) {
    const queries = dashboardQueries(role, null, now);
    const classes = queries.find((query) => query.key === 'classes');
    assert.equal(new URLSearchParams(classes.path.split('?')[1]).get('proximas'), 'true');
    assert.ok(
      queries
        .filter((query) => query.key !== 'classes')
        .every((query) => !query.path.includes('proximas'))
    );
  }
  assert.ok(
    dashboardQueries('TRAINER', 42, now).every((query) => !query.path.includes('proximas'))
  );
  assert.ok(!dashboardQueries('SUPPORT', null, now).some((q) => q.key === 'trainers'));
});

test('avaliação sem nome permanece na lista de horários', () => {
  const avaliacao = {
    id: 7,
    tipo: 'avaliacao',
    inicio: '2026-12-23T12:00:00Z',
    fim: '2026-12-23T13:00:00Z',
    local: 'Sala',
  };
  assert.deepEqual(upcomingEvents([avaliacao], now), [avaliacao]);
});

test('horários excluem cancelados, concluídos, passados e datas inválidas', () => {
  const event = (id, inicio, extra = {}) => ({
    id,
    inicio,
    fim: inicio,
    nome: 'Horário',
    local: 'Sala',
    ...extra,
  });
  const items = [
    event(1, '2026-12-24T12:00:00Z'),
    event(2, '2026-12-23T12:00:00Z'),
    event(3, '2026-12-23T12:00:00Z', { cancelada: true }),
    event(4, '2026-12-23T12:00:00Z', { status: 'completed' }),
    event(5, '2026-12-20T12:00:00Z'),
    event(6, 'inválida'),
  ];
  assert.deepEqual(
    upcomingEvents(items, now).map((item) => item.id),
    [2, 1]
  );
  assert.equal(items[0].id, 1);
});

test('inativos e caixa são exclusivos do administrador', () => {
  for (const role of ['OWNER', 'SUPPORT', 'TRAINER', 'USER']) {
    assert.equal(
      dashboardQueries(role, 42, now).some((q) => q.key === 'inactive'),
      role === 'OWNER'
    );
    assert.equal(podeConsultarCaixa(role), role === 'OWNER');
  }
  assert.equal(
    dashboardQueries('OWNER', null, now).find((q) => q.key === 'inactive').path,
    '/acompanhamento/inativos?dias=14&page=0&pageSize=1'
  );
});

test('ocupação usa apenas capacidade e vagas válidas de aulas', () => {
  assert.deepEqual(ocupacaoAula({ capacidade: 10, vagas: 3 }), {
    ocupadas: 7,
    capacidade: 10,
    percentual: 70,
  });
  assert.equal(ocupacaoAula({ capacidade: 0, vagas: 0 }), null);
  assert.equal(ocupacaoAula({ capacidade: 5, vagas: 6 }), null);
  assert.equal(ocupacaoAula({ tipo: 'avaliacao' }), null);
});

test('caixa compara valores na mesma escala e trata mês zerado', () => {
  assert.deepEqual(
    escalaCaixa({
      recebimentosCentavos: 100,
      despesasCentavos: 200,
      estornosCentavos: 50,
      saldoLiquidoCentavos: -150,
    }),
    [50, 100, 25]
  );
  assert.deepEqual(
    escalaCaixa({
      recebimentosCentavos: 0,
      despesasCentavos: 0,
      estornosCentavos: 0,
      saldoLiquidoCentavos: 0,
    }),
    [0, 0, 0]
  );
});

test('chaves distinguem avaliações e aulas com o mesmo identificador e horário', () => {
  const horario = { id: 7, inicio: '2026-12-23T12:00:00Z' };
  assert.notEqual(
    chaveEventoDashboard({ ...horario, tipo: 'avaliacao' }),
    chaveEventoDashboard({ ...horario, tipo: 'aula' })
  );
});
