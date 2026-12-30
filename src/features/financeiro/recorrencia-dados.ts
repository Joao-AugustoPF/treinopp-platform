import { request, academyPath } from '../../lib/treinopp';

import type { Api } from '../../lib/treinopp';

export function consultarOuIniciarRecorrencia(
  academia: string,
  assinatura: number,
  metodo: 'GET' | 'POST'
) {
  return request<Api['RecorrenciaMercadoPago']>(
    academyPath(academia, '/assinaturas/' + assinatura + '/recorrencia'),
    {
      method: metodo,
    }
  );
}

export function cancelarRecorrencia(academia: string, assinatura: number) {
  return request<void>(academyPath(academia, '/assinaturas/' + assinatura + '/recorrencia'), {
    method: 'DELETE',
  });
}
