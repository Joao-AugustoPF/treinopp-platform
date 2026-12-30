import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { createInterface } from 'node:readline';
import { spawn } from 'node:child_process';
import { prepararRotas } from './preparar-rotas.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const vars = new URL('./.local/painel.env', import.meta.url);
const local = existsSync(vars) ? parseEnv(readFileSync(vars, 'utf8')) : {};
const env = { ...local, ...process.env };
if (!env.TREINOPP_SESSION_KEY && !existsSync(new URL('../../.env.local', import.meta.url))) {
  console.error(
    'A configuração do painel está ausente. Execute node backend/dev/ambiente.mjs up ou configure .env.local.'
  );
  process.exit(1);
}
const args = process.argv.slice(2);
const producao = args[0] === '--preview';
if (producao) args.shift();
const porta = 8082;
const preparar = !producao && env.TREINOPP_PREPARAR_ROTAS !== '0';
const servidor = spawn(
  process.execPath,
  [
    'node_modules/next/dist/bin/next',
    producao ? 'start' : 'dev',
    '-H',
    '127.0.0.1',
    '-p',
    String(porta),
    ...args,
  ],
  {
    cwd: root,
    stdio: ['inherit', preparar ? 'pipe' : 'inherit', 'inherit'],
    env,
    windowsHide: true,
  }
);

const ciclo = new AbortController();
if (preparar) {
  servidor.stdout.pipe(process.stdout, { end: false });
  // O sinal de prontidão do Next evita consultas quando a porta já está em uso.
  const linhas = createInterface({ input: servidor.stdout });
  const pronto = (linha) => {
    if (!linha.includes('Ready in')) return;
    linhas.off('line', pronto);
    prepararRotas(porta, ciclo.signal).then((falhas) => {
      if (ciclo.signal.aborted) return;
      if (falhas.length) console.warn('Compilação no primeiro acesso para', falhas.join(', '));
      else console.log('Planos, Financeiro e Aulas preparados.');
    });
  };
  linhas.on('line', pronto);
}
servidor.once('close', (codigo) => {
  ciclo.abort();
  process.exitCode = codigo ?? 1;
});
servidor.once('error', (erro) => {
  console.error('Falha ao iniciar o painel.', erro.message);
  process.exitCode = 1;
});
