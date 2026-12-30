import { once } from 'node:events';
import { createServer } from 'node:http';

// Cada provedor usa sua própria porta efêmera e um conjunto novo de credenciais de teste.
export async function localJSON(atender) {
  const servidor = createServer(async (req, res) => {
    const responder = (status, dados) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(dados));
    };
    try {
      const partes = [];
      let bytes = 0;
      for await (const parte of req) {
        bytes += parte.length;
        if (bytes > 1024 * 1024) return responder(413, {});
        partes.push(parte);
      }
      const body = bytes ? JSON.parse(Buffer.concat(partes).toString('utf8')) : undefined;
      const url = new URL(req.url, 'http://127.0.0.1');
      await atender({ url, method: req.method, headers: req.headers, body, responder });
      if (!res.writableEnded) responder(404, {});
    } catch {
      if (!res.headersSent) responder(500, {});
      else res.destroy();
    }
  });
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const porta = String(servidor.address().port);
  return {
    porta,
    async close() {
      const encerrado = once(servidor, 'close');
      servidor.close();
      servidor.closeAllConnections();
      await encerrado;
    },
  };
}
