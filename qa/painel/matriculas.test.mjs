import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acoesDisponiveis,
  situacao,
  validarLimites,
} from '../../src/features/financeiro/matriculas/regras.ts';

const regras = {
  trancar: true,
  congelar: true,
  minimoDias: 1,
  maximoDias: 0,
  limitePausas: 0,
  retornoAntecipado: true,
  transferirAluno: true,
  transferirUnidade: true,
  trocarPlano: true,
  recepcao: true,
};
test('ações obedecem ao papel e aos destinos disponíveis', () => {
  const ativa = { ativa: true };
  assert.deepEqual(acoesDisponiveis(ativa, regras, 'OWNER', true), [
    'trancar',
    'congelar',
    'transferir',
    'trocar',
  ]);
  assert.deepEqual(acoesDisponiveis(ativa, regras, 'TRAINER', true), []);
  assert.deepEqual(acoesDisponiveis(ativa, { ...regras, recepcao: false }, 'SUPPORT', false), []);
  const soUnidade = {
    ...regras,
    transferirAluno: false,
    trancar: false,
    congelar: false,
    trocarPlano: false,
  };
  assert.deepEqual(acoesDisponiveis(ativa, soUnidade, 'SUPPORT', true), []);
  assert.deepEqual(acoesDisponiveis(ativa, soUnidade, 'OWNER', true), ['transferir']);
  assert.deepEqual(acoesDisponiveis(ativa, soUnidade, 'OWNER', false), []);
});
test('matrículas pausadas e encerradas não permitem uma segunda alteração', () => {
  assert.deepEqual(acoesDisponiveis({ pausa: 'trancar' }, regras, 'OWNER', false), ['reativar']);
  assert.deepEqual(
    acoesDisponiveis(
      { pausa: 'congelar' },
      { ...regras, retornoAntecipado: false },
      'OWNER',
      false
    ),
    []
  );
  assert.deepEqual(
    acoesDisponiveis({ ativa: true, canceladaEm: '2026-01-01' }, regras, 'OWNER', true),
    []
  );
  assert.equal(situacao({ pausa: 'congelar' }), 'Congelada');
  assert.equal(situacao({ encerramento: 'transferir' }), 'Transferida');
  assert.equal(situacao({ encerramento: 'trocar' }), 'Plano substituído');
  assert.equal(situacao({ inicio: '2026-10-01' }, '2026-09-30'), 'Agendada');
});
test('limites de congelamento e de pausas por contrato', () => {
  assert.equal(validarLimites(regras), '');
  assert.ok(validarLimites({ ...regras, minimoDias: 9, maximoDias: 7 }));
  assert.ok(validarLimites({ ...regras, limitePausas: -1 }));
  assert.ok(validarLimites({ ...regras, minimoDias: 0 }));
  assert.equal(validarLimites({ ...regras, minimoDias: 10, maximoDias: 10 }), '');
});
