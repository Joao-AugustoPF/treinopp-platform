import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function acessoAtividades({ owner, second, get, post, request, sql }) {
  const aluno = 'atleta-atividades';
  const academia = (await post(owner, '/academias', { nome: 'Acesso do aluno', fuso: 'America/Sao_Paulo' })).id;
  const base = '/academias/' + academia;
  const politica = base + '/matriculas/regras';
  const regras = await get(owner, politica);
  assert.equal(regras.acessoAluno, 'em_dia');
  const salvar = (acessoAluno, status = 200) =>
    request(owner, 'PUT', politica, { ...regras, acessoAluno }, status);
  await salvar('invalido', 400);
  const { id: alunoId } = await post(owner, base + '/alunos', {
    nome: 'Aluno da unidade', email: 'atividades@example.org', telefone: '11988880000', dataNascimento: '1997-02-10',
  });
  const perfil = base + '/alunos/' + alunoId;
  const token = await post(owner, perfil + '/convites', {});
  await post(aluno, '/convites/aceitar', token, 204);
  await get(second, perfil + '/assinaturas', 403);
  await request(aluno, 'PUT', politica, { ...regras, acessoAluno: 'vinculo' }, 403);
  const acesso = async (motivo) => {
    const pagina = await get(aluno, perfil + '/assinaturas');
    assert.equal(pagina.acesso, motivo);
    assert.equal(pagina.pagamentoOnline, false);
  };
  const exercicio = await post(owner, base + '/exercicios', { nome: 'Remada baixa' });
  const modelo = await post(owner, base + '/modelos-treino', {
    nome: 'Treino de adaptação', tipo: 'Força', frequenciaSemanal: 2, orientacoes: '',
    exercicios: [{ exercicioId: exercicio.id, series: 1, repeticoes: 10, pesoGramas: 0 }],
  });
  const idTreino = (await post(owner, base + '/treinos', { alunoId, modeloId: modelo.id })).id;
  const treino = base + '/treinos/' + idTreino;
  const serie = { exercicioId: exercicio.id, serie: 1, repeticoes: 10, pesoGramas: 0 };
  const treinador = await post(owner, base + '/treinadores', { nome: 'Treinador', email: 'treinador@atividades.example' });
  const inicio = new Date(Date.now() + 86400000).toISOString();
  const fim = new Date(Date.parse(inicio) + 3600000).toISOString();
  const aula = await post(owner, base + '/aulas', {
    treinadorId: treinador.id, nome: 'Pilates', capacidade: 1, inicio, fim, local: 'Sala',
  });
  const reservar = (status) => request(aluno, 'POST', base + '/aulas/' + aula.id + '/reservas',
    {}, status, { 'Idempotency-Key': randomUUID() });
  await acesso('sem_matricula');
  await reservar(409);
  const inicial = await post(owner, base + '/avaliacoes', {
    alunoId, treinadorId: treinador.id, inicio: fim, fim: new Date(Date.parse(fim) + 3600000).toISOString(), local: 'Sala 2',
  });
  const consulta = base + '/avaliacoes/' + inicial.id;
  await request(aluno, 'PUT', consulta, { inicio, fim }, 409);
  await request(aluno, 'DELETE', consulta, undefined, 204);
  await get(aluno, treino, 403);
  await get(owner, treino);
  await post(aluno, treino + '/series', serie, 403);
  assert.equal((await get(aluno, perfil + '/treinos')).total, 0);
  await salvar('vinculo');
  await acesso('liberado');
  await get(aluno, treino);
  const { acessoAluno, ...antigas } = regras;
  assert.equal((await request(owner, 'PUT', politica, antigas, 200)).acessoAluno, 'vinculo');
  await salvar('matricula');
  await acesso('sem_matricula');
  const plano = await post(owner, base + '/planos', { nome: 'Mensal', valorCentavos: 15000, duracaoMeses: 6 });
  const dia = sql("SELECT ((now() AT TIME ZONE 'America/Sao_Paulo')::date - 1)::text");
  const matricula = await post(owner, base + '/assinaturas', { alunoId, planoId: plano.id, inicio: dia });
  await acesso('liberado');
  await salvar(acessoAluno);
  await acesso('sem_mensalidade');
  await reservar(409);
  const emitida = await post(owner, base + '/assinaturas/' + matricula.id + '/mensalidades', { competencia: dia.slice(0,7) });
  const baixar = () => post(owner, base + '/mensalidades/' + emitida.id + '/pagamentos', { forma: 'dinheiro' });
  await acesso('em_atraso');
  assert.equal((await get(aluno, perfil + '/mensalidades')).total, 1);
  await reservar(409);
  const paga = await baixar();
  await acesso('liberado');
  const reserva = await reservar(201);
  await post(aluno, treino + '/series', serie);
  await post(owner, base + '/pagamentos/' + paga.id + '/estorno', { motivo: 'Ensaio' }, 204);
  await acesso('em_atraso');
  await post(aluno, treino + '/conclusao', undefined, 403);
  await request(aluno, 'DELETE', base + '/reservas/' + reserva.id, undefined, 204);
  await baixar();
  await post(aluno, treino + '/conclusao', undefined, 204);
  await salvar('vinculo');
  sql("UPDATE alunos SET status='bloqueado' WHERE id=" + alunoId);
  await acesso('inativo');
  await reservar(409);
  assert.equal((await get(aluno, perfil + '/treinos')).total, 1);
  await get(aluno, treino);
  console.log('Acesso por espaço, mensalidade, estorno, regularização e histórico verificados.');
}
