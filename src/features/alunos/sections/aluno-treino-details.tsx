'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import Typography from '@mui/material/Typography';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import Grid from '@mui/material/Grid';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';

import { Iconify } from 'src/components/iconify';

import { useUpdateTreino } from 'src/features/treinos/treino/hooks/use-update-treino';
import { useListExercicios } from 'src/features/treinos/exercicio/hooks/use-list-exercicios';
import { useSettingsContext } from 'src/components/settings';

import type { ITreino, IInstanceExercise } from 'src/features/treinos/treino/types';
import type { WorkoutSetCreateSchemaType } from 'src/features/treinos/treino/types';

// ----------------------------------------------------------------------

type Props = {
  open: boolean;
  onClose: () => void;
  treino: ITreino;
  onSuccess?: () => void;
};

const PLAN_OPTIONS = [
  { value: 'Musculação', label: 'Musculação' },
  { value: 'Cardio', label: 'Cardio' },
  { value: 'Funcional', label: 'Funcional' },
  { value: 'Yoga', label: 'Yoga' },
  { value: 'Pilates', label: 'Pilates' },
];

export function AlunoTreinoDetails({ open, onClose, treino, onSuccess }: Props) {
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    Title: treino.Title,
    Plan: treino.Plan,
    Sets:
      treino.Exercises?.map((exercise) => ({
        ExerciseId: exercise.ExerciseId || '',
        Order: exercise.Order,
        Series: exercise.Series,
        Reps: exercise.Reps,
        LoadKg: exercise.LoadKg || 0,
        Rest: exercise.Rest || 60,
      })) || ([] as WorkoutSetCreateSchemaType[]),
  });

  console.log('treino: ', treino);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const { updateTreino } = useUpdateTreino();
  const { exercicios, isLoading: isLoadingExercicios } = useListExercicios({
    page: 1,
    limit: 100,
    search: '',
    tenantId,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const addExercise = () => {
    const newSet: WorkoutSetCreateSchemaType = {
      ExerciseId: '',
      Order: formData.Sets.length + 1,
      Series: 3,
      Reps: 12,
      LoadKg: 0,
      Rest: 60,
    };
    setFormData((prev) => ({
      ...prev,
      Sets: [...prev.Sets, newSet],
    }));
  };

  const removeExercise = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      Sets: prev.Sets.filter((_, i) => i !== index).map((set, i) => ({
        ...set,
        Order: i + 1,
      })),
    }));
  };

  const updateExercise = (index: number, field: keyof WorkoutSetCreateSchemaType, value: any) => {
    setFormData((prev) => ({
      ...prev,
      Sets: prev.Sets.map((set, i) => (i === index ? { ...set, [field]: value } : set)),
    }));
  };

  const handleSubmit = async () => {
    try {
      setError(null);
      setIsUpdating(true);
      await updateTreino(treino.Id, {
        Title: formData.Title,
        Plan: formData.Plan,
        Sets: formData.Sets,
        TenantId: tenantId,
        MemberProfileId: treino.MemberProfileId || '',
      });
      setSuccess('Treino atualizado com sucesso!');
      setIsEditing(false);
      onSuccess?.();
    } catch (error) {
      console.error('Erro ao atualizar treino:', error);
      setError('Erro ao atualizar treino. Tente novamente.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancelEdit = () => {
    setFormData({
      Title: treino.Title,
      Plan: treino.Plan,
      Sets:
        treino.Exercises?.map((exercise) => ({
          ExerciseId: exercise.ExerciseId || '',
          Order: exercise.Order,
          Series: exercise.Series,
          Reps: exercise.Reps,
          LoadKg: exercise.LoadKg || 0,
          Rest: exercise.Rest || 60,
        })) || [],
    });
    setIsEditing(false);
    setError(null);
  };

  const handleClose = () => {
    setFormData({
      Title: treino.Title,
      Plan: treino.Plan,
      Sets:
        treino.Exercises?.map((exercise) => ({
          ExerciseId: exercise.ExerciseId || '',
          Order: exercise.Order,
          Series: exercise.Series,
          Reps: exercise.Reps,
          LoadKg: exercise.LoadKg || 0,
          Rest: exercise.Rest || 60,
        })) || [],
    });
    setIsEditing(false);
    setError(null);
    setSuccess(null);
    onClose();
  };

  const isValid = formData.Title && formData.Plan && formData.Sets.length > 0;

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

  const renderEditableExercise = (set: WorkoutSetCreateSchemaType, index: number) => (
    <Card key={index} sx={{ mb: 2 }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="subtitle2">Exercício {index + 1}</Typography>
          <IconButton size="small" color="error" onClick={() => removeExercise(index)}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </Stack>

        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              select
              label="Exercício"
              value={set.ExerciseId}
              onChange={(e) => updateExercise(index, 'ExerciseId', e.target.value)}
              disabled={isLoadingExercicios}
            >
              {isLoadingExercicios ? (
                <MenuItem disabled>Carregando exercícios...</MenuItem>
              ) : exercicios.length === 0 ? (
                <MenuItem disabled>Nenhum exercício disponível</MenuItem>
              ) : (
                exercicios.map((exercicio) => (
                  <MenuItem key={exercicio.Id} value={exercicio.Id}>
                    {exercicio.Name}
                  </MenuItem>
                ))
              )}
            </TextField>
          </Grid>

          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              type="number"
              label="Séries"
              value={set.Series}
              onChange={(e) => updateExercise(index, 'Series', parseInt(e.target.value) || 0)}
              inputProps={{ min: 1, max: 10 }}
            />
          </Grid>

          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              type="number"
              label="Repetições"
              value={set.Reps}
              onChange={(e) => updateExercise(index, 'Reps', parseInt(e.target.value) || 0)}
              inputProps={{ min: 1, max: 100 }}
            />
          </Grid>

          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              type="number"
              label="Peso (kg)"
              value={set.LoadKg}
              onChange={(e) => updateExercise(index, 'LoadKg', parseFloat(e.target.value) || 0)}
              inputProps={{ min: 0, step: 0.5 }}
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              type="number"
              label="Descanso (segundos)"
              value={set.Rest}
              onChange={(e) => updateExercise(index, 'Rest', parseInt(e.target.value) || 0)}
              inputProps={{ min: 0, max: 600 }}
            />
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );

  return (
    <>
      <Dialog open={open} onClose={handleClose} maxWidth="lg" fullWidth>
        <DialogTitle>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              {isEditing ? 'Editar Treino' : 'Detalhes do Treino'}
            </Typography>
            <Stack direction="row" spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    checked={isEditing}
                    onChange={(e) => setIsEditing(e.target.checked)}
                    color="primary"
                  />
                }
                label="Editar"
                labelPlacement="start"
              />
              <IconButton onClick={handleClose}>
                <Iconify icon="mingcute:close-line" />
              </IconButton>
            </Stack>
          </Stack>
        </DialogTitle>

        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" sx={{ mb: 2 }}>
                    Informações do Treino
                  </Typography>

                  <Stack spacing={2}>
                    <TextField
                      fullWidth
                      label="Título do Treino"
                      name="Title"
                      value={formData.Title}
                      onChange={handleChange}
                      disabled={!isEditing}
                    />

                    <TextField
                      fullWidth
                      select
                      label="Tipo de Plano"
                      name="Plan"
                      value={formData.Plan}
                      onChange={handleChange}
                      disabled={!isEditing}
                    >
                      {PLAN_OPTIONS.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {option.label}
                        </MenuItem>
                      ))}
                    </TextField>

                    <Box>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Data de Atribuição
                      </Typography>
                      <Typography variant="body1">
                        {treino.AssignedAt
                          ? new Date(treino.AssignedAt).toLocaleDateString('pt-BR')
                          : 'Não informado'}
                      </Typography>
                    </Box>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mb: 2 }}
                  >
                    <Typography variant="h6">Exercícios ({formData.Sets.length})</Typography>
                    {isEditing && (
                      <Button
                        variant="outlined"
                        startIcon={<Iconify icon="mingcute:add-line" />}
                        onClick={addExercise}
                        size="small"
                      >
                        Adicionar
                      </Button>
                    )}
                  </Stack>

                  {isEditing ? (
                    formData.Sets.length === 0 ? (
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <Iconify
                          icon="solar:dumbbell-bold"
                          width={48}
                          sx={{ color: 'text.disabled', mb: 1 }}
                        />
                        <Typography variant="body2" color="text.secondary">
                          Nenhum exercício adicionado
                        </Typography>
                        <Button
                          variant="outlined"
                          startIcon={<Iconify icon="mingcute:add-line" />}
                          onClick={addExercise}
                          sx={{ mt: 2 }}
                        >
                          Adicionar Primeiro Exercício
                        </Button>
                      </Box>
                    ) : (
                      <Stack spacing={2}>
                        {formData.Sets.map((set, index) => renderEditableExercise(set, index))}
                      </Stack>
                    )
                  ) : treino.Exercises && treino.Exercises.length > 0 ? (
                    <Stack spacing={1}>
                      {treino.Exercises.map((exercise, index) => renderExercise(exercise, index))}
                    </Stack>
                  ) : (
                    <Box sx={{ textAlign: 'center', py: 3 }}>
                      <Iconify
                        icon="solar:dumbbell-bold"
                        width={48}
                        sx={{ color: 'text.disabled', mb: 1 }}
                      />
                      <Typography variant="body2" color="text.secondary">
                        Nenhum exercício adicionado
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions>
          {isEditing ? (
            <>
              <Button variant="outlined" color="inherit" onClick={handleCancelEdit}>
                Cancelar
              </Button>
              <Button variant="contained" onClick={handleSubmit} disabled={isUpdating || !isValid}>
                {isUpdating ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
            </>
          ) : (
            <Button variant="outlined" color="inherit" onClick={handleClose}>
              Fechar
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!success}
        autoHideDuration={6000}
        onClose={() => setSuccess(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert onClose={() => setSuccess(null)} severity="success" sx={{ width: '100%' }}>
          {success}
        </Alert>
      </Snackbar>
    </>
  );
}
