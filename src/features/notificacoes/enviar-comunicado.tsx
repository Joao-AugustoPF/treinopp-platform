'use client';

import { useRef, useState } from 'react';

import {
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  DialogContentText,
} from '@mui/material';

import { useAcaoAvisos } from './dados';
import { erroComunicacao } from './erros';
import { tipoAvisoLabel } from './aviso-item';
import { type TipoAviso, comunicadoValido, TentativaComunicado } from './regras';

export function EnviarComunicado({
  aberto,
  fechar,
  mensagemInicial = '',
  aoEnviar,
}: {
  aberto: boolean;
  fechar: VoidFunction;
  mensagemInicial?: string;
  aoEnviar?: VoidFunction;
}) {
  const [titulo, setTitulo] = useState('');
  const [mensagem, setMensagem] = useState(mensagemInicial);
  const [tipo, setTipo] = useState<TipoAviso>('info');
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const tentativa = useRef(new TentativaComunicado());
  const acao = useAcaoAvisos();

  const revisar = () => {
    try {
      comunicadoValido(titulo, mensagem, tipo);
      setErro(null);
      setConfirmando(true);
    } catch (error) {
      setErro(erroComunicacao(error));
    }
  };
  const enviar = () => {
    if (acao.isPending) return;
    try {
      const body = comunicadoValido(titulo, mensagem, tipo);
      const idempotencyKey = tentativa.current.chave(body, () => crypto.randomUUID());
      setErro(null);
      acao.mutate(
        { caminho: '/notificacoes', method: 'POST', body, idempotencyKey },
        {
          onSuccess: () => {
            tentativa.current.concluir();
            setTitulo('');
            setMensagem('');
            setTipo('info');
            setConfirmando(false);
            aoEnviar?.();
            fechar();
          },
          onError: (error) => setErro(erroComunicacao(error)),
        }
      );
    } catch (error) {
      setErro(erroComunicacao(error));
    }
  };
  const sair = () => {
    if (!acao.isPending) {
      setConfirmando(false);
      setErro(null);
      fechar();
    }
  };
  return (
    <Dialog
      open={aberto}
      onClose={(_, motivo) => {
        if (mensagemInicial && motivo === 'backdropClick') return;
        sair();
      }}
      maxWidth="md"
      fullWidth
      slotProps={{ paper: { sx: { mx: { xs: 1.5, sm: 4 } } } }}
    >
      <DialogTitle>{confirmando ? 'Confirmar envio' : 'Novo comunicado'}</DialogTitle>
      <DialogContent>
        {confirmando ? (
          <Stack spacing={2}>
            <DialogContentText>
              O comunicado será enviado a todos os membros com vínculo ativo nesta academia.
            </DialogContentText>
            <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
              {titulo}
            </Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {mensagem}
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            {mensagemInicial && (
              <Alert severity="info">
                Rascunho do assistente. Confira as informações e dê um título ao aviso. Todos os
                membros ativos desta academia receberão o comunicado após sua confirmação.
              </Alert>
            )}
            <TextField
              label="Título"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 160 } }}
              fullWidth
            />
            <TextField
              label="Mensagem"
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 4000 } }}
              multiline
              minRows={4}
              fullWidth
            />
            <TextField
              select
              label="Tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoAviso)}
            >
              {Object.entries(tipoAvisoLabel).map(([valor, label]) => (
                <MenuItem key={valor} value={valor}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        )}
        {erro && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {erro}
          </Alert>
        )}
      </DialogContent>
      <DialogActions
        sx={{
          px: { xs: 2, sm: 3 },
          pb: 2,
          flexDirection: { xs: 'column-reverse', sm: 'row' },
          alignItems: 'stretch',
          gap: 1,
          '& > :not(style) ~ :not(style)': { ml: 0 },
        }}
      >
        <Button
          disabled={acao.isPending}
          onClick={
            confirmando
              ? () => {
                  setConfirmando(false);
                  setErro(null);
                }
              : sair
          }
        >
          {confirmando ? 'Voltar' : 'Cancelar'}
        </Button>
        <Button
          variant="contained"
          disabled={acao.isPending}
          onClick={confirmando ? enviar : revisar}
        >
          {confirmando ? 'Enviar comunicado' : 'Revisar envio'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
