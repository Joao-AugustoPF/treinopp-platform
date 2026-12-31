'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Chip,
  Alert,
  Stack,
  Button,
  Dialog,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  useMediaQuery,
} from '@mui/material';

import { CatalogoExercicios } from '../catalogo';
import { botaoPrincipal } from '../visual/controles';

export function SeletorExercicios({
  usados,
  adicionar,
  cancelar,
  validar,
}: {
  usados: number[];
  adicionar: (selecao: Api['Exercicio'][]) => void;
  cancelar: () => void;
  validar?: (exercicio: Api['Exercicio']) => string | undefined;
}) {
  const [selecao, setSelecao] = useState<Api['Exercicio'][]>([]);
  const [erro, setErro] = useState<string>();
  const celular = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const limite = 100 - usados.length;
  function alternar(e: Api['Exercicio']) {
    const motivo = validar?.(e);
    setErro(motivo);
    if (motivo) return;
    setSelecao((antes) =>
      antes.some((item) => item.id === e.id)
        ? antes.filter((item) => item.id !== e.id)
        : antes.length < limite
          ? [...antes, e]
          : antes
    );
  }
  return (
    <Dialog open fullWidth maxWidth="lg" fullScreen={celular} onClose={cancelar}>
      <DialogTitle sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>Escolher exercícios</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, pt: 2.5 }}>
        <CatalogoExercicios
          selecionar={alternar}
          usados={usados}
          marcados={selecao.map((e) => e.id)}
          limite={limite}
        />
      </DialogContent>
      {erro && (
        <Alert severity="warning" onClose={() => setErro(undefined)}>
          {erro}
        </Alert>
      )}
      {!!selecao.length && (
        <Stack
          direction="row"
          aria-label="Seleção atual"
          sx={{
            px: { xs: 2, sm: 3 },
            pt: 1.5,
            pb: 0.5,
            overflowX: 'auto',
            gap: 0.75,
            flexShrink: 0,
          }}
        >
          {selecao.map((e) => (
            <Chip
              key={e.id}
              label={e.nome}
              title={e.nome}
              variant="soft"
              color="primary"
              onDelete={() => alternar(e)}
              aria-label={'Remover da seleção ' + e.nome}
              sx={{ maxWidth: { xs: '48%', sm: 232 }, flexShrink: 0 }}
            />
          ))}
        </Stack>
      )}
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, flexWrap: 'wrap', gap: 0.5, py: 2 }}>
        <Box sx={{ mr: 'auto', display: { xs: 'none', sm: 'block' } }} aria-live="polite">
          <Typography variant="caption" color="text.secondary">
            {selecao.length === limite ? 'Limite atingido' : selecao.length + ' de ' + limite}
          </Typography>
        </Box>
        <Button onClick={cancelar}>Cancelar</Button>
        <Button
          variant="contained"
          sx={botaoPrincipal}
          disabled={!selecao.length}
          onClick={() => adicionar(selecao)}
        >
          Adicionar{selecao.length ? ' (' + selecao.length + ')' : ''}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
