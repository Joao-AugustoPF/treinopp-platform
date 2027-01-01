import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useState, useEffect } from 'react';

import {
  Box,
  Menu,
  Stack,
  Alert,
  Button,
  Dialog,
  MenuItem,
  Typography,
  ButtonBase,
  IconButton,
  DialogTitle,
  ListItemIcon,
  DialogContent,
  DialogActions,
  useMediaQuery,
  LinearProgress,
} from '@mui/material';

import { request, ApiError, academyPath } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import {
  titulos,
  personal,
  type Mesa,
  chaveMesa,
  type Fonte,
  identidade,
  type Perfil,
  agentesBase,
  podeUsarFonte,
  descreverFalha,
  podeUsarTreinos,
} from './agentes';

const icones: Record<Fonte, string> = {
  exercicios: 'solar:running-linear',
  modelos: 'solar:layers-linear',
  equipamentos: 'solar:dumbbell-large-linear',
  especialidades: 'solar:user-speak-bold-duotone',
  frequencia: 'solar:clipboard-check-bold-duotone',
  treinos: 'solar:chart-2-bold-duotone',
  aulas: 'solar:calendar-bold-duotone',
  espacos: 'solar:map-point-bold-duotone',
  planos: 'solar:tag-price-bold-duotone',
  produtos: 'solar:widget-linear',
  biblioteca: 'solar:document-text-bold-duotone',
};

const detalhes: Record<Fonte, string> = {
  exercicios: 'Nome, nível, músculos e material',
  modelos: 'Tipo, frequência e nº de exercícios',
  equipamentos: 'Itens cadastrados e ativos',
  especialidades: 'Áreas da equipe ativa',
  frequencia: 'Total de presenças em aulas',
  treinos: 'Treinos atribuídos e concluídos',
  aulas: 'Horários e vagas',
  espacos: 'Locais das próximas aulas',
  planos: 'Preços e duração',
  produtos: 'Produtos disponíveis, preço e estoque',
  biblioteca: 'Métodos, arquivos e respostas',
};

const grupos: { titulo: string; fontes: Fonte[] }[] = [
  { titulo: 'Treinamento', fontes: ['exercicios', 'modelos', 'equipamentos', 'especialidades'] },
  { titulo: 'Últimos 30 dias', fontes: ['frequencia', 'treinos'] },
  { titulo: 'Atendimento', fontes: ['aulas', 'espacos', 'planos', 'produtos', 'biblioteca'] },
];

type Selecao = { fontes: Fonte[]; mudar: (fontes: Fonte[]) => void; pedido?: string };

export function Fontes({ fontes, mudar, pedido }: Selecao) {
  const { selection } = useAuthContext();
  const papel = selection?.role;
  const [ver, setVer] = useState(false);
  const indisponiveis = fontes.filter((f) => !podeUsarFonte(f, papel));
  const todasPersonal = personal.fontes.every((f) => fontes.includes(f));
  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography component="h3" variant="subtitle1">
          Fontes
        </Typography>
        <Label color={fontes.length ? 'primary' : 'default'} aria-live="polite">
          {fontes.length}
        </Label>
        <Box sx={{ flex: 1 }} />
        {fontes.length > 0 && (
          <Button size="small" color="inherit" onClick={() => mudar([])}>
            Limpar
          </Button>
        )}
        {podeUsarTreinos(papel) && !todasPersonal && (
          <Button
            size="small"
            variant="soft"
            color="primary"
            startIcon={<Iconify icon="solar:stars-bold-duotone" width={16} />}
            onClick={() => mudar([...new Set([...fontes, ...personal.fontes])])}
          >
            Para personal
          </Button>
        )}
      </Stack>
      {!!indisponiveis.length && (
        <Alert
          severity="warning"
          action={
            <Button onClick={() => mudar(fontes.filter((f) => podeUsarFonte(f, papel)))}>
              Retirar
            </Button>
          }
        >
          Sem acesso a {indisponiveis.map((f) => titulos[f]).join(', ')}.
        </Alert>
      )}
      {grupos.map(({ titulo, fontes: opcoes }) => {
        const visiveis = opcoes.filter((f) => podeUsarFonte(f, papel));
        if (!visiveis.length) return null;
        return (
          <Box key={titulo} role="group" aria-label={titulo}>
            <Typography
              component="div"
              variant="overline"
              sx={{ display: 'block', color: 'text.secondary', mb: 0.75, lineHeight: 1.5 }}
            >
              {titulo}
              {titulo === 'Últimos 30 dias' &&
                (papel === 'TRAINER' ? ' · Meus alunos' : ' · Todos os alunos')}
            </Typography>
            <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
              {visiveis.map((f) => {
                const ativo = fontes.includes(f);
                return (
                  <ButtonBase
                    key={f}
                    aria-label={titulos[f]}
                    aria-pressed={ativo}
                    title={detalhes[f]}
                    onClick={() => mudar(ativo ? fontes.filter((v) => v !== f) : [...fontes, f])}
                    sx={{
                      gap: 1,
                      px: { xs: 1, sm: 1.25 },
                      py: 1.1,
                      minHeight: 48,
                      border: 1,
                      borderRadius: 1.4,
                      borderColor: ativo ? 'primary.main' : 'divider',
                      bgcolor: ativo ? 'action.selected' : 'background.paper',
                      color: ativo ? 'primary.main' : 'text.primary',
                      textAlign: 'left',
                      '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                      '&:focus-visible': {
                        outline: '2px solid',
                        outlineColor: 'primary.main',
                        outlineOffset: 2,
                      },
                    }}
                  >
                    <Iconify
                      icon={icones[f]}
                      width={21}
                      sx={{ color: ativo ? 'primary.main' : 'text.secondary', flexShrink: 0 }}
                    />
                    <Typography
                      component="span"
                      variant="subtitle2"
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        fontSize: { xs: 12, sm: 13 },
                        lineHeight: 1.35,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {titulos[f]}
                    </Typography>
                    {ativo ? (
                      <Iconify icon="solar:check-circle-bold" width={17} />
                    ) : (
                      <Box
                        sx={{
                          width: 15,
                          height: 15,
                          borderRadius: '50%',
                          border: 1.5,
                          borderColor: 'divider',
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        );
      })}
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
      >
        <Typography variant="caption" color="text.secondary">
          Até 8 itens por fonte.
        </Typography>
        <Button
          onClick={() => setVer(true)}
          size="small"
          color="primary"
          startIcon={<Iconify icon="solar:eye-bold" width={16} />}
          disabled={!fontes.length || !!indisponiveis.length}
        >
          Ver prévia
        </Button>
      </Stack>
      {ver && selection && (
        <Previa
          academia={selection.academyId}
          fontes={fontes}
          pedido={pedido?.trim()}
          fechar={() => setVer(false)}
        />
      )}
    </Stack>
  );
}

function Previa({
  academia,
  fontes,
  pedido,
  fechar,
}: Pick<Selecao, 'fontes' | 'pedido'> & { academia: number; fechar: () => void }) {
  const celular = useMediaQuery((t) => t.breakpoints.down('sm'));
  const [dados, mostrar] = useState<Api['ItensFontesIA']>();
  const [erro, falhar] = useState('');
  const [tentativa, repetir] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    const body: Api['ConsultaFontesIA'] = { fontes, pedido };
    request<Api['PreviaFontesIA']>(academyPath(academia, '/ia/fontes'), {
      method: 'POST',
      body,
      signal: ctrl.signal,
    })
      .then((res) => {
        if (!ctrl.signal.aborted) mostrar(res.fontes);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted)
          falhar(
            (e instanceof ApiError && descreverFalha(e.status)) ||
              'Não foi possível consultar as fontes.'
          );
      });
    return () => ctrl.abort();
  }, [academia, fontes, pedido, tentativa]);
  const primeira = dados?.find((f) => f.itens.length)?.fonte;
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={celular}
      onClose={fechar}
      aria-labelledby="titulo-previa"
    >
      <DialogTitle
        id="titulo-previa"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        Prévia das fontes
        <IconButton aria-label="Fechar prévia" onClick={fechar}>
          <Iconify icon="solar:close-linear" />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Typography variant="body2" color="text.secondary">
            Amostra atual, sem usar a cota. Os dados são consultados de novo a cada pedido.
          </Typography>
          {erro ? (
            <Alert
              severity="error"
              action={
                <Button
                  onClick={() => {
                    falhar('');
                    repetir(tentativa + 1);
                  }}
                >
                  Tentar novamente
                </Button>
              }
            >
              {erro}
            </Alert>
          ) : (
            !dados && <LinearProgress aria-label="Consultando fontes" />
          )}
          {dados?.map(({ fonte, itens }) => (
            <Box
              key={fonte}
              component="details"
              open={fonte === primeira}
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 1.5,
                overflowWrap: 'anywhere',
              }}
            >
              <Box component="summary" sx={{ p: 1.75, cursor: 'pointer', typography: 'subtitle2' }}>
                {titulos[fonte]}{' '}
                <Label sx={{ ml: 1 }} color={itens.length ? 'primary' : 'default'}>
                  {itens.length || 'Sem dados'}
                </Label>
              </Box>
              <Box sx={{ px: 2, pb: 1.5 }}>
                <Typography variant="caption" color="text.secondary">
                  {detalhes[fonte]}
                </Typography>
                {itens.length ? (
                  itens.map((item, i) => (
                    <Typography
                      key={i}
                      variant="body2"
                      sx={{ mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}
                    >
                      {item}
                    </Typography>
                  ))
                ) : (
                  <Typography variant="body2">Nenhum item disponível.</Typography>
                )}
              </Box>
            </Box>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={fechar}>
          Voltar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function FontesDoChat({ fontes, pedido, mudar }: Selecao) {
  const [aberto, abrir] = useState(false);
  const celular = useMediaQuery((t) => t.breakpoints.down('sm'));
  return (
    <>
      <Button
        color="primary"
        size="small"
        onClick={() => abrir(true)}
        startIcon={<Iconify icon="solar:widget-linear" width={16} />}
      >
        Todas as fontes
      </Button>
      {aberto && (
        <Dialog
          open
          fullScreen={celular}
          fullWidth
          maxWidth="sm"
          onClose={() => abrir(false)}
          aria-label="Fontes do chat"
        >
          <DialogContent>
            <Fontes fontes={fontes} pedido={pedido} mudar={mudar} />
          </DialogContent>
          <DialogActions>
            <Button variant="contained" onClick={() => abrir(false)}>
              Pronto
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}

export function AgenteDoChat({
  perfil,
  selecionar,
  ocupado,
}: {
  perfil?: Perfil;
  selecionar: (p?: Perfil) => void;
  ocupado: boolean;
}) {
  const { selection } = useAuthContext();
  const { data } = useSWR<Mesa>(chaveMesa(selection), null);
  const [ancora, abrir] = useState<HTMLElement | null>(null);
  const agentes = [
    ...(data?.agentes.map((a) => a.perfil) ?? []),
    ...(podeUsarTreinos(selection?.role) ? [personal] : []),
    ...agentesBase,
  ];
  const escolher = (p?: Perfil) => {
    abrir(null);
    selecionar(p);
  };
  return (
    <>
      <Button
        aria-haspopup="menu"
        aria-label="Escolher agente no chat"
        aria-expanded={!!ancora}
        disabled={ocupado}
        size="small"
        color={perfil ? 'primary' : 'inherit'}
        variant={perfil ? 'soft' : 'outlined'}
        sx={{ minWidth: 0, maxWidth: '100%' }}
        startIcon={<Iconify icon={identidade(perfil?.nome ?? '').icone} />}
        endIcon={<Iconify icon="solar:alt-arrow-down-linear" />}
        onClick={(e) => abrir(e.currentTarget)}
      >
        <Typography component="span" noWrap variant="subtitle2">
          {perfil?.nome ?? 'Chat geral'}
        </Typography>
      </Button>
      <Menu
        anchorEl={ancora}
        open={!!ancora}
        onClose={() => abrir(null)}
        slotProps={{ paper: { sx: { maxHeight: 400, maxWidth: 310 } } }}
      >
        <MenuItem onClick={() => escolher()} selected={!perfil}>
          <ListItemIcon>
            <Iconify icon="solar:chat-round-dots-bold-duotone" />
          </ListItemIcon>
          Chat geral
        </MenuItem>
        {agentes.map((p, i) => (
          <MenuItem
            key={i}
            onClick={() => escolher(p)}
            disabled={!p.fontes.every((f) => podeUsarFonte(f, selection?.role))}
            selected={p === perfil}
          >
            <ListItemIcon>
              <Iconify icon={identidade(p.nome).icone} />
            </ListItemIcon>
            <Typography noWrap variant="body2">
              {p.nome}
            </Typography>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
