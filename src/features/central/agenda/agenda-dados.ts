export function consultaAgendaCentral(
  papel: string,
  treinadorId: number | null | undefined,
  agora: number,
  pagina: number
) {
  if (papel !== 'OWNER' && papel !== 'TRAINER') return null;
  if (
    papel === 'TRAINER' &&
    (!treinadorId || !Number.isSafeInteger(treinadorId) || treinadorId < 1)
  )
    return null;
  const query = new URLSearchParams({
    inicio: new Date(agora).toISOString(),
    fim: new Date(agora + 30 * 86400000).toISOString(),
    proximas: 'true',
    page: String(pagina),
    pageSize: '10',
  });
  if (papel === 'TRAINER') query.set('treinadorId', String(treinadorId));
  return query.toString();
}

export function ocupacaoAula(capacidade: number, vagas: number) {
  return Math.max(0, capacidade - Math.max(0, vagas));
}

export function podeCriarAulaCentral(papel: string) {
  return papel === 'OWNER';
}
