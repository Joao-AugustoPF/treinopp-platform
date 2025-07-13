'use client';

import { useBoolean } from 'minimal-shared/hooks';
import { useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';

import { Iconify } from 'src/components/iconify';
import { DisplayInfo } from 'src/components/display-info';
import { useListTreinos } from 'src/features/treinos/treino/hooks/use-list-treino';
import { useSettingsContext } from 'src/components/settings';
import { AlunoTreinoForm } from './aluno-treino-form';
import { AlunoTreinoDetails } from './aluno-treino-details';
import { AlunoTreinoEditForm } from './aluno-treino-edit-form';

import type { IAluno } from '../types/aluno';
import type { ITreino, IInstanceExercise } from 'src/features/treinos/treino/types';

// ----------------------------------------------------------------------

type Props = {
  aluno: IAluno;
};

export function AlunoTreinosSection({ aluno }: Props) {
  const createDialog = useBoolean();
  const detailsDialog = useBoolean();
  const editDialog = useBoolean();
  const [selectedTreino, setSelectedTreino] = useState<ITreino | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuTreino, setMenuTreino] = useState<ITreino | null>(null);
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  const { treinos, isLoading, mutate } = useListTreinos({
    page: 1,
    limit: 100,
    search: '',
    plan: [],
    aluno: [],
    memberProfileId: aluno.Id,
    tenantId,
  });

  // Filter treinos for this specific aluno
  const alunoTreinos = treinos.filter((treino) => {
    const memberId =
      typeof treino.MemberProfileId === 'string'
        ? treino.MemberProfileId
        : (treino.MemberProfileId as any)?.$id;
    return memberId === aluno.Id;
  });

  const handleViewDetails = (treino: ITreino) => {
    setSelectedTreino(treino);
    detailsDialog.onTrue();
  };

  const handleEditTreino = (treino: ITreino) => {
    setSelectedTreino(treino);
    editDialog.onTrue();
  };

  const handleOpenMenu = (event: React.MouseEvent<HTMLElement>, treino: ITreino) => {
    setMenuAnchor(event.currentTarget);
    setMenuTreino(treino);
  };

  const handleCloseMenu = () => {
    setMenuAnchor(null);
    setMenuTreino(null);
  };

  const handleMenuEditTreino = () => {
    if (menuTreino) {
      handleEditTreino(menuTreino);
    }
    handleCloseMenu();
  };

  const handleMenuViewDetails = () => {
    if (menuTreino) {
      handleViewDetails(menuTreino);
    }
    handleCloseMenu();
  };

  const renderExercise = (exercise: IInstanceExercise, index: number) => (
    <Box key={exercise.Id} sx={{ mb: 2, p: 2, bgcolor: 'background.neutral', borderRadius: 1 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
          {index + 1}. {exercise.Exercise?.Name || 'Exercício'}
        </Typography>
        {exercise.Exercise?.Equipment && (
          <Chip
            label={exercise.Exercise.Equipment.Name}
            size="small"
            variant="outlined"
            color="primary"
          />
        )}
      </Stack>

      <Stack direction="row" spacing={2} flexWrap="wrap" gap={1}>
        <Chip label={`${exercise.Series} séries`} size="small" color="primary" variant="filled" />
        <Chip label={`${exercise.Reps} reps`} size="small" color="secondary" variant="filled" />
        {exercise.LoadKg && exercise.LoadKg > 0 && (
          <Chip label={`${exercise.LoadKg} kg`} size="small" color="info" variant="filled" />
        )}
        {exercise.Rest && exercise.Rest > 0 && (
          <Chip
            label={`${exercise.Rest}s descanso`}
            size="small"
            color="warning"
            variant="filled"
          />
        )}
      </Stack>

      {exercise.Exercise?.TutorialUrl && (
        <Button
          size="small"
          startIcon={<Iconify icon="solar:play-circle-bold" />}
          sx={{ mt: 1 }}
          onClick={() => window.open(exercise.Exercise!.TutorialUrl, '_blank')}
        >
          Ver Tutorial
        </Button>
      )}
    </Box>
  );

  const renderTreinoCard = (treino: ITreino) => (
    <Card key={treino.Id} sx={{ mb: 2 }}>
      <Box sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
            {treino.Title}
          </Typography>
          <Stack direction="row" spacing={1}>
            <IconButton
              size="small"
              color="primary"
              onClick={() => handleViewDetails(treino)}
              title="Ver detalhes"
            >
              <Iconify icon="solar:eye-bold" />
            </IconButton>
            <IconButton
              size="small"
              color="secondary"
              onClick={() => handleEditTreino(treino)}
              title="Editar treino"
            >
              <Iconify icon="solar:pen-bold" />
            </IconButton>
            <IconButton
              size="small"
              color="inherit"
              onClick={(e) => handleOpenMenu(e, treino)}
              title="Mais opções"
            >
              <Iconify icon="solar:menu-dots-bold" />
            </IconButton>
            <Iconify icon="solar:dumbbell-bold" width={20} />
          </Stack>
        </Stack>

        <Stack spacing={1} sx={{ mb: 2 }}>
          <DisplayInfo value={treino.Plan} icon="solar:diploma-verified-bold" tooltip="Plano" />
          {treino.Exercises && treino.Exercises.length > 0 && (
            <DisplayInfo
              value={`${treino.Exercises.length} exercícios`}
              icon="solar:list-bold"
              tooltip="Quantidade de Exercícios"
            />
          )}
          {treino.AssignedAt && (
            <DisplayInfo
              value={new Date(treino.AssignedAt).toLocaleDateString('pt-BR')}
              icon="solar:calendar-bold"
              tooltip="Data de Atribuição"
            />
          )}
        </Stack>

        {treino.Exercises && treino.Exercises.length > 0 && (
          <Accordion sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
            <AccordionSummary
              expandIcon={<Iconify icon="solar:alt-arrow-down-bold" />}
              sx={{ minHeight: 48 }}
            >
              <Typography variant="body2" color="text.secondary">
                Ver Exercícios ({treino.Exercises.length})
              </Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Divider sx={{ mb: 2 }} />
              <Stack spacing={1}>
                {treino.Exercises.map((exercise, index) => renderExercise(exercise, index))}
              </Stack>
            </AccordionDetails>
          </Accordion>
        )}
      </Box>
    </Card>
  );

  const handleSuccess = () => {
    mutate(); // Refresh the list after creating a workout
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Treinos"
          action={
            <Button
              variant="contained"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={createDialog.onTrue}
            >
              Novo Treino
            </Button>
          }
        />

        <Box sx={{ p: 3 }}>
          {isLoading ? (
            <Stack spacing={2} alignItems="center" sx={{ py: 4 }}>
              <Iconify icon="solar:loading-bold" width={32} />
              <Typography variant="body2" color="text.secondary">
                Carregando treinos...
              </Typography>
            </Stack>
          ) : alunoTreinos.length === 0 ? (
            <Stack spacing={2} alignItems="center" sx={{ py: 4 }}>
              <Iconify icon="solar:dumbbell-bold" width={48} sx={{ color: 'text.disabled' }} />
              <Typography variant="body2" color="text.secondary">
                Nenhum treino criado ainda
              </Typography>
              <Button
                variant="outlined"
                startIcon={<Iconify icon="mingcute:add-line" />}
                onClick={createDialog.onTrue}
              >
                Criar Primeiro Treino
              </Button>
            </Stack>
          ) : (
            <Stack spacing={2}>{alunoTreinos.map((treino) => renderTreinoCard(treino))}</Stack>
          )}
        </Box>
      </Card>

      <AlunoTreinoForm
        open={createDialog.value}
        onClose={createDialog.onFalse}
        aluno={aluno}
        onSuccess={handleSuccess}
      />

      {selectedTreino && (
        <>
          <AlunoTreinoDetails
            open={detailsDialog.value}
            onClose={detailsDialog.onFalse}
            treino={selectedTreino}
            onSuccess={handleSuccess}
          />
          <AlunoTreinoEditForm
            open={editDialog.value}
            onClose={editDialog.onFalse}
            treino={selectedTreino}
            onSuccess={handleSuccess}
          />
        </>
      )}

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleCloseMenu}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
      >
        <MenuItem onClick={handleMenuEditTreino}>
          <ListItemIcon>
            <Iconify icon="solar:pen-bold" width={20} />
          </ListItemIcon>
          <ListItemText>Editar Treino</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleMenuViewDetails}>
          <ListItemIcon>
            <Iconify icon="solar:eye-bold" width={20} />
          </ListItemIcon>
          <ListItemText>Ver Detalhes</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}
