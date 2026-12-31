import assert from 'node:assert/strict';

export default async function triagemApp({ post, get, owner, A, B, student }) {
  const conta = 'aluna-do-aplicativo';
  const minha = A + '/minha-triagem';
  const novoAluno = async (usuario, dataNascimento) => {
    const { id } = await post(owner, A + '/alunos', {
      nome: 'Aluno aplicativo', telefone: '11981234567', dataNascimento,
      email: usuario + '@example.org',
    });
    const rota = A + '/alunos/' + id;
    const convidar = async () => {
      const convite = await post(owner, rota + '/convites', {});
      await post(usuario, '/convites/aceitar', convite, 204);
    };
    return { ficha: rota + '/triagem', convidar };
  };
  const menor = await novoAluno('menor-aplicativo', '2015-01-20');
  await menor.convidar();
  const iniciar = (ficha, versao = 0, status = 200, modo = 'app') =>
    post(owner, ficha, { acao: 'iniciar', versao, modo }, status);
  await iniciar(menor.ficha, 0, 400);
  const { ficha, convidar } = await novoAluno(conta, '1994-10-10');
  await iniciar(ficha, 0, 400);
  await convidar();
  assert.equal((await get(owner, ficha)).aplicativo, true);
  await get(owner, minha, 403);
  await get(conta, B + '/minha-triagem', 403);
  const aberta = await iniciar(ficha);
  assert.equal(aberta.token, undefined);
  assert.equal(aberta.pergunta, undefined);
  const consultar = () => get(conta, minha);
  let etapa = await consultar();
  const consentir = { versao: etapa.versao, pergunta: 'consentimento', opcao: 'sim' };
  assert.equal(etapa.pergunta.id, 'consentimento');
  assert.deepEqual(await get(student, minha), { estado: 'nova', versao: 0 });
  await post(student, minha, consentir, 409);
  await post(owner, minha, consentir, 403);
  await post(conta, B + '/minha-triagem', consentir, 403);
  await post(conta, minha, { ...consentir, opcao: 'x' }, 400);
  await post(conta, minha, { ...consentir, opcao: 'nao' }, 200);
  assert.equal((await consultar()).estado, 'recusada');
  await iniciar(ficha, (await consultar()).versao);
  etapa = await consultar();
  const respostas = {
    consentimento: 'sim', objetivo: 'mobilidade', nivel: 'iniciante', experiencia: 'primeira_vez',
    frequencia: '3', duracao: '30', saude: 'conversar', dor: 'sim', regiao1: 'knees',
    sensacao1: 'rigidez', intensidade1: 'leve', momento1: 'em repouso', confirmar1: 'sim',
    mais1: 'nao', restricao: 'nao',
  };
  for (const [pergunta, opcao] of Object.entries(respostas)) {
    assert.equal(etapa.pergunta.id, pergunta);
    const resposta = { pergunta, opcao, versao: etapa.versao };
    if (pergunta === 'regiao1') Object.assign(resposta, { figura: 'feminino', lado: 'esquerdo' });
    etapa = await post(conta, minha, resposta, 200);
    if (pergunta === 'consentimento') await post(conta, minha, resposta, 409);
    if (pergunta === 'momento1') assert.equal(etapa.pergunta.ponto.lado, 'esquerdo');
  }
  assert.deepEqual(await consultar(), { estado: 'concluida', versao: etapa.versao });
  const resultado = await get(owner, ficha);
  assert.equal(resultado.figura, 'feminino');
  assert.equal(resultado.pontos[0].sensacao, 'Rigidez');
  assert.equal(resultado.revisao, true);
  await iniciar(ficha, resultado.versao, 200, 'presencial');
  assert.deepEqual(await consultar(), { estado: 'nova', versao: 0 });
  await post(conta, minha, { ...consentir, versao: resultado.versao + 1 }, 409);
  console.log('Triagem no app, recusa, retomada, mapa, revisão, menores e isolamento conferidos.');
}
