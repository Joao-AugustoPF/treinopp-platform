import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

const ids = ['001', '002', '003'];
const lote = '.agents/lotes/001-teste';
const pasta = (id) => `.agents/tarefas/${id}-teste`;
const tarefas = ids.map((id) => ({ id: id + '-teste', escopo: [`backend/${id}/`] }));

function projeto(t) {
  const temp = realpathSync(tmpdir());
  const cwd = mkdtempSync(join(temp, 'treinopp-fluxo-'));
  t.after(() => {
    const alvo = realpathSync(cwd);
    assert.equal(dirname(alvo), temp);
    assert.match(basename(alvo), /^treinopp-fluxo-[a-zA-Z0-9]{6}$/);
    rmSync(alvo, { recursive: true, force: true });
  });

  const opcoes = { cwd, encoding: 'utf8', stdio: 'pipe' };
  const git = (...args) => execFileSync('git', args, opcoes);
  const rodar = (...args) =>
    execFileSync(process.execPath, ['.agents/fluxo.mjs', ...args], opcoes).trim();
  const conferir = async (id) => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ['.agents/fluxo.mjs', 'conferir', id],
      { cwd }
    );
    return stdout.trim().split('\n')[0];
  };
  const escrever = (nome, dados) => {
    mkdirSync(dirname(join(cwd, nome)), { recursive: true });
    writeFileSync(join(cwd, nome), dados);
  };
  const alterar = (id, conteudo) => escrever(`backend/${id}/codigo.txt`, conteudo);
  const registrar = (nome, titulo, versao, corpo = 'Evidência local') =>
    escrever(nome + '.md', `# ${titulo}\n${versao}\n${corpo}\n`);
  const aprovar = (id, rodada = '01') => {
    const versao = rodar('conferir', id).split('\n')[0];
    registrar(`${pasta(id)}/${rodada}-entrega`, 'ENTREGA', versao);
    registrar(`${pasta(id)}/${rodada}-revisao`, 'APROVADA', versao);
  };
  const plano = (itens) => escrever(lote + '/plano.json', JSON.stringify({ tarefas: itens }));
  escrever('.agents/ATIVA', '001-teste\n');
  for (const nome of ['fluxo.mjs', 'escopos.mjs']) {
    copyFileSync(new URL('./' + nome, import.meta.url), join(cwd, '.agents', nome));
  }
  plano(tarefas);
  escrever(lote + '/integracao.md', '# Verificações');
  for (const id of ids) escrever(pasta(id) + '/tarefa.md', '# Teste ' + id);
  escrever('painel.txt', 'original');
  git('init', '-q');
  git('add', '--', 'painel.txt');
  git(
    '-c',
    'user.name=Teste',
    '-c',
    'user.email=teste@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'base'
  );
  const excluir = (nome) => unlinkSync(join(cwd, nome));
  return { git, rodar, escrever, excluir, alterar, conferir, registrar, aprovar, plano };
}

const tiposNext = (modo, fim) =>
  [
    '/// <reference types="next" />',
    '/// <reference types="next/image-types/global" />',
    `import "./.next/${modo}types/routes.d.ts";`,
    `import "./.next/${modo}types/root-params.d.ts";`,
    '',
    '// NOTE: This file should not be edited',
    '// see https://nextjs.org/docs/app/api-reference/config/typescript for more information.',
    '',
  ].join(fim);

test('next dev e typegen preservam a revisão com tipos rastreados ou já alterados', (t) => {
  for (const limpo of [true, false]) {
    const { git, rodar, escrever, excluir } = projeto(t);
    const nome = 'next-env.d.ts';
    const fim = limpo ? '\n' : '\r\n';
    const build = tiposNext('', fim);
    const dev = tiposNext('dev/', fim);
    escrever(nome, limpo ? build : 'versão anterior');
    git('add', '--', nome);
    git(
      '-c',
      'user.name=Teste',
      '-c',
      'user.email=teste@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'tipos'
    );
    escrever(nome, build);
    rodar('iniciar');
    for (const conteudo of [dev, build]) {
      escrever(nome, conteudo);
      assert.match(rodar(), /EM ANDAMENTO/);
    }
    for (const conteudo of [
      dev + '// manual',
      dev.replace('routes.d.ts', 'outro.d.ts'),
      dev.replace('dev/types/routes', 'types/routes'),
    ]) {
      escrever(nome, conteudo);
      assert.match(rodar(), /Fora do escopo do lote: next-env\.d\.ts/);
    }
    excluir(nome);
    assert.match(rodar(), /Fora do escopo do lote: next-env\.d\.ts/);
    if (limpo) {
      escrever(nome, dev + '// preparado no índice');
      git('add', '--', nome);
      escrever(nome, build);
      assert.match(rodar(), /Fora do escopo do lote: next-env\.d\.ts/);
      git('add', '--', nome);
    }
    escrever(nome, build);
    escrever('AGENTS.md', 'edição fora da tarefa');
    assert.match(rodar(), /Fora do escopo do lote: AGENTS\.md/);
  }
});

test('planejar não inicia trabalho e a base comum é preservada durante três entregas', async (t) => {
  const { rodar, alterar, escrever, conferir, registrar } = projeto(t);
  assert.match(rodar(), /PLANEJADO[\s\S]*Luna 3/);
  assert.throws(() => rodar('conferir', '001'), /Primeiro rode/);
  escrever('anterior.txt', 'preservar');
  rodar('iniciar');
  for (const id of ids) {
    assert.match(rodar('pedido', id), new RegExp('Luna, .*' + id + '-teste/01-entrega'));
    alterar(id, 'v1');
  }
  rodar('iniciar');
  const versoes = await Promise.all(ids.map(conferir));
  assert.equal(new Set(versoes).size, 3);
  ids.forEach((id, i) => registrar(pasta(id) + '/01-entrega', 'ENTREGA', versoes[i]));
  assert.equal(rodar().match(/CODEX/g).length, 3);
  alterar('003', 'v2');
  assert.equal(await conferir('001'), versoes[0]);
  assert.equal(await conferir('002'), versoes[1]);
  assert.notEqual(await conferir('003'), versoes[2]);
  assert.match(rodar('pedido', '003'), /Luna, .*02-entrega/);
  assert.match(rodar('pedido', '001'), /Codex, .*01-revisao/);
  assert.deepEqual(rodar('conferir', '001').split('\n').slice(1), ['backend/001/codigo.txt']);
  escrever('anterior.txt', 'alterado');
  assert.match(rodar(), /Fora do escopo do lote: anterior.txt/);
});

test('correção individual, devolução de integração a dois responsáveis e invalidação seletiva', (t) => {
  const { rodar, alterar, registrar, aprovar } = projeto(t);
  rodar('iniciar');
  for (const id of ids) alterar(id, 'v1');
  aprovar('001');
  aprovar('002');
  const versao = rodar('conferir', '003').split('\n')[0];
  registrar(pasta('003') + '/01-entrega', 'ENTREGA', versao);
  registrar(pasta('003') + '/01-revisao', 'CORRIGIR', versao);
  assert.throws(() => rodar('integrar'), /Faltam aprovações: 003/);
  assert.match(rodar('pedido', '003'), /01-revisao.md.*02-entrega/);
  alterar('003', 'v2');
  aprovar('003', '02');
  const primeira = rodar('integrar').split('\n')[0];
  registrar(
    lote + '/01-integracao',
    'CORRIGIR',
    primeira,
    'Reabrir 001 003\nI01 · contrato incompatível'
  );
  assert.match(rodar('pedido', '001'), /01-integracao.md.*02-entrega/);
  assert.match(rodar('pedido', '003'), /01-integracao.md.*03-entrega/);
  assert.throws(() => rodar('integrar'), /Faltam aprovações: 001, 003/);
  alterar('001', 'v2');
  aprovar('001', '02');
  assert.throws(() => rodar('integrar'), /Faltam aprovações: 003/);
  alterar('003', 'v3');
  aprovar('003', '03');
  const segunda = rodar('integrar').split('\n')[0];
  assert.notEqual(primeira, segunda);
  registrar(lote + '/02-integracao', 'INTEGRADA', segunda);
  assert.match(rodar(), /· INTEGRADA/);
  alterar('002', 'após aprovação');
  assert.throws(() => rodar('integrar'), /Faltam aprovações: 002/);
  assert.equal(rodar().match(/APROVADA/g).length, 2);
});

test('arquivos de painel alterados no índice bloqueiam a integração sem apagar edições anteriores', (t) => {
  const { git, rodar, escrever, alterar, aprovar } = projeto(t);
  escrever('pendente.txt', 'original');
  rodar('iniciar');
  for (const id of ids) {
    alterar(id, 'v1');
    aprovar(id);
  }
  escrever('painel.txt', 'alterado');
  git('add', '--', 'painel.txt');
  assert.match(rodar(), /BLOQUEADA/);
  assert.throws(() => rodar('integrar'), /Fora do escopo do lote: painel.txt/);
  escrever('painel.txt', 'original');
  assert.throws(() => rodar('integrar'), /Fora do escopo do lote: painel.txt/);
  git('add', '--', 'painel.txt');
  assert.match(rodar('integrar'), /01-integracao.md/);
});

test('plano da fundação distribui os arquivos reais e trata um prefixo parecido como externo', (t) => {
  const { rodar, escrever } = projeto(t);
  const raiz = 'lotes/001-fundacao';
  const copiar = (nome) =>
    escrever('.agents/' + nome, readFileSync(new URL('./' + nome, import.meta.url)));
  escrever('.agents/ATIVA', '001-fundacao');
  copiar(raiz + '/plano.json');
  copiar(raiz + '/integracao.md');
  for (const id of ['001-saude-api', '002-postgres', '003-openapi'])
    copiar('tarefas/' + id + '/tarefa.md');
  rodar('iniciar');
  const caminhos = ['backend/go.mod', 'backend/db/migrations/001.sql', 'backend/api/openapi.yaml'];
  for (const caminho of caminhos) escrever(caminho, 'fixture');
  for (const [i, id] of ids.entries()) {
    assert.deepEqual(rodar('conferir', id).split('\n').slice(1), [caminhos[i]]);
  }
  escrever('backend/api-old/openapi.yaml', 'fora');
  assert.match(rodar(), /BLOQUEADA/);
});

test('parecer conjunto não pode apontar para uma versão sem aprovação correspondente', (t) => {
  const { rodar, alterar, aprovar, registrar } = projeto(t);
  rodar('iniciar');
  for (const id of ids) {
    alterar(id, 'v1');
    aprovar(id);
  }
  const versao = rodar('integrar').split('\n')[0];
  registrar(lote + '/01-integracao', 'CORRIGIR', versao, 'Reabrir 004\nErro');
  assert.throws(() => rodar(), /responsáveis/);
  registrar(
    lote + '/01-integracao',
    'INTEGRADA',
    versao.replace(/\/[a-f0-9]{16}/, '/0000000000000000')
  );
  assert.throws(() => rodar(), /diverge do parecer/);
});

test('rejeita caminhos sobrepostos, ambíguos, tarefas repetidas ou mais de três agentes', (t) => {
  const { rodar, plano } = projeto(t);
  plano([tarefas[0], { id: '002-teste', escopo: ['BACKEND/001/arquivo'] }]);
  assert.throws(() => rodar('iniciar'), /sobrepostos/);
  for (const caminho of ['../src/', '/raiz', 'C:\\src', '.git/', '.agents/', 'backend/*']) {
    plano([{ id: '001-teste', escopo: [caminho] }]);
    assert.throws(() => rodar(), /inválido/);
  }
  plano([tarefas[0], tarefas[0]]);
  assert.throws(() => rodar(), /Código repetido/);
  plano([...tarefas, tarefas[0]]);
  assert.throws(() => rodar(), /três tarefas/);
});

test('não aceita parecer de outra versão, ficha alterada ou código de outra tarefa', (t) => {
  const { rodar, escrever, alterar, registrar } = projeto(t);
  rodar('iniciar');
  assert.throws(() => rodar('pedido', '004'), /inativa/);
  alterar('001', 'v1');
  const versao = rodar('conferir', '001').split('\n')[0];
  registrar(pasta('001') + '/01-entrega', 'ENTREGA', versao);
  registrar(pasta('001') + '/01-revisao', 'APROVADA', 'Versão 0000000000000000');
  assert.throws(() => rodar(), /não corresponde/);
  registrar(pasta('001') + '/01-revisao', 'OK', versao);
  assert.throws(() => rodar(), /Registro incompleto/);
  escrever(pasta('002') + '/tarefa.md', 'critério enfraquecido');
  assert.throws(() => rodar('conferir', '002'), /Critérios modificados/);
});
