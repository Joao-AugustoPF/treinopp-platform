import { createRequire } from 'node:module';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const familias = ['solar', 'eva', 'carbon', 'mingcute', 'svg-spinners'];
const saida = 'src/components/iconify/icones.json';
const nomes = new Set();

function lerPasta(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, item.name);
    if (item.isDirectory()) lerPasta(file);
    else if (/\.tsx?$/.test(item.name)) {
      const fonte = readFileSync(file, 'utf8');
      for (const [, grupo, icone] of fonte.matchAll(
        /['"\x60]([a-z]+(?:-[a-z]+)*):([a-z0-9-]+)['"\x60]/g
      )) {
        if (familias.includes(grupo)) nomes.add(grupo + ':' + icone);
      }
    }
  }
}

lerPasta('src');
const dados = {};
for (const nome of [...nomes].sort()) {
  const [grupo, icone] = nome.split(':');
  const colecao = require('@iconify-json/' + grupo + '/icons.json');
  const desenho = colecao.icons[icone];
  if (!desenho) throw new Error('Ícone não encontrado em ' + nome);
  dados[nome] = { width: colecao.width, height: colecao.height, ...desenho };
}

const json = JSON.stringify(dados, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (readFileSync(saida, 'utf8').replaceAll('\r\n', '\n') !== json) {
    throw new Error('Catálogo de ícones desatualizado. Rode yarn icones.');
  }
} else {
  writeFileSync(saida, json);
}
console.log(nomes.size + ' ícones locais conferidos.');
