import test from 'node:test';
import assert from 'node:assert/strict';

import {
  dashboardNavigation,
  dashboardRoutes,
} from '../../src/sections/overview/app/dashboard-data.ts';

test('agrupa destinos por rotina sem grupos vazios nem links duplicados', () => {
  for (const role of ['OWNER', 'SUPPORT', 'TRAINER', 'USER']) {
    const groups = dashboardNavigation(role, 42);
    assert.ok(groups.every((group) => group.items.length > 0));
    const paths = groups.flatMap((group) => group.items.map((item) => item.path));
    assert.equal(new Set(paths).size, paths.length);
    assert.deepEqual(
      groups.map((group) => group.subheader),
      role === 'OWNER'
        ? ['Operação', 'Comunicação', 'Gestão', 'Conta']
        : ['Operação', 'Comunicação', 'Conta']
    );
    const communication = groups.find((group) => group.subheader === 'Comunicação');
    for (const path of [dashboardRoutes.channels, dashboardRoutes.automations]) {
      assert.equal(
        communication.items.some((item) => item.path === path),
        role === 'OWNER'
      );
    }
    assert.equal(
      communication.items.some((item) => item.path === dashboardRoutes.ai),
      role !== 'USER'
    );
    assert.ok(communication.items.some((item) => item.path === dashboardRoutes.notifications));
    assert.equal(
      communication.items.some((item) => item.path === dashboardRoutes.inbox),
      role !== 'USER'
    );
    assert.equal(paths.includes(dashboardRoutes.agenda(42)), role === 'TRAINER');
    assert.equal(paths.includes(dashboardRoutes.evaluations(42)), role === 'TRAINER');
  }
  assert.deepEqual(dashboardNavigation(undefined), []);
});
