const { chromium } = require('playwright'),
  crypto = require('node:crypto'),
  assert = require('node:assert/strict');
const origin = 'http://127.0.0.1:18981/realms/treinopp',
  api = 'http://127.0.0.1:18980',
  redirect = 'http://127.0.0.1:8082/api/auth/callback/';
const txt = (n) => crypto.randomBytes(n).toString('base64url');
async function run() {
  const discovery = await fetch(origin + '/.well-known/openid-configuration').then((r) => r.json());
  assert.equal(discovery.issuer, origin);
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage({ locale: 'pt-BR' });
    page.setDefaultTimeout(30000);
    const login = async (client, redirectUri) => {
      const verifier = txt(48),
        state = txt(24);
      const q = new URLSearchParams({
        client_id: client,
        redirect_uri: redirectUri,
        state,
        response_type: 'code',
        scope: 'openid profile email',
        code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256',
      });
      return { verifier, state, authorize: discovery.authorization_endpoint + '?' + q };
    };
    const auth = await login('treinopp-web', redirect);
    await page.route(redirect + '**', (r) => r.fulfill({ status: 200, body: 'PKCE local' }));
    await page.goto(auth.authorize);
    const submit = async () =>
      page.locator('button[type="submit"],input[type="submit"]').first().click();
    const name = 'qa-' + txt(6).toLowerCase(),
      email = name + '@example.org',
      password = txt(25) + '!Aa3';
    await page.locator('a[href*="registrations"],#kc-registration a').first().click();
    await page.locator('input[name="email"]').waitFor();
    const data = {
      username: name,
      email,
      firstName: 'Gestor',
      lastName: 'Teste',
      password,
      'password-confirm': password,
    };
    for (const [key, value] of Object.entries(data)) {
      const input = page.locator('input[name="' + key + '"]');
      if (await input.count()) await input.first().fill(value);
    }
    await submit();
    const waitMail = async (email) => {
      const box = 'http://127.0.0.1:18984/api/v1';
      for (let i = 0; i < 25; i++) {
        const letters = await fetch(box + '/messages?limit=30').then((r) => r.json());
        const letter = letters.messages.find(
          (m) => m.To.some((to) => to.Address === email) && !ids.has(m.ID)
        );
        if (letter) {
          ids.add(letter.ID);
          const { Text, HTML } = await fetch(box + '/message/' + letter.ID).then((r) => r.json());
          const target = (Text + ' ' + HTML)
            .match(
              /http:\/\/127\.0\.0\.1:18981\/realms\/treinopp\/login-actions\/action-token\?[^\s<>"]+/
            )?.[0]
            .replaceAll('&amp;', '&');
          assert.ok(target, 'Link de validação local ausente');
          return target;
        }
        await new Promise((r) => setTimeout(r, 450));
      }
      throw Error('Mensagem não chegou ao Mailpit');
    };
    const ids = new Set();
    await page.goto(await waitMail(email));
    if (await page.locator('input[name=password-new]').count()) {
      await page.locator('input[name=password-new]').fill(password);
      await page.locator('input[name=password-confirm]').fill(password);
      await submit();
      await page.waitForLoadState('domcontentloaded');
    }
    if (
      !page.url().startsWith(redirect) &&
      (await page.locator('#kc-info-message a, a#backToApplication').count())
    )
      await page.locator('#kc-info-message a, a#backToApplication').first().click();
    await page.waitForURL(redirect + '**');
    const callback = new URL(page.url());
    assert.equal(callback.searchParams.get('state'), auth.state);
    const exchange = async (body) => {
      const response = await fetch(discovery.token_endpoint, {
        method: 'POST',
        body: new URLSearchParams({ client_id: 'treinopp-web', ...body }),
      });
      assert.equal(response.status, 200);
      return response.json();
    };
    const result = await exchange({
      grant_type: 'authorization_code',
      code: callback.searchParams.get('code'),
      code_verifier: auth.verifier,
      redirect_uri: redirect,
    });
    const me = async (token, status) => {
      const response = await fetch(api + '/v1/me', {
        headers: { Authorization: 'Bearer ' + token },
      });
      assert.equal(response.status, status);
      return response.json();
    };
    await me(result.id_token, 401);
    const user = await me(result.access_token, 200);
    assert.ok(user.email === email);
    const renewed = await exchange({
      grant_type: 'refresh_token',
      refresh_token: result.refresh_token,
    });
    assert.equal((await me(renewed.access_token, 200)).id, user.id);
    const app = 'treinopp://auth/callback',
      pkce = await login('treinopp-app', app);
    const res = await page.request.get(pkce.authorize, { maxRedirects: 0 });
    assert.equal(res.status(), 302);
    const destination = new URL(res.headers().location);
    assert.equal(destination.protocol, 'treinopp:');
    assert.equal(destination.searchParams.get('state'), pkce.state);
    const mobile = await exchange({
      client_id: 'treinopp-app',
      grant_type: 'authorization_code',
      code: destination.searchParams.get('code'),
      redirect_uri: app,
      code_verifier: pkce.verifier,
    });
    await me(mobile.id_token, 401);
    assert.equal((await me(mobile.access_token, 200)).id, user.id);
    console.log(
      'Identidade única nos dois clientes, PKCE, rejeição dos ID tokens e renovação conferidos.'
    );
    const another = await browser.newPage();
    another.setDefaultTimeout(30000);
    await another.goto((await login('treinopp-web', redirect)).authorize);
    await another.locator('a[href*="reset-credentials"]').first().click();
    await another.locator('input[name=username]').fill(email);
    await another.locator('button[type=submit],input[type=submit]').first().click();
    await another.goto(await waitMail(email));
    const nextPass = txt(24) + 'aaA1!';
    await another.locator('input[name=password-new]').fill(nextPass);
    await another.locator('input[name=password-confirm]').fill(nextPass);
    await another.route(redirect + '**', (r) => r.fulfill({ status: 200, body: 'Redefinido.' }));
    await another.locator('button[type=submit],input[type=submit]').first().click();
    await another.waitForLoadState('networkidle');
    const again = await browser.newPage();
    again.setDefaultTimeout(24000);
    await again.route(redirect + '**', (r) => r.fulfill({ status: 200, body: 'Ok' }));
    const auth2 = await login('treinopp-web', redirect);
    await again.goto(auth2.authorize);
    await again.locator('input[name=username]').fill(email);
    await again.locator('input[name=password]').fill(nextPass);
    await again.locator('[name=login]').click();
    await again.waitForURL(redirect + '**');
    const back = new URL(again.url());
    assert.equal(back.searchParams.get('state'), auth2.state);
    const next = await exchange({
      grant_type: 'authorization_code',
      code: back.searchParams.get('code'),
      code_verifier: auth2.verifier,
      redirect_uri: redirect,
    });
    assert.equal((await me(next.access_token, 200)).id, user.id);
    console.log('Recuperação local pelo Mailpit e nova entrada em outra sessão confirmadas.');
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error('Falha no ensaio de identidade.', error.name, error.code ?? '');
  process.exitCode = 1;
});
