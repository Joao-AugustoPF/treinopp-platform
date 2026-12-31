import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dominios, modoCadastro } from './preparar.mjs';

// Não segue os redirecionamentos de login e não imprime parâmetros ou cookies.
export async function conferir(env, consultar = fetch) {
  const { PAINEL_HOST, LOGIN_HOST, API_HOST } = dominios(env);
  const fechado = modoCadastro(env) === 'fechado';
  const painel = 'https://' + PAINEL_HOST;
  const api = 'https://' + API_HOST;
  const issuer = 'https://' + LOGIN_HOST + '/realms/treinopp';
  const oidc = issuer + '/protocol/openid-connect/';
  const resultados = [];
  async function ler(url, status, conferirResposta, method = 'GET') {
    let resposta;
    const endereco = url.split('?')[0];
    try {
      resposta = await consultar(url, {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(12000),
      });
      if (![status].flat().includes(resposta.status) || !(await conferirResposta(resposta))) {
        throw Error('resposta inesperada');
      }
      resultados.push(endereco);
    } catch {
      throw Error(
        'Não foi possível validar ' +
          method +
          ' ' +
          endereco +
          (resposta ? ' (HTTP ' + resposta.status + ')' : '')
      );
    } finally {
      if (resposta?.body && !resposta.bodyUsed) await resposta.body.cancel();
    }
  }
  await ler(api + '/readyz', 200, async (r) => (await r.json()).status === 'ok');
  await ler(api + '/', 200, async (r) => (await r.json()).status === 'ok');
  for (const caminho of ['/', '/readyz', '/healthz']) {
    await ler(
      api + caminho,
      200,
      (r) => r.body === null && r.headers.get('content-type')?.includes('application/json'),
      'HEAD'
    );
  }
  await ler(
    'https://' + LOGIN_HOST + '/?origem=teste',
    302,
    (r) => r.headers.get('location') === painel + '/api/auth/login/'
  );
  await ler(api + '/v1/me', 401, async (r) => Boolean((await r.json()).code));
  for (const caminho of ['/admin/', '/realms/master/.well-known/openid-configuration']) {
    await ler('https://' + LOGIN_HOST + caminho, 404, () => true);
  }
  await ler(issuer + '/.well-known/openid-configuration', 200, async (r) => {
    const doc = await r.json();
    return (
      doc.issuer === issuer &&
      doc.jwks_uri === oidc + 'certs' &&
      doc.authorization_endpoint === oidc + 'auth' &&
      doc.token_endpoint === oidc + 'token'
    );
  });
  const fluxos = [['login', 'auth']];
  if (!fechado) fluxos.push(['sign-up', 'registrations']);
  for (const [caminho, operacao] of fluxos) {
    await ler(painel + '/api/auth/' + caminho + '/', 303, (r) => {
      const destino = new URL(r.headers.get('location'));
      const params = destino.searchParams;
      return (
        destino.origin + destino.pathname === oidc + operacao &&
        params.get('client_id') === 'treinopp-web' &&
        params.get('code_challenge_method') === 'S256' &&
        params.get('redirect_uri') === painel + '/api/auth/callback/' &&
        !!params.get('code_challenge') &&
        r.headers.getSetCookie().some((c) => /;\s*Secure\b/i.test(c) && /;\s*HttpOnly\b/i.test(c))
      );
    });
  }
  if (fechado) {
    for (const caminho of ['sign-up/', 'login/?action=register', 'login/?action=reset']) {
      await ler(
        painel + '/api/auth/' + caminho,
        303,
        (r) =>
          r.headers.get('location') === painel + '/auth/jwt/sign-in/' &&
          !r.headers.has('set-cookie')
      );
    }
  }
  // O Keycloak só importa o realm uma vez. Confira a política em vigor, mesmo após redeploy.
  for (const [cliente, retorno] of [
    ['treinopp-web', painel + '/api/auth/callback/'],
    ['treinopp-app', 'treinopp://auth/callback'],
  ]) {
    const parametros = new URLSearchParams({
      client_id: cliente,
      redirect_uri: retorno,
      response_type: 'code',
      scope: 'openid',
      code_challenge: randomBytes(32).toString('base64url'),
      code_challenge_method: 'S256',
    });
    for (const acao of ['auth', 'registrations', 'forgot-credentials']) {
      const bloqueada = fechado && acao !== 'auth';
      await ler(oidc + acao + '?' + parametros, bloqueada ? [400, 403] : 200, async (r) => {
        if (!r.headers.get('content-type')?.includes('text/html')) return false;
        const pagina = await r.text();
        return pagina.includes('kc-header-wrapper') && pagina.includes('<form') !== bloqueada;
      });
    }
  }
  for (const caminho of ['privacy-policy', 'how-delete-account']) {
    await ler(painel + '/' + caminho + '/', 200, (r) =>
      r.headers.get('content-type')?.includes('text/html')
    );
  }
  return resultados;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const resultados = await conferir(process.env);
    console.log(resultados.length, 'verificações de publicação concluídas.');
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
