import { chmodSync, chownSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { configurar, dominios, modoCadastro } from './preparar.mjs';

const nomes = [
  'POSTGRES_PASSWORD',
  'API_DB_PASSWORD',
  'KEYCLOAK_DB_PASSWORD',
  'KC_BOOTSTRAP_ADMIN_PASSWORD',
  'IA_CHAVE',
  'NFSE_CHAVE',
  'TREINOPP_SESSION_KEY',
];

function separar(dados) {
  return {
    db: {
      POSTGRES_PASSWORD: dados.POSTGRES_PASSWORD,
      API_DB_PASSWORD: dados.API_DB_PASSWORD,
      KEYCLOAK_DB_PASSWORD: dados.KEYCLOAK_DB_PASSWORD,
    },
    banco: {
      DATABASE_URL:
        'postgres://treinopp_api:' +
        dados.API_DB_PASSWORD +
        '@treinopp-piloto-db:5432/treinopp?sslmode=disable',
    },
    identidade: {
      KC_DB_PASSWORD: dados.KEYCLOAK_DB_PASSWORD,
      KC_BOOTSTRAP_ADMIN_PASSWORD: dados.KC_BOOTSTRAP_ADMIN_PASSWORD,
    },
    ia: { IA_CHAVE: dados.IA_CHAVE },
    fiscal: { NFSE_CHAVE: dados.NFSE_CHAVE },
    painel: { TREINOPP_SESSION_KEY: dados.TREINOPP_SESSION_KEY },
  };
}

export function instalar(raiz, env, modelo) {
  const hosts = dominios(env);
  const fechado = modoCadastro(env) === 'fechado';
  const realmPath = join(raiz, 'identidade', 'treinopp-realm.json');
  const chaves = Object.keys(separar({}));
  const caminho = (nome) => join(raiz, nome, 'ambiente');
  const arquivos = [...chaves.map(caminho), realmPath];
  const jaExiste = arquivos.some(existsSync);
  const manual = modelo.trim() !== 'automatico';
  const qtd = nomes.filter((nome) => env[nome]).length;
  if ((manual && qtd !== nomes.length) || (!manual && qtd)) {
    throw Error('Configuração parcial. Confira o ambiente do Dokploy.');
  }
  if (jaExiste && !arquivos.every(existsSync)) {
    throw Error('Volumes incompletos. Restaure as credenciais antes de iniciar.');
  }

  const anterior = {};
  if (jaExiste) {
    for (const nome of chaves) {
      for (const linha of readFileSync(caminho(nome), 'utf8').trim().split('\n')) {
        const pos = linha.indexOf('=');
        if (pos < 1) throw Error('Arquivo privado inválido.');
        anterior[linha.slice(0, pos)] = linha.slice(pos + 1);
      }
    }
  }
  let dados;
  let realm;
  if (manual) {
    dados = env;
    realm = JSON.parse(modelo);
  } else if (jaExiste) {
    dados = anterior;
    realm = JSON.parse(readFileSync(realmPath, 'utf8'));
  } else {
    if (!fechado) throw Error('A primeira instalação automática exige cadastro fechado.');
    const conf = configurar({ ...hosts, TREINOPP_CADASTRO: 'fechado' });
    dados = {
      ...conf['db.env'],
      ...conf['identidade.env'],
      ...conf['api.env'],
      ...conf['painel.env'],
    };
    realm = conf['treinopp-realm.json'];
  }
  if (nomes.some((n) => !/^[a-f0-9]{64}$|^[a-zA-Z0-9+/]{43}=$/.test(dados[n] ?? ''))) {
    throw Error('Credenciais ausentes ou inválidas.');
  }
  if (
    realm.realm !== 'treinopp' ||
    realm.verifyEmail !== true ||
    !realm.clients?.some(
      (c) =>
        c.clientId === 'treinopp-web' &&
        c.redirectUris?.includes('https://' + hosts.PAINEL_HOST + '/api/auth/callback/')
    ) ||
    (!jaExiste &&
      (realm.registrationAllowed !== !fechado || realm.resetPasswordAllowed !== !fechado))
  ) {
    throw Error('O realm não corresponde a este painel ou à política de cadastro.');
  }
  const porServico = separar(dados);
  const conteudo = (nome) =>
    Object.entries(porServico[nome])
      .map(([k, v]) => k + '=' + v + '\n')
      .join('');
  if (jaExiste) {
    if (chaves.some((nome) => readFileSync(caminho(nome), 'utf8') !== conteudo(nome))) {
      throw Error('As chaves divergem das instaladas. A substituição automática foi bloqueada.');
    }
    return 'Credenciais da instalação preservadas.';
  }
  for (const nome of chaves) {
    writeFileSync(caminho(nome), conteudo(nome), { flag: 'wx', mode: 0o400 });
  }
  writeFileSync(realmPath, JSON.stringify(realm) + '\n', { flag: 'wx', mode: 0o400 });
  return 'Credenciais criadas nos volumes privados.';
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const raiz = '/credenciais';
    const estado = instalar(raiz, process.env, readFileSync('/modelo', 'utf8'));
    for (const [pasta, uid] of Object.entries({
      db: 0,
      identidade: 1000,
      banco: 65532,
      fiscal: 65532,
      ia: 65532,
      painel: 1000,
    })) {
      const nomes = pasta === 'identidade' ? ['ambiente', 'treinopp-realm.json'] : ['ambiente'];
      for (const arq of nomes) {
        const caminho = join(raiz, pasta, arq);
        chmodSync(caminho, 0o400);
        chownSync(caminho, uid, uid);
      }
    }
    console.log(estado);
  } catch {
    console.error(
      'Não foi possível validar as credenciais. Confira o conjunto de volumes, o cadastro e o ambiente, sem substituir chaves.'
    );
    process.exitCode = 1;
  }
}
