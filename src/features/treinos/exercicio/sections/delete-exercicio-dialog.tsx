import { ConfirmDialog } from 'src/components/custom-dialog/confirm-dialog';

import { useDeleteExercicio } from '../hooks';
import { useExercicioListViewStore } from '../stores/exercicio-list-view.store';
import { LoadingButton } from '@mui/lab';
import { useState } from 'react';

type DeleteExercicioDialogProps = {
  open: boolean;
  onClose: VoidFunction;
};

export function DeleteExercicioDialog({ open, onClose }: DeleteExercicioDialogProps) {
  const { deleteExercicio } = useDeleteExercicio();
  const { exercicioToDelete, setExercicioToDelete } = useExercicioListViewStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const handleDelete = async () => {
    if (!exercicioToDelete) return;

    try {
      setIsDeleting(true);
      await deleteExercicio(exercicioToDelete.Id);
      handleClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClose = () => {
    setExercicioToDelete(null);
    onClose();
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={handleClose}
      title="Excluir Exercício"
      content="Tem certeza que deseja excluir este exercício? Esta ação não pode ser desfeita."
      action={
        <LoadingButton
          variant="contained"
          color="error"
          onClick={handleDelete}
          loading={isDeleting}
        >
          Excluir
        </LoadingButton>
      }
    />
  );
}
