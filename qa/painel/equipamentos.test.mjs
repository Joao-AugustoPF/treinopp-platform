import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { fotosEquipamentos } from '../../src/features/treinos/visual/fotos-equipamentos.ts';
import {
  alternarModelos,
  corresponde,
  filtroEquipamento,
  paginaValida,
  categoriaEquipamento,
  consultaEquipamentos,
  dadosEquipamento,
  tiposCategoria,
} from '../../src/features/treinos/equipamentos/regras.ts';

test('cada modelo cadastrado tem uma foto de referência própria e a página de origem', () => {
  const sql = readFileSync(
    new URL('../../backend/db/migrations/050_catalogo_equipamentos.up.sql', import.meta.url),
    'utf8'
  );
  const modelos = [...sql.matchAll(/^\s*\('([a-z0-9-]+)', '/gm)].map((m) => m[1]);
  assert.equal(modelos.length, 155);
  assert.deepEqual(new Set(fotosEquipamentos.keys()), new Set(modelos));
  const fotos = new Set();
  for (const [modelo, { foto, origem }] of fotosEquipamentos) {
    const url = new URL(foto);
    assert.ok(['https://cdn.shopify.com', 'https://images.unsplash.com'].includes(url.origin));
    assert.equal(new URL(origem).protocol, 'https:');
    assert.ok(!fotos.has(url.pathname), modelo);
    fotos.add(url.pathname);
  }
});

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

test('o catálogo procura termos em qualquer ordem, com apelidos e sem acentos', () => {
  const aparelho = {
    nome: 'Bicicleta ergométrica vertical',
    apelidos: ['bike vertical', 'bicicleta estacionária'],
  };
  assert.ok(corresponde('  ERGOmetrica biciCleta ', 'Bike da sala 1', aparelho));
  assert.ok(corresponde('estacionaria sala', 'Bike da sala 1', aparelho));
  assert.ok(!corresponde('bike horizontal', 'Bike da sala 1', aparelho));
  assert.ok(corresponde('SALA 2', 'Máquina da sala 2'));
});

test('a seleção em lote preserva categorias anteriores e ignora ativos e arquivados', () => {
  const itens = [
    { modelo: 'bike', estado: 'ativo' },
    { modelo: 'escada', estado: 'arquivado' },
    { modelo: 'remo', estado: 'disponivel' },
  ];
  const antes = ['cabos'];
  const depois = alternarModelos(antes, itens, true);
  assert.deepEqual(depois, ['cabos', 'remo']);
  assert.deepEqual(alternarModelos(depois, itens, true), depois);
  assert.deepEqual(alternarModelos(depois, itens, false), antes);
  assert.deepEqual(antes, ['cabos']);
});

test('a ficha usa o aparelho específico antes do tipo geral e conserva a referência ao renomear', () => {
  assert.equal(filtroEquipamento({ modelo: 'smith', tipo: 'Máquina' }), 'modelo:smith');
  assert.equal(filtroEquipamento({ tipo: 'Máquina' }), 'Máquina');
  assert.equal(filtroEquipamento({}), '');
  assert.deepEqual(dadosEquipamento('Smith 02', 'Máquina', undefined, 'smith'), {
    nome: 'Smith 02',
    tipo: 'Máquina',
    modelo: 'smith',
  });
});
