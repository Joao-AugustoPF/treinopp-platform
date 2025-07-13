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

import type { ITreino } from '../types';

type Props = {
  handleOpenEdit: (treino: ITreino) => void;
  handleOpenDelete: (treino: ITreino) => void;
  handleOpenView: (treino: ITreino) => void;
};

const getPlanLabel = (plan: string) => {
  switch (plan) {
    case 'Força':
      return 'Força';
    case 'Cardio':
      return 'Cardio';
    case 'Flexibilidade':
      return 'Flexibilidade';
    case 'HIIT':
      return 'HIIT';
    default:
      return plan;
  }
};

export const getTreinoTableColumns = ({
  handleOpenEdit,
  handleOpenDelete,
  handleOpenView,
}: Props): GridColDef<ITreino>[] => [
  {
    field: 'Title',
    headerName: 'Treino',
    flex: 1,
    minWidth: 200,
    filterable: false,
    sortable: false,
    renderCell: (params) => {
      const { row } = params;
      return (
        <Stack direction="row" alignItems="center" spacing={2}>
          <Avatar
            alt={row.Title || 'Treino'}
            src={row.ImageUrl || ''}
            sx={{
              width: 40,
              height: 40,
              boxShadow: (theme) => theme.customShadows.z8,
              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.24),
            }}
          />
          <Stack spacing={0.5}>
            <Typography variant="body2" noWrap>
              {row.Title || 'Treino não definido'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.disabled' }} noWrap>
              {row.Plan || ''}
            </Typography>
          </Stack>
        </Stack>
      );
    },
  },
  {
    field: 'MemberProfileId',
    headerName: 'Aluno',
    width: 180,
    filterable: false,
    sortable: false,
    renderCell: (params) => {
      const { row } = params;
      const memberProfile: any = row.MemberProfileId;
      return (
        <Stack direction="row" alignItems="center" spacing={2}>
          <Avatar
            alt={memberProfile?.name || 'Aluno'}
            src={memberProfile?.avatarUrl || ''}
            sx={{
              width: 32,
              height: 32,
              boxShadow: (theme) => theme.customShadows.z8,
              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.24),
            }}
          />
          <Typography variant="body2" noWrap>
            {memberProfile?.name || 'Aluno não definido'}
          </Typography>
        </Stack>
      );
    },
  },
  {
    field: 'Plan',
    headerName: 'Plano',
    width: 120,
    type: 'singleSelect',
    valueOptions: [
      { value: 'Força', label: 'Força' },
      { value: 'Cardio', label: 'Cardio' },
      { value: 'Flexibilidade', label: 'Flexibilidade' },
      { value: 'HIIT', label: 'HIIT' },
    ],
    filterOperators: getGridSingleSelectOperators().filter((operator) => operator.value === 'is'),
    sortable: true,
    renderCell: (params) => {
      const { row } = params;
      return (
        <Chip
          label={getPlanLabel(row.Plan)}
          color={
            row.Plan === 'Força'
              ? 'primary'
              : row.Plan === 'Cardio'
                ? 'secondary'
                : row.Plan === 'Flexibilidade'
                  ? 'info'
                  : row.Plan === 'HIIT'
                    ? 'warning'
                    : 'default'
          }
          size="small"
        />
      );
    },
  },
  {
    field: 'Sets',
    headerName: 'Exercícios',
    width: 120,
    filterable: false,
    sortable: false,
    renderCell: (params) => {
      const { row } = params;
      const exerciseCount = row.Exercises?.length || 0;
      return (
        <Stack spacing={0.5}>
          <Typography variant="body2" noWrap>
            {exerciseCount} exercícios
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.disabled' }} noWrap>
            {row.Exercises?.reduce(
              (total: number, exercise: any) => total + (exercise.Series || 0),
              0
            ) || 0}{' '}
            séries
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
    renderCell: (params) => {
      const { row } = params;
      return fDateTime(row.TemplateId?.CreatedAt, 'DD/MM/YYYY');
    },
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
      //   href={paths.treinador.treino(params.row.Id || '', 'view')}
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
