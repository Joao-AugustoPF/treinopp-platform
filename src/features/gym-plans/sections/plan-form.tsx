'use client';

import { useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import Box from '@mui/material/Box';
import {
  Alert,
  Stack,
  Dialog,
  Button,
  MenuItem,
  TextField,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { errorMessage } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';
import { normalizarReais } from 'src/components/campos-br/reais';
import { CampoReais } from 'src/components/campos-br/campo-reais';

import { precoDigitadoEmReais } from '../preco-plano';
import { useCreatePlan, useUpdatePlan } from '../hooks';
import { PlanSchema, type PlanSchemaType } from '../schemas/plan';

import type { PlanoGrade } from '../types/plan';

interface PlanFormProps {
  open: boolean;
  onClose: VoidFunction;
  currentPlan?: PlanoGrade | null;
}

export function PlanForm(props: PlanFormProps) {
  if (!props.open) return null;
  return <PlanFormAberto key={props.currentPlan?.Id ?? 'novo'} {...props} />;
}

function PlanFormAberto({ open, onClose, currentPlan }: PlanFormProps) {
  const { createPlan } = useCreatePlan();
  const { updatePlan } = useUpdatePlan();
  const [erro, setErro] = useState('');
  const [preco, setPreco] = useState(
    currentPlan ? currentPlan.Valor.toFixed(2).replace('.', ',') : ''
  );
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const enviando = useRef(false);
  const campoPreco = useRef<HTMLInputElement>(null);
  const {
    register,
    control,
    setValue,
    setFocus,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PlanSchemaType>({
    resolver: zodResolver(PlanSchema),
    shouldFocusError: false,
    defaultValues: {
      Nome: currentPlan?.Nome ?? '',
      Valor: currentPlan?.Valor ?? 0,
      Duracao: currentPlan?.Duracao ?? 1,
      Condicoes: currentPlan?.Condicoes ?? '',
      Ativo: currentPlan?.Ativo ?? true,
    },
  });
  const solicitarSaida = () => {
    if (enviando.current) return;
    if (
      isDirty ||
      normalizarReais(preco) !== (currentPlan ? currentPlan.Valor.toFixed(2).replace('.', ',') : '')
    )
      setConfirmarSaida(true);
    else onClose();
  };
  const salvar = handleSubmit(
    async (dados) => {
      if (enviando.current) return;
      enviando.current = true;
      setErro('');
      try {
        if (currentPlan) await updatePlan(currentPlan.Id, dados);
        else await createPlan(dados);
        onClose();
      } catch (e) {
        setErro(errorMessage(e));
      } finally {
        enviando.current = false;
      }
    },
    (invalidos) => {
      if (invalidos.Nome) setFocus('Nome');
      else if (invalidos.Valor) campoPreco.current?.focus();
      else if (invalidos.Duracao) setFocus('Duracao');
      else if (invalidos.Condicoes) setFocus('Condicoes');
    }
  );
  return (
    <>
      <Dialog
        open={open}
        onClose={solicitarSaida}
        maxWidth="sm"
        fullWidth
        aria-labelledby="plano-titulo"
      >
        <DialogTitle id="plano-titulo" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Iconify icon="solar:document-text-bold-duotone" width={28} />
          {currentPlan ? 'Editar' : 'Novo'} Plano
        </DialogTitle>
        <Box
          component="form"
          onSubmit={salvar}
          noValidate
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}
        >
          <DialogContent>
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              {erro && <Alert severity="error">{erro}</Alert>}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '2fr 1fr' },
                  gap: 2,
                }}
              >
                <TextField
                  label="Nome"
                  required
                  autoFocus
                  fullWidth
                  {...register('Nome')}
                  error={!!errors.Nome}
                  helperText={errors.Nome?.message}
                />
                <Controller
                  name="Ativo"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      select
                      label="Situação"
                      required
                      value={String(field.value)}
                      onChange={(e) => field.onChange(e.target.value === 'true')}
                      onBlur={field.onBlur}
                      inputRef={field.ref}
                    >
                      <MenuItem value="true">Ativo</MenuItem>
                      <MenuItem value="false">Arquivado</MenuItem>
                    </TextField>
                  )}
                />
              </Box>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                <CampoReais
                  label="Preço (R$)"
                  inputRef={campoPreco}
                  value={preco}
                  onChange={(texto) => {
                    setPreco(texto);
                    setValue('Valor', precoDigitadoEmReais(normalizarReais(texto)), {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  error={!!errors.Valor}
                />
                <TextField
                  label="Duração (meses)"
                  required
                  type="number"
                  {...register('Duracao', { valueAsNumber: true })}
                  error={!!errors.Duracao}
                  helperText={errors.Duracao?.message ?? 'De 1 a 1.200 meses'}
                  slotProps={{ htmlInput: { min: 1, max: 1200, step: 1 } }}
                />
              </Box>
              <TextField
                label="Condições"
                multiline
                rows={3}
                {...register('Condicoes')}
                error={!!errors.Condicoes}
                helperText={errors.Condicoes?.message}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={solicitarSaida} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" loading={isSubmitting}>
              Salvar
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog
        open={confirmarSaida}
        onClose={() => setConfirmarSaida(false)}
        aria-labelledby="descartar-plano"
      >
        <DialogTitle id="descartar-plano">Descartar alterações?</DialogTitle>
        <DialogContent>As alterações deste formulário serão perdidas.</DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirmarSaida(false)}>
            Continuar editando
          </Button>
          <Button color="error" variant="contained" onClick={onClose}>
            Descartar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
