import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dominios } from './preparar.mjs';

// Não segue os redirecionamentos de login e não imprime parâmetros ou cookies.
export async function conferir(env, consultar = fetch) {
  const { PAINEL_HOST, LOGIN_HOST, API_HOST } = dominios(env);
  const painel = 'https://' + PAINEL_HOST;
  const api = 'https://' + API_HOST;
  const issuer = 'https://' + LOGIN_HOST + '/realms/treinopp';
  const oidc = issuer + '/protocol/openid-connect/';
  const resultados = [];
  async function ler(url, status, conferirResposta) {
    let resposta;
    try {
      resposta = await consultar(url, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
      if (resposta.status !== status || !(await conferirResposta(resposta))) {
        throw Error('resposta inesperada');
      }
      resultados.push(url);
    } catch {
      throw Error(
        'Não foi possível validar ' + url + (resposta ? ' (HTTP ' + resposta.status + ')' : '')
      );
    } finally {
      if (resposta?.body && !resposta.bodyUsed) await resposta.body.cancel();
    }
  }
  await ler(api + '/readyz', 200, async (r) => (await r.json()).status === 'ok');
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
  for (const [caminho, operacao] of [
    ['login', 'auth'],
    ['sign-up', 'registrations'],
  ]) {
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
