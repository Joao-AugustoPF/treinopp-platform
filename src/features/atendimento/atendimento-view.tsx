'use client';

import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Chip,
  Menu,
  Card,
  Stack,
  Alert,
  Avatar,
  Button,
  Switch,
  Divider,
  MenuItem,
  Pagination,
  Typography,
  ListItemButton,
  FormControlLabel,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { DashboardContent } from 'src/layouts/dashboard';
import { request, ApiError, errorMessage } from 'src/lib/treinopp';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';

import { Iconify } from 'src/components/iconify';
import { formatarTelefone } from 'src/components/campos-br/formatacao';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { FiltrosAtendimento } from './filtros';
import { type Edicao, ConversaView } from './conversa-view';
import { useCaixa, useEquipe, caminhoWhatsApp } from './dados';
import {
  dataHora,
  edicaoAtual,
  type Filtros,
  acessoRevogado,
  temFiltroLocal,
  filtrosIniciais,
  filtrarConversas,
  conversasVisiveis,
  confirmacoesRecentes,
} from './regras';

let proximaAbertura = 0;

export function AtendimentoView({
  alunoInicial,
  conversaInicial,
}: {
  alunoInicial: string;
  conversaInicial?: string;
}) {
  const { account, selection, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const permitido =
    !!academia && !!selection && ['OWNER', 'SUPPORT', 'TRAINER'].includes(selection.role);
  return (
    <DashboardContent>
      <Stack spacing={3}>
        <Typography variant="h4">Atendimento</Typography>
        {permitido && account && selection && academia ? (
          <Caixa
            key={[account.id, academia, selection.role, alunoInicial].join(':')}
            escopo={[account.id, academia, selection.role].join(':')}
            academia={Number(academia)}
            usuario={account.id}
            papel={selection.role}
            alunoInicial={alunoInicial}
            conversaInicial={conversaInicial}
          />
        ) : (
          <Alert severity="warning">
            Selecione um vínculo de equipe para acessar o atendimento.
          </Alert>
        )}
      </Stack>
    </DashboardContent>
  );
}

function Caixa({
  escopo,
  academia,
  usuario,
  papel,
  alunoInicial,
  conversaInicial,
}: {
  escopo: string;
  academia: number;
  usuario: number;
  papel: string;
  alunoInicial: string;
  conversaInicial?: string;
}) {
  const [filtros, setFiltros] = useState(() => filtrosIniciais(alunoInicial));
  const [pagina, setPagina] = useState(0);
  const [selecionada, setSelecionada] = useState<number | null>(
    conversaInicial ? Number(conversaInicial) : null
  );
  const [abertura, setAbertura] = useState('');
  const [edicoes, setEdicoes] = useState<Record<number, Edicao>>({});
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const versaoContexto = useRef(0);
  const versaoAtual = versaoContexto.current;
  const sugestoesGeradas = useRef(new Map<number, number>());
  const revogadas = useRef(new Map<number, number>());
  const versoesEdicao = useRef(new Map<number, number>());
  const [idsRevogados, setIdsRevogados] = useState(new Set<number>());
  const espaco = useEspacoAtual();
  const caixa = useCaixa(escopo, academia, filtros, pagina);
  useEffect(() => {
    if (!caixa.data || caixa.error) return;
    const confirmadas = confirmacoesRecentes(
      revogadas.current,
      caixa.data.items,
      caixa.data.consultaIniciadaEm
    );
    if (!confirmadas.length) return;
    confirmadas.forEach((id) => revogadas.current.delete(id));
    setIdsRevogados(new Set(revogadas.current.keys()));
  }, [caixa.data, caixa.error, idsRevogados]);
  const equipe = useEquipe(escopo, academia);
  const caixaRevogada = acessoRevogado(
    caixa.error instanceof ApiError ? caixa.error.status : undefined
  );
  useEffect(() => {
    if (caixaRevogada) {
      versaoContexto.current += 1;
      setEdicoes({});
      setSelecionada(null);
    }
  }, [caixaRevogada]);
  const meu = equipe.data?.items.find((a) => a.usuarioId === usuario);
  const fuso = espaco.data?.fuso;
  const itens = caixa.data?.items ?? [];
  const filtrados =
    temFiltroLocal(filtros) && fuso ? filtrarConversas(itens, filtros, fuso) : itens;
  const total = temFiltroLocal(filtros) ? filtrados.length : (caixa.data?.total ?? 0);
  const visiveis = temFiltroLocal(filtros)
    ? filtrados.slice(pagina * 20, (pagina + 1) * 20)
    : filtrados;
  const visiveisPermitidas = conversasVisiveis(visiveis, idsRevogados);
  const versaoEdicao = selecionada ? (versoesEdicao.current.get(selecionada) ?? 0) : 0;
  function aplicar(f: Filtros) {
    if (f.aluno !== filtros.aluno) {
      versaoContexto.current += 1;
      setEdicoes({});
    }
    setFiltros(f);
    setPagina(0);
    setSelecionada(null);
  }
  function editar(id: number, versao: number, atualizador: (e: Edicao) => Edicao) {
    if (
      versaoContexto.current !== versaoAtual ||
      !edicaoAtual(revogadas.current, versoesEdicao.current, id, versao)
    )
      return;
    setEdicoes((prev) => ({
      ...prev,
      [id]: atualizador(prev[id] ?? { texto: '', envio: null, aviso: '', ocupado: false }),
    }));
  }
  function revogar(id: number, versao: number) {
    if (versaoContexto.current !== versaoAtual || (versoesEdicao.current.get(id) ?? 0) !== versao)
      return;
    versoesEdicao.current.set(id, versao + 1);
    revogadas.current.set(id, performance.now());
    setIdsRevogados(new Set(revogadas.current.keys()));
    setEdicoes((prev) => {
      const novas = { ...prev };
      delete novas[id];
      return novas;
    });
    setSelecionada((atual) => (atual === id ? null : atual));
    setErro('O acesso à conversa mudou. A caixa foi atualizada.');
    void caixa.mutate();
  }
  async function disponibilidade(valor: boolean) {
    if (ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      await request(caminhoWhatsApp(academia, '/equipe/disponibilidade'), {
        method: 'PUT',
        body: { disponivel: valor },
      });
      await equipe.mutate();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }
  function voltar() {
    const id = selecionada;
    setSelecionada(null);
    if (id) requestAnimationFrame(() => document.getElementById('conversa-' + id)?.focus());
  }
  if (caixaRevogada)
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => void caixa.mutate()}>Tentar novamente</Button>}
      >
        Seu acesso ao atendimento mudou.
      </Alert>
    );
  return (
    <Stack spacing={2}>
      <Card variant="outlined" sx={{ px: 2, py: 1 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          sx={{ gap: 1, alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
        >
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <FormControlLabel
              control={
                <Switch
                  checked={meu?.disponivel ?? false}
                  disabled={!meu || ocupado}
                  onChange={(_, v) => void disponibilidade(v)}
                />
              }
              label="Disponível para atender"
            />
            {equipe.isLoading && (
              <Typography variant="caption" color="text.secondary">
                Consultando...
              </Typography>
            )}
            {!equipe.isLoading && !meu && (
              <Typography variant="caption" color="text.secondary">
                Não foi possível consultar seu status
              </Typography>
            )}
            {ocupado && (
              <Typography variant="caption" color="text.secondary">
                Salvando...
              </Typography>
            )}
          </Stack>
          {papel === 'OWNER' && (
            <>
              <Button
                variant="outlined"
                color="inherit"
                onClick={(e) => setMenu(e.currentTarget)}
                aria-haspopup="menu"
                aria-expanded={!!menu}
                startIcon={<Iconify icon="solar:settings-bold-duotone" />}
              >
                Gerenciar atendimento
              </Button>
              <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
                <MenuItem
                  component={RouterLink}
                  href="/atendimento/configuracao/"
                  onClick={() => setMenu(null)}
                >
                  Canal e distribuição
                </MenuItem>
                <MenuItem
                  component={RouterLink}
                  href="/atendimento/automacao/"
                  onClick={() => setMenu(null)}
                >
                  Automações e consentimento
                </MenuItem>
              </Menu>
            </>
          )}
        </Stack>
      </Card>
      {erro && <Alert severity="error">{erro}</Alert>}
      {equipe.error && (
        <Alert
          severity="error"
          action={<Button onClick={() => void equipe.mutate()}>Tentar novamente</Button>}
        >
          Não foi possível carregar a equipe.
        </Alert>
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            lg:
              selecionada || visiveisPermitidas.length
                ? 'minmax(280px, 34%) minmax(0, 1fr)'
                : 'minmax(0, 1fr)',
          },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Card
          variant="outlined"
          sx={{
            minWidth: 0,
            display: { xs: selecionada ? 'none' : 'block', lg: 'block' },
          }}
        >
          <Stack spacing={1.5} sx={{ p: 2 }}>
            <Typography variant="h6">Caixa de conversas</Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={filtros.minhas}
                  onChange={(_, v) => aplicar({ ...filtros, minhas: v })}
                />
              }
              label="Minhas conversas"
            />
            <FiltrosAtendimento
              key={filtros.minhas ? 'minhas' : 'todas'}
              escopo={escopo}
              academia={academia}
              filtros={filtros}
              equipe={equipe.data?.items ?? []}
              aplicar={aplicar}
            />
            <Divider />
            {caixa.error && (
              <Alert
                severity="error"
                action={<Button onClick={() => void caixa.mutate()}>Tentar novamente</Button>}
              >
                {errorMessage(caixa.error)}
              </Alert>
            )}
            {(caixa.isLoading || !fuso) && !espaco.error && (
              <Typography>Carregando conversas...</Typography>
            )}
            {espaco.error && (
              <Alert
                severity="error"
                action={<Button onClick={() => void espaco.mutate()}>Tentar novamente</Button>}
              >
                Não foi possível carregar o fuso do espaço.
              </Alert>
            )}
            {caixa.data && fuso && !visiveisPermitidas.length && (
              <Stack spacing={1} sx={{ py: 3, alignItems: 'center', textAlign: 'center' }}>
                <Iconify icon="solar:letter-bold" width={32} sx={{ color: 'text.disabled' }} />
                <Typography variant="subtitle2">Nenhuma conversa encontrada</Typography>
                <Typography variant="body2" color="text.secondary">
                  Verifique os filtros ou aguarde novas mensagens no canal.
                </Typography>
              </Stack>
            )}
            {fuso && !!visiveisPermitidas.length && (
              <Stack component="nav" aria-label="Conversas" sx={{ mx: -2 }}>
                {visiveisPermitidas.map((c) => (
                  <ListItemButton
                    component="button"
                    key={c.id}
                    id={'conversa-' + c.id}
                    selected={selecionada === c.id}
                    aria-pressed={selecionada === c.id}
                    onClick={() => {
                      if (selecionada !== c.id) {
                        setAbertura(String(++proximaAbertura));
                        setSelecionada(c.id);
                      }
                    }}
                    sx={{ px: 2, py: 1.5, gap: 1.5, alignItems: 'flex-start', width: '100%' }}
                  >
                    <Avatar aria-hidden sx={{ bgcolor: 'primary.lighter', color: 'primary.dark' }}>
                      {(c.alunoNome || c.telefone).trim().charAt(0).toUpperCase()}
                    </Avatar>
                    <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle2" noWrap>
                        {c.alunoNome || formatarTelefone(c.telefone)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {c.resumo || 'Sem resumo'}
                      </Typography>
                      <Stack
                        direction="row"
                        sx={{ gap: 0.75, flexWrap: 'wrap', alignItems: 'center' }}
                      >
                        <Chip
                          size="small"
                          variant="outlined"
                          color={c.estado === 'aberta' ? 'success' : 'default'}
                          label={c.estado === 'aberta' ? 'Aberta' : 'Encerrada'}
                        />
                        <Typography variant="caption" color="text.secondary">
                          {c.responsavelNome || 'Na fila'}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {c.provedor === 'evolution' ? 'Evolution' : 'Cloud API oficial'} ·{' '}
                        {dataHora(c.ultimaMensagem, fuso)}
                      </Typography>
                    </Stack>
                  </ListItemButton>
                ))}
              </Stack>
            )}

            {total > 20 && (
              <Pagination
                count={Math.ceil(total / 20)}
                page={pagina + 1}
                onChange={(_, p) => setPagina(p - 1)}
                size="small"
              />
            )}
          </Stack>
        </Card>
        <Card
          variant="outlined"
          sx={{
            flex: 1,
            minWidth: 0,
            minHeight: { lg: 400 },
            display: {
              xs: selecionada ? 'block' : 'none',
              lg: selecionada || visiveisPermitidas.length ? 'block' : 'none',
            },
          }}
        >
          {selecionada && fuso ? (
            <ConversaView
              key={selecionada + ':' + abertura}
              abertura={abertura}
              sugestoesGeradas={sugestoesGeradas}
              escopo={escopo}
              academia={academia}
              id={selecionada}
              usuario={usuario}
              papel={papel}
              equipe={equipe.data?.items ?? []}
              disponivel={meu?.disponivel ?? false}
              fuso={fuso}
              edicao={edicoes[selecionada] ?? { texto: '', envio: null, aviso: '', ocupado: false }}
              editar={(fn) => editar(selecionada, versaoEdicao, fn)}
              revogar={() => revogar(selecionada, versaoEdicao)}
              voltar={voltar}
              atualizar={() => {
                void caixa.mutate();
                void equipe.mutate();
              }}
            />
          ) : (
            <Stack
              spacing={1}
              sx={{
                p: 4,
                alignItems: 'center',
                textAlign: 'center',
                justifyContent: 'center',
                minHeight: 300,
              }}
            >
              <Iconify icon="solar:letter-bold" width={40} sx={{ color: 'text.disabled' }} />
              <Typography variant="h6">Sua área de mensagens</Typography>
              <Typography variant="body2" color="text.secondary">
                Selecione uma conversa na caixa para consultar o histórico e responder.
              </Typography>
            </Stack>
          )}
        </Card>
      </Box>
    </Stack>
  );
}
