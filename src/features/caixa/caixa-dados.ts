import { request, academyPath } from '../../lib/treinopp';
import { consultaMes, consultaPagina } from './caixa-regras';

import type { Api, Page } from '../../lib/treinopp';

export function consultarCaixa(academia: string, mes: string) {
  return request<Api['CaixaMensal']>(academyPath(academia, '/caixa?' + consultaMes(mes)));
}

export function consultarDespesas(academia: string, mes: string, pagina: number) {
  return request<Page<Api['Despesa']>>(
    academyPath(academia, '/despesas?' + consultaMes(mes) + '&' + consultaPagina(pagina))
  );
}

export function criarDespesa(academia: string, dados: Api['DespesaEntrada'], chave: string) {
  return request<Api['IdDespesa']>(academyPath(academia, '/despesas'), {
    method: 'POST',
    body: dados,
    idempotencyKey: chave,
  });
}

export function cancelarDespesa(academia: string, id: number) {
  return request<void>(academyPath(academia, '/despesas/' + id), { method: 'DELETE' });
}

export function consultarFiscal(academia: string) {
  return request<Api['ConfiguracaoFiscal']>(academyPath(academia, '/fiscal/configuracao'));
}

export async function cadastrarEmissor(
  academia: string,
  prestador: Api['PrestadorFiscal'],
  certificado: File,
  senha: string,
  confirmarProducao: boolean
) {
  const arquivo = await new Promise<string>((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).split(',')[1]);
    leitor.onerror = () => reject(new Error('Não foi possível ler o certificado.'));
    leitor.readAsDataURL(certificado);
  });
  return request<void>(academyPath(academia, '/fiscal/emissor'), {
    method: 'PUT',
    body: { prestador, arquivo, senha, confirmarProducao } satisfies Api['EntradaEmissorFiscal'],
  });
}

export function salvarFiscal(academia: string, dados: Api['EntradaConfiguracaoFiscal']) {
  return request<Api['ConfiguracaoFiscal']>(academyPath(academia, '/fiscal/configuracao'), {
    method: 'PUT',
    body: dados,
  });
}

export function consultarNotas(
  academia: string,
  pagina: number,
  situacao: Parameters<typeof consultaPagina>[1]
) {
  return request<Page<Api['NotaFiscal']>>(
    academyPath(academia, '/fiscal/notas?' + consultaPagina(pagina, situacao))
  );
}

export function reprocessarNota(academia: string, id: number) {
  return request<Api['NotaFiscal']>(academyPath(academia, '/fiscal/notas/' + id + '/reprocessar'), {
    method: 'POST',
  });
}
