import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const partes = new URL('./partes/', import.meta.url);
const destino = new URL('./openapi.yaml', import.meta.url);
const ler = (arquivo) => JSON.parse(readFileSync(new URL(arquivo, partes), 'utf8'));

function incluir(destino, dados, arquivo) {
  for (const [chave, valor] of Object.entries(dados)) {
    if (Object.hasOwn(destino, chave)) throw new Error(arquivo + ' repete a definição de ' + chave);
    destino[chave] = valor;
  }
}

export function contrato() {
  const documento = ler('comum.json');
  const nomes = readdirSync(partes).filter(
    (nome) => nome.endsWith('.json') && nome !== 'comum.json'
  );
  for (const arquivo of nomes.sort()) {
    const { paths, components } = ler(arquivo);
    incluir(documento.paths, paths, arquivo);
    for (const [tipo, dados] of Object.entries(components)) {
      incluir((documento.components[tipo] ??= {}), dados, arquivo);
    }
  }
  return documento;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const saida = JSON.stringify(contrato(), null, 2) + '\n';
  if (process.argv[2] === '--check') {
    if (readFileSync(destino, 'utf8').replaceAll('\r\n', '\n') !== saida) {
      throw new Error(
        'Contrato desatualizado. Execute node api/gerar.mjs e npm --prefix clientes run gerar em backend/.'
      );
    }
  } else {
    writeFileSync(destino, saida);
  }
}
