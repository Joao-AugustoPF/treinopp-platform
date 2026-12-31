import type { Api } from 'src/lib/treinopp';

export type AcaoMatricula = Api['PedidoMatricula']['acao'];
export type Regras = Api['RegrasMatricula'];

export const acoes = {
  trancar: { nome: 'Trancar', icone: 'solar:lock-keyhole-bold-duotone' },
  congelar: { nome: 'Congelar', icone: 'solar:calendar-bold-duotone' },
  reativar: { nome: 'Reativar', icone: 'solar:play-circle-linear' },
  transferir: { nome: 'Transferir', icone: 'solar:users-group-rounded-bold-duotone' },
  trocar: { nome: 'Trocar plano', icone: 'solar:restart-bold' },
} as const;

export function acoesDisponiveis(
  assinatura: Api['Assinatura'],
  regras: Regras,
  papel: string,
  outraUnidade: boolean
) {
  const opcoes: AcaoMatricula[] = [];
  if (assinatura.canceladaEm || (papel !== 'OWNER' && !(papel === 'SUPPORT' && regras.recepcao)))
    return opcoes;
  if (assinatura.pausa) {
    if (assinatura.pausa === 'trancar' || regras.retornoAntecipado) opcoes.push('reativar');
    return opcoes;
  }
  if (!assinatura.ativa) return opcoes;
  if (regras.trancar) opcoes.push('trancar');
  if (regras.congelar) opcoes.push('congelar');
  if (regras.transferirAluno || (regras.transferirUnidade && papel === 'OWNER' && outraUnidade))
    opcoes.push('transferir');
  if (regras.trocarPlano) opcoes.push('trocar');
  return opcoes;
}

export function situacao(a: Api['Assinatura'], hoje: string) {
  if (a.encerramento === 'transferir') return 'Transferida';
  if (a.encerramento === 'trocar') return 'Plano substituído';
  if (a.pausa === 'trancar') return 'Trancada';
  if (a.pausa === 'congelar') return 'Congelada';
  if (a.ativa) return a.canceladaEm ? 'Encerramento agendado' : 'Ativa';
  return !a.canceladaEm && a.inicio > hoje ? 'Agendada' : 'Encerrada';
}

export function validarLimites(r: Regras) {
  if (!Number.isInteger(r.minimoDias) || r.minimoDias < 1 || r.minimoDias > 3650)
    return 'O mínimo deve ser de 1 a 3.650 dias.';
  if (
    !Number.isInteger(r.maximoDias) ||
    r.maximoDias > 3650 ||
    (r.maximoDias !== 0 && r.maximoDias < r.minimoDias)
  )
    return 'Use um máximo entre o mínimo e 3.650 dias ou zero para remover o limite da academia.';
  if (!Number.isInteger(r.limitePausas) || r.limitePausas < 0 || r.limitePausas > 1200)
    return 'Informe de 0 a 1.200 pausas por matrícula.';
  return '';
}
