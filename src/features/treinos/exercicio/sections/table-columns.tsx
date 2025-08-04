'use client';

import { alpha } from '@mui/material/styles';
import { Chip, Stack, Avatar, Typography } from '@mui/material';
import {
  type GridColDef,
  GridActionsCellItem,
  getGridSingleSelectOperators,
} from '@mui/x-data-grid';

import { paths } from 'src/routes/paths';

import { fDateTime } from 'src/utils/format-time';

import { Iconify } from 'src/components/iconify';
import { GridActionsLinkItem } from 'src/components/data-grid/data-grid-actions-link-item';

import type { IExercise } from '../types';

type Props = {
  handleOpenEdit: (exercise: IExercise) => void;
  handleOpenDelete: (exercise: IExercise) => void;
  handleOpenView: (exercise: IExercise) => void;
};

const getCategoryLabel = (category: string) => {
  switch (category) {
    case 'Força':
      return 'Força';
    case 'Cardio':
      return 'Cardio';
    case 'Flexibilidade':
      return 'Flexibilidade';
    case 'HIIT':
      return 'HIIT';
    default:
      return category;
  }
};

export const getEquipamentoTableColumns = ({
  handleOpenEdit,
  handleOpenDelete,
  handleOpenView,
}: Props): GridColDef<IExercise>[] => [
  {
    field: 'Title',
    headerName: 'Exercício',
    flex: 1,
    minWidth: 200,
    filterable: false,
    sortable: false,
    renderCell: (params) => {
      const { row } = params;
      return (
        <Stack direction="row" alignItems="center" spacing={2}>
          <Avatar
            alt={row.Name || 'Exercício'}
            src={row.TutorialUrl || ''}
            sx={{
              width: 40,
              height: 40,
              boxShadow: (theme) => theme.customShadows.z8,
              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.24),
            }}
          />
          <Stack spacing={0.5}>
            <Typography variant="body2" noWrap>
              {row.Name || 'Exercício não definido'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.disabled' }} noWrap>
              {typeof row.EquipmentId === 'string'
                ? row.EquipmentId
                : row.EquipmentId?.Name || ''}
            </Typography>
          </Stack>
        </Stack>
      );
    },
  },
  {
    field: 'EquipmentId',
    headerName: 'Equipamento',
    width: 180,
    filterable: false,
    sortable: false,
    renderCell: (params) => {
      const { row } = params;
      const equipment =
        typeof row.EquipmentId === 'string' ? row.EquipmentId : row.EquipmentId?.Name;
      return (
        <Stack direction="row" alignItems="center" spacing={2}>
          <Avatar
            alt={equipment || 'Equipamento'}
            src={equipment || ''}
            sx={{
              width: 32,
              height: 32,
              boxShadow: (theme) => theme.customShadows.z8,
              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.24),
            }}
          />
          <Typography variant="body2" noWrap>
            {equipment || 'Equipamento não definido'}
          </Typography>
        </Stack>
      );
    },
  },

  {
    field: 'CreatedAt',
    headerName: 'Data de Criação',
    width: 180,
    type: 'dateTime',
    sortable: true,
    valueFormatter: (value) => fDateTime(value, 'DD/MM/YYYY'),
  },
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
      <GridActionsLinkItem
        showInMenu
        key="view"
        icon={<Iconify icon="solar:eye-bold" />}
        label="Visualizar"
        href={paths.equipamento.details(params.row.Id || '')}
      />,
      <GridActionsCellItem
        showInMenu
        key="edit"
        icon={<Iconify icon="solar:pen-bold" />}
        label="Editar"
        onClick={() => handleOpenEdit(params.row)}
      />,
      <GridActionsCellItem
        showInMenu
        key="delete"
        icon={<Iconify icon="solar:trash-bin-trash-bold" />}
        label="Excluir"
        onClick={() => handleOpenDelete(params.row)}
        color="error"
      />,
    ],
  },
];
