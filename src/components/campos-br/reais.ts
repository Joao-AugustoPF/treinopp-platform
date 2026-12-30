export function normalizarReais(texto: string): string {
  const limpo = texto.trim();
  if (/^R\$\s*/.test(limpo) || /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(limpo)) {
    const semSimbolo = limpo.replace(/^R\$\s*/, '');
    if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(semSimbolo)) return semSimbolo.replace(/\./g, '');
    if (/^\d+(?:,\d{1,2})?$/.test(semSimbolo)) return semSimbolo;
    return limpo;
  }
  return limpo;
}

export function textoReaisEmEdicao(texto: string): string {
  if (
    /^\s*R\$\s*(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?\s*$/.test(texto) ||
    /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(texto)
  )
    return normalizarReais(texto);
  return texto;
}

export function editarReaisExibidos(anterior: string, novo: string, cursor: number) {
  const separadores = new Set<number>();
  if (/^\d{1,3}(?:\.\d{3})+,\d{2}$/.test(anterior) && novo.includes(',')) {
    let inicio = 0;
    while (inicio < anterior.length && inicio < novo.length && anterior[inicio] === novo[inicio])
      inicio++;
    let fim = 0;
    while (
      fim < anterior.length - inicio &&
      fim < novo.length - inicio &&
      anterior[anterior.length - 1 - fim] === novo[novo.length - 1 - fim]
    )
      fim++;
    const virgulaPreservada =
      anterior.indexOf(',') < inicio || anterior.indexOf(',') >= anterior.length - fim;
    for (let i = 0; virgulaPreservada && i < anterior.length; i++) {
      if (anterior[i] !== '.') continue;
      if (i < inicio) separadores.add(i);
      else if (i >= anterior.length - fim) separadores.add(novo.length - (anterior.length - i));
    }
  }
  const semSeparadores = Array.from(novo)
    .filter((_, i) => !separadores.has(i))
    .join('');
  const texto = textoReaisEmEdicao(semSeparadores);
  const removidosAntes = [...separadores].filter((i) => i < cursor).length;
  const normalizados = semSeparadores.length - texto.length;
  return {
    texto,
    cursor: Math.max(0, Math.min(texto.length, cursor - removidosAntes - normalizados)),
  };
}

export function formatarReaisDigitados(texto: string): string {
  const normalizado = normalizarReais(texto);
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(normalizado)) return texto;
  const [inteiros, decimais = ''] = normalizado.split(/[,.]/);
  const centavos = Number(inteiros + decimais.padEnd(2, '0'));
  if (!Number.isSafeInteger(centavos) || centavos <= 0) return texto;
  return `${inteiros.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${decimais.padEnd(2, '0')}`;
}
