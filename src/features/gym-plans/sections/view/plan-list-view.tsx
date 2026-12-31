'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import InputAdornment from '@mui/material/InputAdornment';
import TablePagination from '@mui/material/TablePagination';
import CircularProgress from '@mui/material/CircularProgress';

import { paths } from 'src/routes/paths';

import { useTable } from 'src/hooks/use-table';

import { DashboardContent } from 'src/layouts/dashboard';
import { RegrasMatricula } from 'src/features/financeiro/matriculas/politica';
import { ControleFinanceiroAcademia } from 'src/features/financeiro/controle-academia';

import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useAuthContext } from 'src/auth/hooks';

import { PlanCard } from '../plan-card';
import { PlanSort, PlanFiltersDrawer } from '../index';
import { DeletePlanDialog } from '../delete-plan-dialog';
import { useListPlans, usePlanFilters } from '../../hooks';
import { podeGerenciarPlanos } from '../../financeiro-regras';

import type { PlanoGrade } from '../../types/plan';

const PlanForm = dynamic(() => import('../plan-form').then((mod) => mod.PlanForm), {
  loading: () => <CircularProgress size={24} aria-label="Carregando" />,
});

const opcoesDuracao = [
  { value: '1', label: '1 mês' },
  { value: '3', label: '2–3 meses' },
  { value: '6', label: '4–6 meses' },
  { value: '12', label: '7–12 meses' },
  { value: '1200', label: '13 meses ou mais' },
];

const sortOptions = [
  { value: 'Nome', label: 'Nome' },
  { value: 'Valor', label: 'Preço' },
  { value: 'Duracao', label: 'Duração' },
];

export function PlanListView() {
  const { selection, account } = useAuthContext();
  return (
    <PlanosDaAcademia key={JSON.stringify([account?.id, selection?.academyId, selection?.role])} />
  );
}

function PlanosDaAcademia() {
  const { selection, account } = useAuthContext();
  const gerencia = podeGerenciarPlanos(selection?.role);
  const [planToDelete, setPlanToDelete] = useState<PlanoGrade | null>(null);
  const [currentPlan, setCurrentPlan] = useState<PlanoGrade | null>(null);
  const createDialog = useBoolean();
  const deleteDialog = useBoolean();
  const filtersDrawer = useBoolean();
  const filters = usePlanFilters();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 500);
  const table = useTable({
    criterios: JSON.stringify([
      account?.id,
      selection?.academyId,
      selection?.role,
      debouncedSearch,
      filters.state.duracao,
    ]),
    sortInicial: [{ field: 'Nome', sort: 'asc' }],
  });
  const duracaoRange = filters.getDuracaoRange(filters.state.duracao);
  const { plans, isLoading, total, error, mutate } = useListPlans({
    page: table.pagination.page,
    limit: table.pagination.pageSize,
    search: debouncedSearch,
    sort: table.sort[0]?.field,
    direcao: table.sort[0]?.sort ?? 'asc',
    duracao: filters.state.duracao,
    duracaoMin: duracaoRange?.min,
    duracaoMax: duracaoRange?.max,
  });
  const abrirFormulario = (plano: PlanoGrade | null) => {
    setCurrentPlan(plano);
    createDialog.onTrue();
  };
  const arquivar = (plano: PlanoGrade) => {
    setPlanToDelete(plano);
    deleteDialog.onTrue();
  };
  const carregando = search !== debouncedSearch || isLoading;

  return (
    <>
      <DashboardContent>
        <CustomBreadcrumbs
          heading="Planos"
          links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Planos' }]}
          action={
            gerencia && (
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                <RegrasMatricula />
                <Button
                  variant="contained"
                  startIcon={<Iconify icon="mingcute:add-line" />}
                  onClick={() => abrirFormulario(null)}
                >
                  Novo Plano
                </Button>
              </Stack>
            )
          }
        />
        <Card sx={{ mb: 3 }}>
          <Stack
            spacing={2}
            direction={{ xs: 'column', md: 'row' }}
            sx={{ alignItems: { md: 'center' }, p: 2.5 }}
          >
            <TextField
              size="small"
              label="Buscar planos"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Iconify icon="eva:search-fill" />
                    </InputAdornment>
                  ),
                },
              }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flexGrow: 1 }}
            />
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
              <PlanSort
                sort={table.sort[0]?.field || 'Nome'}
                direction={table.sort[0]?.sort ?? 'asc'}
                onSort={(field, sort) => table.onChangeSort([{ field, sort }])}
                sortOptions={sortOptions}
              />
              <PlanFiltersDrawer
                open={filtersDrawer.value}
                onOpen={filtersDrawer.onTrue}
                onClose={filtersDrawer.onFalse}
                canReset={filters.hasActiveFilters()}
                filters={filters}
                options={{ duracao: opcoesDuracao }}
              />
            </Stack>
          </Stack>
          {!carregando && !error && (
            <Stack spacing={1} sx={{ px: 2.5, pb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                {total} {total === 1 ? 'plano encontrado' : 'planos encontrados'}
              </Typography>
              {(filters.hasActiveFilters() || search) && (
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: 'wrap', alignItems: 'center' }}
                >
                  {filters.hasActiveFilters() && (
                    <Chip
                      size="small"
                      label={
                        opcoesDuracao.find((opcao) => opcao.value === filters.state.duracao)?.label
                      }
                      onDelete={() => filters.resetState()}
                    />
                  )}
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => {
                      filters.resetState();
                      setSearch('');
                    }}
                  >
                    Limpar filtros
                  </Button>
                </Stack>
              )}
            </Stack>
          )}
        </Card>
        {carregando ? (
          <Stack sx={{ alignItems: 'center', py: 5 }}>
            <CircularProgress aria-label="Carregando planos" />
          </Stack>
        ) : error ? (
          <Alert
            severity="error"
            action={<Button onClick={() => mutate()}>Tentar novamente</Button>}
          >
            Não foi possível carregar os planos.
          </Alert>
        ) : plans.length === 0 ? (
          <Card sx={{ py: 3 }}>
            <EmptyContent
              title="Nenhum plano encontrado"
              description={
                gerencia
                  ? 'Confira a busca e os filtros ou cadastre um plano.'
                  : 'Confira a busca e os filtros.'
              }
            />
          </Card>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(3, minmax(0, 1fr))',
              },
              gap: 2,
            }}
          >
            {plans.map((plano) => (
              <PlanCard
                key={plano.Id}
                plano={plano}
                gerencia={gerencia}
                onEdit={abrirFormulario}
                onArchive={arquivar}
              />
            ))}
          </Box>
        )}
        {!carregando && !error && total > 0 && (
          <TablePagination
            component="div"
            count={total}
            page={table.pagination.page}
            rowsPerPage={table.pagination.pageSize}
            rowsPerPageOptions={[5, 10, 20]}
            labelRowsPerPage="Por página"
            getItemAriaLabel={(type) =>
              type === 'next'
                ? 'Próxima página'
                : type === 'previous'
                  ? 'Página anterior'
                  : type === 'first'
                    ? 'Primeira página'
                    : 'Última página'
            }
            sx={{
              '& .MuiTablePagination-toolbar': {
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
                px: { xs: 0, sm: 2 },
              },
              '& .MuiTablePagination-spacer': { display: 'none' },
              '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { m: 0.5 },
            }}
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            onPageChange={(_, page) => table.onChangePagination({ ...table.pagination, page })}
            onRowsPerPageChange={(e) =>
              table.onChangePagination({ page: 0, pageSize: Number(e.target.value) })
            }
          />
        )}
        <Stack sx={{ mt: 3 }}>
          <ControleFinanceiroAcademia />
        </Stack>
      </DashboardContent>
      {createDialog.value && (
        <PlanForm
          open
          onClose={() => {
            setCurrentPlan(null);
            createDialog.onFalse();
          }}
          currentPlan={currentPlan}
        />
      )}
      {deleteDialog.value && planToDelete && (
        <DeletePlanDialog
          open
          planToDelete={planToDelete}
          onClose={() => {
            setPlanToDelete(null);
            deleteDialog.onFalse();
          }}
        />
      )}
    </>
  );
}
