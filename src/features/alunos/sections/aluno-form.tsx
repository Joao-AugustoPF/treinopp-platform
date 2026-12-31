'use client';

import type { FieldPath, FieldErrors } from 'react-hook-form';

import useSWR from 'swr';
import dayjs from 'dayjs';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useRef, useState, useEffect, useCallback } from 'react';

import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import {
  Box,
  Grid,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Accordion,
  IconButton,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  AccordionDetails,
  AccordionSummary,
} from '@mui/material';

import { enviarImagem } from 'src/lib/arquivos';
import { CamposDeEndereco } from 'src/features/academias/gestao-campos';
import { pages, type Api, academyPath, errorMessage } from 'src/lib/treinopp';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { CampoBR } from 'src/components/campos-br/campo-br';
import { diaDaSemana } from 'src/components/campos-br/calendario';
import { FotoCadastro } from 'src/components/foto-cadastro/foto-cadastro';
import { salvarComFoto, type FotoEnviada } from 'src/components/foto-cadastro/envio';
import { cpfValido, telefoneCadastroValido } from 'src/components/campos-br/formatacao';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { Status, type IAluno } from '../types/aluno';
import { useAlunoAcoes } from '../hooks/use-aluno-acoes';
import { criarAlunoSchema } from '../schemas/aluno-schema';
import { type FormAluno, formularioAluno } from '../alunos-dados';

type Props = { open: boolean; onClose: VoidFunction; currentAluno?: IAluno | null };
const estados = [
  [Status.ACTIVE, 'Ativo'],
  [Status.INACTIVE, 'Inativo'],
  [Status.PENDING, 'Pendente'],
  [Status.BLOCKED, 'Bloqueado'],
] as const;
const enderecoCampos = [
  ['cep', 'CEP'],
  ['logradouro', 'Logradouro'],
  ['numero', 'Número'],
  ['complemento', 'Complemento'],
  ['bairro', 'Bairro'],
  ['cidade', 'Cidade'],
  ['estado', 'Estado (UF)'],
] as const;

export function AlunoForm(props: Props) {
  const { selection, account, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  if (!props.open || !academia || !account || !selection) return null;
  return (
    <FormularioAluno
      key={[account.id, academia, selection.role, props.currentAluno?.Id ?? 'novo'].join(':')}
      {...props}
      academia={Number(academia)}
      conta={account.id}
      papel={selection.role}
    />
  );
}

function FormularioAluno({
  onClose,
  currentAluno,
  academia,
  conta,
  papel,
}: Props & { academia: number; conta: number; papel: string }) {
  const formId = useId();
  const tituloId = useId();
  const enderecoId = useId();
  const [foto, setFoto] = useState<File | null>();
  const [erroFoto, setErroFoto] = useState('');
  const alterouCampo = useRef(false);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [enderecoAberto, setEnderecoAberto] = useState(false);
  const upload = useRef<FotoEnviada | null>(null);
  const enviando = useRef(false);
  const montado = useRef(false);
  const referenciasEndereco = useRef<
    Partial<Record<keyof FormAluno['endereco'], HTMLInputElement | null>>
  >({});
  const { salvar } = useAlunoAcoes();
  const {
    data: treinadores,
    error,
    isLoading,
    mutate,
  } = useSWR(['aluno-treinadores', conta, academia, papel], () =>
    pages<Api['Treinador']>(academyPath(academia, '/treinadores'))
  );
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormAluno>({
    resolver: zodResolver(
      criarAlunoSchema(currentAluno?.Telefone, currentAluno?.Endereco.CEP, telefoneCadastroValido)
    ),
    defaultValues: formularioAluno(currentAluno),
    shouldFocusError: false,
  });

  const referenciarEndereco = useCallback(
    (nome: keyof FormAluno['endereco'], elemento: HTMLInputElement | null) => {
      referenciasEndereco.current[nome] = elemento;
    },
    []
  );

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  function campo(nome: FieldPath<FormAluno>) {
    const { ref, ...registro } = register(
      nome,
      nome === 'maxReservas' ? { valueAsNumber: true } : {}
    );
    return { ...registro, inputRef: ref };
  }

  function pedirFechamento() {
    if (enviando.current) return;
    if (isDirty || alterouCampo.current || foto !== undefined || erroFoto) setConfirmar(true);
    else onClose();
  }

  function focarErro(falhas: FieldErrors<FormAluno>) {
    const principal = (
      [
        'nome',
        'email',
        'telefone',
        'dataNascimento',
        'cpf',
        'treinadorId',
        'status',
        'maxReservas',
      ] as const
    ).find((nome) => !!falhas[nome]);
    if (principal) {
      setFocus(principal);
      return;
    }
    const endereco = enderecoCampos.find(([nome]) => !!falhas.endereco?.[nome]);
    if (endereco) {
      setEnderecoAberto(true);
      requestAnimationFrame(() => referenciasEndereco.current[endereco[0]]?.focus());
    }
  }

  const submit = handleSubmit(async (dados) => {
    if (enviando.current || erroFoto || cameraAtiva) return;
    enviando.current = true;
    try {
      await salvarComFoto(
        foto,
        upload,
        (arquivo) => enviarImagem(academia, arquivo),
        (fotoId) =>
          salvar(
            {
              ...dados,
              telefone:
                dados.telefone === currentAluno?.Telefone
                  ? dados.telefone
                  : dados.telefone.replace(/[^\d+]/g, ''),
              cpf: dados.cpf === currentAluno?.CPF ? dados.cpf : dados.cpf.replace(/\D/g, ''),
              endereco: {
                ...dados.endereco,
                cep:
                  dados.endereco.cep === currentAluno?.Endereco.CEP
                    ? dados.endereco.cep
                    : dados.endereco.cep.replace(/\D/g, ''),
              },
            },
            currentAluno?.Id,
            fotoId
          )
      );
      if (montado.current) {
        toast.success(currentAluno ? 'Aluno atualizado.' : 'Aluno criado.');
        onClose();
      }
    } catch (cause) {
      if (montado.current) setError('root', { message: errorMessage(cause) });
    } finally {
      enviando.current = false;
    }
  }, focarErro);

  return (
    <>
      <Dialog
        open
        onClose={pedirFechamento}
        maxWidth="md"
        fullWidth
        aria-labelledby={tituloId}
        sx={{
          '& .MuiDialog-paper': {
            m: { xs: 1, sm: 4 },
            width: { xs: 'calc(100% - 16px)', sm: '100%' },
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 3 }, py: 2 }}>
          <Box aria-hidden="true" sx={{ display: 'flex', color: 'primary.main' }}>
            <Iconify icon="solar:user-circle-bold-duotone" width={26} />
          </Box>
          <DialogTitle id={tituloId} component="h2" variant="h5" sx={{ p: 0, flex: 1 }}>
            {currentAluno ? 'Editar aluno' : 'Novo Aluno'}
          </DialogTitle>
          <IconButton aria-label="Fechar" onClick={pedirFechamento} disabled={isSubmitting}>
            <Iconify icon="solar:close-circle-bold-duotone" />
          </IconButton>
        </Box>
        <DialogContent dividers>
          <Stack
            component="form"
            id={formId}
            noValidate
            inert={isSubmitting}
            onInputCapture={() => {
              alterouCampo.current = true;
            }}
            onSubmit={submit}
            spacing={3}
          >
            {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
            <FotoCadastro
              pessoa="aluno"
              fotoId={currentAluno?.FotoId}
              foto={foto}
              erro={erroFoto}
              disabled={isSubmitting}
              onErro={setErroFoto}
              onCameraAtiva={setCameraAtiva}
              onChange={(arquivo) => {
                upload.current = null;
                setFoto(arquivo);
              }}
            />
            <Stack spacing={2}>
              <Typography variant="h6">Dados pessoais e contato</Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    required
                    autoFocus
                    label="Nome"
                    autoComplete="name"
                    {...campo('nome')}
                    error={!!errors.nome}
                    helperText={errors.nome?.message}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    required
                    label="Email"
                    type="email"
                    autoComplete="email"
                    {...campo('email')}
                    error={!!errors.email}
                    helperText={errors.email?.message}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                  <Controller
                    name="telefone"
                    control={control}
                    render={({ field }) => (
                      <CampoBR
                        tipo="telefone"
                        fullWidth
                        required
                        label="Telefone"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        inputRef={field.ref}
                        autoComplete="tel"
                        error={!!errors.telefone}
                        helperText={errors.telefone?.message}
                      />
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                  <Controller
                    name="dataNascimento"
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        label="Data de Nascimento"
                        dayOfWeekFormatter={diaDaSemana}
                        format="DD/MM/YYYY"
                        disableFuture
                        value={field.value ? dayjs(field.value) : null}
                        onChange={(valor) =>
                          field.onChange(valor?.isValid() ? valor.format('YYYY-MM-DD') : '')
                        }
                        onAccept={field.onBlur}
                        inputRef={field.ref}
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            required: true,
                            error: !!errors.dataNascimento,
                            helperText: errors.dataNascimento?.message,
                          },
                        }}
                      />
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                  <Controller
                    name="cpf"
                    control={control}
                    render={({ field }) => (
                      <CampoBR
                        tipo="cpf"
                        fullWidth
                        label="CPF (opcional)"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        inputRef={field.ref}
                        error={!!errors.cpf}
                        helperText={
                          errors.cpf?.message ||
                          (field.value.replace(/\D/g, '').length === 11 && !cpfValido(field.value)
                            ? 'Confira os dígitos do CPF.'
                            : undefined)
                        }
                      />
                    )}
                  />
                </Grid>
              </Grid>
            </Stack>
            <Stack spacing={2}>
              <Typography variant="h6">Vínculo e limites</Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 12, md: 5 }}>
                  <Controller
                    name="treinadorId"
                    control={control}
                    render={({ field: { ref, ...field } }) => (
                      <TextField
                        fullWidth
                        select
                        label="Treinador responsável"
                        {...field}
                        inputRef={ref}
                        disabled={isLoading || !!error}
                        error={!!errors.treinadorId}
                        helperText={errors.treinadorId?.message}
                      >
                        <MenuItem value="">Sem treinador</MenuItem>
                        {treinadores
                          ?.filter(
                            (t) =>
                              t.status !== 'inativo' || String(t.id) === currentAluno?.TreinadorId
                          )
                          .map((t) => (
                            <MenuItem key={t.id} value={String(t.id)}>
                              {t.nome}
                            </MenuItem>
                          ))}
                      </TextField>
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Controller
                    name="status"
                    control={control}
                    render={({ field: { ref, ...field } }) => (
                      <TextField
                        fullWidth
                        select
                        label="Status"
                        {...field}
                        inputRef={ref}
                        error={!!errors.status}
                        helperText={errors.status?.message}
                      >
                        {estados.map(([value, label]) => (
                          <MenuItem key={value} value={value}>
                            {label}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                  <TextField
                    fullWidth
                    label="Quantidade de Reservas"
                    type="number"
                    {...campo('maxReservas')}
                    error={!!errors.maxReservas}
                    helperText={errors.maxReservas?.message || 'Limite de reservas do aluno.'}
                  />
                </Grid>
              </Grid>
              {error && (
                <Alert
                  severity="error"
                  action={<Button onClick={() => void mutate()}>Tentar novamente</Button>}
                >
                  {errorMessage(error)}
                </Alert>
              )}
            </Stack>
            <Accordion
              expanded={enderecoAberto}
              onChange={(_, expanded) => setEnderecoAberto(expanded)}
            >
              <AccordionSummary
                expandIcon={<Iconify icon="solar:alt-arrow-down-bold" />}
                aria-controls={enderecoId + '-regiao'}
                id={enderecoId + '-titulo'}
              >
                <Typography variant="subtitle1">Endereço (opcional)</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Controller
                  name="endereco"
                  control={control}
                  render={({ field }) => (
                    <CamposDeEndereco
                      value={field.value}
                      onChange={field.onChange}
                      disabled={isSubmitting}
                      erros={Object.fromEntries(
                        enderecoCampos.map(([nome]) => [nome, errors.endereco?.[nome]?.message])
                      )}
                      inputRef={referenciarEndereco}
                    />
                  )}
                />
              </AccordionDetails>
            </Accordion>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={pedirFechamento} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="contained"
            loading={isSubmitting}
            disabled={isLoading || !!error || !treinadores || !!erroFoto || cameraAtiva}
          >
            {currentAluno ? 'Salvar' : 'Criar'}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={confirmar}
        onClose={() => setConfirmar(false)}
        aria-labelledby="descartar-aluno-titulo"
      >
        <DialogTitle id="descartar-aluno-titulo">Descartar alterações?</DialogTitle>
        <DialogContent>
          <Typography>Os dados preenchidos e a prévia da foto serão perdidos.</Typography>
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirmar(false)}>
            Continuar preenchendo
          </Button>
          <Button color="error" variant="contained" onClick={onClose}>
            Descartar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
