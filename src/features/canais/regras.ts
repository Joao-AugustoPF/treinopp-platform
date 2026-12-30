export function provedorInicial(canal: {
  disponivelEvolution: boolean;
  disponivelOficial: boolean;
  provedor?: string;
}) {
  if (canal.provedor === 'evolution' && canal.disponivelEvolution) return 'evolution';
  if (canal.provedor === 'oficial' && canal.disponivelOficial) return 'oficial';
  return canal.disponivelEvolution ? 'evolution' : canal.disponivelOficial ? 'oficial' : undefined;
}

export function qrValido(valor: unknown): valor is string {
  if (typeof valor !== 'string' || valor.length > 524310) return false;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(valor);
  if (!match || match[1].length % 4 !== 0) return false;
  try {
    const bytes = atob(match[1]);
    return (
      bytes.length >= 24 &&
      bytes.slice(0, 8) === '\x89PNG\r\n\x1a\n' &&
      bytes.slice(12, 16) === 'IHDR'
    );
  } catch {
    return false;
  }
}

export function dadosOficiais(wabaId: string, phoneNumberId: string, token: string) {
  if (
    !/^[1-9]\d{0,29}$/.test(wabaId) ||
    !/^[1-9]\d{0,29}$/.test(phoneNumberId) ||
    token.length < 8 ||
    token.length > 4096 ||
    !token.trim()
  )
    return undefined;
  return { wabaId, phoneNumberId, token };
}

export function dadosResposta(titulo: string, atalho: string, conteudo: string) {
  const nome = titulo.trim();
  const textoValido = (texto: string, limite: number) =>
    !!texto.trim() &&
    [...texto].length <= limite &&
    !/[\p{Cc}\p{Cf}]/u.test(texto.replace(/[\n\t]/g, ''));
  if (
    !textoValido(nome, 100) ||
    /[\n\t]/.test(nome) ||
    !textoValido(conteudo, 4096) ||
    (atalho && !/^\/?[A-Za-z0-9_-]{1,40}$/.test(atalho))
  )
    return undefined;
  return { titulo: nome, atalho: atalho || null, conteudo };
}

export function selecionarProvedor(valor: unknown): 'evolution' | 'oficial' | undefined {
  return valor === 'evolution' || valor === 'oficial' ? valor : undefined;
}

export function acaoPareamento(
  canal: {
    conectado: boolean;
    disponivelEvolution: boolean;
    provedor?: string;
    estado?: string;
  },
  aguardando: boolean
) {
  if (canal.conectado || canal.provedor !== 'evolution') return undefined;
  if (!canal.disponivelEvolution) return undefined;
  if (aguardando || canal.estado === 'criando' || canal.estado === 'conectando')
    return 'Renovar QR';
  return undefined;
}
