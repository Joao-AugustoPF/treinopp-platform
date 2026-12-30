export function filtrarPlanosPorDuracao<T extends { Duracao: number }>(
  planos: T[],
  minimo?: number,
  maximo?: number
): T[] {
  return planos.filter(
    (plano) =>
      (minimo === undefined || plano.Duracao >= minimo) &&
      (maximo === undefined || plano.Duracao <= maximo)
  );
}
