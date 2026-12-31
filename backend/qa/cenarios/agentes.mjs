import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
export default async function agentes({ owner, second, post, request, get, ia, rodada, sql }) {
  const { id } = await post(owner, '/academias', { nome: 'Espaço de trabalho' });
  const base = '/academias/' + id,
    root = base + '/ia';
  const membro = 'equipe-agentes';
  const convite = await post(owner, base + '/equipe/convites', { papel: 'recepcao' });
  await post(membro, '/equipe/aceitar', convite, 204);
  const tarefaId = randomUUID(),
    t = root + '/tarefas/' + tarefaId;
  const a = root + '/agentes/' + randomUUID();
  const perfil = {
    nome: 'Relacionamento',
    instrucoes: 'Convide a turma para conhecer o espaço.',
    fontes: ['planos', 'exercicios', 'equipamentos', 'modelos'],
    conhecimento: 'A aula de apresentação começa com a visita ao espaço.',
  };
  const ordem = { agente: perfil, titulo: 'Boas-vindas', pedido: 'Escreva um convite curto.' };
  const mesa = (quem = owner) => get(quem, root + '/mesa');
  await get(second, root + '/mesa', 403);
  await request(membro, 'PUT', a, { perfil, versao: 0 }, 403);
  await request(membro, 'PUT', t, { ordem, executar: false }, 403);
  await request(
    owner,
    'PUT',
    a,
    { perfil: { ...perfil, conhecimento: 'aluno@example.org' }, versao: 0 },
    400
  );
  await request(
    owner,
    'PUT',
    a,
    { perfil: { ...perfil, fontes: [...perfil.fontes, 'exercicios'] }, versao: 0 },
    400
  );
  await request(owner, 'PUT', a, { perfil, versao: 0 }, 200);
  await request(owner, 'PUT', a, { perfil, versao: 0 }, 409);
  await request(owner, 'PUT', a, { perfil: { ...perfil, nome: 'Recepção' }, versao: 1 }, 200);
  assert.equal((await mesa()).agentes[0].versao, 2);
  const mudar = (versao, acao, extras = {}, status = 200, quem = owner) =>
    request(quem, 'PATCH', t, { versao, acao, ...extras }, status);
  await request(owner, 'PUT', t, { ordem, executar: true }, 403);
  await request(owner, 'PUT', t, { ordem, executar: false }, 200);
  await request(owner, 'PUT', t, { ordem, executar: false }, 409);
  await request(owner, 'DELETE', a, undefined, 204);
  assert.equal((await mesa()).agentes.length, 0);
  assert.equal((await mesa(membro)).tarefas.length, 0);
  await mudar(1, 'arquivar', {}, 404, membro);
  await mudar(1, 'executar', {}, 403, second);
  await request(
    owner,
    'PUT',
    root + '/assistente',
    {
      provedor: 'openai',
      respostasHabilitadas: false,
      treinosHabilitados: false,
      aoAbrir: false,
      chat: true,
      tom: 'direto',
      instrucoes: '',
    },
    200
  );
  await mudar(1, 'concluir', {}, 409);
  await mudar(1, 'editar', { ordem: { ...ordem, pedido: 'Confira exemplo@example.org' } }, 400);
  await mudar(1, 'editar', { ordem });
  await mudar(2, 'executar');
  await mudar(2, 'executar', {}, 409);
  await mudar(3, 'retirar');
  await mudar(4, 'executar');
  const antes = ia.chamadas.openai;
  ia.enfileirar('openai', 'Quer fazer uma visita?');
  await Promise.all([rodada(), rodada()]);
  const item = async () => (await mesa()).tarefas[0];
  const primeira = await item();
  assert.equal(primeira.estado, 'revisar');
  assert.equal(ia.chamadas.openai, antes + 1);
  assert.ok(ia.entradas.at(-1).includes(perfil.instrucoes));
  const enviado = JSON.parse(ia.entradas.at(-1).split('\nSolicitação e contexto: ')[1]);
  assert.equal(enviado.conhecimento, perfil.conhecimento);
  assert.deepEqual(enviado.fontes, primeira.trabalho.entregas[0].fontes);
  assert.deepEqual(
    enviado.fontes.map((f) => f.fonte),
    perfil.fontes
  );
  sql('INSERT INTO equipamentos_treino(academia_id,nome) VALUES (' + id + ",'Barra QA ajuste')");
  await mudar(primeira.versao, 'ajustar', { texto: 'Inclua uma saudação.' });
  ia.enfileirar('openai', 'Olá! Quer fazer uma visita?');
  await rodada();
  const segunda = await item();
  assert.equal(segunda.trabalho.entregas.length, 2);
  assert.ok(ia.entradas.at(-1).includes('Quer fazer uma visita?'));
  assert.ok(ia.entradas.at(-1).includes('Barra QA ajuste'));
  assert.ok(!JSON.stringify(enviado).includes('Barra QA ajuste'));
  await mudar(segunda.versao, 'concluir', { texto: 'Oi! Vamos agendar sua visita?' });
  const pronta = await item();
  assert.equal(pronta.estado, 'concluida');
  assert.equal(pronta.trabalho.entregas.at(-1).texto, 'Oi! Vamos agendar sua visita?');
  await mudar(pronta.versao, 'reabrir');
  await mudar(pronta.versao + 1, 'ajustar', { texto: 'Deixe mais curto.' });
  sql(
    "UPDATE ia_tarefas SET estado='gerando',atualizada_em=now()-interval '5 minutes' WHERE academia_id=" +
      id
  );
  await rodada();
  const interrompida = await item();
  assert.equal(interrompida.estado, 'falha');
  assert.equal(ia.chamadas.openai, antes + 2);
  await mudar(interrompida.versao, 'executar');
  await rodada();
  const falha = await item();
  assert.ok(falha.trabalho.falha && falha.estado === 'falha');
  await mudar(falha.versao, 'executar', {}, 429);
  await mudar(falha.versao, 'arquivar');
  assert.equal((await mesa()).tarefas.length, 0);
  console.log(
    'Agentes pessoais, execução concorrente, ajustes, revisão, interrupção e isolamento conferidos.'
  );
}
