'use client';

import { useCallback, useMemo } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import { Button, Card } from '@mui/material';

import { paths } from 'src/routes/paths';

import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { DashboardContent } from 'src/layouts/dashboard';
import { IEquipamento } from '../../types';
import { getEquipamentoTableColumns } from '../table-columns';
import { useListEquipamentos } from '../../hooks/use-list-equipamento';
import { useEquipamentoTable } from '../../hooks/use-equipamento-table';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { EquipamentoToolbar } from '../equipamento-toolbar';
import { EquipamentoForm } from '../equipamento-form';
import { DeleteEquipamentoDialog } from '../delete-equipamento-dialog';
import { useEquipamentoListViewStore } from '../../stores/equipamento-list-view.store';

import type { IEquipamentoTableFilters } from '../../types';
import { useSettingsContext } from 'src/components/settings';

export function EquipamentoListView() {
  const { currentEquipamento, setCurrentEquipamento, setEquipamentoToDelete } =
    useEquipamentoListViewStore();
  const createDialog = useBoolean();
  const deleteDialog = useBoolean();
  const table = useEquipamentoTable();
  const debouncedSearch = useDebounce(table.search, 500);
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';
  const handleOpenCreate = useCallback(() => {
    setCurrentEquipamento(null);
    createDialog.onTrue();
  }, [createDialog, setCurrentEquipamento]);

  const handleOpenEdit = useCallback(
    (equipamento: IEquipamento) => {
      setCurrentEquipamento(equipamento);
      createDialog.onTrue();
    },
    [createDialog, setCurrentEquipamento]
  );

  const handleOpenDelete = useCallback(
    (equipamento: IEquipamento) => {
      setEquipamentoToDelete(equipamento);
      deleteDialog.onTrue();
    },
    [deleteDialog, setEquipamentoToDelete]
  );

  const handleOpenView = useCallback((equipamento: IEquipamento) => {
    // Implementar visualização se necessário
    console.log('Visualizar equipamento:', equipamento);
  }, []);

  const handleCloseCreateDialog = useCallback(() => {
    setCurrentEquipamento(null);
    createDialog.onFalse();
  }, [createDialog, setCurrentEquipamento]);

  const columns = useMemo(
    () => getEquipamentoTableColumns({ handleOpenEdit, handleOpenDelete, handleOpenView }),
    [handleOpenEdit, handleOpenDelete, handleOpenView]
  );

  const { equipamentos, isLoading, total } = useListEquipamentos({
    page: table.pagination.page || 0,
    limit: table.pagination.pageSize || 10,
    search: debouncedSearch || '',
    category: table.filter.category,
    muscleGroup: table.filter.muscleGroup,
    tenantId,
  });

  console.log('Filtros:', {
    category: table.filter.category,
    muscleGroup: table.filter.muscleGroup,
    search: debouncedSearch,
  });

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Equipamentos"
        links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Equipamentos' }]}
        action={
          <Button
            variant="contained"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={handleOpenCreate}
          >
            Novo Equipamento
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
          rows={equipamentos}
          columns={columns}
          loading={isLoading}
          rowCount={total}
          toolbar={EquipamentoToolbar}
        />
      </Card>

      <EquipamentoForm
        open={createDialog.value}
        onClose={handleCloseCreateDialog}
        currentEquipamento={currentEquipamento}
      />

      <DeleteEquipamentoDialog open={deleteDialog.value} onClose={deleteDialog.onFalse} />
    </DashboardContent>
  );
}
