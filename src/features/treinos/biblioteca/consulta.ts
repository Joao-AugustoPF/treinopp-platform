export function consultaBiblioteca(
  page: number,
  size: number,
  busca: string,
  musculo: string,
  equipamento: string,
  dificuldade: string,
  destaques: string
) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(size), destaques });
  for (const [chave, valor] of Object.entries({
    q: busca.trim(),
    musculo,
    equipamento,
    dificuldade,
  })) {
    if (valor) params.set(chave, valor);
  }
  return params.toString();
}
