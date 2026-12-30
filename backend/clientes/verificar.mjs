import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gerar, contratoPadrao, tiposPadrao } from './gerar.mjs';

export async function tiposConferem(contrato, tipos) {
  const diretorio = await mkdtemp(join(tmpdir(), 'treinopp-tipos-'));
  try {
    const destino = join(diretorio, 'api.d.ts');
    await gerar(contrato, destino);
    const [gerado, atual] = await Promise.all([
      readFile(destino, 'utf8'), readFile(tipos, 'utf8')
    ]);
    return gerado.replace(/\r\n/g, '\n') === atual.replace(/\r\n/g, '\n');
  } finally {
    await rm(diretorio, { recursive: true, force: true });
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const contrato = resolve(process.argv[2] ?? contratoPadrao);
  const tipos = resolve(process.argv[3] ?? tiposPadrao);
  if (!(await tiposConferem(contrato, tipos))) {
    console.error('Tipos desatualizados. Para o painel, execute npm --prefix clientes run gerar em backend/. ' +
      'Para o app, execute node clientes/sincronizar.mjs <raiz-do-treinup-app> em backend/.');
    process.exitCode = 1;
  }
}
