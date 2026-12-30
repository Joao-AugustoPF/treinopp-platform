import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { criarLeituras, executarLeituras, percentis } from './carga.mjs';

test('mediana e p95 usam a amostra ordenada sem alterá-la', () => {
  const amostra = [4, 1, 3, 2];
  assert.deepEqual(percentis(amostra), { mediana: 2.5, p95: 4, maior: 4 });
  assert.deepEqual(amostra, [4, 1, 3, 2]);
  assert.deepEqual(percentis(Array.from({ length: 20 }, (_, i) => i + 1)),
    { mediana: 10.5, p95: 19, maior: 20 });
  assert.deepEqual(percentis([0]), { mediana: 0, p95: 0, maior: 0 });
  for (const invalida of [[], [NaN], [Infinity], [-1]]) {
    assert.throws(() => percentis(invalida));
  }
});

test('executor limita a concorrência e contabiliza todas as leituras', async () => {
  let ativas = 0;
  let pico = 0;
  let relogio = 0;
  const tarefas = Array.from({ length: 24 }, (_, i) => ({
    categoria: i % 2 ? 'alunos' : 'identidade',
    executar: async () => {
      pico = Math.max(pico, ++ativas);
      await setImmediate();
      ativas--;
    },
  }));
  const resultado = await executarLeituras(tarefas, 6, () => ++relogio);
  assert.equal(pico, 6);
  assert.equal(ativas, 0);
  assert.equal(resultado.total, 24);
  assert.equal(resultado.concorrencia, 6);
  assert.equal(resultado.categorias.alunos.total, 12);
  assert.equal(resultado.categorias.identidade.total, 12);
  assert.ok(resultado.categorias.alunos.p95 > 0);
  for (const limite of [0, 7, 1.5, NaN]) {
    await assert.rejects(executarLeituras(tarefas, limite));
  }
  await assert.rejects(executarLeituras([], 1));
  await assert.rejects(executarLeituras(Array(241).fill(tarefas[0]), 1));
  await assert.rejects(executarLeituras([{ categoria: 'desconhecida', executar() {} }], 1));
});

test('falha de rede interrompe novos pedidos e aguarda os já iniciados', async () => {
  let iniciadas = 0;
  let concluidas = 0;
  const tarefas = Array.from({ length: 12 }, (_, i) => ({
    categoria: 'catalogo',
    executar: async () => {
      iniciadas++;
      if (i === 0) {
        await setImmediate();
        throw new Error('detalhe que não deve ser exibido');
      }
      await setImmediate();
      await setImmediate();
      concluidas++;
    },
  }));
  await assert.rejects(executarLeituras(tarefas, 3), /^Error: Falha de leitura na categoria catalogo$/);
  assert.equal(iniciadas, 3);
  assert.equal(concluidas, 2);
});

test('leituras rejeitam status incorreto, catálogo incompleto e acesso cruzado indevido', async () => {
  const contexto = { owner: 'gestor', student: 'aluno', second: 'outro',
    A: '/academias/1', B: '/academias/2', alunos: Array.from({ length: 23 }, (_, i) => i + 1) };
  const leitura = (status, body) => criarLeituras(contexto, async () => ({ status, body }));
  await leitura(200, { id: 7, vinculos: [{ academiaId: 1, papeis: ['admin'] }] })('identidade', 0).executar();
  await assert.rejects(leitura(403, { code: 'negado', message: 'Negado' })('identidade', 0).executar());
  await assert.rejects(leitura(200, { total: 707, items: Array(10).fill({}) })('catalogo', 0).executar());
  await assert.rejects(leitura(200, { items: [] })('isolamento', 0).executar());
  await assert.rejects(leitura(403, { code: 'negado', message: 'Negado', items: [] })('isolamento', 0).executar());
  await leitura(403, { code: 'negado', message: 'Negado' })('isolamento', 0).executar();
  await leitura(200, { total: 1, items: [{ nome: 'Supino reto com barra',
    movekit: { slug: 'barbell-bench-press' } }] })('catalogo', 1).executar();
  await assert.rejects(leitura(200, { total: 1, items: [] })('catalogo', 1).executar());
});
