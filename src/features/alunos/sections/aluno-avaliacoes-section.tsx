'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Avatar from '@mui/material/Avatar';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import { alpha } from '@mui/material/styles';

import { fDateTime } from 'src/utils/format-time';
import { paths } from 'src/routes/paths';

import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';

import { useListAvaliacoesByAluno } from 'src/features/avaliacoes/hooks/use-list-avaliacao-by-aluno';
import { StatusAvaliacao } from 'src/features/avaliacoes/types/avaliacao';
import type { IAvaliacao } from 'src/features/avaliacoes/types/avaliacao';

import type { IAluno } from '../types/aluno';

// ----------------------------------------------------------------------

type Props = {
  aluno: IAluno;
  tenantId: string;
};

const getStatusLabel = (status: StatusAvaliacao) => {
  switch (status) {
    case StatusAvaliacao.AGENDADA:
      return 'Agendada';
    case StatusAvaliacao.CANCELADA:
      return 'Cancelada';
    case StatusAvaliacao.REALIZADA:
      return 'Realizada';
    default:
      return status;
  }
};

const getStatusColor = (status: StatusAvaliacao) => {
  switch (status) {
    case StatusAvaliacao.AGENDADA:
      return 'info';
    case StatusAvaliacao.CANCELADA:
      return 'error';
    case StatusAvaliacao.REALIZADA:
      return 'success';
    default:
      return 'default';
  }
};

export function AlunoAvaliacoesSection({ aluno, tenantId }: Props) {
  const { avaliacoes, isLoading, error } = useListAvaliacoesByAluno({
    alunoId: aluno.Id,
    tenantId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader title="Avaliações" />
        <CardContent>
          <Stack spacing={2}>
            {[1, 2, 3].map((item) => (
              <Box key={item} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ mb: 2 }}
                >
                  <Skeleton variant="text" width={200} height={24} />
                  <Skeleton variant="rectangular" width={80} height={32} />
                </Stack>
                <Skeleton variant="text" width={150} height={20} />
              </Box>
            ))}
          </Stack>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader title="Avaliações" />
        <CardContent>
          <Alert severity="error">Erro ao carregar avaliações. Tente novamente.</Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="Avaliações" />

      <CardContent>
        {avaliacoes.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Iconify
              icon="solar:clipboard-list-bold"
              width={48}
              sx={{ color: 'text.disabled', mb: 1 }}
            />
            <Typography variant="body2" color="text.secondary">
              Nenhuma avaliação encontrada
            </Typography>
          </Box>
        ) : (
          <Stack spacing={2}>
            {avaliacoes.map((avaliacao: IAvaliacao) => {
              const treinadorProfile = avaliacao.SlotAvaliacaoId?.PerfilTreinadorId;
              const slot = avaliacao.SlotAvaliacaoId;

              return (
                <Box
                  key={avaliacao.Id}
                  sx={{
                    p: 2,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                    '&:hover': {
                      borderColor: 'primary.main',
                      bgcolor: (theme) => alpha(theme.palette.primary.main, 0.04),
                    },
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    sx={{ mb: 2 }}
                  >
                    <Stack direction="row" alignItems="center" spacing={2}>
                      <Avatar
                        alt={treinadorProfile?.Nome || 'Treinador'}
                        src={treinadorProfile?.AvatarUrl || ''}
                        sx={{
                          width: 40,
                          height: 40,
                          boxShadow: (theme) => theme.customShadows.z8,
                          bgcolor: (theme) => alpha(theme.palette.grey[500], 0.24),
                        }}
                      />
                      <Stack spacing={0.5}>
                        <Typography variant="subtitle2">
                          {treinadorProfile?.Nome || 'Treinador não definido'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {slot?.Local || 'Local não definido'}
                        </Typography>
                      </Stack>
                    </Stack>

                    <Chip
                      label={getStatusLabel(avaliacao.Status)}
                      color={getStatusColor(avaliacao.Status)}
                      size="small"
                    />
                  </Stack>

                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Stack spacing={0.5}>
                      <Typography variant="body2" color="text.secondary">
                        {slot
                          ? fDateTime(slot.DataInicio, 'DD/MM/YYYY - HH:mm')
                          : 'Data não definida'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Criada em: {fDateTime(avaliacao.CreatedAt, 'DD/MM/YYYY')}
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="outlined"
                        component={RouterLink}
                        href={paths.treinador.avaliacao(
                          treinadorProfile?.Id || '',
                          avaliacao.Id || ''
                        )}
                        startIcon={<Iconify icon="solar:eye-bold" />}
                      >
                        Visualizar
                      </Button>

                      {avaliacao.Status === StatusAvaliacao.AGENDADA && (
                        <Button
                          size="small"
                          variant="contained"
                          component={RouterLink}
                          href={paths.treinador.avaliacao(
                            treinadorProfile?.Id || '',
                            avaliacao.Id || ''
                          )}
                          startIcon={<Iconify icon="solar:pen-bold" />}
                        >
                          Editar
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
