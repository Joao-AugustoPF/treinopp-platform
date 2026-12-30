export function diasValidos(value: string) {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 365;
}
export function descricaoDias(dias: number) {
  return `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}
export function descricaoAlunos(total: number) {
  return `${total} ${total === 1 ? 'aluno' : 'alunos'}`;
}
export function alunoIdValido(value: string | null) {
  return value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? value : null;
}
export function paginaAcompanhamento(value: string | null) {
  return value && /^\d{1,6}$/.test(value) ? Number(value) : 0;
}

export function estadoPaginaAcompanhamento(page: number, quantidade: number) {
  if (quantidade > 0) return 'comResultados';
  return page > 0 ? 'voltarAoInicio' : 'vazia';
}

export function caminhoAcompanhamento({
  dias,
  page,
  aluno,
  origem,
  historicoPage,
}: {
  dias: number;
  page: number;
  aluno?: string;
  origem?: string | null;
  historicoPage?: number;
}) {
  if (!diasValidos(String(dias)) || paginaAcompanhamento(String(page)) !== page)
    throw new Error('Filtro de acompanhamento inválido.');
  if (aluno !== undefined && alunoIdValido(aluno) !== aluno) throw new Error('Aluno inválido.');
  const params = new URLSearchParams({ dias: String(dias), page: String(page) });
  if (aluno) {
    params.set('alunoId', aluno);
    if (origem === 'alunos') params.set('origem', origem);
    if (historicoPage && paginaAcompanhamento(String(historicoPage)) === historicoPage)
      params.set('historicoPage', String(historicoPage));
  }
  return '/acompanhamento/?' + params.toString();
}
export function mostrarAtividade(value: string | null, fuso: string) {
  if (!value) return 'Nunca treinou';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: fuso,
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(value));
  } catch {
    return 'Data ou fuso indisponível';
  }
}
export function mostrarData(value: string | null) {
  if (!value) return 'Não informado';
  const partes = value.split('-');
  return partes.length === 3 ? partes.reverse().join('/') : value;
}
