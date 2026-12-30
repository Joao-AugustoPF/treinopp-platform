export type AcaoExercicio = 'adicionar' | 'editar' | 'arquivar';

export function podeGerenciarExercicios(papel: string | undefined) {
  return papel === 'OWNER' || papel === 'TRAINER';
}

export function acoesExercicio(
  papel: string | undefined,
  selecionando: boolean,
  id: number,
  usados: number[]
): { acao: AcaoExercicio; desabilitada: boolean }[] {
  if (!podeGerenciarExercicios(papel)) return [];
  if (selecionando) return [{ acao: 'adicionar', desabilitada: usados.includes(id) }];
  return [
    { acao: 'editar', desabilitada: false },
    { acao: 'arquivar', desabilitada: false },
  ];
}

export function videoPrivadoId(academia: number | undefined, id: number | undefined) {
  return Number.isSafeInteger(academia) &&
    Number(academia) > 0 &&
    Number.isSafeInteger(id) &&
    Number(id) > 0
    ? id
    : undefined;
}
