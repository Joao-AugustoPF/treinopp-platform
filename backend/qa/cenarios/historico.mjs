import assert from 'node:assert/strict';

export default async function testarHistorico({
  owner, teacher, reception, second, treinadorId, A, B, get, post, sql, exercicioId,
}) {
  const cadastro = {
    nome: 'Aluno histórico QA',
    email: 'historico-qa@example.org',
    telefone: '11990001234',
    dataNascimento: '1990-02-03',
    treinadorId,
  };
  const { id } = await post(owner, A + '/alunos', cadastro);
  const outro = await post(owner, A + '/alunos', {
    ...cadastro, nome: 'Outro histórico QA', email: 'outro-historico-qa@example.org', treinadorId: undefined,
  });
  const convite = await post(owner, A + '/alunos/' + id + '/convites', {});
  await post('titular-historico', '/convites/aceitar', convite, 204);
  const base = A + '/alunos/' + id;
  const historia = base + '/historico';
  const triagem = base + '/triagem';
  const busca = A + '/historico/alunos';
  assert.ok((await get(teacher, busca + '?q=Aluno%20histórico%20QA&pageSize=1')).items.some((a) => a.id === id));
  assert.equal((await get('titular-historico', historia)).total, 0);
  await get(reception, busca, 403);
  await get(reception, historia, 403);
  await get(teacher, A + '/alunos/' + outro.id + '/historico', 403);
  await get('titular-historico', A + '/alunos/' + outro.id + '/historico', 403);
  assert.equal((await get('titular-historico', busca)).total, 1);
  await get(second, historia, 403);
  await get(second, B + '/alunos/' + id + '/historico', 404);
  await get(owner, historia + '?tipo=invalido', 400);
  await get(owner, historia + '?pageSize=0', 400);
  await get(owner, busca + '?q=%00', 400);

  for (const [data, peso] of [['2025-01-10T12:00:00Z', 70], ['2025-02-10T12:00:00Z', 72.5]]) {
    await post(teacher, base + '/avaliacoes-fisicas', {
      data, metricas: [{ tipo: 'weight', valor: peso, unidade: 'kg' }], observacoes: 'Texto reservado',
    });
  }
  const avaliar = await get(teacher, historia + '?tipo=avaliacao&pageSize=1&page=0');
  assert.equal(avaliar.total, 2);
  const anterior = await get(teacher, historia + '?tipo=avaliacao&pageSize=1&page=1');
  assert.equal(avaliar.items[0].metricas[0].valor - anterior.items[0].metricas[0].valor, 2.5);
  assert.doesNotMatch(JSON.stringify(avaliar), /Texto reservado|token|conversa/i);

  let versao = 0;
  async function acao(dados) {
    const ficha = await post(owner, triagem, { ...dados, versao }, 200);
    versao = ficha.versao;
    return ficha;
  }
  await acao({ acao: 'iniciar', modo: 'presencial' });
  await acao({ acao: 'responder', pergunta: 'consentimento', opcao: 'nao' });
  assert.equal((await get(owner, historia + '?tipo=triagem')).total, 0);
  async function concluir(comDor) {
    await acao({ acao: 'iniciar', modo: 'presencial' });
    const respostas = [
      ['consentimento', 'sim'], ['objetivo', 'geral'], ['nivel', 'iniciante'],
      ['experiencia', 'primeira_vez'], ['frequencia', '2'], ['duracao', '30'], ['saude', 'nao'],
      ['dor', comDor ? 'sim' : 'nao'],
      ...(comDor ? [
        ['regiao1', 'knees'], ['lado1', 'esquerdo'], ['sensacao1', 'dor'],
        ['intensidade1', 'leve'], ['momento1', 'durante o treino'], ['confirmar1', 'sim'], ['mais1', 'nao'],
      ] : []),
      ['restricao', 'nao'],
    ];
    for (const [pergunta, opcao] of respostas) {
      if (pergunta === 'restricao') {
        // Simula campos antigos não pertencentes ao roteiro antes da captura.
        sql("UPDATE triagens_treino SET respostas=respostas || '{\"conversa\":\"segredo\",\"token\":\"segredo\"}'::jsonb WHERE academia_id=" + Number(A.split('/').at(-1)) + ' AND aluno_id=' + id);
      }
      await acao({ acao: 'responder', pergunta, opcao });
    }
  }
  await concluir(true);
  const primeira = await get(teacher, historia + '?tipo=triagem');
  assert.equal(primeira.total, 1);
  assert.equal(primeira.items[0].pontos[0].local, 'Joelho');
  assert.doesNotMatch(JSON.stringify(primeira), /segredo|token|conversa/i);
  const modelo = {
    nome: 'Treino histórico QA', tipo: 'Geral', frequenciaSemanal: 2, orientacoes: '',
    exercicios: [{ exercicioId, series: 2, repeticoes: 8, pesoGramas: 0, descansoSegundos: 60, orientacoes: '' }],
  };
  const prescricao = { versao, modelo, revisado: true };
  await post(owner, base + '/treino-individual', prescricao, 201);
  await post(owner, base + '/treino-individual', prescricao, 201);
  assert.equal((await get(owner, historia + '?tipo=triagem')).total, 1);
  await concluir(false);
  const triagens = await get('titular-historico', historia + '?tipo=triagem');
  assert.equal(triagens.total, 2);
  assert.equal(triagens.items[0].pontos.length, 0);
  assert.equal(triagens.items[1].pontos[0].local, 'Joelho');
  await acao({ acao: 'iniciar', modo: 'presencial' });
  assert.equal((await get(owner, historia)).total, 4);
}
