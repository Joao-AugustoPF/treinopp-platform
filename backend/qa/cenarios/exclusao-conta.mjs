import assert from 'node:assert/strict';

export default async function verificarExclusao({ request, student }) {
  const pendente = 'cadastro-sem-vinculo';
  const consultar = (usuario, status) => request(usuario, 'GET', '/me/exclusao', undefined, status);
  const agir = (usuario, dados, status = 200) => request(usuario, 'POST', '/me/exclusao', dados, status);
  const solicitar = { acao: 'solicitar' };
  const cancelar = (protocolo) => ({ acao: 'cancelar', protocolo });
  await consultar(null, 401);
  await agir(null, solicitar, 401);
  assert.equal((await consultar(pendente)).estado, 'sem_pedido');
  await agir(pendente, { ...solicitar, usuarioId: 1 }, 400);
  await agir(pendente, { acao: 'cancelar' }, 400);
  const [a, b] = await Promise.all([agir(pendente, solicitar), agir(pendente, solicitar)]);
  assert.deepEqual(a, b);
  assert.equal(a.estado, 'pendente');
  assert.ok(a.protocolo > 0 && Date.parse(a.solicitadoEm));
  assert.equal((await agir(student, cancelar(a.protocolo))).estado, 'sem_pedido');
  assert.deepEqual(await consultar(pendente), a);
  assert.equal((await agir(pendente, cancelar(a.protocolo))).estado, 'sem_pedido');
  const atual = await agir(pendente, solicitar);
  assert.notEqual(atual.protocolo, a.protocolo);
  assert.deepEqual(await agir(pendente, cancelar(a.protocolo)), atual);
  await agir(pendente, cancelar(atual.protocolo));
  console.log('Solicitação de exclusão, repetição, isolamento e cancelamento conferidos.');
}
