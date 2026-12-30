export function proporcaoIndicador(valor?: number, total?: number) {
  return total && valor ? (100 * valor) / total : 0;
}
