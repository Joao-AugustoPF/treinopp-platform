import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filtrosIniciais,
  ajustarHistorico,
  limparFiltrosConversa,
  quantidadeFiltrosAvancados,
  consultaConversas,
  filtrarConversas,
  temFiltroLocal,
  idValido,
  acoesPermitidas,
  podeResponder,
  pedidoAcao,
  mensagensOrdenadas,
  ultimaEntrada,
  sugestaoAtual,
  inserirTexto,
  prepararEnvio,
  dataHora,
  acessoRevogado,
  transferenciaValida,
  podeGerarSugestao,
  confirmacoesRecentes,
  edicaoAtual,
  conversasVisiveis,
} from '../../src/features/atendimento/regras.ts';

const conversa = {
  id: 4,
  alunoId: 7,
  alunoNome: 'Ana',
  telefone: '+5511900000000',
  responsavelId: 2,
  responsavelNome: 'Equipe',
  provedor: 'evolution',
  ultimaEntrada: '2026-12-22T02:00:00Z',
  ultimaMensagem: '2026-12-22T02:00:00Z',
  resumo: 'Horários disponíveis',
  estado: 'aberta',
  bloqueio: null,
};
const entrada = {
  id: 10,
  direcao: 'entrada',
  tipo: 'texto',
  conteudo: 'Olá',
  autorId: null,
  autorNome: null,
  ocorridaEm: '2026-12-22T02:00:00Z',
  estado: 'recebida',
};
const saida = {
  ...entrada,
  id: 11,
  direcao: 'saida',
  ocorridaEm: '2026-12-22T03:00:00Z',
  estado: 'incerta',
};

test('filtros enviados ao servidor e identificadores válidos', () => {
  assert.equal(idValido('0'), '');
  assert.equal(idValido('9007199254740992'), '');
  assert.equal(idValido('7'), '7');
  const f = { ...filtrosIniciais('7'), estado: 'aberta', minhas: true };
  assert.equal(
    consultaConversas(f, 2, 20),
    'page=2&pageSize=20&alunoId=7&estado=aberta&minhas=true'
  );
  assert.throws(() => consultaConversas(f, -1, 20));
  assert.equal(temFiltroLocal(f), false);
});

test('resumo, canal, responsável e horário usam o fuso do espaço', () => {
  const f = {
    ...filtrosIniciais(),
    resumo: 'HORÁRIOS',
    canal: 'evolution',
    responsavel: '2',
    dia: '2026-12-21',
    inicio: '22:00',
    fim: '23:00',
  };
  assert.ok(temFiltroLocal(f));
  assert.deepEqual(filtrarConversas([conversa], f, 'America/Sao_Paulo'), [conversa]);
  assert.deepEqual(filtrarConversas([conversa], f, 'UTC'), []);
  assert.deepEqual(
    filtrarConversas([conversa], { ...f, responsavel: 'fila' }, 'America/Sao_Paulo'),
    []
  );
  assert.match(dataHora(conversa.ultimaMensagem, 'America/Sao_Paulo'), /21\/12\/2026/);
});

test('ações exigem papel, estado e responsável; enviam expectativas atuais', () => {
  assert.deepEqual(acoesPermitidas(conversa, 2, 'TRAINER', true), ['enfileirar', 'encerrar']);
  assert.deepEqual(acoesPermitidas(conversa, 3, 'TRAINER', true), []);
  assert.equal(podeResponder(conversa, 3, 'OWNER', true), false);
  assert.equal(podeResponder(conversa, 2, 'TRAINER', false), true);
  const fila = { ...conversa, responsavelId: null };
  assert.equal(podeResponder(fila, 3, 'SUPPORT', true), true);
  assert.equal(podeResponder(fila, 3, 'SUPPORT', false), false);
  assert.equal(podeResponder({ ...fila, bloqueio: 'janela' }, 3, 'OWNER', true), false);
  assert.deepEqual(
    acoesPermitidas({ ...conversa, bloqueio: 'contato_alterado' }, 2, 'OWNER', true),
    []
  );
  assert.deepEqual(pedidoAcao(conversa, 'transferir', 3), {
    acao: 'transferir',
    estadoEsperado: 'aberta',
    responsavelEsperadoId: 2,
    responsavelId: 3,
  });
  assert.throws(() => pedidoAcao(conversa, 'transferir'));
});

test('histórico deduplica páginas e invalida sugestão após troca de origem ou responsável', () => {
  const mensagens = mensagensOrdenadas([[saida, entrada], [entrada]]);
  assert.deepEqual(
    mensagens.map((m) => m.id),
    [10, 11]
  );
  assert.equal(ultimaEntrada(mensagens), 10);
  assert.equal(sugestaoAtual(conversa, mensagens, 10, 2), true);
  assert.equal(sugestaoAtual(conversa, mensagens, 9, 2), false);
  assert.equal(sugestaoAtual(conversa, mensagens, 10, 3), false);
  assert.equal(sugestaoAtual({ ...conversa, estado: 'encerrada' }, mensagens, 10, 2), false);
});

test('composição preserva texto e repetir o mesmo envio conserva a chave', () => {
  assert.equal(inserirTexto('Em edição', 'Sugestão'), 'Em edição\nSugestão');
  const envio = prepararEnvio(' Olá ', null, () => 'chave-1');
  assert.equal(
    prepararEnvio('Olá', envio, () => 'chave-2'),
    envio
  );
  assert.equal(prepararEnvio('Outro', envio, () => 'chave-2').chave, 'chave-2');
  assert.throws(() => prepararEnvio(' ', null, () => 'chave'));
  assert.throws(() => prepararEnvio('a'.repeat(4097), null, () => 'chave'));
});

test('R01 · acesso revogado invalida detalhe e transferência; falha transitória preserva edição', () => {
  assert.equal(acessoRevogado(403), true);
  assert.equal(acessoRevogado(404), true);
  assert.equal(acessoRevogado(503), false);
  const esperado = {
    id: conversa.id,
    estado: conversa.estado,
    responsavelId: conversa.responsavelId,
  };
  assert.equal(transferenciaValida(conversa, esperado, 2, 'SUPPORT', true), true);
  assert.equal(
    transferenciaValida({ ...conversa, responsavelId: 3 }, esperado, 2, 'SUPPORT', true),
    false
  );
  assert.equal(
    transferenciaValida({ ...conversa, estado: 'encerrada' }, esperado, 2, 'SUPPORT', true),
    false
  );
  assert.equal(transferenciaValida(conversa, esperado, 2, 'TRAINER', true), false);
});

test('R02 · páginas revalidadas cobrem a inserção e preservam o estado mais avançado', () => {
  const msg = (id) => ({ ...saida, id, ocorridaEm: '2026-12-22T03:00:0' + id + 'Z' });
  const atual = { ...msg(4), estado: 'lida' };
  const paginas = [
    [msg(5), atual],
    [msg(3), msg(2)],
    [msg(1), msg(4)],
  ];
  assert.deepEqual(
    mensagensOrdenadas(paginas).map((m) => m.id),
    [1, 2, 3, 4, 5]
  );
  assert.equal(mensagensOrdenadas(paginas).find((m) => m.id === 4).estado, 'lida');
  assert.equal(mensagensOrdenadas([[msg(4)], [atual]]).find((m) => m.id === 4).estado, 'lida');
});

test('R03 · prévia em revisão impede nova geração e perde validade ao mudar o contexto', () => {
  assert.equal(podeGerarSugestao(true, entrada.id, false, false), true);
  assert.equal(podeGerarSugestao(true, entrada.id, false, true), false);
  assert.equal(podeGerarSugestao(true, entrada.id, true, false), false);
  assert.equal(podeGerarSugestao(false, entrada.id, false, false), false);
  assert.equal(sugestaoAtual(conversa, [entrada], entrada.id, 2, 99), false);
  assert.equal(sugestaoAtual({ ...conversa, bloqueio: 'janela' }, [entrada], entrada.id, 2), false);
  assert.equal(sugestaoAtual(conversa, [entrada], entrada.id, 3), false);
  assert.equal(inserirTexto('Texto em revisão', 'Sugestão'), 'Texto em revisão\nSugestão');
});

test('R01 · treinador recebe novamente a conversa após confirmação nova, sem recuperar edição antiga', () => {
  const revogadas = new Map([[conversa.id, 100]]);
  const versoes = new Map([[conversa.id, 1]]);
  assert.deepEqual(conversasVisiveis([conversa], new Set(revogadas.keys())), []);
  assert.deepEqual(confirmacoesRecentes(revogadas, [conversa], 80), []);
  assert.deepEqual(confirmacoesRecentes(revogadas, [], 120), []);
  assert.equal(edicaoAtual(revogadas, versoes, conversa.id, 0), false);
  assert.deepEqual(confirmacoesRecentes(revogadas, [conversa], 120), [conversa.id]);
  revogadas.delete(conversa.id);
  assert.deepEqual(conversasVisiveis([conversa], new Set(revogadas.keys())), [conversa]);
  assert.equal(edicaoAtual(revogadas, versoes, conversa.id, 0), false);
  assert.equal(edicaoAtual(revogadas, versoes, conversa.id, 1), true);
  revogadas.set(conversa.id, 140);
  assert.deepEqual(confirmacoesRecentes(revogadas, [conversa], 120), []);
});

test('filtros avançados indicam critérios aplicados e a limpeza restaura a caixa', () => {
  const filtros = {
    ...filtrosIniciais('7'),
    minhas: true,
    estado: 'aberta',
    resumo: '  ',
    canal: 'evolution',
    inicio: '09:00',
  };
  assert.equal(quantidadeFiltrosAvancados(filtros), 3);
  assert.deepEqual(limparFiltrosConversa(), filtrosIniciais());
  assert.equal(quantidadeFiltrosAvancados(limparFiltrosConversa()), 0);
});

test('I02 · histórico abre no fim, preserva a leitura ao carregar antigas e acompanha novas no fim', () => {
  const anterior = { altura: 600, topo: 80, pertoDoFim: false, primeiro: 31, ultimo: 60 };
  assert.equal(ajustarHistorico(null, anterior), 600);
  assert.equal(ajustarHistorico(anterior, { altura: 950, primeiro: 1, ultimo: 60 }), 430);
  assert.equal(ajustarHistorico(anterior, { altura: 650, primeiro: 31, ultimo: 61 }), null);
  assert.equal(
    ajustarHistorico({ ...anterior, pertoDoFim: true }, { altura: 650, primeiro: 31, ultimo: 61 }),
    650
  );
});
