import { ApiError, errorMessage } from '../../lib/treinopp';

export function erroComunicacao(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401:
        return 'Sua sessão expirou. Entre novamente.';
      case 403:
        return 'Você não tem permissão para esta operação.';
      case 404:
        return 'O recurso não foi encontrado. Atualize a lista.';
      case 409:
        return 'O recurso mudou ou a operação entrou em conflito. Atualize e tente novamente.';
      case 503:
        return 'Serviço indisponível. Tente novamente.';
      default:
        return error.message;
    }
  }
  return errorMessage(error);
}
