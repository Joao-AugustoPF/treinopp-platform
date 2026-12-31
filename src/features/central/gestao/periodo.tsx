import { useState } from 'react';

import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';
import { dataCivilNoFuso } from 'src/features/gym-plans/financeiro-regras';

import { CampoData } from 'src/components/campos-br/campo-data';

export function usePeriodo() {
  const espaco = useEspacoAtual();
  const [periodo, mudar] = useState('');
  const [invalido, invalidar] = useState(false);
  const fuso = espaco.data?.fuso;
  const atual = fuso ? dataCivilNoFuso(new Date(), fuso).slice(0, 7) : '';
  const mes = periodo || atual;
  return {
    espaco,
    mes: invalido ? null : mes,
    campo: (
      <CampoData
        tipo="mes"
        label="Mês"
        size="small"
        required
        value={mes}
        onInvalido={invalidar}
        disableFuture
        onChange={(v) => {
          mudar(v);
          invalidar(false);
        }}
        sx={{ width: { xs: 1, sm: 190 } }}
      />
    ),
  };
}
