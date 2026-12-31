import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Card,
  Stack,
  Table,
  TableRow,
  TableCell,
  TableHead,
  TableBody,
  Typography,
  LinearProgress,
  TableContainer,
} from '@mui/material';

import { moeda } from 'src/features/caixa/caixa-regras';

import { Iconify } from 'src/components/iconify';

import { Redes } from './redes';
import { usePeriodo } from './periodo';
import { CabecalhoCentral } from '../layout';
import { Erro, useCentral } from './consulta';
import { proporcao, consolidar } from './regras';

export function Relatorios({ rede }: { rede: boolean }) {
  const { espaco, mes, campo } = usePeriodo();
  const [id, escolher] = useState(0);
  const grupos = useCentral<Api['CentralRedes']>(rede ? '/redes' : null);
  const ativa = grupos.data?.redes.find((g) => g.id === id) ?? grupos.data?.redes[0];
  if (espaco.error) return <Erro erro={espaco.error} repetir={espaco.mutate} />;
  if (grupos.error) return <Erro erro={grupos.error} repetir={grupos.mutate} />;
  if (!espaco.data || (rede && !grupos.data))
    return <LinearProgress aria-label="Carregando unidades" />;
  const pronto = !rede || !!ativa?.unidades.length;
  return (
    <Stack spacing={2.5}>
      <CabecalhoCentral
        titulo={rede ? 'Redes de academias' : 'Desempenho mensal'}
        detalhe={rede ? undefined : espaco.data.nome}
      >
        {pronto && campo}
      </CabecalhoCentral>
      {rede && grupos.data && (
        <Redes
          academia={espaco.data.id}
          dados={grupos.data}
          ativa={ativa}
          escolher={escolher}
          recarregar={grupos.mutate}
        />
      )}
      {mes && pronto && <Indicadores mes={mes} rede={ativa} />}
    </Stack>
  );
}

function Indicadores({ mes, rede }: { mes: string; rede?: Api['CentralRede'] }) {
  const { data, error, mutate, isValidating } = useCentral<Api['CentralRelatorio']>(
    '/relatorios?mes=' + mes + (rede ? '&redeId=' + rede.id : ''),
    rede?.unidades
  );
  if (error) return <Erro erro={error} repetir={mutate} />;
  if (!data || (rede && isValidating))
    return <LinearProgress aria-label="Calculando indicadores" />;
  const t = consolidar(data.unidades);
  const receita = t.mensalidadesCentavos + t.vendasCentavos;
  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2,minmax(0,1fr))',
            md: 'repeat(3,minmax(0,1fr))',
          },
        }}
      >
        <Card
          sx={{
            gridColumn: { sm: 'span 2' },
            p: { xs: 2.5, md: 3 },
            background: 'linear-gradient(120deg,#152d52,#1457af)',
            color: 'common.white',
          }}
        >
          <Typography variant="subtitle2">Faturamento após estornos</Typography>
          <Typography
            variant="h3"
            component="p"
            sx={{ my: 1, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
          >
            {moeda(receita)}
          </Typography>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 3, mt: 2 }}>
            {(
              [
                ['Mensalidades', t.mensalidadesCentavos],
                ['Produtos', t.vendasCentavos],
              ] as const
            ).map(([label, valor]) => (
              <Box key={label}>
                <Typography variant="caption" sx={{ opacity: 0.9 }}>
                  {label}
                </Typography>
                <Typography variant="subtitle1">{moeda(valor)}</Typography>
              </Box>
            ))}
          </Stack>
        </Card>
        <Indicador
          titulo="Inadimplência"
          n={t.emAtraso}
          base={t.vencidas}
          detalhe={t.emAtraso + ' de ' + t.vencidas + ' vencidas · ' + moeda(t.atrasoCentavos)}
          cor="warning"
        />
        <Indicador
          titulo="Retenção"
          n={t.retidos}
          base={t.base}
          detalhe={t.retidos + ' de ' + t.base + ' permaneceram'}
          cor="success"
        />
        <Indicador
          titulo="Evasão"
          n={t.base - t.retidos}
          base={t.base}
          detalhe={t.base - t.retidos + ' de ' + t.base + ' saíram'}
          cor="error"
        />
        <Indicador
          titulo="Ocupação"
          n={t.reservas}
          base={t.vagas}
          detalhe={t.reservas + ' de ' + t.vagas + ' vagas · ' + t.aulas + ' aulas'}
          cor="primary"
        />
      </Box>
      {rede && (
        <Card>
          <Typography component="h3" variant="h6" sx={{ p: 2.5 }}>
            Por unidade
          </Typography>
          <TableContainer
            role="region"
            aria-label="Comparação por unidade"
            tabIndex={0}
            sx={{ overflowX: 'auto' }}
          >
            <Table size="small" aria-label="Indicadores por unidade" sx={{ minWidth: 730 }}>
              <TableHead>
                <TableRow>
                  {['Academia', 'Faturamento', 'Em atraso', 'Retenção', 'Evasão', 'Ocupação'].map(
                    (label, i) => (
                      <TableCell key={label} align={i ? 'right' : 'left'}>
                        {label}
                      </TableCell>
                    )
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {data.unidades.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell
                      component="th"
                      scope="row"
                      sx={{ maxWidth: 210, overflowWrap: 'anywhere' }}
                    >
                      {u.nome}
                    </TableCell>
                    <TableCell align="right">
                      {moeda(u.mensalidadesCentavos + u.vendasCentavos)}
                    </TableCell>
                    <TableCell align="right">
                      {moeda(u.atrasoCentavos)} · {proporcao(u.emAtraso, u.vencidas)}
                    </TableCell>
                    <TableCell align="right">{proporcao(u.retidos, u.base)}</TableCell>
                    <TableCell align="right">{proporcao(u.base - u.retidos, u.base)}</TableCell>
                    <TableCell align="right">{proporcao(u.reservas, u.vagas)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
      <Card
        component="details"
        sx={{
          p: 2.5,
          color: 'text.secondary',
          typography: 'body2',
          '& summary': { cursor: 'pointer', fontWeight: 600 },
        }}
      >
        <summary>Como os indicadores são calculados</summary>
        <Box component="ul" sx={{ pl: 2.5 }}>
          <li>
            Recebimentos de mensalidades e vendas menos estornos no mês, no fuso de cada unidade.
          </li>
          <li>
            Inadimplência considera mensalidades vencidas no mês e ainda em aberto no fechamento ou
            hoje.
          </li>
          <li>
            Retenção e evasão acompanham quem tinha assinatura na véspera do mês até o último dia ou
            hoje.
          </li>
          <li>
            Ocupação considera reservas ativas e vagas de aulas não canceladas, inclusive futuras do
            mês.
          </li>
          {rede && (
            <li>
              As taxas usam as bases somadas. Um aluno presente em duas unidades conta em ambas.
            </li>
          )}
        </Box>
      </Card>
    </>
  );
}

function Indicador({
  titulo,
  n,
  base,
  detalhe,
  cor,
}: {
  titulo: string;
  n: number;
  base: number;
  detalhe: string;
  cor: 'primary' | 'warning' | 'success' | 'error';
}) {
  return (
    <Card sx={{ p: 2.5 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle2" color="text.secondary">
          {titulo}
        </Typography>
        <Iconify
          icon={
            {
              primary: 'solar:calendar-bold-duotone',
              warning: 'solar:clock-circle-bold-duotone',
              success: 'solar:users-group-rounded-bold-duotone',
              error: 'solar:chart-2-bold-duotone',
            }[cor]
          }
          width={25}
          sx={{ color: cor + '.main' }}
        />
      </Stack>
      <Typography variant="h4" component="p" sx={{ my: 1 }}>
        {proporcao(n, base)}
      </Typography>
      <LinearProgress
        aria-label={titulo}
        variant="determinate"
        color={cor}
        value={base ? (100 * n) / base : 0}
        sx={{ mb: 1, height: 6 }}
      />
      <Typography variant="body2" color="text.secondary">
        {base ? detalhe : 'Sem base no período'}
      </Typography>
    </Card>
  );
}
