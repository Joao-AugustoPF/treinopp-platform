import assert from 'node:assert/strict';

export default async function testarAutomacaoWhatsApp({ owner, second, student, reception, get, post, request,
  sql, wa, evolution, rodada }) {
  const { id: academia } = await post(owner, '/academias', { nome: 'Automação WhatsApp 056' });
  const { id: outra } = await post(second, '/academias', { nome: 'Outro espaço de automação 056' });
  const A = '/academias/' + academia, B = '/academias/' + outra, base = A + '/whatsapp';
  const put = (ator, rota, dados, status = 200) => request(ator, 'PUT', rota, dados, status);
  const executar = () => request(owner, 'POST', base + '/automacao/executar');
  const contar = consulta => Number(sql(consulta));
  const criarAluno = async (nome, telefone) => (await post(owner, A + '/alunos', {
    nome: 'Automação 056 ' + nome, email: 'automacao056-' + nome + '@example.org', telefone,
    dataNascimento: '1995-01-01',
  })).id;
  const consentir = (id, telefone, autorizado = true, status = 200) => put(owner,
    base + '/consentimento/' + id, { autorizado, telefone, canal: 'presencial', comprovante: 'Registro de ensaio 056' }, status);
  const telefone = n => '+551190000' + String(n).padStart(4, '0');
  const historico = () => get(owner, base + '/automacao/envios?pageSize=100');
  const inicial = await get(owner, base + '/automacao');
  assert.ok(!inicial.inatividade.ativa && !inicial.vencimento.ativa && !inicial.atraso.ativa);
  await get(student, base + '/automacao', 403);
  await put(reception, base + '/automacao', inicial, 403);
  await get(second, base + '/automacao', 403);
  await get(owner, base + '/automacao/envios?pageSize=101', 400);
  await request(student, 'POST', base + '/automacao/executar', undefined, 403);
  await put(owner, base + '/automacao', { ...inicial, inatividade: { ...inicial.inatividade, dias: 0 } }, 400);
  await put(owner, base + '/automacao', { ...inicial, inatividade: { ...inicial.inatividade, texto: 'Olá {segredo}' } }, 400);
  await put(owner, base + '/automacao', { ...inicial, inesperado: true }, 400);

  const inativo = await criarAluno('inativo', telefone(656));
  const optout = await criarAluno('optout', telefone(657));
  const sem = await criarAluno('sem', telefone(658));
  const revogado = await criarAluno('revogado', telefone(659));
  const alterado = await criarAluno('alterado', telefone(660));
  const concorrente = await criarAluno('concorrente', telefone(661));
  const recente = await criarAluno('recente', telefone(668));
  const ambiguo = await criarAluno('ambiguo', telefone(669));
  const inativoSemVinculo = await criarAluno('desativado', telefone(670));
  sql(`UPDATE alunos SET criado_em=now()-interval '30 days' WHERE academia_id=${academia}
    AND id IN (${[inativo, optout, sem, revogado, alterado].join(',')})`);
  const vazio = await get(owner, base + '/consentimento/' + inativo);
  assert.equal(vazio.autorizado, false);
  assert.equal(vazio.registradoEm, null);
  await get(second, B + '/whatsapp/consentimento/' + inativo, 404);
  await put(student, base + '/consentimento/' + inativo, {}, 403);
  await consentir(inativo, telefone(656));
  await consentir(optout, telefone(657));
  await consentir(revogado, telefone(659));
  assert.equal((await consentir(revogado, telefone(659), false)).autorizado, false);
  await consentir(alterado, telefone(660));
  await consentir(recente, telefone(668));
  await consentir(ambiguo, telefone(669));
  await consentir(inativoSemVinculo, telefone(670));
  sql(`UPDATE alunos SET status='inativo',criado_em=now()-interval '30 days' WHERE id=${inativoSemVinculo}`);
  await criarAluno('duplicado', telefone(669));
  assert.equal((await get(owner, base + '/consentimento/' + ambiguo)).autorizado, false);
  await consentir(ambiguo, telefone(669), true, 409);
  sql(`UPDATE alunos SET telefone='${telefone(662)}' WHERE academia_id=${academia} AND id=${alterado}`);
  assert.equal((await get(owner, base + '/consentimento/' + alterado)).autorizado, false);
  await consentir(alterado, telefone(660), true, 409);
  assert.equal((await get(owner, base + '/consentimento/' + sem)).autorizado, false);

  let conectado = false;
  try {
    await evolution.parear(request, owner, A);
    conectado = true;
    assert.equal((await evolution.conectar(A, telefone(655))).status, 200);
    const injetarEvolution = async evento => assert.equal((await evolution.injetar(evolution.api, A, evento)).status, 200);
    await injetarEvolution(evolution.mensagem({ from: telefone(657), texto: 'PARAR' }));
    assert.equal((await get(owner, base + '/consentimento/' + optout)).autorizado, false);

    // A zona escolhida mantém o relógio local longe de 23:59 durante o ensaio.
    const zona = sql(`SELECT CASE WHEN extract(hour FROM now() AT TIME ZONE 'Pacific/Kiritimati') >= 23
      THEN 'America/Los_Angeles' ELSE 'Pacific/Kiritimati' END`);
    sql(`UPDATE academias SET fuso='${zona}' WHERE id=${academia}`);
    // Sete dias civis locais, embora tenham passado menos de sete períodos de 24 horas.
    sql(`UPDATE alunos SET criado_em=(((now() AT TIME ZONE '${zona}')::date - 7) + time '23:59')
      AT TIME ZONE '${zona}' WHERE id=${inativo}`);
    sql(`UPDATE alunos SET criado_em=(((now() AT TIME ZONE '${zona}')::date - 6) + time '23:59')
      AT TIME ZONE '${zona}' WHERE id=${recente}`);
    const config = structuredClone(inicial);
    config.inatividade = { ...config.inatividade, ativa: true, dias: 7, horario: '23:59',
      templateNome: 'inatividade_056', templateIdioma: 'pt_BR' };
    config.vencimento = { ...config.vencimento, ativa: true, dias: 3, horario: '00:00',
      templateNome: 'vencimento_056', templateIdioma: 'pt_BR' };
    config.atraso = { ...config.atraso, ativa: true, dias: 2, horario: '00:00',
      templateNome: 'atraso_056', templateIdioma: 'pt_BR' };
    await put(owner, base + '/automacao', config);
    const antes = evolution.envios.length;
    assert.equal((await executar()).processados, 0);
    assert.equal(evolution.envios.length, antes);
    config.inatividade.horario = '00:00';
    await put(owner, base + '/automacao', config);
    const previa=base+'/automacao/previa';
    await get(second,previa,403);
    await get(student,previa,403);
    assert.deepEqual(await get(owner,previa),{inatividade:1,vencimento:0,atraso:0});
    assert.equal(evolution.envios.length,antes);
    assert.equal((await historico()).total,0);
    await rodada('mensagens');
    assert.equal((await get(owner,previa)).inatividade,0);
    assert.equal(evolution.envios.length, antes + 1);
    assert.equal(evolution.envios.at(-1).body.number, telefone(656).slice(1));
    assert.match(evolution.envios.at(-1).body.text, /Automação 056 inativo/);
    const primeiro = (await historico()).items.find(e => e.alunoId === inativo);
    assert.equal(primeiro.motivo, 'inatividade');
    assert.equal(primeiro.situacao, 'enviada');
    assert.ok(primeiro.mensagemId);
    assert.equal(contar(`SELECT count(*) FROM wa_mensagens WHERE id=${primeiro.mensagemId}
      AND direcao='saida' AND autor_id IS NULL AND tipo='texto' AND estado='enviada'`), 1);
    const provedorId = sql(`SELECT provedor_id FROM wa_mensagens WHERE id=${primeiro.mensagemId}`);
    await injetarEvolution(evolution.status(provedorId, 'READ'));
    assert.equal(sql(`SELECT estado FROM wa_mensagens WHERE id=${primeiro.mensagemId}`), 'lida');
    assert.equal((await executar()).processados, 0);

    // Duas execuções simultâneas disputam a mesma reserva.
    sql(`UPDATE alunos SET criado_em=now()-interval '30 days' WHERE id=${concorrente}`);
    await consentir(concorrente, telefone(661));
    await Promise.all([executar(), executar()]);
    assert.equal(evolution.envios.length, antes + 2);
    assert.equal(contar(`SELECT count(*) FROM wa_automacao_envios WHERE academia_id=${academia}
      AND aluno_id=${concorrente} AND motivo='inatividade'`), 1);

    // Competência paga entre a fila e o envio deve ser cancelada.
    const hoje = sql(`SELECT (now() AT TIME ZONE '${zona}')::date`);
    const plano = (await post(owner, A + '/planos', { nome: 'Plano 056', valorCentavos: 10000, duracaoMeses: 12 })).id;
    const gerar = async (aluno, deslocamento) => {
      const assinatura = (await post(owner, A + '/assinaturas', { planoId: plano, alunoId: aluno, inicio: hoje.slice(0, 7) + '-01' })).id;
      const mensalidade = (await post(owner, A + '/assinaturas/' + assinatura + '/mensalidades', { competencia: hoje.slice(0, 7) })).id;
      sql(`UPDATE mensalidades SET vencimento=DATE '${hoje}' + (${deslocamento}) WHERE id=${mensalidade}`);
      return mensalidade;
    };
    const venc = await criarAluno('vencimento', telefone(663));
    const pago = await criarAluno('pago', telefone(664));
    const atraso = await criarAluno('atraso', telefone(665));
    for (const [id, tel] of [[venc, 663], [pago, 664], [atraso, 665]]) await consentir(id, telefone(tel));
    const mensalVenc = await gerar(venc, 2), mensalPago = await gerar(pago, 2);
    await gerar(atraso, -3);
    sql(`INSERT INTO wa_automacao_envios(academia_id,aluno_id,telefone,canal_id,canal_geracao,motivo,fato,mensalidade_id,versao)
      SELECT ${academia},${pago},'${telefone(664)}',c.id,c.automacao_geracao,'vencimento',to_char(m.competencia,'YYYY-MM-DD'),m.id,a.versao
      FROM wa_canais c JOIN wa_automacoes a USING (academia_id) JOIN mensalidades m ON m.academia_id=c.academia_id
      WHERE c.academia_id=${academia} AND c.ativo AND m.id=${mensalPago}`);
    await post(owner, A + '/mensalidades/' + mensalPago + '/pagamentos', { forma: 'pix' });
    const quantidade = evolution.envios.length;
    await executar();
    assert.equal(evolution.envios.length, quantidade + 2);
    assert.ok(evolution.envios.slice(quantidade).some(e => e.body.number === telefone(663).slice(1)));
    assert.ok(evolution.envios.slice(quantidade).some(e => e.body.number === telefone(665).slice(1)));
    assert.equal((await historico()).items.find(e => e.alunoId === pago).situacao, 'cancelada');
    assert.ok((await historico()).items.some(e => e.alunoId === venc && e.motivo === 'vencimento'));
    assert.ok(mensalVenc > 0);

    // Uma reserva no canal antigo é cancelada mesmo após conectar a Cloud.
    const troca = await criarAluno('troca', telefone(666));
    await consentir(troca, telefone(666));
    sql(`UPDATE alunos SET criado_em=now()-interval '30 days' WHERE id=${troca}`);
    sql(`INSERT INTO wa_automacao_envios(academia_id,aluno_id,telefone,canal_id,canal_geracao,motivo,fato,versao)
      SELECT ${academia},a.id,'${telefone(666)}',c.id,c.automacao_geracao,'inatividade',
        to_char(a.criado_em AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US'),v.versao
      FROM alunos a JOIN wa_canais c ON c.academia_id=a.academia_id JOIN wa_automacoes v ON v.academia_id=a.academia_id
      WHERE a.id=${troca} AND c.ativo`);
    await request(owner, 'DELETE', base, undefined, 204);
    conectado = false;
    await wa.conectar(request, owner, A);
    conectado = true;
    await put(owner, base + '/automacao', { ...config,
      inatividade: { ...config.inatividade, templateNome: '', templateIdioma: '' } }, 409);
    const cloudAntes = wa.envios.length;
    await executar();
    assert.equal(wa.envios.length, cloudAntes);
    assert.equal((await historico()).items.find(e => e.alunoId === troca).situacao, 'cancelada');
    assert.equal((await get(owner, base + '/consentimento/' + optout)).autorizado, false);
    assert.equal((await consentir(optout, telefone(657))).autorizado, true);
    await executar();
    assert.equal(wa.envios.length, cloudAntes + 1);
    const template = wa.envios.at(-1).body.template;
    assert.equal(template.name, 'inatividade_056');
    assert.equal(template.language.code, 'pt_BR');
    assert.deepEqual(template.components[0].parameters.map(p => p.text), ['Automação 056 optout', '7']);
    await executar();
    assert.equal(wa.envios.length, cloudAntes + 1);

    // Um erro incerto nunca é repetido na rodada seguinte.
    const incerto = await criarAluno('incerto', telefone(667));
    sql(`UPDATE alunos SET criado_em=now()-interval '30 days' WHERE id=${incerto}`);
    await consentir(incerto, telefone(667));
    wa.falharProximo('incerta');
    await executar();
    assert.equal((await historico()).items.find(e => e.alunoId === incerto).situacao, 'incerta');
    const depois = wa.envios.length;
    await executar();
    assert.equal(wa.envios.length, depois);
  } finally {
    if (conectado) await request(owner, 'DELETE', base, undefined, 204);
  }
  console.log('Automação WhatsApp: consentimento, calendário, concorrência e provedores verificados.');
}
