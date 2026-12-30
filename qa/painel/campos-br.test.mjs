import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cpfValido,
  formatarCep,
  formatarCpf,
  formatarTelefone,
  normalizarEntradaBR,
  telefoneCadastroValido,
} from '../../src/components/campos-br/formatacao.ts';
import { interpretarViaCep, mesclarViaCep } from '../../src/components/campos-br/endereco.ts';

test('máscaras aceitam valores com e sem pontuação sem truncar excedentes', () => {
  assert.equal(formatarCpf('12345678909'), '123.456.789-09');
  assert.equal(formatarCpf('123.456.789-09'), '123.456.789-09');
  assert.equal(formatarCpf('123456789090'), '123456789090');
  assert.equal(formatarCep('01001000'), '01001-000');
  assert.equal(formatarCep('01001-0000'), '010010000');
  assert.equal(formatarTelefone('11987654321'), '(11) 98765-4321');
  assert.equal(formatarTelefone('(11) 3456-7890'), '(11) 3456-7890');
  assert.equal(formatarTelefone('+5511987654321'), '+55 (11) 98765-4321');
  assert.equal(formatarTelefone('+442012345678'), '+442012345678');
});

test('CPF opcional verifica dígitos e rejeita sequências repetidas', () => {
  assert.equal(cpfValido(''), true);
  assert.equal(cpfValido('123.456.789-09'), true);
  assert.equal(cpfValido('12345678900'), false);
  assert.equal(cpfValido('00000000000'), false);
  assert.equal(cpfValido('123'), false);
});

test('telefone preserva DDD 55, DDI sem sinal e valores legados', () => {
  assert.equal(formatarTelefone('5511987654321'), '55 (11) 98765-4321');
  assert.equal(formatarTelefone('5551987654321'), '55 (51) 98765-4321');
  assert.equal(formatarTelefone('55987654321'), '(55) 98765-4321');
  assert.equal(formatarTelefone('telefone antigo'), 'telefone antigo');
  assert.equal(formatarCpf('documento antigo'), 'documento antigo');
  assert.equal(formatarCep('sem CEP'), 'sem CEP');
  for (const valor of ['5511987654321', '55987654321', '+5511987654321', '+442012345678'])
    assert.equal(telefoneCadastroValido(valor), true);
  for (const valor of ['', 'abc', '123', '551198765432199999'])
    assert.equal(telefoneCadastroValido(valor), false);
});

test('entrada rejeita texto arbitrário e normaliza colagem com máscara', () => {
  assert.equal(normalizarEntradaBR('abc01001000', 'cep'), null);
  assert.equal(normalizarEntradaBR('01001-000', 'cep'), '01001000');
  assert.equal(normalizarEntradaBR('  +55 (11) 98765-4321  ', 'telefone'), '+5511987654321');
  assert.equal(normalizarEntradaBR('123abc', 'cpf'), null);
  assert.equal(normalizarEntradaBR('+55', 'cep'), null);
  assert.equal(normalizarEntradaBR('010010000', 'cep'), '010010000');
});

test('ViaCEP distingue retorno completo, incompleto, ausente e inválido', () => {
  const dados = {
    cep: '01001-000',
    logradouro: 'Praça',
    bairro: 'Centro',
    localidade: 'São Paulo',
    uf: 'sp',
  };
  const resultado = interpretarViaCep(dados);
  assert.equal(resultado.estado, 'encontrado');
  assert.equal(resultado.endereco.estado, 'SP');
  assert.equal(interpretarViaCep({ ...dados, logradouro: '' }).estado, 'incompleto');
  assert.equal(interpretarViaCep({ erro: true }).estado, 'naoEncontrado');
  assert.equal(interpretarViaCep({ erro: 'true' }).estado, 'naoEncontrado');
  assert.equal(interpretarViaCep(null).estado, 'invalido');
  assert.equal(interpretarViaCep({ ...dados, uf: '' }).estado, 'invalido');
});

test('mescla preserva dados manuais, número e complemento e informa conflitos', () => {
  const atual = {
    logradouro: 'Minha rua',
    bairro: '',
    cidade: '',
    estado: '',
    numero: '12',
    complemento: 'A',
    cep: '01001-000',
  };
  const resultado = mesclarViaCep(atual, {
    logradouro: 'Praça',
    bairro: 'Centro',
    cidade: 'São Paulo',
    estado: 'SP',
  });
  assert.deepEqual(resultado.conflitos, ['logradouro']);
  assert.equal(resultado.endereco.logradouro, 'Minha rua');
  assert.equal(resultado.endereco.numero, '12');
  assert.equal(resultado.endereco.complemento, 'A');
  assert.equal(resultado.endereco.cidade, 'São Paulo');
  assert.equal(atual.cidade, '');
  const protegido = mesclarViaCep(
    atual,
    { logradouro: 'Praça', bairro: 'Centro', cidade: 'São Paulo', estado: 'SP' },
    ['cidade']
  );
  assert.equal(protegido.endereco.cidade, '');
  assert.ok(protegido.conflitos.includes('cidade'));
});
