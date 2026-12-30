import { Box, Chip, Stack, Button } from '@mui/material';
import { type GridColDef, GridActionsCellItem, type GridCellParams } from '@mui/x-data-grid';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { Iconify } from 'src/components/iconify';
import { formatarTelefone } from 'src/components/campos-br/formatacao';
import { AvatarCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { Status, type IAluno } from '../types/aluno';

export const statusLabels: Record<Status, string> = {
  [Status.ACTIVE]: 'Ativo',
  [Status.INACTIVE]: 'Inativo',
  [Status.PENDING]: 'Pendente',
  [Status.BLOCKED]: 'Bloqueado',
};
const cores = {
  ACTIVE: 'success',
  INACTIVE: 'default',
  PENDING: 'warning',
  BLOCKED: 'error',
} as const;
type Acoes = {
  editar: (a: IAluno) => void;
  inativar: (a: IAluno) => void;
  reativar: (a: IAluno) => void;
  convite: (a: IAluno) => void;
  financeiro: (a: IAluno) => void;
  gerencia: boolean;
};

export function getAlunoTableColumns({
  editar,
  inativar,
  reativar,
  convite,
  financeiro,
  gerencia,
}: Acoes): GridColDef<IAluno>[] {
  return [
    {
      field: 'Nome',
      headerName: 'Aluno',
      flex: 1,
      minWidth: 230,
      sortable: true,
      filterable: false,
      renderCell: (p: GridCellParams<IAluno>) => (
        <Box sx={{ gap: 2, display: 'flex', alignItems: 'center' }}>
          <AvatarCadastro nome={p.row.Nome} fotoId={p.row.FotoId} />
          <Stack sx={{ typography: 'body2' }}>
            {p.row.Nome}
            <Box component="span" sx={{ color: 'text.disabled' }}>
              {p.row.Email}
            </Box>
          </Stack>
        </Box>
      ),
    },
    {
      field: 'Telefone',
      headerName: 'Telefone',
      flex: 1,
      minWidth: 140,
      sortable: true,
      filterable: false,
      renderCell: (p: GridCellParams<IAluno>) =>
        p.row.Telefone ? formatarTelefone(p.row.Telefone) : '',
    },
    {
      field: 'Status',
      headerName: 'Status',
      width: 120,
      sortable: true,
      filterable: false,
      renderCell: (p: GridCellParams<IAluno>) => (
        <Chip label={statusLabels[p.row.Status]} color={cores[p.row.Status]} size="small" />
      ),
    },
    {
      field: 'MaxBookings',
      headerName: 'Reservas',
      width: 110,
      sortable: true,
      filterable: false,
    },
    ...(gerencia
      ? [
          {
            field: 'financeiro',
            headerName: 'Mensalidades',
            width: 150,
            sortable: false,
            filterable: false,
            renderCell: (p: GridCellParams<IAluno>) => (
              <Button size="small" variant="outlined" onClick={() => financeiro(p.row)}>
                Gerenciar
              </Button>
            ),
          },
        ]
      : []),
    {
      type: 'actions',
      field: 'actions',
      headerName: 'Ações',
      width: 80,
      sortable: false,
      filterable: false,
      getActions: (p) => [
        <GridActionsCellItem
          key="acompanhamento"
          showInMenu
          component={RouterLink}
          icon={<Iconify icon="solar:eye-bold" />}
          label="Acompanhamento"
          href={'/acompanhamento/?alunoId=' + encodeURIComponent(p.row.Id) + '&origem=alunos'}
        />,
        <GridActionsCellItem
          key="ver"
          showInMenu
          component={RouterLink}
          icon={<Iconify icon="solar:eye-bold" />}
          label="Visualizar"
          href={paths.aluno.details(p.row.Id)}
        />,
        ...(gerencia
          ? [
              <GridActionsCellItem
                key="editar"
                showInMenu
                icon={<Iconify icon="solar:pen-bold" />}
                label="Editar"
                onClick={() => editar(p.row)}
              />,
              <GridActionsCellItem
                key="convite"
                showInMenu
                icon={<Iconify icon="solar:letter-bold" />}
                label="Convite"
                disabled={p.row.Status !== Status.ACTIVE && p.row.Status !== Status.PENDING}
                onClick={() => convite(p.row)}
              />,
              <GridActionsCellItem
                key="estado"
                showInMenu
                icon={<Iconify icon="solar:flag-bold" />}
                label={p.row.Status === Status.INACTIVE ? 'Reativar' : 'Inativar'}
                onClick={() =>
                  p.row.Status === Status.INACTIVE ? reativar(p.row) : inativar(p.row)
                }
              />,
            ]
          : []),
      ],
    },
  ];
}
