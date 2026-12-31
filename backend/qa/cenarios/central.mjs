import assert from 'node:assert/strict';

export default async function central({
  A,
  B,
  owner,
  second,
  teacher,
  treinadorId,
  reception,
  student,
  request,
  post,
  get,
  sql,
  me,
}) {
  const criar = async (nome) => (await post(owner, '/academias', { nome })).id;
  const sede = await criar('Unidade Sul');
  const filial = await criar('Unidade Norte');
  const personal = (
    await post(owner, '/academias', {
      nome: 'Personal Central',
      tipo: 'personal',
      emailProfissional: 'pc@example.org',
    })
  ).id;
  const base = '/academias/' + sede;
  const path = base + '/central';
  const redes = path + '/redes';
  const relatorio = path + '/relatorios?mes=2023-05';
  const autor = (await me(owner)).id;
  const aluno = (espaco, n, treinador) =>
    post(owner, espaco + '/alunos', {
      nome: 'Carteira ' + n,
      email: 'carteira' + n + '@example.org',
      telefone: '11990909090',
      dataNascimento: '1999-09-16',
      treinadorId: treinador,
    });
  const proprio = await aluno(A, 1, treinadorId);
  const alheio = await aluno(A, 2);
  const filtro = A + '/central/alunos?q=Carteira';
  await get(student, filtro, 403);
  await get(reception, filtro, 403);
  await get(second, filtro, 403);
  await get(teacher, A + '/central/relatorios?mes=2023-05', 403);
  await get(teacher, A + '/central/auditoria?mes=2023-05', 403);
  await get(owner, filtro + '&filtro=nao', 400);
  await get(owner, path + '/alunos?q=%00', 400);
  await get(owner, path + '/alunos?pageSize=0', 400);
  await post(teacher, A + '/alunos/' + proprio.id + '/acompanhamento', {
    texto: 'Nota particular da carteira',
    retornoEm: '2023-01-12',
    chave: 'centro',
  });
  sql(
    "UPDATE alunos SET criado_em=now()-interval '30 days',status='ativo' WHERE id IN (" +
      [proprio.id, alheio.id].join(',') +
      ')'
  );
  const minha = await get(teacher, filtro);
  assert.deepEqual(
    minha.items.map((x) => x.id),
    [proprio.id]
  );
  assert.equal(minha.retornos, 1);
  assert.equal(minha.semTreino, 1);
  assert.equal(minha.inativos, 1);
  const pagina = await get(owner, filtro + '&filtro=inativos&pageSize=1&page=1');
  assert.equal(pagina.total, 2);
  assert.equal(pagina.items[0].id, alheio.id);
  await post(teacher, A + '/alunos/' + proprio.id + '/acompanhamento', {
    texto: 'Retorno concluído',
    chave: 'centro2',
  });
  assert.equal((await get(teacher, filtro + '&filtro=retornos')).total, 0);
  const individual = '/academias/' + personal + '/central';
  await get(owner, individual + '/redes', 404);
  await get(owner, individual + '/relatorios?mes=2023-05');
  await get(owner, path + '/relatorios?mes=2023-13', 400);
  await get(owner, relatorio + '&redeId=0', 400);
  const dados = { nome: 'Rede de ensaio', unidades: [sede, filial] };
  await post(owner, redes, { ...dados, unidades: [sede, Number(B.split('/').at(-1))] }, 404);
  await post(owner, redes, { ...dados, unidades: [sede, personal] }, 404);
  await post(owner, redes, { ...dados, unidades: [sede, sede] }, 400);
  await post(owner, redes, { ...dados, unidades: [filial, Number(A.split('/').at(-1))] }, 400);
  const { id } = await post(owner, redes, dados);
  await post(owner, redes, dados, 409);
  const alvo = redes + '/' + id;
  await request(owner, 'PUT', alvo, { ...dados, nome: 'Rede revisada' }, 200);
  const grupos = await get(owner, redes);
  assert.deepEqual(grupos.redes, [{ ...dados, id, nome: 'Rede revisada' }]);
  assert.ok(!grupos.unidades.some((u) => u.id === personal));
  await get(owner, A + '/central/relatorios?mes=2023-05&redeId=' + id, 404);
  await request(second, 'DELETE', B + '/central/redes/' + id, undefined, 404);
  const a = await aluno(base, 3);
  const b = await aluno(base, 4);
  const t = await post(owner, base + '/treinadores', {
    nome: 'Responsável',
    email: 'central@example.org',
  });
  // Uma renovação sem interrupção e uma saída, pagamentos nos limites locais e um estorno posterior.
  sql(`
    INSERT INTO planos (academia_id,nome,valor_centavos,duracao_meses) VALUES (${sede},'Mensal',8000,1);
    INSERT INTO assinaturas (academia_id,aluno_id,plano_id,inicio,fim,valor_centavos,duracao_meses,nome_plano,condicoes)
    SELECT ${sede}, x.aluno,p.id,x.inicio::date,x.fim::date,8000,1,p.nome,'' FROM planos p,
    (VALUES (${a.id},'2023-04-01','2023-04-30'),(${a.id},'2023-05-01','2023-05-31'),(${b.id},'2023-04-10','2023-05-09')) x(aluno,inicio,fim) WHERE p.academia_id=${sede};
    INSERT INTO mensalidades(academia_id,aluno_id,assinatura_id,competencia,vencimento,valor_centavos)
    SELECT ${sede},aluno_id,id,'2023-05-01','2023-05-02',8000 FROM assinaturas WHERE academia_id=${sede} AND fim>='2023-05-01';
    INSERT INTO pagamentos(academia_id,mensalidade_id,forma,pago_em,baixado_por,motivo_baixa,estornado_em,estornado_por,motivo_estorno)
    SELECT ${sede},id,'pix','2023-06-01 02:59:59+00',${autor},'Ensaio','2023-06-01 03:00+00',${autor},'Ensaio' FROM mensalidades WHERE academia_id=${sede} AND aluno_id=${a.id};
    INSERT INTO produtos_loja(academia_id,nome,preco_centavos) VALUES (${filial},'Água',250);
    INSERT INTO vendas_loja(academia_id,produto_id,vendedor_id,criado_por,quantidade,unitario_centavos,valor_centavos,realizada_em,chave,resumo)
    SELECT ${filial},id,${autor},${autor},2,250,500,'2023-05-03 12:00+00','ens-venda','teste' FROM produtos_loja WHERE academia_id=${filial};
    INSERT INTO aulas(academia_id,treinador_id,nome,inicio,fim,capacidade,local,status) VALUES
    (${sede},${t.id},'Yoga','2023-05-04 15:00+00','2023-05-04 16:00+00',5,'Sala','scheduled'),
    (${sede},${t.id},'Yoga','2023-05-04 16:00+00','2023-05-04 17:00+00',2,'Sala','cancelled');
    INSERT INTO reservas(academia_id,aula_id,aluno_id,solicitante_usuario_id,aluno_informado)
    SELECT ${sede},id,${a.id},${autor},true FROM aulas WHERE academia_id=${sede} AND status='scheduled';
  `);
  const consolidado = relatorio + '&redeId=' + id;
  const { unidades } = await get(owner, consolidado);
  assert.equal(unidades.length, 2);
  assert.equal(unidades.find((u) => u.id === filial).vendasCentavos, 500);
  assert.deepEqual(
    unidades.find((u) => u.id === sede),
    {
      id: sede,
      nome: 'Unidade Sul',
      mensalidadesCentavos: 8000,
      vendasCentavos: 0,
      base: 2,
      retidos: 1,
      vencidas: 2,
      emAtraso: 1,
      atrasoCentavos: 8000,
      reservas: 1,
      vagas: 5,
      aulas: 1,
    }
  );
  assert.equal(
    (await get(owner, path + '/relatorios?mes=2023-06')).unidades[0].mensalidadesCentavos,
    -8000
  );
  sql('UPDATE vinculos SET ativo=false WHERE academia_id=' + filial + ' AND usuario_id=' + autor);
  await get(owner, consolidado, 404);
  assert.deepEqual((await get(owner, redes)).redes[0].unidades, []);
  await request(owner, 'DELETE', alvo, undefined, 204);
  assert.equal((await get(owner, redes)).redes.length, 0);
  await get(owner, consolidado, 404);
  const mes = sql("SELECT to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM')");
  const trilha = path + '/auditoria?mes=' + mes + '&autorId=' + autor;
  await get(second, trilha, 403);
  const log = await get(owner, trilha + '&pageSize=100');
  assert.equal(log.items.filter((e) => e.rota === 'central/redes').length, 1);
  assert.equal(log.items.find((e) => e.rota === 'central/redes').recursoId, id);
  assert.ok(
    log.items.some(
      (e) => e.metodo === 'DELETE' && e.recursoId === id && e.rota === 'central/redes/{redeId}'
    )
  );
  assert.ok(!JSON.stringify(log).includes('example.org'));
  assert.equal((await get(owner, trilha + '&pageSize=1&page=200')).total, log.total);
  const atividade = await get(
    owner,
    A + '/central/auditoria?mes=' + mes + '&autorId=' + (await me(teacher)).id
  );
  assert.ok(atividade.items.some((e) => e.recursoId === proprio.id && e.papel === 'treinador'));
  assert.ok(!JSON.stringify(atividade).includes('Nota particular'));
  console.log('Central, retornos, rede, corte mensal, acesso revogado e auditoria verificados.');
}
