import { ApiError, errorMessage } from 'src/lib/treinopp';

export function mensagemFinanceira(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401:
        return 'Sua sessão expirou. Entre novamente para continuar.';
      case 403:
        return 'Seu perfil não tem permissão para esta operação.';
      case 404:
        return 'O recurso não foi encontrado nesta academia. Atualize os dados.';
      case 409:
        if (error.code === 'conflito_matricula') return error.message;
        return 'Os dados mudaram ou a operação já foi realizada. Atualize e tente novamente.';
      case 503:
        return 'A integração está indisponível. Tente novamente mais tarde.';
      default:
        break;
    }
  }
  return errorMessage(error);
}
