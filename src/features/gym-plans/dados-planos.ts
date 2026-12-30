import type { Api } from 'src/lib/treinopp';

import { request, academyPath } from 'src/lib/treinopp';

import { operacaoPlano } from './financeiro-regras';

export { dadosPlano, planoParaGrade } from './financeiro-regras';

export async function salvarPlano(academia: string, dados: Api['AtualizarPlano'], id?: string) {
  const { recurso, method } = operacaoPlano(id);
  return request<Api['Identificador'] | undefined>(academyPath(academia, recurso), {
    method,
    body: dados,
  });
}
