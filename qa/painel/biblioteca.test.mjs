import assert from 'node:assert/strict';
import test from 'node:test';

import {
  acoesExercicio,
  videoPrivadoId,
  podeGerenciarExercicios,
} from '../../src/features/treinos/biblioteca/apresentacao.ts';
import { consultaExercicios } from '../../src/features/treinos/regras.ts';
import { urlMidiaLocal } from '../../src/lib/midia.ts';

test('ações respeitam papel e impedem adicionar um exercício já usado', () => {
  for (const papel of ['OWNER', 'TRAINER']) {
    assert.equal(podeGerenciarExercicios(papel), true);
    assert.deepEqual(acoesExercicio(papel, false, 4, []), [
      { acao: 'editar', desabilitada: false },
      { acao: 'arquivar', desabilitada: false },
    ]);
    assert.deepEqual(acoesExercicio(papel, true, 4, [4]), [
      { acao: 'adicionar', desabilitada: true },
    ]);
    assert.deepEqual(acoesExercicio(papel, true, 8, [4]), [
      { acao: 'adicionar', desabilitada: false },
    ]);
  }
  for (const papel of ['SUPPORT', 'USER', undefined]) {
    assert.equal(podeGerenciarExercicios(papel), false);
    assert.deepEqual(acoesExercicio(papel, false, 4, []), []);
    assert.deepEqual(acoesExercicio(papel, true, 4, []), []);
  }
});

test('somente vídeo privado com academia e identificador válidos pode ser aberto', () => {
  assert.equal(videoPrivadoId(2, 42), 42);
  for (const [academia, id] of [
    [undefined, 42],
    [0, 42],
    [2, undefined],
    [2, 0],
    [2, -1],
    [2, 1.5],
    [NaN, 42],
  ]) {
    assert.equal(videoPrivadoId(academia, id), undefined);
  }
  assert.throws(() => urlMidiaLocal('https://movekit.com/video.mp4', 42));
  assert.throws(() => urlMidiaLocal('/midia/43?t=' + 'a'.repeat(43), 42));
  assert.equal(
    urlMidiaLocal('/midia/42?t=' + 'a'.repeat(43), 42),
    '/api/midia/42/?t=' + 'a'.repeat(43)
  );
});

test('buscas em português e inglês seguem paginadas com o filtro de dificuldade', () => {
  for (const termo of ['  rosca martelo  ', '  Alternate Hammer Curl  ']) {
    const consulta = new URLSearchParams(consultaExercicios(2, 10, termo, 'Iniciante'));
    assert.equal(consulta.get('q'), termo.trim());
    assert.equal(consulta.get('page'), '2');
    assert.equal(consulta.get('pageSize'), '10');
    assert.equal(consulta.get('dificuldade'), 'Iniciante');
  }
  assert.throws(() => consultaExercicios(0, 10, '', 'Inválida'));
});

import { consultaBiblioteca } from '../../src/features/treinos/biblioteca/consulta.ts';

test('consulta combina filtros exatos e destaques sem incluir filtros vazios', () => {
  const filtrada = new URLSearchParams(
    consultaBiblioteca(
      2,
      6,
      '  rosca martelo  ',
      'Bíceps',
      'Halter',
      'Iniciante',
      '106,94,114,130,88,545'
    )
  );
  assert.equal(filtrada.get('page'), '2');
  assert.equal(filtrada.get('pageSize'), '6');
  assert.equal(filtrada.get('q'), 'rosca martelo');
  assert.equal(filtrada.get('musculo'), 'Bíceps');
  assert.equal(filtrada.get('equipamento'), 'Halter');
  assert.equal(filtrada.get('dificuldade'), 'Iniciante');
  assert.equal(filtrada.get('destaques').split(',').length, 6);
  const limpa = new URLSearchParams(
    consultaBiblioteca(0, 6, '', '', '', '', '106,94,114,130,88,545')
  );
  for (const campo of ['q', 'musculo', 'equipamento', 'dificuldade'])
    assert.equal(limpa.has(campo), false);
});

test('filtro por modelo não envia o tipo genérico junto nem perde os outros filtros', () => {
  const params = new URLSearchParams(
    consultaBiblioteca(1, 6, 'pulley', 'Costas', 'modelo:puxada-alta', 'Iniciante', '19,38')
  );
  assert.equal(params.get('modeloEquipamento'), 'puxada-alta');
  assert.equal(params.has('equipamento'), false);
  assert.equal(params.get('q'), 'pulley');
  assert.equal(params.get('musculo'), 'Costas');
  assert.equal(params.get('dificuldade'), 'Iniciante');
  assert.equal(params.get('page'), '1');
});
