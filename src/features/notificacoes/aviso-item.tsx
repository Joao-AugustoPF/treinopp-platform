'use client';

import type { Api } from 'src/lib/treinopp';

import {
  Box,
  Alert,
  Stack,
  Avatar,
  Button,
  Dialog,
  IconButton,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  ListItemButton,
  DialogContentText,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';

export const tipoAvisoLabel: Record<Api['Aviso']['tipo'], string> = {
  info: 'Informação',
  warning: 'Aviso',
  success: 'Sucesso',
  error: 'Erro',
};

export function dataComunicacao(valor: string) {
  const data = new Date(valor);
  return Number.isNaN(data.getTime())
    ? 'Data indisponível'
    : data.toLocaleString('pt-BR', { timeZoneName: 'short' });
}

export function AvisoItem({
  aviso,
  ocupado,
  aoLer,
  aoApagar,
}: {
  aviso: Api['Aviso'];
  ocupado: boolean;
  aoLer: VoidFunction;
  aoApagar: VoidFunction;
}) {
  return (
    <Stack
      direction="row"

      sx={[
        { alignItems: 'flex-start' },
        (theme) => ({
          borderBottom: '1px dashed ' + theme.palette.divider,
          bgcolor: aviso.lida ? 'transparent' : 'action.hover',
        }),
      ]}
    >
      <ListItemButton
        disabled={ocupado || aviso.lida}
        onClick={aoLer}
        sx={{
          p: 2.5,
          alignItems: 'flex-start',
          gap: 2,
          flex: 1,
          minWidth: 0,
          '&.Mui-disabled': { opacity: 1 },
        }}
      >
        <Avatar sx={{ bgcolor: 'background.neutral', color: 'text.secondary' }}>
          <Iconify icon="solar:bell-bing-bold-duotone" />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography variant="subtitle2">{aviso.titulo}</Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            {aviso.mensagem}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {tipoAvisoLabel[aviso.tipo]} · {dataComunicacao(aviso.criadoEm)}
            {!aviso.lida && ' · Não lida'}
          </Typography>
        </Box>
      </ListItemButton>
      <IconButton aria-label="Apagar aviso" disabled={ocupado} onClick={aoApagar} sx={{ mt: 2 }}>
        <Iconify icon="solar:trash-bin-trash-bold" />
      </IconButton>
    </Stack>
  );
}

export function ConfirmarComunicacao({
  titulo,
  descricao,
  aberto,
  ocupado,
  fechar,
  confirmar,
  erro,
}: {
  titulo: string;
  descricao: string;
  aberto: boolean;
  ocupado: boolean;
  fechar: VoidFunction;
  confirmar: VoidFunction;
  erro?: string | null;
}) {
  return (
    <Dialog open={aberto} onClose={ocupado ? undefined : fechar} maxWidth="xs" fullWidth>
      <DialogTitle>{titulo}</DialogTitle>
      <DialogContent>
        <DialogContentText>{descricao}</DialogContentText>
        {erro && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {erro}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button disabled={ocupado} onClick={fechar}>
          Voltar
        </Button>
        <Button disabled={ocupado} color="error" variant="contained" onClick={confirmar}>
          Confirmar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function AvisosVazios() {
  return (
    <EmptyContent
      sx={{ py: 3 }}
      title="Nenhum aviso encontrado"
      description="Os avisos recebidos aparecerão aqui. Ajuste a busca ou o tipo para consultar outros avisos."
    />
  );
}
