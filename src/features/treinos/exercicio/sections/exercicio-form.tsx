'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';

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
import { Grid2, Typography, InputAdornment, Box } from '@mui/material';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { Form, Field } from 'src/components/hook-form';

import { useCreateExercicio, useUpdateExercicio } from '../hooks';
import { IExercise } from '../types';
import { ExerciseSchema, type ExerciseSchemaType } from '../schemas/exercicio-schema';
import { useSettingsContext } from 'src/components/settings';
import { useListEquipamentos } from '../../equipamento/hooks/use-list-equipamento';
import { IEquipamento } from '../../equipamento/types';
import { useUploadVideo } from '../hooks/use-upload-video';

interface ExerciseFormProps {
  open: boolean;
  onClose: VoidFunction;
  currentExercise?: IExercise | null;
}

export function ExerciseForm({ open, onClose, currentExercise }: ExerciseFormProps) {
  const { createExercicio } = useCreateExercicio();
  const { updateExercicio } = useUpdateExercicio();
  const { uploadVideo } = useUploadVideo();

  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  const { equipamentos, isLoading: isLoadingEquipamentos } = useListEquipamentos({
    tenantId: tenantId,
    search: '',
    category: [],
    muscleGroup: [],
    limit: 100, // Buscar mais equipamentos para a lista
  });

  const defaultValues: ExerciseSchemaType = {
    Name: '',
    TutorialUrl: '',
    EquipmentId: '',
    VideoFile: null,
  };

  const methods = useForm<ExerciseSchemaType>({
    resolver: zodResolver(ExerciseSchema),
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

  const selectedEquipmentId = watch('EquipmentId');

  const selectedEquipment = useMemo(() => {
    return (
      equipamentos.find((equipamento: IEquipamento) => equipamento.Id === selectedEquipmentId) ||
      null
    );
  }, [equipamentos, selectedEquipmentId]);

  const onSubmit = handleSubmit(async (data: ExerciseSchemaType) => {
    try {
      console.log('[ExerciseForm] - Dados recebidos do formulário:', data);

      let tutorialUrl = data.TutorialUrl;

      // Se há um arquivo de vídeo, faz upload primeiro
      if (data.VideoFile instanceof File) {
        console.log('[ExerciseForm] - Fazendo upload do vídeo...');
        const uploadResult = await uploadVideo(data.VideoFile, 'temp'); // Usa 'temp' como exerciseId temporário
        console.log('uploadResult', uploadResult);
        tutorialUrl = uploadResult.fileUrl; // Usa a URL retornada pelo upload
        console.log('[ExerciseForm] - Upload concluído, tutorialUrl:', tutorialUrl);
      }

      if (currentExercise?.Id) {
        // Para atualização, podemos enviar dados parciais
        const updateData = {
          Name: data.Name,
          TutorialUrl: tutorialUrl,
          EquipmentId: data.EquipmentId,
          TenantId: tenantId,
        };
        await updateExercicio(currentExercise.Id, updateData);
        console.log('[ExerciseForm] - Dados enviados para atualização:', updateData);
        toast.success('Exercício atualizado com sucesso!');
      } else {
        // Para criação, todos os campos obrigatórios devem estar presentes
        const createData = {
          Name: data.Name,
          TutorialUrl: tutorialUrl,
          EquipmentId: data.EquipmentId,
          TenantId: tenantId,
        };
        await createExercicio(createData);
        console.log('[ExerciseForm] - Dados enviados para criação:', createData);
        toast.success('Exercício criado com sucesso!');
      }

      reset();
      onClose();
    } catch (error) {
      console.error('[ExerciseForm] - Erro ao salvar:', error);
      toast.error('Erro ao salvar. Tente novamente.');
    }
  });

  const handleClose = () => {
    reset();
    onClose();
  };

  useEffect(() => {
    if (currentExercise) {
      reset(adaptExerciseToForm(currentExercise));
    } else {
      reset(defaultValues);
    }
  }, [currentExercise, reset]);

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>{currentExercise ? 'Editar Exercício' : 'Novo Exercício'}</DialogTitle>

      <DialogContent>
        <Form methods={methods} onSubmit={onSubmit}>
          <Grid2 container spacing={3} sx={{ mt: 1 }}>
            <Grid2 size={{ xs: 12, md: 6 }}>
              <Stack spacing={3}>
                <Field.Text
                  name="Name"
                  label="Nome do Exercício"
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

                <Autocomplete
                  options={equipamentos}
                  getOptionLabel={(option) => option.Name}
                  value={selectedEquipment}
                  onChange={(_, newValue) => {
                    if (newValue) {
                      setValue('EquipmentId', newValue.Id);
                      trigger('EquipmentId');
                    } else {
                      setValue('EquipmentId', '');
                    }
                  }}
                  loading={isLoadingEquipamentos}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Equipamento"
                      error={!!errors.EquipmentId}
                      helperText={errors.EquipmentId?.message}
                      InputProps={{
                        ...params.InputProps,
                        startAdornment: (
                          <InputAdornment position="start">
                            <Iconify icon="solar:dumbbell-bold" />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <>
                            {isLoadingEquipamentos ? (
                              <CircularProgress color="inherit" size={20} />
                            ) : null}
                            {params.InputProps.endAdornment}
                          </>
                        ),
                      }}
                    />
                  )}
                  renderOption={(props, option) => (
                    <li {...props}>
                      <Stack spacing={0.5}>
                        <Typography variant="subtitle2">{option.Name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {option.Category} • {option.MuscleGroup}
                        </Typography>
                      </Stack>
                    </li>
                  )}
                />
              </Stack>
            </Grid2>

            <Grid2 size={{ xs: 12, md: 6 }}>
              <Stack spacing={3}>
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Vídeo/Tutorial do Exercício
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ mb: 2, display: 'block' }}
                  >
                    Envie um arquivo MP4 ou forneça uma URL do YouTube/Vimeo
                  </Typography>

                  <Field.Text
                    name="TutorialUrl"
                    label="URL do Vídeo/Tutorial"
                    placeholder="https://youtube.com/watch?v=..."
                    disabled={!!watch('VideoFile')}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Iconify icon="solar:video-library-bold" />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  {watch('VideoFile') ? (
                    <Typography
                      variant="caption"
                      color="warning.main"
                      sx={{ mt: 1, display: 'block' }}
                    >
                      ⚠️ Campo desabilitado - arquivo de vídeo selecionado
                    </Typography>
                  ) : (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ mt: 1, display: 'block' }}
                    >
                      💡 Digite uma URL ou envie um arquivo de vídeo abaixo
                    </Typography>
                  )}

                  <Box sx={{ mt: 2 }}>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ mb: 1, display: 'block' }}
                    >
                      Ou envie um arquivo de vídeo:
                    </Typography>
                    <input
                      type="file"
                      accept="video/mp4"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setValue('VideoFile', file);
                          setValue('TutorialUrl', ''); // Limpa a URL se um arquivo for selecionado
                        }
                      }}
                      style={{ display: 'none' }}
                      id="video-upload"
                    />
                    <label htmlFor="video-upload">
                      <Button
                        variant="outlined"
                        component="span"
                        startIcon={<Iconify icon="solar:upload-bold" />}
                        sx={{ mb: 1 }}
                      >
                        Enviar Vídeo MP4
                      </Button>
                    </label>
                    {watch('VideoFile') && (
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="caption" color="success.main">
                          ✓ Arquivo selecionado: {watch('VideoFile').name}
                        </Typography>
                        <Button
                          size="small"
                          onClick={() => {
                            setValue('VideoFile', null);
                            // Habilita o campo de URL novamente
                          }}
                          sx={{ ml: 1 }}
                        >
                          Remover
                        </Button>
                      </Box>
                    )}
                  </Box>
                </Box>

                {selectedEquipment && (
                  <Stack spacing={2}>
                    <Typography variant="subtitle2" color="text.secondary">
                      Equipamento Selecionado: {selectedEquipment.Name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Categoria: {selectedEquipment.Category || 'Não definida'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Grupo Muscular: {selectedEquipment.MuscleGroup || 'Não definido'}
                    </Typography>
                  </Stack>
                )}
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
          startIcon={<Iconify icon={currentExercise ? 'solar:check-bold' : 'solar:add-bold'} />}
        >
          {currentExercise ? 'Salvar' : 'Criar'}
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
}

function adaptExerciseToForm(exercise: IExercise): ExerciseSchemaType {
  return {
    Name: exercise.Name || '',
    TutorialUrl: exercise.TutorialUrl || '',
    EquipmentId:
      typeof exercise.EquipmentId === 'string'
        ? exercise.EquipmentId
        : exercise.EquipmentId?.Id || '',
    VideoFile: null,
  };
}
