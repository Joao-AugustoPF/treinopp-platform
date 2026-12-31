import { useState } from 'react';

import {
  Box,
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

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { Fontes } from './fontes';
import { personal, agentesBase, podeUsarFonte, podeUsarTreinos } from './agentes';

import type { Ordem, Agente, Perfil, Tarefa } from './agentes';

type Comum = { fechar: () => void; ocupado: boolean; erro: string };
const grade = {
  display: 'grid',
  gap: { xs: 3, md: 4 },
  gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,0.95fr) minmax(0,1.1fr)' },
  pt: 1,
};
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
  const { selection } = useAuthContext();
  const [excluir, confirmar] = useState(false);
  const celular = useMediaQuery((t) => t.breakpoints.down('sm'));
  return (
    <Dialog
      open
      fullScreen={celular}
      fullWidth
      maxWidth={excluir ? 'xs' : 'md'}
      aria-labelledby="agente-titulo"
      onClose={(_, motivo) => {
        if (!ocupado && motivo === 'escapeKeyDown') fechar();
      }}
    >
      <DialogTitle id="agente-titulo" sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        {!excluir && (
          <Iconify icon="solar:stars-bold-duotone" width={26} sx={{ color: 'primary.main' }} />
        )}
        {excluir ? 'Remover agente?' : agente ? 'Editar agente' : 'Novo agente'}
        {!excluir && (
          <Label
            color="default"
            sx={{ ml: 'auto' }}
            startIcon={<Iconify icon="solar:lock-keyhole-bold-duotone" />}
          >
            Privado
          </Label>
        )}
      </DialogTitle>
      <DialogContent>
        {excluir ? (
          <Typography>As tarefas existentes mantêm as instruções originais.</Typography>
        ) : (
          <Box sx={grade}>
            <Stack spacing={2.4} sx={{ minWidth: 0 }}>
              <Typography component="h3" variant="subtitle1">
                Perfil do agente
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
                minRows={3}
                maxRows={9}
                placeholder="Ex. Responda em duas frases e ofereça uma visita."
                helperText={perfil.instrucoes.length + ' / 800'}
              />
              <TextField
                label="Meu conhecimento"
                value={perfil.conhecimento ?? ''}
                onChange={(e) => mudar({ ...perfil, conhecimento: e.target.value })}
                slotProps={{ htmlInput: { maxLength: 2000 } }}
                multiline
                minRows={4}
                maxRows={8}
                placeholder="Seu método, rotinas, regras e dúvidas frequentes."
                helperText={
                  <Box
                    component="span"
                    sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
                  >
                    <span>Evite dados pessoais.</span>
                    <span>{perfil.conhecimento?.length ?? 0} / 2.000</span>
                  </Box>
                }
              />
            </Stack>
            <Fontes fontes={perfil.fontes} mudar={(fontes) => mudar({ ...perfil, fontes })} />
          </Box>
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
          disabled={
            !excluir &&
            (!perfil.nome.trim() ||
              !perfil.instrucoes.trim() ||
              perfil.fontes.some((f) => !podeUsarFonte(f, selection?.role)))
          }
          onClick={() =>
            excluir
              ? remover()
              : salvar({
                  ...perfil,
                  nome: perfil.nome.trim(),
                  instrucoes: perfil.instrucoes.trim(),
                  conhecimento: perfil.conhecimento?.trim() || undefined,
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
  const { selection } = useAuthContext();
  const padroes = podeUsarTreinos(selection?.role) ? [...agentesBase, personal] : agentesBase;
  const lista = [...padroes, ...agentes.map((a) => a.perfil)];
  const existe = lista.findIndex(
    (p) =>
      p.nome === ordem.agente.nome &&
      p.instrucoes === ordem.agente.instrucoes &&
      p.conhecimento === ordem.agente.conhecimento
  );
  if (existe === -1) lista.push(ordem.agente);
  const longo = ordem.pedido.length > 1800;
  const valido =
    !!ordem.titulo.trim() &&
    !!ordem.pedido.trim() &&
    !longo &&
    ordem.agente.fontes.every((f) => podeUsarFonte(f, selection?.role));
  return (
    <Dialog
      open
      fullScreen={celular}
      fullWidth
      maxWidth="md"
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
        <Box sx={grade}>
          <Stack spacing={2.25} sx={{ minWidth: 0 }}>
            <TextField
              select
              label="Agente responsável"
              value={String(existe < 0 ? lista.length - 1 : existe)}
              onChange={(e) => mudar({ ...ordem, agente: lista[Number(e.target.value)] })}
            >
              {lista.map((a, i) => (
                <MenuItem key={i} value={String(i)}>
                  {a.nome}
                  {i >= padroes.length ? ' · Pessoal' : ''}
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
              {ordem.agente.conhecimento && (
                <Typography variant="body2" sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>
                  <strong>Meu conhecimento</strong>
                  <br />
                  {ordem.agente.conhecimento}
                </Typography>
              )}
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

            {!tarefa && (
              <Typography variant="body2" color={habilitado ? 'text.secondary' : 'warning.dark'}>
                {habilitado
                  ? 'Executar usa 1 pedido. Sem envio automático.'
                  : 'Para executar, confira o chat e a cota.'}
              </Typography>
            )}
          </Stack>
          <Fontes
            fontes={ordem.agente.fontes}
            pedido={ordem.pedido}
            mudar={(fontes) => mudar({ ...ordem, agente: { ...ordem.agente, fontes } })}
          />
        </Box>
        {erro && (
          <Alert sx={{ mt: 2 }} severity="error">
            {erro}
          </Alert>
        )}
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
