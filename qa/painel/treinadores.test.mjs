import test from 'node:test';
import assert from 'node:assert/strict';
import { mutate } from 'swr';
import { cache, serialize, SWRGlobalState } from 'swr/_internal';

import {
  consultaTreinadores,
  formularioTreinador,
  treinadorParaApi,
  treinadorAlterado,
  validarTreinador,
  dataCivilValida,
  podeGerirTreinadores,
  podeEditarDisponibilidade,
  podeConsultarClinica,
  horaDeMinuto,
  minutoDeHora,
  validarDisponibilidade,
  validarPeriodo,
  metricaParaApi,
  validarMetricas,
  erroTreinadores,
} from '../../src/features/treinadores/treinadores-regras.ts';
import { horarioLocal, instanteDaAcademia } from '../../src/lib/horarios.ts';
import {
  identificadorTreinadorValido,
  chaveTreinadoresDoEscopo,
  consultaAlunosTreinador,
  consultaAvaliacoesTreinador,
  dataEmPortugues,
  horarioEmPortugues,
} from '../../src/features/treinadores/treinadores-regras.ts';

test('busca paginada usa filtros reais e página zero', () => {
  const q = new URLSearchParams(consultaTreinadores(0, 20, ' Ana ', 'ferias'));
  assert.equal(q.get('page'), '0');
  assert.equal(q.get('pageSize'), '20');
  assert.equal(q.get('q'), 'Ana');
  assert.equal(q.get('status'), 'ferias');
  assert.throws(() => consultaTreinadores(-1, 20, ''));
  assert.throws(() => consultaTreinadores(0, 20, '', 'INVALIDO'));
});

test('especialidades mantêm nomes compostos, removem duplicatas e respeitam os limites', () => {
  const form = { ...formularioTreinador(), nome: 'Ana', email: 'ana@example.org' };
  const dados = { ...form, especialidades: ['  Yoga  ', 'yoga', 'Força, mobilidade', 'Força,  mobilidade'] };
  assert.deepEqual(treinadorParaApi(dados).especialidades, ['Yoga', 'Força, mobilidade']);
  assert.ok(validarTreinador({ ...form, especialidades: ['a'.repeat(121)] }, '2026-12-22'));
  const muitas = Array.from({ length: 31 }, (_, i) => 'Opção ' + i);
  assert.ok(validarTreinador({ ...form, especialidades: muitas }, '2026-12-22'));
});

test('foto de treinador preserva a URL antiga ou envia a mudança de arquivo explicitamente', () => {
  const form = { ...formularioTreinador(), foto: 'https://example.org/anterior.jpg' };
  assert.equal(treinadorParaApi(form).foto, form.foto);
  assert.equal('fotoId' in treinadorParaApi(form), false);
  for (const fotoId of [8, null]) {
    const novo = treinadorParaApi(form, form, fotoId);
    assert.equal(novo.fotoId, fotoId);
    assert.equal('foto' in novo, false);
  }
});

test('agenda só compartilha a foto escolhida e permite revogar sem apagar a foto', () => {
  const inicial = formularioTreinador({ fotoId: 15 });
  assert.equal(inicial.exibirFotoNaAgenda, false);
  assert.ok(!('fotoAgendaId' in treinadorParaApi(inicial, inicial, undefined, 15)));
  const liberar = { ...inicial, exibirFotoNaAgenda: true };
  assert.equal(treinadorParaApi(liberar, inicial, undefined, 15).fotoAgendaId, 15);
  assert.equal(treinadorParaApi(liberar, inicial, 22).fotoAgendaId, 22);
  const autorizado = formularioTreinador({ fotoId: 15, fotoAgendaId: 15 });
  assert.equal(autorizado.exibirFotoNaAgenda, true);
  assert.ok(!('fotoAgendaId' in treinadorParaApi(autorizado, autorizado, undefined, 15)));
  const privado = treinadorParaApi(inicial, autorizado, undefined, 15);
  assert.equal(privado.fotoAgendaId, null);
  assert.ok(!('fotoId' in privado));
  assert.equal(treinadorParaApi(inicial, autorizado, 22).fotoAgendaId, null);
});

test('formulário preserva contatos, endereço e campos opcionais', () => {
  const form = formularioTreinador({
    id: 4,
    nome: 'Ana',
    email: 'ana@example.org',
    telefone: '11999999999',
    status: 'ativo',
    endereco: { cidade: 'São Paulo' },
    especialidades: ['Pilates', 'Yoga'],
    certificacoes: ['C1', 'C2'],
    criadoEm: '',
    atualizadoEm: '',
  });
  assert.equal(validarTreinador(form, '2026-12-22'), null);
  const api = treinadorParaApi(form);
  assert.equal(api.endereco.cidade, 'São Paulo');
  assert.deepEqual(api.especialidades, ['Pilates', 'Yoga']);
  assert.deepEqual(api.certificacoes, ['C1', 'C2']);
  assert.equal(api.telefone, '11999999999');
  assert.equal('cpf' in api, false);
  assert.equal('usuarioId' in api, false);
  for (const alteracao of [
    { nome: '' },
    { email: 'inválido' },
    { cpf: '123' },
    { dataNascimento: '2001-02-29' },
    { dataNascimento: '2099-01-01' },
  ])
    assert.ok(validarTreinador({ ...form, ...alteracao }, '2026-12-22'));
  assert.equal(dataCivilValida('2000-02-29'), true);
});

test('acesso distingue administrador e treinador do vínculo para agenda e clínica', () => {
  assert.equal(podeGerirTreinadores('OWNER'), true);
  assert.equal(podeGerirTreinadores('SUPPORT'), false);
  assert.equal(podeEditarDisponibilidade('OWNER', undefined, 4), true);
  assert.equal(podeEditarDisponibilidade('TRAINER', 4, 4), true);
  assert.equal(podeEditarDisponibilidade('TRAINER', 3, 4), false);
  assert.equal(podeEditarDisponibilidade('SUPPORT', 4, 4), false);
  assert.equal(podeConsultarClinica('TRAINER', 4, { treinadorId: 4 }), true);
  for (const papel of ['OWNER', 'SUPPORT', 'USER'])
    assert.equal(podeConsultarClinica(papel, 4, { treinadorId: 4 }), false);
  assert.equal(podeConsultarClinica('TRAINER', 4, { treinadorId: 5 }), false);
});

test('disponibilidade usa minutos, aceita limites adjacentes e rejeita colisões', () => {
  assert.equal(minutoDeHora('24:00'), 1440);
  assert.equal(horaDeMinuto(545), '09:05');
  assert.throws(() => minutoDeHora('24:01'));
  const h = {
    diaSemana: 1,
    inicioMinuto: 480,
    fimMinuto: 600,
    duracaoMinutos: 30,
    intervaloMinutos: 5,
    local: 'Sala',
  };
  assert.equal(validarDisponibilidade([h, { ...h, inicioMinuto: 600, fimMinuto: 720 }]), null);
  assert.ok(validarDisponibilidade([h, { ...h, inicioMinuto: 599, fimMinuto: 720 }]));
  assert.ok(validarDisponibilidade([{ ...h, duracaoMinutos: 121 }]));
  assert.ok(validarDisponibilidade([{ ...h, intervaloMinutos: -1 }]));
  assert.ok(validarDisponibilidade([{ ...h, local: ' ' }]));
});

test('períodos e fuso preservam instantes e rejeitam intervalos inválidos', () => {
  const fuso = 'America/Rio_Branco';
  const inicio = instanteDaAcademia('2026-12-31T22:30', fuso);
  assert.equal(inicio, '2027-01-01T03:30:00.000Z');
  assert.equal(horarioLocal(inicio, fuso), '2026-12-31T22:30');
  assert.equal(validarPeriodo(inicio, '2027-01-01T04:00:00Z'), true);
  assert.equal(validarPeriodo(inicio, inicio), false);
  assert.equal(validarPeriodo('2026-12-31T22:30', '2026-12-31T23:30'), false);
  assert.throws(() => instanteDaAcademia('2026-03-08T02:30', 'America/New_York'));
});

test('métricas respeitam unidade, valores e tipos únicos', () => {
  const peso = metricaParaApi('weight', '72,5');
  assert.deepEqual(peso, { tipo: 'weight', valor: 72.5, unidade: 'kg' });
  assert.equal(validarMetricas([peso]), true);
  assert.equal(validarMetricas([peso, peso]), false);
  assert.equal(validarMetricas([{ ...peso, unidade: '%' }]), false);
  assert.throws(() => metricaParaApi('body_fat_pct', '101'));
  assert.throws(() => metricaParaApi('weight', ''));
});

test('erros de sessão, autorização, ausência, conflito e indisponibilidade são visíveis', () => {
  for (const status of [401, 403, 404, 409, 503]) assert.ok(erroTreinadores({ status }).length > 0);
  assert.match(erroTreinadores({ status: 409 }), /conflito/);
});

test('identificadores fora da faixa segura são recusados antes de montar rotas', () => {
  for (const id of ['0', '-1', '1.2', '999999999999999999999', 'abc'])
    assert.equal(identificadorTreinadorValido(id), false);
  assert.equal(identificadorTreinadorValido('9007199254740991'), true);
});

test('busca e histórico aplicam treinador antes da paginação', () => {
  const alunos = new URLSearchParams(consultaAlunosTreinador(2, ' Ana ', 7));
  assert.deepEqual(Object.fromEntries(alunos), {
    page: '2',
    pageSize: '20',
    q: 'Ana',
    treinadorId: '7',
  });
  assert.equal(new URLSearchParams(consultaAlunosTreinador(0, '')).has('treinadorId'), false);
  const avaliacoes = new URLSearchParams(consultaAvaliacoesTreinador(7, 2));
  assert.deepEqual(Object.fromEntries(avaliacoes), { treinadorId: '7', page: '2', pageSize: '10' });
  assert.deepEqual(Object.fromEntries(new URLSearchParams(consultaAvaliacoesTreinador(7))), {
    treinadorId: '7',
  });
  assert.throws(() => consultaAlunosTreinador(0, '', 0));
  assert.throws(() => consultaAvaliacoesTreinador(7, -1));
});

test('datas locais são apresentadas em dia/mês/ano e hora', () => {
  const local = horarioLocal('2027-01-01T03:30:00Z', 'America/Rio_Branco');
  assert.equal(horarioEmPortugues(local), '31/12/2026 22:30');
  assert.equal(dataEmPortugues('2000-02-29'), '29/02/2000');
  assert.throws(() => dataEmPortugues('2001-02-29'));
});

test('revalidação do módulo preserva dados pais e isola outras academias', async () => {
  const academia = ['treinadores', '1', '8', 'TRAINER', '/academias/8'];
  const treinador = ['treinadores', '1', '8', 'TRAINER', '/academias/8/treinadores/7'];
  const historico = ['treinadores', '1', '8', 'TRAINER', '/academias/8/alunos/4/avaliacoes'];
  const outra = ['treinadores', '1', '9', 'TRAINER', '/academias/9'];
  const entradas = [
    [academia, { fuso: 'America/Sao_Paulo' }],
    [treinador, { id: 7 }],
    [historico, { items: [1], total: 1 }],
    [outra, { fuso: 'UTC' }],
  ];
  const eventos = SWRGlobalState.get(cache)[0];
  const chamadas = [];
  let concluir;
  const pendente = new Promise((resolve) => {
    concluir = resolve;
  });
  try {
    for (const [chave, valor] of entradas) {
      await mutate(chave, valor, { revalidate: false });
      const [serializada] = serialize(chave);
      // O hook registra a chave original e o revalidador para consumidores montados.
      cache.set(serializada, { ...cache.get(serializada), _k: chave });
      eventos[serializada] = [
        async () => {
          chamadas.push(chave);
          await pendente;
        },
      ];
    }
    const revalidacao = mutate((chave) => chaveTreinadoresDoEscopo(chave, '1', '8', 'TRAINER'));
    assert.deepEqual(chamadas, [academia, treinador, historico]);
    for (const [chave, valor] of entradas)
      assert.deepEqual(cache.get(serialize(chave)[0]).data, valor);
    concluir();
    await revalidacao;
    for (const [chave, valor] of entradas) assert.deepEqual(await mutate(chave), valor);
  } finally {
    concluir();
    for (const [chave] of entradas) {
      delete eventos[serialize(chave)[0]];
      await mutate(chave, undefined, { revalidate: false });
    }
  }
});

test('alterações de identificação e endereço exigem confirmação antes de fechar', () => {
  const inicial = formularioTreinador();
  const form = formularioTreinador();
  assert.equal(treinadorAlterado(form, inicial), false);
  assert.equal(treinadorAlterado({ ...form, nome: 'Ana' }, inicial), true);
  assert.equal(
    treinadorAlterado({ ...form, endereco: { ...form.endereco, cidade: 'Recife' } }, inicial),
    true
  );
  assert.equal(treinadorAlterado({ ...form, nome: 'Ana' }, { ...inicial, nome: 'Ana' }), false);
});
