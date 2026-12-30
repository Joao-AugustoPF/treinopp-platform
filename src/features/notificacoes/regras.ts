import type { Api } from '../../lib/treinopp';
import type { UserRole } from '../../auth/session';

export type TipoAviso = Api['NovoComunicado']['tipo'];
export type CaixaAvisos = Api['PaginaAvisos'];

export function formatarQuantidadeAvisos(valor?: number) {
  if (valor === undefined) return 'Carregando...';
  return `${valor} ${valor === 1 ? 'aviso' : 'avisos'}`;
}

export function consultaAvisos(
  pagina: number,
  tamanho: number,
  busca = '',
  tipo = '',
  lida?: boolean
) {
  if (
    !Number.isSafeInteger(pagina) ||
    pagina < 0 ||
    !Number.isSafeInteger(tamanho) ||
    tamanho < 1 ||
    tamanho > 100
  )
    throw new Error('Paginação inválida.');
  const params = new URLSearchParams({ page: String(pagina), pageSize: String(tamanho) });
  if (busca.trim()) params.set('q', busca.trim().slice(0, 160));
  if (tipo) {
    if (!['info', 'warning', 'success', 'error'].includes(tipo)) throw new Error('Tipo inválido.');
    params.set('tipo', tipo);
  }
  if (lida !== undefined) params.set('lida', String(lida));
  return '?' + params.toString();
}

export function buscarPaginaAvisos<T>(
  buscar: (consulta: string) => Promise<T>,
  pagina: number,
  tamanho: number,
  busca = '',
  tipo = '',
  lida?: boolean
) {
  return buscar(consultaAvisos(pagina, tamanho, busca, tipo, lida));
}

export function podeEnviarComunicado(papel?: UserRole | '') {
  return papel === 'OWNER' || papel === 'SUPPORT';
}

export function comunicadoValido(
  titulo: string,
  mensagem: string,
  tipo: string
): Api['NovoComunicado'] {
  const body = { titulo: titulo.trim(), mensagem: mensagem.trim(), tipo };
  if (
    !body.titulo ||
    Array.from(body.titulo).length > 160 ||
    !body.mensagem ||
    Array.from(body.mensagem).length > 4000 ||
    /\0/.test(body.titulo + body.mensagem) ||
    !['info', 'warning', 'success', 'error'].includes(tipo)
  ) {
    throw new Error('Informe título, mensagem e tipo válidos.');
  }
  return { ...body, tipo: tipo as TipoAviso };
}

// A tentativa permanece válida até a confirmação ou até o conteúdo mudar.
export class TentativaComunicado {
  private anterior?: { conteudo: string; chave: string };

  chave(body: Api['NovoComunicado'], gerar: () => string) {
    const conteudo = JSON.stringify([body.titulo, body.mensagem, body.tipo]);
    if (this.anterior?.conteudo !== conteudo) this.anterior = { conteudo, chave: gerar() };
    return this.anterior.chave;
  }

  concluir() {
    this.anterior = undefined;
  }
}
