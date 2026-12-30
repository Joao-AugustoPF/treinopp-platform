import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const backend = fileURLToPath(new URL('../', import.meta.url));
const raiz = fileURLToPath(new URL('../../', import.meta.url));

export function executarEtapas(etapas, diretorio = backend) {
  for (const [programa, argumentos, cwd = diretorio, semSaida = false] of etapas) {
    console.log('> ' + [programa, ...argumentos].join(' '));
    // O npm no Windows é um arquivo .cmd. Os argumentos são constantes deste roteiro.
    const windowsNpm = process.platform === 'win32' && programa === 'npm';
    const resultado = spawnSync(
      windowsNpm ? 'cmd.exe' : programa,
      windowsNpm ? ['/d', '/c', 'npm', ...argumentos] : argumentos,
      { cwd, encoding: 'utf8', stdio: semSaida ? 'pipe' : 'inherit' }
    );
    if (resultado.error) throw resultado.error;
    if (resultado.status !== 0) {
      if (semSaida) process.stderr.write(resultado.stderr || '');
      throw new Error(programa + ' falhou com código ' + resultado.status);
    }
    if (semSaida && resultado.stdout.trim()) {
      throw new Error('Arquivos Go sem formatação:\n' + resultado.stdout);
    }
  }
}

export function etapasPara(modo) {
  const npm = (pacote) => ['npm', ['--prefix', pacote, 'ci', '--ignore-scripts']];
  if (modo === 'postgres') return [npm('api'), [process.execPath, ['qa/testar.mjs']]];
  if (modo !== 'rapido') throw new Error('Use rapido ou postgres');
  return [
    npm('api'),
    npm('clientes'),
    npm('ci'),
    [process.execPath, ['api/gerar.mjs', '--check']],
    [process.execPath, ['--test', 'dev/ambiente.test.mjs']],
    ['gofmt', ['-l', 'cmd', 'internal'], backend, true],
    ['go', ['mod', 'verify']],
    ['go', ['mod', 'tidy', '-diff']],
    ['go', ['vet', './...']],
    ['go', ['test', '-count=1', './...']],
    ['go', ['build', './...']],
    [process.execPath, ['--test', 'api/verificar.test.mjs', 'api/contrato.test.mjs']],
    ['npm', ['--prefix', 'clientes', 'test']],
    [process.execPath, ['--test', 'ci/configuracao.test.mjs']],
    [process.execPath, ['--test', '.agents/fluxo.test.mjs'], raiz],
  ];
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    executarEtapas(etapasPara(process.argv[2]));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
