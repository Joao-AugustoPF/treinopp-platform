import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { parseDocument } from 'yaml';
import { etapasPara } from './verificar.mjs';

test('a saúde do PostgreSQL de QA verifica o servidor definitivo por TCP local', () => {
  const documento = parseDocument(readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8'));
  assert.deepEqual(documento.errors, []);
  const sonda = documento.toJS().services.db.healthcheck.test;
  assert.equal(sonda[0], 'CMD-SHELL');
  assert.match(sonda[1], /\bpg_isready\s+.*-h\s+127\.0\.0\.1(?:\s|$)/);
});

test('workflow tem permissões mínimas e versões fixadas', () => {
  const documento = parseDocument(readFileSync(new URL('../../.github/workflows/treinopp-api.yml', import.meta.url), 'utf8'));
  assert.deepEqual(documento.errors, []);
  const workflow = documento.toJS();
  assert.deepEqual(Object.keys(workflow.on).sort(), ['pull_request', 'workflow_dispatch']);
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ['postgres', 'rapido']);
  for (const [nome, job] of Object.entries(workflow.jobs)) {
    assert.equal(job['runs-on'], 'ubuntu-24.04');
    assert.equal(job.permissions, undefined);
    for (const etapa of job.steps) {
      if (etapa.uses) assert.match(etapa.uses, /^actions\/[\w-]+@[a-f0-9]{40}$/);
      if (etapa.uses?.startsWith('actions/checkout@')) assert.equal(etapa.with['persist-credentials'], false);
    }
    assert.deepEqual(job.steps.at(-1), { run: 'node ci/verificar.mjs ' + nome, 'working-directory': 'backend' });
  }
});

test('roteiros referenciam os pacotes e arquivos existentes', () => {
  const backend = new URL('../', import.meta.url);
  for (const pacote of ['api', 'clientes', 'ci']) {
    assert.ok(existsSync(new URL(pacote + '/package-lock.json', backend)));
  }
  const rapido = etapasPara('rapido');
  assert.ok(rapido.some(([programa, args]) => programa === 'npm' && args.join(' ') === '--prefix clientes test'));
  for (const [, args] of rapido) {
    for (const arquivo of args.filter((arg) => arg.endsWith('.mjs'))) {
      const base = arquivo.startsWith('.agents/') ? new URL('../../', import.meta.url) : backend;
      assert.ok(existsSync(new URL(arquivo, base)), arquivo);
    }
  }
  assert.equal(etapasPara('postgres').at(-1)[1][0], 'qa/testar.mjs');
  assert.ok(existsSync(new URL('qa/testar.mjs', backend)));
  assert.throws(() => etapasPara('desconhecido'));
});

test('uma falha interrompe o roteiro em uma cópia temporária', (t) => {
  const temporario = realpathSync(tmpdir());
  const pasta = mkdtempSync(join(temporario, 'treinopp-ci-'));
  t.after(() => {
    const alvo = realpathSync(pasta);
    assert.equal(dirname(alvo), temporario);
    assert.match(basename(alvo), /^treinopp-ci-[a-zA-Z0-9]{6}$/);
    rmSync(alvo, { recursive: true, force: true });
  });
  copyFileSync(new URL('./verificar.mjs', import.meta.url), join(pasta, 'verificar.mjs'));
  writeFileSync(join(pasta, 'ensaio.mjs'), `
    import { executarEtapas } from './verificar.mjs';
    executarEtapas([
      [process.execPath, ['-e', 'process.exit(7)']],
      [process.execPath, ['-e', "require('node:fs').writeFileSync('executou', '')"]]
    ], process.cwd());
  `);
  const resultado = spawnSync(process.execPath, ['ensaio.mjs'], { cwd: pasta, encoding: 'utf8' });
  assert.notEqual(resultado.status, 0);
  assert.match(resultado.stderr, /falhou com código 7/);
  assert.equal(existsSync(join(pasta, 'executou')), false);
});
