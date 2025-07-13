import { Button } from '@mui/material';

import { ConfirmDialog } from 'src/components/custom-dialog/confirm-dialog';

import { useDeletePlan } from '../hooks';
import { usePlanListViewStore } from '../stores/plan-list-view.store';
import { LoadingButton } from '@mui/lab';
import { useState } from 'react';

type DeletePlanDialogProps = {
  open: boolean;
  onClose: VoidFunction;
};

export function DeletePlanDialog({ open, onClose }: DeletePlanDialogProps) {
  const { deletePlan } = useDeletePlan();
  const { planToDelete, setPlanToDelete } = usePlanListViewStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const handleDelete = async () => {
    if (!planToDelete) return;

    try {
      setIsDeleting(true);
      await deletePlan(planToDelete.Id);
      handleClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClose = () => {
    setPlanToDelete(null);
    onClose();
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={handleClose}
      title="Excluir Plano"
      content="Tem certeza que deseja excluir este plano? Esta ação não pode ser desfeita."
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
