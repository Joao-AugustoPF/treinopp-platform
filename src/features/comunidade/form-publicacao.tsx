'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  Checkbox,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  FormControlLabel,
} from '@mui/material';

import { ApiError } from 'src/lib/treinopp';
import { enviarImagem } from 'src/lib/arquivos';
import { erroComunicacao } from 'src/features/notificacoes/erros';

import { useAcaoPublicacao } from './dados';
import { MidiaPrivada } from './midia-privada';
import { textoPublicacao, publicacaoValida } from './regras';

export function FormPublicacao({
  academiaId,
  usuarioId,
  publicacao,
  fechar,
  salvo,
}: {
  academiaId: number;
  usuarioId: number;
  publicacao?: Api['Publicacao'];
  fechar: VoidFunction;
  salvo: VoidFunction;
}) {
  const [conteudo, setConteudo] = useState(publicacao?.conteudo ?? '');
  const [midiaId, setMidiaId] = useState<number | null>(publicacao?.midiaId ?? null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notificar, setNotificar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const upload = useRef<{ arquivo: File; id: number } | null>(null);
  const acao = useAcaoPublicacao();
  const podeTrocar = !publicacao || publicacao.autor.usuarioId === usuarioId;

  useEffect(() => {
    if (!arquivo) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(arquivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  const escolher = (file: File | undefined) => {
    if (!file) return;
    if (
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      !file.size ||
      file.size > 10 * 1024 * 1024
    ) {
      setErro('Escolha uma imagem JPEG, PNG ou WebP de até 10 MB.');
      return;
    }
    setErro(null);
    setArquivo(file);
    setMidiaId(null);
    upload.current = null;
  };
  const remover = () => {
    setArquivo(null);
    setMidiaId(null);
    upload.current = null;
  };
  const salvar = async () => {
    if (enviando || acao.isPending) return;
    try {
      textoPublicacao(conteudo);
      if (!arquivo) publicacaoValida(conteudo, midiaId);
      setErro(null);
      setEnviando(true);
      let id = midiaId;
      if (arquivo) {
        if (!upload.current || upload.current.arquivo !== arquivo)
          upload.current = { arquivo, id: await enviarImagem(academiaId, arquivo) };
        id = upload.current.id;
      }
      const body = publicacaoValida(conteudo, id);
      await acao.mutateAsync({
        id: publicacao?.id,
        method: publicacao ? 'PATCH' : 'POST',
        body: publicacao ? body : { ...body, notificar },
      });
      salvo();
      fechar();
    } catch (error) {
      setErro(
        erroComunicacao(error) +
          (error instanceof ApiError && error.status === 0
            ? ' Confira o feed antes de reenviar.'
            : '')
      );
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Dialog open onClose={enviando ? undefined : fechar} fullWidth maxWidth="sm">
      <DialogTitle>{publicacao ? 'Editar publicação' : 'Nova publicação'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Texto"
            fullWidth
            multiline
            minRows={4}
            value={conteudo}
            slotProps={{ htmlInput: { maxLength: 4000 } }}
            onChange={(e) => setConteudo(e.target.value)}
          />
          {podeTrocar && (
            <Button
              component="label"
              variant="outlined"
              sx={{
                alignSelf: 'flex-start',
                '&:focus-within': { outline: '2px solid', outlineColor: 'primary.main' },
              }}
            >
              Escolher imagem
              <input
                style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  escolher(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </Button>
          )}
          {!arquivo && midiaId !== null && (
            <MidiaPrivada
              academiaId={academiaId}
              arquivoId={midiaId}
              descricao="Imagem atual da publicação"
            />
          )}
          {preview && (
            <Box
              component="img"
              src={preview}
              alt="Prévia da imagem selecionada"
              sx={{
                width: 1,
                maxHeight: 240,
                objectFit: 'contain',
                borderRadius: 1.5,
                bgcolor: 'background.neutral',
              }}
            />
          )}
          {(arquivo || midiaId !== null) && (
            <Button onClick={remover} color="error">
              Remover imagem
            </Button>
          )}
          {!podeTrocar && (
            <Typography variant="caption">
              A substituição da imagem é permitida ao autor.
            </Typography>
          )}
          {!publicacao && (
            <FormControlLabel
              control={
                <Checkbox checked={notificar} onChange={(e) => setNotificar(e.target.checked)} />
              }
              label="Solicitar notificação aos seguidores"
            />
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={enviando} onClick={fechar}>
          Cancelar
        </Button>
        <Button disabled={enviando} variant="contained" onClick={salvar}>
          {enviando ? 'Salvando...' : 'Salvar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
