import type { Api } from '../../lib/treinopp';

export type Configuracao = Api['ConfiguracaoAutomacaoWhatsApp'];
export type Regra = Api['RegraAutomacaoWhatsApp'];
export type Motivo = keyof Configuracao;
export const motivos: Motivo[] = ['inatividade', 'vencimento', 'atraso'];
export const nomes: Record<Motivo, string> = {
  inatividade: 'Aluno sem atividade',
  vencimento: 'Aviso de vencimento',
  atraso: 'Mensalidade em atraso',
};
export function erroRegra(regra: Regra, motivo: Motivo, oficial: boolean): string | null {
  if (
    !Number.isInteger(regra.dias) ||
    regra.dias < (motivo === 'vencimento' ? 0 : 1) ||
    regra.dias > (motivo === 'vencimento' ? 30 : 365)
  )
    return 'Informe uma quantidade de dias válida.';
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(regra.horario)) return 'Informe um horário válido.';
  const restante = regra.texto
    .replaceAll('{nome}', '')
    .replaceAll(motivo === 'inatividade' ? '{dias}' : '{vencimento}', '');
  if (!regra.texto.trim() || [...regra.texto].length > 3000 || /[{}\0]/.test(restante))
    return 'Confira o texto e as variáveis permitidas.';
  const modelo =
    /^[a-z0-9_]{1,512}$/.test(regra.templateNome) &&
    /^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(regra.templateIdioma);
  if (
    (oficial && regra.ativa && !modelo) ||
    ((regra.templateNome || regra.templateIdioma) && !modelo)
  )
    return 'Informe nome e idioma do modelo aprovado na Cloud.';
  return null;
}
export function previa(regra: Regra, motivo: Motivo, nome: string, vencimento: string) {
  return regra.texto.replace(/\{nome\}|\{dias\}|\{vencimento\}/g, (marcador) =>
    marcador === '{nome}'
      ? nome
      : marcador === '{dias}' && motivo === 'inatividade'
        ? String(regra.dias)
        : marcador === '{vencimento}' && motivo !== 'inatividade'
          ? vencimento
          : marcador
  );
}
export function contatoElegivel(telefone: string, atual: string) {
  return /^\+[1-9]\d{9,14}$/.test(telefone) && telefone === atual;
}

export type EscolhaConsentimento = '' | 'autorizar' | 'revogar';
export function podeRevisarConsentimento(
  escolha: EscolhaConsentimento,
  telefone: string,
  atual: string,
  prova: string,
  ocupado: boolean
) {
  return !!escolha && contatoElegivel(telefone, atual) && !!prova.trim() && !ocupado;
}

export function dataNoFuso(data: string, fuso: string) {
  const instante = new Date(data);
  if (Number.isNaN(instante.getTime())) return 'Data indisponível';
  return instante.toLocaleString('pt-BR', { timeZone: fuso });
}

export function descricaoEnvio(situacao: Api['EnvioAutomacaoWhatsApp']['situacao']) {
  const descricoes = {
    pendente: 'Pendente · aguardando processamento',
    enviada: 'Enviada',
    falha: 'Falha no envio',
    incerta: 'Envio incerto · confira no canal antes de qualquer ação',
    cancelada: 'Cancelada · condições de envio não atendidas',
  };
  return descricoes[situacao];
}
export function alunoIdValido(valor: string | null) {
  return valor && /^[1-9]\d*$/.test(valor) && Number.isSafeInteger(Number(valor))
    ? Number(valor)
    : null;
}
export function podeExecutar(confirmado: boolean, ocupado: boolean) {
  return confirmado && !ocupado;
}

export function chaveConsentimento(aluno: number, telefone: string) {
  return JSON.stringify([aluno, telefone]);
}

export function alterarRegra(
  config: Configuracao,
  ocupado: boolean,
  motivo: Motivo,
  campo: keyof Regra,
  valor: string | boolean | number
): Configuracao {
  return ocupado ? config : { ...config, [motivo]: { ...config[motivo], [campo]: valor } };
}
