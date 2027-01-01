'use client';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import {
  Box,
  Tab,
  Tabs,
  Alert,
  Radio,
  Stack,
  Switch,
  Dialog,
  Button,
  Divider,
  TextField,
  RadioGroup,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  LinearProgress,
  FormControlLabel,
} from '@mui/material';

import { request, academyPath, errorMessage } from 'src/lib/treinopp';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { validarLimites } from './regras';

import type { Regras } from './regras';

export function useRegrasMatricula(ler = true) {
  const { selection } = useAuthContext();
  return useSWR(
    ler && selection
      ? (['matriculas-regras', selection.accountId, selection.academyId, selection.role] as const)
      : null,
    ([, , academia]) => request<Regras>(academyPath(academia, '/matriculas/regras')),
    { shouldRetryOnError: false }
  );
}

export function RegrasMatricula() {
  const { selection } = useAuthContext();
  const [aberto, abrir] = useState(false);
  const { data, error, mutate } = useRegrasMatricula(aberto);
  if (!selection || selection.role !== 'OWNER') return null;
  const fechar = () => abrir(false);
  const salvar = async (regras: Regras) => {
    const gravadas = await request<Regras>(academyPath(selection.academyId, '/matriculas/regras'), {
      method: 'PUT',
      body: regras,
    });
    await mutate(gravadas, { revalidate: false });
    toast.success('Regras da matrícula atualizadas.');
    fechar();
  };
  return (
    <>
      <Button
        variant="outlined"
        startIcon={<Iconify icon="solar:tuning-2-bold-duotone" />}
        onClick={() => abrir(true)}
      >
        Regras de matrícula
      </Button>
      {aberto &&
        (data && !error ? (
          <EditorRegras inicial={data} salvar={salvar} fechar={fechar} />
        ) : (
          <Dialog open onClose={fechar} maxWidth="sm" fullWidth>
            <DialogTitle>Regras de matrícula</DialogTitle>
            <DialogContent>
              {error ? (
                <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
                  {errorMessage(error)}
                </Alert>
              ) : (
                <LinearProgress aria-label="Carregando regras" />
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={fechar}>Fechar</Button>
            </DialogActions>
          </Dialog>
        ))}
    </>
  );
}

type ChaveBooleana = { [K in keyof Regras]-?: Regras[K] extends boolean ? K : never }[keyof Regras];

const modosDeAcesso = [
  [
    'em_dia',
    'Matrícula e mensalidades em dia',
    'Exige as parcelas emitidas e nenhuma vencida em aberto.',
  ],
  ['matricula', 'Só matrícula vigente', 'Para quem controla o pagamento fora do TreinOPP.'],
  ['vinculo', 'Vínculo ativo', 'Permite treinar sem plano, inclusive em períodos de cortesia.'],
] as const;

function EditorRegras({
  inicial,
  fechar,
  salvar,
}: {
  inicial: Regras;
  fechar: () => void;
  salvar: (r: Regras) => Promise<void>;
}) {
  const [r, editar] = useState(inicial);
  const [aba, exibir] = useState(0);
  const [erro, avisar] = useState('');
  const [ocupado, ocupar] = useState(false);
  const trava = useRef(false);
  const [limites, alterar] = useState({
    minimoDias: String(r.minimoDias),
    maximoDias: String(r.maximoDias),
    limitePausas: String(r.limitePausas),
  });
  const opcao = (k: ChaveBooleana, label: string, detalhe?: string) => (
    <FormControlLabel
      sx={{ m: 0, gap: 1, py: 0.5, justifyContent: 'space-between', width: 1 }}
      labelPlacement="start"
      disableTypography
      label={
        <Box>
          <Typography variant="subtitle2">{label}</Typography>
          {detalhe && (
            <Typography variant="caption" color="text.secondary">
              {detalhe}
            </Typography>
          )}
        </Box>
      }
      control={
        <Switch checked={r[k]} disabled={ocupado} onChange={(_, v) => editar({ ...r, [k]: v })} />
      }
    />
  );
  const numero = (k: keyof typeof limites, label: string) => (
    <TextField
      size="small"
      fullWidth
      label={label}
      disabled={ocupado}
      value={limites[k]}
      onChange={(e) => alterar({ ...limites, [k]: e.target.value.replace(/\D/g, '').slice(0, 4) })}
      slotProps={{ htmlInput: { inputMode: 'numeric' } }}
    />
  );
  const submit = async () => {
    if (trava.current) return;
    const final = {
      ...r,
      minimoDias: Number(limites.minimoDias),
      maximoDias: Number(limites.maximoDias),
      limitePausas: Number(limites.limitePausas),
    };
    const falha = validarLimites(final);
    if (falha) {
      exibir(0);
      avisar(falha);
      return;
    }
    trava.current = true;
    ocupar(true);
    avisar('');
    try {
      await salvar(final);
    } catch (e) {
      avisar(errorMessage(e));
    } finally {
      ocupar(false);
      trava.current = false;
    }
  };
  return (
    <Dialog
      open
      maxWidth="sm"
      fullWidth
      aria-labelledby="titulo-regras"
      sx={{
        '& .MuiDialog-paper': { mx: { xs: 1.5, sm: 4 }, width: { xs: 'calc(100% - 24px)', sm: 1 } },
      }}
      onClose={(_, motivo) => {
        if (!ocupado && motivo !== 'backdropClick') fechar();
      }}
    >
      <DialogTitle id="titulo-regras" sx={{ pb: 1 }}>
        Regras de matrícula
      </DialogTitle>
      <Tabs
        aria-label="Configurar regras"
        variant="scrollable"
        allowScrollButtonsMobile
        value={aba}
        onChange={(_, valor) => exibir(valor)}
        sx={{ px: 3, '& .MuiTabs-list': { gap: { xs: 2, sm: 4 } } }}
      >
        {['Pausas', 'Alterações', 'Equipe', 'App do aluno'].map((nome, i) => (
          <Tab key={nome} label={nome} id={'regra-' + i} aria-controls={'painel-regra-' + i} />
        ))}
      </Tabs>
      <DialogContent dividers sx={{ pt: 2 }}>
        <Stack
          role="tabpanel"
          id={'painel-regra-' + aba}
          aria-labelledby={'regra-' + aba}
          spacing={1.75}
          divider={<Divider sx={{ borderStyle: 'dashed' }} />}
        >
          {aba === 0 && (
            <>
              {opcao('trancar', 'Trancamento', 'Retorno manual, sem prorrogação')}
              <Stack spacing={1.5}>
                {opcao('congelar', 'Congelamento', 'Retorno automático, prazo estendido')}
                {r.congelar && (
                  <Stack
                    spacing={1.5}
                    sx={{ p: 2, bgcolor: 'background.neutral', borderRadius: 1.5 }}
                  >
                    <Stack direction="row" spacing={1.5}>
                      {numero('minimoDias', 'Mínimo de dias')}
                      {numero('maximoDias', 'Máximo de dias')}
                    </Stack>
                    {opcao('retornoAntecipado', 'Permitir retorno antecipado')}
                  </Stack>
                )}
              </Stack>
              {(r.congelar || r.trancar) && (
                <Stack spacing={1.5} sx={{ pt: 1 }}>
                  {numero('limitePausas', 'Nº de pausas por matrícula')}
                  <Typography variant="caption" color="text.secondary">
                    Use 0 para deixar o máximo de dias ou de pausas sem limite da academia.
                  </Typography>
                </Stack>
              )}
            </>
          )}
          {aba === 1 && (
            <>
              <Stack spacing={1}>
                <Typography variant="overline" color="text.secondary">
                  Transferências
                </Typography>
                {opcao('transferirAluno', 'Outro aluno', 'Na mesma academia')}
                {opcao('transferirUnidade', 'Outra unidade', 'Mesmo aluno e administrador')}
              </Stack>
              <Stack spacing={1}>
                {opcao('trocarPlano', 'Permitir troca de plano')}
                {r.trocarPlano &&
                  opcao(
                    'manterFimNaTroca',
                    'Manter data final',
                    r.manterFimNaTroca
                      ? 'Preserva a vigência atual'
                      : 'Aplica o prazo do novo plano'
                  )}
              </Stack>
            </>
          )}
          {aba === 3 && (
            <Box>
              <Typography id="regra-atividades" variant="subtitle1" sx={{ mb: 1.5 }}>
                Acesso a treinos e reservas
              </Typography>
              <RadioGroup
                aria-labelledby="regra-atividades"
                value={r.acessoAluno ?? 'em_dia'}
                sx={{ gap: 1 }}
              >
                {modosDeAcesso.map(([valor, titulo, detalhe]) => (
                  <FormControlLabel
                    key={valor}
                    value={valor}
                    disabled={ocupado}
                    onChange={() => editar({ ...r, acessoAluno: valor })}
                    control={<Radio />}
                    disableTypography
                    sx={{
                      m: 0,
                      p: 1,
                      pr: 2,
                      border: 1,
                      borderRadius: 1.5,
                      borderColor: valor === r.acessoAluno ? 'primary.main' : 'divider',
                      bgcolor: valor === r.acessoAluno ? 'action.selected' : 'transparent',
                    }}
                    label={
                      <Box>
                        <Typography variant="subtitle2">{titulo}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {detalhe}
                        </Typography>
                      </Box>
                    }
                  />
                ))}
              </RadioGroup>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                Trancamentos e congelamentos suspendem as atividades. Conta, histórico e
                mensalidades continuam disponíveis.
              </Typography>
            </Box>
          )}
          {aba === 2 && (
            <>
              {opcao(
                'recepcao',
                'Permitir alterações pela recepção',
                'Pausas, transferência entre alunos e troca de plano'
              )}
              {opcao('exigirMotivo', 'Exigir motivo')}
              {opcao(
                'exigirEmDia',
                'Exigir pagamento em dia para alterar a matrícula',
                'A reativação continua disponível'
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      {erro && <Alert severity="error">{erro}</Alert>}
      <DialogActions>
        <Button variant="outlined" disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button variant="contained" color="primary" disabled={ocupado} onClick={submit}>
          Salvar regras
        </Button>
      </DialogActions>
    </Dialog>
  );
}
