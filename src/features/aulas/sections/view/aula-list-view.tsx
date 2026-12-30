'use client';

import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import dynamic from 'next/dynamic';
import { useRef, useMemo, useState } from 'react';
import { useBoolean, useDebounce } from 'minimal-shared/hooks';

import CircularProgress from '@mui/material/CircularProgress';
import { Card, Alert, Button, Typography } from '@mui/material';

import { paths } from 'src/routes/paths';

import { useTable } from 'src/hooks/use-table';

import { DashboardContent } from 'src/layouts/dashboard';
import { horarioLocal, instanteDaAcademia } from 'src/lib/horarios';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';

import { Iconify } from 'src/components/iconify';
import { DataGrid } from 'src/components/data-grid/data-grid';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemAulas } from '../../aulas-erros';
import { getAulaTableColumns } from '../table-columns';
import { useAulas, useAulaFilters } from '../../hooks';
import { DeleteAulaDialog } from '../delete-aula-dialog';
import { AulaTableToolbar } from '../aula-table-toolbar';
import { SeletorPessoaAula } from '../seletor-pessoa-aula';
import { AulaFiltersDrawer, AulaFiltersResult } from '../index';
import { tiposAula, somarDias, estadosAula, periodoAulas, type AulaGrade } from '../../aulas-dados';

const AulaForm = dynamic(() => import('../aula-form').then((mod) => mod.AulaForm), {
  loading: () => <CircularProgress size={24} aria-label="Carregando" />,
});

const AulaDetalhe = dynamic(() => import('../aula-detalhe').then((mod) => mod.AulaDetalhe), {
  loading: () => <CircularProgress size={24} aria-label="Carregando" />,
});

export function AulaListView() {
  const { data: academia, error, isLoading, mutate } = useEspacoAtual();
  if (error)
    return (
      <DashboardContent>
        <Alert severity="error">
          {mensagemAulas(error)} <Button onClick={() => mutate()}>Tentar novamente</Button>
        </Alert>
      </DashboardContent>
    );
  if (isLoading || !academia)
    return (
      <DashboardContent>
        <Typography>Carregando academia…</Typography>
      </DashboardContent>
    );
  return <ListaAulas key={academia.id + ':' + academia.fuso} fuso={academia.fuso} />;
}

function dataCivil(data: Dayjs | null) {
  if (!data?.isValid() || data.year() < 1900 || data.year() > 2099) return '';
  return data.format('YYYY-MM-DD');
}

function ListaAulas({ fuso }: { fuso: string }) {
  const { selection, account } = useAuthContext();
  const papel = selection?.role ?? '';
  const equipe = papel === 'OWNER' || papel === 'SUPPORT';
  const hoje = horarioLocal(new Date(), fuso).slice(0, 10);
  const [dataPrimeiro, setPrimeiro] = useState<Dayjs | null>(() => dayjs(hoje));
  const [dataUltimo, setUltimo] = useState<Dayjs | null>(() => dayjs(somarDias(hoje, 30)));
  const primeiro = dataCivil(dataPrimeiro);
  const ultimo = dataCivil(dataUltimo);
  const [busca, setBusca] = useState('');
  const buscaDebounce = useDebounce(busca, 500);
  const buscaConsulta = busca ? buscaDebounce : '';
  const [formAberto, setFormAberto] = useState(false);
  const [editar, setEditar] = useState<AulaGrade | null>(null);
  const [cancelar, setCancelar] = useState<AulaGrade | null>(null);
  const [detalhe, setDetalhe] = useState<number | null>(null);
  const drawer = useBoolean();
  const filters = useAulaFilters();
  const table = useTable({
    criterios: JSON.stringify([
      account?.id,
      selection?.academyId,
      papel,
      primeiro,
      ultimo,
      busca,
      buscaConsulta,
      filters.state,
    ]),
  });
  let periodo = { inicio: '', fim: '' };
  let erroPeriodo = '';
  try {
    periodo = periodoAulas(primeiro, ultimo, fuso, instanteDaAcademia);
  } catch (e) {
    erroPeriodo = mensagemAulas(e);
  }
  const { aulas, total, isLoading, isValidating, error, mutate } = useAulas({
    page: table.pagination.page,
    limit: table.pagination.pageSize,
    ...periodo,
    q: buscaConsulta,
    tipo: filters.state.tipoAula,
    status: filters.state.status,
    treinadorId: filters.state.treinadorId,
  });
  const escopo = JSON.stringify([
    account?.id,
    selection?.academyId,
    papel,
    periodo,
    buscaConsulta,
    filters.state,
    table.pagination.pageSize,
  ]);
  const anterior = useRef<{ escopo: string; total: number } | null>(null);
  if (anterior.current?.escopo !== escopo) anterior.current = null;
  if (total !== undefined) anterior.current = { escopo, total };
  const colunas = useMemo(
    () =>
      getAulaTableColumns({
        fuso,
        papel,
        abrirDetalhe: (a) => setDetalhe(a.id),
        editar: (a) => {
          setEditar(a);
          setFormAberto(true);
        },
        cancelar: setCancelar,
      }),
    [fuso, papel]
  );
  const opcoes = { tipoAula: [...tiposAula], status: [...estadosAula] };

  return (
    <>
      <DashboardContent>
        <CustomBreadcrumbs
          heading="Aulas"
          links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Aulas' }]}
          action={
            equipe && (
              <Button
                variant="contained"
                startIcon={<Iconify icon="mingcute:add-line" />}
                onClick={() => {
                  setEditar(null);
                  setFormAberto(true);
                }}
              >
                Nova Aula
              </Button>
            )
          }
        />
        <Card sx={{ mb: 3 }}>
          <AulaTableToolbar
            primeiro={dataPrimeiro}
            ultimo={dataUltimo}
            busca={busca}
            onPrimeiro={setPrimeiro}
            onUltimo={setUltimo}
            onBusca={setBusca}
          >
            <SeletorPessoaAula
              recurso="treinadores"
              label="Filtrar por treinador"
              id={filters.state.treinadorId}
              somenteAtivos={false}
              onChange={(p) => filters.setState({ treinadorId: p?.id ?? null })}
            />
            <AulaFiltersDrawer
              open={drawer.value}
              onOpen={drawer.onTrue}
              onClose={drawer.onFalse}
              canReset={filters.hasActiveFilters()}
              filters={filters}
              options={opcoes}
            />
          </AulaTableToolbar>
          {(filters.hasActiveFilters() ||
            busca !== '' ||
            primeiro !== hoje ||
            ultimo !== somarDias(hoje, 30)) && (
            <AulaFiltersResult
              filters={filters}
              totalResults={total ?? 0}
              options={opcoes}
              sx={{ px: 2.5, pb: 2.5 }}
              onReset={() => {
                setBusca('');
                setPrimeiro(dayjs(hoje));
                setUltimo(dayjs(somarDias(hoje, 30)));
                table.onChangePagination({ ...table.pagination, page: 0 });
              }}
            />
          )}
        </Card>
        {erroPeriodo && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {erroPeriodo}
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {mensagemAulas(error)} <Button onClick={() => mutate()}>Tentar novamente</Button>
          </Alert>
        )}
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
            table={table}
            rows={busca === buscaConsulta && !erroPeriodo ? aulas : []}
            columns={colunas}
            loading={busca !== buscaConsulta || isLoading || isValidating}
            rowCount={busca === buscaConsulta && !erroPeriodo ? (anterior.current?.total ?? 0) : 0}
          />
        </Card>
      </DashboardContent>
      {formAberto && (
        <AulaForm
          open={formAberto}
          aula={editar}
          fuso={fuso}
          onClose={() => {
            setFormAberto(false);
            setEditar(null);
          }}
        />
      )}
      <DeleteAulaDialog aula={cancelar} onClose={() => setCancelar(null)} />
      {detalhe !== null && (
        <AulaDetalhe aulaId={detalhe} fuso={fuso} onClose={() => setDetalhe(null)} />
      )}
    </>
  );
}
