import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));

test('a política ignora dados locais e preserva fontes e contratos', () => {
  const directory = mkdtempSync(join(tmpdir(), 'treinopp-git-'));
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GIT_'))),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(directory, 'config-inexistente'),
  };
  const git = (args, options = {}) => spawnSync('git', ['-c', 'core.excludesFile=', ...args], {
    cwd: directory, env, encoding: 'utf8', ...options,
  });
  try {
    execFileSync('git', ['init', '--quiet'], { cwd: directory, env });
    for (const file of ['.gitignore', '.gitattributes']) {
      copyFileSync(join(root, file), join(directory, file));
    }
    const ignored = [
      '.env', '.env.production', '.envrc', '.env-local', 'backend/.env.local', 'chave.key', 'certificado.pfx',
      'dados.sqlite', 'backup.dump', 'node_modules/pacote/index.js',
      '.next/cache/item', 'backend/dev/logs/privado.json', 'backend/qa/navegador/dist/index.html', 'next-env.d.ts', '.agents/lotes/033-estabilizacao/base.json',
    ];
    const preserved = [
      '.env.example', 'backend/.env.production.example', 'backend/api/openapi.yaml',
      'backend/db/migrations/012_movekit.up.sql', 'backend/clientes/api.d.ts',
      'qa/git.test.mjs', 'qa/fixtures/dados.json',
      'src/components/iconify/icones.json', 'package-lock.json', 'yarn.lock',
    ];
    for (const path of ignored) {
      const result = git(['check-ignore', '--no-index', '--', path]);
      assert.equal(result.status, 0, path + ': ' + result.stderr);
    }
    for (const path of preserved) {
      const result = git(['check-ignore', '--no-index', '--', path]);
      assert.equal(result.status, 1, path + ': ' + result.stderr);
    }
    const attributes = git(['check-attr', 'eol', '--', 'backend/clientes/api.d.ts']);
    assert.equal(attributes.status, 0);
    assert.match(attributes.stdout, /: eol: lf\s*$/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('checkout com autocrlf preserva os manifestos Go em LF', () => {
  const directory = mkdtempSync(join(tmpdir(), 'treinopp-checkout-'));
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GIT_'))),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(directory, 'config-inexistente'),
  };
  const git = (...args) => execFileSync('git', ['-c', 'core.autocrlf=true', ...args], {
    cwd: directory, env, stdio: 'pipe',
  });
  try {
    git('init', '--quiet');
    copyFileSync(join(root, '.gitattributes'), join(directory, '.gitattributes'));
    const manifests = { 'go.mod': 'module exemplo\n', 'go.sum': 'soma de teste\n', 'controle.txt': 'controle\n' };
    for (const [path, content] of Object.entries(manifests)) writeFileSync(join(directory, path), content);
    git('add', '--', '.gitattributes', ...Object.keys(manifests));
    const exported = join(directory, 'exportado');
    git('checkout-index', '--all', '--prefix=' + exported.split(sep).join('/') + '/');
    for (const path of ['go.mod', 'go.sum']) {
      assert.equal(readFileSync(join(exported, path), 'utf8'), manifests[path], path);
    }
    assert.equal(readFileSync(join(exported, 'controle.txt'), 'utf8'), 'controle\r\n');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
