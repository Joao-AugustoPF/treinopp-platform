import { useState } from 'react';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';

import { errorMessage } from 'src/lib/treinopp';

import { useDeletePlan } from '../hooks';

import type { PlanoGrade } from '../types/plan';

type DeletePlanDialogProps = { open: boolean; onClose: VoidFunction; planToDelete: PlanoGrade };

export function DeletePlanDialog({ open, onClose, planToDelete }: DeletePlanDialogProps) {
  const { deletePlan } = useDeletePlan();
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);
  const fechar = () => {
    if (!loading) onClose();
  };
  const arquivar = async () => {
    if (loading) return;
    setLoading(true);
    setErro('');
    try {
      await deletePlan(planToDelete.Id);
      onClose();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={fechar}
      aria-labelledby="arquivar-plano-titulo"
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id="arquivar-plano-titulo">Arquivar plano</DialogTitle>
      <DialogContent>
        O plano {planToDelete.Nome} deixará de estar disponível para novas assinaturas.
        {erro && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {erro}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={fechar} disabled={loading}>
          Cancelar
        </Button>
        <Button color="error" variant="contained" loading={loading} onClick={arquivar}>
          Arquivar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
