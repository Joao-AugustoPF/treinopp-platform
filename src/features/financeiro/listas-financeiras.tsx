'use client';

import type { Api } from 'src/lib/treinopp';

import { Box, Stack, Button, Typography } from '@mui/material';

import { Label } from 'src/components/label';

import { HistoricoPagamentos } from './historico-pagamentos';
import { RecorrenciaAssinatura } from './recorrencia-assinatura';
import {
  podeBaixar,
  duracaoEmMeses,
  dataCivilNoFuso,
  formatarDataCivil,
  formatarCompetencia,
} from '../gym-plans/financeiro-regras';

import type { AcaoFinanceira } from './acoes';

const moeda = (centavos: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100);

export function ListaAssinaturas({
  assinaturas,
  fuso,
  academia,
  conta,
  papel,
  abrir,
}: {
  assinaturas: Api['Assinatura'][];
  fuso: string;
  academia: string;
  conta: string;
  papel: string;
  abrir: (acao: AcaoFinanceira) => void;
}) {
  const hoje = dataCivilNoFuso(new Date(), fuso);
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <Typography variant="h6">Histórico de assinaturas</Typography>
        <Button variant="contained" onClick={() => abrir({ tipo: 'assinatura' })}>
          Nova assinatura
        </Button>
      </Stack>
      {!assinaturas.length && <Typography color="text.secondary">Nenhuma assinatura.</Typography>}
      {assinaturas.map((a) => (
        <Box
          key={a.id}
          sx={{
            p: { xs: 2, md: 3 },
            border: 1,
            borderColor: 'divider',
            borderRadius: 2,
            overflowWrap: 'anywhere',
          }}
        >
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            <Typography variant="subtitle1">{a.nome}</Typography>
            <Label
              color={a.ativa ? 'success' : !a.canceladaEm && a.inicio > hoje ? 'info' : 'default'}
            >
              {a.ativa ? 'Ativa' : !a.canceladaEm && a.inicio > hoje ? 'Agendada' : 'Encerrada'}
            </Label>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: { xs: 1, sm: 3 }, mb: 1 }}>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Valor mensal
              </Typography>
              <Typography variant="body2">{moeda(a.valorCentavos)}</Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Período
              </Typography>
              <Typography variant="body2">
                {formatarDataCivil(a.inicio)} a {formatarDataCivil(a.fim)}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Duração
              </Typography>
              <Typography variant="body2">{duracaoEmMeses(a.duracaoMeses)}</Typography>
            </Box>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {a.condicoes || 'Sem condições adicionais'}
          </Typography>
          {!a.canceladaEm && a.fim >= hoje && (
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, my: 1 }}>
              <Button onClick={() => abrir({ tipo: 'gerar', id: a.id })}>
                Gerar por competência
              </Button>
              <Button color="error" onClick={() => abrir({ tipo: 'cancelar', id: a.id })}>
                Encerrar
              </Button>
            </Stack>
          )}
          <RecorrenciaAssinatura
            academia={academia}
            conta={conta}
            assinatura={a.id}
            papel={papel}
            permiteIniciar={!a.canceladaEm && a.fim >= hoje}
          />
        </Box>
      ))}
    </Stack>
  );
}

export function ListaMensalidades({
  mensalidades,
  academia,
  fuso,
  papel,
  abrir,
  checkout,
  ocupado,
}: {
  mensalidades: Api['Mensalidade'][];
  academia: string;
  fuso: string;
  papel: string;
  abrir: (acao: AcaoFinanceira) => void;
  checkout: (id: number) => void;
  ocupado: boolean;
}) {
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <Typography variant="h6">Mensalidades</Typography>
      {!mensalidades.length && <Typography color="text.secondary">Nenhuma mensalidade.</Typography>}
      {mensalidades.map((m) => (
        <Box
          key={m.id}
          sx={{
            p: { xs: 2, md: 3 },
            border: 1,
            borderColor: 'divider',
            borderRadius: 2,
            overflowWrap: 'anywhere',
          }}
        >
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            <Typography variant="subtitle2">{formatarCompetencia(m.competencia)}</Typography>
            <Label
              color={
                m.status === 'pago' ? 'success' : m.status === 'atrasado' ? 'error' : 'warning'
              }
            >
              {m.status}
            </Label>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: { xs: 1, sm: 3 } }}>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Valor
              </Typography>
              <Typography variant="body2">{moeda(m.valorCentavos)}</Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Vencimento
              </Typography>
              <Typography variant="body2">{formatarDataCivil(m.vencimento)}</Typography>
            </Box>
          </Stack>
          {podeBaixar(m.status) && (
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 1 }}>
              <Button onClick={() => abrir({ tipo: 'baixar', id: m.id })}>Baixa manual</Button>
              <Button disabled={ocupado} onClick={() => checkout(m.id)}>
                Checkout Pro
              </Button>
            </Stack>
          )}
          <HistoricoPagamentos
            academia={academia}
            mensalidade={m.id}
            papel={papel}
            fuso={fuso}
            estornar={(id) => abrir({ tipo: 'estornar', id })}
          />
        </Box>
      ))}
    </Stack>
  );
}
