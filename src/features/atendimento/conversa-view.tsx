'use client';

import { useRef, useState, useEffect, useLayoutEffect } from 'react';

import {
  Box,
  Chip,
  Stack,
  Alert,
  Button,
  Divider,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { request, ApiError, type Api, errorMessage } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';
import { formatarTelefone } from 'src/components/campos-br/formatacao';

import { useAssistente } from '../inteligencia/dados';
import { useConversa, useRespostas, caminhoWhatsApp } from './dados';
import {
  dataHora,
  bloqueios,
  type Acao,
  pedidoAcao,
  type Envio,
  inserirTexto,
  podeResponder,
  prepararEnvio,
  sugestaoAtual,
  ultimaEntrada,
  acessoRevogado,
  acoesPermitidas,
  ajustarHistorico,
  podeGerarSugestao,
  mensagensOrdenadas,
  transferenciaValida,
  type PosicaoHistorico,
  type ExpectativaConversa,
} from './regras';

export type Edicao = {
  texto: string;
  envio: Envio | null;
  aviso: string;
  ocupado: boolean;
  falhou?: boolean;
};
const nomesAcao: Record<Acao, string> = {
  assumir: 'Assumir',
  transferir: 'Transferir',
  enfileirar: 'Devolver à fila',
  encerrar: 'Encerrar',
  reabrir: 'Reabrir',
};
const iconesAcao: Record<Acao, string> = {
  assumir: 'solar:check-circle-bold',
  transferir: 'solar:users-group-rounded-linear',
  enfileirar: 'solar:archive-down-linear',
  encerrar: 'solar:archive-bold',
  reabrir: 'solar:restart-bold',
};
const estados: Record<Api['MensagemAtendimentoWhatsApp']['estado'], string> = {
  recebida: 'Recebida',
  reservada: 'Reservada',
  incerta: 'Envio incerto',
  enviada: 'Enviada',
  entregue: 'Entregue',
  lida: 'Lida',
  falha: 'Falha no envio',
};

export function ConversaView({
  escopo,
  abertura,
  sugestoesGeradas,
  academia,
  id,
  usuario,
  papel,
  equipe,
  disponivel,
  fuso,
  edicao,
  editar,
  voltar,
  atualizar,
  revogar,
}: {
  escopo: string;
  abertura: string;
  sugestoesGeradas: React.RefObject<Map<number, number>>;
  academia: number;
  id: number;
  usuario: number;
  papel: string;
  equipe: Api['AtendenteWhatsApp'][];
  disponivel: boolean;
  fuso: string;
  edicao: Edicao;
  editar: (fn: (e: Edicao) => Edicao) => void;
  voltar: () => void;
  atualizar: () => void;
  revogar: () => void;
}) {
  const dados = useConversa(escopo + ':abertura:' + abertura, academia, id);
  const assistente = useAssistente();
  const respostas = useRespostas(escopo, academia, true);
  const [erro, setErro] = useState('');
  const [acaoOcupada, setAcaoOcupada] = useState(false);
  const [checandoAcesso, setChecandoAcesso] = useState(false);
  const [transferencia, setTransferencia] = useState('');
  const [transferir, setTransferir] = useState<ExpectativaConversa | null>(null);
  const [resposta, setResposta] = useState('');
  const [gerando, setGerando] = useState(false);
  const [previa, setPrevia] = useState<{
    origem: number;
    responsavel: number | null;
    texto: string;
    invalida?: boolean;
  } | null>(null);
  const montado = useRef(false);
  const trava = useRef(false);
  const geracao = useRef(false);
  const historico = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const posicao = useRef<PosicaoHistorico | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  const revogado = acessoRevogado(dados.error instanceof ApiError ? dados.error.status : undefined);
  const conversa = revogado ? undefined : dados.data?.[0]?.conversa;
  const conversaId = conversa?.id;
  useEffect(() => {
    if (conversaId && !checandoAcesso) titulo.current?.focus({ preventScroll: true });
  }, [conversaId, checandoAcesso]);
  useEffect(() => {
    if (revogado) revogar();
  }, [revogado, revogar]);
  const mensagens = mensagensOrdenadas((dados.data ?? []).map((p) => p.mensagens.items));
  const primeiraMensagem = mensagens[0]?.id;
  const ultimaMensagem = mensagens.at(-1)?.id;
  useLayoutEffect(() => {
    const elemento = historico.current;
    if (!elemento || primeiraMensagem === undefined || ultimaMensagem === undefined) return;
    const destino = ajustarHistorico(posicao.current, {
      altura: elemento.scrollHeight,
      primeiro: primeiraMensagem,
      ultimo: ultimaMensagem,
    });
    if (destino !== null) elemento.scrollTop = destino;
    posicao.current = {
      altura: elemento.scrollHeight,
      topo: elemento.scrollTop,
      pertoDoFim: elemento.scrollHeight - elemento.clientHeight - elemento.scrollTop < 48,
      primeiro: primeiraMensagem,
      ultimo: ultimaMensagem,
    };
  }, [primeiraMensagem, ultimaMensagem]);
  const total = dados.data?.[0]?.mensagens.total ?? 0;
  const base = caminhoWhatsApp(academia, '/conversas/' + id);
  const podeEnviar = !!conversa && podeResponder(conversa, usuario, papel, disponivel);
  const acoes = conversa ? acoesPermitidas(conversa, usuario, papel, disponivel) : [];
  const principal = acoes.find((a) => a === 'assumir' || a === 'reabrir');
  const outras = acoes.filter((a) => a !== principal);
  const mostrarTransferencia =
    !!conversa && transferenciaValida(conversa, transferir, usuario, papel, disponivel);
  const origem = ultimaEntrada(mensagens);
  const mostrarPrevia = !!(
    previa &&
    !previa.invalida &&
    podeEnviar &&
    conversa &&
    sugestaoAtual(conversa, mensagens, previa.origem, previa.responsavel)
  );
  useEffect(() => {
    if (transferir && !mostrarTransferencia) setTransferir(null);
  }, [transferir, mostrarTransferencia]);
  useEffect(() => {
    if (previa && !mostrarPrevia && !previa.invalida && conversa)
      setPrevia({ ...previa, invalida: true });
  }, [previa, mostrarPrevia, conversa]);

  async function conferirAcesso() {
    if (!montado.current) return;
    setChecandoAcesso(true);
    try {
      await request<Api['DetalheConversaWhatsApp']>(base + '?page=0&pageSize=30');
      if (montado.current) await dados.mutate();
    } catch (e) {
      if (e instanceof ApiError && acessoRevogado(e.status)) {
        revogar();
        return;
      }
      if (montado.current)
        setErro('Não foi possível confirmar o acesso. Tente atualizar a conversa.');
    } finally {
      if (montado.current) setChecandoAcesso(false);
    }
  }

  async function agir(acao: Acao) {
    if (!conversa || trava.current || (acao === 'transferir' && !mostrarTransferencia)) return;
    trava.current = true;
    setAcaoOcupada(true);
    setErro('');
    try {
      const atualizada = await request<Api['ConversaAtendimentoWhatsApp']>(base + '/acao', {
        method: 'POST',
        body: pedidoAcao(conversa, acao, Number(transferencia)),
      });
      if (montado.current) {
        setTransferir(null);
        setTransferencia('');
      }
      atualizar();
      if (papel === 'TRAINER' && atualizada.responsavelId !== usuario) {
        revogar();
        return;
      }
      await dados.mutate();
    } catch (e) {
      if (montado.current)
        setErro(
          e instanceof ApiError && e.status === 409
            ? 'A conversa ou seu responsável mudou. Confira os dados atualizados antes de agir.'
            : errorMessage(e)
        );
      if (e instanceof ApiError && e.status === 409) {
        void dados.mutate();
        atualizar();
      }
      if (e instanceof ApiError && acessoRevogado(e.status)) void conferirAcesso();
    } finally {
      trava.current = false;
      if (montado.current) setAcaoOcupada(false);
    }
  }
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!podeEnviar || edicao.ocupado || trava.current) return;
    let envio: Envio;
    try {
      envio = prepararEnvio(edicao.texto, edicao.envio, () => crypto.randomUUID());
    } catch (causa) {
      setErro(errorMessage(causa));
      return;
    }
    trava.current = true;
    editar((v) => ({ ...v, envio, ocupado: true, aviso: '' }));
    setErro('');
    try {
      const resultado = await request<Api['MensagemWhatsApp']>(base + '/mensagens', {
        method: 'POST',
        body: { texto: envio.texto },
        idempotencyKey: envio.chave,
      });
      const confirmado = ['enviada', 'entregue', 'lida'].includes(resultado.estado);
      editar((v) => ({
        ...v,
        texto: confirmado ? '' : v.texto,
        envio: confirmado ? null : envio,
        ocupado: false,
        falhou: resultado.estado === 'falha',
        aviso: confirmado
          ? 'Mensagem enviada.'
          : resultado.estado === 'falha'
            ? 'O envio falhou. Confira o histórico antes de preparar outro envio.'
            : 'O envio pode ter ocorrido. Confira o histórico e o WhatsApp antes de tentar novamente.',
      }));
      atualizar();
      if (montado.current) void dados.mutate();
    } catch (causa) {
      if (causa instanceof ApiError && acessoRevogado(causa.status)) {
        editar((v) => ({ ...v, ocupado: false, aviso: errorMessage(causa) }));
        void conferirAcesso();
        return;
      }
      editar((v) => ({
        ...v,
        ocupado: false,
        aviso:
          causa instanceof ApiError && causa.status === 0
            ? 'A conexão falhou. O envio pode ter ocorrido. Confira o histórico e o WhatsApp antes de repetir. A mesma chave será usada para este texto.'
            : errorMessage(causa),
      }));
      if (causa instanceof ApiError && causa.status === 409 && montado.current) {
        void dados.mutate();
        atualizar();
      }
    } finally {
      trava.current = false;
    }
  }
  async function gerar() {
    if (
      !conversa ||
      !podeGerarSugestao(podeEnviar, origem, geracao.current, !!previa) ||
      origem === null
    )
      return;
    geracao.current = true;
    sugestoesGeradas.current.set(id, origem);
    const responsavel = conversa.responsavelId;
    const fonte = origem;
    setGerando(true);
    setErro('');
    try {
      const r = await request<Api['SugestaoRespostaWhatsApp']>(base + '/ia/resposta', {
        method: 'POST',
      });
      const atual = await request<Api['DetalheConversaWhatsApp']>(base + '?page=0&pageSize=30');
      if (!montado.current) return;
      if (
        r.mensagemId !== fonte ||
        !sugestaoAtual(atual.conversa, atual.mensagens.items, fonte, responsavel, id)
      ) {
        setErro('A conversa mudou. Gere uma nova sugestão se ainda for necessário.');
        return;
      }
      setPrevia({ origem: fonte, responsavel, texto: r.rascunho });
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 404)) void conferirAcesso();
      if (montado.current)
        setErro(
          e instanceof ApiError && e.status === 429
            ? 'Cota de sugestões atingida. Você pode continuar escrevendo e enviando manualmente.'
            : e instanceof ApiError && [403, 502, 503].includes(e.status)
              ? 'A sugestão por IA está indisponível para este atendimento. O envio manual continua disponível.'
              : errorMessage(e)
        );
    } finally {
      geracao.current = false;
      if (montado.current) {
        setGerando(false);
        void assistente.mutate();
      }
    }
  }
  const podeAntecipar = !!(
    assistente.data?.respostasLiberadas &&
    assistente.data.aoAbrir &&
    assistente.data.cotaRestante &&
    !assistente.error &&
    !assistente.isValidating &&
    !dados.error &&
    !checandoAcesso &&
    conversa?.responsavelId === usuario &&
    podeEnviar &&
    !edicao.ocupado &&
    !edicao.texto &&
    !gerando &&
    !previa &&
    ultimaMensagem === origem &&
    mensagens.at(-1)?.tipo === 'texto'
  );
  useEffect(() => {
    if (podeAntecipar && origem !== null && sugestoesGeradas.current.get(id) !== origem) {
      void gerar();
    }
  });
  if (checandoAcesso)
    return <Typography sx={{ p: 2 }}>Confirmando acesso à conversa...</Typography>;
  if (revogado)
    return (
      <Stack sx={{ p: 2 }} spacing={1}>
        <Alert severity="warning">Seu acesso à conversa mudou.</Alert>
        <Button onClick={voltar}>Voltar à caixa</Button>
      </Stack>
    );
  return (
    <Stack spacing={2} sx={{ p: { xs: 2, md: 3 }, minWidth: 0 }}>
      <Button
        color="inherit"
        size="small"
        onClick={voltar}
        startIcon={<Iconify icon="solar:alt-arrow-left-linear" width={16} />}
        sx={{ alignSelf: 'flex-start' }}
      >
        Voltar à caixa
      </Button>
      {dados.isLoading && <Typography>Carregando conversa...</Typography>}
      {dados.error && (
        <Alert
          severity="error"
          action={<Button onClick={() => void dados.mutate()}>Tentar novamente</Button>}
        >
          {errorMessage(dados.error)}
        </Alert>
      )}
      {erro && <Alert severity="error">{erro}</Alert>}
      {conversa && (
        <>
          <Stack
            direction="row"
            sx={{
              justifyContent: 'space-between',
              gap: 1.5,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <Stack spacing={0.75} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="h5" ref={titulo} tabIndex={-1}>
                {conversa.alunoNome || formatarTelefone(conversa.telefone)}
              </Typography>
              <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Chip
                  size="small"
                  variant="soft"
                  color={conversa.estado === 'aberta' ? 'success' : 'default'}
                  label={conversa.estado === 'aberta' ? 'Aberta' : 'Encerrada'}
                />
                <Typography variant="body2" color="text.secondary">
                  {conversa.responsavelNome || 'Na fila'} ·{' '}
                  {conversa.provedor === 'evolution' ? 'Evolution' : 'Cloud API oficial'}
                </Typography>
              </Stack>
            </Stack>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              {principal && (
                <Button
                  color="primary"
                  variant="contained"
                  startIcon={<Iconify icon={iconesAcao[principal]} />}
                  disabled={acaoOcupada || edicao.ocupado}
                  onClick={() => void agir(principal)}
                >
                  {nomesAcao[principal]}
                </Button>
              )}
              {conversa.alunoId && (
                <Button
                  component={RouterLink}
                  startIcon={<Iconify icon="solar:user-id-bold-duotone" />}
                  href={'/acompanhamento/?alunoId=' + conversa.alunoId}
                  aria-label="Ver acompanhamento do aluno"
                >
                  Acompanhamento
                </Button>
              )}
              <MenuAcoes
                nome="Opções da conversa"
                desabilitado={acaoOcupada || edicao.ocupado}
                opcoes={outras.map((a) => ({
                  rotulo: nomesAcao[a],
                  icone: iconesAcao[a],
                  perigo: a === 'encerrar',
                  executar: () => {
                    if (a === 'transferir') {
                      setTransferencia('');
                      setTransferir({
                        id: conversa.id,
                        estado: conversa.estado,
                        responsavelId: conversa.responsavelId,
                      });
                    } else void agir(a);
                  },
                }))}
              />
            </Stack>
          </Stack>
          {mostrarTransferencia && (
            <Stack spacing={1.5} sx={{ p: 2, bgcolor: 'background.neutral', borderRadius: 1.5 }}>
              <TextField
                select
                label="Novo responsável"
                value={transferencia}
                onChange={(e) => setTransferencia(e.target.value)}
              >
                <MenuItem value="">Selecione</MenuItem>
                {equipe
                  .filter((a) => a.disponivel && a.usuarioId !== conversa.responsavelId)
                  .map((a) => (
                    <MenuItem key={a.usuarioId} value={String(a.usuarioId)}>
                      {a.nome} · {a.carga} abertas
                    </MenuItem>
                  ))}
              </TextField>
              <Stack direction="row">
                <Button
                  variant="contained"
                  color="primary"
                  disabled={!transferencia || acaoOcupada}
                  onClick={() => void agir('transferir')}
                >
                  Confirmar transferência
                </Button>
                <Button onClick={() => setTransferir(null)}>Cancelar</Button>
              </Stack>
            </Stack>
          )}
          {conversa.bloqueio && <Alert severity="warning">{bloqueios[conversa.bloqueio]}</Alert>}
          {!conversa.bloqueio && !podeEnviar && (
            <Alert severity="info">
              {conversa.estado === 'encerrada'
                ? 'Conversa encerrada. Reabra para responder.'
                : conversa.responsavelId
                  ? 'Somente o responsável pode responder.'
                  : acoes.includes('assumir')
                    ? 'Assuma a conversa para responder.'
                    : 'A conversa está na fila. Um atendente disponível pode assumi-la.'}
            </Alert>
          )}
          <Divider />
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
          >
            <Typography variant="h6">Mensagens</Typography>
            {podeEnviar && (
              <Button
                size="small"
                onClick={() => editor.current?.focus()}
                startIcon={<Iconify icon="solar:pen-2-linear" width={16} />}
              >
                Ir para resposta
              </Button>
            )}
          </Stack>
          {!mensagens.length && !dados.isLoading && !dados.error && dados.data?.length && (
            <Typography color="text.secondary">Nenhuma mensagem registrada.</Typography>
          )}
          <Stack
            ref={historico}
            spacing={1.5}
            role="region"
            aria-label="Histórico de mensagens"
            tabIndex={0}
            sx={{
              minHeight: 0,
              maxHeight: { xs: 'min(44vh, 360px)', md: 'min(52vh, 520px)' },
              overflowY: 'auto',
              overflowAnchor: 'none',
              p: 1,
              borderRadius: 1,
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
            }}
            onScroll={(e) => {
              const el = e.currentTarget;
              if (posicao.current)
                posicao.current = {
                  ...posicao.current,
                  altura: el.scrollHeight,
                  topo: el.scrollTop,
                  pertoDoFim: el.scrollHeight - el.clientHeight - el.scrollTop < 48,
                };
            }}
          >
            {mensagens.length < total && (
              <Button
                disabled={dados.isValidating}
                onClick={() => void dados.setSize((s) => s + 1)}
              >
                Carregar mensagens antigas
              </Button>
            )}
            {mensagens.map((m) => (
              <Stack
                key={m.id}
                spacing={0.5}
                sx={(theme) => ({
                  p: 1.5,
                  ...theme.applyStyles('dark', {
                    bgcolor: m.direcao === 'saida' ? 'primary.darker' : 'background.neutral',
                    color: 'text.primary',
                  }),
                  bgcolor: m.direcao === 'saida' ? 'primary.lighter' : 'background.neutral',
                  color: m.direcao === 'saida' ? 'grey.900' : 'text.primary',
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2,
                  alignSelf: m.direcao === 'saida' ? 'flex-end' : 'flex-start',
                  maxWidth: '95%',
                })}
              >
                <Typography variant="caption">
                  {m.direcao === 'entrada' ? 'Entrada' : 'Saída'} ·{' '}
                  {m.direcao === 'saida'
                    ? m.autorId === null
                      ? 'Automação'
                      : m.autorNome || 'Atendente #' + m.autorId
                    : conversa.alunoNome || 'Contato'}{' '}
                  · {dataHora(m.ocorridaEm, fuso)}
                </Typography>
                <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {m.conteudo || '[' + m.tipo + ']'}
                </Typography>
                <Typography variant="caption">{estados[m.estado]}</Typography>
              </Stack>
            ))}
          </Stack>
          {podeEnviar && (
            <Stack spacing={2} component="form" onSubmit={enviar}>
              <Divider />
              <Box
                sx={{
                  display: 'grid',
                  gap: 1,
                  gridTemplateColumns: { xs: 'minmax(0,1fr) auto', sm: 'minmax(0,1fr) auto auto' },
                  alignItems: 'center',
                  '& .MuiFormControl-root': { gridColumn: { xs: '1/-1', sm: 'auto' } },
                }}
              >
                <TextField
                  select
                  size="small"
                  label="Resposta compartilhada"
                  value={resposta}
                  disabled={edicao.ocupado}
                  onChange={(e) => setResposta(e.target.value)}
                >
                  <MenuItem value="">Selecione</MenuItem>
                  {respostas.data?.map((r) => (
                    <MenuItem key={r.id} value={String(r.id)}>
                      {r.titulo}
                    </MenuItem>
                  ))}
                </TextField>

                <Button
                  type="button"
                  variant="outlined"
                  startIcon={<Iconify icon="solar:letter-bold" width={16} />}
                  disabled={!resposta || edicao.ocupado}
                  onClick={() => {
                    const r = respostas.data?.find((x) => String(x.id) === resposta);
                    if (r)
                      editar((v) => ({
                        ...v,
                        texto: inserirTexto(v.texto, r.conteudo),
                        aviso: '',
                      }));
                    setResposta('');
                  }}
                >
                  Inserir resposta
                </Button>
                {assistente.data && !assistente.data.respostasLiberadas ? (
                  <Button
                    component={RouterLink}
                    href="/inteligencia/"
                    startIcon={<Iconify icon="solar:chat-round-dots-bold-duotone" width={18} />}
                  >
                    {papel === 'OWNER' ? 'Configurar IA' : 'Assistente de IA'}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="soft"
                    color="secondary"
                    startIcon={<Iconify icon="solar:stars-bold-duotone" width={18} />}
                    disabled={
                      !podeGerarSugestao(podeEnviar, origem, gerando, !!previa) || edicao.ocupado
                    }
                    onClick={() => void gerar()}
                  >
                    {gerando ? 'Gerando sugestão...' : 'Sugerir com IA'}
                  </Button>
                )}
              </Box>
              {respostas.error && (
                <Alert
                  severity="warning"
                  action={<Button onClick={() => void respostas.mutate()}>Tentar</Button>}
                >
                  Respostas compartilhadas indisponíveis.
                </Alert>
              )}
              {previa && (
                <Stack
                  spacing={1.75}
                  sx={{
                    p: 2,
                    border: 1,
                    borderColor: 'divider',
                    bgcolor: 'background.neutral',
                    borderRadius: 1.5,
                  }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Iconify icon="solar:stars-bold-duotone" sx={{ color: 'secondary.main' }} />
                    <Typography variant="subtitle2">Rascunho da IA para revisão</Typography>
                  </Stack>
                  {!mostrarPrevia && (
                    <Alert severity="warning">
                      A conversa mudou. Descarte este rascunho antes de gerar outro.
                    </Alert>
                  )}
                  <TextField
                    multiline
                    minRows={2}
                    label="Editar sugestão"
                    value={previa.texto}
                    disabled={!mostrarPrevia}
                    onChange={(e) => setPrevia({ ...previa, texto: e.target.value })}
                  />
                  <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                    <Button
                      type="button"
                      variant="soft"
                      color="primary"
                      disabled={!mostrarPrevia || !previa.texto.trim() || edicao.ocupado}
                      onClick={() => {
                        editar((v) => ({
                          ...v,
                          texto: inserirTexto(v.texto, previa.texto),
                          aviso: '',
                        }));
                        setPrevia(null);
                      }}
                    >
                      Inserir no editor
                    </Button>
                    <Button type="button" onClick={() => setPrevia(null)}>
                      Descartar
                    </Button>
                  </Stack>
                </Stack>
              )}
              <TextField
                inputRef={editor}
                label="Mensagem"
                multiline
                minRows={3}
                value={edicao.texto}
                disabled={edicao.ocupado}
                onChange={(e) =>
                  editar((v) => ({ ...v, texto: e.target.value, aviso: '', falhou: false }))
                }
              />
              {edicao.aviso && <Alert severity="info">{edicao.aviso}</Alert>}
              {edicao.falhou && (
                <Button
                  type="button"
                  onClick={() =>
                    editar((v) => ({
                      ...v,
                      envio: null,
                      falhou: false,
                      aviso: 'Novo envio preparado. Revise antes de enviar.',
                    }))
                  }
                >
                  Conferi o histórico e quero preparar outro envio
                </Button>
              )}
              <Button
                type="submit"
                endIcon={<Iconify icon="solar:arrow-right-linear" width={18} />}
                variant="contained"
                color="primary"
                disabled={edicao.ocupado || !edicao.texto.trim()}
                sx={{ alignSelf: { xs: 'stretch', sm: 'flex-end' } }}
              >
                {edicao.ocupado ? 'Enviando...' : 'Enviar mensagem'}
              </Button>
            </Stack>
          )}
          {!podeEnviar && previa && (
            <Stack spacing={1}>
              <Alert severity="warning">
                A conversa mudou. Este rascunho não pode ser inserido.
              </Alert>
              <Button onClick={() => setPrevia(null)}>Descartar rascunho</Button>
            </Stack>
          )}
          {!podeEnviar && edicao.aviso && <Alert severity="info">{edicao.aviso}</Alert>}
        </>
      )}
    </Stack>
  );
}
