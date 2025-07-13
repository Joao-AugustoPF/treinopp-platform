'use client';

import { useCallback, useMemo } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import { Button, Card } from '@mui/material';

import { paths } from 'src/routes/paths';

import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { DashboardContent } from 'src/layouts/dashboard';
import { IExercise } from '../../types';
import { getEquipamentoTableColumns } from '../table-columns';
import { useListExercicios } from '../../hooks/use-list-exercicio';
import { useExercicioTable } from '../../hooks/use-exercicio-table';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { ExercicioToolbar } from '../exercicio-toolbar';
import { ExerciseForm } from '../exercicio-form';
import { DeleteExercicioDialog } from '../delete-exercicio-dialog';
import { useExercicioListViewStore } from '../../stores/exercicio-list-view.store';
import { useSettingsContext } from 'src/components/settings';

export function ExerciseListView() {
  const { currentExercicio, setCurrentExercicio, setExercicioToDelete } =
    useExercicioListViewStore();
  const createDialog = useBoolean();
  const deleteDialog = useBoolean();
  const table = useExercicioTable();
  const debouncedSearch = useDebounce(table.search, 500);
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  const handleOpenCreate = useCallback(() => {
    setCurrentExercicio(null);
    createDialog.onTrue();
  }, [createDialog, setCurrentExercicio]);

  const handleOpenEdit = useCallback(
    (exercise: IExercise) => {
      setCurrentExercicio(exercise);
      createDialog.onTrue();
    },
    [createDialog, setCurrentExercicio]
  );

  const handleOpenDelete = useCallback(
    (exercise: IExercise) => {
      setExercicioToDelete(exercise);
      deleteDialog.onTrue();
    },
    [deleteDialog, setExercicioToDelete]
  );

  const handleOpenView = useCallback((exercise: IExercise) => {
    // Implementar visualização se necessário
    console.log('Visualizar exercício:', exercise);
  }, []);

  const handleCloseCreateDialog = useCallback(() => {
    setCurrentExercicio(null);
    createDialog.onFalse();
  }, [createDialog, setCurrentExercicio]);

  const columns = useMemo(
    () => getEquipamentoTableColumns({ handleOpenEdit, handleOpenDelete, handleOpenView }),
    [handleOpenEdit, handleOpenDelete, handleOpenView]
  );

  const { exercicios, isLoading, total } = useListExercicios({
    page: table.pagination.page || 0,
    limit: table.pagination.pageSize || 10,
    search: debouncedSearch || '',
    equipment: table.filter.equipment,
    tenantId,
  });

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Exercícios"
        links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Exercícios' }]}
        action={
          <Button
            variant="contained"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={handleOpenCreate}
          >
            Novo Exercício
          </Button>
        }
      />

      <Card
        sx={{
          minHeight: 640,
          flexGrow: { md: 1 },
          display: { md: 'flex' },
          height: { xs: 800, md: '1px' },
          flexDirection: { md: 'column' },
        }}
      >
        <DataGrid
          {...table}
          rows={exercicios}
          columns={columns}
          loading={isLoading}
          rowCount={total}
          toolbar={ExercicioToolbar}
        />
      </Card>

      <ExerciseForm
        open={createDialog.value}
        onClose={handleCloseCreateDialog}
        currentExercise={currentExercicio}
      />

      <DeleteExercicioDialog open={deleteDialog.value} onClose={deleteDialog.onFalse} />
    </DashboardContent>
  );
}
