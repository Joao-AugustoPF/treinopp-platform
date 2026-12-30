import type { Api } from 'src/lib/treinopp';

import { varAlpha } from 'minimal-shared/utils';

import { Box, Card, Typography, LinearProgress } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { moeda } from 'src/features/caixa/caixa-regras';

import { Iconify } from 'src/components/iconify';

import { escalaCaixa, chaveEventoDashboard } from '../dashboard-data';

import type { ocupacaoAula, DashboardEvent } from '../dashboard-data';

// Adaptado de Minimal.cc · analytics-widget-summary
export function AnalyticsWidgetSummary({
  titulo,
  total,
  href,
  icon,
  cor,
  descricao,
}: {
  titulo: string;
  total: number;
  href: string;
  icon: string;
  cor: 'primary' | 'info' | 'warning' | 'success';
  descricao?: string;
}) {
  return (
    <Card
      component={RouterLink}
      href={href}
      aria-label={
        descricao ? titulo + '. ' + descricao + '. ' + total.toLocaleString('pt-BR') : undefined
      }
      sx={{
        p: { xs: 1.5, md: 2 },
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        minHeight: 64,
        textDecoration: 'none',
        color: 'text.primary',
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
        height: 1,
        boxShadow: 'none',
        border: 1,
        borderColor: 'divider',
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <Box
        sx={(theme) => ({
          color: cor + '.main',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 36,
          height: 36,
          borderRadius: 1.5,
          bgcolor: varAlpha(theme.vars.palette[cor].mainChannel, 0.12),
          ...theme.applyStyles('dark', { color: theme.vars.palette[cor].light }),
        })}
      >
        <Iconify icon={icon} width={24} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography variant="h5">{total.toLocaleString('pt-BR')}</Typography>
        <Typography variant="subtitle2" color="text.secondary">
          {titulo}
        </Typography>
        {descricao && (
          <Typography variant="caption" color="text.secondary">
            {descricao}
          </Typography>
        )}
      </Box>
      <Box aria-hidden sx={{ color: 'text.secondary', display: 'flex' }}>
        <Iconify icon="solar:arrow-right-linear" width={18} />
      </Box>
    </Card>
  );
}

// Adaptado de Minimal.cc · course-reminders
export function CourseReminders({
  list,
}: {
  list: {
    event: DashboardEvent;
    horario: string;
    ocupacao: ReturnType<typeof ocupacaoAula>;
  }[];
}) {
  return (
    <Box component="ul" role="list" sx={{ display: 'grid', gap: 1, listStyle: 'none', p: 0, m: 0 }}>
      {list.map(({ event, horario, ocupacao }) => (
        <Box
          component="li"
          key={chaveEventoDashboard(event)}
          sx={{ display: 'flex', gap: 1.5, minWidth: 0 }}
        >
          <Box
            aria-hidden
            sx={{
              width: 6,
              height: 16,
              mt: 0.5,
              flexShrink: 0,
              borderRadius: 1,
              bgcolor: 'primary.main',
              opacity: 0.4,
            }}
          />
          <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle2" sx={{ lineHeight: 1.4 }}>
              {event.nome || 'Avaliação'}
            </Typography>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                color: 'text.secondary',
                mt: 0.25,
              }}
            >
              <Iconify icon="solar:clock-circle-bold-duotone" width={16} />
              <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
                {horario}
              </Typography>
              {event.local && (
                <Typography variant="caption" sx={{ overflowWrap: 'anywhere' }}>
                  · {event.local}
                </Typography>
              )}
            </Box>
            {ocupacao && (
              <Box
                sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.25, flexWrap: 'wrap' }}
              >
                <LinearProgress
                  aria-hidden
                  variant="determinate"
                  value={ocupacao.percentual}
                  sx={(theme) => ({
                    flex: '1 1 64px',
                    height: 4,
                    borderRadius: 1,
                    bgcolor: 'action.selected',
                    ...theme.applyStyles('dark', {
                      bgcolor: varAlpha(theme.vars.palette.grey['500Channel'], 0.24),
                      '& .MuiLinearProgress-bar': { bgcolor: 'primary.light' },
                    }),
                  })}
                />
                <Typography variant="caption" sx={{ lineHeight: 1.4 }}>
                  {ocupacao.ocupadas} de {ocupacao.capacidade} vagas ocupadas
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

// Adaptado de Minimal.cc · ecommerce-sales-overview
export function EcommerceSalesOverview({ dados }: { dados: Api['CaixaMensal'] }) {
  const valores = [
    ['Recebimentos', dados.recebimentosCentavos, 'success'],
    ['Despesas', dados.despesasCentavos, 'warning'],
    ['Estornos', dados.estornosCentavos, 'info'],
  ] as const;
  const escala = escalaCaixa(dados);
  const semMovimento = escala.every((valor) => valor === 0);
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {semMovimento ? (
        <Typography variant="body2" color="text.secondary">
          Nenhum recebimento, despesa ou estorno neste mês.
        </Typography>
      ) : (
        <>
          {valores.map(([titulo, valor, cor], index) => (
            <Box key={titulo}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 1,
                  flexWrap: 'wrap',
                  mb: 0.5,
                }}
              >
                <Typography variant="subtitle2">{titulo}</Typography>
                <Typography variant="body2">{moeda(valor)}</Typography>
              </Box>
              <LinearProgress
                aria-hidden
                variant="determinate"
                value={escala[index]}
                color={cor}
                sx={{
                  height: 4,
                  borderRadius: 1,
                  bgcolor: 'action.selected',
                  '& .MuiLinearProgress-bar': { borderRadius: 1 },
                }}
              />
            </Box>
          ))}
        </>
      )}
      {!semMovimento && (
        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
          <Typography variant="caption" color="text.secondary">
            Saldo líquido
          </Typography>
          <Typography
            variant="h4"
            color={dados.saldoLiquidoCentavos < 0 ? 'error.main' : 'text.primary'}
          >
            {moeda(dados.saldoLiquidoCentavos)}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
