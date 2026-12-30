export function precoDigitadoEmReais(texto: string): number {
  const normalizado = texto.trim();
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(normalizado)) return NaN;
  const [inteiros, decimais = ''] = normalizado.split(/[,.]/);
  const centavos = Number(inteiros + decimais.padEnd(2, '0'));
  if (!Number.isSafeInteger(centavos) || centavos <= 0) return NaN;
  const valor = centavos / 100;
  return Math.round(valor * 100) === centavos ? valor : NaN;
}
