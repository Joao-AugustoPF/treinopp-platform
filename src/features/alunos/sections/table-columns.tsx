import { Box, Stack, Button } from '@mui/material';
import { type GridColDef, GridActionsCellItem, type GridCellParams } from '@mui/x-data-grid';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { Label } from 'src/components/label';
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
  compacto: boolean;
};

export function getAlunoTableColumns({
  editar,
  inativar,
  reativar,
  convite,
  financeiro,
  gerencia,
  compacto,
}: Acoes): GridColDef<IAluno>[] {
  return [
    {
      field: 'Nome',
      headerName: 'Aluno',
      flex: 1,
      minWidth: compacto ? 150 : 230,
      sortable: true,
      filterable: false,
      renderCell: ({ row, tabIndex }: GridCellParams<IAluno>) => (
        <Stack spacing={1.25} sx={{ width: 1, minWidth: 0, py: compacto ? 1.75 : 0 }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <AvatarCadastro nome={row.Nome} fotoId={row.FotoId} />
            <Box sx={{ minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
              <Box
                component={RouterLink}
                tabIndex={tabIndex}
                href={paths.aluno.details(row.Id)}
                sx={{
                  typography: 'subtitle2',
                  color: 'text.primary',
                  textDecoration: 'none',
                  '&:hover': { textDecoration: 'underline' },
                  ...(!compacto && {
                    display: 'block',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                  }),
                }}
              >
                {row.Nome}
              </Box>
              <Box
                sx={{
                  color: 'text.secondary',
                  typography: 'caption',
                  ...(!compacto && {
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                  }),
                }}
              >
                {row.Email}
              </Box>
            </Box>
          </Stack>
          {compacto && (
            <>
              {row.Telefone && (
                <Box sx={{ typography: 'body2', color: 'text.secondary' }}>
                  {formatarTelefone(row.Telefone)}
                </Box>
              )}
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Label color={cores[row.Status]}>{statusLabels[row.Status]}</Label>
                <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
                  {row.MaxBookings} {row.MaxBookings === 1 ? 'reserva' : 'reservas'}
                </Box>
              </Stack>
              {gerencia && (
                <Button
                  sx={{ alignSelf: 'flex-start' }}
                  variant="soft"
                  color="primary"
                  startIcon={<Iconify icon="solar:user-id-bold-duotone" />}
                  onClick={() => financeiro(row)}
                >
                  Gerenciar matrícula
                </Button>
              )}
            </>
          )}
        </Stack>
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
        <Label color={cores[p.row.Status]}>{statusLabels[p.row.Status]}</Label>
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
            headerName: 'Matrícula',
            width: 150,
            sortable: false,
            filterable: false,
            renderCell: (p: GridCellParams<IAluno>) => (
              <Button size="small" variant="soft" color="primary" onClick={() => financeiro(p.row)}>
                Gerenciar
              </Button>
            ),
          },
        ]
      : []),
    {
      type: 'actions',
      field: 'actions',
      headerName: compacto ? '' : 'Ações',
      width: compacto ? 54 : 80,
      sortable: false,
      filterable: false,
      getActions: (p) => [
        <GridActionsCellItem
          key="acompanhamento"
          showInMenu
          component={RouterLink}
          icon={<Iconify icon="solar:clipboard-check-bold-duotone" />}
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
                icon={
                  <Iconify
                    sx={{ color: p.row.Status === Status.INACTIVE ? 'primary.main' : 'error.main' }}
                    icon={
                      p.row.Status === Status.INACTIVE
                        ? 'solar:check-circle-bold'
                        : 'solar:forbidden-bold-duotone'
                    }
                  />
                }
                label={
                  <Box
                    component="span"
                    sx={{ color: p.row.Status === Status.INACTIVE ? 'primary.main' : 'error.main' }}
                  >
                    {p.row.Status === Status.INACTIVE ? 'Reativar' : 'Inativar'}
                  </Box>
                }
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
