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

import type { IEquipamento } from '../types';

type Props = {
  handleOpenEdit: (equipamento: IEquipamento) => void;
  handleOpenDelete: (equipamento: IEquipamento) => void;
  handleOpenView: (equipamento: IEquipamento) => void;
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
}: Props): GridColDef<IEquipamento>[] => [
  {
    field: 'Title',
    headerName: 'Equipamento',
    flex: 1,
    minWidth: 200,
    filterable: false,
    sortable: false,
    renderCell: (params) => {
      const { row } = params;
      return (
        <Stack direction="row" alignItems="center" spacing={2}>
          <Avatar
            alt={row.Name || 'Equipamento'}
            src={typeof row.ImageUrl === 'string' ? row.ImageUrl : ''}
            sx={{
              width: 40,
              height: 40,
              boxShadow: (theme) => theme.customShadows.z8,
              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.24),
            }}
          />
          <Stack spacing={0.5}>
            <Typography variant="body2" noWrap>
              {row.Name || 'Equipamento não definido'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.disabled' }} noWrap>
              {row.Category || ''}
            </Typography>
          </Stack>
        </Stack>
      );
    },
  },
  {
    field: 'MuscleGroup',
    headerName: 'Grupo Muscular',
    width: 180,
    filterable: false,
    sortable: false,
    renderCell: (params) => {
      const { row } = params;
      const muscleGroup = row.MuscleGroup;
      return (
        <Stack direction="row" alignItems="center" spacing={2}>
          <Avatar
            alt={muscleGroup || 'Grupo Muscular'}
            src={muscleGroup || ''}
            sx={{
              width: 32,
              height: 32,
              boxShadow: (theme) => theme.customShadows.z8,
              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.24),
            }}
          />
          <Typography variant="body2" noWrap>
            {muscleGroup || 'Grupo Muscular não definido'}
          </Typography>
        </Stack>
      );
    },
  },
  {
    field: 'Category',
    headerName: 'Categoria',
    width: 120,
    type: 'singleSelect',
    valueOptions: [
      { value: 'Força', label: 'Força' },
      { value: 'Cardio', label: 'Cardio' },
      { value: 'Flexibilidade', label: 'Flexibilidade' },
      { value: 'HIIT', label: 'HIIT' },
      { value: 'Resistência', label: 'Resistência' },
      { value: 'Mobilidade', label: 'Mobilidade' },
    ],
    filterOperators: getGridSingleSelectOperators().filter((operator) => operator.value === 'is'),
    sortable: true,
    renderCell: (params) => {
      const { row } = params;
      return (
        <Chip
          label={getCategoryLabel(row.Category || '')}
          color={
            row.Category === 'Força'
              ? 'primary'
              : row.Category === 'Cardio'
                ? 'secondary'
                : row.Category === 'Flexibilidade'
                  ? 'info'
                  : row.Category === 'HIIT'
                    ? 'warning'
                    : row.Category === 'Resistência'
                      ? 'warning'
                      : row.Category === 'Mobilidade'
                        ? 'info'
                        : 'default'
          }
          size="small"
        />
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
      // <GridActionsLinkItem
      //   showInMenu
      //   key="view"
      //   icon={<Iconify icon="solar:eye-bold" />}
      //   label="Visualizar"
      //   href={paths.equipamento.details(params.row.Id || '')}
      // />,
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
