import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { video } from './arquivos.mjs';

export default async function assistentes({
  owner,
  second,
  student,
  post,
  request,
  get,
  me,
  wa,
  evolution,
  ia,
  media,
  sql,
  rodada,
}) {
  const { id: a } = await post(owner, '/academias', { nome: 'Consultoria dos agentes' });
  const raiz = '/academias/' + a,
    canal = raiz + '/whatsapp',
    painel = canal + '/assistentes',
    base = raiz + '/ia',
    materiais = base + '/materiais';
  const u = (await me(owner)).id;
  const consultar = () => get(owner, painel);
  const put = (path, body, status = 200) => request(owner, 'PUT', path, body, status);
  const membro = 'agentes-atendimento-operador';
  const { id: t } = await post(owner, raiz + '/treinadores', {
    nome: 'Treinador particular',
    email: 'prof-ia@example.org',
  });
  const fone = '+5511900005543',
    lead = '+5511900005542';
  const { id: aluno } = await post(owner, raiz + '/alunos', {
    nome: 'Aluno reservado',
    email: 'al-ia@example.org',
    telefone: fone,
    dataNascimento: '1991-02-03',
    treinadorId: t,
  });
  sql(`INSERT INTO disponibilidade_semanal(academia_id,treinador_id,dia_semana,inicio_minuto,fim_minuto,duracao_minutos,intervalo_minutos,local)
 SELECT ${a},${t},dia,480,720,30,0,'Sala de avaliação' FROM generate_series(0,6) dia`);
  const guardar = async (tipo, titulo, texto, atendimento = true, extra = {}) =>
    put(materiais + '/' + randomUUID(), { versao: 0, tipo, titulo, texto, atendimento, ...extra });
  const faq = await guardar('duvida', 'Preciso levar toalha?', 'Traga uma toalha pequena.');
  await guardar('protocolo', 'Toalha especial', 'Nunca compartilhar isto.', false);
  const doc = await guardar(
    'pdf',
    'Adaptação',
    'Movimento controlado. '.repeat(52) + ' O ritmo da adaptação é individual.'
  );
  const arquivo = await request(owner, 'POST', raiz + '/arquivos', video, 201, {
    'Content-Type': 'video/mp4',
  });
  await guardar('video', 'Mobilidade', 'Aula de mobilidade.', true, { videoId: arquivo.id });
  assert.equal((await get(owner, materiais)).materiais.length, 4);
  await get(second, materiais, 403);
  await put(
    materiais + '/' + randomUUID(),
    {
      tipo: 'video',
      titulo: 'Outro',
      texto: 'teste',
      atendimento: true,
      versao: 0,
      videoId: 999999,
    },
    404
  );
  await put(
    materiais + '/' + randomUUID(),
    { tipo: 'pdf', titulo: 'Outro', texto: 'teste@example.org', atendimento: true, versao: 0 },
    400
  );
  const trechos = await post(
    owner,
    base + '/fontes',
    { pedido: 'ritmo', fontes: ['biblioteca'] },
    200
  );
  assert.match(trechos.fontes[0].itens[0], /ritmo da adaptação/);
  const perfil = randomUUID();
  await put(base + '/agentes/' + perfil, {
    versao: 0,
    perfil: {
      nome: 'Recepção virtual',
      instrucoes: 'Use linguagem acolhedora.',
      conhecimento: 'O espaço incentiva autonomia.',
      fontes: ['biblioteca', 'aulas', 'planos', 'treinos'],
    },
  });
  await put(base + '/configuracao', {
    provedor: 'openai',
    respostasHabilitadas: true,
    treinosHabilitados: false,
  });
  await get(student, painel, 403);
  assert.equal((await consultar()).configuracao.ativo, false);
  await wa.conectar(request, owner, raiz);
  await put(canal + '/distribuicao', { modo: 'menor_carga' });
  const regras = {
    recepcao: 'automatico',
    agenda: 'automatico',
    treino: 'automatico',
    acompanhamento: 'automatico',
    retencao: 'revisar',
    dias: 7,
    memoria: true,
    rascunhos: true,
  };
  const cfg = { ativo: true, versao: 0, agente: perfil, regras };
  await put(painel, { ...cfg, regras: { ...regras, retencao: 'automatico' } }, 400);
  const salvo = await put(painel, cfg);
  await put(painel, cfg, 409);
  await request(second, 'PUT', painel, cfg, 403);
  let ts = Math.floor(Date.now() / 1000) - 90;
  const emitir = async (texto, from = fone, repetir = false) => {
    const msg = wa.mensagem({ from, timestamp: ts++, texto });
    assert.equal((await wa.injetar(wa.api, msg)).status, 200);
    if (repetir) assert.equal((await wa.injetar(wa.api, msg)).status, 200);
  };
  const entrar = async (...args) => {
    await emitir(...args);
    await rodada('mensagens');
  };
  const ultimo = () => wa.envios.at(-1).body.text.body;
  const acao = async () => (await consultar()).acoes[0];
  const decidir = (id, acao, status = 204, extras = {}) =>
    post(owner, painel + '/acoes/' + id, { acao, ...extras }, status);
  const anterior = wa.envios.length;
  await entrar('Preciso levar toalha?', lead, true);
  assert.equal(wa.envios.length, anterior + 1);
  assert.equal(ultimo(), faq.texto);
  await post(owner, raiz + '/planos', {
    nome: 'Acompanhamento',
    valorCentavos: 11990,
    duracaoMeses: 1,
    condicoes: '',
  });
  await entrar('Quanto custa?', lead);
  assert.match(ultimo(), /119,90/);
  assert.match(ultimo(), /Quer agendar uma visita/);
  await entrar('Sim!', lead);
  assert.equal((await consultar()).visitas.length, 0);
  assert.match(ultimo(), /CONFIRMAR 1/);
  await entrar('confirmar 1', lead, true);
  assert.match(ultimo(), /Visita confirmada/);
  const { visitas } = await consultar();
  assert.equal(visitas.length, 1);
  await request(owner, 'DELETE', painel + '/visitas/' + visitas[0].id, undefined, 204);
  assert.equal((await consultar()).visitas.length, 0);
  const outroTreinador = await post(owner, raiz + '/treinadores', {
    nome: 'Treinadora da tarde',
    email: 'tarde-ia@example.org',
  });
  sql(`INSERT INTO disponibilidade_semanal(academia_id,treinador_id,dia_semana,inicio_minuto,fim_minuto,duracao_minutos,intervalo_minutos,local)
 SELECT ${a},${outroTreinador.id},dia,840,1020,30,0,'Sala da tarde' FROM generate_series(0,6) dia`);
  await entrar('Quero visitar à tarde', lead);
  assert.match(ultimo(), /Sala da tarde/);
  sql(`INSERT INTO modelos_treino(academia_id,nome) VALUES (${a},'Treino pessoal');
 INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome) SELECT ${a},${aluno},id,'Treino rápido' FROM modelos_treino WHERE academia_id=${a};
 INSERT INTO treino_exercicios(academia_id,treino_id,exercicio_id,nome,descricao,series,repeticoes,peso_gramas,posicao,video_id)
 SELECT ${a},tr.id,x.id,'Supino','Controle a descida.',3,8,5000,0,${arquivo.id} FROM treinos tr JOIN exercicios x ON x.academia_id=tr.academia_id WHERE tr.academia_id=${a} LIMIT 1`);
  const treino = Number(sql('SELECT id FROM treinos WHERE academia_id=' + a)),
    duracao = painel + '/treinos/' + treino;
  const atual = await get(owner, duracao);
  await put(duracao, { ...atual, minutos: 30 });
  await get(second, duracao, 403);
  await entrar('Hoje só tenho 30 minutos');
  assert.equal((await acao()).estado, 'humano');
  await decidir((await acao()).id, 'resolver');
  sql(
    `INSERT INTO wa_consentimentos(academia_id,aluno_id,telefone,autorizado,comprovante,canal,autor_id) VALUES(${a},${aluno},'${fone}',true,'Teste integrado','presencial',${u})`
  );
  await entrar('Hoje só tenho 30 minutos');
  assert.equal((await acao()).estado, 'humano');
  await decidir((await acao()).id, 'resolver');
  const politica = raiz + '/matriculas/regras';
  await put(politica, { ...(await get(owner, politica)), acessoAluno: 'vinculo' });
  await entrar('Hoje só tenho 30 minutos');
  const curta = await acao();
  assert.equal(curta.estado, 'enviada', curta.titulo);
  assert.match(ultimo(), /Treino rápido · 30 min/);
  sql(
    `INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome) SELECT ${a},${aluno},id,'Outra ficha' FROM modelos_treino WHERE academia_id=${a}`
  );
  await entrar('Vídeo 1');
  const link = ultimo().split('https://api.example.invalid')[1];
  assert.equal((await media(link)).status, 200);
  assert.equal(
    sql('SELECT count(*) FROM wa_mensagens WHERE academia_id=' + a + " AND conteudo LIKE '%?t=%'"),
    '0'
  );
  await entrar('Prefiro treinar de manhã');
  await entrar('Agendar avaliação');
  assert.match(ultimo(), /CONFIRMAR 1/);
  await entrar('confirmar 1');
  assert.match(ultimo(), /Avaliação confirmada/);
  const inicio = () => sql('SELECT inicio FROM avaliacoes WHERE academia_id=' + a);
  const antes = inicio();
  await entrar('Quero remarcar');
  await entrar('CONFIRMAR 2');
  assert.notEqual(inicio(), antes);
  assert.equal(sql('SELECT count(*) FROM avaliacoes WHERE academia_id=' + a), '1');
  const qtd = wa.envios.length;
  ia.enfileirar('openai', 'A equipe vai ajudar na adaptação.');
  await entrar('Qual o ritmo da adaptação?');
  const pendente = await acao();
  assert.equal(pendente.estado, 'revisar', pendente.titulo);
  assert.equal(wa.envios.length, qtd);
  assert.match(ia.entradas.at(-1), /ritmo da adaptação é individual/);
  assert.match(ia.entradas.at(-1), /incentiva autonomia/);
  assert.match(ia.entradas.at(-1), /Prefere manhã/);
  assert.doesNotMatch(
    ia.entradas.at(-1),
    /Nunca compartilhar|Aluno reservado|Treinos atribuídos|551190000/
  );
  await decidir(pendente.id, 'aprovar');
  await decidir(pendente.id, 'aprovar', 409);
  assert.equal(wa.envios.length, qtd + 1);
  await decidir(pendente.id, 'esquecer');
  const chamadas = ia.entradas.length;
  await emitir('Estou com dor no ombro. Pode trocar meu treino?');
  await entrar('Pode responder agora?');
  assert.equal((await acao()).categoria, 'sensivel');
  assert.equal(ia.entradas.length, chamadas);
  const prioridades = async () => (await get(owner, base + '/prioridades')).prioridades;
  assert.equal((await prioridades())[0].motivo, 'triagem');
  assert.equal((await prioridades())[0].alunoId, aluno);
  await get(second, base + '/prioridades', 403);
  await decidir((await acao()).id, 'aprovar', 409);
  await decidir((await acao()).id, 'resolver');
  assert.equal(
    (await prioridades()).some((p) => p.motivo === 'triagem'),
    false
  );
  await entrar('Prefiro o turno da tarde');
  const memorias = () =>
    Number(
      sql('SELECT count(*) FROM wa_memorias WHERE academia_id=' + a + ' AND aluno_id=' + aluno)
    );
  assert.equal(memorias(), 1);
  const antesRetencao = wa.envios.length;
  await entrar('Estou desmotivado');
  assert.equal((await acao()).categoria, 'retencao');
  await entrar('SAIR');
  assert.equal(memorias(), 0);
  await decidir((await acao()).id, 'aprovar', 409);
  assert.equal(wa.envios.length, antesRetencao);
  const pausa = await put(painel, { ...salvo, ativo: false });
  await entrar('Preciso levar toalha?', lead);
  assert.equal(wa.envios.length, antesRetencao);
  const ativado = await put(painel, { ...pausa, ativo: true });
  const ativo = '+5511900005548';
  const { id: outro } = await post(owner, raiz + '/alunos', {
    nome: 'Retorno de treino',
    email: 'retorno-ia@example.org',
    telefone: ativo,
    dataNascimento: '1991-02-03',
    treinadorId: t,
  });
  await entrar('Oi', ativo);
  sql(`UPDATE academias SET fuso=(SELECT name FROM pg_timezone_names WHERE name LIKE 'Etc/GMT%' AND extract(hour FROM now() AT TIME ZONE name)=10 LIMIT 1) WHERE id=${a};
    UPDATE wa_assistentes SET alterada_em=now()-interval '2 hours' WHERE academia_id=${a};
    INSERT INTO wa_consentimentos(academia_id,aluno_id,telefone,autorizado,comprovante,canal,autor_id) VALUES(${a},${outro},'${ativo}',true,'Teste integrado','presencial',${u});
    INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome,criado_em,concluido_em) SELECT ${a},${outro},id,'Treino de força',now()-interval '2 hours',now()-interval '15 minutes' FROM modelos_treino WHERE academia_id=${a};`);
  await rodada('mensagens');
  assert.match(ultimo(), /Como foi o treino/);
  const conviteRetorno = wa.envios.length;
  await rodada('mensagens');
  assert.equal(wa.envios.length, conviteRetorno);
  await entrar('Foi difícil', ativo);
  const retorno = (await consultar()).acoes.find(
    (x) => x.alunoId === outro && x.estado === 'humano'
  );
  assert.match(retorno.memoria, /difícil/);
  await decidir(retorno.id, 'resolver');
  await entrar('Qual meu progresso?', ativo);
  assert.match(ultimo(), /30 dias: 1/);
  assert.equal((await get(owner, base + '/prioridades')).concluidos, 1);
  sql('UPDATE treinos SET concluido_em=now() WHERE id=' + treino + ' AND academia_id=' + a);
  const encerrado = await get(owner, duracao);
  assert.equal(encerrado.minutos, 0);
  await put(duracao, { ...encerrado, minutos: 30 }, 409);
  const consentimento = canal + '/consentimento/' + outro;
  await put(consentimento, {
    telefone: ativo,
    autorizado: false,
    comprovante: 'Retirado no teste',
    canal: 'presencial',
  });
  assert.equal(
    sql('SELECT count(*) FROM wa_memorias WHERE academia_id=' + a + ' AND aluno_id=' + outro),
    '0'
  );
  await put(painel, { ...ativado, ativo: false });
  const convite = await post(owner, raiz + '/equipe/convites', { papel: 'recepcao' });
  await post(membro, '/equipe/aceitar', convite, 204);
  assert.deepEqual((await get(membro, materiais)).materiais, []);
  await request(membro, 'PUT', painel, cfg, 403);
  await post(owner, materiais + '/' + doc.id + '/remover', { versao: 4 }, 409);
  await post(owner, materiais + '/' + doc.id + '/remover', { versao: 1 }, 200);
  assert.equal((await get(owner, base + '/prioridades')).dias, 7);
  await request(owner, 'DELETE', canal, undefined, 204);
  const { id: ev } = await post(owner, '/academias', { nome: 'Equipe no Evolution' });
  const EV = '/academias/' + ev;
  await evolution.parear(request, owner, EV);
  assert.equal((await evolution.conectar(EV, '+5511900000554')).status, 200);
  await put(EV + '/whatsapp/distribuicao', { modo: 'menor_carga' });
  await put(EV + '/whatsapp/assistentes', { ...cfg, agente: '' });
  const saudacao = evolution.mensagem({ from: lead, texto: 'Olá' });
  const entrada = () => evolution.injetar(evolution.api, EV, saudacao);
  const entregues = evolution.envios.length;
  await Promise.all([entrada(), entrada()]);
  await Promise.all([rodada('mensagens'), rodada('mensagens')]);
  assert.equal(evolution.envios.length, entregues + 1);
  assert.match(evolution.envios.at(-1).body.text, /assistente virtual/);
  await request(owner, 'DELETE', EV + '/whatsapp', undefined, 204);
  console.log('Agentes de atendimento, biblioteca, agenda e acompanhamento conferidos.');
}
