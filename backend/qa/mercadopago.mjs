import { createHash, createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';

// Provedor efêmero, acessível apenas pelo processo de QA em loopback.
export async function startMercadoPago() {
  const random = () => randomBytes(24).toString('hex');
  const clientId = random();
  const clientSecret = random();
  const webhookSecret = random();
  const tokenKey = randomBytes(32).toString('base64');
  const codes = new Map();
  const tokens = new Map();
  const refreshes = new Map();
  const preferences = new Map();
  const payments = new Map();
  const paymentOwners = new Map();
  const chargebacks = new Map();
  const preapprovals = new Map();
  const installments = new Map();
  const failures = new Set();
  let nextPreference = 1;
  let nextPayment = 1;
  let refreshCount = 0;
  const send = (res, status, data) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      let body;
      if (req.method === 'POST' || req.method === 'PUT') {
        let raw = '';
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 100000) throw new Error('corpo');
        }
        body = JSON.parse(raw);
      }
      if (url.pathname === '/oauth/token' && req.method === 'POST') {
        if (body.client_id !== clientId || body.client_secret !== clientSecret) return send(res, 401, {});
        let account;
        if (body.grant_type === 'authorization_code') {
          const entry = codes.get(body.code);
          const challenge = createHash('sha256').update(body.code_verifier ?? '').digest('base64url');
          if (!entry || entry.challenge !== challenge || entry.redirect !== body.redirect_uri) return send(res, 400, {});
          codes.delete(body.code);
          account = { seller: entry.seller, mode: entry.mode };
        } else if (body.grant_type === 'refresh_token') {
          if (failures.delete('refresh')) return send(res, 503, {});
          account = refreshes.get(body.refresh_token);
          if (!account) return send(res, 400, {});
          refreshes.delete(body.refresh_token);
          refreshCount++;
        } else return send(res, 400, {});
        const access = random();
        const refresh = random();
        tokens.set(access, account);
        refreshes.set(refresh, account);
        return send(res, 200, { access_token: access, refresh_token: refresh, token_type: 'bearer',
          user_id: Number(account.seller), expires_in: 3600, live_mode: account.mode === 'live' });
      }
      const account = tokens.get((req.headers.authorization ?? '').replace(/^Bearer /, ''));
      if (!account) return send(res, 401, {});
      const { seller, mode } = account;
      if (url.pathname === '/preapproval/search' && req.method === 'GET') {
        if (failures.delete('search')) return send(res, 503, {});
        const results = [...preapprovals.values()].filter((p) =>
          String(p.collector_id) === seller && p.live_mode === (mode === 'live') &&
          p.external_reference === url.searchParams.get('q'));
        return send(res, 200, { results, paging: { total: results.length } });
      }
      if (url.pathname === '/preapproval' && req.method === 'POST') {
        if (req.headers['x-idempotency-key'] !== body.external_reference || body.status !== 'pending' ||
          !body.payer_email?.includes('@') || body.card_token_id || body.auto_recurring?.currency_id !== 'BRL' ||
          body.auto_recurring?.frequency !== 1 || body.auto_recurring?.frequency_type !== 'months' ||
          body.back_url !== 'https://painel.example.test/financeiro?mercadopago=retorno') return send(res, 400, {});
        const id = 'pre-' + (preapprovals.size + 1);
        const p = { id, collector_id: Number(seller), external_reference: body.external_reference,
          live_mode: mode === 'live', status: 'pending', auto_recurring: body.auto_recurring,
          init_point: 'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=' + id };
        preapprovals.set(id, p);
        if (failures.delete('create-response')) return send(res, 503, {});
        return send(res, 201, p);
      }
      if (url.pathname.startsWith('/preapproval/')) {
        const p = preapprovals.get(url.pathname.split('/').at(-1));
        if (!p || String(p.collector_id) !== seller || p.live_mode !== (mode === 'live')) return send(res, 404, {});
        if (req.method === 'GET') {
          if (failures.delete('preapproval-get')) return send(res, 503, {});
          return send(res, 200, p);
        }
        if (req.method === 'PUT' && body.status === 'cancelled') {
          p.status = 'cancelled';
          if (failures.delete('cancel-response')) return send(res, 503, {});
          return send(res, 200, p);
        }
      }
      if (url.pathname === '/authorized_payments/search' && req.method === 'GET') {
        const id = url.searchParams.get('preapproval_id');
        const p = preapprovals.get(id);
        if (!p || String(p.collector_id) !== seller || p.live_mode !== (mode === 'live')) return send(res, 404, {});
        const results = [...installments.values()].filter((item) => item.preapproval_id === id);
        const offset = Number(url.searchParams.get('offset') ?? 0);
        return send(res, 200, { results: results.slice(offset, offset + 100), paging: { total: results.length } });
      }
      if (url.pathname.startsWith('/authorized_payments/') && req.method === 'GET') {
        const p = installments.get(url.pathname.split('/').at(-1));
        const owner = p && preapprovals.get(p.preapproval_id);
        if (!owner || String(owner.collector_id) !== seller || owner.live_mode !== (mode === 'live')) return send(res, 404, {});
        return send(res, 200, p);
      }
      if (url.pathname === '/checkout/preferences/search' && req.method === 'GET') {
        const elements = [...preferences.values()].filter((p) =>
          String(p.collector_id) === seller && p.live_mode === (mode === 'live') && p.external_reference === url.searchParams.get('external_reference'));
        return send(res, 200, { elements });
      }
      if (url.pathname.startsWith('/checkout/preferences/') && req.method === 'GET') {
        const p = preferences.get(url.pathname.split('/').at(-1));
        if (!p || String(p.collector_id) !== seller || p.live_mode !== (mode === 'live')) return send(res, 404, {});
        return send(res, 200, p);
      }
      if (url.pathname === '/checkout/preferences' && req.method === 'POST') {
        if (req.headers['x-idempotency-key'] !== body.external_reference || !body.expires ||
          body.items?.length !== 1 || body.items[0].currency_id !== 'BRL' || body.marketplace_fee !== undefined ||
          body.notification_url !== 'https://api.example.test/mercadopago/webhook') return send(res, 400, {});
        const id = 'pref-' + nextPreference++;
        const p = { id, collector_id: Number(seller), external_reference: body.external_reference, live_mode: mode === 'live',
          init_point: 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=' + id,
          sandbox_init_point: 'https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref_id=' + id,
          amount: body.items[0].unit_price, items: body.items };
        preferences.set(id, p);
        return send(res, 201, p);
      }
      if (req.method === 'GET' && url.pathname.startsWith('/v1/payments/')) {
        const payment = payments.get(url.pathname.split('/').at(-1));
        const owner = paymentOwners.get(url.pathname.split('/').at(-1));
        if (!payment || !owner || owner.seller !== seller || owner.mode !== mode) return send(res, 404, {});
        return send(res, 200, payment);
      }
      if (req.method === 'GET' && url.pathname.startsWith('/v1/chargebacks/')) {
        const cb = chargebacks.get(url.pathname.split('/').at(-1));
        if (!cb || cb.seller !== seller || req.headers['x-caller-id'] !== seller) return send(res, 404, {});
        return send(res, 200, cb);
      }
      return send(res, 404, {});
    } catch {
      return send(res, 400, {});
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    env: { MP_QA_PORT: String(server.address().port), MP_CLIENT_ID: clientId, MP_CLIENT_SECRET: clientSecret,
      MP_WEBHOOK_SECRET: webhookSecret, MP_TOKEN_KEY: tokenKey, MP_MODE: 'sandbox',
      MP_PANEL_ORIGIN: 'https://painel.example.test', MP_API_ORIGIN: 'https://api.example.test' },
    authorize(raw, seller, mode = 'sandbox') {
      const url = new URL(raw);
      if (url.origin !== 'https://auth.mercadopago.com' || url.searchParams.get('client_id') !== clientId ||
        url.searchParams.get('code_challenge_method') !== 'S256') throw new Error('Autorização inválida');
      const code = random();
      codes.set(code, { seller, mode, challenge: url.searchParams.get('code_challenge'), redirect: url.searchParams.get('redirect_uri') });
      return { code, state: url.searchParams.get('state') };
    },
    payment(checkout, changes = {}) {
      const id = String(10000 + nextPayment++);
      const prefId = new URL(checkout).searchParams.get('pref_id');
      const p = preferences.get(prefId);
      if (!p) throw new Error('Preferência ausente');
      payments.set(id, { id, collector_id: p.collector_id, external_reference: p.external_reference,
        live_mode: p.live_mode, currency_id: 'BRL', transaction_amount: p.amount, transaction_amount_refunded: 0,
        status: 'approved', payment_method_id: 'pix', payment_type_id: 'bank_transfer', ...changes });
      paymentOwners.set(id, { seller: String(p.collector_id), mode: p.live_mode ? 'live' : 'sandbox' });
      return id;
    },
    changePayment(id, changes) { Object.assign(payments.get(id), changes); },
    authorizeRecurring(checkout) {
      const id = new URL(checkout).searchParams.get('preapproval_id');
      const p = preapprovals.get(id);
      if (!p) throw new Error('Pré-autorização ausente');
      p.status = 'authorized';
      return id;
    },
    recurringCount() { return preapprovals.size; },
    failRecurring(operation) { failures.add(operation); },
    recurringPayment(checkout, debit, changes = {}) {
      const id = new URL(checkout).searchParams.get('preapproval_id');
      const p = preapprovals.get(id);
      if (!p) throw new Error('Pré-autorização ausente');
      const payment = String(10000 + nextPayment++);
      const parcela = 'parcela-' + installments.size;
      payments.set(payment, { id: payment, collector_id: p.collector_id, external_reference: p.external_reference,
        live_mode: p.live_mode, currency_id: 'BRL', transaction_amount: p.auto_recurring.transaction_amount,
        transaction_amount_refunded: 0, status: 'approved', payment_method_id: 'visa', payment_type_id: 'credit_card',
        ...changes });
      paymentOwners.set(payment, { seller: String(p.collector_id), mode: p.live_mode ? 'live' : 'sandbox' });
      installments.set(parcela, { id: parcela, preapproval_id: id, debit_date: debit,
        currency_id: 'BRL', transaction_amount: p.auto_recurring.transaction_amount, payment: { id: payment } });
      return { parcela, payment };
    },
    changeRecurringDebit(id, debit) { installments.get(id).debit_date = debit; },
    chargeback(id, seller, payment) { chargebacks.set(id, { id, seller, currency: 'BRL', payments: [payment] }); },
    get refreshCount() { return refreshCount; },
    async notify(api, id, seller, { type = 'payment', invalid = false } = {}) {
      const ts = String(Math.floor(Date.now() / 1000));
      const requestId = random();
      const hash = createHmac('sha256', webhookSecret).update(`id:${id.toLowerCase()};request-id:${requestId};ts:${ts};`).digest('hex');
      const response = await fetch(api + '/mercadopago/webhook?data.id=' + id, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-request-id': requestId,
          'x-signature': `ts=${ts},v1=${invalid ? '0'.repeat(64) : hash}` },
        body: JSON.stringify({ type, user_id: Number(seller), data: { id } }),
        signal: AbortSignal.timeout(10000),
      });
      return { status: response.status, body: await response.json() };
    },
    async close() { server.close(); await once(server, 'close'); },
  };
}
