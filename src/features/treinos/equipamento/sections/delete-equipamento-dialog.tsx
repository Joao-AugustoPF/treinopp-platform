import { Button } from '@mui/material';

import { ConfirmDialog } from 'src/components/custom-dialog/confirm-dialog';

import { useDeleteEquipamento } from '../hooks';
import { useEquipamentoListViewStore } from '../stores/equipamento-list-view.store';
import { LoadingButton } from '@mui/lab';
import { useState } from 'react';

type DeleteEquipamentoDialogProps = {
  open: boolean;
  onClose: VoidFunction;
};

export function DeleteEquipamentoDialog({ open, onClose }: DeleteEquipamentoDialogProps) {
  const { deleteEquipamento } = useDeleteEquipamento();
  const { equipamentoToDelete, setEquipamentoToDelete } = useEquipamentoListViewStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const handleDelete = async () => {
    if (!equipamentoToDelete) return;

    try {
      setIsDeleting(true);
      await deleteEquipamento(equipamentoToDelete.Id);
      handleClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClose = () => {
    setEquipamentoToDelete(null);
    onClose();
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={handleClose}
      title="Excluir Equipamento"
      content="Tem certeza que deseja excluir este equipamento? Esta ação não pode ser desfeita."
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
