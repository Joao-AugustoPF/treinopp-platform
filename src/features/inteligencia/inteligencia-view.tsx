'use client';

import type { Api } from 'src/lib/treinopp';
import type { UserRole } from 'src/auth/session';

import dynamic from 'next/dynamic';
import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Tab,
  Card,
  Tabs,
  Chip,
  Stack,
  Alert,
  Button,
  Tooltip,
  Divider,
  Skeleton,
  TextField,
  IconButton,
  Typography,
  LinearProgress,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { DashboardContent } from 'src/layouts/dashboard';
import { request, ApiError, academyPath, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { RoleBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';

import { SalvarResposta } from './rascunho';
import { provedores, useAssistente } from './dados';
import { ConfigurarAssistente } from './configurar';
import { ConversaIA, type Turno } from './conversa';
import { FontesDoChat, AgenteDoChat } from './fontes';
import { MesaAgentes, type Delegar } from './mesa-agentes';
import { titulos, type Fonte, type Perfil } from './agentes';
import { podeEnviarComunicado } from '../notificacoes/regras';
import { EnviarComunicado } from '../notificacoes/enviar-comunicado';

const Referencias = dynamic(() => import('./biblioteca').then((m) => m.Biblioteca), {
  loading: () => <LinearProgress />,
});
const AtendimentoIA = dynamic(() => import('./atendimento-ia').then((m) => m.AtendimentoIA), {
  loading: () => <LinearProgress />,
});
const Hoje = dynamic(() => import('./hoje').then((m) => m.Hoje), {
  loading: () => <LinearProgress />,
});
const atalhos: Fonte[] = ['aulas', 'planos'];
const ideias: { titulo: string; texto: string; icone: string; fonte?: Fonte }[] = [
  {
    titulo: 'Receber um aluno',
    texto: 'Dê boas-vindas pelo WhatsApp a quem vai visitar a academia. Termine com uma pergunta.',
    icone: 'solar:user-speak-bold-duotone',
  },
  {
    titulo: 'Divulgar a agenda',
    texto: 'Anuncie as aulas por dia e horário. Convide os alunos a conferir as vagas.',
    fonte: 'aulas',
    icone: 'solar:calendar-bold-duotone',
  },
  {
    titulo: 'Comparar planos',
    texto: 'Compare os planos por duração e preço em reais.',
    fonte: 'planos',
    icone: 'solar:tag-price-bold-duotone',
  },
  {
    titulo: 'Retomar contato',
    texto: 'Ofereça ajuda, sem pressão, a um aluno que parou de treinar.',
    icone: 'solar:chat-round-dots-bold-duotone',
  },
];
const dragTipo = 'application/x-treinopp-contexto';

export function InteligenciaView() {
  const { selection } = useAuthContext();
  return (
    <RoleBasedGuard
      currentRole={selection?.role ?? ''}
      acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']}
      hasContent
    >
      <DashboardContent>
        {selection && (
          <Estudio
            key={[selection.accountId, selection.academyId, selection.role].join(':')}
            academia={selection.academyId}
            papel={selection.role}
          />
        )}
      </DashboardContent>
    </RoleBasedGuard>
  );
}

function Estudio({ academia, papel }: { academia: number; papel: UserRole }) {
  const [revisoes, mostrarRevisoes] = useState(0);
  const mesa = useRef<Delegar>(null);
  const admin = papel === 'OWNER';
  const consulta = useAssistente();
  const dados = consulta.data;
  const [aba, mostrarAba] = useState<'quadro' | 'chat' | 'hoje' | 'whatsapp' | 'biblioteca'>(
    'quadro'
  );
  const [config, setConfig] = useState(false);
  const [aviso, setAviso] = useState('');
  const [resposta, setResposta] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [rascunho, setRascunho] = useState('');
  const [pedido, setPedido] = useState('');
  const [agente, escolher] = useState<Perfil>();
  const [anexos, setAnexos] = useState<Fonte[]>([]);
  const [arrastando, setArrastando] = useState(false);
  const [sessoes, setSessoes] = useState<Turno[][]>([[]]);
  const [atual, setAtual] = useState(0);
  const turnos = sessoes[atual];
  const controle = useRef<AbortController | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  useEffect(
    () => () => {
      controle.current?.abort();
    },
    []
  );
  const modelo = dados?.conexoes.find((p) => p.provedor === dados.provedor);
  const pronto = dados?.chat && dados.provedoresDisponiveis.includes(dados.provedor);
  const ocupado = !!pedido;
  function fonte(f: Fonte, adicionar = true) {
    setAnexos((lista) => (adicionar ? [...new Set([...lista, f])] : lista.filter((x) => x !== f)));
  }
  function editar(t: string) {
    if (ocupado) return;
    setRascunho(t.slice(0, 1800));
    campo.current?.focus();
    setMensagem(t.length > 1800 ? 'O texto foi limitado aos primeiros 1.800 caracteres.' : '');
    setErro('');
  }
  function abrir(i: number) {
    if (ocupado) return;
    const lista = i === -1 ? [[], ...sessoes].slice(0, 12) : sessoes;
    if (i === -1) setSessoes(lista);
    setAtual(Math.max(0, i));
    escolher(undefined);
    setAnexos([]);
    editar('');
  }
  async function enviar() {
    const texto = rascunho.trim();
    if (!dados || controle.current || !texto || !pronto || !dados.cotaRestante) return;
    const ctrl = new AbortController();
    controle.current = ctrl;
    setPedido(texto);
    setMensagem('');
    setErro('');
    setRascunho('');
    try {
      const body: Api['EntradaChatIA'] = {
        pedido: texto,
        ...(agente ? { agente: { ...agente, fontes: anexos } } : { fontes: anexos }),
        historico: turnos.slice(-6).map((t) => ({ pedido: t.pedido, resposta: t.resposta })),
      };
      const retorno = await request<Api['RespostaChatIA']>(academyPath(academia, '/ia/chat'), {
        method: 'POST',
        body,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      const novo = {
        ...retorno,
        agente: agente?.nome,
        pedido: texto,
        modelo: provedores[dados.provedor],
      };
      setSessoes((lista) => lista.map((itens, i) => (i === atual ? [...itens, novo] : itens)));
      if (!agente) setAnexos([]);
    } catch (e) {
      setRascunho(texto);
      setErro(
        ctrl.signal.aborted
          ? 'Pedido interrompido. A chamada pode ter consumido cota.'
          : e instanceof ApiError && e.status === 400
            ? 'Confira o tamanho do pedido e retire dados pessoais, contatos ou credenciais.'
            : e instanceof ApiError && e.status === 502
              ? 'O provedor não concluiu o pedido. Verifique o modelo, a chave e o saldo antes de tentar novamente.'
              : errorMessage(e)
      );
    } finally {
      controle.current = null;
      setPedido('');
      void consulta.mutate();
      requestAnimationFrame(() => campo.current?.focus());
    }
  }
  if (consulta.error && !dados)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void consulta.mutate()}>Tentar novamente</Button>}
      >
        {errorMessage(consulta.error)}
      </Alert>
    );
  if (!dados) return <Skeleton variant="rounded" height={380} />;
  const configuracao = !pronto ? (
    <Button
      size="small"
      color="primary"
      variant="soft"
      startIcon={<Iconify icon="solar:settings-bold-duotone" />}
      disabled={ocupado}
      onClick={() => setConfig(true)}
    >
      {dados.provedoresDisponiveis.length ? 'Ativar chat' : 'Conectar IA'}
    </Button>
  ) : (
    <Tooltip title="Configurar assistente">
      <IconButton
        aria-label="Configurar assistente"
        disabled={ocupado}
        onClick={() => setConfig(true)}
      >
        <Iconify icon="solar:settings-bold-duotone" width={24} />
      </IconButton>
    </Tooltip>
  );
  return (
    <Stack spacing={{ xs: 1.5, sm: 2.5 }}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}
      >
        <Typography component="h1" variant="h4">
          Agentes de IA
        </Typography>
        {admin
          ? configuracao
          : !pronto && (
              <Typography variant="body2" color="text.secondary">
                Peça ao administrador para ativar a IA.
              </Typography>
            )}
      </Stack>
      <Tabs
        value={aba}
        aria-label="Área de inteligência artificial"
        variant="scrollable"
        allowScrollButtonsMobile
        onChange={(_, v) => {
          mostrarAba(v);
          setMensagem('');
        }}
      >
        <Tab
          id="aba-agentes"
          aria-controls="quadro-agentes"
          value="quadro"
          icon={<Iconify icon="solar:widget-linear" width={20} />}
          iconPosition="start"
          aria-label="Quadro"
          label={
            <Stack component="span" direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              {' '}
              <span>Quadro</span>
              {revisoes > 0 && (
                <Label color="warning" aria-label={revisoes + ' para revisar'}>
                  {revisoes}
                </Label>
              )}
            </Stack>
          }
        />
        <Tab
          id="aba-chat"
          aria-controls="chat-ia"
          value="chat"
          icon={<Iconify icon="solar:chat-round-dots-bold-duotone" width={20} />}
          iconPosition="start"
          label="Chat"
        />
        <Tab
          value="hoje"
          id="aba-hoje"
          aria-controls="resumo-dia"
          icon={<Iconify icon="solar:calendar-bold-duotone" width={20} />}
          iconPosition="start"
          label="Hoje"
        />
        <Tab
          value="whatsapp"
          id="aba-whatsapp"
          aria-controls="painel-whatsapp"
          icon={<Iconify icon="solar:user-speak-bold-duotone" width={20} />}
          iconPosition="start"
          label="WhatsApp"
        />
        <Tab
          value="biblioteca"
          id="aba-biblioteca"
          aria-controls="painel-biblioteca"
          icon={<Iconify icon="solar:document-text-bold-duotone" width={20} />}
          iconPosition="start"
          label="Biblioteca"
        />
      </Tabs>
      {aba === 'hoje' && (
        <Box id="resumo-dia" role="tabpanel" aria-labelledby="aba-hoje">
          <Hoje
            analisar={(texto) => {
              mostrarAba('chat');
              if (!rascunho && !ocupado) {
                abrir(turnos.length ? -1 : atual);
                editar(texto);
              } else setMensagem('Finalize o pedido atual primeiro.');
            }}
            atendimento={() => mostrarAba('whatsapp')}
          />
        </Box>
      )}
      {aba === 'whatsapp' && (
        <Box id="painel-whatsapp" role="tabpanel" aria-labelledby="aba-whatsapp">
          <AtendimentoIA materiais={() => mostrarAba('biblioteca')} assistente={dados} />
        </Box>
      )}
      {aba === 'biblioteca' && (
        <Box id="painel-biblioteca" role="tabpanel" aria-labelledby="aba-biblioteca">
          <Referencias />
        </Box>
      )}
      {mensagem && (
        <Alert severity="success" onClose={() => setMensagem('')}>
          {mensagem}
        </Alert>
      )}
      {consulta.error && (
        <Alert
          severity="warning"
          action={<Button onClick={() => void consulta.mutate()}>Atualizar</Button>}
        >
          Não foi possível atualizar a cota e a configuração.
        </Alert>
      )}
      <Box
        id="quadro-agentes"
        role="tabpanel"
        aria-labelledby="aba-agentes"
        hidden={aba !== 'quadro'}
      >
        <MesaAgentes
          ref={mesa}
          revisoes={mostrarRevisoes}
          ativo={aba === 'quadro'}
          config={dados}
          atualizar={() => void consulta.mutate()}
          aviso={podeEnviarComunicado(papel) ? setAviso : undefined}
          resposta={admin ? setResposta : undefined}
          chat={(texto) => {
            mostrarAba('chat');
            if (!rascunho && !ocupado) editar(texto);
            else setMensagem('Finalize o pedido atual primeiro.');
          }}
        />
      </Box>
      <Box
        id="chat-ia"
        role="tabpanel"
        aria-labelledby="aba-chat"
        hidden={aba !== 'chat'}
        sx={{
          display: aba === 'chat' ? 'grid' : 'none',
          gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) 290px' },
          alignItems: 'start',
          gap: 2.5,
        }}
      >
        <Card sx={{ minWidth: 0 }}>
          <Stack
            direction="row"
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              flexWrap: 'wrap',
              px: { xs: 2, sm: 3 },
              py: { xs: 1.25, sm: 2 },
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <AgenteDoChat
                perfil={agente}
                ocupado={ocupado}
                selecionar={(p) => {
                  escolher(p);
                  setAnexos(p?.fontes ?? []);
                }}
              />
              <Label color={pronto ? 'success' : 'default'}>
                {pronto ? provedores[dados.provedor] : 'Chat desativado'}
              </Label>
              {pronto && (
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                >
                  {modelo?.modelo}
                </Typography>
              )}
            </Stack>
            <Button
              size="small"
              startIcon={<Iconify icon="solar:add-circle-bold-duotone" />}
              disabled={ocupado || !turnos.length || !!rascunho}
              onClick={() => abrir(-1)}
            >
              Nova conversa
            </Button>
          </Stack>
          <Stack spacing={{ xs: 1.75, sm: 2.5 }} sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
            {!turnos.length && !ocupado ? (
              <Stack spacing={{ xs: 1.5, sm: 2.5 }} sx={{ py: { xs: 0, sm: 1 } }}>
                <Stack spacing={1} sx={{ alignItems: 'center', textAlign: 'center' }}>
                  <Box
                    sx={{
                      width: 58,
                      height: 58,
                      display: { xs: 'none', sm: 'grid' },
                      placeItems: 'center',
                      borderRadius: 2.5,
                      background: 'linear-gradient(135deg,#143b79,#2386e7)',
                      color: '#fff',
                      boxShadow: '0 7px 18px #2072cd30',
                    }}
                  >
                    <Iconify icon="solar:magic-stick-3-bold-duotone" width={36} />
                  </Box>
                  <Typography variant="h5" component="h2">
                    O que vamos preparar?
                  </Typography>
                </Stack>
                <Box
                  sx={{
                    display: 'grid',
                    gap: 1.25,
                    gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
                  }}
                >
                  {ideias.map((ideia) => (
                    <Button
                      key={ideia.titulo}
                      variant="outlined"
                      color="inherit"
                      startIcon={
                        <Iconify icon={ideia.icone} width={23} sx={{ color: 'info.main' }} />
                      }
                      sx={{
                        justifyContent: 'flex-start',
                        py: { xs: 1, sm: 1.6 },
                        px: { xs: 1, sm: 2 },
                        fontSize: { xs: 13, sm: 14 },
                        minHeight: 44,
                        '& .MuiButton-startIcon': { ml: 0, mr: { xs: 0.75, sm: 1.25 } },
                        borderColor: 'divider',
                        borderRadius: 1.5,
                        textAlign: 'left',
                      }}
                      onClick={() => {
                        editar(ideia.texto);
                        if (agente) {
                          if (ideia.fonte) fonte(ideia.fonte);
                        } else setAnexos(ideia.fonte ? [ideia.fonte] : []);
                      }}
                    >
                      {ideia.titulo}
                    </Button>
                  ))}
                </Box>
              </Stack>
            ) : (
              <ConversaIA
                key={atual}
                turnos={turnos}
                pedido={pedido}
                delegar={(texto) => {
                  mesa.current?.doChat(texto);
                  mostrarAba('quadro');
                  setMensagem('');
                }}
                usar={editar}
                gravar={admin && !ocupado ? setResposta : undefined}
                prepararAviso={!ocupado && podeEnviarComunicado(papel) ? setAviso : undefined}
                parar={() => controle.current?.abort()}
              />
            )}
            {pronto && !dados.cotaRestante && (
              <Alert severity="warning">
                A cota de hoje acabou. O limite reinicia à meia-noite UTC.
              </Alert>
            )}
            {erro && (
              <Alert severity="error" onClose={() => setErro('')}>
                {erro}
              </Alert>
            )}
            <Stack spacing={1.25}>
              <Stack
                direction="row"
                useFlexGap
                sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
              >
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'block' } }}
                >
                  Fontes
                </Typography>
                {atalhos.map((f) => (
                  <Chip
                    key={f}
                    label={titulos[f]}
                    clickable
                    draggable={!ocupado}
                    disabled={ocupado}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(dragTipo, f);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => fonte(f, !anexos.includes(f))}
                    aria-pressed={anexos.includes(f)}
                    variant={anexos.includes(f) ? 'soft' : 'outlined'}
                    color={anexos.includes(f) ? 'primary' : 'default'}
                    icon={
                      <Iconify
                        icon={
                          f === 'aulas'
                            ? 'solar:calendar-bold-duotone'
                            : 'solar:tag-price-bold-duotone'
                        }
                        width={18}
                      />
                    }
                  />
                ))}
                {!ocupado && <FontesDoChat fontes={anexos} mudar={setAnexos} pedido={rascunho} />}
              </Stack>
              <Box
                onDragOver={(e) => {
                  if (!ocupado && e.dataTransfer.types.includes(dragTipo)) {
                    e.preventDefault();
                    setArrastando(true);
                  }
                }}
                onDragLeave={() => setArrastando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastando(false);
                  const valor = atalhos.find((f) => f === e.dataTransfer.getData(dragTipo));
                  if (valor && !ocupado) {
                    fonte(valor);
                    campo.current?.focus();
                  }
                }}
                sx={{
                  border: 1,
                  borderColor: arrastando ? 'primary.main' : 'divider',
                  bgcolor: arrastando ? 'action.selected' : 'background.neutral',
                  borderRadius: 2,
                  p: 1.75,
                  '&:focus-within': { borderColor: 'primary.main' },
                }}
              >
                {anexos.length > 0 && (
                  <Stack direction="row" useFlexGap sx={{ gap: 0.75, mb: 1, flexWrap: 'wrap' }}>
                    {anexos.map((f) => (
                      <Chip
                        key={f}
                        size="small"
                        color="info"
                        variant="soft"
                        disabled={ocupado}
                        aria-label={'Remover ' + titulos[f]}
                        onClick={() => fonte(f, false)}
                        onDelete={() => fonte(f, false)}
                        label={titulos[f]}
                      />
                    ))}
                  </Stack>
                )}
                <TextField
                  variant="standard"
                  fullWidth
                  inputRef={campo}
                  value={rascunho}
                  disabled={ocupado}
                  onChange={(e) => setRascunho(e.target.value)}
                  multiline
                  minRows={2}
                  maxRows={7}
                  placeholder={turnos.length ? 'Continue a conversa…' : 'Escreva seu pedido…'}
                  slotProps={{
                    input: { disableUnderline: true },
                    htmlInput: { 'aria-label': 'Pedido ao assistente', maxLength: 1800 },
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing &&
                      !window.matchMedia('(pointer: coarse)').matches
                    ) {
                      e.preventDefault();
                      void enviar();
                    }
                  }}
                />
                <Stack
                  direction="row"
                  sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 1 }}
                >
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {rascunho.length} / 1.800
                  </Typography>
                  <Tooltip title="Enviar pedido">
                    <span>
                      <IconButton
                        aria-label="Enviar pedido"
                        disabled={ocupado || !pronto || !dados.cotaRestante || !rascunho.trim()}
                        onClick={() => void enviar()}
                        sx={{
                          bgcolor: 'primary.main',
                          color: 'common.white',
                          '&:hover': { bgcolor: 'primary.dark' },
                          '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
                        }}
                      >
                        <Iconify icon="solar:arrow-up-linear" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              </Box>
              <Box
                component="details"
                sx={{
                  typography: 'caption',
                  color: 'text.secondary',
                  '& summary': { cursor: 'pointer' },
                }}
              >
                <summary>Evite dados pessoais. O que a IA recebe?</summary>O pedido, as últimas 6
                trocas, as instruções da equipe, o perfil e o conhecimento do agente escolhido e até
                8 itens por fonte. Revise a resposta antes de usar.
              </Box>
            </Stack>
          </Stack>
        </Card>
        <Stack spacing={2.5} sx={{ minWidth: 0 }}>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="subtitle1" component="h2">
              Cota de hoje
            </Typography>
            <Typography variant="h4" sx={{ mt: 1 }}>
              {dados.cotaRestante}{' '}
              <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
                {dados.cotaRestante === 1 ? 'pedido disponível' : 'pedidos disponíveis'}
              </Typography>
            </Typography>
            <LinearProgress
              variant="determinate"
              aria-label="Cota diária consumida"
              value={Math.min(100, (dados.consumoDiario * 100) / dados.limiteDiario)}
              sx={{ my: 1.5 }}
            />
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Limite diário · {dados.limiteDiario} · {dados.consumoDiario}{' '}
              {dados.consumoDiario === 1 ? 'usado' : 'usados'}
            </Typography>
            <Divider sx={{ my: 2 }} />
            <Stack spacing={1.5}>
              {[
                [
                  'Atendimento',
                  dados.respostasLiberadas
                    ? dados.aoAbrir
                      ? 'Ao abrir'
                      : 'Sob pedido'
                    : 'Desligado',
                  '/atendimento/',
                ],
                ...(papel !== 'SUPPORT'
                  ? [['Treinos', dados.treinosHabilitados ? 'Ativo' : 'Desligado', '/treino/list/']]
                  : []),
                ...(admin
                  ? [
                      ['WhatsApp', 'Configurar', '/atendimento/configuracao/'],
                      ['Automações', 'Abrir', '/atendimento/automacao/'],
                    ]
                  : []),
              ].map(([titulo, estado, href]) => (
                <Button
                  key={titulo}
                  component={RouterLink}
                  color="inherit"
                  href={href}
                  sx={{ justifyContent: 'space-between', gap: 1, px: 0 }}
                >
                  {titulo}
                  <Label variant="soft" color={estado === 'Desligado' ? 'default' : 'info'}>
                    {estado}
                  </Label>
                </Button>
              ))}
            </Stack>
          </Card>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="subtitle1" component="h2">
              Histórico temporário
            </Typography>
            <Typography
              variant="caption"
              sx={{ display: 'block', color: 'text.secondary', mt: 0.5, mb: 1.5 }}
            >
              Até 12 conversas, apagadas ao sair da IA.
            </Typography>
            {sessoes.map((s, i) => (
              <Button
                key={i}
                disabled={ocupado || !!rascunho}
                onClick={() => abrir(i)}
                fullWidth
                variant={i === atual ? 'soft' : 'text'}
                color={i === atual ? 'primary' : 'inherit'}
                sx={{ justifyContent: 'flex-start', mb: 0.5, minWidth: 0 }}
                startIcon={<Iconify icon="solar:chat-round-line-bold-duotone" />}
              >
                <Typography variant="body2" noWrap>
                  {s[0]?.pedido || 'Nova conversa'}
                </Typography>
              </Button>
            ))}
          </Card>
        </Stack>
      </Box>
      {config && admin && (
        <ConfigurarAssistente
          atual={dados}
          academia={academia}
          fechar={() => setConfig(false)}
          salvo={(r) => {
            setConfig(false);
            setMensagem('Configuração salva.');
            void consulta.mutate(r, { revalidate: false });
          }}
        />
      )}
      {aviso && podeEnviarComunicado(papel) && (
        <EnviarComunicado
          aberto
          mensagemInicial={aviso}
          fechar={() => setAviso('')}
          aoEnviar={() => setMensagem('Comunicado enviado.')}
        />
      )}
      {resposta && admin && (
        <SalvarResposta
          texto={resposta}
          academia={academia}
          fechar={(salvou) => {
            setResposta('');
            if (salvou) setMensagem('Resposta salva no Atendimento.');
          }}
        />
      )}
    </Stack>
  );
}
