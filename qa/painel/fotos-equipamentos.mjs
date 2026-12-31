// Executar fora do navegador isolado com node --experimental-transform-types qa/painel/fotos-equipamentos.mjs <arquivo>.
// O arquivo temporário em TREINOPP_FOTOS_QA permite repetir a verificação no ensaio sem abrir a rede do Docker.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';

import { fotosEquipamentos } from '../../src/features/treinos/visual/fotos-equipamentos.ts';

const destino = process.argv[2];
assert.ok(destino, 'Informe o arquivo temporário das miniaturas.');
const amostras = {};
const fila = [...fotosEquipamentos];
let bytes = 0;
async function verificar() {
  while (fila.length) {
    const [modelo, { foto }] = fila.shift();
    const url = new URL(foto);
    assert.ok(['https://cdn.shopify.com', 'https://images.unsplash.com'].includes(url.origin));
    const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
    assert.equal(r.status, 200, modelo + ' HTTP ' + r.status);
    assert.equal(r.headers.get('access-control-allow-origin'), '*', modelo);
    const tipo = r.headers.get('content-type')?.split(';')[0];
    assert.match(tipo, /^image\/(?:jpeg|png|webp|avif)$/, modelo);
    const fotoRecebida = Buffer.from(await r.arrayBuffer());
    assert.ok(fotoRecebida.length < 1024 * 1024, modelo);
    bytes += fotoRecebida.length;
    amostras[foto] = { tipo, corpo: fotoRecebida.toString('base64') };
  }
}
await Promise.all([verificar(), verificar(), verificar()]);
assert.equal(Object.keys(amostras).length, fotosEquipamentos.size);
await writeFile(destino, JSON.stringify(amostras), { flag: 'wx' });
console.log(fotosEquipamentos.size, 'fotos disponíveis em', Math.ceil(bytes / 1024), 'KiB.');
