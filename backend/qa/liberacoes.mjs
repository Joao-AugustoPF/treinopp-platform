import assert from 'node:assert/strict';

export async function verificarLiberacoes({ requestSemPreparo, liberacao }, contract) {
  const gestor = 'gestor-em-espera';
  const academia = { nome: 'Unidade piloto' };
  const personal = { ...academia, tipo: 'personal', emailProfissional: 'piloto@example.org' };
  const conta = async () => (await requestSemPreparo(gestor, 'GET', '/me')).body;
  const criar = async (usuario, dados, esperado) => {
    const result = await requestSemPreparo(usuario, 'POST', '/academias', dados, esperado);
    contract.verify('POST', '/academias', dados, result);
    return result.status;
  };
  const { id, liberacoes } = await conta();
  assert.deepEqual(liberacoes, []);
  await criar(gestor, academia, 403);
  liberacao('liberar', id, 'personal');
  assert.throws(() => liberacao('liberar', id, 'personal'));
  assert.deepEqual((await conta()).liberacoes, ['personal']);
  await criar(gestor, academia, 403);
  await criar('conta-diferente', personal, 403);
  liberacao('revogar', id, 'personal');
  await criar(gestor, personal, 403);
  liberacao('liberar', id, 'academia');
  await criar(gestor, { nome: '' }, 400);
  const tentativas = await Promise.all([1, 2].map(() => criar(gestor, academia, [201, 403])));
  assert.deepEqual(tentativas.sort(), [201, 403]);
  assert.deepEqual((await conta()).liberacoes, []);
  await criar(gestor, academia, 403);
  assert.throws(() => liberacao('revogar', id, 'academia'));
  assert.equal((await conta()).vinculos.length, 1);
  console.log('Liberação manual, revogação, isolamento e criação simultânea verificados.');
}
