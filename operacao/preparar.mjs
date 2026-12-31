import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function host(value) {
  if (
    !value ||
    value.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(value) ||
    /\.(local|localhost|invalid|test)$/.test(value)
  ) {
    throw Error('Informe os nomes DNS públicos em minúsculas, sem protocolo nem caminho.');
  }
  return value;
}

export function dominios(env) {
  const PAINEL_HOST = host(env.PAINEL_HOST);
  const LOGIN_HOST = host(env.LOGIN_HOST);
  const API_HOST = host(env.API_HOST);
  if (new Set([PAINEL_HOST, LOGIN_HOST, API_HOST]).size !== 3) {
    throw Error('Use domínios distintos para painel, login e API.');
  }
  return { PAINEL_HOST, LOGIN_HOST, API_HOST };
}

export function modoCadastro(env) {
  const modo = env.TREINOPP_CADASTRO ?? 'aberto';
  if (!['aberto', 'fechado'].includes(modo)) {
    throw Error('TREINOPP_CADASTRO deve ser aberto ou fechado.');
  }
  return modo;
}

export function configurar(env) {
  const { PAINEL_HOST, LOGIN_HOST, API_HOST } = dominios(env);
  const TREINOPP_CADASTRO = modoCadastro(env);
  const aberto = TREINOPP_CADASTRO === 'aberto';
  const painel = 'https://' + PAINEL_HOST;
  const api = 'https://' + API_HOST;
  const emissor = 'https://' + LOGIN_HOST + '/realms/treinopp';
  const realm = JSON.parse(
    readFileSync(new URL('../backend/dev/keycloak/treinopp-realm.json', import.meta.url), 'utf8')
  );
  const web = realm.clients.find((cliente) => cliente.clientId === 'treinopp-web');
  web.redirectUris = [painel + '/api/auth/callback/'];
  web.webOrigins = [painel];
  web.attributes['post.logout.redirect.uris'] = painel + '/auth/jwt/sign-in/';
  realm.sslRequired = 'all';
  realm.bruteForceProtected = true;
  realm.registrationAllowed = aberto;
  realm.resetPasswordAllowed = aberto;
  realm.smtpServer = aberto ? smtp(env) : {};
  const segredo = () => randomBytes(32).toString('hex');
  const chaveIA = randomBytes(32).toString('base64');
  const banco = {
    POSTGRES_USER: 'treinopp_admin',
    POSTGRES_DB: 'postgres',
    POSTGRES_PASSWORD: segredo(),
    API_DB_PASSWORD: segredo(),
    KEYCLOAK_DB_PASSWORD: segredo(),
  };
  return {
    'dominios.env': { PAINEL_HOST, LOGIN_HOST, API_HOST, TREINOPP_CADASTRO },
    'db.env': banco,
    'identidade.env': {
      KC_HOSTNAME: 'https://' + LOGIN_HOST,
      KC_HTTP_ENABLED: 'true',
      KC_PROXY_HEADERS: 'xforwarded',
      KC_DB: 'postgres',
      KC_DB_URL: 'jdbc:postgresql://db:5432/treinopp_keycloak',
      KC_DB_USERNAME: 'treinopp_keycloak',
      KC_DB_PASSWORD: banco.KEYCLOAK_DB_PASSWORD,
      KC_BOOTSTRAP_ADMIN_USERNAME: 'operador',
      KC_BOOTSTRAP_ADMIN_PASSWORD: segredo(),
    },
    'banco.env': {
      DATABASE_URL:
        'postgres://treinopp_api:' + banco.API_DB_PASSWORD + '@db:5432/treinopp?sslmode=disable',
    },
    'oidc.env': {
      OIDC_ISSUER: emissor,
      OIDC_AUDIENCE: 'treinopp-api',
      OIDC_JWKS_URL: emissor + '/protocol/openid-connect/certs',
    },
    'api.env': {
      PORT: '8080',
      MENSAGENS_ORIGEM: 'http://127.0.0.1:8081',
      IA_CHAVE: chaveIA,
      NFSE_CHAVE: randomBytes(32).toString('base64'),
    },
    'mensagens.env': { PORT: '8081', IA_CHAVE: chaveIA },
    'painel.env': {
      TREINOPP_CADASTRO,
      TREINOPP_PANEL_URL: painel,
      TREINOPP_API_URL: api,
      TREINOPP_ISSUER: emissor,
      TREINOPP_SESSION_KEY: randomBytes(32).toString('base64'),
    },
    'aluno.env': { EXPO_PUBLIC_TREINOPP_API: api, EXPO_PUBLIC_TREINOPP_ISSUER: emissor },
    'treinopp-realm.json': realm,
  };
}

function smtp(env) {
  if (
    !env.SMTP_USER ||
    !env.SMTP_PASSWORD ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(env.SMTP_FROM ?? '') ||
    !['465', '587'].includes(env.SMTP_PORT ?? '587')
  ) {
    throw Error('Informe SMTP_FROM, SMTP_USER e SMTP_PASSWORD e use SMTP_PORT 587 ou 465.');
  }
  const ssl = env.SMTP_PORT === '465';
  return {
    host: host(env.SMTP_HOST),
    port: env.SMTP_PORT || '587',
    from: env.SMTP_FROM,
    fromDisplayName: 'TreinOPP',
    auth: 'true',
    ssl: String(ssl),
    starttls: String(!ssl),
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
  };
}

function ambienteDokploy(arquivos) {
  // O Compose lê a configuração do realm como uma linha literal no .env.
  const realm = JSON.stringify(arquivos['treinopp-realm.json'])
    .replaceAll("'", '\\u0027')
    .replaceAll('$', '\\u0024');
  return {
    ...arquivos['dominios.env'],
    ...arquivos['db.env'],
    KC_BOOTSTRAP_ADMIN_PASSWORD: arquivos['identidade.env'].KC_BOOTSTRAP_ADMIN_PASSWORD,
    IA_CHAVE: arquivos['api.env'].IA_CHAVE,
    NFSE_CHAVE: arquivos['api.env'].NFSE_CHAVE,
    TREINOPP_SESSION_KEY: arquivos['painel.env'].TREINOPP_SESSION_KEY,
    TREINOPP_REALM: "'" + realm + "'",
  };
}

export function preparar(destino, env, { dokploy = false } = {}) {
  if (!destino) throw Error('Informe uma nova pasta privada fora do repositório.');
  const arquivos = configurar(env);
  if (dokploy) arquivos['.env.dokploy'] = ambienteDokploy(arquivos);
  const pai = realpathSync(dirname(resolve(destino)));
  const pasta = join(pai, basename(resolve(destino)));
  for (let atual = pai; atual !== dirname(atual); atual = dirname(atual)) {
    if (existsSync(join(atual, '.git'))) throw Error('Use uma pasta privada fora do Git.');
  }
  if (existsSync(pasta)) throw Error('A pasta já existe. Preserve as credenciais da instalação.');
  mkdirSync(pasta, { mode: 0o700 });
  for (const [nome, valor] of Object.entries(arquivos)) {
    const json = nome.endsWith('.json');
    const dados = json
      ? JSON.stringify(valor, null, 2)
      : Object.entries(valor)
          .map(([k, v]) => k + '=' + v)
          .join('\n');
    // O importador do Keycloak roda sem root. A pasta pai é exclusiva do operador.
    writeFileSync(join(pasta, nome), dados + '\n', { flag: 'wx', mode: json ? 0o644 : 0o600 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    preparar(process.argv[2], process.env, { dokploy: process.argv[3] === '--dokploy' });
    console.log('Configuração local criada. Guarde a pasta em local privado antes de iniciar.');
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
