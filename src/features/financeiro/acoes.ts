export type AcaoFinanceira =
  { tipo: 'assinatura' } | { tipo: 'cancelar' | 'gerar' | 'baixar' | 'estornar'; id: number };
