import { gunzipSync, gzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { localJSON } from './local-json.mjs';

export function emissorDeEnsaio() {
  const credencial = JSON.parse(execFileSync('go', ['run', '-tags', 'treinopp_qa', './qa/certificado'],
    { cwd: fileURLToPath(new URL('../', import.meta.url)), windowsHide: true }));
  return { ...credencial, prestador: {
    nome: 'Prestador de ensaio', documento: '00000000000191', municipio: '3550308', cep: '01001000',
    logradouro: 'Rua de teste', bairro: 'Centro', numero: '12', opSimpNac: '3', regEspTrib: '0',
    cTribNac: '060401', aliquotaCentesimos: 200, retido: false, serie: '931', primeiroNumero: 1,
    layout: 'NT009',
  }};
}

// Mesmos recursos usados pela SEFIN Nacional. O estado só existe enquanto dura o ensaio.
export async function iniciarNFSe() {
  const notas = new Map();
  const pedidos = [];
  const consultas = [];
  const fila = [];
  const servidor = await localJSON(({ url, method, body, responder }) => {
    if(method==='GET'&&url.pathname.startsWith('/nfse/')){
      const nota=Array.from(notas.values()).find(n=>n.chaveAcesso===url.pathname.slice(6));
      return nota?responder(200,nota):responder(404,{});
    }
    const idConsulta = /^\/dps\/(DPS[0-9A-Z]{42})$/.exec(url.pathname)?.[1];
    if (method === 'GET' && idConsulta) {
      consultas.push(idConsulta);
      if (!notas.has(idConsulta)) return responder(404, {});
      const {chaveAcesso,idDps,tipoAmbiente}=notas.get(idConsulta);
      return responder(200, {chaveAcesso,idDps,tipoAmbiente});
    }
    if (method !== 'POST' || url.pathname !== '/nfse' || body?.tipoAmbiente !== 2) return responder(404, {});
    const xml = gunzipSync(Buffer.from(body.dpsXmlGZipB64, 'base64'), { maxOutputLength: 1048576 }).toString('utf8');
    const id = /<infDPS Id="(DPS[0-9A-Z]{42})"/.exec(xml)?.[1];
    if (!id || !xml.includes('<SignatureValue>') || !xml.includes('<tpAmb>2</tpAmb>')) return responder(400, {});
    pedidos.push(id);
    const modo = fila.shift();
    if (modo === 'indisponivel') return responder(503, {});
    if (modo === 'rejeitar' || notas.has(id)) return responder(400, { erros: [{ Codigo: 'E-TESTE' }] });
    const nota = { tipoAmbiente: 2, idDps: id, chaveAcesso: String(notas.size + 1).padStart(50, '9') };
    nota.nfseXmlGZipB64=gzipSync('<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS'+nota.chaveAcesso+'"><DPS><infDPS Id="'+id+'"><tpAmb>2</tpAmb></infDPS></DPS></infNFSe></NFSe>').toString('base64');
    notas.set(id, nota);
    return modo === 'perderResposta' ? responder(504, {}) : responder(201, nota);
  });
  return {
    env: { NFSE_QA_PORT: servidor.porta, NFSE_EMISSORES: '', NFSE_A1_PRODUCAO:'', NFSE_RAIZES: '', NFSE_CHAVE: randomBytes(32).toString('base64') },
    pedidos, consultas, notas,
    proxima(modo) {
      if (!['indisponivel', 'rejeitar', 'perderResposta'].includes(modo)) throw new Error('Modo de ensaio inválido.');
      fila.push(modo);
    },
    close: servidor.close,
  };
}
