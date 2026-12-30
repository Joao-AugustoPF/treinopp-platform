export function normalizarEntradaBR(valor: string, tipo: 'cpf' | 'cep' | 'telefone') {
  const texto = valor.trim();
  const permitido = tipo === 'telefone' ? /^\+?[\d\s().-]*$/ : /^[\d\s.-]*$/;
  if (!permitido.test(texto)) return null;
  return (tipo === 'telefone' && texto.startsWith('+') ? '+' : '') + texto.replace(/\D/g, '');
}

export function formatarCpf(valor: string) {
  if (!/^[\d.\s-]*$/.test(valor)) return valor;
  const d = valor.replace(/\D/g, '');
  if (d.length > 11) return d;
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/(\.\d{3})(\d)/, '$1.$2')
    .replace(/(\.\d{3})(\d)/, '$1-$2');
}

export function formatarCep(valor: string) {
  if (!/^[\d\s-]*$/.test(valor)) return valor;
  const d = valor.replace(/\D/g, '');
  return d.length > 8 ? d : d.replace(/^(\d{5})(\d)/, '$1-$2');
}

export function formatarTelefone(valor: string): string {
  if (!/^\+?[\d\s().-]*$/.test(valor.trim())) return valor;
  const internacional = valor.trim().startsWith('+');
  const d = valor.replace(/\D/g, '');
  if (!internacional && (d.length === 12 || d.length === 13) && d.startsWith('55')) {
    return '55 ' + formatarTelefone(d.slice(2));
  }
  if (!internacional && d.length > 11) return valor;
  if (internacional && d.length > 13 && d.startsWith('55')) return valor;
  if (internacional && !d.startsWith('55')) return '+' + d;
  const brasil = internacional && d.startsWith('55') && d.length > 2;
  const numero = brasil ? d.slice(2) : d;
  const prefixo = brasil ? '+55 ' : internacional && !brasil ? '+' : '';
  if (numero.length > 11) return prefixo + numero;
  if (numero.length <= 2) return prefixo + numero;
  const local = numero.slice(2);
  const corte = local.length > 8 ? 5 : 4;
  return (
    prefixo +
    '(' +
    numero.slice(0, 2) +
    ') ' +
    local.slice(0, corte) +
    (local.length > corte ? '-' + local.slice(corte) : '')
  );
}

export function telefoneCadastroValido(valor: string) {
  const v = valor.trim();
  if (!/^\+?[\d\s().-]+$/.test(v)) return false;
  const d = v.replace(/\D/g, '');
  if (v.startsWith('+') && !d.startsWith('55')) return d.length >= 10 && d.length <= 15;
  const numero = d.startsWith('55') && (v.startsWith('+') || d.length >= 12) ? d.slice(2) : d;
  return numero.length >= 10 && numero.length <= 11;
}

export function cpfValido(valor: string) {
  if (!valor.trim()) return true;
  const d = valor.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (let tamanho = 9; tamanho <= 10; tamanho++) {
    const soma = [...d.slice(0, tamanho)].reduce(
      (total, n, i) => total + Number(n) * (tamanho + 1 - i),
      0
    );
    if (Number(d[tamanho]) !== ((soma * 10) % 11) % 10) return false;
  }
  return true;
}
