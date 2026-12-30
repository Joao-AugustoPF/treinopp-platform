import { fShortenNumber } from 'src/utils/format-number';

import { Indicador } from 'src/components/indicadores/indicador';

type Props = {
  icon: string;
  title: string;
  value: number;
  color: string;
  percent: number;
  descricao: string;
  carregando?: boolean;
};

export function AlunoCard({ title, icon, color, percent, value, descricao, carregando }: Props) {
  return (
    <Indicador
      titulo={title}
      icon={icon}
      cor={color}
      percent={percent}
      descricao={descricao}
      valor={
        carregando
          ? 'Carregando...'
          : `${fShortenNumber(value)} ${value === 1 ? 'aluno' : 'alunos'}`
      }
    />
  );
}
