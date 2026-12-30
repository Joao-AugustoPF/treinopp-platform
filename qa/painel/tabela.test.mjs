import assert from 'node:assert/strict';
import test from 'node:test';

import { criarTabela, mudarTabela } from '../../src/hooks/tabela.ts';

test('a tabela começa na página zero e permite avançar e voltar', () => {
  const inicial = criarTabela('alunos');
  assert.deepEqual(inicial.pagination, { page: 0, pageSize: 10 });
  const segunda = mudarTabela(inicial, { tipo: 'pagina', valor: { page: 1, pageSize: 10 } });
  assert.equal(segunda.pagination.page, 1);
  const terceira = mudarTabela(segunda, { tipo: 'pagina', valor: { page: 2, pageSize: 10 } });
  assert.equal(terceira.pagination.page, 2);
  assert.equal(mudarTabela(terceira, { tipo: 'pagina', valor: { page: 1, pageSize: 10 } }).pagination.page, 1);
  assert.equal(inicial.pagination.page, 0);
});

test('busca, filtro, ordenação e tamanho reiniciam a página quando mudam', () => {
  const inicial = criarTabela('busca', [{ field: 'Nome', sort: 'asc' }]);
  const segunda = mudarTabela(inicial, { tipo: 'pagina', valor: { page: 2, pageSize: 10 } });
  for (const mudanca of [
    { tipo: 'criterios', valor: 'nova busca' },
    { tipo: 'ordenacao', valor: [{ field: 'Nome', sort: 'desc' }] },
    { tipo: 'filtros', valor: { items: [{ field: 'Status', operator: 'equals', value: 'ativo' }] } },
    { tipo: 'pagina', valor: { page: 2, pageSize: 20 } },
  ]) {
    assert.equal(mudarTabela(segunda, mudanca).pagination.page, 0);
  }
  assert.equal(mudarTabela(segunda, { tipo: 'criterios', valor: 'busca' }).pagination.page, 2);
  assert.equal(mudarTabela(segunda, { tipo: 'ordenacao', valor: inicial.sort }).pagination.page, 2);
  assert.equal(mudarTabela(segunda, { tipo: 'filtros', valor: { items: [] } }).pagination.page, 2);
});

test('seleção e visibilidade não interrompem a paginação', () => {
  const segunda = mudarTabela(criarTabela('planos'), { tipo: 'pagina', valor: { page: 1, pageSize: 10 } });
  const selecao = { type: 'include', ids: new Set(['42']) };
  const selecionada = mudarTabela(segunda, { tipo: 'selecao', valor: selecao });
  const visivel = mudarTabela(selecionada, { tipo: 'visibilidade', valor: { Nome: false } });
  assert.equal(visivel.pagination.page, 1);
  assert.deepEqual(visivel.selectedIds, selecao);
  assert.deepEqual(visivel.visibleColumns, { Nome: false });
  assert.equal(segunda.selectedIds.ids.size, 0);
  assert.equal(mudarTabela(visivel, { tipo: 'criterios', valor: 'outra academia' }).selectedIds.ids.size, 0);
});
