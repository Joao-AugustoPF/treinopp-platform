import assert from 'node:assert/strict';

export default async function treinos({ owner, second, teacher, treinadorId, A, B, get, post, request, invite, sql, rodada }) {
  const aluno = 'aluno-treinos-021';
  const outro = 'outro-treinos-021';
  const criarAluno = async (sufixo, usuario) => {
    const { id } = await post(owner, A + '/alunos', {
      nome: 'Aluno ' + sufixo, email: 'treinos-' + sufixo + '@example.org',
      telefone: '11999992222', dataNascimento: '1998-10-10',
    });
    await invite(id, usuario);
    return id;
  };
  const alunoId = await criarAluno('principal', aluno);
  await criarAluno('outro', outro);
  sql('UPDATE alunos SET treinador_id=' + treinadorId + ',max_reservas=1 WHERE id=' + alunoId);

  const equipamentos = A + '/equipamentos-treino';
  const cadastrado = await post(owner, equipamentos, { nome: 'Banco de teste %', tipo: 'Banco', imagem: 'banco' });
  const barra = await post(owner, equipamentos, { nome: 'Barra de teste', tipo: 'Barra', imagem: 'barra' });
  await post(owner, equipamentos, { nome: 'banco de teste %' }, 409);
  await post(owner, equipamentos, { nome: 'Inválido', tipo: 'banco' }, 400);
  await request(aluno, 'PUT', equipamentos + '/' + cadastrado.id, { nome: 'Negado' }, 403);
  await request(second, 'PUT', equipamentos + '/' + cadastrado.id, { nome: 'Negado' }, 403);
  const filtrados = await get(owner, equipamentos + '?q=%25&tipos=Banco,Barra&ordem=exercicios');
  assert.equal(filtrados.total, 1);
  assert.equal(filtrados.items[0].id, cadastrado.id);
  assert.ok(filtrados.items[0].totalExercicios > 0);
  const ordenados = await get(owner, equipamentos + '?tipos=Banco,Barra&ordem=exercicios');
  assert.ok(ordenados.items[0].totalExercicios >= ordenados.items[1].totalExercicios);
  await get(owner, equipamentos + '?tipos=Invalido', 400);
  await get(owner, equipamentos + '?ordem=abc', 400);
  await request(owner, 'PUT', equipamentos + '/' + cadastrado.id, { nome: 'Barra de teste' }, 409);
  await request(owner, 'PUT', equipamentos + '/' + cadastrado.id, { nome: 'Banco atualizado', tipo: 'Banco' }, 204);
  const atualizado = (await get(owner, equipamentos + '?q=Banco atualizado')).items[0];
  assert.equal(atualizado.imagem, undefined);
  assert.equal(atualizado.tipo, 'Banco');
  await request(owner, 'DELETE', equipamentos + '/' + barra.id, undefined, 204);
  await request(owner, 'PUT', equipamentos + '/' + barra.id, { nome: 'Arquivado' }, 404);
  const { id: equipamentoId } = await post(owner, equipamentos, { nome: 'Barra QA 021' });
  assert.ok((await get(aluno, equipamentos)).items.some((item) => item.id === equipamentoId));
  await post(aluno, equipamentos, { nome: 'Negado' }, 403);
  const { id: custom } = await post(owner, A + '/exercicios', { nome: 'Exercício QA 021', descricao: 'Orientação própria' });
  const movekit = (await get(owner, A + '/exercicios?q=Supino%20reto%20com%20barra')).items
    .find((item) => item.movekit?.slug === 'barbell-bench-press');
  assert.ok(movekit);
  const estrangeiro = (await get(second, B + '/exercicios?pageSize=1')).items[0].id;
  const modelos = A + '/modelos-treino';
  const prescricao = {
    nome: 'Força QA 021', tipo: 'Força', frequenciaSemanal: 3, orientacoes: 'Controlar o movimento',
    exercicios: [
      { exercicioId: movekit.id, series: 2, repeticoes: 10, pesoGramas: 10000, descansoSegundos: 90, equipamentoId },
      { exercicioId: custom, series: 1, repeticoes: 12, pesoGramas: 0, orientacoes: 'Manter postura' },
    ],
  };
  await post(aluno, modelos, prescricao, 403);
  await post(owner, modelos, { ...prescricao, exercicios: [{ ...prescricao.exercicios[0], exercicioId: estrangeiro }] }, 404);
  const { id: modeloId } = await post(teacher, modelos, prescricao);
  assert.ok((await get(owner, modelos)).items.some((item) => item.id === modeloId));
  const modelo = await get(teacher, modelos + '/' + modeloId);
  assert.equal(modelo.exercicios[0].movekit.slug, 'barbell-bench-press');
  assert.equal(modelo.exercicios[1].nome, 'Exercício QA 021');
  const { id: treinoId } = await post(owner, A + '/treinos', { alunoId, modeloId });
  const treino = A + '/treinos/' + treinoId;
  const avisosTreino = A + '/notificacoes?q=Treino%20dispon%C3%ADvel';
  await rodada('api');
  assert.equal((await get(aluno, avisosTreino)).naoLidas, 1);
  assert.equal((await get(outro, avisosTreino)).total, 0);
  await get(outro, treino, 403);
  await get(second, B + '/treinos/' + treinoId, 404);
  const serie = { exercicioId: movekit.id, serie: 1, repeticoes: 9, pesoGramas: 11000 };
  await post(outro, treino + '/series', serie, 403);
  await post(aluno, treino + '/series', { ...serie, serie: 3 }, 400);
  await post(aluno, treino + '/series', serie);
  await post(aluno, treino + '/series', serie, 409);
  await request(teacher, 'PUT', modelos + '/' + modeloId, { ...prescricao, nome: 'Modelo alterado' }, 204);
  let detalhe = await get(aluno, treino);
  assert.equal(detalhe.nome, prescricao.nome);
  assert.equal(detalhe.status, 'em_andamento');
  assert.ok(detalhe.seriesRealizadas[0].realizadaEm);
  assert.equal(detalhe.exercicios[0].descansoSegundos, 90);
  assert.equal((await get(teacher, A + '/alunos/' + alunoId + '/treinos')).total, 1);
  await request(owner, 'PUT', treino, { ...prescricao, exercicios: [prescricao.exercicios[1]] }, 409);
  await request(aluno, 'PUT', treino, prescricao, 403);
  await request(teacher, 'PUT', treino, { ...prescricao, nome: 'Treino editado' }, 204);
  await post(aluno, treino + '/conclusao', undefined, 409);
  await post(aluno, treino + '/series', { ...serie, serie: 2 });
  await post(aluno, treino + '/series', { ...serie, exercicioId: custom });
  await post(aluno, treino + '/conclusao', undefined, 204);
  detalhe = await get(aluno, treino);
  assert.equal(detalhe.status, 'concluido');
  assert.equal(detalhe.seriesRealizadas.length, 3);
  assert.ok(detalhe.concluidoEm);
  assert.equal((await get(aluno, avisosTreino)).total, 0);
  const carteira = await get(teacher, A + '/central/alunos?q=Aluno%20principal&filtro=semTreino');
  const concluido = carteira.items.find((item) => item.id === alunoId);
  assert.ok(concluido?.temTreinoConcluido);
  assert.equal(concluido.treinoId, null);
  await request(owner, 'DELETE', equipamentos + '/' + equipamentoId, undefined, 204);
  await post(owner, A + '/treinos', { alunoId, modeloId }, 409);
  await request(owner, 'DELETE', modelos + '/' + modeloId, undefined, 204);
  assert.ok((await get(owner, modelos + '/' + modeloId)).arquivadoEm);
  await post(owner, A + '/treinos', { alunoId, modeloId }, 409);
  await request(owner, 'DELETE', A + '/exercicios/' + custom, undefined, 204);
  await post(owner, modelos, { ...prescricao, exercicios: [prescricao.exercicios[1]] }, 409);
  const { id: modeloAtivo } = await post(owner, modelos, {
    ...prescricao, exercicios: [{ exercicioId: movekit.id, series: 1, repeticoes: 10, pesoGramas: 0 }],
  });
  sql("UPDATE alunos SET status='inativo' WHERE id=" + alunoId);
  await post(owner, A + '/treinos', { alunoId, modeloId: modeloAtivo }, 409);
  sql("UPDATE alunos SET status='ativo' WHERE id=" + alunoId);

  // O vínculo anterior pode permanecer, sem liberar um novo uso no mesmo treino.
  const equip = (await post(owner, equipamentos, { nome: 'Suporte histórico' })).id;
  const ex = (await post(owner, A + '/exercicios', { nome: 'Histórico' })).id;
  const antigo = { exercicioId: ex, equipamentoId: equip, series: 2, repeticoes: 5, pesoGramas: 5000 };
  const atual = { exercicioId: movekit.id, series: 1, repeticoes: 10, pesoGramas: 0 };
  const treinoHistorico = { ...prescricao, exercicios: [antigo, atual] };
  const origem = (await post(owner, modelos, treinoHistorico)).id;
  const caminho = A + '/treinos/' + (await post(owner, A + '/treinos', { modeloId: origem, alunoId })).id;
  await post(aluno, caminho + '/series', { ...serie, exercicioId: ex });
  await request(owner, 'PUT', A + '/exercicios/' + ex, { nome: 'Renomeado' }, 204);
  await request(owner, 'DELETE', A + '/exercicios/' + ex, undefined, 204);
  await request(owner, 'DELETE', equipamentos + '/' + equip, undefined, 204);
  await post(owner, A + '/treinos', { modeloId: origem, alunoId }, 409);
  await request(owner, 'PUT', caminho, { ...treinoHistorico, exercicios: [atual] }, 409);
  await request(owner, 'PUT', caminho, { ...treinoHistorico, exercicios: [antigo, { ...atual, equipamentoId: equip }] }, 409);
  await request(owner, 'PUT', caminho, { ...treinoHistorico, exercicios: [atual, { ...antigo, series: 3 }] }, 204);
  const preservado = await get(aluno, caminho);
  assert.equal(preservado.exercicios[1].nome, 'Histórico');
  assert.equal(preservado.exercicios[1].equipamentoId, equip);
  assert.equal(preservado.exercicios[1].series, 3);
  assert.equal(preservado.seriesRealizadas[0].pesoGramas, serie.pesoGramas);
  await request(owner, 'PUT', caminho, { ...treinoHistorico, exercicios: [antigo] }, 204);
  assert.equal((await get(aluno, caminho)).exercicios.length, 1);
  await request(owner, 'PUT', caminho, { ...treinoHistorico, exercicios: [antigo, prescricao.exercicios[1]] }, 409);

  const base = A + '/treinadores/' + treinadorId;
  const data = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const diaSemana = new Date(data + 'T12:00:00Z').getUTCDay();
  const horario = { diaSemana, inicioMinuto: 600, fimMinuto: 780, duracaoMinutos: 60, intervaloMinutos: 0, local: 'Sala QA' };
  await request(aluno, 'PUT', base + '/disponibilidade', { horarios: [horario] }, 403);
  await request(teacher, 'PUT', base + '/disponibilidade', { horarios: [horario, horario] }, 400);
  await request(teacher, 'PUT', base + '/disponibilidade', { horarios: [horario] }, 204);
  assert.deepEqual((await get(aluno, base)).diasAvaliacao, [horario.diaSemana]);
  assert.equal((await get(teacher, base + '/disponibilidade')).fuso, 'America/Sao_Paulo');
  await get(aluno, base + '/disponibilidade', 403);
  const slots = () => get(aluno, base + '/horarios-disponiveis?data=' + data + '&pageSize=100');
  const livres = await slots();
  assert.equal(livres.total, 3);
  assert.deepEqual(Object.keys(livres.items[0]).sort(), ['fim', 'inicio', 'local']);
  await get(aluno, base + '/horarios-disponiveis?data=incorreta', 400);
  const instante = (hora) => data + 'T' + hora + ':00-03:00';
  const avaliacao = { treinadorId, inicio: instante('10:00'), fim: instante('11:00') };
  const concorrentes = await Promise.all([
    post(owner, A + '/aulas', { nome: 'Aula concorrente QA', ...avaliacao, capacidade: 5, local: 'Sala QA' }, [201, 409]),
    post(aluno, A + '/avaliacoes', avaliacao, [201, 409]),
  ]);
  assert.equal(concorrentes.filter((item) => item.id).length, 1);
  if (concorrentes[0].id) {
    await request(owner, 'DELETE', A + '/aulas/' + concorrentes[0].id, undefined, 200);
  } else {
    await request(aluno, 'DELETE', A + '/avaliacoes/' + concorrentes[1].id, undefined, 204);
  }
  const aula = await post(owner, A + '/aulas', {
    nome: 'Aula QA 021', treinadorId, inicio: instante('10:00'), fim: instante('11:00'), capacidade: 5, local: 'Sala QA',
  });
  assert.equal((await slots()).total, 2);
  await post(aluno, A + '/avaliacoes', avaliacao, 409);
  await request(owner, 'DELETE', A + '/aulas/' + aula.id, undefined, 200);
  assert.equal((await slots()).total, 3);
  const tentativas = await Promise.all([1, 2].map(() => post(aluno, A + '/avaliacoes', avaliacao, [201, 409])));
  assert.equal(tentativas.filter((item) => item.id).length, 1);
  const reserva = tentativas.find((item) => item.id);
  const segunda = { ...avaliacao, inicio: instante('11:00'), fim: instante('12:00') };
  await post(aluno, A + '/avaliacoes', segunda, 409);
  await request(outro, 'DELETE', A + '/avaliacoes/' + reserva.id, undefined, 403);
  const outraAula = await post(owner, A + '/aulas', {
    nome: 'Aula conflito QA', treinadorId, inicio: instante('11:00'), fim: instante('12:00'), capacidade: 5, local: 'Sala QA',
  });
  await request(aluno, 'PUT', A + '/avaliacoes/' + reserva.id, { inicio: segunda.inicio, fim: segunda.fim }, 409);
  const porTreinador = A + '/alunos/' + alunoId + '/avaliacoes?treinadorId=';
  const doTreinador = await get(teacher, porTreinador + treinadorId);
  assert.equal(doTreinador.total, concorrentes[1].id ? 2 : 1);
  assert.ok(doTreinador.items.some((item) => item.id === reserva.id));
  assert.equal((await get(teacher, porTreinador + (treinadorId + 9999))).total, 0);
  await get(teacher, porTreinador + '0', 400);
  await get(teacher, porTreinador + treinadorId + '&treinadorId=' + treinadorId, 400);
  const historico = () => get(aluno, A + '/alunos/' + alunoId + '/avaliacoes');
  const agendamento = async () => (await historico()).items.find((item) => item.id === reserva.id);
  assert.equal(Date.parse((await agendamento()).inicio), Date.parse(avaliacao.inicio));
  await request(owner, 'DELETE', A + '/aulas/' + outraAula.id, undefined, 200);
  await request(aluno, 'PUT', A + '/avaliacoes/' + reserva.id, { inicio: segunda.inicio, fim: segunda.fim }, 204);
  const agenda = await get(teacher, base + '/agenda?inicio=' + instante('09:00') + '&fim=' + instante('14:00'));
  assert.ok(agenda.items.some((item) => item.tipo === 'avaliacao' && item.id === reserva.id));
  await get(aluno, base + '/agenda?inicio=' + instante('09:00') + '&fim=' + instante('14:00'), 403);
  const horarios = [{ ...horario, fimMinuto: 720 }, { ...horario, inicioMinuto: 720, local: 'Sala nova' }];
  await request(teacher, 'PUT', base + '/disponibilidade', { horarios }, 204);
  await request(owner, 'PUT', A + '/avaliacoes/' + reserva.id, { inicio: instante('12:00'), fim: instante('13:00') }, 204);
  assert.equal((await agendamento()).local, 'Sala nova');
  await request(aluno, 'DELETE', A + '/avaliacoes/' + reserva.id, undefined, 204);
  assert.ok((await agendamento()).canceladaEm);
  assert.equal((await slots()).total, 3);
  await request(teacher, 'PUT', base + '/disponibilidade', { horarios: [] }, 204);

  const catalogo = equipamentos + '/catalogo';
  const modelosDaSala = (await get(owner, catalogo)).items;
  assert.ok(modelosDaSala.length >= 150);
  assert.ok(new Set(modelosDaSala.map((m) => m.categoria)).size >= 11);
  assert.equal(new Set(modelosDaSala.map((m) => m.modelo)).size, modelosDaSala.length);
  await get(aluno, catalogo, 403);
  await get(second, catalogo, 403);
  await post(aluno, catalogo, { modelos: ['remo'] }, 403);
  await post(second, catalogo, { modelos: ['remo'] }, 403);
  await post(owner, catalogo, { modelos: ['remo', 'inexistente'] }, 400);
  await post(owner, catalogo, { modelos: ['remo', 'remo'] }, 400);
  await post(owner, catalogo, { modelos: [] }, 400);
  await post(owner, equipamentos, { nome: 'Teste inválido', modelo: 'smith', tipo: 'Anilha' }, 400);
  await post(owner, equipamentos, { nome: 'Teste inválido', modelo: 'sem-modelo' }, 400);
  const antigoLeg = await post(owner, equipamentos, { nome: 'Leg press 45°', tipo: 'Máquina' });
  const antigos = (await get(owner, catalogo)).items;
  assert.equal(antigos.find((m) => m.modelo === 'leg-45').estado, 'ativo');
  assert.equal(antigos.find((m) => m.modelo === 'remo').estado, 'disponivel');
  const lote = {
    modelos: ['extensora', 'mesa-flexora', 'leg-45', 'smith', 'esteira', 'bosu', 'remo', 'voador'],
  };
  const lotesSimultaneos = await Promise.all([
    post(owner, catalogo, lote, 200),
    post(teacher, catalogo, lote, 200),
  ]);
  assert.equal(lotesSimultaneos[0].adicionados + lotesSimultaneos[1].adicionados, 7);
  assert.deepEqual(await post(owner, catalogo, lote, 200), { adicionados: 0, ignorados: 8 });
  assert.equal(
    (await get(second, B + '/equipamentos-treino/catalogo')).items.find((m) => m.modelo === 'smith').estado,
    'disponivel'
  );
  const correspondentes = await get(owner, equipamentos + '?q=leg%2045');
  assert.equal(correspondentes.items[0].id, antigoLeg.id);
  assert.equal(correspondentes.items[0].modelo, 'leg-45');
  assert.equal((await get(owner, equipamentos + '?q=voador')).items[0].modelo, 'voador');
  const consultaModelo = A + '/exercicios?modeloEquipamento=';
  await get(owner, consultaModelo + 'xyz', 400);
  await get(owner, consultaModelo + 'smith&equipamento=Banco', 400);
  await get(owner, consultaModelo + 'smith&modeloEquipamento=remo', 400);
  const extensora = await get(owner, consultaModelo + 'extensora');
  assert.deepEqual(extensora.items.map((x) => x.movekit.id).sort(), ['183', '188']);
  assert.equal((await get(owner, consultaModelo + 'bosu')).total, 0);
  const eq = (await get(owner, equipamentos + '?q=barra%20guiada')).items[0];
  assert.equal(eq.modelo, 'smith');
  const smith = await get(owner, consultaModelo + 'smith&pageSize=100');
  assert.equal(eq.totalExercicios, smith.total);
  assert.ok(smith.total > 5 && smith.items.every((item) => item.movekit.slug.startsWith('smith-machine-')));
  await request(owner, 'PUT', equipamentos + '/' + eq.id, { nome: 'Smith da sala 1', modelo: 'smith' }, 204);
  await request(owner, 'DELETE', equipamentos + '/' + eq.id, undefined, 204);
  assert.equal((await post(owner, catalogo, lote, 200)).adicionados, 0);
  assert.equal((await get(owner, catalogo)).items.find((m) => m.modelo === 'smith').estado, 'arquivado');
  assert.equal((await get(owner, equipamentos + '?q=smith')).total, 0);
  const completo = { modelos: modelosDaSala.map((m) => m.modelo) };
  const inseridos = await post(owner, catalogo, completo, 200);
  assert.equal(inseridos.adicionados + inseridos.ignorados, completo.modelos.length);
  const segundaEsteira = await post(owner, equipamentos, { nome: 'Esteira do mezanino', modelo: 'esteira' });
  assert.ok(segundaEsteira.id);
  await post(owner, equipamentos, { nome: '  ESTEIRA DO MEZANINO ', modelo: 'esteira' }, 409);
  const esteiras = (await get(owner, equipamentos + '?q=esteira')).items.filter(
    (item) => item.modelo === 'esteira'
  );
  assert.equal(esteiras.length, 2);
  assert.ok(esteiras[0].totalExercicios > 0 && esteiras[0].totalExercicios === esteiras[1].totalExercicios);
  assert.equal((await post(owner, catalogo, completo, 200)).adicionados, 0);
  assert.equal((await get(owner, catalogo)).items.filter((m) => m.estado === 'disponivel').length, 0);
  assert.ok((await get(owner, equipamentos + '?pageSize=100&page=1')).items.length > 40);
  console.log('Treinos, MoveKit, equipamentos, séries, disponibilidade e avaliações verificados.');
}
