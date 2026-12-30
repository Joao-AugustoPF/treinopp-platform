import { randomBytes, randomUUID } from 'node:crypto';
import { localJSON } from './local-json.mjs';

// Textos são consumidos em ordem. Sem texto enfileirado, o provedor falha.
export async function iniciarIA() {
  const chaves = { openai: randomUUID(), anthropic: randomUUID() };
  const filas = { openai: [], anthropic: [] };
  const chamadas = { openai: 0, anthropic: 0 };
  const entradas = [];
  const servidor = await localJSON(({ url, method, headers, body, responder }) => {
    const nome = url.pathname === '/v1/responses' ? 'openai' : url.pathname === '/v1/messages' ? 'anthropic' : null;
    if (!nome || method !== 'POST') return responder(404, {});
    if (nome === 'openai') {
      if (headers.authorization !== 'Bearer ' + chaves.openai || body?.model !== 'qa-openai' || body?.store !== false ||
          typeof body?.instructions !== 'string' || typeof body?.input !== 'string' || !Number.isInteger(body?.max_output_tokens) || body.tools !== undefined) return responder(400, {});
    } else if (headers['x-api-key'] !== chaves.anthropic || headers['anthropic-version'] !== '2023-06-01' ||
        body?.model !== 'qa-anthropic' || typeof body?.system !== 'string' || !Number.isInteger(body?.max_tokens) ||
        !Array.isArray(body?.messages) || body.messages.length !== 1 || body.messages[0].role !== 'user' ||
        typeof body.messages[0].content !== 'string' || body.tools !== undefined) return responder(400, {});
    chamadas[nome]++;
    entradas.push(nome === 'openai' ? body.input : body.messages[0].content);
    if (!filas[nome].length) return responder(503, {});
    const texto = filas[nome].shift();
    if (nome === 'openai') return responder(200, { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: texto }] }] });
    return responder(200, { stop_reason: 'end_turn', content: [{ type: 'text', text: texto }] });
  });
  return {
    env: {
      IA_CHAVE: randomBytes(32).toString('base64'),
      IA_QA_PORT: servidor.porta, OPENAI_API_KEY: chaves.openai, OPENAI_MODEL: 'qa-openai',
      ANTHROPIC_API_KEY: chaves.anthropic, ANTHROPIC_MODEL: 'qa-anthropic',
      IA_RESPOSTAS_PERCENTUAL: '100', IA_RESPOSTAS_PILOTO: '', IA_LIMITE_DIARIO: '3',
    },
    enfileirar(provedor, texto) {
      if (!Object.hasOwn(filas, provedor) || typeof texto !== 'string' || !texto.trim()) throw new Error('Resposta de ensaio inválida.');
      filas[provedor].push(texto);
    },
    chamadas, entradas,
    close: () => servidor.close(),
  };
}
