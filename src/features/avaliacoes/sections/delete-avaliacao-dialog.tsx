'use client';

import { useCallback, useState } from 'react';

import {
  Dialog,
  Button,
  DialogTitle,
  DialogContent,
  DialogActions,
  DialogContentText,
  CircularProgress,
} from '@mui/material';

import { useDeleteAvaliacao } from '../hooks/use-delete-avaliacao';
import { useAvaliacaoListViewStore } from '../stores/avaliacao-list-view.store';
import { ConfirmDialog } from 'src/components/custom-dialog';
import { LoadingButton } from '@mui/lab';

type Props = {
  dialog: {
    value: boolean;
    onTrue: VoidFunction;
    onFalse: VoidFunction;
  };
  treinadorId: string;
};

export function DeleteAvaliacaoDialog({ dialog, treinadorId }: Props) {
  const { avaliacaoToDelete, setAvaliacaoToDelete } = useAvaliacaoListViewStore();
  const { deleteAvaliacao } = useDeleteAvaliacao(treinadorId);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleClose = useCallback(() => {
    dialog.onFalse();
    setAvaliacaoToDelete(null);
  }, [dialog, setAvaliacaoToDelete]);

  const handleDelete = useCallback(async () => {
    if (!avaliacaoToDelete) return;

    try {
      setIsDeleting(true);
      await deleteAvaliacao(avaliacaoToDelete.Id);
      handleClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsDeleting(false);
    }
  }, [avaliacaoToDelete, deleteAvaliacao, handleClose]);

  return (
    <ConfirmDialog
      open={dialog.value}
      onClose={handleClose}
      title="Excluir Avaliação"
      content={`Tem certeza que deseja excluir a avaliação do aluno "${avaliacaoToDelete?.PerfilMembroId?.Nome}"?`}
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
