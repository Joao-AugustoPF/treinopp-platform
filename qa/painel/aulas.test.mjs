import assert from 'node:assert/strict';
import test from 'node:test';

import {
  chaveDaReserva, consultaAulas, payloadAula, periodoAulas, podeEditarAula, somarDias, vagasDaAula,
  filtrosIniciaisAula, formatarHorarioAula, nomeOpcaoAula,
} from '../../src/features/aulas/aulas-dados.ts';
import { horarioLocal, instanteDaAcademia } from '../../src/lib/horarios.ts';

test('período usa dias da academia e limite inclusivo de 31 dias', () => {
  assert.equal(somarDias('2028-02-28', 1), '2028-02-29');
  assert.throws(() => somarDias('2027-02-29', 1));
  assert.deepEqual(periodoAulas('2026-12-01', '2026-12-31', 'America/Sao_Paulo', instanteDaAcademia), {
    inicio: '2026-12-01T03:00:00.000Z', fim: '2027-01-01T03:00:00.000Z',
  });
  assert.throws(() => periodoAulas('2026-12-01', '2027-01-01', 'America/Sao_Paulo', instanteDaAcademia));
  assert.throws(() => periodoAulas('2026-12-02', '2026-12-01', 'America/Sao_Paulo', instanteDaAcademia));
  assert.equal(horarioLocal('2026-12-01T03:00:00Z', 'America/Sao_Paulo'), '2026-12-01T00:00');
});

test('consulta envia paginação e filtros ao servidor', () => {
  const query = new URLSearchParams(consultaAulas(2, 20, 'inicio', 'fim', ' yoga ', 'yoga', 'confirmed'));
  assert.deepEqual(Object.fromEntries(query), {
    page: '2', pageSize: '20', inicio: 'inicio', fim: 'fim', q: 'yoga', tipo: 'yoga', status: 'confirmed',
  });
  assert.equal(new URLSearchParams(consultaAulas(0, 10, 'a', 'b')).has('q'), false);
});

test('filtro por treinador entra na consulta e desaparece ao limpar', () => {
  const filtrada = new URLSearchParams(consultaAulas(3, 10, 'inicio', 'fim', 'yoga', 'yoga', 'confirmed', 42));
  assert.equal(filtrada.get('treinadorId'), '42');
  const limpa = new URLSearchParams(consultaAulas(
    0, 10, 'inicio', 'fim', '', filtrosIniciaisAula.tipoAula,
    filtrosIniciaisAula.status, filtrosIniciaisAula.treinadorId
  ));
  for (const campo of ['q', 'tipo', 'status', 'treinadorId']) assert.equal(limpa.has(campo), false);
  assert.equal(limpa.get('page'), '0');
});

test('opções distinguem homônimos e datas são exibidas em português', () => {
  assert.notEqual(nomeOpcaoAula({ id: 1, nome: 'Ana' }), nomeOpcaoAula({ id: 2, nome: 'Ana' }));
  assert.equal(formatarHorarioAula('2026-12-22T09:30'), '22/12/2026 09:30');
});

test('payload converte horários e rejeita intervalo ou capacidade inválidos', () => {
  const form = {
    nome: ' Yoga ', tipo: 'yoga', status: 'confirmed', treinadorId: 4,
    inicio: '2026-12-22T09:00', fim: '2026-12-22T10:00', capacidade: 8, local: ' Sala ',
  };
  const body = payloadAula(form, 'America/Sao_Paulo', instanteDaAcademia);
  assert.equal(body.inicio, '2026-12-22T12:00:00.000Z');
  assert.equal(body.fim, '2026-12-22T13:00:00.000Z');
  assert.equal(body.nome, 'Yoga');
  assert.equal(body.local, 'Sala');
  for (const [campo, valor, mensagem] of [
    ['local', '   ', /Selecione ou digite o local da aula/],
    ['nome', '   ', /Informe o nome da aula/],
    ['capacidade', 1.5, /número inteiro de vagas/],
  ]) {
    assert.throws(
      () => payloadAula({ ...form, [campo]: valor }, 'America/Sao_Paulo', instanteDaAcademia),
      mensagem
    );
  }
  assert.throws(() => payloadAula({ ...form, fim: form.inicio }, 'America/Sao_Paulo', instanteDaAcademia));
  assert.throws(() => payloadAula({ ...form, capacidade: 0 }, 'America/Sao_Paulo', instanteDaAcademia));
});

test('ações respeitam papel, estado e vagas retornadas', () => {
  const aula = { status: 'confirmed', inicio: '2026-12-22T12:00:00Z', vagas: 2 };
  const agora = Date.parse('2026-12-22T11:00:00Z');
  assert.equal(podeEditarAula(aula, 'OWNER', agora), true);
  assert.equal(podeEditarAula(aula, 'SUPPORT', agora), true);
  assert.equal(podeEditarAula(aula, 'TRAINER', agora), false);
  assert.equal(podeEditarAula({ ...aula, status: 'in_progress' }, 'OWNER', agora), false);
  assert.equal(podeEditarAula(aula, 'OWNER', agora + 7200000), false);
  assert.equal(vagasDaAula(aula), 2);
  assert.equal(vagasDaAula({ status: 'cancelled', vagas: 9 }), 0);
  assert.equal(vagasDaAula({ status: 'confirmed', vagas: -1 }), 0);
});

test('reenvio da mesma tentativa mantém a chave e outro alvo recebe outra', () => {
  let contador = 0;
  const gerar = () => String(++contador);
  const primeira = chaveDaReserva(null, '1:2', gerar);
  assert.equal(chaveDaReserva(primeira, '1:2', gerar), primeira);
  assert.deepEqual(chaveDaReserva(primeira, '1:3', gerar), { alvo: '1:3', chave: '2' });
});
