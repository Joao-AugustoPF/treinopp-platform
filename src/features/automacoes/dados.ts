import { request, type Api, type Page, academyPath } from '../../lib/treinopp';

export function baseAutomacao(academia: number) {
  return academyPath(academia, '/whatsapp');
}
export function consultarAlunos(academia: number, busca: string, pagina: number) {
  return request<Page<Api['Aluno']>>(
    baseAcademia(academia) +
      '/alunos?q=' +
      encodeURIComponent(busca) +
      '&page=' +
      pagina +
      '&pageSize=20'
  );
}
function baseAcademia(academia: number) {
  return academyPath(academia);
}
export function consultarConsentimento(academia: number, aluno: number) {
  return request<Api['ConsentimentoWhatsApp']>(baseAutomacao(academia) + '/consentimento/' + aluno);
}
export function salvarConsentimento(
  academia: number,
  aluno: number,
  body: Api['EntradaConsentimentoWhatsApp']
) {
  return request<Api['ConsentimentoWhatsApp']>(
    baseAutomacao(academia) + '/consentimento/' + aluno,
    { method: 'PUT', body }
  );
}
