'use client';

import { useCallback, useMemo } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import { Button, Card } from '@mui/material';

import { paths } from 'src/routes/paths';

import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { DashboardContent } from 'src/layouts/dashboard';
import { DataGrid } from 'src/components/data-grid/data-grid';

import { AulaForm } from '../aula-form';
import { getAulaTableColumns } from '../table-columns';
import { useListAula, useAulaTable } from '../../hooks';
import { DeleteAulaDialog } from '../delete-aula-dialog';
import { useAulaListViewStore } from '../../stores/aula-list-view.store';
import { useAulaTypesStore } from '../../stores/aula-types.store';
import { AulaToolbar } from '../aula-toolbar';

import type { IAula } from '../../types';
import { useSettingsContext } from 'src/components/settings';

export function AulaListView() {
  const { currentAula, setCurrentAula, setAulaToDelete } = useAulaListViewStore();
  const createDialog = useBoolean();
  const deleteDialog = useBoolean();
  const table = useAulaTable();
  const debouncedSearch = useDebounce(table.search, 500);
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';
  const { getActiveTypes } = useAulaTypesStore();
  const activeTypes = getActiveTypes();

  const handleOpenCreate = useCallback(() => {
    setCurrentAula(null);
    createDialog.onTrue();
  }, [createDialog, setCurrentAula]);

  const handleOpenEdit = useCallback(
    (aula: IAula) => {
      setCurrentAula(aula);
      createDialog.onTrue();
    },
    [createDialog, setCurrentAula]
  );

  const handleOpenDelete = useCallback(
    (aula: IAula) => {
      setAulaToDelete(aula);
      deleteDialog.onTrue();
    },
    [deleteDialog, setAulaToDelete]
  );

  const handleOpenView = useCallback((aula: IAula) => {
    // Implementar visualização se necessário
    console.log('Visualizar aula:', aula);
  }, []);

  const handleCloseCreateDialog = useCallback(() => {
    setCurrentAula(null);
    createDialog.onFalse();
  }, [createDialog, setCurrentAula]);

  const columns = useMemo(
    () => getAulaTableColumns({ handleOpenEdit, handleOpenDelete, handleOpenView, activeTypes }),
    [handleOpenEdit, handleOpenDelete, handleOpenView, activeTypes]
  );

  const { aulas, isLoading, total } = useListAula({
    page: table.pagination.page || 0,
    limit: table.pagination.pageSize || 10,
    search: debouncedSearch || '',
    tipoAula: table.filter.tipoAula,
    status: table.filter.status,
    tenantId,
  });

  console.log('Filtros:', {
    tipoAula: table.filter.tipoAula,
    status: table.filter.status,
    search: debouncedSearch,
  });

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Aulas"
        links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Aulas' }]}
        action={
          <Button
            variant="contained"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={handleOpenCreate}
          >
            Nova Aula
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
          rows={aulas}
          columns={columns}
          loading={isLoading}
          rowCount={total}
          toolbar={AulaToolbar}
        />
      </Card>

      <AulaForm
        open={createDialog.value}
        onClose={handleCloseCreateDialog}
        currentAula={currentAula}
      />

      <DeleteAulaDialog open={deleteDialog.value} onClose={deleteDialog.onFalse} />
    </DashboardContent>
  );
}
