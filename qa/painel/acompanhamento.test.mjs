import test from 'node:test';
import assert from 'node:assert/strict';
import { criarEspaco } from '../../src/features/academias/criacao-espaco.ts';
import {
  diasValidos,
  alunoIdValido,
  mostrarAtividade,
  mostrarData,
  paginaAcompanhamento,
  caminhoAcompanhamento,
  descricaoDias,
  descricaoAlunos,
  estadoPaginaAcompanhamento,
} from '../../src/features/acompanhamento/regras.ts';

test('criação inclui e-mail somente no espaço personal', () => {
  assert.deepEqual(criarEspaco(' Espaço ', 'America/Sao_Paulo', 'academia', 'ignorado'), {
    nome: 'Espaço',
    fuso: 'America/Sao_Paulo',
    tipo: 'academia',
  });
  assert.equal(
    criarEspaco('Personal', 'UTC', 'personal', ' pessoa@example.org ').emailProfissional,
    'pessoa@example.org'
  );
  assert.throws(() => criarEspaco('Personal', 'UTC', 'personal', 'inválido'));
  assert.throws(() => criarEspaco('', 'UTC', 'academia', ''));
  assert.throws(() => criarEspaco('Academia', 'fuso inválido', 'academia', ''));
});

test('limites e identificadores', () => {
  for (const value of ['1', '365', '14']) assert.ok(diasValidos(value));
  for (const value of ['0', '366', '-1', '1.5', '']) assert.equal(diasValidos(value), false);
  assert.equal(alunoIdValido('42'), '42');
  for (const value of [null, '0', '-1', 'abc', '9007199254740992'])
    assert.equal(alunoIdValido(value), null);
});
test('atividade usa o fuso e datas sem hora não mudam de dia', () => {
  assert.equal(mostrarAtividade(null, 'America/Sao_Paulo'), 'Nunca treinou');
  assert.match(mostrarAtividade('2026-12-22T02:00:00Z', 'America/Sao_Paulo'), /21\/12\/2026/);
  assert.equal(mostrarData('2030-01-10'), '10/01/2030');
  assert.equal(mostrarAtividade('invalida', 'UTC'), 'Data ou fuso indisponível');
  assert.equal(mostrarAtividade('2026-12-22T02:00:00Z', 'inválido'), 'Data ou fuso indisponível');
});

test('navegação mantém filtro, página, origem e página do histórico', () => {
  const caminho = caminhoAcompanhamento({
    dias: 21,
    page: 2,
    aluno: '42',
    origem: 'alunos',
    historicoPage: 3,
  });
  const params = new URLSearchParams(caminho.split('?')[1]);
  assert.equal(params.get('dias'), '21');
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('alunoId'), '42');
  assert.equal(params.get('origem'), 'alunos');
  assert.equal(params.get('historicoPage'), '3');
  assert.equal(paginaAcompanhamento('-1'), 0);
  assert.equal(paginaAcompanhamento('9999999'), 0);
  assert.throws(() => caminhoAcompanhamento({ dias: 366, page: 0 }));
  assert.throws(() => caminhoAcompanhamento({ dias: 14, page: -1 }));
  assert.throws(() => caminhoAcompanhamento({ dias: 14, page: 0, aluno: '0' }));
});

test('resumos concordam com quantidades de um e de vários', () => {
  assert.equal(descricaoDias(1), '1 dia');
  assert.equal(descricaoDias(21), '21 dias');
  assert.equal(descricaoAlunos(1), '1 aluno');
  assert.equal(descricaoAlunos(0), '0 alunos');
});

test('página vazia após a primeira permite recuperar a lista ou o histórico', () => {
  assert.equal(estadoPaginaAcompanhamento(0, 0), 'vazia');
  assert.equal(estadoPaginaAcompanhamento(2, 0), 'voltarAoInicio');
  assert.equal(estadoPaginaAcompanhamento(2, 1), 'comResultados');
  const lista = new URLSearchParams(caminhoAcompanhamento({ dias: 21, page: 0 }).split('?')[1]);
  const historico = new URLSearchParams(
    caminhoAcompanhamento({
      dias: 21,
      page: 2,
      aluno: '42',
      origem: 'alunos',
      historicoPage: 0,
    }).split('?')[1]
  );
  assert.equal(lista.get('dias'), '21');
  assert.equal(lista.get('page'), '0');
  assert.equal(historico.get('alunoId'), '42');
  assert.equal(historico.get('origem'), 'alunos');
  assert.equal(historico.get('page'), '2');
  assert.equal(historico.has('historicoPage'), false);
});
