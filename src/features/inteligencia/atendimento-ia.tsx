import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  Dialog,
  Divider,
  Tooltip,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  ToggleButton,
  DialogContent,
  DialogActions,
  LinearProgress,
  ToggleButtonGroup,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { request, ApiError, errorMessage } from 'src/lib/treinopp';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { useRecursoIA } from './dados';
import { dataHora } from '../atendimento/regras';
import { RegrasAtendimento } from './regras-atendimento';

type Acao = Api['AcaoCanalIA'];
type Dialogo =
  | { tipo: 'enviar' | 'resolver' | 'esquecer'; item: Acao }
  | { tipo: 'cancelar'; item: Api['VisitaCanalIA'] };
const nomes = {
  humano: 'Atender',
  revisar: 'Revisar',
  enviada: 'Enviada',
  resolvida: 'Resolvida',
  falha: 'Conferir envio',
};
const perguntas = {
  enviar: 'Revisar resposta',
  resolver: 'Concluir sem enviar mensagem?',
  esquecer: 'Apagar preferências deste aluno?',
  cancelar: 'Cancelar visita e liberar horário?',
};
const textos = {
  enviar: 'Aprovar e enviar',
  resolver: 'Concluir',
  esquecer: 'Apagar',
  cancelar: 'Cancelar visita',
};
const link = (id: number) => '/atendimento/?conversaId=' + id;
const pendente = (i: Acao) => !['resolvida', 'enviada'].includes(i.estado);
export function AtendimentoIA({
  assistente,
  materiais,
}: {
  assistente: Api['AssistenteIA'];
  materiais: () => void;
}) {
  const { selection } = useAuthContext();
  const admin = selection?.role === 'OWNER';
  const fuso = useEspacoAtual().data?.fuso;
  const { data, base, error, mutate } = useRecursoIA<Api['PainelCanalIA']>(
    '/whatsapp/assistentes',
    15000
  );
  const [config, configurar] = useState(false);
  const [modal, abrir] = useState<Dialogo>();
  const [texto, editar] = useState('');
  const [erro, falha] = useState('');
  const [aviso, informar] = useState('');
  const [historico, alternar] = useState(false);
  const [ocupado, processar] = useState(false);
  const trava = useRef(false);
  if (error)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void mutate()}>Tentar novamente</Button>}
      >
        Não foi possível carregar seus atendimentos.
      </Alert>
    );
  if (!data) return <LinearProgress />;
  const ativo = data.configuracao.ativo;
  const acoes = data.acoes.filter((item) => pendente(item) !== historico);
  const escolher = (d: Dialogo) => {
    editar(d.tipo === 'enviar' ? d.item.resposta : '');
    falha('');
    abrir(d);
  };
  const acao =
    modal?.tipo === 'enviar'
      ? data.acoes.find((i) => i.id === modal.item.id && i.podeEnviar)
      : undefined;
  const mudou = modal?.tipo === 'enviar' && !acao;
  async function concluir() {
    if (!modal || trava.current || mudou) return;
    trava.current = true;
    processar(true);
    falha('');
    try {
      if (modal.tipo === 'cancelar') {
        await request(base + '/visitas/' + modal.item.id, { method: 'DELETE' });
      } else {
        const body: Api['DecisaoCanalIA'] =
          modal.tipo === 'enviar' ? { acao: 'aprovar', texto: texto.trim() } : { acao: modal.tipo };
        await request(base + '/acoes/' + modal.item.id, { method: 'POST', body });
      }
      abrir(undefined);
      informar(
        {
          enviar: 'Resposta enviada.',
          resolver: 'Atendimento concluído.',
          cancelar: 'Visita cancelada.',
          esquecer: 'Preferências apagadas.',
        }[modal.tipo]
      );
    } catch (e) {
      falha(
        e instanceof ApiError && e.status === 409
          ? 'A conversa ou o horário mudou. Confira antes de continuar.'
          : e instanceof ApiError && e.status === 503
            ? 'Confira a entrega e a agenda antes de tentar de novo.'
            : errorMessage(e)
      );
    } finally {
      await mutate();
      trava.current = false;
      processar(false);
    }
  }
  return (
    <Stack spacing={2.5}>
      {aviso && (
        <Alert severity="success" onClose={() => informar('')}>
          {aviso}
        </Alert>
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 2.5,
          gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,2fr) minmax(290px,1fr)' },
          alignItems: 'start',
        }}
      >
        <Card sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 2.5 }}>
            <Typography variant="h6" component="h2">
              Minha fila
            </Typography>
            <Label color={data.pendentes ? 'warning' : 'default'}>{data.pendentes}</Label>
            <Box sx={{ flex: 1 }} />
            <ToggleButtonGroup
              exclusive
              size="small"
              value={historico ? 'historico' : 'pendentes'}
              aria-label="Filtrar atendimentos"
              onChange={(_, v) => {
                if (v) alternar(v === 'historico');
              }}
            >
              <ToggleButton value="pendentes">Pendentes</ToggleButton>
              <ToggleButton value="historico">Recentes</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <Stack divider={<Divider sx={{ borderStyle: 'dashed' }} />}>
            {acoes.map((i) => (
              <Stack spacing={1} key={i.id} sx={{ py: 2 }}>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                    {i.nome}
                  </Typography>
                  <Label
                    color={
                      i.categoria === 'sensivel' || i.estado === 'falha'
                        ? 'error'
                        : pendente(i)
                          ? 'warning'
                          : 'success'
                    }
                  >
                    {nomes[i.estado]}
                  </Label>
                  <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                    {fuso && dataHora(i.quando, fuso)}
                  </Typography>
                </Stack>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {i.titulo}
                </Typography>
                {i.memoria && (
                  <Stack direction="row" sx={{ gap: 0.5, alignItems: 'center' }}>
                    <Typography color="text.secondary" variant="caption">
                      {i.memoria}
                    </Typography>
                    <Tooltip title="Esquecer preferências">
                      <IconButton
                        size="small"
                        onClick={() => escolher({ tipo: 'esquecer', item: i })}
                        aria-label="Esquecer preferências"
                      >
                        <Iconify icon="solar:trash-bin-trash-bold" width={16} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                )}
                <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                  {i.podeEnviar && (
                    <Button
                      size="small"
                      variant="contained"
                      color="primary"
                      onClick={() => escolher({ tipo: 'enviar', item: i })}
                    >
                      Revisar
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant={!i.podeEnviar && pendente(i) ? 'soft' : 'text'}
                    color="primary"
                    component={RouterLink}
                    href={link(i.conversaId)}
                  >
                    Abrir conversa
                  </Button>
                  {i.alunoId && i.categoria === 'sensivel' && selection?.role !== 'SUPPORT' && (
                    <Button
                      size="small"
                      component={RouterLink}
                      href={paths.aluno.details(String(i.alunoId)) + '?tab=triagem'}
                    >
                      Abrir triagem
                    </Button>
                  )}
                  {pendente(i) && (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => escolher({ tipo: 'resolver', item: i })}
                    >
                      Concluir
                    </Button>
                  )}
                </Stack>
              </Stack>
            ))}
            {!acoes.length && (
              <Stack sx={{ alignItems: 'center', py: 5, textAlign: 'center', gap: 1.5 }}>
                <Box
                  sx={{ p: 1.75, lineHeight: 0, bgcolor: 'background.neutral', borderRadius: 2 }}
                >
                  <Iconify
                    width={34}
                    icon="solar:chat-round-dots-bold-duotone"
                    color="text.secondary"
                  />
                </Box>
                <Typography variant="subtitle1">
                  {historico
                    ? 'Nenhuma resposta recente'
                    : !ativo
                      ? 'Comece pelo seu atendimento'
                      : 'Tudo em dia'}
                </Typography>
                <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 300 }}>
                  {!ativo
                    ? 'Escolha o agente e o que ele pode fazer.'
                    : 'As conversas atribuídas a você aparecem aqui.'}
                </Typography>
                {!ativo && (
                  <Button onClick={() => configurar(true)} variant="contained" color="primary">
                    Definir regras
                  </Button>
                )}
              </Stack>
            )}
          </Stack>
        </Card>
        <Stack spacing={2.5}>
          <Card sx={{ p: 2.5 }}>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 2 }}>
              <Iconify icon="mingcute:whatsapp-fill" width={24} color="success.main" />
              <Typography variant="subtitle1">WhatsApp</Typography>
              <Label color={data.conectado ? 'success' : 'default'}>
                {data.conectado ? 'Conectado' : 'Desconectado'}
              </Label>
            </Stack>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 1.5 }}>
              <Typography variant="body2" color="text.secondary">
                Meu assistente
              </Typography>
              <Label color={ativo ? 'primary' : 'default'}>{ativo ? 'Ativado' : 'Desligado'}</Label>
            </Stack>
            <Stack direction="row" sx={{ gap: 3, mb: 2 }}>
              {[
                ['Conversas hoje', data.contatos],
                ['Enviadas hoje', data.enviadas],
              ].map(([titulo, qtd]) => (
                <Box key={titulo}>
                  <Typography variant="h5">{qtd}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {titulo}
                  </Typography>
                </Box>
              ))}
            </Stack>
            <Stack spacing={1}>
              {!data.conectado && admin && (
                <Button
                  component={RouterLink}
                  href="/atendimento/configuracao/"
                  variant="soft"
                  color="success"
                >
                  Conectar WhatsApp
                </Button>
              )}
              <Button
                variant="outlined"
                startIcon={<Iconify icon="solar:settings-bold-duotone" />}
                onClick={() => configurar(true)}
              >
                Meu atendimento
              </Button>
              <Button color="inherit" onClick={materiais}>
                Gerenciar biblioteca
              </Button>
            </Stack>
          </Card>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="subtitle1" sx={{ mb: 1 }}>
              Próximas visitas
            </Typography>
            {data.visitas.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                Nenhuma visita marcada.
              </Typography>
            )}
            {data.visitas.map((v) => (
              <Stack key={v.id} sx={{ gap: 0.5, py: 1, borderBottom: 1, borderColor: 'divider' }}>
                <Typography variant="subtitle2">{fuso && dataHora(v.inicio, fuso)}</Typography>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {v.local}
                </Typography>
                <Stack direction="row" sx={{ gap: 1 }}>
                  <Button size="small" component={RouterLink} href={link(v.conversaId)}>
                    Conversa
                  </Button>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => escolher({ tipo: 'cancelar', item: v })}
                  >
                    Cancelar visita
                  </Button>
                </Stack>
              </Stack>
            ))}
          </Card>
        </Stack>
      </Box>
      {config && (
        <RegrasAtendimento
          base={base}
          dados={data.configuracao}
          assistente={assistente}
          fechar={() => {
            configurar(false);
            void mutate();
          }}
          salvou={() => {
            configurar(false);
            informar('Regras salvas.');
            void mutate();
          }}
        />
      )}
      {modal && (
        <Dialog
          open
          fullWidth
          maxWidth="xs"
          onClose={(_, reason) => {
            if (!ocupado && reason !== 'backdropClick') abrir(undefined);
          }}
          aria-labelledby="decisao-assistente"
        >
          <DialogTitle id="decisao-assistente">{perguntas[modal.tipo]}</DialogTitle>
          <DialogContent>
            <Stack sx={{ pt: 1 }} spacing={2}>
              {modal.tipo === 'enviar' && (
                <>
                  <Typography variant="subtitle2">{modal.item.nome}</Typography>
                  {modal.item.confirmacao && (
                    <Alert severity="warning">
                      A aprovação altera a agenda e envia a confirmação.
                    </Alert>
                  )}
                  <TextField
                    label="Resposta"
                    multiline
                    minRows={4}
                    maxRows={10}
                    slotProps={{ input: { readOnly: modal.item.categoria === 'agenda' } }}
                    value={texto}
                    onChange={(e) => editar(e.target.value)}
                    disabled={ocupado}
                  />
                </>
              )}
              {modal.tipo === 'cancelar' && (
                <Typography color="text.secondary">Avise o visitante pela conversa.</Typography>
              )}
              {mudou && <Alert severity="warning">A ação expirou ou já foi atendida.</Alert>}
              {erro && <Alert severity="error">{erro}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button autoFocus disabled={ocupado} onClick={() => abrir(undefined)}>
              Voltar
            </Button>
            <Button
              variant="contained"
              color={modal.tipo === 'cancelar' || modal.tipo === 'esquecer' ? 'error' : 'primary'}
              onClick={() => void concluir()}
              disabled={ocupado || mudou || (modal.tipo === 'enviar' && !texto.trim())}
            >
              {textos[modal.tipo]}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Stack>
  );
}
