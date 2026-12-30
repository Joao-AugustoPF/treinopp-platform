import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function arquivos(pasta) {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((entry) => {
    const arquivo = join(pasta, entry.name);
    return entry.isDirectory() ? arquivos(arquivo) : [arquivo];
  });
}

test('o painel instala e executa sem o SDK e sem configuração de legado', () => {
  const fontes = arquivos('src').filter((nome) => /\.[jt]sx?$/.test(nome));
  for (const nome of ['package.json', 'yarn.lock', 'next.config.mjs', ...fontes]) {
    assert.doesNotMatch(readFileSync(nome, 'utf8'), /appwrite/i, nome);
  }
  assert.equal(existsSync('appwrite.json'), false);
});

test('só o login e as pontes autorizadas são rotas de servidor do painel', () => {
  const rotas = arquivos('src/app/api').filter((nome) => /route\.[jt]s$/.test(nome));
  const familias = new Set(rotas.map((nome) => nome.replaceAll('\\', '/').split('/')[3]));
  assert.deepEqual([...familias].sort(), ['auth', 'mercadopago', 'midia', 'v1']);
  for (const rota of rotas) {
    assert.doesNotMatch(readFileSync(rota, 'utf8'), /\b(?:database_url|pg|prisma|sequelize)\b/i);
  }
});
