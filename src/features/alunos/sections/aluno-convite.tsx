'use client';

import { useState } from 'react';

import {
  Alert,
  Button,
  Dialog,
  TextField,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { errorMessage } from 'src/lib/treinopp';

import { useAlunoAcoes } from '../hooks/use-aluno-acoes';

export function AlunoConvite({ id, onClose }: { id: string; onClose: VoidFunction }) {
  const { convidar } = useAlunoAcoes();
  const [token, setToken] = useState('');
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [busy, setBusy] = useState(false);
  async function gerar() {
    setBusy(true);
    setErro('');
    try {
      setToken((await convidar(id)).token);
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function copiar() {
    try {
      await navigator.clipboard.writeText(token);
      setCopiado(true);
    } catch {
      setErro('Não foi possível copiar. Selecione o código e copie manualmente.');
    }
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Convite do aluno</DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        {erro && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {erro}
          </Alert>
        )}
        {token ? (
          <TextField
            fullWidth
            label="Código do convite"
            value={token}
            slotProps={{ input: { readOnly: true } }}
          />
        ) : (
          <Alert severity="info">Gerar um código único para vincular a conta do aluno.</Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
        {token ? (
          <Button variant="contained" onClick={copiar}>
            {copiado ? 'Copiado' : 'Copiar código'}
          </Button>
        ) : (
          <Button variant="contained" disabled={busy} onClick={gerar}>
            Gerar convite
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
