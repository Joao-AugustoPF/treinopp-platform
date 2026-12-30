import type { Api } from 'src/lib/treinopp';

import { pages, request, academyPath } from 'src/lib/treinopp';

export function consultarAluno(academia: string, aluno: number) {
  if (!Number.isSafeInteger(aluno) || aluno < 1) throw new Error('Aluno inválido.');
  return Promise.all([
    pages<Api['Assinatura']>(academyPath(academia, '/alunos/' + aluno + '/assinaturas')),
    pages<Api['Mensalidade']>(academyPath(academia, '/alunos/' + aluno + '/mensalidades')),
  ]);
}

export function consultarPagamentos(academia: string, mensalidade: number) {
  return pages<Api['Pagamento']>(
    academyPath(academia, '/mensalidades/' + mensalidade + '/pagamentos')
  );
}

export function criarAssinatura(academia: string, dados: Api['NovaAssinatura']) {
  return request<Api['Identificador']>(academyPath(academia, '/assinaturas'), {
    method: 'POST',
    body: dados,
  });
}

export function encerrarAssinatura(academia: string, id: number) {
  return request<void>(academyPath(academia, '/assinaturas/' + id), { method: 'DELETE' });
}

export function gerarMensalidade(academia: string, id: number, dados: Api['Competencia']) {
  return request<Api['Identificador']>(
    academyPath(academia, '/assinaturas/' + id + '/mensalidades'),
    { method: 'POST', body: dados }
  );
}

export function baixarMensalidade(academia: string, id: number, dados: Api['Baixa']) {
  return request<Api['Identificador']>(
    academyPath(academia, '/mensalidades/' + id + '/pagamentos'),
    { method: 'POST', body: dados }
  );
}

export function estornarPagamento(academia: string, id: number, dados: Api['Estorno']) {
  return request<void>(academyPath(academia, '/pagamentos/' + id + '/estorno'), {
    method: 'POST',
    body: dados,
  });
}

export function solicitarCheckout(academia: string, id: number) {
  return request<Api['UrlMercadoPago']>(
    academyPath(academia, '/mensalidades/' + id + '/checkout'),
    { method: 'POST' }
  );
}
