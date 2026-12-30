'use client';

import { useRef, useState } from 'react';

import { Alert, Button, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';

import { useAcoesAulas } from '../hooks';
import { mensagemAulas } from '../aulas-erros';

import type { Aula } from '../aulas-dados';

export function DeleteAulaDialog({ aula, onClose }: { aula: Aula | null; onClose: VoidFunction }) {
  const acoes = useAcoesAulas();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const cancelar = async () => {
    if (!aula || trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      await acoes.cancelarAula(aula.id);
      await acoes.atualizar();
      onClose();
    } catch (e) {
      setErro(mensagemAulas(e));
      await acoes.atualizar();
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  };
  return (
    <Dialog open={!!aula} onClose={ocupado ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Cancelar aula</DialogTitle>
      <DialogContent>
        {erro && <Alert severity="error">{erro}</Alert>}
        Deseja cancelar a aula “{aula?.nome}”? As reservas serão canceladas.
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={ocupado}>
          Voltar
        </Button>
        <Button color="error" variant="contained" onClick={cancelar} disabled={ocupado}>
          Confirmar cancelamento
        </Button>
      </DialogActions>
    </Dialog>
  );
}
