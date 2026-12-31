import type { ReactNode } from 'react';

import { useId, useState } from 'react';

import {
  Box,
  Stack,
  Button,
  Dialog,
  TextField,
  IconButton,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  InputAdornment,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';

export function CabecalhoCentral({
  titulo,
  detalhe,
  children,
}: {
  titulo: string;
  detalhe?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      sx={{
        gap: 1.5,
        alignItems: { sm: 'center' },
        justifyContent: 'space-between',
        flexWrap: 'wrap',
      }}
    >
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography component="h2" variant="h6">
          {titulo}
        </Typography>
        {detalhe && (
          <Typography color="text.secondary" variant="body2">
            {detalhe}
          </Typography>
        )}
      </Box>
      {children && (
        <Stack
          direction="row"
          sx={{ alignItems: 'center', gap: 1.25, flexWrap: 'wrap', maxWidth: 1 }}
        >
          {children}
        </Stack>
      )}
    </Stack>
  );
}

export function BuscaCentral({
  rotulo,
  valor,
  mudar,
}: {
  rotulo: string;
  valor: string;
  mudar: (s: string) => void;
}) {
  return (
    <TextField
      size="small"
      value={valor}
      placeholder={rotulo}
      onChange={(e) => mudar(e.target.value)}
      sx={{ width: { xs: 1, sm: 300 }, maxWidth: 1 }}
      slotProps={{
        htmlInput: { maxLength: 160, 'aria-label': rotulo },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Iconify icon="solar:magnifier-linear" />
            </InputAdornment>
          ),
          endAdornment: valor && (
            <InputAdornment position="end">
              <IconButton
                aria-label="Limpar busca"
                size="small"
                edge="end"
                onClick={() => mudar('')}
              >
                <Iconify icon="mingcute:close-line" width={17} />
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

export function VazioCentral({
  titulo,
  texto,
  icone,
  children,
}: {
  titulo: string;
  texto?: string;
  icone: string;
  children?: ReactNode;
}) {
  return (
    <Stack sx={{ alignItems: 'center', textAlign: 'center', px: 2, py: { xs: 4, sm: 6 }, gap: 1 }}>
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 60,
          height: 60,
          borderRadius: '50%',
          color: 'primary.main',
          bgcolor: 'action.selected',
          mb: 1,
        }}
      >
        <Iconify icon={icone} width={30} />
      </Box>
      <Typography variant="subtitle1">{titulo}</Typography>
      {texto && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 400 }}>
          {texto}
        </Typography>
      )}
      {children}
    </Stack>
  );
}

type DialogoProps = {
  titulo: string;
  icone: string;
  fechar: () => void;
  ocupado?: boolean;
  alterado?: boolean;
  children: ReactNode;
  acao?: ReactNode;
};

export function JanelaCentral({
  titulo,
  icone,
  fechar,
  ocupado,
  alterado,
  children,
  acao,
}: DialogoProps) {
  const id = useId();
  const [descartar, confirmar] = useState(false);
  function cancelar() {
    if (ocupado) return;
    if (alterado) confirmar(true);
    else fechar();
  }
  return (
    <>
      <Dialog
        open
        fullWidth
        maxWidth="sm"
        aria-labelledby={id}
        onClose={(_, motivo) => {
          if (!alterado || motivo === 'escapeKeyDown') cancelar();
        }}
        slotProps={{
          paper: {
            sx: {
              m: { xs: 1.5, sm: 4 },
              width: { xs: 'calc(100% - 24px)', sm: 'calc(100% - 64px)' },
              maxHeight: 'calc(100dvh - 32px)',
            },
          },
        }}
      >
        <DialogTitle
          id={id}
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, overflowWrap: 'anywhere' }}
        >
          <Box
            sx={{
              display: 'grid',
              placeItems: 'center',
              width: 40,
              height: 40,
              borderRadius: 1.5,
              color: 'primary.main',
              bgcolor: 'action.selected',
              flexShrink: 0,
            }}
          >
            <Iconify icon={icone} width={23} />
          </Box>
          {titulo}
          <IconButton sx={{ ml: 'auto' }} aria-label="Fechar" disabled={ocupado} onClick={cancelar}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.25} sx={{ pt: 1, minWidth: 0 }}>
            {children}
          </Stack>
        </DialogContent>
        {acao && (
          <DialogActions
            sx={{ borderTop: '1px dashed', borderColor: 'divider', flexWrap: 'wrap', rowGap: 1 }}
          >
            <Button color="inherit" disabled={ocupado} onClick={cancelar}>
              Cancelar
            </Button>
            {acao}
          </DialogActions>
        )}
      </Dialog>
      {descartar && (
        <Dialog
          open
          maxWidth="xs"
          fullWidth
          aria-labelledby={id + '-descartar'}
          onClose={() => confirmar(false)}
        >
          <DialogTitle id={id + '-descartar'}>Descartar alterações?</DialogTitle>
          <DialogActions sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button autoFocus onClick={() => confirmar(false)}>
              Continuar editando
            </Button>
            <Button variant="contained" color="error" onClick={fechar}>
              Descartar
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
