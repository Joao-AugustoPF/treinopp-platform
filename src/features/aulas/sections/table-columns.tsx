'use client';

import type { GridColDef } from '@mui/x-data-grid';

import { Chip } from '@mui/material';
import { GridActionsCellItem } from '@mui/x-data-grid';

import { horarioLocal } from 'src/lib/horarios';

import { Iconify } from 'src/components/iconify';

import {
  tiposAula,
  estadosAula,
  vagasDaAula,
  podeEditarAula,
  type AulaGrade,
  formatarHorarioAula,
} from '../aulas-dados';

type Props = {
  fuso: string;
  papel: string;
  abrirDetalhe: (aula: AulaGrade) => void;
  editar: (aula: AulaGrade) => void;
  cancelar: (aula: AulaGrade) => void;
};

export function getAulaTableColumns({
  fuso,
  papel,
  abrirDetalhe,
  editar,
  cancelar,
}: Props): GridColDef<AulaGrade>[] {
  const data = (v: string) => formatarHorarioAula(horarioLocal(v, fuso));
  return [
    { field: 'nome', headerName: 'Nome', flex: 1, minWidth: 200, sortable: false },
    {
      field: 'tipo',
      headerName: 'Tipo',
      minWidth: 110,
      flex: 0.5,
      sortable: false,
      valueFormatter: (v: string) => tiposAula.find((t) => t.value === v)?.label ?? v,
    },
    {
      field: 'inicio',
      headerName: 'Início',
      minWidth: 155,
      flex: 0.7,
      sortable: false,
      valueFormatter: data,
    },
    {
      field: 'fim',
      headerName: 'Fim',
      minWidth: 155,
      flex: 0.7,
      sortable: false,
      valueFormatter: data,
    },
    { field: 'local', headerName: 'Local', minWidth: 130, flex: 0.7, sortable: false },
    {
      field: 'vagas',
      headerName: 'Vagas',
      minWidth: 100,
      sortable: false,
      valueGetter: (_, row) => vagasDaAula(row) + ' / ' + row.capacidade,
    },
    {
      field: 'status',
      headerName: 'Status',
      minWidth: 135,
      sortable: false,
      renderCell: ({ row }) => (
        <Chip
          size="small"
          label={estadosAula.find((s) => s.value === row.status)?.label ?? row.status}
          color={
            row.status === 'cancelled'
              ? 'error'
              : row.status === 'confirmed'
                ? 'success'
                : row.status === 'in_progress'
                  ? 'warning'
                  : 'default'
          }
        />
      ),
    },
    {
      type: 'actions',
      field: 'actions',
      headerName: 'Ações',
      width: 80,
      getActions: ({ row }) => [
        <GridActionsCellItem
          key="detalhe"
          showInMenu
          icon={<Iconify icon="solar:eye-bold" />}
          label="Detalhes e reservas"
          onClick={() => abrirDetalhe(row)}
        />,
        ...(podeEditarAula(row, papel)
          ? [
              <GridActionsCellItem
                key="editar"
                showInMenu
                icon={<Iconify icon="solar:pen-bold" />}
                label="Editar"
                onClick={() => editar(row)}
              />,
              <GridActionsCellItem
                key="cancelar"
                showInMenu
                icon={<Iconify icon="solar:trash-bin-trash-bold" />}
                label="Cancelar aula"
                onClick={() => cancelar(row)}
              />,
            ]
          : []),
      ],
    },
  ];
}
