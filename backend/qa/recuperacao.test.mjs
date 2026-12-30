import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validarOrigemRecuperacao } from './banco.mjs';

test('aceita somente banco e usuário do ensaio', () => {
  assert.doesNotThrow(() => validarOrigemRecuperacao('treinopp_teste|treinopp_teste'));
  for (const identidade of [
    'outro|treinopp_teste',
    'treinopp_teste|outro',
    'treinopp_teste_restaurado|treinopp_teste',
    'treinopp_teste|treinopp_teste\n',
    null,
  ]) {
    assert.throws(() => validarOrigemRecuperacao(identidade), /Origem de recuperação recusada/);
  }
});

test('comando recusa argumentos, retorna falha e não imprime o argumento', () => {
  const marcador = 'marcador-que-nao-deve-aparecer';
  const resultado = spawnSync(process.execPath, [
    fileURLToPath(new URL('./recuperacao.mjs', import.meta.url)),
    marcador,
  ], { encoding: 'utf8', timeout: 5000 });
  assert.equal(resultado.error, undefined);
  assert.equal(resultado.status, 1);
  assert.equal(resultado.stdout, '');
  assert.match(resultado.stderr, /Ensaio de recuperação falhou/);
  assert.ok(!resultado.stderr.includes(marcador));
});
