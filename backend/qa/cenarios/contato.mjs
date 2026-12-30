import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function historicoIndividual({ get, post, request, evolution, sql }) {
  const dono = 'personal-contato';
  const { id } = await post(dono, '/academias', {
    nome: 'Personal do atendimento',
    tipo: 'personal',
    emailProfissional: 'treinador-contato@example.org',
  });
  const base = '/academias/' + id;
  const canal = base + '/whatsapp';
  const caixa = canal + '/conversas';
  const telefone = '+5511900000931';
  const dados = {
    nome: 'Primeira aluna',
    email: 'primeira-031@example.org',
    telefone,
    dataNascimento: '1995-06-01',
  };
  const original = await post(dono, base + '/alunos', dados);
  await evolution.parear(request, dono, base);
  try {
    assert.equal((await evolution.conectar(base, '+5511900000031')).status, 200);
    const receber = async (entrada) =>
      assert.equal((await evolution.injetar(evolution.api, base, entrada)).status, 200);
    const consulta = (aluno) => get(dono, caixa + '?alunoId=' + aluno.id);
    const evento = evolution.mensagem({ from: telefone, texto: 'Primeiro atendimento' });
    await receber(evento);
    const [antiga] = (await consulta(original)).items;
    assert.ok(antiga.responsavelId);
    await request(
      dono,
      'PUT',
      base + '/alunos/' + original.id,
      { ...dados, telefone: '+5511900000932' },
      204
    );
    const novo = await post(dono, base + '/alunos', {
      ...dados,
      nome: 'Segundo aluno',
      email: 'segundo-031@example.org',
    });
    const historico = caixa + '/' + antiga.id;
    assert.equal((await consulta(novo)).total, 0);
    assert.equal((await get(dono, historico)).conversa.bloqueio, 'contato_alterado');
    const enviados = evolution.envios.length;
    const enviar = () =>
      request(dono, 'POST', historico + '/mensagens', { texto: 'Contato anterior' }, 409, {
        'Idempotency-Key': randomUUID(),
      });
    await enviar();
    await receber(evolution.mensagem({ from: telefone, texto: 'Segundo atendimento' }));
    await receber(evento);
    const anterior = await get(dono, historico);
    assert.equal(anterior.conversa.estado, 'encerrada');
    assert.equal(anterior.mensagens.total, 1);
    assert.equal(anterior.mensagens.items[0].conteudo, 'Primeiro atendimento');
    await post(
      dono,
      historico + '/acao',
      { acao: 'reabrir', estadoEsperado: 'encerrada', responsavelEsperadoId: null },
      409
    );
    await enviar();
    const atuais = await consulta(novo);
    assert.equal(atuais.total, 1);
    assert.notEqual(atuais.items[0].id, antiga.id);
    const atual = await get(dono, caixa + '/' + atuais.items[0].id);
    assert.equal(atual.mensagens.total, 1);
    assert.equal(atual.mensagens.items[0].conteudo, 'Segundo atendimento');
    assert.equal(evolution.envios.length, enviados);
    await request(dono, 'PUT', canal + '/equipe/disponibilidade', { disponivel: false });
    await receber(
      evolution.mensagem({ from: '+5511900000933', texto: 'Sem atendente disponível' })
    );
    const fila = (await get(dono, caixa)).items.find((c) => c.telefone === '+5511900000933');
    assert.equal(fila.responsavelId, null);
    const assumir = (status) =>
      request(
        dono,
        'POST',
        caixa + '/' + fila.id + '/mensagens',
        { texto: 'Primeiro retorno' },
        status,
        { 'Idempotency-Key': randomUUID() }
      );
    await assumir(409);
    assert.equal(evolution.envios.length, enviados);
    await request(dono, 'PUT', canal + '/equipe/disponibilidade', { disponivel: true });
    await assumir(200);
    assert.equal(
      (await get(dono, caixa + '/' + fila.id)).conversa.responsavelId,
      antiga.responsavelId
    );
    assert.equal(evolution.envios.length, enviados + 1);
    // O aluno retira a autorização depois de reservar e antes de chamar o provedor.
    const regras = await get(dono, canal + '/automacao');
    regras.inatividade.ativa = true;
    regras.inatividade.horario = '00:00';
    await request(dono, 'PUT', canal + '/automacao', regras);
    await request(dono, 'PUT', canal + '/consentimento/' + novo.id, {
      autorizado: true,
      telefone,
      canal: 'presencial',
      comprovante: 'Ensaio da reserva',
    });
    sql(`UPDATE alunos SET criado_em=now()-interval '65 days' WHERE id=${novo.id};
      CREATE FUNCTION qa_revogar_reserva() RETURNS trigger LANGUAGE plpgsql AS $reserva$
      BEGIN
        INSERT INTO wa_consentimentos(academia_id,aluno_id,telefone,autorizado,comprovante,canal,autor_id)
        SELECT academia_id,aluno_id,telefone,false,'Retirada de teste',canal,autor_id FROM wa_consentimentos
        WHERE academia_id=NEW.academia_id AND aluno_id=NEW.aluno_id ORDER BY id DESC LIMIT 1;
        RETURN NEW;
      END $reserva$;
      CREATE TRIGGER qa_apos_reserva AFTER UPDATE ON wa_automacao_envios
        FOR EACH ROW WHEN (NEW.aluno_id=${novo.id} AND NEW.situacao='incerta' AND OLD.situacao='pendente')
        EXECUTE FUNCTION qa_revogar_reserva();`);
    try {
      const rodada = await request(dono, 'POST', canal + '/automacao/executar');
      assert.equal(rodada.processados, 1);
      const filaEnvios = await get(dono, canal + '/automacao/envios');
      assert.equal(filaEnvios.items[0].situacao, 'cancelada');
      assert.equal(evolution.envios.length, enviados + 1);
    } finally {
      sql(
        'DROP TRIGGER qa_apos_reserva ON wa_automacao_envios; DROP FUNCTION qa_revogar_reserva();'
      );
    }
  } finally {
    await request(dono, 'DELETE', canal, undefined, 204);
  }
  console.log('Históricos isolados após mudança do titular do número.');
}
