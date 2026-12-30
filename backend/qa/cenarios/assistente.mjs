import assert from 'node:assert/strict';

export default async function assistente({ owner, second, student, post, get, request, ia, sql }) {
  const { id } = await post(owner, '/academias', { nome: 'Atendimento assistido' });
  const base = '/academias/' + id;
  const config = base + '/ia/assistente';
  const chat = base + '/ia/chat';
  const salvar = (quem, b, status = 200) => request(quem, 'PUT', config, b, status);
  const inicio = await get(owner, config);
  assert.equal(inicio.cofre, true);
  assert.equal(inicio.chat, false);
  await get(second, config, 403);
  const recepcao = 'equipe-estudio';
  const convite = await post(owner, base + '/equipe/convites', { papel: 'recepcao' });
  await post(recepcao, '/equipe/aceitar', convite, 204);
  const pergunta = { pedido: 'Redija um convite de boas-vindas.', fontes: ['aulas', 'planos'] };
  await post(owner, chat, pergunta, 403);
  const dados = {
    chat: true,
    provedor: 'openai',
    respostasHabilitadas: true,
    treinosHabilitados: false,
    aoAbrir: true,
    tom: 'direto',
    instrucoes: 'Convidar para conhecer o espaço.',
  };
  await salvar(recepcao, dados, 403);
  await salvar(owner, { ...dados, instrucoes: 'Enviar para pessoa@example.org' }, 400);
  const credencial = { modelo: ia.env.OPENAI_MODEL, chave: ia.env.OPENAI_API_KEY };
  await salvar(
    owner,
    { ...dados, credencial: { ...credencial, modelo: 'sk-campo-incorreto' } },
    400
  );
  const conectado = await salvar(owner, { ...dados, credencial });
  assert.equal(conectado.conexoes[0].origem, 'academia');
  assert.ok(!JSON.stringify(conectado).includes(credencial.chave));
  assert.ok(
    !sql("SELECT encode(pacote,'hex') FROM ia_credenciais WHERE academia_id=" + id).includes(
      Buffer.from(credencial.chave).toString('hex')
    )
  );
  assert.equal((await get(recepcao, config)).tom, 'direto');
  await post(second, chat, pergunta, 403);
  await post(student, chat, pergunta, 403);
  await post(owner, chat, { ...pergunta, fontes: ['alunos'] }, 400);
  await post(owner, chat, { ...pergunta, pedido: 'Veja meu CPF 123.456.789-01' }, 400);
  await post(owner, base + '/planos', {
    nome: 'Acesso diurno',
    valorCentavos: 9950,
    duracaoMeses: 1,
  });
  ia.enfileirar('openai', 'Bem-vindo ao nosso espaço!');
  const primeiro = await post(recepcao, chat, pergunta, 200);
  assert.deepEqual(
    primeiro.fontes.map((f) => f.fonte),
    pergunta.fontes
  );
  assert.deepEqual(primeiro.fontes[1].itens, ['Acesso diurno · 1 mês · R$ 99,50']);
  assert.ok(
    ia.entradas.at(-1).includes('Acesso diurno') && ia.entradas.at(-1).includes(dados.instrucoes)
  );
  await salvar(owner, { ...dados, provedor: 'anthropic' });
  ia.enfileirar('anthropic', 'Venha nos conhecer!');
  const resposta = await post(
    owner,
    chat,
    {
      pedido: 'Resuma.',
      historico: [{ pedido: pergunta.pedido, resposta: primeiro.resposta }],
      fontes: [],
    },
    200
  );
  assert.equal(resposta.resposta, 'Venha nos conhecer!');
  assert.ok(
    ia.entradas.at(-1).includes(primeiro.resposta) && !ia.entradas.at(-1).includes('Acesso diurno')
  );
  await post(owner, chat, pergunta, 502);
  await post(owner, chat, pergunta, 429);
  await salvar(owner, { ...dados, removerCredencial: true }, 400);
  const desligado = await salvar(owner, {
    ...dados,
    chat: false,
    respostasHabilitadas: false,
    aoAbrir: false,
    removerCredencial: true,
  });
  assert.equal(desligado.conexoes[0].origem, 'servidor');
  await post(owner, chat, pergunta, 403);
  console.log('Assistente, contexto, instruções, cofre, cota e permissões conferidos.');
}
