'use client';

import { useMemo, useState } from 'react';
import { useDebounce } from 'minimal-shared/hooks';
import { useRouter, useSearchParams } from 'next/navigation';

import { Box, Card, Alert, Stack, Button, useTheme, TextField, useMediaQuery } from '@mui/material';

import { paths } from 'src/routes/paths';

import { useTable } from 'src/hooks/use-table';

import { errorMessage } from 'src/lib/treinopp';
import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { proporcaoIndicador } from 'src/components/indicadores/proporcao';
import { BarraIndicadores } from 'src/components/indicadores/barra-indicadores';

import { useAuthContext } from 'src/auth/hooks';

import { AlunoSort } from '../aluno-sort';
import { AlunoCard } from '../aluno-card';
import { AlunoForm } from '../aluno-form';
import { Status, type IAluno } from '../../types/aluno';
import { podeGerenciarAlunos } from '../../alunos-dados';
import { useListAlunos, useAlunoFilters } from '../../hooks';
import { AlunoFiltersDrawer } from '../aluno-filters-drawer';
import { AlunoFiltersResult } from '../aluno-filters-result';
import { type AcaoAluno, AlunoAcoesDialog } from '../aluno-acoes';
import { statusLabels, getAlunoTableColumns } from '../table-columns';

const alturaCompacta = () => 'auto' as const;
export function AlunoListView() {
  const { selection, membership, account } = useAuthContext();
  const router = useRouter();
  const param = useSearchParams().get('treinadorId');
  const treinadorId =
    selection?.role === 'TRAINER' ? membership?.treinadorId : param ? Number(param) : undefined;
  if (
    (selection?.role === 'TRAINER' || param !== null) &&
    (!treinadorId || !Number.isSafeInteger(treinadorId) || treinadorId < 1)
  ) {
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => router.replace(paths.aluno.list)}>Voltar</Button>}
      >
        Treinador inválido ou sem vínculo ativo.
      </Alert>
    );
  }
  return (
    <AlunosDaAcademia
      key={[account?.id, selection?.academyId, selection?.role, treinadorId].join(':')}
      treinadorId={treinadorId}
    />
  );
}

function AlunosDaAcademia({ treinadorId }: { treinadorId?: number }) {
  const theme = useTheme();
  const compacto = useMediaQuery(theme.breakpoints.down('md'));
  const { selection, account } = useAuthContext();
  const router = useRouter();
  const gerencia = podeGerenciarAlunos(selection?.role);
  const filters = useAlunoFilters();
  const [busca, setBusca] = useState('');
  const query = useDebounce(busca, 400);
  const table = useTable({
    criterios: JSON.stringify([
      account?.id,
      selection?.academyId,
      selection?.role,
      busca,
      query,
      filters.state.status,
      treinadorId,
    ]),
    sortInicial: [{ field: 'Nome', sort: 'asc' }],
  });
  const sort = table.sort[0]?.field ?? 'Nome';
  const direction = table.sort[0]?.sort ?? 'asc';
  const [drawer, setDrawer] = useState(false);
  const [acao, setAcao] = useState<{ tipo: AcaoAluno; aluno: IAluno } | null>(null);
  const [novo, setNovo] = useState(false);
  const { alunos, total, isLoading, isValidating, error, mutate } = useListAlunos({
    page: table.pagination.page,
    limit: table.pagination.pageSize,
    search: query,
    sort,
    direction,
    status: filters.state.status,
    treinadorId,
  });
  const columns = useMemo(
    () =>
      getAlunoTableColumns({
        gerencia,
        compacto,
        editar: (aluno) => setAcao({ tipo: 'editar', aluno }),
        inativar: (aluno) => setAcao({ tipo: 'inativar', aluno }),
        reativar: (aluno) => setAcao({ tipo: 'reativar', aluno }),
        convite: (aluno) => setAcao({ tipo: 'convite', aluno }),
        financeiro: (aluno) => setAcao({ tipo: 'financeiro', aluno }),
      }),
    [gerencia, compacto]
  );
  const options = {
    status: Object.values(Status).map((value) => ({ value, label: statusLabels[value] })),
  };
  const cards = [
    {
      title: 'Total',
      descricao: 'Total de alunos que correspondem à busca e aos filtros.',
      value: total,
      icon: 'solar:user-bold-duotone',
      color: theme.vars.palette.primary.main,
    },
    {
      title: 'Ativos',
      descricao: 'Alunos ativos na página atual.',
      value: alunos.filter((a) => a.Status === Status.ACTIVE).length,
      icon: 'solar:check-circle-bold-duotone',
      color: theme.vars.palette.success.main,
    },
    {
      title: 'Inativos',
      descricao: 'Alunos inativos na página atual.',
      value: alunos.filter((a) => a.Status === Status.INACTIVE).length,
      icon: 'solar:close-circle-bold-duotone',
      color: theme.vars.palette.error.main,
    },
    {
      title: 'Pendentes',
      descricao: 'Alunos pendentes na página atual.',
      value: alunos.filter((a) => a.Status === Status.PENDING).length,
      icon: 'solar:clock-circle-bold-duotone',
      color: theme.vars.palette.warning.main,
    },
    {
      title: 'Bloqueados',
      descricao: 'Alunos bloqueados na página atual.',
      value: alunos.filter((a) => a.Status === Status.BLOCKED).length,
      icon: 'solar:forbidden-bold-duotone',
      color: theme.vars.palette.grey[600],
    },
  ];
  return (
    <>
      <DashboardContent>
        <CustomBreadcrumbs
          heading="Ficha cadastral"
          links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Alunos' }]}
          action={
            gerencia && (
              <Button
                variant="contained"
                startIcon={<Iconify icon="mingcute:add-line" />}
                onClick={() => setNovo(true)}
              >
                Novo Aluno
              </Button>
            )
          }
        />
        {treinadorId && selection?.role !== 'TRAINER' && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={<Button onClick={() => router.replace(paths.aluno.list)}>Ver todos</Button>}
          >
            Alunos vinculados ao treinador #{treinadorId}
          </Alert>
        )}
        <Box sx={{ mb: 3 }}>
          <BarraIndicadores titulo="Indicadores de alunos">
            {cards.map((c) => (
              <AlunoCard
                key={c.title}
                {...c}
                carregando={isLoading}
                percent={
                  c.title === 'Total'
                    ? total
                      ? 100
                      : 0
                    : Math.round(proporcaoIndicador(c.value, alunos.length))
                }
              />
            ))}
          </BarraIndicadores>
        </Box>
        <Card sx={{ mb: 3 }}>
          <Stack
            spacing={2}
            direction={{ xs: 'column', md: 'row' }}

            sx={{ alignItems: { xs: 'stretch', md: 'center' }, p: 2.5 }}
          >
            <TextField
              label="Buscar aluno"
              placeholder="Buscar aluno..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              sx={{ flexGrow: 1 }}
            />
            <Stack
              direction="row"
              sx={{
                alignItems: 'center',
                gap: 1,
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              <AlunoSort
                sort={sort}
                direction={direction}
                onSort={(field, order) => table.onChangeSort([{ field, sort: order }])}
              />
              <AlunoFiltersDrawer
                open={drawer}
                onOpen={() => setDrawer(true)}
                onClose={() => setDrawer(false)}
                canReset={filters.hasActiveFilters()}
                filters={filters}
                options={options}
              />
            </Stack>
          </Stack>
          <AlunoFiltersResult
            busca={busca}
            onReset={() => setBusca('')}
            filters={filters}
            totalResults={total}
          />
        </Card>
        {error && (
          <Alert
            severity="error"
            action={<Button onClick={() => mutate()}>Tentar novamente</Button>}
          >
            {errorMessage(error)}
          </Alert>
        )}
        <Card
          sx={{
            minHeight: { xs: 340, md: 640 },
            flexGrow: { md: 1 },
            display: { md: 'flex' },
            height: { xs: 'min(65vh,720px)', md: '1px' },
            flexDirection: { md: 'column' },
          }}
        >
          <DataGrid
            table={
              compacto
                ? {
                    ...table,
                    visibleColumns: {
                      Telefone: false,
                      Status: false,
                      MaxBookings: false,
                      financeiro: false,
                    },
                  }
                : table
            }
            disableColumnMenu={compacto}
            getRowHeight={compacto ? alturaCompacta : undefined}
            rows={busca === query ? alunos : []}
            columns={columns}
            loading={busca !== query || isLoading || isValidating}
            rowCount={busca === query ? total : 0}
          />
        </Card>
      </DashboardContent>
      {novo && <AlunoForm open onClose={() => setNovo(false)} />}
      {acao && (
        <AlunoAcoesDialog
          key={acao.tipo + acao.aluno.Id}
          acao={acao.tipo}
          aluno={acao.aluno}
          onClose={() => setAcao(null)}
        />
      )}
    </>
  );
}
