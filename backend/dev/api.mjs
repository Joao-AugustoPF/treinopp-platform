import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const local = new URL('./.local/api.env', import.meta.url);
const config = parseEnv(readFileSync(local, 'utf8'));
const banco = new URL(config.DATABASE_URL);
if (
  banco.host !== '127.0.0.1:18983' ||
  banco.pathname !== '/treinopp' ||
  config.OIDC_ISSUER !== 'http://127.0.0.1:18981/realms/treinopp' ||
  config.PORT !== '18980'
) {
  throw new Error('Configuração de desenvolvimento inesperada. Execute node dev/ambiente.mjs up.');
}
const servico = process.argv[2] ?? 'api';
if (servico === 'liberacao') {
  const child = spawnSync('go', ['run', './cmd/liberacao', ...process.argv.slice(3)], {
    cwd, env: { ...process.env, DATABASE_URL: config.DATABASE_URL }, stdio: 'inherit', windowsHide: true,
  });
  if (child.error) throw child.error;
  process.exit(child.status ?? 1);
}
if (!['api', 'mensagens'].includes(servico)) throw new Error('Informe api, mensagens ou liberacao.');
const env = {
  ...process.env, ...config, OIDC_PUBLIC_KEY_FILE: '',
  PORT: servico === 'api' ? config.PORT : '18985',
  MENSAGENS_ORIGEM: 'http://127.0.0.1:18985',
};
// Os processos usam a mesma instância local de PostgreSQL e credenciais distintas dos provedores.
for (const chave of Object.keys(env)) {
  if (servico === 'api' ? /^(WA_|EVOLUTION_)/.test(chave) : /^(NFSE_|MP_)/.test(chave)) delete env[chave];
}
const comandos = servico === 'api'
  ? [['run', './cmd/migrate', 'up'], ['run', './cmd/api']]
  : [['run', './cmd/mensagens']];
// Chaves distintas para os cofres de desenvolvimento. Só a de IA é compartilhada com a mensageria.
function chaveLocal(nome) {
  const pasta = join(process.env.LOCALAPPDATA || homedir(), '.treinopp');
  const arquivo = join(pasta, nome);
  mkdirSync(pasta, { recursive: true, mode: 0o700 });
  try {
    writeFileSync(arquivo, randomBytes(32).toString('base64'), { flag: 'wx', mode: 0o600 });
  } catch (erro) {
    if (erro.code !== 'EEXIST') throw erro;
  }
  const chave = readFileSync(arquivo, 'utf8').trim();
  if (!chave) throw new Error('Chave local indisponível.');
  return chave;
}
if (servico === 'api' && !env.NFSE_CHAVE) env.NFSE_CHAVE = chaveLocal('nfse-dev.key');
env.IA_CHAVE ||= chaveLocal('ia-dev.key');
// No ambiente local a decisão de ativar as sugestões fica com a academia.
if (!env.IA_RESPOSTAS_PILOTO && !env.IA_RESPOSTAS_PERCENTUAL) {
  env.IA_RESPOSTAS_PERCENTUAL = '100';
}
for (const args of comandos) {
  const child = spawnSync('go', args, { cwd, env, stdio: 'inherit', windowsHide: true });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
