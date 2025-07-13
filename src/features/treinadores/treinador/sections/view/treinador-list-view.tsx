'use client';

import { useMemo, useCallback } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import Button from '@mui/material/Button';
import { Card } from '@mui/material';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { paths } from 'src/routes/paths';

import { useListTreinadores, useTreinadorTable } from '../../hooks';
import { useTreinadorListViewStore } from '../../stores/treinador-list-view.store';
import {
  TreinadorForm,
  DeleteTreinadorDialog,
  getTreinadorTableColumns,
  TreinadorToolbar,
} from '../';

import type { ITreinador } from '../../types';
import { useSettingsContext } from 'src/components/settings';

export function TreinadorListView() {
  const { setCurrentTreinador, setTreinadorToDelete } = useTreinadorListViewStore();
  const createDialog = useBoolean();
  const deleteDialog = useBoolean();
  const viewDialog = useBoolean();
  const { workspace } = useSettingsContext();
  const table = useTreinadorTable();
  const debouncedSearch = useDebounce(table.search, 500);

  const { treinadores, isLoading, isValidating, total } = useListTreinadores({
    page: table.pagination.page || 0,
    limit: table.pagination.pageSize || 10,
    search: debouncedSearch || '',
    status: table.filter.status,
    tenantId: workspace?.tenantId || workspace?.id || '',
  });

  const handleOpenCreate = useCallback(() => {
    setCurrentTreinador(null);
    createDialog.onTrue();
  }, [createDialog, setCurrentTreinador]);

  const handleOpenEdit = useCallback(
    (treinador: ITreinador) => {
      setCurrentTreinador(treinador);
      createDialog.onTrue();
    },
    [createDialog, setCurrentTreinador]
  );

  const handleOpenDelete = useCallback(
    (treinador: ITreinador) => {
      setTreinadorToDelete(treinador);
      deleteDialog.onTrue();
    },
    [deleteDialog, setTreinadorToDelete]
  );

  const handleOpenView = useCallback(
    (treinador: ITreinador) => {
      setCurrentTreinador(treinador);
      viewDialog.onTrue();
    },
    [viewDialog, setCurrentTreinador]
  );

  const columns = useMemo(
    () => getTreinadorTableColumns({ handleOpenEdit, handleOpenDelete, handleOpenView }),
    [handleOpenDelete, handleOpenEdit, handleOpenView]
  );

  return (
    <>
      <DashboardContent>
        <CustomBreadcrumbs
          heading="Treinadores"
          links={[{ name: 'Dashboard', href: '/dashboard' }, { name: 'Treinadores' }]}
          action={
            <Button
              variant="contained"
              color="primary"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={handleOpenCreate}
            >
              Novo Treinador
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
            rows={treinadores}
            columns={columns}
            loading={isLoading || isValidating}
            rowCount={total}
            toolbar={TreinadorToolbar}
            getRowId={(row) => row.Id}
          />
        </Card>
      </DashboardContent>
      <TreinadorForm dialog={createDialog} />
      <DeleteTreinadorDialog dialog={deleteDialog} />
      <TreinadorForm dialog={viewDialog} readOnly />
    </>
  );
}
