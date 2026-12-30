import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { localJSON } from './local-json.mjs';

export async function iniciarWhatsApp() {
  const appSecret = randomBytes(24).toString('hex');
  const verifyToken = randomBytes(24).toString('hex');
  const token = randomBytes(24).toString('hex');
  const tokenNovo = randomBytes(24).toString('hex');
  const numero = () => String(randomInt(1000000000, 2000000000));
  const config = { wabaId: numero(), phoneNumberId: numero(), token };
  const envios = [];
  let falha;
  const servidor = await localJSON(({ url, method, headers, body, responder }) => {
    const autorizado = [token, tokenNovo].some(t => headers.authorization === 'Bearer ' + t);
    if (!autorizado) return responder(401, {});
    if (method === 'GET' && url.pathname === '/v26.0/' + config.wabaId + '/phone_numbers') {
      return responder(200, { data: [{ id: config.phoneNumberId, display_phone_number: '+55 11 90000-0048' }] });
    }
    if (method === 'POST' && url.pathname === '/v26.0/' + config.phoneNumberId + '/messages') {
      if (body?.messaging_product !== 'whatsapp' || !/^\d{10,15}$/.test(body?.to ?? '') ||
          !['text', 'template'].includes(body?.type)) return responder(400, {});
      const id = 'wamid.' + randomUUID();
      envios.push({ id, body });
      if (falha) {
        const status = falha === 'recusar' ? 400 : 500;
        falha = undefined;
        return responder(status, {});
      }
      return responder(200, { messages: [{ id }] });
    }
  });
  const evento = (value, options = {}) => ({
    object: 'whatsapp_business_account',
    entry: [{ id: options.wabaId ?? config.wabaId, changes: [{
      field: 'messages', value: { metadata: { phone_number_id: options.phoneNumberId ?? config.phoneNumberId }, ...value },
    }] }],
  });
  return {
    env: { WA_QA_PORT: servidor.porta, WA_APP_SECRET: appSecret, WA_VERIFY_TOKEN: verifyToken,
      WA_TOKEN_KEY: randomBytes(32).toString('base64'), WA_GRAPH_VERSION: 'v26.0' },
    config, tokenNovo, envios, verifyToken, close: servidor.close,
    conectar: (request, ator, academia, entrada = config, status = 200) =>
      request(ator, 'PUT', academia + '/whatsapp', entrada, status),
    mensagem: ({ from, id = 'wamid.' + randomUUID(), timestamp = Math.floor(Date.now() / 1000),
      type = 'text', texto = 'Olá', ...opcoes } = {}) =>
      evento({ messages: [{ id, from, timestamp: String(timestamp), type, ...(type === 'text' ? { text: { body: texto } } : {}) }] }, opcoes),
    status: (id, status, opcoes) => evento({ statuses: [{ id, status }] }, opcoes),
    falharProximo: modo => { falha = modo; },
    async injetar(api, payload, { invalida = false } = {}) {
      const corpo = JSON.stringify(payload);
      const assinatura = 'sha256=' + createHmac('sha256', appSecret).update(corpo).digest('hex');
      const resposta = await fetch(api + '/whatsapp/webhook', {
        method: 'POST', headers: { 'content-type': 'application/json', 'X-Hub-Signature-256': invalida ? assinatura.slice(0, -1) + (assinatura.endsWith('0') ? '1' : '0') : assinatura },
        body: corpo, signal: AbortSignal.timeout(10000),
      });
      return { status: resposta.status, body: await resposta.json() };
    },
  };
}
