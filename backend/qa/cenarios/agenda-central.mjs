import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function testarAgendaCentral({
  A, B, owner, second, reception, student, teacher, treinadorId, alunos, get, post,
  request, requestWithStatus, sql,
}) {
  const inicio = new Date(Date.now() + 90 * 86400000);
  const hora = (dias, horas = 0) => new Date(inicio.getTime() + dias * 86400000 + horas * 3600000).toISOString();
  const aula = (dias, extra = {}) => ({
    nome: 'Grupo online', tipo: 'funcional', status: 'scheduled', treinadorId,
    inicio: hora(dias), fim: hora(dias, 1), capacidade: 1, local: 'Online', ...extra,
  });
  const enviarSerie = (body, chave, esperado) =>
    request(owner, 'POST', A + '/aulas/series', body, esperado, { 'Idempotency-Key': chave });
  const put = (path, body, esperado = 200) => request(owner, 'PUT', path, body, esperado);
  const del = (who, path, esperado = 204) => request(who, 'DELETE', path, undefined, esperado);
  const caminho = (id) => A + '/aulas/' + id;
  const fila = (id) => caminho(id) + '/espera';
  const reservar = (id, alunoId, esperado = 201) =>
    request(owner, 'POST', caminho(id) + '/reservas', { alunoId }, esperado);
  const entrar = (quem, id, body, esperado = 201) =>
    request(quem, 'POST', fila(id), body, esperado);

  const chave = randomUUID();
  const entrada = { aula: aula(0), quantidade: 3 };
  await post(student, A + '/aulas/series', entrada, 403);
  await post(owner, A + '/aulas/series', entrada, 400);
  await enviarSerie({ ...entrada, quantidade: 53 }, randomUUID(), 400);
  const serie = await enviarSerie(entrada, chave, 201);
  assert.equal(serie.aulas.length, 3);
  assert.deepEqual(await enviarSerie(entrada, chave, 200), serie);
  await enviarSerie({ ...entrada, quantidade: 2 }, chave, 409);
  assert.deepEqual(await get(owner, caminho(serie.aulas[1]) + '/serie'), serie);
  await get(second, B + '/aulas/' + serie.aulas[0] + '/serie', 404);
  assert.equal(sql(`SELECT count(DISTINCT (a.inicio AT TIME ZONE g.fuso)::time)
    FROM aulas a JOIN academias g ON g.id=a.academia_id WHERE a.serie_id=${serie.id}`), '1');

  // Uma colisão na segunda semana não deixa uma série parcial.
  const bloco = await post(owner, A + '/aulas', aula(29));
  const chaveFalha = randomUUID();
  await enviarSerie({ aula: aula(22), quantidade: 2 }, chaveFalha, 409);
  assert.equal(sql(`SELECT count(*) FROM series_aulas WHERE chave_idempotencia='${chaveFalha}'`), '0');
  await request(owner, 'DELETE', caminho(bloco.id), undefined, 200);

  const grupo = await post(owner, A + '/aulas', aula(40));
  await get(owner, caminho(grupo.id) + '/serie', 404);
  const reserva = await reservar(grupo.id, alunos[5]);
  const primeiro = await entrar(student, grupo.id, {});
  assert.equal((await entrar(student, grupo.id, {}, 200)).id, primeiro.id);
  const segundo = await entrar(reception, grupo.id, { alunoId: alunos[6] });
  await entrar(student, grupo.id, { alunoId: alunos[7] }, 403);
  await entrar(owner, grupo.id, { alunoId: alunos[5] }, 409);
  await get(second, B + '/aulas/' + grupo.id + '/espera', 404);
  const equipe = await get(owner, fila(grupo.id));
  assert.deepEqual(equipe.items.map((r) => [r.id, r.ordem]), [[primeiro.id, 1], [segundo.id, 2]]);
  const propria = await get(student, fila(grupo.id));
  assert.deepEqual(propria.items.map((r) => r.id), [primeiro.id]);
  await del(student, fila(grupo.id) + '/' + segundo.id, 403);
  await del(owner, A + '/reservas/' + reserva.id);
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${primeiro.id}`), 'promovido');
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${segundo.id}`), 'aguardando');
  await put(caminho(grupo.id), aula(40, { capacidade: 2 }));
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${segundo.id}`), 'promovido');
  assert.equal((await get(owner, caminho(grupo.id))).vagas, 0);

  const terceiro = await entrar(owner, grupo.id, { alunoId: alunos[7] });
  await del(owner, fila(grupo.id) + '/' + terceiro.id);
  const quarto = await entrar(owner, grupo.id, { alunoId: alunos[8] });
  await request(owner, 'DELETE', caminho(grupo.id), undefined, 200);
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${quarto.id}`), 'cancelada');
  assert.equal(sql(`SELECT count(*) FROM reservas WHERE aula_id=${grupo.id} AND cancelada_em IS NULL`), '0');
  await entrar(owner, grupo.id, { alunoId: alunos[9] }, 409);

  // Cancelar próximas preserva a aula passada, sua reserva e sua fila.
  const mista = await enviarSerie({ aula: aula(75), quantidade: 2 }, randomUUID(), 201);
  const [passada, futura] = mista.aulas;
  const reservaPassada = await reservar(passada, alunos[16]);
  const reservaFutura = await reservar(futura, alunos[17]);
  const filaPassada = await entrar(owner, passada, { alunoId: alunos[18] });
  const filaFutura = await entrar(owner, futura, { alunoId: alunos[19] });
  sql(`UPDATE aulas SET inicio='2000-01-01 12:00:00+00',
    fim='2000-01-01 13:00:00+00' WHERE id=${passada}`);
  await del(owner, A + '/series-aulas/' + mista.id + '/proximas');
  assert.equal(sql(`SELECT status FROM aulas WHERE id=${passada}`), 'scheduled');
  assert.equal(sql(`SELECT status FROM aulas WHERE id=${futura}`), 'cancelled');
  assert.equal(sql(`SELECT (cancelada_em IS NULL)::text FROM reservas WHERE id=${reservaPassada.id}`), 'true');
  assert.equal(sql(`SELECT (cancelada_em IS NOT NULL)::text FROM reservas WHERE id=${reservaFutura.id}`), 'true');
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${filaPassada.id}`), 'aguardando');
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${filaFutura.id}`), 'cancelada');

  // O limite é conferido novamente quando a vaga é liberada.
  const limiteGrupo = await post(owner, A + '/aulas', aula(50));
  const limiteReserva = await reservar(limiteGrupo.id, alunos[10]);
  const esperaLimitada = await entrar(owner, limiteGrupo.id, { alunoId: alunos[11] });
  const esperaElegivel = await entrar(owner, limiteGrupo.id, { alunoId: alunos[14] });
  const outra = await post(owner, A + '/aulas', aula(52));
  const limiteAnterior = Number(sql(`SELECT max_reservas FROM alunos WHERE id=${alunos[11]}`));
  sql(`UPDATE alunos SET max_reservas=1 WHERE id=${alunos[11]}`);
  await reservar(outra.id, alunos[11]);
  await del(owner, A + '/reservas/' + limiteReserva.id);
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${esperaLimitada.id}`), 'aguardando');
  assert.equal(sql(`SELECT status FROM espera_aulas WHERE id=${esperaElegivel.id}`), 'promovido');
  assert.equal((await get(owner, caminho(limiteGrupo.id))).vagas, 0);
  sql(`UPDATE alunos SET max_reservas=${limiteAnterior} WHERE id=${alunos[11]}`);

  // As entradas concorrentes mantêm uma ordem única e não duplicam o aluno.
  const corrida = await post(owner, A + '/aulas', aula(60));
  await reservar(corrida.id, alunos[12]);
  const disputas = await Promise.all([1, 2].map(() =>
    requestWithStatus(owner, 'POST', fila(corrida.id), { alunoId: alunos[13] }, [200, 201])));
  assert.equal(disputas[0].body.id, disputas[1].body.id);
  assert.equal((await get(owner, fila(corrida.id))).total, 1);
  await del(second, B + '/series-aulas/' + serie.id + '/proximas', 404);
  await del(owner, A + '/series-aulas/' + serie.id + '/proximas');
  await del(owner, A + '/series-aulas/' + serie.id + '/proximas');
  for (const id of serie.aulas) assert.equal((await get(owner, caminho(id))).status, 'cancelled');
  assert.equal(sql(`SELECT count(*) FROM aulas WHERE serie_id=${serie.id}`), '3');
  // Treinador pode consultar a fila apenas nas próprias aulas.
  await get(teacher, fila(corrida.id));
  const outroTreinador = await post(owner, A + '/treinadores', {
    nome: 'Outro treinador da fila', email: 'fila-outro@example.org',
  });
  const outraAula = await post(owner, A + '/aulas', aula(65, { treinadorId: outroTreinador.id }));
  assert.equal((await get(teacher, fila(outraAula.id))).total, 0);
  await entrar(teacher, outraAula.id, { alunoId: alunos[15] }, 403);
  await get(student, A + '/aulas/999999999/espera', 404);
  console.log('Séries, fila, promoção, limites, histórico e isolamento da agenda verificados.');
}
