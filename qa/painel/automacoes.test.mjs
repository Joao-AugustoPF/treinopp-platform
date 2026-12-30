import test from 'node:test';
import assert from 'node:assert/strict';

import {
  erroRegra,
  previa,
  contatoElegivel,
  alunoIdValido,
  podeExecutar,
  alterarRegra,
  chaveConsentimento,
  dataNoFuso,
  descricaoEnvio,
  podeRevisarConsentimento,
} from '../../src/features/automacoes/regras.ts';

const regra = {
  ativa: true,
  dias: 7,
  horario: '09:00',
  texto: 'Olá {nome}, há {dias} dias.',
  templateNome: '',
  templateIdioma: '',
};

test('valida dias, horário, variáveis e modelos Cloud', () => {
  assert.equal(erroRegra(regra, 'inatividade', false), null);
  assert.ok(erroRegra({ ...regra, dias: 0 }, 'inatividade', false));
  assert.ok(erroRegra({ ...regra, horario: '24:00' }, 'inatividade', false));
  assert.ok(erroRegra({ ...regra, texto: '{vencimento}' }, 'inatividade', false));
  assert.ok(erroRegra(regra, 'inatividade', true));
  assert.equal(
    erroRegra({ ...regra, templateNome: 'aluno_7', templateIdioma: 'pt_BR' }, 'inatividade', true),
    null
  );
  assert.equal(
    erroRegra({ ...regra, dias: 0, texto: '{nome} vence em {vencimento}' }, 'vencimento', false),
    null
  );
});

test('prévia local substitui marcadores sem interpretar o nome', () => {
  assert.equal(previa(regra, 'inatividade', '$& Ana', '2026-12-31'), 'Olá $& Ana, há 7 dias.');
  assert.equal(
    previa({ ...regra, texto: '{nome}: {vencimento}' }, 'atraso', 'Ana', '2026-12-31'),
    'Ana: 2026-12-31'
  );
});

test('contato precisa coincidir e rodada exige confirmação livre', () => {
  assert.equal(contatoElegivel('+5511999999999', '+5511999999999'), true);
  assert.equal(contatoElegivel('+5511999999998', '+5511999999999'), false);
  assert.equal(contatoElegivel('', ''), false);
  assert.equal(podeExecutar(false, false), false);
  assert.equal(podeExecutar(true, true), false);
  assert.equal(podeExecutar(true, false), true);
  assert.equal(alunoIdValido('42'), 42);
  assert.equal(alunoIdValido('1e2'), null);
});

test('limites Cloud e Evolution seguem o contrato', () => {
  assert.equal(erroRegra(regra, 'inatividade', false), null);
  assert.equal(
    erroRegra(
      { ...regra, templateNome: 'a'.repeat(512), templateIdioma: 'fil' },
      'inatividade',
      true
    ),
    null
  );
  assert.equal(
    erroRegra({ ...regra, templateNome: 'modelo', templateIdioma: 'pt_BR' }, 'inatividade', true),
    null
  );
  assert.ok(
    erroRegra(
      { ...regra, templateNome: 'a'.repeat(513), templateIdioma: 'fil' },
      'inatividade',
      true
    )
  );
  assert.ok(
    erroRegra({ ...regra, templateNome: 'modelo', templateIdioma: 'pt_br' }, 'inatividade', true)
  );
  assert.equal(contatoElegivel('+12345678', '+12345678'), false);
  assert.equal(contatoElegivel('+1234567890', '+1234567890'), true);
});

test('troca de aluno ou telefone invalida a identidade do formulário', () => {
  assert.notEqual(chaveConsentimento(1, '+5511999999999'), chaveConsentimento(2, '+5511999999999'));
  assert.notEqual(chaveConsentimento(1, '+5511999999999'), chaveConsentimento(1, '+5511888888888'));
  assert.equal(
    podeRevisarConsentimento('', '+5511999999999', '+5511999999999', 'prova', false),
    false
  );
  assert.equal(
    podeRevisarConsentimento('autorizar', '+5511999999999', '+5511888888888', 'prova', false),
    false
  );
  assert.equal(
    podeRevisarConsentimento('revogar', '+5511999999999', '+5511999999999', 'motivo', false),
    true
  );
  assert.equal(
    podeRevisarConsentimento('autorizar', '+5511999999999', '+5511999999999', 'prova', true),
    false
  );
});

test('envio incerto exige conferência e datas usam o fuso do espaço', () => {
  assert.match(descricaoEnvio('incerta'), /incerto.*confira/i);
  assert.match(dataNoFuso('2026-01-01T02:00:00Z', 'America/Sao_Paulo'), /31\/12\/2025.*23:00/);
});

test('edição durante salvamento lento preserva a configuração enviada', () => {
  const config = { inatividade: regra, vencimento: regra, atraso: regra };
  assert.equal(alterarRegra(config, true, 'inatividade', 'dias', 9), config);
  assert.equal(alterarRegra(config, false, 'inatividade', 'dias', 9).inatividade.dias, 9);
});
