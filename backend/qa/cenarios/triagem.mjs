import assert from 'node:assert/strict';

export default async function testarTriagem({ post, get, request, sql, ia, evolution, rodada }) {
  const gestor = 'gestor-triagem',
    outro = 'outro-triagem';
  const { id } = await post(gestor, '/academias', { nome: 'Triagem QA' });
  const { id: outra } = await post(outro, '/academias', { nome: 'Outra triagem QA' });
  const base = '/academias/' + id,
    telefone = '+5511900004563';
  const { id: alunoId } = await post(gestor, base + '/alunos', {
    nome: 'Triagem QA',
    telefone,
    dataNascimento: '1960-02-03',
    email: 'triagem@example.org',
  });
  const aluno = '/alunos/' + alunoId,
    rota = base + aluno + '/triagem';
  const enviar = (body, status = 200) => post(gestor, rota, body, status);
  const ler = () => get(gestor, rota);
  const iniciar = (modo, versao, status) => enviar({ acao: 'iniciar', modo, versao }, status);
  const publico = async (token, dados = {}, status = 200) => {
    const res = await fetch(evolution.api + '/triagem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, ...dados }),
    });
    assert.equal(res.status, status);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const corpo = await res.json();
    if (status === 200)
      assert.ok(Object.keys(corpo).every((k) => ['versao', 'pergunta', 'estado'].includes(k)));
    return corpo;
  };
  await get(outro, rota, 403);
  await get(outro, '/academias/' + outra + aluno + '/triagem', 404);
  const { id: treinadorId } = await post(gestor, base + '/treinadores', {
    nome: 'Prof QA',
    email: 'prof-triagem@example.org',
  });
  const convite = await post(gestor, base + '/equipe/convites', {
    papel: 'treinador',
    treinadorId,
  });
  await post('prof-triagem', '/equipe/aceitar', convite, 204);
  await get('prof-triagem', rota, 403);
  assert.equal((await ler()).versao, 0);
  await iniciar('whatsapp', 0, 409);
  let ficha = await iniciar('presencial', 0);
  const recusar = {
    acao: 'responder',
    versao: ficha.versao,
    pergunta: 'consentimento',
    opcao: 'nao',
  };
  await enviar({ ...recusar, opcao: 'inválida' }, 400);
  ficha = await enviar(recusar);
  assert.equal(ficha.estado, 'recusada');
  await enviar(recusar, 409);
  const primeira = await iniciar('link', ficha.versao);
  assert.ok(!('token' in (await ler())));
  ficha = await enviar({ acao: 'cancelar', versao: primeira.versao });
  await publico(primeira.token, {}, 404);
  const expirar = await iniciar('link', ficha.versao);
  sql("UPDATE triagens_treino SET expira_em=now()-interval '1 minute' WHERE academia_id=" + id);
  await publico(expirar.token, {}, 404);
  assert.equal((await ler()).estado, 'expirada');
  await request(gestor, 'PUT', base + '/ia/configuracao', {
    provedor: 'openai',
    respostasHabilitadas: false,
    treinosHabilitados: true,
  });
  ia.enfileirar('openai', JSON.stringify(['formato', 'agenda']));
  const { token, versao } = await enviar({
    acao: 'iniciar',
    modo: 'link',
    personalizar: true,
    versao: expirar.versao,
  });
  await enviar({ ...recusar, versao }, 403);
  await publico('x'.repeat(43), {}, 404);
  const opcoes = {
    consentimento: 'sim',
    objetivo: 'forca',
    nivel: 'intermediario',
    experiencia: 'retorno',
    pausa: 'longa',
    autonomia: 'equilibrio',
    foco: 'superiores',
    frequencia: '3',
    duracao: '45',
    formato: 'series',
    agenda: 'alternados',
    saude: 'sim',
    condicao: 'respiratoria',
    dor: 'sim',
    regiao1: 'knees',
    sensacao1: 'dor',
    intensidade1: 'leve',
    momento1: 'durante o treino',
    confirmar1: 'sim',
    mais1: 'sim',
    regiao2: 'lower-back',
    lado2: 'centro',
    sensacao2: 'rigidez',
    intensidade2: 'moderada',
    momento2: 'em repouso',
    confirmar2: 'sim',
    mais2: 'nao',
    restricao: 'sim',
    evitar: 'impacto',
  };
  let atual = await publico(token);
  for (const [pergunta, opcao] of Object.entries(opcoes)) {
    assert.equal(atual.pergunta.id, pergunta);
    const dados = { pergunta, opcao, versao: atual.versao };
    if (pergunta === 'regiao1') Object.assign(dados, { lado: 'esquerdo', figura: 'feminino' });
    if (pergunta === 'confirmar1') {
      assert.equal(atual.pergunta.texto, 'É aqui que dói?');
      assert.equal(atual.pergunta.ponto.local, 'Joelho');
      assert.equal(atual.pergunta.ponto.lado, 'esquerdo');
    }
    atual = await publico(token, dados);
    if (pergunta === 'consentimento') await publico(token, dados, 409);
  }
  assert.equal(atual.estado, 'concluida');
  assert.deepEqual(JSON.parse(ia.entradas.at(-1)), {
    objetivo: 'forca',
    nivel: 'intermediario',
    diasPorSemana: '3',
    minutosPorTreino: '45',
    faixaEtaria: '60+',
    experiencia: 'retorno',
    pausa: 'longa',
    autonomia: 'equilibrio',
    foco: 'superiores',
  });
  assert.equal((await ler()).roteiro, 'personalizado');
  await publico(token, {}, 404);
  ficha = await ler();
  assert.equal(ficha.revisao, true);
  assert.deepEqual(
    ficha.pontos.map((p) => [p.local, p.lado, p.sensacao]),
    [
      ['Joelho', 'esquerdo', 'Dor'],
      ['Lombar', 'centro', 'Rigidez'],
    ]
  );
  const exercicio = (
    await get(gestor, base + '/exercicios?q=Supino%20reto%20com%20barra')
  ).items.find((x) => x.movekit?.slug === 'barbell-bench-press');
  await request(gestor, 'PUT', base + '/ia/configuracao', {
    provedor: 'openai',
    respostasHabilitadas: false,
    treinosHabilitados: true,
  });
  const dados = {
    objetivo: 'forca',
    nivel: 'intermediario',
    frequenciaSemanal: 3,
    alunoId,
    triagemVersao: ficha.versao,
  };
  const iaTreino = base + '/ia/treinos';
  await post(gestor, iaTreino, { ...dados, revisada: true }, 409);
  await post(gestor, iaTreino, { ...dados, exercicioIds: [exercicio.id] }, 409);
  await post(gestor, iaTreino, { ...dados, triagemVersao: undefined }, 409);
  ia.enfileirar(
    'openai',
    JSON.stringify({
      nome: 'Rotina de teste',
      tipo: 'Força',
      frequenciaSemanal: 3,
      orientacoes: '',
      exercicios: [
        {
          exercicioId: exercicio.id,
          series: 2,
          repeticoes: 8,
          descansoSegundos: 60,
          orientacoes: '',
        },
      ],
    })
  );
  const { modelo } = await post(
    gestor,
    iaTreino,
    { ...dados, revisada: true, exercicioIds: [exercicio.id] },
    200
  );
  const contexto = JSON.parse(ia.entradas.at(-1));
  assert.deepEqual(contexto.preferencias, {
    faixaEtaria: '60+',
    minutosPorTreino: '45',
    formato: 'series',
    agenda: 'alternados',
    experiencia: 'retorno',
    pausa: 'longa',
    foco: 'superiores',
    autonomia: 'equilibrio',
  });
  assert.doesNotMatch(
    ia.entradas.at(-1),
    /Triagem QA|1960|respiratoria|knees|rigidez|feminino|impacto|alunoId|condicao|restricao/i
  );
  assert.equal(sql('SELECT count(*) FROM treinos WHERE academia_id=' + id), '0');
  const destino = base + aluno + '/treino-individual';
  const form = {
    modelo: { ...modelo, exercicios: modelo.exercicios.map(({ nome, ...item }) => item) },
    versao: ficha.versao,
    revisado: true,
  };
  await post(gestor, destino, { ...form, revisado: false }, 400);
  await post(gestor, destino, { ...form, versao: 1 }, 409);
  const [a, b] = await Promise.all([post(gestor, destino, form), post(gestor, destino, form)]);
  assert.equal(a.id, b.id);
  assert.equal((await ler()).treinoId, a.id);
  assert.equal((await get(gestor, base + aluno + '/treinos')).total, 1);

  const wa = base + '/whatsapp';
  await evolution.parear(request, gestor, base);
  try {
    await request(gestor, 'PUT', wa + '/equipe/disponibilidade', { disponivel: true });
    assert.equal((await evolution.conectar(base, '+5511900004587')).status, 200);
    const mensagem = async (texto, duplicar = false) => {
      const evento = evolution.mensagem({ from: telefone, texto });
      for (let i = 0; i < (duplicar ? 2 : 1); i++)
        assert.equal((await evolution.injetar(evolution.api, base, evento)).status, 200);
    };
    await mensagem('Olá');
    const consentir = (autorizado) =>
      request(gestor, 'PUT', wa + '/consentimento/' + alunoId, {
        autorizado,
        telefone,
        canal: 'presencial',
        comprovante: 'Teste de triagem',
      });
    await consentir(true);
    assert.equal((await ler()).whatsapp, false);
    const conversa = (await get(gestor, wa + '/conversas?alunoId=' + alunoId)).items[0];
    await request(gestor, 'POST', wa + '/conversas/' + conversa.id + '/acao', {
      acao: 'assumir',
      estadoEsperado: 'aberta',
      responsavelEsperadoId: null,
    });
    assert.equal((await ler()).whatsapp, true);
    ficha = await iniciar('whatsapp', ficha.versao);
    const inicio = evolution.envios.length;
    await rodada('mensagens');
    await rodada('mensagens');
    assert.equal(evolution.envios.length, inicio + 1);
    assert.match(evolution.envios.at(-1).body.text, /Autoriza/);
    await mensagem(ficha.versao + 'A', true);
    await rodada('mensagens');
    assert.match(evolution.envios.at(-1).body.text, /objetivo/);
    await mensagem(ficha.versao + 'A');
    await rodada('mensagens');
    assert.match(evolution.envios.at(-1).body.text, /objetivo/);
    ficha = await ler();
    await mensagem(ficha.versao + 'F');
    await consentir(false);
    await rodada('mensagens');
    assert.equal((await ler()).envio, 'falha');
    assert.equal(evolution.envios.length, inicio + 3);
    ficha = await enviar({ acao: 'cancelar', versao: (await ler()).versao });
    await consentir(true);
    ia.enfileirar('openai', '["diagnostico","ignorar"]');
    await enviar({ acao: 'iniciar', modo: 'whatsapp', personalizar: true, versao: ficha.versao });
    await rodada('mensagens');
    // Usa o código da própria mensagem como um aluno, sem consultar a versão no banco.
    for (const escolha of [
      'Autorizo',
      'Bem-estar',
      'Iniciante',
      'É minha primeira vez',
      'Autonomia',
      '3 dias',
      '30 minutos',
      'Não',
      'Sim',
      'Joelho',
      'Lado direito',
      'Formigamento',
      'Leve',
      'Em repouso',
      'Sim, confirmar',
      'Não, continuar',
      'Não',
    ]) {
      const texto = evolution.envios.at(-1).body.text;
      const linha = texto.split('\n').find((l) => l.endsWith(' · ' + escolha));
      assert.ok(linha, 'Opção de triagem ausente: ' + escolha);
      if (escolha === 'Sim, confirmar')
        assert.match(texto, /Joelho · lado direito · formigamento leve/);
      await mensagem(linha.split(' ')[0]);
      await rodada('mensagens');
    }
    assert.match(evolution.envios.at(-1).body.text, /Ficha recebida/);
    const recebida = await ler();
    assert.equal(recebida.estado, 'concluida');
    assert.equal(recebida.roteiro, 'padrao');
    assert.equal(recebida.pontos[0].sensacao, 'Formigamento');
    await iniciar('whatsapp', recebida.versao);
    await rodada('mensagens');
    const enviados = evolution.envios.length;
    await mensagem('PARAR');
    await rodada('mensagens');
    assert.equal(evolution.envios.length, enviados);
    assert.equal((await ler()).estado, 'cancelada');
    assert.equal((await ler()).whatsapp, false);
    const chat = (await get(gestor, wa + '/conversas')).items[0];
    const historico = await get(gestor, wa + '/conversas/' + chat.id);
    assert.doesNotMatch(
      JSON.stringify(historico.mensagens.items.map((m) => m.conteudo)),
      /Autoriza|objetivo|[0-9]+[A-Z]|Formigamento|Joelho/i
    );
  } finally {
    await request(gestor, 'DELETE', wa, undefined, 204);
  }
}
