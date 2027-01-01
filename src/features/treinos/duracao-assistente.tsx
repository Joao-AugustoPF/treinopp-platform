import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Stack,
  Alert,
  Button,
  Dialog,
  TextField,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { useAcaoTreino, useRecursoTreino } from './dados';

export function DuracaoAssistente({ id }: { id: string }) {
  const rota = '/whatsapp/assistentes/treinos/' + id;
  const { data, error, atualizar } = useRecursoTreino<Api['DuracaoTreinoIA']>(rota);
  const [valor, editar] = useState<string>();
  const acao = useAcaoTreino();
  const salvar = async (minutos: number) => {
    if (!data) return;
    try {
      await acao.executar(rota, { method: 'PUT', body: { ...data, minutos } });
      editar(undefined);
    } catch {
      await atualizar();
    }
  };
  return (
    <>
      <Button
        color="inherit"
        size="small"
        startIcon={<Iconify icon="mingcute:whatsapp-fill" />}
        onClick={() => {
          acao.setErro('');
          editar(String(data?.minutos || ''));
          if (error) void atualizar();
        }}
      >
        {data?.minutos ? 'Opção de ' + data.minutos + ' min' : 'Definir duração'}
      </Button>
      <Dialog
        open={valor !== undefined}
        onClose={() => {
          if (!acao.ocupado) editar(undefined);
        }}
        fullWidth
        maxWidth="xs"
        aria-labelledby="duracao-treino"
      >
        <DialogTitle id="duracao-treino">Opção de treino pelo WhatsApp</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              O assistente pode oferecer este treino completo quando couber no tempo do aluno.
              Editar o treino exige nova aprovação.
            </Typography>
            <TextField
              label="Duração em minutos"
              type="number"
              value={valor ?? ''}
              slotProps={{ htmlInput: { min: 5, max: 180 } }}
              onChange={(e) => editar(e.target.value)}
              helperText="De 5 a 180 minutos"
              disabled={acao.ocupado}
            />
            {(acao.erro || error) && (
              <Alert severity="error">{acao.erro || 'Não foi possível consultar a duração.'}</Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap' }}>
          {!!data?.minutos && (
            <Button
              color="error"
              sx={{ mr: 'auto' }}
              disabled={acao.ocupado}
              onClick={() => void salvar(0)}
            >
              Retirar
            </Button>
          )}
          <Button disabled={acao.ocupado} onClick={() => editar(undefined)}>
            Cancelar
          </Button>
          <Button
            color="primary"
            variant="contained"
            disabled={
              !data ||
              !!error ||
              acao.ocupado ||
              !Number.isInteger(Number(valor)) ||
              Number(valor) < 5 ||
              Number(valor) > 180
            }
            onClick={() => void salvar(Number(valor))}
          >
            Aprovar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
