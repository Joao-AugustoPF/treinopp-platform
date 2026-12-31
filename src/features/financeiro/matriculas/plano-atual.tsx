import type { Api } from 'src/lib/treinopp';

import { Box, Card, Stack, Typography, LinearProgress } from '@mui/material';

import { moeda } from 'src/features/caixa/caixa-regras';
import { duracaoEmMeses, formatarDataCivil } from 'src/features/gym-plans/financeiro-regras';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { situacao } from './regras';

type Props = {
  plano: Api['Assinatura'];
  hoje: string;
  acoes: React.ReactNode;
  pagamento: React.ReactNode;
  emAtraso: number;
};

function Vigencia({ plano, hoje }: Pick<Props, 'plano' | 'hoje'>) {
  const { inicio, fim } = plano;
  // Datas civis contadas em dias inteiros, inclusive o dia final do contrato.
  const dias = (de: string, ate: string) => (Date.parse(ate) - Date.parse(de)) / 86400000;
  const total = dias(inicio, fim) + 1;
  const usados = Math.max(0, Math.min(total, dias(inicio, hoje)));
  const faltam = total - usados;
  return (
    <Stack spacing={1.25}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', flexWrap: 'wrap', columnGap: 1, rowGap: 0.5 }}
      >
        <Iconify icon="solar:calendar-bold-duotone" width={19} />
        <Typography variant="body2">
          {formatarDataCivil(inicio)} — {formatarDataCivil(fim)}
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={(100 * usados) / total}
        aria-label="Vigência do plano"
        aria-valuetext={usados + ' de ' + total + ' dias'}
        sx={{
          height: 5,
          bgcolor: 'rgba(255,255,255,.22)',
          '& .MuiLinearProgress-bar': { bgcolor: '#80dcff' },
        }}
      />
      <Stack
        direction="row"
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          color: '#e0edff',
        }}
      >
        <Typography variant="caption">{duracaoEmMeses(plano.duracaoMeses)}</Typography>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>
          {plano.encerradaDesde
            ? 'Encerramento em ' + formatarDataCivil(plano.encerradaDesde)
            : plano.pausa
              ? plano.retorno
                ? 'Retorno em ' + formatarDataCivil(plano.retorno)
                : 'Retorno manual'
              : faltam === 1
                ? 'Termina hoje'
                : faltam + ' dias restantes'}
        </Typography>
      </Stack>
    </Stack>
  );
}

export function PlanoAtual({ plano: a, hoje, acoes, pagamento, emAtraso }: Props) {
  const aviso = a.pausa || a.canceladaEm;
  return (
    <Box
      component="article"
      aria-label={'Matrícula ' + a.nome}
      sx={{
        display: 'grid',
        gap: { xs: 2, md: 2.5 },
        gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.45fr) minmax(300px,1fr)' },
        overflowWrap: 'anywhere',
      }}
    >
      <Card
        sx={{
          position: 'relative',
          isolation: 'isolate',
          color: 'common.white',
          p: { xs: 2.5, sm: 3 },
          display: 'flex',
          flexDirection: 'column',
          gap: 2.5,
          background: 'linear-gradient(115deg,#102e5c 0%,#194b96 64%,#1765bb 100%)',
        }}
      >
        <Box
          component="svg"
          aria-hidden="true"
          viewBox="0 0 300 300"
          fill="none"
          sx={{
            position: 'absolute',
            height: 1,
            top: 0,
            right: -30,
            zIndex: -1,
            pointerEvents: 'none',
          }}
        >
          {Array.from({ length: 13 }, (_, i) => (
            <ellipse
              key={i}
              cx="300"
              cy="30"
              rx={85 + i * 8}
              ry={160 + i * 8}
              transform={'rotate(' + (35 - i * 2) + ' 300 30)'}
              stroke="currentColor"
              strokeOpacity=".1"
            />
          ))}
        </Box>
        <Box>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 0.75, flexWrap: 'wrap' }}>
            <Iconify icon="solar:layers-linear" width={18} sx={{ color: '#a4dcff' }} />
            <Typography variant="overline" sx={{ letterSpacing: 1.3, color: '#d3e9ff' }}>
              Plano atual
            </Typography>
            <Box
              component="span"
              sx={{
                ml: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                borderRadius: 5,
                px: 1.25,
                py: 0.4,
                typography: 'caption',
                fontWeight: 700,
                bgcolor: aviso ? '#ffefc2' : '#d6f8ea',
                color: aviso ? '#814506' : '#066047',
                '&::before': {
                  content: '""',
                  height: 7,
                  width: 7,
                  borderRadius: '50%',
                  bgcolor: aviso ? '#ce7600' : '#099e69',
                },
              }}
            >
              {situacao(a, hoje)}
            </Box>
          </Stack>
          <Typography component="h2" variant="h4" sx={{ color: 'inherit' }}>
            {a.nome}
          </Typography>
        </Box>
        <Vigencia plano={a} hoje={hoje} />
        <Stack
          direction="row"
          sx={{ mt: 'auto', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}
        >
          {acoes}
        </Stack>
      </Card>

      <Card
        sx={{
          p: { xs: 2.5, sm: 3 },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Stack direction="row" sx={{ gap: 1.75, alignItems: 'center' }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: 1.5,
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'action.selected',
              color: 'primary.main',
            }}
          >
            <Iconify icon="solar:tag-price-bold-duotone" width={28} />
          </Box>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Mensalidade
            </Typography>
            <Typography variant="h4" component="p">
              {moeda(a.valorCentavos)}
            </Typography>
          </Box>
        </Stack>
        <Stack
          spacing={1}
          sx={{ bgcolor: 'background.neutral', px: 1.5, py: 1.25, borderRadius: 1.25 }}
        >
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
          >
            <Typography variant="body2" color="text.secondary">
              {aviso ? 'Novas cobranças' : 'Próxima parcela prevista'}
            </Typography>
            <Typography variant="subtitle2" color={a.pausa ? 'warning.dark' : 'text.primary'}>
              {a.canceladaEm
                ? 'Encerradas'
                : a.pausa
                  ? 'Suspensas'
                  : a.proximoVencimento
                    ? formatarDataCivil(a.proximoVencimento)
                    : 'Sem previsão'}
            </Typography>
          </Stack>
          {emAtraso > 0 && (
            <Stack
              direction="row"
              sx={{
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Typography variant="body2" color="text.secondary">
                Total em atraso
              </Typography>
              <Label color="error">{moeda(emAtraso)}</Label>
            </Stack>
          )}
        </Stack>
        {pagamento}
      </Card>
      {a.condicoes && (
        <Box
          component="details"
          sx={{
            gridColumn: '1 / -1',
            typography: 'body2',
            color: 'text.secondary',
            '& summary': { cursor: 'pointer', typography: 'subtitle2', color: 'text.primary' },
          }}
        >
          <summary>Condições do plano</summary>
          {a.condicoes}
        </Box>
      )}
    </Box>
  );
}
