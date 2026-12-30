'use client';

import { Indicador } from 'src/components/indicadores/indicador';
import { proporcaoIndicador } from 'src/components/indicadores/proporcao';
import { BarraIndicadores } from 'src/components/indicadores/barra-indicadores';

import { tipoAvisoLabel } from './aviso-item';
import { type CaixaAvisos, formatarQuantidadeAvisos } from './regras';

const tipos = [
  { tipo: 'info', icon: 'solar:info-circle-bold-duotone', cor: 'info.main' },
  { tipo: 'success', icon: 'solar:check-circle-bold-duotone', cor: 'success.main' },
  { tipo: 'warning', icon: 'solar:shield-warning-bold', cor: 'warning.main' },
  { tipo: 'error', icon: 'solar:close-circle-bold-duotone', cor: 'error.main' },
] as const;

export function ResumoAvisos({ resumo }: { resumo?: CaixaAvisos }) {
  const total = resumo?.total;
  const itens = [
    { titulo: 'Total', valor: total, icon: 'solar:bell-bold', cor: 'primary.main' },
    ...tipos.map(({ tipo, icon, cor }) => ({
      titulo: tipoAvisoLabel[tipo],
      valor: resumo?.porTipo[tipo],
      icon,
      cor,
    })),
  ];
  return (
    <BarraIndicadores titulo="Indicadores de avisos">
      {itens.map((item) => (
        <Indicador
          key={item.titulo}
          titulo={item.titulo}
          icon={item.icon}
          cor={item.cor}
          percent={proporcaoIndicador(item.valor, total)}
          valor={formatarQuantidadeAvisos(item.valor)}
        />
      ))}
    </BarraIndicadores>
  );
}
