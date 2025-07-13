'use client';

import { useMemo, useCallback } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import { Card, Stack, Divider, useTheme } from '@mui/material';
import Button from '@mui/material/Button';

import { paths } from 'src/routes/paths';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useListNotificacoes, useNotificacaoTable } from '../../hooks';
import { getNotificacaoTableColumns } from '../table-columns';
import { useNotificacaoListViewStore } from '../../stores/notificacao-list-view.store';
import { NotificacaoToolbar } from '../notificacao-toolbar';
import { NotificacaoCard } from '../notificacao-card';
import { NotificacaoForm } from '../notificacao-form';
import { DeleteNotificacaoDialog } from '../delete-notificacao-dialog';

import type { INotificacao } from '../../types/notificacao';
import { NotificacaoTipo } from '../../types/notificacao';
import { useSettingsContext } from 'src/components/settings';

export function NotificacaoListView() {
  const theme = useTheme();
  const { setCurrentNotificacao, setNotificacaoToDelete, currentNotificacao } =
    useNotificacaoListViewStore();

  const createDialog = useBoolean();
  const deleteDialog = useBoolean();

  const table = useNotificacaoTable();
  const { workspace } = useSettingsContext();
  const debouncedSearch = useDebounce(table.search, 500);

  const { notificacoes, isLoading, isValidating, total } = useListNotificacoes({
    page: table.pagination.page || 0,
    limit: table.pagination.pageSize || 10,
    search: debouncedSearch || '',
    tipo: table.filter.tipo,
    tenantId: workspace?.tenantId || workspace?.id || '',
  });

  // Calcular estatísticas baseadas nos dados reais
  const stats = useMemo(() => {
    const info = notificacoes.filter(
      (notificacao: INotificacao) => notificacao.Tipo === NotificacaoTipo.INFO
    ).length;
    const success = notificacoes.filter(
      (notificacao: INotificacao) => notificacao.Tipo === NotificacaoTipo.SUCCESS
    ).length;
    const warning = notificacoes.filter(
      (notificacao: INotificacao) => notificacao.Tipo === NotificacaoTipo.WARNING
    ).length;
    const error = notificacoes.filter(
      (notificacao: INotificacao) => notificacao.Tipo === NotificacaoTipo.ERROR
    ).length;

    return {
      total: notificacoes.length,
      info,
      success,
      warning,
      error,
    };
  }, [notificacoes]);

  const handleOpenCreate = useCallback(() => {
    setCurrentNotificacao(null);
    createDialog.onTrue();
  }, [createDialog, setCurrentNotificacao]);

  const handleOpenEdit = useCallback(
    (notificacao: INotificacao) => {
      setCurrentNotificacao(notificacao);
      createDialog.onTrue();
    },
    [createDialog, setCurrentNotificacao]
  );

  const handleOpenDelete = useCallback(
    (notificacao: INotificacao) => {
      setNotificacaoToDelete(notificacao);
      deleteDialog.onTrue();
    },
    [deleteDialog, setNotificacaoToDelete]
  );

  const columns = useMemo(
    () =>
      getNotificacaoTableColumns({
        handleOpenEdit,
        handleOpenDelete,
      }),
    [handleOpenDelete, handleOpenEdit]
  );

  return (
    <>
      <DashboardContent>
        <CustomBreadcrumbs
          heading="Notificações"
          links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Notificações' }]}
          action={
            <Button
              variant="contained"
              color="primary"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={handleOpenCreate}
            >
              Nova Notificação
            </Button>
          }
        />

        <Card sx={{ mb: { xs: 3, md: 5 } }}>
          <Scrollbar>
            <Stack
              divider={<Divider orientation="vertical" flexItem sx={{ borderStyle: 'dashed' }} />}
              sx={{ py: 2, flexDirection: 'row' }}
            >
              <NotificacaoCard
                percent={100}
                title="Total"
                total={total}
                value={stats.total}
                icon="solar:bell-bold"
                color={theme.vars.palette.primary.main}
              />
              <NotificacaoCard
                percent={stats.total > 0 ? Math.round((stats.info / stats.total) * 100) : 0}
                title="Informação"
                total={stats.total}
                value={stats.info}
                icon="solar:info-circle-bold-duotone"
                color={theme.vars.palette.info.main}
              />
              <NotificacaoCard
                percent={stats.total > 0 ? Math.round((stats.success / stats.total) * 100) : 0}
                title="Sucesso"
                total={stats.total}
                value={stats.success}
                icon="solar:check-circle-bold-duotone"
                color={theme.vars.palette.success.main}
              />
              <NotificacaoCard
                percent={stats.total > 0 ? Math.round((stats.warning / stats.total) * 100) : 0}
                title="Aviso"
                total={stats.total}
                value={stats.warning}
                icon="solar:shield-warning-bold"
                color={theme.vars.palette.warning.main}
              />
              <NotificacaoCard
                percent={stats.total > 0 ? Math.round((stats.error / stats.total) * 100) : 0}
                title="Erro"
                total={stats.total}
                value={stats.error}
                icon="solar:close-circle-bold-duotone"
                color={theme.vars.palette.error.main}
              />
            </Stack>
          </Scrollbar>
        </Card>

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
            rows={notificacoes}
            columns={columns}
            loading={isLoading || isValidating}
            rowCount={total}
            toolbar={NotificacaoToolbar}
          />
        </Card>
      </DashboardContent>

      <NotificacaoForm
        open={createDialog.value}
        onClose={createDialog.onFalse}
        currentNotificacao={currentNotificacao}
      />

      <DeleteNotificacaoDialog dialog={deleteDialog} />
    </>
  );
}
