'use client';

import { useMemo, useCallback } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import Card from '@mui/material/Card';
import Button from '@mui/material/Button';

import { paths } from 'src/routes/paths';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { PlanForm } from '../plan-form';
import { useListPlans, usePlanTable } from '../../hooks';
import { getPlanTableColumns } from '../table-columns';
import { DeletePlanDialog } from '../delete-plan-dialog';
import { usePlanListViewStore } from '../../stores/plan-list-view.store';
import { PlanToolbar } from '../index';

import type { IPlan } from '../../types/plan';
import { useSettingsContext } from 'src/components/settings';

export function PlanListView() {
  const { currentPlan, setCurrentPlan, setPlanToDelete } = usePlanListViewStore();
  const createDialog = useBoolean();
  const deleteDialog = useBoolean();
  const { workspace } = useSettingsContext();

  const table = usePlanTable();
  const debouncedSearch = useDebounce(table.search, 500);

  const { plans, isLoading, isValidating, total } = useListPlans({
    page: table.pagination.page || 0,
    limit: table.pagination.pageSize || 10,
    search: debouncedSearch || '',
    duracao: table.filter.duracao,
    tenantId: workspace?.tenantId || workspace?.id || '',
  });

  const handleOpenCreate = useCallback(() => {
    setCurrentPlan(null);
    createDialog.onTrue();
  }, [createDialog, setCurrentPlan]);

  const handleOpenEdit = useCallback(
    (plan: IPlan) => {
      setCurrentPlan(plan);
      createDialog.onTrue();
    },
    [createDialog, setCurrentPlan]
  );

  const handleOpenDelete = useCallback(
    (plan: IPlan) => {
      setPlanToDelete(plan);
      deleteDialog.onTrue();
    },
    [deleteDialog, setPlanToDelete]
  );

  const columns = useMemo(
    () =>
      getPlanTableColumns({
        handleOpenEdit,
        handleOpenDelete,
      }),
    [handleOpenEdit, handleOpenDelete]
  );

  return (
    <>
      <DashboardContent>
        <CustomBreadcrumbs
          heading="Planos"
          links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Planos' }]}
          action={
            <Button
              variant="contained"
              color="primary"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={handleOpenCreate}
            >
              Novo Plano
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
            rows={plans}
            columns={columns}
            loading={isLoading || isValidating}
            rowCount={total}
            toolbar={PlanToolbar}
            getRowId={(row) => row.Id}
          />
        </Card>
      </DashboardContent>

      <PlanForm
        open={createDialog.value}
        onClose={() => {
          setCurrentPlan(null);
          createDialog.onFalse();
        }}
        currentPlan={currentPlan}
      />

      <DeletePlanDialog open={deleteDialog.value} onClose={deleteDialog.onFalse} />
    </>
  );
}
