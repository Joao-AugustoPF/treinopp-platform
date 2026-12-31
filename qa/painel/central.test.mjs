import assert from 'node:assert/strict';
import test from 'node:test';

import {
  abasDaCentral,
  consolidar,
  proporcao,
  consultarCarteira,
  descreverAcao,
} from '../../src/features/central/gestao/regras.ts';

test('central separa carteira, gestão e redes pelo papel e espaço', () => {
  const keys = (p, t) => abasDaCentral(p, t).map(([k]) => k);
  assert.deepEqual(keys('TRAINER', 'academia'), ['alunos', 'agenda', 'historico']);
  assert.ok(keys('OWNER', 'academia').includes('rede'));
  assert.ok(!keys('OWNER', 'personal').includes('rede'));
  assert.ok(keys('OWNER', 'personal').includes('comissoes'));
  for (const papel of ['USER', 'SUPPORT', undefined]) assert.deepEqual(keys(papel, 'academia'), []);
});

test('taxas ponderadas e centavos preservam unidades com bases diferentes', () => {
  const u = {
    mensalidadesCentavos: 1090,
    vendasCentavos: 100,
    atrasoCentavos: 930,
    base: 1,
    retidos: 1,
    vencidas: 3,
    emAtraso: 2,
    reservas: 2,
    vagas: 5,
    aulas: 1,
  };
  const t = consolidar([u, { ...u, base: 99, retidos: 0, mensalidadesCentavos: -100 }]);
  assert.equal(proporcao(t.retidos, t.base), '1%');
  assert.equal(proporcao(t.base - t.retidos, t.base), '99%');
  assert.equal(t.mensalidadesCentavos + t.vendasCentavos, 1190);
  assert.equal(proporcao(0, 0), '—');
  assert.equal(proporcao(0, 1), '0%');
  assert.equal(t.atrasoCentavos, 1860);
});

test('a busca mantém os filtros e a trilha omite nomes de parâmetros', () => {
  const params = new URLSearchParams(consultarCarteira(' Ana & Lia ', 'retornos', 2).split('?')[1]);
  assert.equal(params.get('q'), 'Ana & Lia');
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('filtro'), 'retornos');
  assert.deepEqual(descreverAcao({ metodo: 'PUT', rota: 'alunos/{alunoId}/triagem' }), {
    modulo: 'Alunos · Triagem',
    acao: 'Atualização',
  });
});
