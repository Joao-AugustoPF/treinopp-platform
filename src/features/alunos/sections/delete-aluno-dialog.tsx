'use client';

import { useState } from 'react';

import { Alert, Button } from '@mui/material';

import { errorMessage } from 'src/lib/treinopp';

import { ConfirmDialog } from 'src/components/custom-dialog/confirm-dialog';

import { useAlunoAcoes } from '../hooks/use-aluno-acoes';

export function DeleteAlunoDialog({ id, onClose }: { id: string; onClose: VoidFunction }) {
  const { inativar } = useAlunoAcoes();
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  async function confirmar() {
    setBusy(true);
    try {
      await inativar(id);
      onClose();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Inativar aluno"
      content={
        <>
          {erro && <Alert severity="error">{erro}</Alert>}Deseja inativar este aluno? O histórico
          será preservado.
        </>
      }
      action={
        <Button variant="contained" color="error" disabled={busy} onClick={confirmar}>
          Inativar
        </Button>
      }
    />
  );
}
