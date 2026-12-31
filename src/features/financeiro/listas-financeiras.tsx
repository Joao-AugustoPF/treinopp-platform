'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Card,
  Menu,
  Stack,
  Button,
  Divider,
  Tooltip,
  MenuItem,
  Typography,
  IconButton,
} from '@mui/material';

import { moeda } from 'src/features/caixa/caixa-regras';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { HistoricoPagamentos } from './historico-pagamentos';
import { podeBaixar, formatarDataCivil } from '../gym-plans/financeiro-regras';

import type { AcaoFinanceira } from './acoes';

const mes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const status = {
  pendente: ['warning', 'Pendente'],
  atrasado: ['error', 'Em atraso'],
  pago: ['success', 'Paga'],
} as const;

export function ListaMensalidades({
  mensalidades,
  atual,
  atualizar,
  academia,
  fuso,
  papel,
  abrir,
  checkout,
  ocupado,
}: {
  mensalidades: Api['Mensalidade'][];
  atual?: number;
  atualizar: () => Promise<void>;
  academia: string;
  fuso: string;
  papel: string;
  abrir: (acao: AcaoFinanceira) => void;
  checkout: (id: number) => void;
  ocupado: boolean;
}) {
  const [menu, mostrar] = useState<{ id: number; alvo: HTMLElement }>();
  return (
    <Card sx={{ minWidth: 0 }}>
      <Stack
        direction="row"
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          p: { xs: 2, sm: 2.5 },
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
          <Typography component="h2" variant="h6">
            Mensalidades
          </Typography>
          <Tooltip title="Atualizar">
            <IconButton size="small" aria-label="Atualizar" onClick={() => void atualizar()}>
              <Iconify icon="solar:restart-bold" width={17} />
            </IconButton>
          </Tooltip>
        </Stack>
        {atual && (
          <Button
            variant="soft"
            color="primary"
            onClick={() => abrir({ tipo: 'gerar', id: atual })}
            startIcon={<Iconify icon="mingcute:add-line" />}
            aria-label="Gerar mensalidade"
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              Gerar mensalidade
            </Box>
            <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
              Gerar
            </Box>
          </Button>
        )}
      </Stack>
      <Divider />
      {!mensalidades.length && (
        <Stack sx={{ p: 3, alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          <Iconify
            icon="solar:document-text-bold-duotone"
            width={36}
            sx={{ color: 'text.disabled' }}
          />
          <Typography variant="body2">Nenhuma mensalidade emitida.</Typography>
        </Stack>
      )}
      <Stack divider={<Divider sx={{ borderStyle: 'dashed' }} />}>
        {mensalidades.map((m) => {
          const [cor, rotulo] = status[m.status];
          const receber = podeBaixar(m.status);
          return (
            <Box
              key={m.id}
              sx={{
                display: 'grid',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                px: { xs: 2, sm: 2.5 },
                py: 1.75,
                gridTemplateColumns: {
                  xs: 'minmax(0,1fr) auto 36px',
                  sm: 'minmax(0,1fr) 96px minmax(92px,0.5fr) 113px 40px',
                },
                gridTemplateAreas: {
                  xs: '"mes valor historico" "status receber receber"',
                  sm: '"mes status valor receber historico"',
                },
              }}
            >
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, gridArea: 'mes' }}>
                <Box
                  sx={{
                    display: { xs: 'none', md: 'grid' },
                    placeItems: 'center',
                    width: 40,
                    height: 40,
                    borderRadius: 1.25,
                    bgcolor: 'background.neutral',
                    color: 'text.secondary',
                    flexShrink: 0,
                  }}
                >
                  <Iconify icon="solar:document-text-bold-duotone" width={24} />
                </Box>
                <Box>
                  <Typography
                    variant="subtitle2"
                    sx={{ '&:first-letter': { textTransform: 'uppercase' } }}
                  >
                    {mes.format(new Date(m.competencia + '-01T00:00:00Z'))}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Venc. {formatarDataCivil(m.vencimento)}
                  </Typography>
                </Box>
              </Stack>
              <Label color={cor} sx={{ gridArea: 'status', justifySelf: 'start' }}>
                {rotulo}
              </Label>
              <Typography
                variant="subtitle2"
                sx={{ gridArea: 'valor', fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}
              >
                {moeda(m.valorCentavos)}
              </Typography>
              {receber && (
                <Button
                  variant="outlined"
                  size="small"
                  aria-haspopup="menu"
                  aria-expanded={menu?.id === m.id}
                  disabled={ocupado}
                  endIcon={<Iconify icon="solar:alt-arrow-down-linear" />}
                  sx={{ gridArea: 'receber', justifySelf: 'end', minHeight: 36 }}
                  onClick={(e) => mostrar({ id: m.id, alvo: e.currentTarget })}
                >
                  Receber
                </Button>
              )}
              <HistoricoPagamentos
                academia={academia}
                mensalidade={m.id}
                papel={papel}
                fuso={fuso}
                estornar={(id) => abrir({ tipo: 'estornar', id })}
              />
            </Box>
          );
        })}
      </Stack>
      {menu && (
        <Menu open anchorEl={menu.alvo} onClose={() => mostrar(undefined)}>
          <MenuItem
            onClick={() => {
              mostrar(undefined);
              abrir({ tipo: 'baixar', id: menu.id });
            }}
          >
            Baixa manual
          </MenuItem>
          <MenuItem
            disabled={ocupado}
            onClick={() => {
              mostrar(undefined);
              checkout(menu.id);
            }}
          >
            Checkout Pro
          </MenuItem>
        </Menu>
      )}
    </Card>
  );
}
