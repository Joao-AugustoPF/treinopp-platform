'use client';

import type { ITreinador } from 'src/features/treinadores/treinador/types';

import { useForm } from 'react-hook-form';
import { useEffect, useCallback, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Dialog from '@mui/material/Dialog';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import LoadingButton from '@mui/lab/LoadingButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';

import { Form, Field } from 'src/components/hook-form';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { useAulaListViewStore } from '../stores/aula-list-view.store';
import { AulaSchema, type AulaSchemaType } from '../schemas/aula-schema';
import { useCreateAula, useUpdateAula, useListTreinadores } from '../hooks';
import { useAulaTypesStore } from '../stores/aula-types.store';
import { AulaTypesManager } from './aula-types-manager';

import type { IAula } from '../types';
import { useSettingsContext } from 'src/components/settings';

type Props = {
  open: boolean;
  onClose: VoidFunction;
  currentAula?: IAula | null;
};

export function AulaForm({ open, onClose, currentAula }: Props) {
  const { setCurrentAula } = useAulaListViewStore();
  const { createAula } = useCreateAula();
  const { updateAula } = useUpdateAula();
  const { workspace } = useSettingsContext();
  const { getActiveTypes } = useAulaTypesStore();
  const [isTypesManagerOpen, setIsTypesManagerOpen] = useState(false);

  const tenantId = workspace?.tenantId || workspace?.id || '';
  const { treinadores, isLoading: isLoadingTreinadores } = useListTreinadores({
    tenantId: tenantId,
  });

  const activeTypes = getActiveTypes();

  const defaultValues: AulaSchemaType = {
    Nome: '',
    TipoAula: activeTypes.length > 0 ? activeTypes[0].name : '',
    TreinadorId: '',
    DataInicio: new Date().toISOString(),
    DataFim: new Date(new Date().setHours(new Date().getHours() + 1)).toISOString(),
    Local: '',
    Capacidade: 4,
    TenantId: tenantId,
    Status: 'scheduled' as const,
  };

  const methods = useForm<AulaSchemaType>({
    resolver: zodResolver(AulaSchema, {
      errorMap: (issue, ctx) => {
        return { message: issue.message || 'Campo inválido' };
      },
    }),
    defaultValues,
    values: currentAula ? adaptAulaToForm(currentAula) : undefined,
  });

  const {
    reset,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = methods;

  // Reset form when currentAula changes
  useEffect(() => {
    if (currentAula) {
      try {
        const adaptedData = adaptAulaToForm(currentAula);
        methods.reset(adaptedData);
      } catch (error) {
        console.error('Error adapting aula data:', error);
      }
    } else {
      methods.reset(defaultValues);
    }
  }, [currentAula, methods]);

  const onSubmit = handleSubmit(
    async (data) => {
      try {
        console.log('Form Data before submission:', data);

        const selectedTreinador = treinadores.find((t) => t.Id === data.TreinadorId);

        if (!selectedTreinador) {
          throw new Error('Treinador não encontrado');
        }

        const aulaData: Omit<IAula, 'Id' | 'CreatedAt' | 'UpdatedAt'> = {
          Nome: data.Nome,
          TipoAula: data.TipoAula,
          TreinadorId: selectedTreinador.Id,
          DataInicio: data.DataInicio,
          DataFim: data.DataFim,
          Local: data.Local,
          Capacidade: data.Capacidade,
          Status: data.Status,
          CreatedBy: currentAula?.CreatedBy || '',
          UpdatedBy: currentAula?.UpdatedBy || '',
          IsDeleted: currentAula?.IsDeleted || false,
          TenantId: tenantId,
        };

        console.log('Aula Data to be saved:', aulaData);

        if (currentAula?.Id) {
          await updateAula(currentAula.Id, aulaData);
        } else {
          await createAula(aulaData);
        }
        handleClose();
      } catch (error) {
        console.error('Error saving aula:', error);
        if (error instanceof Error) {
          console.error('Error details:', {
            message: error.message,
            stack: error.stack,
          });
        }
      }
    },
    (validationErrors) => {
      console.error('Form validation failed:', validationErrors);
      Object.entries(validationErrors).forEach(([field, error]) => {
        console.error(`Field ${field}:`, error);
      });
    }
  );

  const handleClose = useCallback(() => {
    reset();
    setCurrentAula(null);
    onClose();
  }, [onClose, reset, setCurrentAula]);

  const handleOpenTypesManager = useCallback(() => {
    setIsTypesManagerOpen(true);
  }, []);

  const handleCloseTypesManager = useCallback(() => {
    setIsTypesManagerOpen(false);
  }, []);

  return (
    <>
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <Form methods={methods} onSubmit={onSubmit}>
          <DialogTitle>{currentAula ? 'Editar Aula' : 'Nova Aula'}</DialogTitle>

          <DialogContent>
            <Stack spacing={3} sx={{ mt: 1 }}>
              <Field.Text name="Nome" label="Nome" autoFocus />

              <Box>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                  <Field.Select name="TipoAula" label="Tipo de Aula" fullWidth>
                    {activeTypes.map((type) => (
                      <MenuItem key={type.id} value={type.name}>
                        {type.label}
                      </MenuItem>
                    ))}
                  </Field.Select>
                  <Tooltip title="Gerenciar tipos de aula">
                    <IconButton onClick={handleOpenTypesManager} color="primary">
                      <Iconify icon="eva:settings-2-fill" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </Box>

              <Field.Select
                name="TreinadorId"
                label="Treinador"
                disabled={isLoadingTreinadores}
                InputProps={{
                  endAdornment: isLoadingTreinadores ? (
                    <CircularProgress color="inherit" size={20} />
                  ) : null,
                }}
              >
                {treinadores.map((treinador: ITreinador) => (
                  <MenuItem key={treinador.Id} value={treinador.Id}>
                    {treinador.Nome}
                  </MenuItem>
                ))}
              </Field.Select>

              <Box display="grid" gridTemplateColumns={{ xs: '1fr', md: '1fr 1fr' }} gap={2}>
                <Field.MobileDateTimePicker
                  name="DataInicio"
                  label="Data e Hora de Início"
                  format="DD/MM/YYYY HH:mm"
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      error: false,
                    },
                  }}
                />

                <Field.MobileDateTimePicker
                  name="DataFim"
                  label="Data e Hora de Término"
                  format="DD/MM/YYYY HH:mm"
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      error: false,
                    },
                  }}
                />
              </Box>

              <Field.Text name="Local" label="Local" />

              <Field.Text
                name="Capacidade"
                label="Capacidade"
                type="number"
                inputProps={{ min: 1 }}
              />

              <Field.Select name="Status" label="Status">
                <MenuItem value="scheduled">Agendada</MenuItem>
                <MenuItem value="confirmed">Confirmada</MenuItem>
                <MenuItem value="in_progress">Em Andamento</MenuItem>
                <MenuItem value="completed">Concluída</MenuItem>
                <MenuItem value="cancelled">Cancelada</MenuItem>
                <MenuItem value="no_show">Ausente</MenuItem>
              </Field.Select>
            </Stack>
          </DialogContent>

          <DialogActions>
            <Button variant="outlined" onClick={handleClose}>
              Cancelar
            </Button>

            <LoadingButton type="submit" variant="contained" loading={isSubmitting}>
              {currentAula ? 'Salvar' : 'Criar'}
            </LoadingButton>
          </DialogActions>
        </Form>
      </Dialog>

      <AulaTypesManager open={isTypesManagerOpen} onClose={handleCloseTypesManager} />
    </>
  );
}

function adaptAulaToForm(aula: IAula): AulaSchemaType {
  try {
    console.log('Adapting aula to form:', aula);

    const treinadorId =
      typeof aula.TreinadorId === 'object'
        ? (aula.TreinadorId as { $id: string }).$id
        : aula.TreinadorId;

    const adaptedData = {
      Nome: aula.Nome,
      TipoAula: aula.TipoAula,
      TreinadorId: treinadorId,
      TenantId: aula.TenantId,
      DataInicio: aula.DataInicio,
      DataFim: aula.DataFim,
      Local: aula.Local,
      Capacidade: aula.Capacidade,
      Status: aula.Status,
    };

    console.log('Adapted data:', adaptedData);
    return adaptedData;
  } catch (error) {
    console.error('Error in adaptAulaToForm:', error);
    throw error;
  }
}
