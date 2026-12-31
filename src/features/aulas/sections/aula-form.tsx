'use client';

import { useId, useRef, useMemo, useState } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  ToggleButton,
  DialogContent,
  DialogActions,
  FormControlLabel,
  ToggleButtonGroup,
} from '@mui/material';

import { horarioLocal, instanteDaAcademia } from 'src/lib/horarios';
import { podeGerirTreinadores } from 'src/features/treinadores/treinadores-regras';
import { FormularioTreinador } from 'src/features/treinadores/formulario-treinador';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { useAcoesAulas } from '../hooks';
import { LocalAula } from './local-aula';
import { AulaHorario } from './aula-horarios';
import { mensagemAulas } from '../aulas-erros';
import { SeletorPessoaAula } from './seletor-pessoa-aula';
import {
  tiposAula,
  type Aula,
  payloadAula,
  type FormAula,
  chaveDaReserva,
  errosCadastroAula,
} from '../aulas-dados';

type Props = { open: boolean; onClose: VoidFunction; aula: Aula | null; fuso: string };

function instanteEmMs(valor: string, fuso: string): number | null {
  try {
    return Date.parse(instanteDaAcademia(valor, fuso));
  } catch {
    return null;
  }
}

function descreverDuracao(minutos: number) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return [horas ? `${horas} h` : '', resto ? `${resto} min` : ''].filter(Boolean).join(', ');
}

function nomeDoFuso(fuso: string) {
  return (
    new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, timeZoneName: 'longGeneric' })
      .formatToParts()
      .find((parte) => parte.type === 'timeZoneName')?.value ?? fuso
  );
}

export function AulaForm(props: Props) {
  if (!props.open || !props.fuso) return null;
  return <FormularioAula key={props.aula?.id ?? 'nova'} {...props} />;
}

function SemTreinador({ cadastrar }: { cadastrar?: VoidFunction }) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      sx={{
        alignItems: { sm: 'center' },
        p: 1.5,
        borderRadius: 1.5,
        bgcolor: 'background.neutral',
      }}
    >
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flex: 1 }} role="status">
        <Iconify icon="solar:user-circle-bold-duotone" width={30} sx={{ color: 'primary.main' }} />
        <div>
          <Typography variant="subtitle2">Nenhum treinador ativo</Typography>
          <Typography variant="body2" color="text.secondary">
            {cadastrar
              ? 'Os dados da aula serão mantidos.'
              : 'Peça ao administrador para cadastrar ou ativar um treinador.'}
          </Typography>
        </div>
      </Stack>
      {cadastrar && (
        <Button
          type="button"
          variant="soft"
          color="primary"
          aria-haspopup="dialog"
          startIcon={<Iconify icon="mingcute:add-line" />}
          onClick={cadastrar}
        >
          Cadastrar treinador
        </Button>
      )}
    </Stack>
  );
}

function FormularioAula({ aula, fuso, onClose }: Props) {
  const tituloId = useId();
  const { selection } = useAuthContext();
  const [cadastrando, setCadastrando] = useState(false);
  const podeCadastrar = !aula && podeGerirTreinadores(selection?.role);
  const cadastroAberto = cadastrando && podeCadastrar;
  const enviando = useRef(false);
  const tentativa = useRef<{ alvo: string; chave: string } | null>(null);
  const [serie, setSerie] = useState(false);
  const [quantidade, setQuantidade] = useState(2);
  const [form, setForm] = useState<FormAula>(() => ({
    nome: aula?.nome ?? '',
    tipo: aula?.tipo ?? 'yoga',
    status: aula?.status === 'confirmed' ? 'confirmed' : 'scheduled',
    treinadorId: aula?.treinadorId ?? 0,
    inicio: horarioLocal(aula?.inicio ?? new Date(Date.now() + 3600000), fuso),
    fim: horarioLocal(aula?.fim ?? new Date(Date.now() + 7200000), fuso),
    capacidade: aula?.capacidade ?? 4,
    local: aula?.local ?? '',
  }));
  const acoes = useAcoesAulas();
  const [erro, setErro] = useState('');
  const [validarCampos, setValidarCampos] = useState(false);
  const erros = errosCadastroAula(form);
  const [salvando, setSalvando] = useState(false);
  const alterar = <K extends keyof FormAula>(campo: K, valor: FormAula[K]) =>
    setForm((anterior) => ({ ...anterior, [campo]: valor }));

  const horario = useMemo(() => {
    const inicio = instanteEmMs(form.inicio, fuso);
    const fim = instanteEmMs(form.fim, fuso);
    const minutos = inicio !== null && fim !== null ? (fim - inicio) / 60000 : null;
    const erroInicio = inicio === null ? 'Informe uma data e hora válidas.' : undefined;
    const erroFim =
      fim === null
        ? 'Informe uma data e hora válidas.'
        : minutos !== null && minutos <= 0
          ? 'O término deve ser posterior ao início.'
          : undefined;
    return { minutos, erroInicio, erroFim };
  }, [form.inicio, form.fim, fuso]);

  const salvar = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (enviando.current || horario.erroInicio || horario.erroFim) return;
    setErro('');
    setValidarCampos(true);
    const invalido = Object.entries(erros).find(([, mensagem]) => mensagem);
    if (invalido) {
      const campo = event.currentTarget.elements.namedItem(invalido[0]);
      if (campo instanceof HTMLInputElement) requestAnimationFrame(() => campo.focus());
      return;
    }
    enviando.current = true;
    setSalvando(true);
    try {
      const body = payloadAula(form, fuso, instanteDaAcademia);
      if (aula) await acoes.editar(aula.id, body);
      else if (serie) {
        if (!Number.isSafeInteger(quantidade) || quantidade < 2 || quantidade > 52)
          throw new Error('Informe de 2 a 52 aulas.');
        tentativa.current = chaveDaReserva(
          tentativa.current,
          JSON.stringify([body, quantidade]),
          () => crypto.randomUUID()
        );
        await acoes.criarSerie({ aula: body, quantidade }, tentativa.current.chave);
        tentativa.current = null;
      } else await acoes.criar(body);
      await acoes.atualizar();
      onClose();
    } catch (e) {
      setErro(mensagemAulas(e));
      await acoes.atualizar();
    } finally {
      enviando.current = false;
      setSalvando(false);
    }
  };

  const dialogoAula = (
    <Dialog
      open={!cadastroAberto}
      keepMounted
      onClose={salvando ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby={tituloId}
      slotProps={{
        paper: { sx: { width: 'calc(100% - 32px)', maxHeight: 'calc(100% - 32px)', m: 2 } },
      }}
    >
      <Box
        component="form"
        noValidate
        onSubmit={salvar}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: { xs: 2, sm: 3 },
            py: { xs: 1.25, sm: 2 },
          }}
        >
          <Box
            sx={{
              display: 'grid',
              placeItems: 'center',
              width: 44,
              height: 44,
              borderRadius: 1.5,
              bgcolor: 'primary.lighter',
              color: 'primary.main',
            }}
          >
            <Iconify icon="solar:clock-circle-bold-duotone" width={26} />
          </Box>
          <DialogTitle id={tituloId} component="h2" variant="h5" sx={{ flexGrow: 1, p: 0 }}>
            {aula ? 'Editar Aula' : 'Nova Aula'}
          </DialogTitle>
          <IconButton aria-label="Fechar" onClick={onClose} disabled={salvando}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </Box>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 3 } }}>
          <Stack spacing={{ xs: 1.5, sm: 2.5 }} sx={{ pt: 1 }}>
            {erro && <Alert severity="error">{erro}</Alert>}
            <Box
              sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '3fr 2fr' }, gap: 2 }}
            >
              <TextField
                label="Nome"
                required
                name="nome"
                error={validarCampos && !!erros.nome}
                helperText={validarCampos && erros.nome}
                value={form.nome}
                onChange={(e) => alterar('nome', e.target.value)}
                slotProps={{ htmlInput: { maxLength: 160 } }}
              />
              <TextField
                select
                id={tituloId + '-tipo'}
                label="Tipo de Aula"
                required
                value={form.tipo}
                onChange={(e) =>
                  alterar(
                    'tipo',
                    tiposAula.find((t) => t.value === e.target.value)?.value ?? 'outro'
                  )
                }
              >
                {tiposAula.map((tipo) => (
                  <MenuItem key={tipo.value} value={tipo.value}>
                    {tipo.label}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
            <SeletorPessoaAula
              recurso="treinadores"
              label="Treinador"
              id={form.treinadorId || null}
              onChange={(p) => alterar('treinadorId', p?.id ?? 0)}
              estadoVazio={
                !aula && (
                  <SemTreinador
                    cadastrar={podeCadastrar ? () => setCadastrando(true) : undefined}
                  />
                )
              }
            />
            <Stack spacing={{ xs: 1, sm: 1.5 }}>
              <Typography variant="subtitle2">Horário</Typography>
              <Box
                sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}
              >
                <AulaHorario
                  label="Início"
                  value={form.inicio}
                  onChange={(v) => alterar('inicio', v)}
                  error={horario.erroInicio}
                />
                <AulaHorario
                  label="Término"
                  value={form.fim}
                  onChange={(v) => alterar('fim', v)}
                  error={horario.erroFim}
                />
              </Box>
              <Typography variant="caption" color="text.secondary" aria-live="polite">
                {horario.minutos !== null && horario.minutos > 0
                  ? `Duração: ${descreverDuracao(horario.minutos)} · `
                  : ''}
                Fuso da academia: {nomeDoFuso(fuso)}
              </Typography>
            </Stack>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '3fr 2fr' },
                gap: { xs: 1, sm: 2 },
              }}
            >
              <LocalAula
                value={form.local}
                onChange={(nome) => alterar('local', nome)}
                mensagem={validarCampos ? erros.local : undefined}
              />
              <TextField
                label="Capacidade"
                required
                name="capacidade"
                error={validarCampos && !!erros.capacidade}
                helperText={validarCampos && erros.capacidade}
                type="number"
                value={form.capacidade || ''}
                onChange={(e) => alterar('capacidade', Number(e.target.value))}
                slotProps={{ htmlInput: { min: 1, step: 1 } }}
              />
            </Box>
            {!aula && (
              <Stack spacing={1}>
                <FormControlLabel
                  control={
                    <Checkbox checked={serie} onChange={(e) => setSerie(e.target.checked)} />
                  }
                  label="Repetir semanalmente"
                />
                {serie && (
                  <TextField
                    label="Quantidade de aulas"
                    type="number"
                    value={quantidade}
                    onChange={(e) => setQuantidade(Number(e.target.value))}
                    slotProps={{ htmlInput: { min: 2, max: 52, step: 1 } }}
                    helperText="Inclui a primeira aula. Os horários seguem o fuso da academia."
                  />
                )}
              </Stack>
            )}
            <Stack spacing={1}>
              <Typography variant="subtitle2" id={tituloId + '-status'}>
                Status
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={form.status}
                aria-labelledby={tituloId + '-status'}
                sx={{
                  width: '100%',
                  '& .MuiToggleButton-root': {
                    flex: 1,
                    minWidth: 0,
                    px: { xs: 0.5, sm: 2 },
                    '&.Mui-selected, &.Mui-selected:hover': {
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                    },
                  },
                }}
                onChange={(_, valor: FormAula['status'] | null) => {
                  if (valor) alterar('status', valor);
                }}
              >
                <ToggleButton value="scheduled">
                  <Iconify
                    icon="solar:clock-circle-bold-duotone"
                    sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' } }}
                  />
                  Agendada
                </ToggleButton>
                <ToggleButton value="confirmed">
                  <Iconify
                    icon="solar:check-circle-bold-duotone"
                    sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' } }}
                  />
                  Confirmada
                </ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 }, flexShrink: 0 }}>
          <Button variant="outlined" color="inherit" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            loading={salvando}
            startIcon={<Iconify icon={aula ? 'solar:pen-2-linear' : 'mingcute:add-line'} />}
            disabled={
              !!horario.erroInicio ||
              !!horario.erroFim ||
              !form.treinadorId ||
              (!aula &&
                serie &&
                (!Number.isSafeInteger(quantidade) || quantidade < 2 || quantidade > 52))
            }
          >
            {aula ? 'Salvar' : 'Criar'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );

  return (
    <>
      {dialogoAula}
      {cadastroAberto && (
        <FormularioTreinador
          fechar={() => setCadastrando(false)}
          aoSelecionar={(id) => {
            alterar('treinadorId', id);
            void acoes.atualizarTreinadores();
          }}
        />
      )}
    </>
  );
}
