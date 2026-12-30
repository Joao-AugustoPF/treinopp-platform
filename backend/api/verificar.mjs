import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const ajv = new Ajv2020({ allErrors: true });

export function validarSchema(valor, schema) {
  const validar = ajv.compile(schema);
  if (!validar(valor)) {
    throw new Error('Resposta incompatível: ' + ajv.errorsText(validar.errors));
  }
}

export async function verificarContrato(endereco) {
  const base = new URL(endereco);
  if (
    base.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) ||
    base.username || base.password || base.pathname !== '/' || base.search || base.hash
  ) {
    throw new Error('Informe uma URL HTTP de loopback sem caminho ou credenciais');
  }

  const contrato = JSON.parse(await readFile(new URL('./openapi.yaml', import.meta.url), 'utf8'));
  const sucesso = contrato.paths['/healthz'].get.responses['200'];
  const opcoes = () => ({ signal: AbortSignal.timeout(5000), redirect: 'error' });

  const resposta = await fetch(new URL('/healthz', base), opcoes());
  if (resposta.status !== 200) {
    throw new Error('GET /healthz: esperado 200, recebido ' + resposta.status);
  }
  const tipo = resposta.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (tipo !== 'application/json') throw new Error('GET /healthz: Content-Type inválido');
  validarSchema(await resposta.json(), sucesso.content['application/json'].schema);

  const metodo = await fetch(new URL('/healthz', base), { ...opcoes(), method: 'POST' });
  if (metodo.status !== 405) {
    throw new Error('POST /healthz: esperado 405, recebido ' + metodo.status);
  }
  if (!metodo.headers.get('allow')?.split(',').some(item => item.trim() === 'GET')) {
    throw new Error('POST /healthz: Allow deve incluir GET');
  }

  const desconhecida = await fetch(new URL('/__rota_inexistente__', base), opcoes());
  if (desconhecida.status !== 404) {
    throw new Error('Rota desconhecida: esperado 404, recebido ' + desconhecida.status);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await verificarContrato(process.argv[2] ?? 'http://127.0.0.1:8080');
    console.log('Contrato HTTP verificado.');
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
