import { randomBytes, randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { localJSON } from './local-json.mjs';

function pngEnsaio() {
  const crc32 = bytes => {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (tipo, dados) => {
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const tamanho = Buffer.alloc(4), crc = Buffer.alloc(4);
    tamanho.writeUInt32BE(dados.length);
    crc.writeUInt32BE(crc32(corpo));
    return Buffer.concat([tamanho, corpo, crc]);
  };
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(1, 0);
  cabecalho.writeUInt32BE(1, 4);
  cabecalho[8] = 8;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', cabecalho),
    chunk('IDAT', deflateSync(Buffer.from([0, 0]))), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

export async function iniciarEvolution() {
  const chave = randomBytes(32).toString('hex');
  const segredo = randomBytes(32).toString('hex');
  const instancias = new Map();
  const envios = [];
  let falha;
  const qr = pngEnsaio();
  const servidor = await localJSON(({ url, method, headers, body, responder }) => {
    if (headers.apikey !== chave) return responder(401, {});
    const caminho = url.pathname;
    const nome = caminho.split('/').at(-1);
    const instancia = instancias.get(nome);
    if (method === 'GET' && caminho === '/instance/fetchInstances') {
      const item = instancias.get(url.searchParams.get('instanceName'));
      return responder(200, item ? [{ name: item.nome, ownerJid: item.ownerJid, connectionStatus: item.estado }] : []);
    }
    if (method === 'POST' && caminho === '/instance/create') {
      if (!/^tp_[a-f0-9]{32}$/.test(body?.instanceName ?? '') || body.integration !== 'WHATSAPP-BAILEYS' ||
          instancias.has(body.instanceName) || !body.webhook?.headers?.['X-Treinopp-Evolution-Secret']) return responder(400, {});
      instancias.set(body.instanceName, { nome: body.instanceName, estado: 'connecting', ownerJid: '',
        webhook: { ...body.webhook, enabled: true } });
      if (falha === 'perderCriacao') { falha = undefined; return responder(500, {}); }
      return responder(200, { qrcode: { base64: qr } });
    }
    if (!instancia) return responder(404, {});
    if (method === 'GET' && caminho === '/instance/connectionState/' + nome) {
      return responder(200, { instance: { instanceName: nome, state: instancia.estado } });
    }
    if (method === 'GET' && caminho === '/instance/connect/' + nome) return responder(200, { base64: qr });
    if (method === 'GET' && caminho === '/webhook/find/' + nome) return responder(200, instancia.webhook);
    if (method === 'POST' && caminho === '/webhook/set/' + nome) {
      instancia.webhook = body.webhook;
      return responder(200, instancia.webhook);
    }
    if (method === 'DELETE' && caminho === '/instance/logout/' + nome) {
      instancia.estado = 'close';
      return responder(200, {});
    }
    if (method === 'POST' && caminho === '/message/sendText/' + nome) {
      if (instancia.estado !== 'open' || !/^\d{10,15}$/.test(body?.number ?? '') || !body.text) return responder(400, {});
      const id = 'evo.' + randomUUID();
      envios.push({ id, instancia: nome, body });
      if (falha) {
        const status = falha === 'recusar' ? 400 : 500;
        falha = undefined;
        return responder(status, {});
      }
      return responder(200, { key: { id } });
    }
  });
  const academiaId = academia => String(academia).split('/').at(-1);
  const porAcademia = academia => [...instancias.values()].findLast(item =>
    new URL(item.webhook.url).pathname.endsWith('/' + academiaId(academia)) && item.estado !== 'close');
  return {
    env: { EVOLUTION_QA_PORT: servidor.porta, EVOLUTION_URL: 'https://evolution.invalid',
      EVOLUTION_API_KEY: chave, EVOLUTION_WEBHOOK_ORIGIN: 'https://api.invalid', EVOLUTION_WEBHOOK_SECRET: segredo },
    envios, instancias, close: servidor.close,
    parear: (request, ator, academia, status = 200) => request(ator, 'POST', academia + '/whatsapp/evolution', undefined, status),
    falharProximo: modo => { falha = modo; },
    mensagem: ({ from, id = 'evo.' + randomUUID(), timestamp = Math.floor(Date.now() / 1000), texto = 'Olá',
      tipo = 'text', fromMe = false, remoteJid, remoteJidAlt } = {}) => ({
      event: 'messages.upsert', data: { key: { id, remoteJid: remoteJid ?? String(from).replace(/^\+/, '') + '@s.whatsapp.net',
        remoteJidAlt, fromMe }, messageTimestamp: timestamp,
        message: tipo === 'text' ? { conversation: texto } : { [tipo + 'Message']: {} } },
    }),
    status: (id, status) => ({ event: 'messages.update', data: { key: { id, fromMe: true }, update: { messageStatus: status } } }),
    async injetar(api, academia, payload, { invalida = false, instancia } = {}) {
      const item = instancia ? instancias.get(instancia) : porAcademia(academia);
      if (!item) throw new Error('Instância de ensaio ausente.');
      const resposta = await fetch(api + new URL(item.webhook.url).pathname, {
        method: 'POST', headers: { 'content-type': 'application/json',
          'X-Treinopp-Evolution-Secret': invalida ? 'invalido' : item.webhook.headers['X-Treinopp-Evolution-Secret'] },
        body: JSON.stringify({ ...payload, instance: payload.instance ?? item.nome }), signal: AbortSignal.timeout(10000),
      });
      return { status: resposta.status, body: await resposta.json() };
    },
    async conectar(academia, telefone = '+5511900000051') {
      const item = porAcademia(academia);
      if (!item) throw new Error('Instância de ensaio ausente.');
      item.ownerJid = telefone.replace(/^\+/, '') + '@s.whatsapp.net';
      item.estado = 'open';
      return this.injetar(this.api, academia, { event: 'connection.update', data: { state: 'open' } });
    },
  };
}
