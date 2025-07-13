'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';

import Stack from '@mui/material/Stack';
import { LoadingButton } from '@mui/lab';
import Dialog from '@mui/material/Dialog';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import DialogTitle from '@mui/material/DialogTitle';
import Autocomplete from '@mui/material/Autocomplete';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';
import { Grid2, Typography, InputAdornment, IconButton, Box } from '@mui/material';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { Form, Field } from 'src/components/hook-form';

import { useCreateTreino, useUpdateTreino } from '../hooks';
import { ITreino, IExercise } from '../types';
import { TreinoSchema, type TreinoSchemaType } from '../schemas/treino-schema';
import { useSettingsContext } from 'src/components/settings';
import { useListExercicios } from '../../exercicio/hooks/use-list-exercicio';
import { useListAlunos } from '../../../alunos/hooks/use-list-alunos';
import { IAluno } from '../../../alunos/types/aluno';

interface TreinoFormProps {
  open: boolean;
  onClose: VoidFunction;
  currentTreino?: ITreino | null;
}

export function TreinoForm({ open, onClose, currentTreino }: TreinoFormProps) {
  const { createTreino } = useCreateTreino();
  const { updateTreino } = useUpdateTreino();

  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  const { exercicios, isLoading: isLoadingExercicios } = useListExercicios({
    tenantId: tenantId,
    search: '',
    equipment: [],
    limit: 100,
  });

  const { alunos, isLoading: isLoadingAlunos } = useListAlunos({
    limit: 100,
    search: '',
    status: [],
    tenantId: tenantId,
    page: 0,
  });

  const defaultValues: TreinoSchemaType = {
    Title: '',
    Plan: '',
    MemberProfileId: '',
    Sets: [],
  };

  const methods = useForm<TreinoSchemaType>({
    resolver: zodResolver(TreinoSchema),
    defaultValues,
    mode: 'onChange',
  });

  const {
    reset,
    handleSubmit,
    formState: { isSubmitting, errors },
    setValue,
    watch,
    trigger,
  } = methods;

  const selectedMemberId = watch('MemberProfileId');
  const sets = watch('Sets');

  const selectedMember = useMemo(() => {
    // Handle both cases: when selectedMemberId is a string (create) or an object with $id (edit)
    const memberId =
      typeof selectedMemberId === 'string'
        ? selectedMemberId
        : (selectedMemberId as any)?.$id || selectedMemberId;

    return alunos.find((aluno: IAluno) => aluno.Id === memberId) || null;
  }, [alunos, selectedMemberId]);

  const onSubmit = handleSubmit(async (data: TreinoSchemaType) => {
    try {
      console.log('[TreinoForm] - Dados recebidos do formulário:', data);

      const treinoData = {
        Title: data.Title,
        Plan: data.Plan,
        MemberProfileId: data.MemberProfileId,
        Sets: data.Sets,
        TenantId: tenantId,
      };

      if (currentTreino?.Id) {
        await updateTreino(currentTreino.Id, treinoData);
        console.log('[TreinoForm] - Dados enviados para atualização:', treinoData);
        toast.success('Treino atualizado com sucesso!');
      } else {
        await createTreino(treinoData);
        console.log('[TreinoForm] - Dados enviados para criação:', treinoData);
        toast.success('Treino criado com sucesso!');
      }

      reset();
      onClose();
    } catch (error) {
      console.error('[TreinoForm] - Erro ao salvar:', error);
      toast.error('Erro ao salvar. Tente novamente.');
    }
  });

  const handleClose = () => {
    reset();
    onClose();
  };

  const addExercise = () => {
    const newSet = {
      ExerciseId: '',
      Order: sets.length + 1,
      Series: 3,
      Reps: 12,
      LoadKg: 0,
      Rest: 60,
    };
    setValue('Sets', [...sets, newSet]);
  };

  const removeExercise = (index: number) => {
    const newSets = sets.filter((_, i) => i !== index);
    // Reorder the remaining sets
    const reorderedSets = newSets.map((set, i) => ({ ...set, Order: i + 1 }));
    setValue('Sets', reorderedSets);
  };

  const updateExercise = (index: number, field: string, value: any) => {
    const newSets = [...sets];
    newSets[index] = { ...newSets[index], [field]: value };
    setValue('Sets', newSets);
  };

  useEffect(() => {
    if (currentTreino) {
      reset(adaptTreinoToForm(currentTreino));
    } else {
      reset(defaultValues);
    }
  }, [currentTreino, reset]);

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="lg" fullWidth>
      <DialogTitle>{currentTreino ? 'Editar Treino' : 'Novo Treino'}</DialogTitle>

      <DialogContent>
        <Form methods={methods} onSubmit={onSubmit}>
          <Grid2 container spacing={3} sx={{ mt: 1 }}>
            <Grid2 size={{ xs: 12, md: 6 }}>
              <Stack spacing={3}>
                <Field.Text
                  name="Title"
                  label="Título do Treino"
                  autoFocus
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Iconify icon="solar:dumbbell-bold" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />

                <Field.Text
                  name="Plan"
                  label="Plano/Descrição"
                  multiline
                  rows={3}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Iconify icon="solar:document-text-bold" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />

                <Autocomplete
                  options={alunos}
                  getOptionLabel={(option) => option.Nome}
                  value={selectedMember}
                  disabled={!!currentTreino}
                  onChange={(_, newValue) => {
                    if (newValue) {
                      setValue('MemberProfileId', newValue.Id);
                      trigger('MemberProfileId');
                    } else {
                      setValue('MemberProfileId', '');
                    }
                  }}
                  loading={isLoadingAlunos}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Aluno"
                      error={!!errors.MemberProfileId}
                      helperText={errors.MemberProfileId?.message}
                      InputProps={{
                        ...params.InputProps,
                        startAdornment: (
                          <InputAdornment position="start">
                            <Iconify icon="solar:user-id-bold" />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <>
                            {isLoadingAlunos ? (
                              <CircularProgress color="inherit" size={20} />
                            ) : null}
                            {params.InputProps.endAdornment}
                          </>
                        ),
                      }}
                    />
                  )}
                />

                {selectedMember && (
                  <Stack spacing={1}>
                    <Typography variant="subtitle2" color="text.secondary">
                      Aluno Selecionado: {selectedMember.Nome}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Status: {selectedMember.Status}
                    </Typography>
                  </Stack>
                )}
              </Stack>
            </Grid2>

            <Grid2 size={{ xs: 12, md: 6 }}>
              <Stack spacing={3}>
                <Box>
                  <Typography variant="h6" sx={{ mb: 2 }}>
                    Exercícios
                  </Typography>

                  {sets.map((set, index) => (
                    <Box
                      key={index}
                      sx={{
                        mb: 2,
                        p: 2,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1,
                      }}
                    >
                      <Stack spacing={2}>
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <Typography variant="subtitle2">Exercício {index + 1}</Typography>
                          <IconButton
                            size="small"
                            onClick={() => removeExercise(index)}
                            color="error"
                          >
                            <Iconify icon="solar:trash-bin-trash-bold" />
                          </IconButton>
                        </Box>

                        <Autocomplete
                          options={exercicios}
                          getOptionLabel={(option) => option.Name}
                          value={exercicios.find((ex) => ex.Id === set.ExerciseId) || null}
                          onChange={(_, newValue) => {
                            updateExercise(index, 'ExerciseId', newValue?.Id || '');
                          }}
                          loading={isLoadingExercicios}
                          renderInput={(params) => (
                            <TextField
                              {...params}
                              label="Exercício"
                              size="small"
                              InputProps={{
                                ...params.InputProps,
                                endAdornment: (
                                  <>
                                    {isLoadingExercicios ? (
                                      <CircularProgress color="inherit" size={16} />
                                    ) : null}
                                    {params.InputProps.endAdornment}
                                  </>
                                ),
                              }}
                            />
                          )}
                        />

                        <Grid2 container spacing={2}>
                          <Grid2 size={6}>
                            <TextField
                              label="Séries"
                              type="number"
                              size="small"
                              value={set.Series}
                              onChange={(e) =>
                                updateExercise(index, 'Series', parseInt(e.target.value) || 0)
                              }
                              inputProps={{ min: 1 }}
                            />
                          </Grid2>
                          <Grid2 size={6}>
                            <TextField
                              label="Repetições"
                              type="number"
                              size="small"
                              value={set.Reps}
                              onChange={(e) =>
                                updateExercise(index, 'Reps', parseInt(e.target.value) || 0)
                              }
                              inputProps={{ min: 1 }}
                            />
                          </Grid2>
                          <Grid2 size={6}>
                            <TextField
                              label="Peso (kg)"
                              type="number"
                              size="small"
                              value={set.LoadKg || 0}
                              onChange={(e) =>
                                updateExercise(index, 'LoadKg', parseFloat(e.target.value) || 0)
                              }
                              inputProps={{ min: 0, step: 0.5 }}
                            />
                          </Grid2>
                          <Grid2 size={6}>
                            <TextField
                              label="Descanso (s)"
                              type="number"
                              size="small"
                              value={set.Rest || 60}
                              onChange={(e) =>
                                updateExercise(index, 'Rest', parseInt(e.target.value) || 0)
                              }
                              inputProps={{ min: 0 }}
                            />
                          </Grid2>
                        </Grid2>
                      </Stack>
                    </Box>
                  ))}

                  <Button
                    variant="outlined"
                    startIcon={<Iconify icon="solar:add-bold" />}
                    onClick={addExercise}
                    fullWidth
                  >
                    Adicionar Exercício
                  </Button>
                </Box>
              </Stack>
            </Grid2>
          </Grid2>
        </Form>
      </DialogContent>

      <DialogActions>
        <Button variant="outlined" onClick={handleClose}>
          Cancelar
        </Button>

        <LoadingButton
          type="submit"
          variant="contained"
          loading={isSubmitting}
          onClick={onSubmit}
          startIcon={<Iconify icon={currentTreino ? 'solar:check-bold' : 'solar:add-bold'} />}
        >
          {currentTreino ? 'Salvar' : 'Criar'}
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
}

function adaptTreinoToForm(treino: ITreino): TreinoSchemaType {
  return {
    Title: treino.Title || '',
    Plan: treino.Plan || '',
    MemberProfileId:
      typeof treino.MemberProfileId === 'string'
        ? treino.MemberProfileId
        : (treino.MemberProfileId as any)?.$id || treino.MemberProfileId || '',
    Sets:
      treino.Exercises?.map((exercise, index) => ({
        ExerciseId: exercise.ExerciseId || '',
        Order: exercise.Order || index + 1,
        Series: exercise.Series || 3,
        Reps: exercise.Reps || 12,
        LoadKg: exercise.LoadKg || 0,
        Rest: exercise.Rest || 60,
      })) || [],
  };
}
