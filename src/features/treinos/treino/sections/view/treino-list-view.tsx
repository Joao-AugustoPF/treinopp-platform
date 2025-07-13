'use client';

import { useCallback, useMemo, useState } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import { Button, Card } from '@mui/material';

import { paths } from 'src/routes/paths';

import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { DashboardContent } from 'src/layouts/dashboard';
import { ITreino } from '../../types';
import { getTreinoTableColumns } from '../table-columns';
import { useListTreinos } from '../../hooks/use-list-treino';
import { useTreinoTable } from '../../hooks/use-treino-table';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { TreinoToolbar } from '../treino-toolbar';
import { TreinoForm } from '../treino-form';
import { useSettingsContext } from 'src/components/settings';

export function TreinoListView() {
  const createDialog = useBoolean();
  const [currentTreino, setCurrentTreino] = useState<ITreino | null>(null);
  const [treinoToDelete, setTreinoToDelete] = useState<ITreino | null>(null);
  const deleteDialog = useBoolean();
  const viewDialog = useBoolean();
  const table = useTreinoTable();
  const debouncedSearch = useDebounce(table.search, 500);
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  const handleOpenEdit = useCallback(
    (treino: ITreino) => {
      setCurrentTreino(treino);
      createDialog.onTrue();
    },
    [createDialog, setCurrentTreino]
  );

  const handleOpenDelete = useCallback(
    (treino: ITreino) => {
      setTreinoToDelete(treino);
      deleteDialog.onTrue();
    },
    [deleteDialog, setTreinoToDelete]
  );

  const handleOpenView = useCallback(
    (treino: ITreino) => {
      setCurrentTreino(treino);
      viewDialog.onTrue();
    },
    [viewDialog, setCurrentTreino]
  );

  const columns = useMemo(
    () => getTreinoTableColumns({ handleOpenEdit, handleOpenDelete, handleOpenView }),
    [handleOpenEdit, handleOpenDelete, handleOpenView]
  );

  const { treinos, isLoading, total } = useListTreinos({
    page: table.pagination.page || 0,
    limit: table.pagination.pageSize || 10,
    search: debouncedSearch || '',
    plan: table.filter.plan,
    aluno: table.filter.aluno,
    memberProfileId: '',
    tenantId,
  });

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Treinos"
        links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Treinos' }]}
        action={
          <Button
            variant="contained"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={createDialog.onTrue}
          >
            Novo Treino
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
          rows={treinos}
          columns={columns}
          loading={isLoading}
          rowCount={total}
          toolbar={TreinoToolbar}
        />
      </Card>

      <TreinoForm
        open={createDialog.value}
        onClose={() => {
          createDialog.onFalse();
          setCurrentTreino(null);
        }}
        currentTreino={currentTreino}
      />
    </DashboardContent>
  );
}
