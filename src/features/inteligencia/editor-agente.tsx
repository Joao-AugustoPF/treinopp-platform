import { useState } from 'react';

import {
  Box,
  Chip,
  Stack,
  Alert,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  DialogActions,
  DialogContent,
  useMediaQuery,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { titulos } from './conversa';
import { agentesBase } from './agentes';

import type { Ordem, Agente, Perfil, Tarefa } from './agentes';

type Comum = { fechar: () => void; ocupado: boolean; erro: string };
function Fontes({ perfil, mudar }: { perfil: Perfil; mudar: (p: Perfil) => void }) {
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">Fontes</Typography>
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
        {(['planos', 'aulas'] as const).map((f) => {
          const selecionada = perfil.fontes.includes(f);
          return (
            <Chip
              key={f}
              label={titulos[f]}
              aria-pressed={selecionada}
              color={selecionada ? 'primary' : 'default'}
              variant={selecionada ? 'soft' : 'outlined'}
              icon={<Iconify icon={selecionada ? 'solar:check-circle-bold' : 'solar:add-linear'} />}
              onClick={() =>
                mudar({
                  ...perfil,
                  fontes: selecionada
                    ? perfil.fontes.filter((x) => x !== f)
                    : [...perfil.fontes, f],
                })
              }
            />
          );
        })}
      </Stack>
      <Typography variant="caption" color="text.secondary">
        Até 8 itens por fonte. Evite dados pessoais e segredos.
      </Typography>
    </Stack>
  );
}
export function EditorAgente({
  agente,
  ocupado,
  erro,
  fechar,
  salvar,
  remover,
}: Comum & { agente?: Agente; salvar: (p: Perfil) => void; remover: () => void }) {
  const [perfil, mudar] = useState<Perfil>(
    agente?.perfil ?? { nome: '', instrucoes: '', fontes: [] }
  );
  const [excluir, confirmar] = useState(false);
  const celular = useMediaQuery((t) => t.breakpoints.down('sm'));
  return (
    <Dialog
      open
      fullScreen={celular}
      fullWidth
      maxWidth="sm"
      aria-labelledby="agente-titulo"
      onClose={(_, motivo) => {
        if (!ocupado && motivo === 'escapeKeyDown') fechar();
      }}
    >
      <DialogTitle id="agente-titulo">
        {excluir ? 'Remover agente?' : agente ? 'Editar agente' : 'Novo agente'}
      </DialogTitle>
      <DialogContent>
        {excluir ? (
          <Typography>As tarefas existentes mantêm as instruções originais.</Typography>
        ) : (
          <Stack spacing={2.75} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Só você vê este agente.
            </Typography>
            <TextField
              label="Nome do agente"
              required
              value={perfil.nome}
              placeholder="Ex. Coordenador de aulas"
              onChange={(e) => mudar({ ...perfil, nome: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 48 } }}
            />
            <TextField
              label="Como o agente deve trabalhar?"
              required
              value={perfil.instrucoes}
              onChange={(e) => mudar({ ...perfil, instrucoes: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 800 } }}
              multiline
              minRows={5}
              maxRows={9}
              placeholder="Ex. Responda em duas frases e ofereça uma visita."
              helperText={perfil.instrucoes.length + ' / 800'}
            />
            <Fontes perfil={perfil} mudar={mudar} />
          </Stack>
        )}
        {erro && (
          <Alert sx={{ mt: 2 }} severity="error">
            {erro}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {agente && !excluir && (
          <Button
            color="error"
            onClick={() => confirmar(true)}
            disabled={ocupado}
            sx={{ mr: 'auto' }}
          >
            Remover
          </Button>
        )}
        <Button
          color="inherit"
          disabled={ocupado}
          onClick={() => (excluir ? confirmar(false) : fechar())}
        >
          Cancelar
        </Button>
        <Button
          variant="contained"
          color={excluir ? 'error' : 'primary'}
          loading={ocupado}
          disabled={!excluir && (!perfil.nome.trim() || !perfil.instrucoes.trim())}
          onClick={() =>
            excluir
              ? remover()
              : salvar({
                  ...perfil,
                  nome: perfil.nome.trim(),
                  instrucoes: perfil.instrucoes.trim(),
                })
          }
        >
          {excluir ? 'Confirmar remoção' : 'Salvar agente'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function EditorTarefa({
  inicial,
  tarefa,
  agentes,
  habilitado,
  ocupado,
  erro,
  fechar,
  salvar,
}: Comum & {
  inicial: Ordem;
  tarefa?: Tarefa;
  agentes: Agente[];
  habilitado: boolean;
  salvar: (ordem: Ordem, executar: boolean) => void;
}) {
  const [ordem, mudar] = useState<Ordem>({
    titulo: inicial.titulo,
    pedido: inicial.pedido,
    agente: inicial.agente,
  });
  const celular = useMediaQuery((t) => t.breakpoints.down('sm'));
  const lista = [...agentesBase, ...agentes.map((a) => a.perfil)];
  const existe = lista.findIndex(
    (p) => p.nome === ordem.agente.nome && p.instrucoes === ordem.agente.instrucoes
  );
  if (existe === -1) lista.push(ordem.agente);
  const longo = ordem.pedido.length > 1800;
  const valido = !!ordem.titulo.trim() && !!ordem.pedido.trim() && !longo;
  return (
    <Dialog
      open
      fullScreen={celular}
      fullWidth
      maxWidth="sm"
      aria-labelledby="nova-tarefa"
      onClose={(_, motivo) => {
        if (!ocupado && motivo === 'escapeKeyDown') fechar();
      }}
    >
      <DialogTitle
        id="nova-tarefa"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        {tarefa ? 'Editar tarefa' : 'Nova tarefa'}
        <IconButton aria-label="Fechar" onClick={fechar} disabled={ocupado}>
          <Iconify icon="solar:close-linear" />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField
            select
            label="Agente responsável"
            value={String(existe < 0 ? lista.length - 1 : existe)}
            onChange={(e) => mudar({ ...ordem, agente: lista[Number(e.target.value)] })}
          >
            {lista.map((a, i) => (
              <MenuItem key={i} value={String(i)}>
                {a.nome}
                {i >= 3 ? ' · Pessoal' : ''}
              </MenuItem>
            ))}
          </TextField>
          <Box
            component="details"
            sx={{
              typography: 'body2',
              color: 'text.secondary',
              overflowWrap: 'anywhere',
              '& summary': { cursor: 'pointer', color: 'text.primary', typography: 'subtitle2' },
            }}
          >
            <summary>Instruções do agente</summary>
            {ordem.agente.instrucoes}
          </Box>
          <TextField
            label="Título da tarefa"
            required
            value={ordem.titulo}
            onChange={(e) => mudar({ ...ordem, titulo: e.target.value })}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            label="O que você precisa?"
            required
            multiline
            minRows={4}
            maxRows={9}
            value={ordem.pedido}
            onChange={(e) => mudar({ ...ordem, pedido: e.target.value })}
            slotProps={{ htmlInput: { maxLength: 1800 } }}
            error={longo}
            helperText={
              longo ? 'Encurte o pedido até 1.800 caracteres.' : ordem.pedido.length + ' / 1.800'
            }
          />
          <Fontes perfil={ordem.agente} mudar={(agente) => mudar({ ...ordem, agente })} />
          {!tarefa && (
            <Typography variant="body2" color={habilitado ? 'text.secondary' : 'warning.dark'}>
              {habilitado
                ? 'Executar usa 1 pedido. Sem envio automático.'
                : 'Para executar, confira o chat e a cota.'}
            </Typography>
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ gap: 1, flexWrap: 'wrap' }}>
        <Button color="inherit" disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button
          variant={tarefa ? 'contained' : 'outlined'}
          color="primary"
          disabled={ocupado || !valido}
          onClick={() => salvar(ordem, false)}
        >
          Salvar
        </Button>
        {!tarefa && (
          <Button
            variant="contained"
            color="primary"
            loading={ocupado}
            disabled={!valido || !habilitado}
            onClick={() => salvar(ordem, true)}
          >
            Executar
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
