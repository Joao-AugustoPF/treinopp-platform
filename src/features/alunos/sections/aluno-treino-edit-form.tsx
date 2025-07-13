'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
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
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

import { Iconify } from 'src/components/iconify';
import { toast } from 'src/components/snackbar';

import { useUpdateTreino } from 'src/features/treinos/treino/hooks/use-update-treino';
import { useListExercicios } from 'src/features/treinos/exercicio/hooks/use-list-exercicios';
import { useSettingsContext } from 'src/components/settings';

import type { ITreino } from 'src/features/treinos/treino/types';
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

export function AlunoTreinoEditForm({ open, onClose, treino, onSuccess }: Props) {
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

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

  const [error, setError] = useState<string | null>(null);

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
      await updateTreino(treino.Id, {
        Title: formData.Title,
        Plan: formData.Plan,
        Sets: formData.Sets,
        MemberProfileId: treino.MemberProfileId || '',
        TenantId: treino.TenantId,
      });
      toast.success('Treino atualizado com sucesso!');
      handleClose();
      onSuccess?.();
    } catch (error) {
      console.error('Erro ao atualizar treino:', error);
      setError('Erro ao atualizar treino. Tente novamente.');
    }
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
    setError(null);
    onClose();
  };

  const isValid = formData.Title && formData.Plan && formData.Sets.length > 0;

  return (
    <>
      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">Editar Treino</Typography>
            <IconButton onClick={handleClose}>
              <Iconify icon="mingcute:close-line" />
            </IconButton>
          </Stack>
        </DialogTitle>

        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Título do Treino"
                name="Title"
                value={formData.Title}
                onChange={handleChange}
                placeholder="Ex: Treino A - Superior"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                select
                label="Tipo de Plano"
                name="Plan"
                value={formData.Plan}
                onChange={handleChange}
              >
                {PLAN_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid item xs={12}>
              <Divider sx={{ my: 2 }} />
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 2 }}
              >
                <Typography variant="h6">Exercícios</Typography>
                <Button
                  variant="outlined"
                  startIcon={<Iconify icon="mingcute:add-line" />}
                  onClick={addExercise}
                >
                  Adicionar Exercício
                </Button>
              </Stack>

              {formData.Sets.length === 0 ? (
                <Card sx={{ p: 3, textAlign: 'center' }}>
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
                </Card>
              ) : (
                <Stack spacing={2}>
                  {formData.Sets.map((set, index) => (
                    <Card key={index}>
                      <CardContent>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{ mb: 2 }}
                        >
                          <Typography variant="subtitle2">Exercício {index + 1}</Typography>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => removeExercise(index)}
                          >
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
                              onChange={(e) =>
                                updateExercise(index, 'Series', parseInt(e.target.value) || 0)
                              }
                              inputProps={{ min: 1, max: 10 }}
                            />
                          </Grid>

                          <Grid item xs={12} md={2}>
                            <TextField
                              fullWidth
                              type="number"
                              label="Repetições"
                              value={set.Reps}
                              onChange={(e) =>
                                updateExercise(index, 'Reps', parseInt(e.target.value) || 0)
                              }
                              inputProps={{ min: 1, max: 100 }}
                            />
                          </Grid>

                          <Grid item xs={12} md={2}>
                            <TextField
                              fullWidth
                              type="number"
                              label="Peso (kg)"
                              value={set.LoadKg}
                              onChange={(e) =>
                                updateExercise(index, 'LoadKg', parseFloat(e.target.value) || 0)
                              }
                              inputProps={{ min: 0, step: 0.5 }}
                            />
                          </Grid>

                          <Grid item xs={12} md={6}>
                            <TextField
                              fullWidth
                              type="number"
                              label="Descanso (segundos)"
                              value={set.Rest}
                              onChange={(e) =>
                                updateExercise(index, 'Rest', parseInt(e.target.value) || 0)
                              }
                              inputProps={{ min: 0, max: 600 }}
                            />
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions>
          <Button variant="outlined" color="inherit" onClick={handleClose}>
            Cancelar
          </Button>

          <Button variant="contained" onClick={handleSubmit} disabled={!isValid}>
            Salvar Alterações
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
