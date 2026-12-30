import assert from 'node:assert/strict';

// Prova a ligação entre assinatura, pagamento online e DPS mesmo sem webhooks.
export default async function verificarRotinas({ rodada, post, get, request, nfse, mp, sql }) {
  const owner = 'titular-rotinas';
  const espaco = await post(owner, '/academias', {
    nome: 'Consultoria de ensaio', tipo: 'personal', emailProfissional: 'personal-rotinas@example.org',
  });
  const base = '/academias/' + espaco.id;
  const aluno = await post(owner, base + '/alunos', {
    nome: 'Aluno das rotinas', email: 'aluno-rotinas@example.org', telefone: '11900001119',
    dataNascimento: '1994-05-04', cpf: '52998224725',
  });
  const plano = await post(owner, base + '/planos', {
    nome: 'Individual', valorCentavos: 11990, duracaoMeses: 4, condicoes: '',
  });
  const config = base + '/fiscal/configuracao';
  await request(owner, 'PUT', config, { ativa: true, planosIds: [plano.id] });
  const inicio = new Date();
  inicio.setUTCDate(10);
  inicio.setUTCMonth(inicio.getUTCMonth() + 1);
  const assinatura = await post(owner, base + '/assinaturas', {
    alunoId: aluno.id, planoId: plano.id, inicio: inicio.toISOString().slice(0, 10),
  });
  const { url } = await post(owner, base + '/mercadopago/conectar', undefined, 200);
  await post(owner, base + '/mercadopago/callback', mp.authorize(url, '41001'), 204);
  const caminho = base + '/assinaturas/' + assinatura.id + '/recorrencia';
  const autorizacao = await post(owner, caminho, undefined, 200);
  mp.authorizeRecurring(autorizacao.url);
  mp.recurringPayment(autorizacao.url, inicio.toISOString().slice(0, 10) + 'T13:00:00Z');
  const notas = () => get(owner, base + '/fiscal/notas');
  assert.equal((await notas()).total, 0);
  // Conciliar a parcela e disputar a emissão entre dois processos isolados.
  await rodada('api');
  const fila = await notas();
  assert.equal(fila.total, 1);
  assert.equal(fila.items[0].situacao, 'pendente');
  await Promise.all([rodada('api'), rodada('api')]);
  const emitidas = await notas();
  assert.equal(emitidas.total, 1);
  const [nota] = emitidas.items;
  assert.equal(nota.situacao, 'emitida');
  assert.equal(nota.valorCentavos, 11990);
  const id = sql('SELECT id_dps FROM fiscal_notas WHERE academia_id=' + espaco.id + ' AND id=' + nota.id);
  assert.equal(nfse.pedidos.filter((p) => p === id).length, 1);
  assert.equal(nfse.notas.get(id).chaveAcesso, nota.chave);
  await request(owner, 'DELETE', caminho, undefined, 204);
  await request(owner, 'DELETE', base + '/mercadopago', undefined, 204);
  await request(owner, 'PUT', config, { ativa: false, planosIds: [] });
  console.log('Rotinas do personal verificadas com pagamento recuperado e uma única NFS-e simulada.');
}
