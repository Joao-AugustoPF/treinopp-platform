import { emissorDeEnsaio } from '../nfse.mjs';
import assert from 'node:assert/strict';

export default async function fiscal({ owner, second, reception, B, get, post, request, nfse, sql }) {
  const { id: academia } = await post(owner, '/academias', { nome: 'Academia fiscal de ensaio' });
  const base = '/academias/' + academia;
  const config = base + '/fiscal/configuracao';
  const notas = base + '/fiscal/notas';
  const salvar = (body, status = 200, actor = owner) => request(actor, 'PUT', config, body, status);
  const plano = (nome) => post(owner, base + '/planos', {
    nome, valorCentavos: 12345, duracaoMeses: 12, condicoes: '',
  });
  const elegivel = await plano('Plano fiscal elegível');
  const excluido = await plano('Plano fiscal excluído');
  const fora = await post(second, B + '/planos', {
    nome: 'Plano fiscal externo', valorCentavos: 100, duracaoMeses: 1,
  });
  const dados = { nome: 'Aluno fiscal de ensaio', email: 'fiscal@example.org',
    telefone: '11999992222', dataNascimento: '1995-01-01', cpf: '12345678901' };
  const aluno = await post(owner, base + '/alunos', dados);
  const outro = await post(owner, base + '/alunos', {
    ...dados, nome: 'Aluno plano excluído', email: 'fiscal-excluido@example.org',
  });
  const assinatura = await post(owner, base + '/assinaturas', { alunoId: aluno.id, planoId: elegivel.id, inicio: '2200-01-01' });
  const assinaturaOutro = await post(owner, base + '/assinaturas', { alunoId: outro.id, planoId: excluido.id, inicio: '2200-01-01' });
  const mensal = async (id, mes) => {
    const { id: mensalidade } = await post(owner, base + '/assinaturas/' + id + '/mensalidades',
      { competencia: '2200-' + String(mes).padStart(2, '0') });
    return mensalidade;
  };
  const pagar = (id) => post(owner, base + '/mensalidades/' + id + '/pagamentos', { forma: 'pix' });
  const listar = (query = '') => get(owner, notas + query);
  const retomar = (id, actor = owner, status = 200) => post(actor, notas + '/' + id + '/reprocessar', undefined, status);
  const porPagamento = async (id) => (await listar('?pageSize=100')).items.find((n) => n.pagamentoId === id);
  const inicioPedidos = nfse.pedidos.length;
  const inicial = await get(owner, config);
  assert.equal(inicial.cadastro, 'painel');
  assert.ok(Date.parse(inicial.validadeCertificado) > Date.now());
  assert.equal(inicial.prestador, undefined);
  const metadados = { cadastro: 'painel', validadeCertificado: inicial.validadeCertificado };
  const emissor = emissorDeEnsaio();
  const importar = (ator, dados, status) => request(ator, 'PUT', base + '/fiscal/emissor', dados, status);
  await importar(reception, emissor, 403);
  await importar(second, emissor, 403);
  await importar(owner, { ...emissor, senha: 'incorreta' }, 400);
  await importar(owner, { ...emissor, prestador: { ...emissor.prestador, documento: '00000000000000' } }, 400);
  await importar(owner, { ...emissor, prestador: { ...emissor.prestador, ambiente: 'producao' } }, 400);
  await importar(owner, { ...emissor, confirmarProducao:true }, 409);
  assert.deepEqual(await get(owner, config), inicial);
  await importar(owner, emissor, 204);
  const salvo = await get(owner, config);
  assert.equal(salvo.ativa, false);
  assert.equal(salvo.prestador.nome, emissor.prestador.nome);
  assert.equal(salvo.prestador.serie, emissor.prestador.serie);
  assert.equal(nfse.pedidos.length, inicioPedidos);
  assert.ok(!JSON.stringify(salvo).includes(emissor.senha) && !JSON.stringify(salvo).includes(emissor.arquivo));
  assert.equal((await get(second, B + '/fiscal/configuracao')).prestador, undefined);
  assert.ok(Date.parse(salvo.validadeCertificado) > Date.now());
  metadados.validadeCertificado = salvo.validadeCertificado;
  metadados.prestador = { ...emissor.prestador, inscricaoMunicipal: '', cTribMun: '', cNBS: '' };

  assert.deepEqual(await get(owner, config), { ...metadados, ativa: false, planosIds: [], disponivel: true,
    ambiente: 'homologacao', requerReativacao: false });
  await get(reception, config, 403);
  await get(second, config, 403);
  await salvar({ ativa: true, planosIds: [elegivel.id] }, 403, reception);
  await salvar({ ativa: true, planosIds: [fora.id] }, 400);
  await salvar({ ativa: true, planosIds: [elegivel.id, elegivel.id] }, 400);
  await salvar({ ativa: true, planosIds: [elegivel.id], segredo: 'invalido' }, 400);
  await pagar(await mensal(assinatura.id, 1));
  assert.equal((await listar()).total, 0);
  assert.deepEqual(await salvar({ ativa: true, planosIds: [elegivel.id] }), { ...metadados,
    ativa: true, planosIds: [elegivel.id], disponivel: true, ambiente: 'homologacao', requerReativacao: false,
  });
  await importar(owner, emissor, 409);
  await pagar(await mensal(assinaturaOutro.id, 1));
  assert.equal((await listar()).total, 0);

  const pagamento = await pagar(await mensal(assinatura.id, 2));
  let nota = await porPagamento(pagamento.id);
  assert.equal(nota.situacao, 'pendente');
  assert.equal(nota.planoId, elegivel.id);
  assert.equal(nota.alunoId, aluno.id);
  assert.equal(nota.competencia, '2200-02');
  assert.equal(nota.valorCentavos, 12345);
  assert.equal(nota.chave, null);
  assert.equal(nfse.pedidos.length, inicioPedidos);
  assert.deepEqual(Object.keys(nota).sort(), ['id', 'pagamentoId', 'alunoId', 'planoId', 'competencia',
    'valorCentavos', 'situacao', 'chave', 'precisaRevisao', 'orientacao','ambiente'].sort());
  assert.equal(nota.ambiente,'homologacao');
  const xml=notas+'/'+nota.id+'/xml';
  await get(owner,xml,404);
  await get(reception, notas, 403);
  await get(second, B + '/fiscal/notas', 200);
  await retomar(nota.id, reception, 403);
  await post(second, B + '/fiscal/notas/' + nota.id + '/reprocessar', undefined, 404);
  await post(owner, notas + '/' + nota.id + '/reprocessar', { extra: true }, 400);
  await get(owner, notas + '?situacao=invalida', 400);
  await get(owner, notas + '?pageSize=0', 400);

  // O simulador registra a emissão e perde a resposta. A retomada consulta a mesma DPS.
  nfse.proxima('perderResposta');
  nota = await retomar(nota.id);
  assert.equal(nota.situacao, 'incerta');
  const idDPS = nfse.pedidos.at(-1);
  const consultas = nfse.consultas.length;
  nota = await retomar(nota.id);
  assert.equal(nota.situacao, 'emitida');
  assert.ok(nota.chave);
  await get(reception,xml,403);
  await get(second,xml,403);
  await get(second,B+'/fiscal/notas/'+nota.id+'/xml',404);
  const autorizado=await get(owner,xml);
  assert.equal(autorizado.chave,nota.chave);
  assert.ok(Buffer.from(autorizado.xml,'base64').toString().includes('NFS'+nota.chave));
  assert.ok(sql('SELECT xml_autorizado IS NOT NULL FROM fiscal_notas WHERE id='+nota.id)==='t');
  assert.deepEqual(await get(owner,xml),autorizado);
  assert.equal(nfse.pedidos.length, inicioPedidos + 1);
  assert.equal(nfse.consultas[consultas], idDPS);
  await retomar(nota.id);
  await post(owner, base + '/pagamentos/' + pagamento.id + '/estorno', { motivo: 'Revisão de ensaio' }, 204);
  assert.equal((await porPagamento(pagamento.id)).precisaRevisao, true);

  const antes = await pagar(await mensal(assinatura.id, 3));
  const bloqueada = await porPagamento(antes.id);
  await post(owner, base + '/pagamentos/' + antes.id + '/estorno', { motivo: 'Baixa incorreta' }, 204);
  assert.equal((await retomar(bloqueada.id)).situacao, 'bloqueada');
  assert.equal(nfse.pedidos.length, inicioPedidos + 1);

  const concorrente = await pagar(await mensal(assinatura.id, 4));
  const emFila = await porPagamento(concorrente.id);
  await Promise.all(Array.from({ length: 4 }, () => retomar(emFila.id)));
  assert.equal((await porPagamento(concorrente.id)).situacao, 'emitida');
  assert.equal(sql('SELECT xml_autorizado IS NOT NULL FROM fiscal_notas WHERE id='+emFila.id),'t');
  assert.equal(nfse.pedidos.length, inicioPedidos + 2);

  const rejeitada = await pagar(await mensal(assinatura.id, 5));
  const notaRejeitada = await porPagamento(rejeitada.id);
  nfse.proxima('rejeitar');
  assert.equal((await retomar(notaRejeitada.id)).situacao, 'rejeitada');
  const rejeitadaDPS = nfse.pedidos.at(-1);
  await request(owner, 'PUT', base + '/alunos/' + aluno.id, { ...dados, nome: 'Aluno fiscal corrigido' }, 204);
  assert.equal((await retomar(notaRejeitada.id)).situacao, 'emitida');
  assert.equal(nfse.pedidos.at(-1), rejeitadaDPS);

  const dadosSemCpf = { ...dados };
  delete dadosSemCpf.cpf;
  await request(owner, 'PUT', base + '/alunos/' + aluno.id, dadosSemCpf, 204);
  const enviados = nfse.pedidos.length;
  const semDados = await pagar(await mensal(assinatura.id, 6));
  const notaSemDados = await porPagamento(semDados.id);
  assert.equal((await retomar(notaSemDados.id)).situacao, 'dados_pendentes');
  assert.equal(nfse.pedidos.length, enviados);
  await request(owner, 'PUT', base + '/alunos/' + aluno.id, dados, 204);
  assert.equal((await retomar(notaSemDados.id)).situacao, 'emitida');
  assert.equal(nfse.pedidos.length, enviados + 1);
  assert.equal((await listar('?situacao=emitida&page=0&pageSize=2')).items.length, 2);

  // Uma configuração vinculada a outra série exige ativação explícita no perfil atual.
  sql('UPDATE fiscal_configuracoes SET serie=serie+1 WHERE academia_id=' + academia);
  assert.deepEqual(await get(owner, config), { ...metadados, ativa: false, planosIds: [elegivel.id],
    disponivel: true, ambiente: 'homologacao', requerReativacao: true });
  assert.deepEqual(await salvar({ ativa: true, planosIds: [elegivel.id] }), { ...metadados,
    ativa: true, planosIds: [elegivel.id], disponivel: true, ambiente: 'homologacao', requerReativacao: false,
  });
  const reativada = await pagar(await mensal(assinatura.id, 7));
  assert.equal((await retomar((await porPagamento(reativada.id)).id)).situacao, 'emitida');
  await salvar({ ativa: false, planosIds: [] });
  await pagar(await mensal(assinatura.id, 8));
  assert.equal((await listar()).total, 6);
  console.log('NFS-e: elegibilidade, isolamento, estorno, concorrência e reconciliação verificados.');
}
