import type { UseSetStateReturn } from 'minimal-shared/hooks';

import { useCallback } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Badge from '@mui/material/Badge';
import Radio from '@mui/material/Radio';
import Drawer from '@mui/material/Drawer';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import RadioGroup from '@mui/material/RadioGroup';
import FormControlLabel from '@mui/material/FormControlLabel';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';

import type { IPlanTableFilters } from '../hooks/use-plan-filters';

type Props = {
  open: boolean;
  onOpen: VoidFunction;
  onClose: VoidFunction;
  canReset: boolean;
  filters: UseSetStateReturn<IPlanTableFilters>;
  options: {
    duracao: {
      value: string;
      label: string;
      min?: number;
      max?: number;
    }[];
  };
};

export function PlanFiltersDrawer({ open, onOpen, onClose, canReset, filters, options }: Props) {
  const { state: currentFilters, setState: updateFilters, resetState: resetFilters } = filters;

  const handleDuracaoChange = useCallback(
    (inputValue: string) => {
      updateFilters({ duracao: inputValue });
    },
    [updateFilters]
  );

  const handleReset = useCallback(() => {
    resetFilters();
  }, [resetFilters]);

  const renderDuracao = (
    <Stack spacing={1}>
      <Typography id="filtro-plano-duracao" variant="subtitle2">
        Duração
      </Typography>

      <RadioGroup
        aria-labelledby="filtro-plano-duracao"
        value={currentFilters.duracao}
        onChange={(e) => handleDuracaoChange(e.target.value)}
      >
        <FormControlLabel value="" control={<Radio />} label="Todas" />
        {options.duracao.map((option) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            control={<Radio />}
            label={option.label}
          />
        ))}
      </RadioGroup>
    </Stack>
  );

  return (
    <>
      <Tooltip title="Filtros">
        <Button color="inherit" variant="outlined" aria-label="Filtrar planos" onClick={onOpen}>
          <Badge variant="dot" invisible={!canReset} color="error">
            <Iconify icon="mingcute:filter-line" />
          </Badge>
          Filtros
        </Button>
      </Tooltip>

      <Drawer
        anchor="right"
        open={open}
        onClose={onClose}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-label': 'Filtros de planos',
            sx: { width: 'min(320px, 100vw)' },
          },
        }}
      >
        <Stack
          direction="row"
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            p: 2.5,
            borderBottom: (theme) => `solid 1px ${theme.palette.divider}`,
          }}
        >
          <Typography variant="h6" sx={{ flex: 1, minWidth: 0 }}>
            Filtros
          </Typography>

          <Tooltip title="Limpar filtros">
            <IconButton
              aria-label="Limpar filtros de planos"
              onClick={handleReset}
              disabled={!canReset}
            >
              <Iconify icon="mingcute:refresh-1-line" />
            </IconButton>
          </Tooltip>
        </Stack>

        <Scrollbar sx={{ p: 2.5 }}>
          <Stack spacing={3}>{renderDuracao}</Stack>
        </Scrollbar>

        <Box sx={{ p: 2.5, borderTop: (theme) => `solid 1px ${theme.palette.divider}` }}>
          <Button
            fullWidth
            size="large"
            color="inherit"
            variant="outlined"
            startIcon={<Iconify icon="mingcute:close-line" />}
            onClick={onClose}
          >
            Fechar
          </Button>
        </Box>
      </Drawer>
    </>
  );
}
