import { readFile, realpath, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { contratoPadrao, gerar } from './gerar.mjs';
import { tiposConferem } from './verificar.mjs';

// O destino precisa ser escolhido explicitamente para evitar gravar em outro projeto.
try {
  const [raizInformada, modo, ...extras] = process.argv.slice(2);
  if (!raizInformada || (modo && modo !== '--check') || extras.length) {
    throw new Error('Uso: node clientes/sincronizar.mjs <raiz-do-treinup-app> [--check]');
  }
  const raiz = await realpath(resolve(raizInformada));
  const pacote = JSON.parse(await readFile(join(raiz, 'package.json'), 'utf8'));
  if (pacote.name !== 'treinup-app' || !(await stat(join(raiz, '.git')))) {
    throw new Error('O destino deve ser a raiz do repositório treinup-app.');
  }
  const destino = join(raiz, 'types', 'treinopp-api.d.ts');
  if (!(await stat(destino)).isFile() || await realpath(destino) !== destino) {
    throw new Error('O arquivo de tipos deve existir dentro do app.');
  }
  if (modo === '--check') {
    if (!(await tiposConferem(contratoPadrao, destino))) {
      throw new Error('Tipos do app desatualizados. Execute node clientes/sincronizar.mjs <raiz-do-treinup-app> em backend/.');
    }
  } else {
    await gerar(contratoPadrao, destino);
  }
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
}
