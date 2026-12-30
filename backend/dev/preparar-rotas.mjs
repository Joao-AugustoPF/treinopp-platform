// Só os caminhos de página. O compilador prepara a rota sem sessão nem dados do usuário.
const rotas = ['/plans/list/', '/caixa/', '/aula/list/'];

export async function prepararRotas(porta, signal) {
  const falhas = [];
  for (const rota of rotas) {
    if (signal.aborted) break;
    try {
      const resposta = await fetch('http://127.0.0.1:' + porta + rota, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      });
      if (!resposta.ok) falhas.push(rota);
    } catch {
      if (!signal.aborted) falhas.push(rota);
    }
  }
  return falhas;
}
