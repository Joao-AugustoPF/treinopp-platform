import assert from 'node:assert/strict';

export default async function fontesIA({ owner, second, post, request, sql, ia }) {
  const { id } = await post(owner, '/academias', { nome: 'Estúdio de mobilidade' });
  const outra = await post(second, '/academias', { nome: 'Outra unidade' });
  const base = '/academias/' + id;
  const url = base + '/ia/fontes';
  const antes = ia.entradas.length;
  const treinador = 'professor-fontes';
  const { id: prof } = await post(owner, base + '/treinadores', {
    nome: 'Professor interno',
    email: 'personal@example.org',
    especialidades: ['Mobilidade', 'Pilates'],
  });
  const convite = await post(owner, base + '/equipe/convites', {
    papel: 'treinador',
    treinadorId: prof,
  });
  await post(treinador, '/equipe/aceitar', convite, 204);
  const aluno = async (nome) =>
    (
      await post(owner, base + '/alunos', {
        nome,
        email: nome + '@example.org',
        telefone: '11999992222',
        dataNascimento: '1990-01-01',
      })
    ).id;
  const meu = await aluno('identidadeprivada');
  const outro = await aluno('outroaluno');
  sql(`UPDATE alunos SET treinador_id=${prof} WHERE academia_id=${id} AND id=${meu};
    INSERT INTO equipamentos_treino(academia_id,nome) VALUES (${id},'Barra móvel'),(${outra.id},'Barra externa'),(${id},'Contato contato@example.org');
    INSERT INTO equipamentos_treino(academia_id,nome,arquivado_em) VALUES (${id},'Barra antiga',now());
    INSERT INTO modelos_treino(academia_id,nome,tipo,frequencia_semanal,orientacoes)
    VALUES(${id},'Preparação','Força',3,'Texto confidencial');

    INSERT INTO modelos_treino_exercicios(academia_id,modelo_id,exercicio_id,posicao,series,repeticoes,peso_gramas)
    SELECT m.academia_id,m.id,e.id,0,3,10,0 FROM modelos_treino m JOIN exercicios e ON e.academia_id=m.academia_id
    WHERE m.academia_id=${id} AND lower(e.nome)='supino reto com barra';
    INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome)
    SELECT academia_id,aluno,id,'Informação privada' FROM modelos_treino CROSS JOIN unnest(ARRAY[${meu},${outro}]) aluno WHERE academia_id=${id};
    INSERT INTO produtos_loja(academia_id,nome,preco_centavos,saldo) VALUES (${id},'Garrafa',1270,3),(${id},'Esgotado',900,0);
    INSERT INTO aulas(academia_id,treinador_id,nome,inicio,fim,capacidade,local) VALUES
    (${id},${prof},'Pilates',now()+interval '3 days',now()+interval '3 days 1 hour',8,'Sala de Pilates');`);
  const fontes = [
    'modelos',
    'exercicios',
    'equipamentos',
    'aulas',
    'espacos',
    'especialidades',
    'treinos',
    'frequencia',
    'planos',
    'produtos',
  ];
  const consulta = { fontes, pedido: 'Quais opções de supino reto com barra?' };
  await post(second, url, consulta, 403);
  await post(treinador, url, consulta, 403);
  await post(owner, url, { fontes: ['exercicios', 'aulas', 'exercicios'] }, 400);
  await post(owner, url, { fontes: ['triagem'] }, 400);
  await post(owner, url, { ...consulta, pedido: 'Mensagem para contato@example.org' }, 400);
  const padrao = await post(owner, url, { fontes: ['exercicios'] }, 200);
  const exercicios = padrao.fontes[0].itens;
  assert.match(exercicios[0], /supino reto com barra/i);
  assert.equal(new Set(exercicios.map((item) => item.split(' · ')[2])).size, 8);
  const previa = await post(owner, url, consulta, 200);
  assert.equal(ia.entradas.length, antes);
  assert.deepEqual(
    previa.fontes.map((f) => f.fonte),
    fontes
  );
  const itens = Object.fromEntries(previa.fontes.map((f) => [f.fonte, f.itens]));
  assert.equal(itens.exercicios.length, 8);
  assert.match(itens.exercicios[0], /supino reto com barra/i);
  assert.deepEqual(itens.equipamentos, ['Barra móvel']);
  assert.match(
    itens.modelos[0],
    /Preparação · Força · 3x por semana · 1 exercício · Supino reto com barra/
  );
  assert.match(itens.espacos[0], /Sala de Pilates/);
  assert.deepEqual(itens.especialidades, ['Mobilidade', 'Pilates']);
  assert.match(itens.treinos[0], /Treinos atribuídos 2/);
  assert.deepEqual(itens.produtos, ['Garrafa · R$ 12,70 · 3 em estoque']);
  assert.deepEqual(itens.frequencia, []);
  assert.doesNotMatch(
    JSON.stringify(itens),
    /identidadeprivada|outroaluno|Professor interno|@|privada|confidencial/
  );
  sql(`INSERT INTO aulas(academia_id,treinador_id,nome,inicio,fim,capacidade,local) VALUES
    (${id},${prof},'Pilates',now()-interval '3 days',now()-interval '3 days'+interval '1 hour',8,'Sala de Pilates');
    INSERT INTO reservas(academia_id,aula_id,aluno_id,solicitante_usuario_id,aluno_informado)
      SELECT a.academia_id,a.id,al.id,t.usuario_id,true FROM aulas a
      JOIN treinadores t ON t.academia_id=a.academia_id AND t.id=a.treinador_id
      JOIN alunos al ON al.academia_id=a.academia_id WHERE a.academia_id=${id} AND a.inicio<now();
    INSERT INTO presencas(academia_id,reserva_id,usuario_id) SELECT academia_id,id,solicitante_usuario_id FROM reservas WHERE academia_id=${id};`);
  const total = await post(owner, url, { fontes: ['frequencia'] }, 200);
  assert.match(total.fontes[0].itens[0], /Presenças em aulas 2/);
  const meuPedido = {
    fontes: ['treinos', 'exercicios', 'modelos', 'frequencia'],
    pedido: consulta.pedido,
  };
  const minhaPrevia = await post(treinador, url, meuPedido, 200);
  assert.match(minhaPrevia.fontes[3].itens[0], /Presenças em aulas 1/);
  assert.match(minhaPrevia.fontes[0].itens[0], /Treinos atribuídos 1/);
  await request(
    owner,
    'PUT',
    base + '/ia/assistente',
    {
      provedor: 'openai',
      respostasHabilitadas: false,
      treinosHabilitados: false,
      aoAbrir: false,
      chat: true,
      tom: 'direto',
      instrucoes: '',
    },
    200
  );
  await post(treinador, base + '/ia/chat', consulta, 403);
  assert.equal(ia.entradas.length, antes);
  ia.enfileirar('openai', 'Confira as opções.');
  const resposta = await post(treinador, base + '/ia/chat', meuPedido, 200);
  assert.deepEqual(resposta.fontes, minhaPrevia.fontes);
  assert.deepEqual(
    JSON.parse(ia.entradas.at(-1).split('\nSolicitação e contexto: ')[1]).fontes,
    resposta.fontes
  );
  const agente = {
    nome: 'Meu método',
    instrucoes: 'Resuma os dados.',
    conhecimento: 'Sempre temos uma conversa de acolhimento.',
    fontes: meuPedido.fontes,
  };
  await post(treinador, base + '/ia/chat', { ...meuPedido, agente }, 400);
  await post(
    treinador,
    base + '/ia/chat',
    { pedido: consulta.pedido, agente: { ...agente, fontes: ['produtos'] } },
    403
  );
  ia.enfileirar('openai', 'Certo.');
  await post(treinador, base + '/ia/chat', { pedido: consulta.pedido, agente }, 200);
  const contexto = JSON.parse(ia.entradas.at(-1).split('\nSolicitação e contexto: ')[1]);
  assert.equal(contexto.conhecimento, agente.conhecimento);
  assert.equal(contexto.orientacoes, agente.instrucoes);
  assert.deepEqual(contexto.fontes, minhaPrevia.fontes);
  console.log('Fontes de IA, prévia, busca, escopo por aluno e isolamento conferidos.');
}
