'use client';

import useSWR from 'swr';
import { useState } from 'react';

import {
  Alert,
  Button,
  Dialog,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { request, ApiError, type Api, academyPath } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { useAcoesAulas } from '../hooks';
import { mensagemAulas } from '../aulas-erros';

export function CancelarSerieAula({ aulaId }: { aulaId: number }) {
  const { account, selection } = useAuthContext();
  const academia = selection?.academyId;
  const serie = useSWR(
    academia && account ? ['aulas-serie', account.id, academia, selection?.role, aulaId] : null,
    async () => {
      try {
        return await request<Api['SerieAulasCriada']>(
          academyPath(academia!, '/aulas/' + aulaId + '/serie')
        );
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }
    }
  );
  const acoes = useAcoesAulas();
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState(false);
  const cancelar = async () => {
    if (!serie.data || ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      await acoes.cancelarSerie(serie.data.id);
      setSucesso(true);
      setAberto(false);
      await acoes.atualizar();
    } catch (e) {
      setErro(mensagemAulas(e));
    } finally {
      setOcupado(false);
    }
  };
  if (serie.error)
    return (
      <Alert severity="error">
        {mensagemAulas(serie.error)}{' '}
        <Button onClick={() => serie.mutate()}>Tentar novamente</Button>
      </Alert>
    );
  if (!serie.data) return null;
  return (
    <>
      {sucesso ? (
        <Alert severity="success">Aulas futuras da série canceladas.</Alert>
      ) : (
        <Button
          color="inherit"
          sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
          startIcon={<Iconify icon="solar:calendar-bold-duotone" />}
          onClick={() => setAberto(true)}
        >
          Cancelar próximas da série
        </Button>
      )}
      <Dialog open={aberto} onClose={ocupado ? undefined : () => setAberto(false)}>
        <DialogTitle>Cancelar próximas aulas da série?</DialogTitle>
        <DialogContent>
          <Typography>As aulas já iniciadas e o histórico serão preservados.</Typography>
          {erro && <Alert severity="error">{erro}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button disabled={ocupado} onClick={() => setAberto(false)}>
            Voltar
          </Button>
          <Button variant="contained" color="error" disabled={ocupado} onClick={cancelar}>
            Confirmar cancelamento
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
