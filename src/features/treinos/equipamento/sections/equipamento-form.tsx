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
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { Grid2, Typography, InputAdornment, Alert, Box } from '@mui/material';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { Form, Field } from 'src/components/hook-form';

import { useCreateEquipamento, useUpdateEquipamento } from '../hooks';
import { IEquipamento } from '../types';
import { EquipamentoSchema, type EquipamentoSchemaType } from '../schemas/equipamento-schema';
import { useSettingsContext } from 'src/components/settings';

interface EquipamentoFormProps {
  open: boolean;
  onClose: VoidFunction;
  currentEquipamento?: IEquipamento | null;
}

const CATEGORY_OPTIONS = [
  { value: 'Força', label: 'Força' },
  { value: 'Cardio', label: 'Cardio' },
  { value: 'Flexibilidade', label: 'Flexibilidade' },
  { value: 'HIIT', label: 'HIIT' },
  { value: 'Resistência', label: 'Resistência' },
  { value: 'Mobilidade', label: 'Mobilidade' },
];

const MUSCLE_GROUP_OPTIONS = [
  { value: 'Peito', label: 'Peito' },
  { value: 'Costas', label: 'Costas' },
  { value: 'Ombros', label: 'Ombros' },
  { value: 'Bíceps', label: 'Bíceps' },
  { value: 'Tríceps', label: 'Tríceps' },
  { value: 'Abdômen', label: 'Abdômen' },
  { value: 'Quadríceps', label: 'Quadríceps' },
  { value: 'Posteriores', label: 'Posteriores' },
  { value: 'Panturrilhas', label: 'Panturrilhas' },
  { value: 'Glúteos', label: 'Glúteos' },
  { value: 'Cardio', label: 'Cardio' },
  { value: 'Flexibilidade', label: 'Flexibilidade' },
];

export function EquipamentoForm({ open, onClose, currentEquipamento }: EquipamentoFormProps) {
  const { createEquipamento } = useCreateEquipamento();
  const { updateEquipamento } = useUpdateEquipamento();

  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  const defaultValues: EquipamentoSchemaType = {
    Name: '',
    Category: '',
    MuscleGroup: '',
    ImageUrl: '',
  };

  const methods = useForm<EquipamentoSchemaType>({
    resolver: zodResolver(EquipamentoSchema),
    defaultValues,
    mode: 'onChange',
  });

  const {
    reset,
    handleSubmit,
    formState: { isSubmitting, errors },
    setValue,
    watch,
  } = methods;

  const selectedCategory = watch('Category');
  const selectedMuscleGroup = watch('MuscleGroup');
  const imageUrl = watch('ImageUrl');

  // State to track if a file is uploaded
  const [hasUploadedFile, setHasUploadedFile] = useState(false);

  const categoryIcon = useMemo(() => {
    switch (selectedCategory) {
      case 'Força':
        return 'solar:dumbbell-bold';
      case 'Cardio':
        return 'solar:heartbeat-bold';
      case 'Flexibilidade':
        return 'solar:body-bold';
      case 'HIIT':
        return 'solar:fire-bold';
      case 'Resistência':
        return 'solar:clock-circle-bold';
      case 'Mobilidade':
        return 'solar:walking-bold';
      default:
        return 'solar:dumbbell-bold';
    }
  }, [selectedCategory]);

  const muscleGroupIcon = useMemo(() => {
    switch (selectedMuscleGroup) {
      case 'Peito':
        return 'solar:body-bold';
      case 'Costas':
        return 'solar:body-bold';
      case 'Ombros':
        return 'solar:body-bold';
      case 'Bíceps':
        return 'solar:body-bold';
      case 'Tríceps':
        return 'solar:body-bold';
      case 'Abdômen':
        return 'solar:body-bold';
      case 'Quadríceps':
        return 'solar:body-bold';
      case 'Posteriores':
        return 'solar:body-bold';
      case 'Panturrilhas':
        return 'solar:body-bold';
      case 'Glúteos':
        return 'solar:body-bold';
      case 'Cardio':
        return 'solar:heartbeat-bold';
      case 'Flexibilidade':
        return 'solar:body-bold';
      default:
        return 'solar:body-bold';
    }
  }, [selectedMuscleGroup]);

  const onSubmit = handleSubmit(async (data: EquipamentoSchemaType) => {
    try {
      console.log('[EquipamentoForm] - Dados recebidos do formulário:', data);

      if (currentEquipamento?.Id) {
        // Para atualização, podemos enviar dados parciais
        const updateData = {
          Name: data.Name,
          Category: data.Category,
          MuscleGroup: data.MuscleGroup,
          ImageUrl: data.ImageUrl,
          TenantId: tenantId,
        };
        await updateEquipamento(currentEquipamento.Id, updateData);
        console.log('[EquipamentoForm] - Dados enviados para atualização:', updateData);
        toast.success('Equipamento atualizado com sucesso!');
      } else {
        // Para criação, todos os campos obrigatórios devem estar presentes
        const createData = {
          Name: data.Name,
          Category: data.Category,
          MuscleGroup: data.MuscleGroup,
          ImageUrl: data.ImageUrl,
          TenantId: tenantId,
        };
        await createEquipamento(createData);
        console.log('[EquipamentoForm] - Dados enviados para criação:', createData);
        toast.success('Equipamento criado com sucesso!');
      }

      reset();
      setHasUploadedFile(false);
      onClose();
    } catch (error) {
      console.error('[EquipamentoForm] - Erro ao salvar:', error);
      toast.error('Erro ao salvar. Tente novamente.');
    }
  });

  const handleClose = () => {
    reset();
    setHasUploadedFile(false);
    onClose();
  };

  // Handle file upload
  const handleFileUpload = (file: File) => {
    setValue('ImageUrl', file);
    setHasUploadedFile(true);
  };

  // Handle file removal
  const handleFileRemove = () => {
    setValue('ImageUrl', '');
    setHasUploadedFile(false);
  };

  // Handle URL input change
  const handleUrlChange = (url: string) => {
    if (hasUploadedFile) {
      setHasUploadedFile(false);
    }
    setValue('ImageUrl', url);
  };

  useEffect(() => {
    if (currentEquipamento) {
      reset(adaptEquipamentoToForm(currentEquipamento));
      setHasUploadedFile(false);
    } else {
      reset(defaultValues);
      setHasUploadedFile(false);
    }
  }, [currentEquipamento, reset]);

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>{currentEquipamento ? 'Editar Equipamento' : 'Novo Equipamento'}</DialogTitle>

      <DialogContent>
        <Form methods={methods} onSubmit={onSubmit}>
          <Grid2 container spacing={3} sx={{ mt: 1 }}>
            <Grid2 size={{ xs: 12, md: 6 }}>
              <Stack spacing={3}>
                <Field.Text
                  name="Name"
                  label="Nome do Equipamento"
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

                <Field.Select
                  name="Category"
                  label="Categoria"
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Iconify icon={categoryIcon} />
                        </InputAdornment>
                      ),
                    },
                  }}
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Field.Select>

                <Field.Select
                  name="MuscleGroup"
                  label="Grupo Muscular"
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Iconify icon={muscleGroupIcon} />
                        </InputAdornment>
                      ),
                    },
                  }}
                >
                  {MUSCLE_GROUP_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Field.Select>
              </Stack>
            </Grid2>

            <Grid2 size={{ xs: 12, md: 6 }}>
              <Stack spacing={3}>
                {/* Image Upload Section */}
                <Stack spacing={2}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Imagem do Equipamento
                  </Typography>

                  {/* File Upload */}
                  <Field.Upload
                    name="ImageUrl"
                    accept={{ 'image/*': ['.jpeg', '.jpg', '.png'] }}
                    maxSize={30 * 1024 * 1024} // 30MB
                    onDrop={(acceptedFiles) => handleFileUpload(acceptedFiles[0])}
                    onDelete={handleFileRemove}
                    helperText="Arraste uma imagem ou clique para selecionar (JPEG, JPG, PNG - máx. 30MB)"
                  />

                  {/* URL Input */}
                  <TextField
                    label="Ou insira a URL da imagem"
                    placeholder="https://exemplo.com/imagem.jpg"
                    value={typeof imageUrl === 'string' ? imageUrl : ''}
                    onChange={(e) => handleUrlChange(e.target.value)}
                    disabled={hasUploadedFile}
                    fullWidth
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Iconify icon="solar:link-bold" />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  {/* Warning when file is uploaded */}
                  {hasUploadedFile && (
                    <Alert severity="info" sx={{ mt: 1 }}>
                      Uma imagem foi carregada. O campo URL foi desabilitado.
                    </Alert>
                  )}
                </Stack>

                {selectedCategory && (
                  <Stack spacing={2}>
                    <Typography variant="subtitle2" color="text.secondary">
                      Categoria Selecionada: {selectedCategory}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Esta categoria define o tipo principal do equipamento e suas características.
                    </Typography>
                  </Stack>
                )}

                {selectedMuscleGroup && (
                  <Stack spacing={2}>
                    <Typography variant="subtitle2" color="text.secondary">
                      Grupo Muscular: {selectedMuscleGroup}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Este grupo muscular é o principal foco do equipamento.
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
          startIcon={<Iconify icon={currentEquipamento ? 'solar:check-bold' : 'solar:add-bold'} />}
        >
          {currentEquipamento ? 'Salvar' : 'Criar'}
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
}

function adaptEquipamentoToForm(equipamento: IEquipamento): EquipamentoSchemaType {
  return {
    Name: equipamento.Name || '',
    Category: equipamento.Category || '',
    MuscleGroup: equipamento.MuscleGroup || '',
    ImageUrl: equipamento.ImageUrl || '',
  };
}
