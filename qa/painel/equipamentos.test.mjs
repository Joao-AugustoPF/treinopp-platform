import assert from 'node:assert/strict';
import test from 'node:test';

import {
  paginaValida,
  categoriaEquipamento,
  consultaEquipamentos,
  dadosEquipamento,
  tiposCategoria,
} from '../../src/features/treinos/equipamentos/regras.ts';

test('a última página desaparecida retorna à página anterior', () => {
  assert.equal(paginaValida(1, 6, 6), 0);
  assert.equal(paginaValida(2, 6, 12), 1);
  assert.equal(paginaValida(0, 6, 0), 0);
  assert.equal(paginaValida(1, 6, 7), 1);
});

test('categorias agrupam tipos e preservam registros antigos', () => {
  assert.equal(categoriaEquipamento('Halter'), 'Pesos livres');
  assert.equal(categoriaEquipamento('Banco'), 'Bancos');
  assert.equal(categoriaEquipamento(), 'Sem tipo');
  assert.ok(tiposCategoria('Pesos livres').includes('Halter'));
  assert.deepEqual(tiposCategoria('Sem tipo'), []);
});

test('consulta envia busca, ordem e tipos antes da paginação', () => {
  const params = new URLSearchParams(
    consultaEquipamentos(2, 6, '  halter ', 'Pesos livres', 'exercicios')
  );
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('pageSize'), '6');
  assert.equal(params.get('q'), 'halter');
  assert.equal(params.get('ordem'), 'exercicios');
  assert.ok(params.get('tipos')?.split(',').includes('Halter'));
  assert.equal(new URLSearchParams(consultaEquipamentos(0, 6, '', '', 'nome')).has('tipos'), false);
});

test('cadastro aceita nome livre sem tipo e rejeita nome inválido', () => {
  assert.deepEqual(dadosEquipamento('  Banco da sala  ', undefined, undefined), {
    nome: 'Banco da sala',
  });
  assert.deepEqual(dadosEquipamento('Meu halter', 'Halter', 'halter'), {
    nome: 'Meu halter',
    tipo: 'Halter',
    imagem: 'halter',
  });
  assert.throws(() => dadosEquipamento('  ', undefined, undefined));
  assert.throws(() => dadosEquipamento('x'.repeat(161), undefined, undefined));
});
