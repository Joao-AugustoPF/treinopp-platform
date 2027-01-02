'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  Switch,
  Divider,
  MenuItem,
  Accordion,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  AccordionSummary,
  AccordionDetails,
  FormControlLabel,
} from '@mui/material';

import { enviarImagem } from 'src/lib/arquivos';

import { Iconify } from 'src/components/iconify';
import { CampoBR } from 'src/components/campos-br/campo-br';
import { CampoData } from 'src/components/campos-br/campo-data';
import { FotoCadastro } from 'src/components/foto-cadastro/foto-cadastro';
import { salvarComFoto, type FotoEnviada } from 'src/components/foto-cadastro/envio';
import { cpfValido, telefoneCadastroValido } from 'src/components/campos-br/formatacao';

import { CampoEspecialidades } from './campo-especialidades';
import { CamposDeEndereco } from '../academias/gestao-campos';
import { caminhoTreinador, useAcaoTreinadores, useEscopoTreinadores } from './treinadores-dados';
import {
  erroTreinadores,
  estadosTreinador,
  treinadorParaApi,
  treinadorAlterado,
  formularioTreinador,
  falhaCadastroTreinador,
} from './treinadores-regras';

import type { FormTreinador, EstadoTreinador } from './treinadores-regras';

type Treinador = Api['Treinador'];
type Campo = Exclude<keyof FormTreinador, 'endereco' | 'status'>;

type Props = { fechar: () => void } & (
  | { atual?: Treinador; aoSelecionar?: never }
  | { atual?: never; aoSelecionar: (id: number) => void }
);

export function FormularioTreinador({ atual, fechar, aoSelecionar }: Props) {
  const [inicial] = useState(() => formularioTreinador(atual));
  const [form, setForm] = useState(inicial);
  const { academia } = useEscopoTreinadores();
  const [foto, setFoto] = useState<File | null>();
  const [nascimentoInvalido, setNascimentoInvalido] = useState(false);
  const [erroFoto, setErroFoto] = useState('');
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const envio = useRef<FotoEnviada | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [complementares, setComplementares] = useState(false);
  const [enderecoAberto, setEnderecoAberto] = useState(false);
  const [campoInvalido, setCampoInvalido] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const alerta = useRef<HTMLDivElement>(null);
  const cepRef = useRef<HTMLInputElement | null>(null);
  const enviando = useRef(false);
  const acao = useAcaoTreinadores();
  useEffect(() => {
    if (!campoInvalido) return;
    if (campoInvalido === 'cep') cepRef.current?.focus();
    else document.getElementById('treinador-' + campoInvalido)?.focus();
  }, [campoInvalido, tentativa]);
  const campo = <K extends Campo>(nome: K, valor: FormTreinador[K]) => {
    setForm((anterior) => ({ ...anterior, [nome]: valor }));
    if (campoInvalido === nome) {
      setCampoInvalido('');
      setErro('');
    }
  };
  const solicitarFechamento = () => {
    if (salvando) return;
    if (treinadorAlterado(form, inicial) || nascimentoInvalido || foto !== undefined)
      setConfirmarSaida(true);
    else fechar();
  };
  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (enviando.current || nascimentoInvalido || erroFoto || cameraAtiva) return;
    const falha = falhaCadastroTreinador(
      form,
      new Date().toISOString().slice(0, 10),
      inicial,
      telefoneCadastroValido
    );
    if (falha) {
      setErro(falha.mensagem);
      setCampoInvalido(falha.campo);
      setTentativa((n) => n + 1);
      if (['cpf', 'dataNascimento', 'certificacoes', 'biografia'].includes(falha.campo))
        setComplementares(true);
      if (falha.campo === 'cep') setEnderecoAberto(true);
      return;
    }
    enviando.current = true;
    setCampoInvalido('');
    setSalvando(true);
    setErro('');
    try {
      await salvarComFoto(
        foto,
        envio,
        (arquivo) => enviarImagem(Number(academia), arquivo),
        async (fotoId) => {
          const dados = treinadorParaApi(form, inicial, fotoId, atual?.fotoId);
          if (atual) {
            await acao<void>(caminhoTreinador(atual.id), 'PUT', dados);
          } else {
            const criado = await acao<{ id: number }>('/treinadores', 'POST', dados);
            aoSelecionar?.(criado.id);
          }
        }
      );
      fechar();
    } catch (e) {
      setErro(erroTreinadores(e));
      requestAnimationFrame(() => alerta.current?.focus());
    } finally {
      enviando.current = false;
      setSalvando(false);
    }
  };

  const propriedadesFormulario: React.ComponentPropsWithoutRef<'form'> = {
    onSubmit: salvar,
    noValidate: true,
  };

  return (
    <>
      <Dialog
        open
        onClose={solicitarFechamento}
        fullWidth
        maxWidth="md"
        sx={{
          '& .MuiDialog-paper': {
            m: { xs: 1, sm: 4 },
            width: { xs: 'calc(100% - 16px)', sm: '100%' },
          },
        }}
        aria-labelledby="titulo-treinador"
        slotProps={{ paper: { component: 'form', ...propriedadesFormulario } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 3 }, py: 2 }}>
          <Box sx={{ display: 'flex', color: 'primary.main' }}>
            <Iconify icon="solar:user-circle-bold-duotone" width={26} />
          </Box>
          <DialogTitle id="titulo-treinador" component="h2" variant="h5" sx={{ p: 0, flex: 1 }}>
            {atual ? 'Editar treinador' : 'Novo treinador'}
          </DialogTitle>
        </Box>
        <DialogContent dividers inert={salvando} sx={{ px: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {erro && (
              <Alert ref={alerta} tabIndex={-1} severity="error" role="alert">
                {erro}
              </Alert>
            )}
            <Stack spacing={1.5}>
              <Typography variant="subtitle1">Identificação</Typography>
              <Typography variant="body2" color="text.secondary">
                {aoSelecionar
                  ? 'O treinador ficará ativo e será selecionado nesta aula.'
                  : 'Nome e e-mail são obrigatórios.'}
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <TextField
                  required
                  label="Nome"
                  id="treinador-nome"
                  sx={{ gridColumn: aoSelecionar ? '1 / -1' : 'auto' }}
                  error={campoInvalido === 'nome'}
                  helperText={campoInvalido === 'nome' ? erro : undefined}
                  autoComplete="name"
                  value={form.nome}
                  onChange={(e) => campo('nome', e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 160 } }}
                />
                <TextField
                  required
                  type="email"
                  autoComplete="email"
                  label="E-mail"
                  id="treinador-email"
                  error={campoInvalido === 'email'}
                  helperText={campoInvalido === 'email' ? erro : undefined}
                  value={form.email}
                  onChange={(e) => campo('email', e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 254 } }}
                />
                <CampoBR
                  tipo="telefone"
                  id="treinador-telefone"
                  error={campoInvalido === 'telefone'}
                  helperText={campoInvalido === 'telefone' ? erro : undefined}
                  label="Telefone"
                  value={form.telefone}
                  onChange={(valor) => campo('telefone', valor)}
                  autoComplete="tel"
                />
                {!aoSelecionar && (
                  <TextField
                    select
                    label="Status"
                    value={form.status}
                    onChange={(e) => {
                      const status = e.target.value;
                      if (Object.hasOwn(estadosTreinador, status))
                        setForm((p) => ({ ...p, status: status as EstadoTreinador }));
                    }}
                  >
                    {Object.entries(estadosTreinador).map(([valor, nome]) => (
                      <MenuItem key={valor} value={valor}>
                        {nome}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              </Box>
            </Stack>
            <Divider />
            <Stack spacing={2}>
              <Typography variant="subtitle1">Informações profissionais</Typography>
              <CampoEspecialidades
                erro={campoInvalido === 'especialidades' ? erro : undefined}
                value={form.especialidades}
                onChange={(nomes) => campo('especialidades', nomes)}
              />
              <FotoCadastro
                pessoa="treinador"
                fotoId={atual?.fotoId}
                fotoAnterior={atual?.foto}
                foto={foto}
                disabled={salvando}
                erro={erroFoto}
                onErro={setErroFoto}
                onChange={(arquivo) => {
                  setFoto(arquivo);
                  campo('exibirFotoNaAgenda', false);
                }}
                onCameraAtiva={setCameraAtiva}
              />
              {(foto === undefined ? !!atual?.fotoId : !!foto) && (
                <FormControlLabel
                  control={
                    <Switch
                      checked={form.exibirFotoNaAgenda}
                      onChange={(_, valor) => campo('exibirFotoNaAgenda', valor)}
                      disabled={salvando}
                    />
                  }
                  label="Mostrar esta foto na agenda dos alunos"
                />
              )}
            </Stack>
            <Accordion
              expanded={complementares}
              onChange={(_, aberto) => setComplementares(aberto)}
              disableGutters
            >
              <AccordionSummary
                expandIcon={<Iconify icon="solar:alt-arrow-down-linear" />}
                aria-controls="dados-complementares"
                id="titulo-complementares"
              >
                <Typography variant="subtitle1">Dados complementares</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr)',
                        sm: 'repeat(2, minmax(0, 1fr))',
                      },
                      gap: 2,
                    }}
                  >
                    <CampoBR
                      tipo="cpf"
                      id="treinador-cpf"
                      error={campoInvalido === 'cpf'}
                      label="CPF (opcional)"
                      value={form.cpf}
                      onChange={(valor) => campo('cpf', valor)}
                      helperText={
                        campoInvalido === 'cpf'
                          ? erro
                          : form.cpf.replace(/\D/g, '').length === 11 && !cpfValido(form.cpf)
                            ? 'Confira os dígitos do CPF.'
                            : undefined
                      }
                    />
                    <CampoData
                      label="Nascimento"
                      disableFuture
                      onInvalido={setNascimentoInvalido}
                      id="treinador-dataNascimento"
                      error={campoInvalido === 'dataNascimento'}
                      helperText={campoInvalido === 'dataNascimento' ? erro : undefined}
                      value={form.dataNascimento}
                      onChange={(valor) => campo('dataNascimento', valor)}
                    />
                  </Box>
                  <TextField
                    multiline
                    minRows={2}
                    label="Certificações"
                    id="treinador-certificacoes"
                    error={campoInvalido === 'certificacoes'}
                    helperText={
                      campoInvalido === 'certificacoes' ? erro : 'Uma certificação por linha.'
                    }
                    value={form.certificacoes}
                    onChange={(e) => campo('certificacoes', e.target.value)}
                    slotProps={{ htmlInput: { maxLength: 8000 } }}
                  />
                  <TextField
                    multiline
                    minRows={2}
                    label="Biografia"
                    id="treinador-biografia"
                    error={campoInvalido === 'biografia'}
                    helperText={campoInvalido === 'biografia' ? erro : undefined}
                    value={form.biografia}
                    onChange={(e) => campo('biografia', e.target.value)}
                    slotProps={{ htmlInput: { maxLength: 4000 } }}
                  />
                </Stack>
              </AccordionDetails>
            </Accordion>
            <Accordion
              expanded={enderecoAberto}
              onChange={(_, aberto) => setEnderecoAberto(aberto)}
              disableGutters
            >
              <AccordionSummary
                expandIcon={<Iconify icon="solar:alt-arrow-down-linear" />}
                aria-controls="endereco-treinador"
                id="titulo-endereco"
              >
                <Typography variant="subtitle1">Endereço opcional</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <CamposDeEndereco
                  value={form.endereco}
                  disabled={salvando}
                  inputRef={(nome, elemento) => {
                    if (nome === 'cep') cepRef.current = elemento;
                  }}
                  erros={campoInvalido === 'cep' ? { cep: erro } : undefined}
                  onChange={(endereco) => {
                    setForm((p) => ({ ...p, endereco }));
                    if (campoInvalido === 'cep' && endereco.cep !== form.endereco.cep) {
                      setCampoInvalido('');
                      setErro('');
                    }
                  }}
                />
              </AccordionDetails>
            </Accordion>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
          <Button onClick={solicitarFechamento} disabled={salvando}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={salvando || nascimentoInvalido || cameraAtiva || !!erroFoto}
          >
            {salvando ? 'Salvando...' : aoSelecionar ? 'Salvar e selecionar' : 'Salvar'}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={confirmarSaida}
        onClose={() => setConfirmarSaida(false)}
        aria-labelledby="descartar-treinador"
      >
        <DialogTitle id="descartar-treinador">Descartar alterações?</DialogTitle>
        <DialogContent>Os dados ainda não salvos serão perdidos.</DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirmarSaida(false)}>
            Continuar editando
          </Button>
          <Button variant="contained" color="error" onClick={fechar}>
            Descartar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
