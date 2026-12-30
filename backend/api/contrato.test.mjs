import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createContractCheck } from './contrato.mjs';

test('confere referências, consulta paginada e respostas vazias', () => {
  const check = createContractCheck();
  check.verify('GET', '/academias/3/alunos?page=0', undefined, {
    status: 200,
    body: { total: 0, items: [] },
  });
  check.verify('POST', '/convites/aceitar', { token: 'a'.repeat(43) }, { status: 204 });
  assert.throws(() => check.finish(), /sem teste de sucesso/);
});

test('recusa operação, código, dados pessoais extras e entradas fora do contrato', () => {
  const { verify } = createContractCheck();
  assert.throws(() => verify('GET', '/nao-existe', undefined, { status: 200 }), /sem operação/);
  assert.throws(() => verify('GET', '/me', undefined, { status: 204 }), /sem resposta/);
  assert.throws(
    () =>
      verify('GET', '/me', undefined, {
        status: 200,
        body: { id: 1, vinculos: [], cpf: '123' },
      }),
    /additional properties/
  );
  assert.throws(
    () =>
      verify(
        'POST',
        '/academias/1/planos',
        { nome: 'X', valorCentavos: 0, duracaoMeses: 1 },
        { status: 201, body: { id: 1 } }
      ),
    /valorCentavos/
  );
  assert.throws(
    () => verify('GET', '/me', undefined, { status: 401, body: { message: 'sem código' } }),
    /code/
  );
});

test('confere o tipo e o limite da entrada binária', () => {
  const { verify } = createContractCheck();
  const caminho = '/academias/1/arquivos';
  const resposta = { status: 201, body: { id: 1 } };
  verify('POST', caminho, Buffer.from([1]), resposta, 'image/png');
  assert.throws(() => verify('POST', caminho, {}, resposta, 'image/png'), /binária/);
  assert.throws(() => verify('POST', caminho, Buffer.from([1]), resposta, 'text/plain'), /tipo binário/);
  assert.throws(() => verify('POST', caminho, Buffer.alloc(10 * 1024 * 1024 + 1), resposta, 'image/png'), /limite/);
  verify('POST', caminho, undefined, { status: 415, body: { code: 'tipo_invalido', message: 'Tipo não aceito.' } });
});

test('confere foto opcional, remoção e identificador de cadastro', () => {
  const { verify } = createContractCheck();
  const aluno = { nome: 'Pessoa', email: 'pessoa@example.org', telefone: '11999999999', dataNascimento: '2000-01-01' };
  const resposta = { status: 204 };
  const caminho = '/academias/1/alunos/2';
  for (const fotoId of [undefined, null, 1]) {
    verify('PUT', caminho, { ...aluno, fotoId }, resposta);
  }
  for (const fotoId of [0, -1, '1', 1.5]) {
    assert.throws(() => verify('PUT', caminho, { ...aluno, fotoId }, resposta), /fotoId/);
  }
});
