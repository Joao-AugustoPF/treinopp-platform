import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Dialog,
  Button,
  Switch,
  Divider,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  useMediaQuery,
  FormControlLabel,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { request, ApiError, academyPath, errorMessage } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { chaveMesa, type Mesa } from './agentes';

type Config = Api['AssistenteCanalIA'];
type Perfil = 'recepcao' | 'treino' | 'agenda' | 'acompanhamento' | 'retencao';
const papeis: { chave: Perfil; nome: string; descricao: string; icone: string }[] = [
  {
    chave: 'recepcao',
    nome: 'Recepcionista',
    descricao: 'Dúvidas, visitas e planos',
    icone: 'solar:user-speak-bold-duotone',
  },
  {
    chave: 'agenda',
    nome: 'Secretária',
    descricao: 'Horários, reservas e remarcações',
    icone: 'solar:calendar-bold-duotone',
  },
  {
    chave: 'treino',
    nome: 'Assistente de treino',
    descricao: 'Treino prescrito e vídeos',
    icone: 'solar:dumbbell-large-linear',
  },
  {
    chave: 'acompanhamento',
    nome: 'Acompanhamento',
    descricao: 'Progresso e retorno após treinar',
    icone: 'solar:chart-2-bold-duotone',
  },
  {
    chave: 'retencao',
    nome: 'Retenção',
    descricao: 'Ausências e sinais de desânimo',
    icone: 'solar:history-bold-duotone',
  },
];

export function RegrasAtendimento({
  dados,
  assistente,
  base,
  fechar,
  salvou,
}: {
  dados: Config;
  assistente: Api['AssistenteIA'];
  base: string;
  fechar: () => void;
  salvou: () => void;
}) {
  const { selection } = useAuthContext();
  const mesa = useSWR<Mesa>(chaveMesa(selection), () =>
    request<Mesa>(academyPath(selection!.academyId, '/ia/mesa'))
  );
  const [config, editar] = useState(dados);
  const [dias, alterarDias] = useState(String(config.regras.dias));
  const [erro, falha] = useState('');
  const [salvando, aguardar] = useState(false);
  const [confirmar, exibir] = useState(false);
  const trava = useRef(false);
  const mudar = (campos: Partial<Config['regras']>) =>
    editar((c) => ({ ...c, regras: { ...c.regras, ...campos } }));
  const pequeno = useMediaQuery((t) => t.breakpoints.down('sm'));
  const perfis = mesa.data?.agentes ?? [];
  const perfil = perfis.find((p) => p.id === config.agente);
  const equipe = selection?.role === 'SUPPORT';
  const automatico = papeis.some((p) => config.regras[p.chave] === 'automatico');
  const valido = /^\d{1,2}$/.test(dias) && Number(dias) >= 2 && Number(dias) <= 90;
  const fecharEdicao = () => {
    if (salvando) return;
    if (config !== dados || dias !== String(dados.regras.dias)) exibir(true);
    else fechar();
  };
  async function salvar() {
    if (trava.current) return;
    trava.current = true;
    aguardar(true);
    falha('');
    try {
      await request(base, {
        method: 'PUT',
        body: { ...config, regras: { ...config.regras, dias: Number(dias) } },
      });
      salvou();
    } catch (e) {
      falha(
        e instanceof ApiError && e.status === 409
          ? 'A configuração mudou. Volte e abra as regras novamente.'
          : errorMessage(e)
      );
    } finally {
      aguardar(false);
      trava.current = false;
    }
  }
  return (
    <>
      <Dialog
        open
        fullScreen={pequeno}
        fullWidth
        maxWidth="sm"
        onClose={fecharEdicao}
        aria-labelledby="regras-whatsapp"
      >
        <DialogTitle id="regras-whatsapp">Meu atendimento</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Stack
              direction="row"
              sx={{
                alignItems: 'center',
                justifyContent: 'space-between',
                borderRadius: 1.5,
                bgcolor: 'background.neutral',
                p: 1.5,
              }}
            >
              <Box>
                <Typography variant="subtitle2">Atender pelo WhatsApp</Typography>
                <Typography variant="body2" color="text.secondary">
                  Só conversas atribuídas a mim.
                </Typography>
              </Box>
              <Switch
                disabled={salvando}
                checked={config.ativo}
                onChange={(_, ativo) => editar({ ...config, ativo })}
                slotProps={{ input: { 'aria-label': 'Atender pelo WhatsApp' } }}
              />
            </Stack>
            <TextField
              select
              disabled={salvando || !mesa.data}
              label="Agente e fontes"
              value={perfil ? perfil.id : ''}
              onChange={(e) => editar({ ...config, agente: e.target.value })}
              helperText={
                perfil
                  ? 'Usa instruções, conhecimento próprio e fontes permitidas.'
                  : 'Planos, próximas aulas e materiais liberados.'
              }
            >
              <MenuItem value="">Padrão do atendimento</MenuItem>
              {perfis.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.perfil.nome}
                </MenuItem>
              ))}
            </TextField>
            {mesa.error && (
              <Alert severity="warning">Não foi possível carregar seus agentes.</Alert>
            )}
            <Stack divider={<Divider sx={{ borderStyle: 'dashed' }} />}>
              {papeis
                .filter((p) => !equipe || p.chave === 'recepcao' || p.chave === 'agenda')
                .map(({ chave, nome, icone, descricao }) => (
                  <Stack
                    key={chave}
                    direction={{ xs: 'column', sm: 'row' }}
                    sx={{ alignItems: { xs: 'stretch', sm: 'center' }, gap: 1, py: 1.25 }}
                  >
                    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flex: 1 }}>
                      <Iconify icon={icone} color="text.secondary" width={23} />
                      <Box>
                        <Typography variant="subtitle2" id={'agente-' + chave}>
                          {nome}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {descricao}
                        </Typography>
                      </Box>
                    </Stack>
                    <TextField
                      select
                      disabled={salvando}
                      value={config.regras[chave]}
                      size="small"
                      slotProps={{ select: { labelId: 'agente-' + chave } }}
                      onChange={(e) => mudar({ [chave]: e.target.value })}
                      sx={{ minWidth: 176 }}
                    >
                      <MenuItem value="humano">Só humano</MenuItem>
                      <MenuItem value="revisar">Com aprovação</MenuItem>
                      {chave !== 'retencao' && <MenuItem value="automatico">Automático</MenuItem>}
                    </TextField>
                  </Stack>
                ))}
            </Stack>
            {automatico && (
              <Alert severity="info">
                Automático usa respostas aprovadas e consultas. A reserva exige confirmação do
                contato.
              </Alert>
            )}
            {!equipe && (
              <TextField
                label="Dias sem atividade"
                type="number"
                value={dias}
                disabled={salvando}
                size="small"
                onChange={(e) => alterarDias(e.target.value)}
                error={!valido}
                helperText={!valido ? 'Use de 2 a 90 dias.' : undefined}
                slotProps={{ htmlInput: { min: 2, max: 90 } }}
              />
            )}
            <Stack spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    disabled={
                      salvando || (!assistente.respostasLiberadas && !config.regras.rascunhos)
                    }
                    checked={config.regras.rascunhos}
                    onChange={(_, rascunhos) => mudar({ rascunhos })}
                  />
                }
                label="Gerar rascunhos com IA para revisão"
              />
              {!assistente.respostasLiberadas && (
                <Typography variant="caption" color="text.secondary">
                  Ative as sugestões de resposta nas configurações de IA.
                </Typography>
              )}
              {!equipe && (
                <FormControlLabel
                  control={
                    <Switch
                      disabled={salvando}
                      checked={config.regras.memoria}
                      onChange={(_, memoria) => mudar({ memoria })}
                    />
                  }
                  label="Lembrar turno e retorno de alunos autorizados"
                />
              )}
              {dados.regras.memoria && !config.regras.memoria && (
                <Alert severity="warning">
                  Ao salvar, suas preferências guardadas serão apagadas.
                </Alert>
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Saúde e mudanças de treino ou contrato ficam com a equipe.
            </Typography>
            {selection?.role === 'OWNER' && (
              <Button
                component={RouterLink}
                href="/atendimento/configuracao/"
                sx={{ alignSelf: 'start' }}
                size="small"
              >
                Distribuição e canais
              </Button>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          {erro && (
            <Alert severity="error" sx={{ width: 1 }}>
              {erro}
            </Alert>
          )}
          <Button disabled={salvando} onClick={fecharEdicao}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="primary"
            disabled={salvando || !valido || (!!config.agente && !perfil) || !!mesa.error}
            onClick={() => void salvar()}
          >
            Salvar regras
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={confirmar} onClose={() => exibir(false)} aria-labelledby="descartar-regras">
        <DialogTitle id="descartar-regras">Descartar alterações?</DialogTitle>
        <DialogActions>
          <Button onClick={() => exibir(false)} autoFocus>
            Voltar
          </Button>
          <Button onClick={fechar} color="error">
            Descartar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
