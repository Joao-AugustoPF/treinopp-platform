import test from 'node:test';
import assert from 'node:assert/strict';
import {
  consultaAlunos,
  podeGerenciarAlunos,
  formularioAluno,
  paraApi,
  paraPainel,
  paginaAlunos,
} from '../../src/features/alunos/alunos-dados.ts';
import {
  AlunoSchema,
  dataNascimentoValida,
} from '../../src/features/alunos/schemas/aluno-schema.ts';
import { ApiError, request } from '../../src/lib/treinopp.ts';
import { salvarComFoto as salvarAlunoComFoto, validarFotoCadastro as validarFotoAluno } from '../../src/components/foto-cadastro/envio.ts';

const aluno = {
  id: 23,
  nome: 'Ana',
  email: 'ana@example.org',
  telefone: '11999999999',
  dataNascimento: '2000-02-29',
  endereco: { cidade: 'São Paulo' },
  treinadorId: 4,
  status: 'inativo',
  maxReservas: 0,
  criadoEm: '2026-01-01T00:00:00Z',
  atualizadoEm: '2026-01-01T00:00:00Z',
};

test('paginação e filtros preservam página zero, busca e status da API', () => {
  const q = new URLSearchParams(consultaAlunos(2, 10, ' Ana ', 'ACTIVE'));
  assert.equal(q.get('page'), '2');
  assert.equal(q.get('pageSize'), '10');
  assert.equal(q.get('q'), 'Ana');
  assert.equal(q.get('status'), 'ativo');
  assert.equal(new URLSearchParams(consultaAlunos(0, 10, '', '')).get('page'), '0');
  assert.throws(() => consultaAlunos(0, 10, '', 'INVALIDO'));
});

test('nascimento exige data civil real e não futura', () => {
  assert.equal(dataNascimentoValida('2000-02-29', '2026-12-22'), true);
  for (const value of ['', '2001-02-29', '2027-01-01', '2020-13-01'])
    assert.equal(dataNascimentoValida(value, '2026-12-22'), false);
});

test('converte cadastro e preserva campos opcionais e limite zero', () => {
  const painel = paraPainel(aluno);
  assert.equal(painel.Id, '23');
  assert.equal('Plano' in painel, false);
  assert.equal('TenantId' in painel, false);
  assert.equal(painel.Status, 'INACTIVE');
  const dados = paraApi(formularioAluno(painel));
  assert.equal(dados.dataNascimento, '2000-02-29');
  assert.equal(dados.treinadorId, 4);
  assert.equal(dados.endereco.cidade, 'São Paulo');
  assert.equal(dados.maxReservas, 0);
  assert.equal(dados.status, 'inativo');
  assert.equal('cpf' in dados, false);
});

test('foto é opcional, pode ser removida e rejeita identificadores inválidos', () => {
  const painel = paraPainel({ ...aluno, fotoId: 81 });
  assert.equal(painel.FotoId, 81);
  const form = formularioAluno(painel);
  assert.equal(Object.hasOwn(paraApi(form), 'fotoId'), false);
  assert.equal(paraApi(form, null).fotoId, null);
  assert.equal(paraApi(form, 82).fotoId, 82);
  for (const id of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => paraApi(form, id));
  assert.throws(() => paraPainel({ ...aluno, fotoId: 0 }));
});

test('foto aceita formatos suportados e limita o tamanho antes do envio', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp'])
    assert.equal(validarFotoAluno({ type, size: 10 * 1024 * 1024 }), null);
  for (const arquivo of [
    { type: 'image/svg+xml', size: 100 },
    { type: 'image/jpeg', size: 0 },
    { type: 'image/png', size: 10 * 1024 * 1024 + 1 },
  ])
    assert.ok(validarFotoAluno(arquivo));
});

test('falha no envio impede o cadastro e uma nova tentativa reutiliza a foto enviada', async () => {
  const foto = new File(['imagem'], 'foto.jpg', { type: 'image/jpeg' });
  const envio = { current: null };
  const enviados = [];
  const salvos = [];
  await assert.rejects(
    salvarAlunoComFoto(
      foto,
      envio,
      async () => {
        throw new Error('envio falhou');
      },
      async (id) => salvos.push(id)
    ),
    /envio falhou/
  );
  assert.deepEqual(salvos, []);
  const enviar = async (arquivo) => {
    enviados.push(arquivo);
    return 81;
  };
  await assert.rejects(
    salvarAlunoComFoto(foto, envio, enviar, async (id) => {
      salvos.push(id);
      throw new Error('cadastro falhou');
    }),
    /cadastro falhou/
  );
  await salvarAlunoComFoto(foto, envio, enviar, async (id) => salvos.push(id));
  assert.equal(enviados.length, 1);
  assert.deepEqual(salvos, [81, 81]);
  await salvarAlunoComFoto(undefined, envio, enviar, async (id) => salvos.push(id));
  await salvarAlunoComFoto(null, envio, enviar, async (id) => salvos.push(id));
  assert.deepEqual(salvos.slice(-2), [undefined, null]);
});

test('resposta inválida do envio não salva nem memoriza a foto', async () => {
  const foto = new File(['imagem'], 'foto.jpg', { type: 'image/jpeg' });
  const envio = { current: null };
  const salvos = [];
  for (const id of [null, undefined, 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(
      salvarAlunoComFoto(
        foto,
        envio,
        async () => id,
        async (valor) => salvos.push(valor)
      )
    );
    assert.equal(envio.current, null);
    assert.deepEqual(salvos, []);
  }
  await salvarAlunoComFoto(
    foto,
    envio,
    async () => 82,
    async (valor) => salvos.push(valor)
  );
  assert.deepEqual(salvos, [82]);
  assert.equal(envio.current.id, 82);
});

test('somente administração e recepção gerenciam alunos', () => {
  for (const role of ['OWNER', 'SUPPORT']) assert.equal(podeGerenciarAlunos(role), true);
  for (const role of ['TRAINER', 'USER', undefined]) assert.equal(podeGerenciarAlunos(role), false);
});

test('schema real exige os quatro campos e rejeita valores inválidos', () => {
  const valido = formularioAluno(paraPainel(aluno));
  assert.equal(AlunoSchema.safeParse(valido).success, true);
  assert.equal(AlunoSchema.safeParse({}).success, false);
  for (const campo of ['nome', 'email', 'telefone', 'dataNascimento']) {
    const resultado = AlunoSchema.safeParse({ ...valido, [campo]: '' });
    assert.equal(resultado.success, false);
    assert.ok(resultado.error.issues.some((issue) => issue.path[0] === campo));
  }
  for (const alteracao of [
    { email: 'invalido' },
    { dataNascimento: '2099-01-01' },
    { dataNascimento: '2001-02-29' },
    { maxReservas: -1 },
    { treinadorId: 'abc' },
  ])
    assert.equal(AlunoSchema.safeParse({ ...valido, ...alteracao }).success, false);
});

test('rejeita respostas inválidas antes de exibir ou enviar cadastro', () => {
  assert.equal(paginaAlunos({ items: [aluno], total: 1 }).items[0].Id, '23');
  assert.throws(() => paginaAlunos({ items: [aluno], total: '1' }));
  assert.throws(() => paginaAlunos({ items: [null], total: 1 }));
  for (const alteracao of [
    { id: 0 },
    { status: 'desconhecido' },
    { treinadorId: 0 },
    { endereco: { cidade: 42 } },
    { dataNascimento: '2001-02-29' },
    { maxReservas: -1 },
    { atualizadoEm: 'ontem' },
  ])
    assert.throws(() => paraPainel({ ...aluno, ...alteracao }));
  const form = formularioAluno(paraPainel(aluno));
  assert.throws(() => paraApi({ ...form, treinadorId: 'abc' }));
  assert.throws(() => paraApi({ ...form, maxReservas: -1 }));
  const semOpcionais = paraPainel({ ...aluno, endereco: undefined, treinadorId: undefined });
  const dados = paraApi(formularioAluno(semOpcionais));
  assert.equal('endereco' in dados, false);
  assert.equal('treinadorId' in dados, false);
});

test('transporte preserva erros relevantes da API', async () => {
  const original = globalThis.fetch;
  try {
    for (const status of [401, 403, 404, 409, 503]) {
      globalThis.fetch = async () =>
        new Response(JSON.stringify({ code: 'falha', message: 'Operação indisponível.' }), {
          status,
          headers: { 'Content-Type': 'application/json' },
        });
      await assert.rejects(
        request('/academias/8/alunos/23'),
        (erro) => erro instanceof ApiError && erro.status === status && erro.code === 'falha'
      );
    }
  } finally {
    globalThis.fetch = original;
  }
});
import { contagemAlunos, escopoContagemAlunos } from '../../src/features/alunos/alunos-dados.ts';

test('mantém a contagem ao trocar de página sem compartilhar outros filtros ou vínculos', () => {
  const consulta = (page, busca = '', status = '') => consultaAlunos(page, 10, busca, status);
  const escopo = (page, conta = 1, academia = 8, papel = 'OWNER', busca = '', status = '') =>
    escopoContagemAlunos(conta, academia, papel, consulta(page, busca, status));
  const primeira = contagemAlunos(escopo(0), 25, null);
  const segunda = contagemAlunos(escopo(1), undefined, primeira);
  assert.equal(segunda.total, 25);
  const terceira = contagemAlunos(escopo(2), undefined, segunda);
  assert.equal(terceira.total, 25);
  assert.equal(contagemAlunos(escopo(2), 25, terceira).total, 25);
  for (const outro of [
    escopo(0, 2),
    escopo(0, 1, 9),
    escopo(0, 1, 8, 'TRAINER'),
    escopo(0, 1, 8, 'OWNER', 'Ana'),
    escopo(0, 1, 8, 'OWNER', '', 'ACTIVE'),
    null,
  ]) {
    assert.equal(contagemAlunos(outro, undefined, terceira), null);
  }
  assert.equal(contagemAlunos(escopo(0), 0, terceira).total, 0);
});

test('ordena na API antes de paginar e inclui a ordem no cache', () => {
  const primeira = consultaAlunos(0, 10, ' Ana ', 'ACTIVE', 'CreatedAt', 'desc');
  const segunda = consultaAlunos(1, 10, ' Ana ', 'ACTIVE', 'CreatedAt', 'desc');
  const ascendente = consultaAlunos(1, 10, ' Ana ', 'ACTIVE', 'CreatedAt', 'asc');
  const escopo = (query) => escopoContagemAlunos(1, 8, 'OWNER', query);
  assert.equal(escopo(primeira), escopo(segunda));
  assert.notEqual(escopo(primeira), escopo(ascendente));
  assert.equal(new URLSearchParams(segunda).get('orderBy'), 'criadoEm');
  assert.equal(new URLSearchParams(segunda).get('direction'), 'desc');
  assert.equal(new URLSearchParams(consultaAlunos(0, 10, '', '')).get('orderBy'), 'nome');
  assert.throws(() => consultaAlunos(0, 10, '', '', 'actions'));
  assert.throws(() => consultaAlunos(0, 10, '', '', 'Nome', 'invalido'));
});

test('filtra as páginas por treinador sem reutilizar contagem de outro vínculo', () => {
  const query = (id) => consultaAlunos(0, 10, '', 'ACTIVE', 'Nome', 'asc', id);
  assert.equal(new URLSearchParams(query(1)).get('treinadorId'), '1');
  assert.notEqual(
    escopoContagemAlunos(1, 2, 'OWNER', query(1)),
    escopoContagemAlunos(1, 2, 'OWNER', query(2))
  );
  assert.throws(() => query(-1));
});

import { proporcaoIndicador } from '../../src/components/indicadores/proporcao.ts';

test('indicadores de alunos usam a página atual e suportam página vazia', () => {
  assert.equal(Math.round(proporcaoIndicador(2, 3)), 67);
  assert.equal(proporcaoIndicador(0, 3), 0);
  assert.equal(proporcaoIndicador(0, 0), 0);
});
