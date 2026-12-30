import { ApiError, errorMessage } from 'src/lib/treinopp';

export function mensagemAulas(error: unknown) {
  if (!(error instanceof ApiError)) return errorMessage(error);
  switch (error.status) {
    case 0:
      return 'Falha de conexão. Tente novamente.';
    case 401:
      return 'Sua sessão expirou. Entre novamente.';
    case 403:
      return 'Seu vínculo não permite esta operação nesta academia.';
    case 404:
      return 'A aula ou reserva não foi encontrada nesta academia.';
    case 409:
      return 'A operação conflita com a agenda, a lotação ou os limites do aluno. Confira os dados atualizados.';
    case 503:
      return 'Serviço indisponível. Tente novamente.';
    default:
      return error.message;
  }
}
