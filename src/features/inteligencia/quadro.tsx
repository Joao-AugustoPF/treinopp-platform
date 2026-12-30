import Link from 'next/link';
import { useState } from 'react';

import {
  Box,
  Card,
  Stack,
  Button,
  Tooltip,
  MenuItem,
  TextField,
  IconButton,
  ButtonBase,
  Typography,
  InputAdornment,
  LinearProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { MotivationIllustration } from 'src/assets/illustrations';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { etapa, colunas, sugestoes, movimento, identidade } from './agentes';

import type { Mesa, Ordem, Agente, Tarefa, Perfil } from './agentes';

type Props = {
  dados: Mesa;
  abrir: (tarefa: Tarefa) => void;
  nova: (ordem: Ordem) => void;
  agente: (item?: Agente) => void;
};
function Marca({ nome }: { nome: string }) {
  const { cor, icone } = identidade(nome);
  return (
    <Box
      sx={{
        width: 42,
        height: 42,
        display: 'grid',
        placeItems: 'center',
        borderRadius: 1.6,
        bgcolor: cor + '.lighter',
        color: cor + '.dark',
        flexShrink: 0,
      }}
    >
      <Iconify width={26} icon={icone} />
    </Box>
  );
}
function ItemTarefa({
  t,
  abrir,
  arrastar,
}: {
  t: Tarefa;
  abrir: () => void;
  arrastar: (t: Tarefa | null) => void;
}) {
  const { cor, icone } = identidade(t.trabalho.agente.nome);
  const { estado, trabalho } = t;
  const data = new Date(t.atualizadaEm);
  const formato: Intl.DateTimeFormatOptions =
    data.toDateString() === new Date().toDateString()
      ? { hour: '2-digit', minute: '2-digit' }
      : { day: '2-digit', month: '2-digit' };
  return (
    <ButtonBase
      draggable={estado !== 'gerando'}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-treinopp-tarefa', t.id);
        e.dataTransfer.effectAllowed = 'move';
        arrastar(t);
      }}
      onDragEnd={() => arrastar(null)}
      onClick={abrir}
      sx={{
        display: 'block',
        textAlign: 'left',
        width: '100%',
        bgcolor: 'background.paper',
        p: 1.75,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1.5,
        boxShadow: '0px 3px 8px rgba(28,48,78,.035)',
        overflowWrap: 'anywhere',
        '&:hover,&:focus-visible': { borderColor: 'primary.main' },
        '&:active': { cursor: 'grabbing' },
      }}
    >
      <Stack component="span" spacing={1}>
        <Typography component="span" variant="subtitle2">
          {trabalho.titulo}
        </Typography>
        <Stack
          component="span"
          direction="row"
          sx={{ alignItems: 'center', gap: 0.75, color: 'text.secondary' }}
        >
          <Iconify icon={icone} width={18} sx={{ color: cor + '.main' }} />
          <Typography variant="caption" sx={{ flex: 1 }}>
            {trabalho.agente.nome}
          </Typography>
          <Typography
            component="time"
            dateTime={t.atualizadaEm}
            title={data.toLocaleString('pt-BR')}
            variant="caption"
          >
            {data.toLocaleString('pt-BR', formato)}
          </Typography>
        </Stack>
        {estado === 'gerando' && <LinearProgress aria-label="Gerando texto" />}
        {(estado === 'falha' || estado === 'fila') && (
          <Label sx={{ alignSelf: 'flex-start' }} color={estado === 'falha' ? 'error' : 'info'}>
            {estado === 'falha' ? 'Ver falha' : 'Na fila'}
          </Label>
        )}
      </Stack>
    </ButtonBase>
  );
}

export function Quadro({ dados, abrir, nova, agente }: Props) {
  const { selection } = useAuthContext();
  const ideias = sugestoes(dados);
  const atalho = (perfil: Perfil, ordem?: Ordem, item?: Agente) => {
    const nome = perfil.nome;
    const resumo = item
      ? perfil.fontes.length
        ? perfil.fontes.map((f) => (f === 'aulas' ? 'Aulas' : 'Planos')).join(' + ')
        : 'Pessoal'
      : nome === 'Recepção'
        ? dados.planosAtivos === 1
          ? '1 plano ativo'
          : dados.planosAtivos + ' planos ativos'
        : nome === 'Agenda'
          ? dados.aulasHoje === 1
            ? '1 aula hoje'
            : dados.aulasHoje + ' aulas hoje'
          : 'Avisos';
    return (
      <Card
        key={item?.id ?? nome}
        sx={{
          display: 'flex',
          alignItems: 'center',
          minWidth: 0,
          pr: 1,
          scrollSnapAlign: 'start',
          flex: { xs: '0 0 80%', sm: '1 0 auto' },
        }}
      >
        <ButtonBase
          onClick={() => nova(ordem ?? { agente: perfil, titulo: '', pedido: '' })}
          aria-label={'Nova tarefa com ' + nome}
          sx={{
            py: 1.75,
            pl: 1.5,
            pr: 0.75,
            flex: 1,
            minWidth: 0,
            justifyContent: 'flex-start',
            textAlign: 'left',
            gap: 1.5,
            '&:hover,&:focus-visible': { bgcolor: 'action.hover' },
          }}
        >
          <Marca nome={nome} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere', lineHeight: 1.3 }}>
              {nome}
            </Typography>
            <Typography noWrap variant="body2" color="text.secondary">
              {resumo}
            </Typography>
          </Box>
          {!item && (
            <Iconify icon="solar:arrow-right-linear" width={18} sx={{ color: 'text.disabled' }} />
          )}
        </ButtonBase>
        {item && (
          <Tooltip title="Editar agente">
            <IconButton aria-label={'Editar agente ' + nome} onClick={() => agente(item)}>
              <Iconify icon="solar:pen-2-linear" width={18} />
            </IconButton>
          </Tooltip>
        )}
      </Card>
    );
  };
  return (
    <Stack spacing={{ xs: 1.5, sm: 2.5 }} sx={{ minWidth: 0 }}>
      <Stack spacing={1.25}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
        >
          <Typography variant="h6" component="h2">
            Meus agentes
          </Typography>
          <Button
            size="small"
            color="primary"
            startIcon={<Iconify icon="solar:add-linear" />}
            onClick={() => agente()}
          >
            Novo agente
          </Button>
        </Stack>
        <Box
          sx={{
            display: !dados.tarefas.length ? 'grid' : { xs: 'flex', sm: 'grid' },
            overflowX: { xs: 'auto', sm: 'visible' },
            scrollSnapType: 'x mandatory',
            scrollbarWidth: 'thin',
            pb: { xs: 1, sm: 0 },
            gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(auto-fit,minmax(225px,1fr))' },
            gap: { xs: 1, sm: 2 },
          }}
        >
          {dados.agentes.map((item) => atalho(item.perfil, undefined, item))}
          {ideias.map((i) => atalho(i.agente, i))}
          {(selection?.role === 'OWNER' || selection?.role === 'TRAINER') && (
            <Card
              sx={{
                display: 'flex',
                scrollSnapAlign: 'start',
                flex: { xs: '0 0 80%', sm: '1 0 auto' },
              }}
            >
              <ButtonBase
                component={Link}
                href={paths.treino.list + '?triagem=1'}
                sx={{
                  textAlign: 'left',
                  p: 1.5,
                  gap: 1.5,
                  width: 1,
                  justifyContent: 'flex-start',
                  '&:hover,&:focus-visible': { bgcolor: 'action.hover' },
                }}
              >
                <Iconify
                  icon="solar:document-text-bold-duotone"
                  width={36}
                  sx={{ color: 'primary.main' }}
                />
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2">Triagem de treino</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Selecionar aluno
                  </Typography>
                </Box>
                <Iconify
                  icon="solar:arrow-right-linear"
                  width={18}
                  sx={{ color: 'text.disabled' }}
                />
              </ButtonBase>
            </Card>
          )}
        </Box>
      </Stack>
      {dados.tarefas.length ? (
        <Tarefas dados={dados} abrir={abrir} />
      ) : (
        <Card
          sx={{
            display: 'flex',
            alignItems: 'center',
            px: { xs: 2, sm: 3.5 },
            py: { xs: 2, sm: 3 },
            gap: 3,
          }}
        >
          <Stack spacing={1} sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="h2" variant="h6">
              Sugestões de tarefas
            </Typography>
            {ideias.map((i) => (
              <Button
                key={i.agente.nome}
                onClick={() => nova(i)}
                startIcon={
                  <Iconify
                    icon={identidade(i.agente.nome).icone}
                    sx={{ color: identidade(i.agente.nome).cor + '.main' }}
                  />
                }
                endIcon={<Iconify icon="solar:add-linear" />}
                sx={{
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  minHeight: 44,
                  gap: 0.5,
                  px: 1.5,
                  bgcolor: 'background.neutral',
                  '& .MuiButton-endIcon': { ml: 'auto', color: 'text.secondary' },
                }}
              >
                {i.titulo}
              </Button>
            ))}
          </Stack>
          <MotivationIllustration
            aria-hidden
            sx={{ display: { xs: 'none', sm: 'block' }, width: '30%', maxWidth: 264, mx: 'auto' }}
          />
        </Card>
      )}
    </Stack>
  );
}
function Tarefas({ dados, abrir }: Pick<Props, 'dados' | 'abrir'>) {
  const [busca, pesquisar] = useState('');
  const [filtro, filtrar] = useState('');
  const [arrastando, mover] = useState<Tarefa | null>(null);
  const [destino, apontar] = useState('');
  const [avisar, aviso] = useState('');
  const [soRevisao, verRevisao] = useState(false);
  const nomes = [
    ...new Set([...dados.tarefas.map((t) => t.trabalho.agente.nome), ...(filtro ? [filtro] : [])]),
  ].sort();
  const selecionadas = dados.tarefas.filter(
    (t) =>
      (!filtro || filtro === t.trabalho.agente.nome) &&
      (t.trabalho.titulo + ' ' + t.trabalho.pedido)
        .toLocaleLowerCase('pt-BR')
        .includes(busca.toLocaleLowerCase('pt-BR').trim())
  );
  const revisoes = dados.tarefas.filter((t) => t.estado === 'revisar').length;

  return (
    <Stack spacing={{ xs: 1.5, sm: 2 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { sm: 'center' } }}
      >
        <Stack direction="row" sx={{ flex: 1, alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h2">
            Tarefas
          </Typography>
          {(!!revisoes || soRevisao) && (
            <Button
              variant="soft"
              color="warning"
              size="small"
              aria-pressed={soRevisao}
              onClick={() => verRevisao((v) => !v)}
            >
              {soRevisao ? 'Mostrar todas' : revisoes + ' para revisar'}
            </Button>
          )}
        </Stack>
        <Stack direction="row" sx={{ gap: 1.5, minWidth: 0 }}>
          <TextField
            size="small"
            label="Buscar tarefa"
            value={busca}
            onChange={(e) => pesquisar(e.target.value)}
            sx={{ width: { xs: '52%', sm: 208 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon="solar:magnifier-linear" width={18} />
                  </InputAdornment>
                ),
              },
            }}
          />
          <TextField
            select
            size="small"
            label="Agente"
            value={filtro || 'todos'}
            onChange={(e) => filtrar(e.target.value === 'todos' ? '' : e.target.value)}
            sx={{ width: { xs: '44%', sm: 184 } }}
          >
            <MenuItem value="todos">Todos</MenuItem>
            {nomes.map((n) => (
              <MenuItem key={n} value={n}>
                {n}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </Stack>
      {avisar && (
        <Typography role="status" variant="body2" sx={{ color: 'text.secondary' }}>
          {avisar}
        </Typography>
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 1.75,
          gridTemplateColumns: {
            xs: 'minmax(0,1fr)',
            sm: 'repeat(2,minmax(0,1fr))',
            md: 'repeat(4,minmax(0,1fr))',
          },
          alignItems: 'stretch',
        }}
      >
        {colunas
          .filter((c) => !soRevisao || c.id === 'revisar')
          .map((c) => {
            const lista = selecionadas.filter((t) => etapa(t) === c.id);
            const valido = arrastando && movimento(arrastando, c.id);
            return (
              <Stack
                component="section"
                aria-label={c.nome}
                key={c.id}
                spacing={1.5}
                onDragOver={(e) => {
                  if (!arrastando) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = valido ? 'move' : 'none';
                  apontar(c.id);
                }}
                onDragLeave={() => apontar('')}
                onDrop={(e) => {
                  e.preventDefault();
                  apontar('');
                  mover(null);
                  if (
                    !arrastando ||
                    e.dataTransfer.getData('application/x-treinopp-tarefa') !== arrastando.id
                  )
                    return;
                  if (valido) {
                    aviso('');
                    abrir(arrastando);
                  } else aviso('Movimento indisponível. Abra a tarefa.');
                }}
                sx={{
                  minWidth: 0,
                  gridColumn: soRevisao ? '1 / -1' : undefined,
                  bgcolor: valido ? 'action.selected' : 'background.neutral',
                  p: 1.5,
                  borderRadius: 2,
                  border: 1,
                  borderColor: destino === c.id && valido ? 'primary.main' : 'transparent',
                  minHeight: { md: 190 },
                }}
              >
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, p: 0.5 }}>
                  <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: c.cor }} />
                  <Typography component="h3" variant="subtitle2">
                    {c.nome}
                  </Typography>
                  <Label sx={{ ml: 'auto' }}>{lista.length}</Label>
                </Stack>
                {lista.map((t) => (
                  <ItemTarefa
                    key={t.id}
                    t={t}
                    abrir={() => abrir(t)}
                    arrastar={(x) => {
                      mover(x);
                      apontar('');
                      aviso('');
                    }}
                  />
                ))}
                {!lista.length && valido && (
                  <Box
                    aria-hidden
                    sx={{
                      display: { xs: 'none', sm: 'block' },
                      border: 1,
                      borderStyle: 'dashed',
                      borderColor: 'divider',
                      minHeight: 86,
                      borderRadius: 1.5,
                    }}
                  />
                )}
              </Stack>
            );
          })}
      </Box>
      {(busca || filtro || soRevisao) &&
        !selecionadas.some((t) => !soRevisao || t.estado === 'revisar') && (
          <Typography role="status" variant="body2" color="text.secondary">
            Nenhuma tarefa encontrada.
          </Typography>
        )}
    </Stack>
  );
}
