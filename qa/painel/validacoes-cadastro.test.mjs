import test from 'node:test';
import assert from 'node:assert/strict';

import { criarAlunoSchema } from '../../src/features/alunos/schemas/aluno-schema.ts';
import {
  formularioTreinador,
  falhaCadastroTreinador,
  validarTreinador,
  treinadorParaApi,
} from '../../src/features/treinadores/treinadores-regras.ts';
import { cpfValido, telefoneCadastroValido } from '../../src/components/campos-br/formatacao.ts';

const schemaAluno = (telefoneAnterior, cepAnterior) =>
  criarAlunoSchema(telefoneAnterior, cepAnterior, telefoneCadastroValido);

test('telefone aceita DDD e DDI sem duplicar prefixos', () => {
  for (const telefone of [
    '(11) 3333-4444',
    '+55 (11) 99999-8888',
    '5511999998888',
    '551133334444',
    '+14155552671',
  ]) {
    assert.equal(telefoneCadastroValido(telefone), true);
  }
  for (const telefone of ['', 'abc', '+', '(11)', '---', '+55 11 123']) {
    assert.equal(telefoneCadastroValido(telefone), false);
  }
});

test('aluno exige CEP completo e preserva telefone e CEP legados sem edição', () => {
  const dados = {
    nome: 'Pessoa',
    email: 'teste@example.com',
    telefone: 'legado',
    dataNascimento: '2000-01-01',
    cpf: '',
    treinadorId: '',
    status: 'ACTIVE',
    maxReservas: 0,
    endereco: {
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: '',
      estado: '',
      cep: '123',
    },
  };
  assert.equal(schemaAluno().safeParse(dados).success, false);
  assert.equal(schemaAluno('legado', '123').safeParse(dados).success, true);
  assert.equal(
    schemaAluno('', '').safeParse({
      ...dados,
      telefone: '',
      endereco: { ...dados.endereco, cep: '' },
    }).success,
    false
  );
  assert.equal(
    schemaAluno().safeParse({
      ...dados,
      telefone: '+5511999998888',
      endereco: { ...dados.endereco, cep: '01001000' },
    }).success,
    true
  );
});

test('treinador envia documentos sem pontuação e CPF completo pode ter dígitos divergentes', () => {
  const dados = {
    ...formularioTreinador(),
    nome: 'Pessoa',
    email: 'teste@example.com',
    telefone: '+55 (11) 99999-8888',
    cpf: '111.111.111-11',
  };
  dados.endereco.cep = '01001-000';
  assert.equal(validarTreinador(dados, '2026-12-22', undefined, telefoneCadastroValido), null);
  assert.equal(cpfValido(dados.cpf), false);
  const corpo = treinadorParaApi(dados);
  assert.equal(corpo.telefone, '+5511999998888');
  assert.equal(corpo.cpf, '11111111111');
  assert.equal(corpo.endereco?.cep, '01001000');
  assert.ok(
    validarTreinador({ ...dados, telefone: '+' }, '2026-12-22', undefined, telefoneCadastroValido)
  );
  const falha = falhaCadastroTreinador(
    { ...dados, endereco: { ...dados.endereco, cep: '123' } },
    '2026-12-22',
    undefined,
    telefoneCadastroValido
  );
  assert.equal(falha?.campo, 'cep');
  assert.equal(falha?.mensagem, 'Informe um CEP completo.');
  assert.equal(falhaCadastroTreinador(dados, '2026-12-22', dados), null);
});
