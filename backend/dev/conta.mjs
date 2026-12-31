import { readFileSync } from 'node:fs';

const host = 'http://127.0.0.1:18981';
async function adminLocal(values) {
  const response = await fetch(host + '/realms/master/protocol/openid-connect/token', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      client_id: 'admin-cli',
      grant_type: 'password',
      username: values.KEYCLOAK_ADMIN_USER,
      password: values.KEYCLOAK_ADMIN_PASSWORD,
    }),
  });
  if (!response.ok) throw Error('Falha no acesso à configuração do Keycloak local.');
  const { access_token: token } = await response.json();
  return async (path, method = 'GET', body) => {
    const reply = await fetch(host + '/admin/realms/treinopp' + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!reply.ok)
      throw Error('Falha ao configurar acesso à conta no realm local. HTTP ' + reply.status);
    return reply.status === 204 ? undefined : reply.json();
  };
}

// O Keycloak só importa o JSON na primeira inicialização do banco.
export function ajustesDeTema(atual) {
  const modelo = JSON.parse(readFileSync(new URL('./keycloak/treinopp-realm.json', import.meta.url)));
  const campos = ['displayName', 'displayNameHtml', 'loginTheme', 'internationalizationEnabled', 'defaultLocale'];
  const ajustes = Object.fromEntries(
    campos.filter((nome) => modelo[nome] !== atual[nome]).map((nome) => [nome, modelo[nome]])
  );
  const idiomas = atual.supportedLocales ?? [];
  if (modelo.supportedLocales.some((idioma) => !idiomas.includes(idioma))) {
    ajustes.supportedLocales = [...new Set([...idiomas, ...modelo.supportedLocales])];
  }
  return ajustes;
}

export async function configurarContaLocal(valores) {
  const admin = await adminLocal(valores);
  const rota = '/authentication/required-actions/delete_account';
  const acao = await admin(rota);
  if (!acao.enabled) await admin(rota, 'PUT', { ...acao, enabled: true, defaultAction: false });
  const contas = await admin('/clients?clientId=account');
  if (contas.length !== 1 || contas[0].clientId !== 'account')
    throw Error('Cliente de conta local ausente.');
  const papel = await admin('/clients/' + contas[0].id + '/roles/delete-account');
  const realm = await admin('');
  const tema = ajustesDeTema(realm);
  if (Object.keys(tema).length) await admin('', 'PUT', tema);
  const caminho = '/roles/' + encodeURIComponent(realm.defaultRole.name) + '/composites';
  const temPapel = async () => (await admin(caminho)).some((item) => item.id === papel.id);
  if (!(await temPapel())) await admin(caminho, 'POST', [papel]);
  if (!(await admin(rota)).enabled || !(await temPapel())) {
    throw Error('O Keycloak local não confirmou a configuração da conta.');
  }
}
