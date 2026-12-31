import assert from 'node:assert/strict';

export default async function matriculas({ owner, second, student, get, post, request, sql, mp }) {
  const origem = (await post(owner, '/academias', { nome: 'Matrículas' })).id;
  const destino = (await post(owner, '/academias', { nome: 'Matrículas Sul' })).id;
  const fora = (await post(second, '/academias', { nome: 'Externa' })).id;
  const a = '/academias/' + origem;
  const b = '/academias/' + destino;
  const recepcao = 'balcao-matriculas';
  await post(
    recepcao,
    '/equipe/aceitar',
    await post(owner, a + '/equipe/convites', { papel: 'recepcao' }),
    204
  );
  const cadastro = (nome, base = a) =>
    post(owner, base + '/alunos', {
      nome,
      email: nome.toLowerCase() + '@matricula.example',
      telefone: '11987654321',
      dataNascimento: '1998-02-17',
    }).then((v) => v.id);
  const plano = (nome, valorCentavos, base = a) =>
    post(owner, base + '/planos', {
      nome,
      valorCentavos,
      duracaoMeses: 6,
      condicoes: 'Contrato de ensaio',
    }).then((v) => v.id);
  const ana = await cadastro('Ana'),
    bia = await cadastro('Bia');
  const normal = await plano('Normal', 12000),
    premium = await plano('Premium', 17000);
  const sul = await plano('Plano Sul', 19500, b);
  const dia = (n) =>
    sql("SELECT ((now() AT TIME ZONE 'America/Sao_Paulo')::date + (" + n + '))::text');
  const hoje = dia(0);
  const assinar = async (alunoId, inicio = hoje) =>
    (await post(owner, a + '/assinaturas', { alunoId, planoId: normal, inicio })).id;
  const id = await assinar(ana);
  const lista = async (aluno, base = a) =>
    (await get(owner, base + '/alunos/' + aluno + '/assinaturas')).items;
  const reg = a + '/matriculas/regras';
  const regras = await get(owner, reg);
  assert.equal(regras.minimoDias, 1);
  const salvar = (mudancas, status = 200) =>
    request(owner, 'PUT', reg, { ...regras, ...mudancas }, status);
  await request(recepcao, 'PUT', reg, regras, 403);
  await request(owner, 'PUT', reg, { trancar: true }, 400);
  await salvar({ minimoDias: 10, maximoDias: 7 }, 400);
  await salvar({
    minimoDias: 7,
    maximoDias: 30,
    limitePausas: 1,
    recepcao: false,
    exigirMotivo: true,
  });
  assert.equal((await get(recepcao, reg)).limitePausas, 1);
  assert.equal((await get(owner, b + '/matriculas/regras')).limitePausas, 0);
  const mov = (i, base = a) => base + '/assinaturas/' + i + '/movimentos';
  const rever = (i, p, status = 200, ator = owner) => post(ator, mov(i) + '/previsao', p, status);
  const confirmar = (i, p, prev, status = 200, ator = owner) =>
    post(ator, mov(i), { ...p, revisao: prev.revisao }, status);
  const aplicar = async (i, p) => confirmar(i, p, await rever(i, p));
  const trancar = { acao: 'trancar', motivo: 'Pedido do aluno' };
  const pausa = { acao: 'congelar', retorno: dia(10), motivo: 'Férias' };
  const voltar = { acao: 'reativar', motivo: 'Retorno' };
  await get(second, mov(id), 403);
  await get(student, mov(id), 403);
  await get(owner, mov(id, b), 404);
  await rever(id, trancar, 403, recepcao);
  await rever(id, { acao: 'trancar' }, 409);
  await rever(id, { ...pausa, retorno: dia(6) }, 409);
  await rever(id, { ...pausa, retorno: dia(31) }, 409);
  await rever(id, { ...pausa, retorno: '2026-02-30' }, 400);
  await post(owner, mov(id), trancar, 400);
  const original = (await lista(ana))[0];
  const fatura = a + '/assinaturas/' + id + '/mensalidades';
  const mes = hoje.slice(0, 7);
  const seguinte = sql("SELECT to_char(date '" + hoje + "' + interval '1 month','YYYY-MM')");
  const cobranca = await post(owner, fatura, { competencia: mes });
  await post(owner, a + '/mensalidades/' + cobranca.id + '/pagamentos', { forma: 'pix' });
  const prev = await rever(id, pausa);
  assert.equal(prev.fim, sql("SELECT (date '" + original.fim + "' + 10)::text"));
  assert.equal(prev.emitidas, 1);
  assert.equal((await get(owner, mov(id))).total, 0);
  const repetidos = await Promise.all([confirmar(id, pausa, prev), confirmar(id, pausa, prev)]);
  assert.deepEqual(repetidos[0], repetidos[1]);
  await confirmar(id, trancar, prev, 409);
  const congelada = (await lista(ana))[0];
  assert.equal(congelada.proximoVencimento, undefined);
  assert.equal(congelada.pausa, 'congelar');
  assert.equal(congelada.ativa, false);
  assert.equal(congelada.retorno, pausa.retorno);
  assert.equal((await get(owner, mov(id))).total, 1);
  await rever(id, trancar, 409);
  await post(owner, fatura, { competencia: seguinte }, 409);
  assert.deepEqual(await post(owner, fatura, { competencia: mes }, 200), cobranca);
  assert.equal(
    (await post(owner, a + '/mensalidades/gerar', { competencia: seguinte }, 200)).criadas,
    0
  );
  const treinador = await post(owner, a + '/treinadores', {
    nome: 'Professor',
    email: 'prof@matricula.example',
  });
  const aula = await post(owner, a + '/aulas', {
    nome: 'Mat Pilates',
    tipo: 'funcional',
    treinadorId: treinador.id,
    capacidade: 1,
    inicio: new Date(Date.now() + 86400000).toISOString(),
    fim: new Date(Date.now() + 90000000).toISOString(),
    local: 'Sala 1',
    status: 'scheduled',
  });
  const reservas = a + '/aulas/' + aula.id + '/reservas';
  await post(owner, reservas, { alunoId: ana }, 409);
  const exercicio = await post(owner, a + '/exercicios', { nome: 'Remada' });
  const modelo = await post(owner, a + '/modelos-treino', {
    nome: 'Treino A',
    tipo: 'Força',
    frequenciaSemanal: 3,
    orientacoes: '',
    exercicios: [{ exercicioId: exercicio.id, series: 2, repeticoes: 8, pesoGramas: 0 }],
  });
  const treino = await post(owner, a + '/treinos', { alunoId: ana, modeloId: modelo.id });
  const serie = { exercicioId: exercicio.id, serie: 1, repeticoes: 8, pesoGramas: 0 };
  const series = a + '/treinos/' + treino.id + '/series';
  await post(owner, series, serie, 409);
  await salvar({ limitePausas: 1, retornoAntecipado: false });
  await rever(id, voltar, 409);
  await salvar({ limitePausas: 1 });
  await aplicar(id, voltar);
  assert.equal((await lista(ana))[0].fim, original.fim);
  const reserva = await post(owner, reservas, { alunoId: ana });
  await post(owner, series, serie);
  await rever(id, trancar, 409);
  await salvar({});
  const manual = await rever(id, trancar, 200, recepcao);
  await confirmar(id, trancar, manual, 200, recepcao);
  assert.equal((await lista(ana))[0].pausa, 'trancar');
  await request(owner, 'PUT', a + '/reservas/' + reserva.id + '/presenca', undefined, 409);
  await post(owner, fatura, { competencia: seguinte }, 409);
  await aplicar(id, voltar);
  assert.equal((await lista(ana))[0].fim, original.fim);
  const troca = { acao: 'trocar', planoId: premium };
  const anterior = await rever(id, troca);
  await salvar({ manterFimNaTroca: true });
  await confirmar(id, troca, anterior, 409);
  await aplicar(id, troca);
  const contratos = await lista(ana);
  const novo = contratos.find((v) => v.ativa);
  assert.equal(novo.valorCentavos, 17000);
  assert.equal(novo.fim, original.fim);
  assert.equal(contratos.find((v) => v.id === id).encerramento, 'trocar');
  await post(owner, a + '/assinaturas/' + novo.id + '/mensalidades', { competencia: mes }, 409);
  assert.equal((await get(owner, a + '/alunos/' + ana + '/mensalidades')).items[0].status, 'pago');
  const transferir = { acao: 'transferir', alunoId: bia };
  await rever(novo.id, { ...transferir, alunoId: ana }, 400);
  await salvar({ transferirAluno: false });
  await rever(novo.id, transferir, 409);
  await salvar({});
  const leitura = await rever(novo.id, transferir);
  const alternativa = await rever(novo.id, trancar);
  await confirmar(novo.id, transferir, leitura);
  await confirmar(novo.id, trancar, alternativa, 409);
  assert.equal(
    (await lista(ana)).some((v) => v.ativa),
    false
  );
  const recebida = (await lista(bia))[0];
  assert.equal(recebida.valorCentavos, 17000);
  assert.equal(recebida.fim, original.fim);
  const unidade = { acao: 'transferir', academiaId: destino, planoId: sul };
  await rever(recebida.id, { ...unidade, academiaId: fora }, 403);
  await rever(recebida.id, unidade, 403, recepcao);
  await rever(recebida.id, unidade, 409);
  const alunaSul = await cadastro('Bia', b);
  sql("UPDATE alunos SET data_nascimento='1998-02-18' WHERE id=" + alunaSul);
  await rever(recebida.id, unidade, 409);
  sql("UPDATE alunos SET data_nascimento='1998-02-17' WHERE id=" + alunaSul);
  await rever(recebida.id, { ...unidade, planoId: normal }, 404);
  await request(
    owner,
    'PUT',
    b + '/matriculas/regras',
    { ...regras, transferirUnidade: false },
    200
  );
  await rever(recebida.id, unidade, 409);
  await request(owner, 'PUT', b + '/matriculas/regras', regras, 200);
  await aplicar(recebida.id, unidade);
  const transferida = (await lista(alunaSul, b))[0];
  assert.equal(transferida.planoId, sul);
  assert.equal(transferida.valorCentavos, 17000);
  assert.equal(transferida.fim, original.fim);
  await post(
    owner,
    b + '/assinaturas/' + transferida.id + '/mensalidades',
    { competencia: mes },
    409
  );
  await post(owner, b + '/assinaturas/' + transferida.id + '/mensalidades', {
    competencia: seguinte,
  });
  assert.equal(
    (await get(owner, b + '/alunos/' + alunaSul + '/mensalidades')).items[0].valorCentavos,
    17000
  );
  assert.equal((await get(owner, mov(transferida.id, b))).items[0].acao, 'receber');
  assert.equal((await get(owner, mov(id) + '?pageSize=1')).total, 5);
  const teste = await cadastro('Retorno');
  const suspensa = await assinar(teste);
  await aplicar(suspensa, pausa);
  sql(
    "UPDATE movimentos_matricula SET dia=date '" +
      dia(-10) +
      "',retorno=date '" +
      hoje +
      "' WHERE assinatura_id=" +
      suspensa
  );
  assert.equal((await lista(teste))[0].ativa, true);
  await rever(suspensa, voltar, 409);
  const deslocada = dia(10);
  assert.equal((await lista(teste))[0].proximoVencimento, deslocada);
  await post(owner, a + '/assinaturas/' + suspensa + '/mensalidades', {
    competencia: deslocada.slice(0, 7),
  });
  assert.equal(
    (await get(owner, a + '/alunos/' + teste + '/mensalidades')).items[0].vencimento,
    deslocada
  );
  const antigo = await cadastro('Antigo');
  const anteriorId = await assinar(antigo, mes + '-01');
  await aplicar(anteriorId, troca);
  await post(owner, a + '/mensalidades/gerar', { competencia: mes }, 200);
  const cobradas = await get(owner, a + '/alunos/' + antigo + '/mensalidades');
  assert.equal(cobradas.total, 1);
  assert.equal(cobradas.items[0].valorCentavos, 17000);
  const agendado = await cadastro('Agendado');
  const vigente = await assinar(agendado);
  const depois = sql('SELECT (fim+1)::text FROM assinaturas WHERE id=' + vigente);
  await assinar(agendado, depois);
  await rever(vigente, pausa, 409);
  await rever(vigente, { acao: 'transferir', alunoId: antigo }, 409);
  assert.ok((await lista(agendado)).find((s) => s.id === vigente).ativa);
  const duplo = await cadastro('Duplo');
  const disputa = await assinar(duplo);
  const t = await rever(disputa, trancar),
    c = await rever(disputa, pausa);
  await Promise.all([
    confirmar(disputa, trancar, t, [200, 409]),
    confirmar(disputa, pausa, c, [200, 409]),
  ]);
  assert.equal((await get(owner, mov(disputa))).total, 1);
  assert.equal((await lista(duplo))[0].ativa, false);
  const inad = await cadastro('Debito');
  const inicio = dia(-33),
    atraso = await assinar(inad, inicio);
  await post(owner, a + '/assinaturas/' + atraso + '/mensalidades', {
    competencia: inicio.slice(0, 7),
  });
  await salvar({ exigirEmDia: true });
  await rever(atraso, trancar, 409);
  await salvar({});
  const { url } = await post(owner, a + '/mercadopago/conectar', undefined, 200);
  await post(owner, a + '/mercadopago/callback', mp.authorize(url, '48001'), 204);
  const recorrencia = a + '/assinaturas/' + atraso + '/recorrencia';
  await post(owner, recorrencia, undefined, 200);
  await rever(atraso, trancar, 409);
  await request(owner, 'DELETE', recorrencia, undefined, 204);
  await aplicar(atraso, trancar);
  await post(owner, recorrencia, undefined, 409);
  console.log(
    'Matrículas, regras, acesso, histórico, calendário, concorrência e transferências verificados.'
  );
}
