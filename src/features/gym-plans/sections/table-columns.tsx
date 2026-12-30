import { type GridColDef, GridActionsCellItem } from '@mui/x-data-grid';

import { Iconify } from 'src/components/iconify';

import { duracaoEmMeses } from '../financeiro-regras';

import type { PlanoGrade } from '../types/plan';

type GetPlanTableColumnsProps = {
  handleOpenEdit: (plan: PlanoGrade) => void;
  handleOpenDelete: (plan: PlanoGrade) => void;
  gerencia: boolean;
};

export const getPlanTableColumns = ({
  handleOpenEdit,
  handleOpenDelete,
  gerencia,
}: GetPlanTableColumnsProps): GridColDef<PlanoGrade>[] => [
  {
    field: 'Nome',
    headerName: 'Nome',
    flex: 1,
    filterable: false,
    sortable: true,
    minWidth: 200,
  },
  {
    field: 'Valor',
    headerName: 'Valor',
    flex: 1,
    filterable: false,
    sortable: true,
    minWidth: 150,
    valueFormatter: (value) =>
      new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }).format(value),
  },
  {
    field: 'Duracao',
    headerName: 'Duração',
    flex: 1,
    filterable: false,
    sortable: true,
    minWidth: 150,
    valueFormatter: (value) => duracaoEmMeses(Number(value)),
  },
  {
    field: 'Ativo',
    headerName: 'Situação',
    minWidth: 120,
    sortable: false,
    filterable: false,
    valueFormatter: (value) => (value ? 'Ativo' : 'Arquivado'),
  },
  ...(gerencia
    ? [
        {
          type: 'actions',
          field: 'actions',
          headerName: 'Ações',
          align: 'right',
          headerAlign: 'right',
          width: 80,
          sortable: false,
          filterable: false,
          disableColumnMenu: true,
          hideable: false,
          getActions: (params) => [
            <GridActionsCellItem
              showInMenu
              icon={<Iconify icon="solar:pen-bold" />}
              label="Editar"
              onClick={() => handleOpenEdit(params.row)}
            />,
            <GridActionsCellItem
              showInMenu
              icon={<Iconify icon="solar:archive-bold" sx={{ color: 'error.main' }} />}
              label="Arquivar"
              onClick={() => handleOpenDelete(params.row)}
            />,
          ],
        } satisfies GridColDef<PlanoGrade>,
      ]
    : []),
];
