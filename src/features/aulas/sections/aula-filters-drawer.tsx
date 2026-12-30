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

import type { IAulaTableFilters } from '../hooks/use-aula-filters';

type Props = {
  open: boolean;
  onOpen: VoidFunction;
  onClose: VoidFunction;
  canReset: boolean;
  filters: UseSetStateReturn<IAulaTableFilters>;
  options: {
    tipoAula: {
      value: string;
      label: string;
    }[];
    status: {
      value: string;
      label: string;
    }[];
  };
};

export function AulaFiltersDrawer({ open, onOpen, onClose, canReset, filters, options }: Props) {
  const { state: currentFilters, setState: updateFilters, resetState: resetFilters } = filters;

  const handleTipoAulaChange = useCallback(
    (inputValue: string) => {
      updateFilters({ tipoAula: inputValue });
    },
    [updateFilters]
  );

  const handleStatusChange = useCallback(
    (inputValue: string) => {
      updateFilters({ status: inputValue });
    },
    [updateFilters]
  );

  const handleReset = useCallback(() => {
    resetFilters();
  }, [resetFilters]);

  const renderTipoAula = (
    <Stack spacing={1}>
      <Typography id="filtro-aula-tipo" variant="subtitle2">
        Tipo de Aula
      </Typography>

      <RadioGroup
        aria-labelledby="filtro-aula-tipo"
        value={currentFilters.tipoAula}
        onChange={(e) => handleTipoAulaChange(e.target.value)}
      >
        <FormControlLabel value="" control={<Radio />} label="Todos" />
        {options.tipoAula.map((option) => (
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

  const renderStatus = (
    <Stack spacing={1}>
      <Typography id="filtro-aula-status" variant="subtitle2">
        Status
      </Typography>

      <RadioGroup
        aria-labelledby="filtro-aula-status"
        value={currentFilters.status}
        onChange={(e) => handleStatusChange(e.target.value)}
      >
        <FormControlLabel value="" control={<Radio />} label="Todos" />
        {options.status.map((option) => (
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
        <Button
          variant="outlined"
          color="inherit"
          aria-label="Filtrar aulas"
          onClick={onOpen}
          sx={{ height: 56, flexShrink: 0 }}
        >
          <Badge variant="dot" invisible={!canReset} color="error">
            <Iconify icon="solar:tuning-2-bold-duotone" />
          </Badge>
          <Box component="span" data-filtro-texto sx={{ ml: 1 }}>
            Filtros
          </Box>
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
            'aria-label': 'Filtros de aulas',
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
              aria-label="Limpar filtros de aulas"
              onClick={handleReset}
              disabled={!canReset}
            >
              <Iconify icon="solar:restart-bold" />
            </IconButton>
          </Tooltip>
        </Stack>

        <Scrollbar sx={{ p: 2.5 }}>
          <Stack spacing={3}>
            {renderTipoAula}
            {renderStatus}
          </Stack>
        </Scrollbar>

        <Box sx={{ p: 2.5, borderTop: (theme) => `solid 1px ${theme.palette.divider}` }}>
          <Button
            fullWidth
            size="large"
            color="inherit"
            variant="outlined"
            startIcon={<Iconify icon="solar:close-circle-bold" />}
            onClick={onClose}
          >
            Fechar
          </Button>
        </Box>
      </Drawer>
    </>
  );
}
