'use client';

import { varAlpha } from 'minimal-shared/utils';
import { useRef, useState, useEffect } from 'react';

import { Box, Alert, Stack, Avatar, Button, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { validarFotoCadastro } from './envio';
import { useFotoCadastro } from './avatar-cadastro';

type Props = {
  pessoa: 'aluno' | 'treinador';
  fotoAnterior?: string;
  fotoId?: number;
  foto: File | null | undefined;
  erro: string;
  disabled: boolean;
  onChange: (foto: File | null) => void;
  onErro: (erro: string) => void;
  onCameraAtiva: (ativa: boolean) => void;
};

export function FotoCadastro({
  pessoa,
  fotoAnterior,
  fotoId,
  foto,
  erro,
  disabled,
  onChange,
  onErro,
  onCameraAtiva,
}: Props) {
  const existente = useFotoCadastro(foto === undefined ? fotoId : undefined);
  const temFoto = !!foto || (foto === undefined && !!(fotoId || fotoAnterior));
  const [previa, setPrevia] = useState<string>();
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [abrindo, setAbrindo] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const arquivoInput = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const tentativa = useRef(0);

  useEffect(() => {
    if (!foto) {
      setPrevia(undefined);
      return undefined;
    }
    const url = URL.createObjectURL(foto);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  useEffect(() => {
    if (video.current) video.current.srcObject = camera;
  }, [camera]);

  useEffect(
    () => () => {
      tentativa.current += 1;
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
    },
    []
  );

  function fecharCamera() {
    tentativa.current += 1;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setCamera(null);
    setAbrindo(false);
    onCameraAtiva(false);
  }

  async function abrirCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      onErro('Câmera indisponível neste navegador. Envie uma foto do dispositivo.');
      return;
    }
    const atual = ++tentativa.current;
    setAbrindo(true);
    onCameraAtiva(true);
    onErro('');
    try {
      const recebido = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (atual !== tentativa.current) {
        recebido.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = recebido;
      setCamera(recebido);
    } catch (cause) {
      if (atual !== tentativa.current) return;
      onCameraAtiva(false);
      onErro(
        cause instanceof DOMException && cause.name === 'NotAllowedError'
          ? 'Permissão de câmera negada. Autorize a câmera ou envie uma foto.'
          : 'Não foi possível acessar a câmera. Envie uma foto do dispositivo.'
      );
    } finally {
      if (atual === tentativa.current) setAbrindo(false);
    }
  }

  function escolher(arquivo?: File) {
    if (!arquivo) return;
    const problema = validarFotoCadastro(arquivo);
    if (problema) {
      onErro(problema);
      return;
    }
    fecharCamera();
    onErro('');
    onChange(arquivo);
  }

  function fotografar() {
    const origem = video.current;
    if (!origem?.videoWidth || !origem.videoHeight) {
      onErro('A câmera ainda não está pronta. Tente novamente.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = origem.videoWidth;
    canvas.height = origem.videoHeight;
    const contexto = canvas.getContext('2d');
    if (!contexto) {
      onErro('Não foi possível capturar a foto.');
      return;
    }
    contexto.drawImage(origem, 0, 0);
    const atual = tentativa.current;
    canvas.toBlob(
      (blob) => {
        if (atual !== tentativa.current) return;
        if (!blob) {
          onErro('Não foi possível capturar a foto.');
          return;
        }
        escolher(new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.9
    );
  }

  const url = foto ? previa : foto === undefined ? (existente.url ?? fotoAnterior) : undefined;
  return (
    <Stack
      spacing={1.5}
      sx={(theme) => ({
        p: { xs: 1.5, sm: 2 },
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: varAlpha(theme.vars.palette.info.mainChannel, 0.04),
      })}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Avatar
          alt={'Prévia da foto do ' + pessoa}
          src={url}
          sx={(theme) => ({
            width: 56,
            height: 56,
            flexShrink: 0,
            bgcolor: varAlpha(theme.vars.palette.info.mainChannel, 0.16),
            color: theme.palette.mode === 'dark' ? 'info.light' : 'info.dark',
          })}
        >
          <Iconify icon="solar:user-bold-duotone" width={30} />
        </Avatar>
        <Stack spacing={0.75} sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2">Foto do {pessoa} (opcional)</Typography>
          <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="outlined"
              disabled={disabled}
              startIcon={<Iconify icon="solar:upload-bold" />}
              onClick={() => arquivoInput.current?.click()}
            >
              Enviar foto
            </Button>
            <input
              ref={arquivoInput}
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                escolher(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Button
              size="small"
              variant="outlined"
              disabled={disabled || abrindo || !!camera}
              startIcon={<Iconify icon="solar:camera-bold" />}
              onClick={() => void abrirCamera()}
            >
              {abrindo ? 'Abrindo câmera...' : 'Tirar foto'}
            </Button>
            {temFoto && (
              <Button
                disabled={disabled}
                onClick={() => {
                  fecharCamera();
                  onErro('');
                  onChange(null);
                }}
              >
                Remover foto
              </Button>
            )}
            {erro && (
              <Button
                disabled={disabled}
                onClick={() => {
                  fecharCamera();
                  onErro('');
                }}
              >
                {temFoto ? 'Manter foto atual' : 'Continuar sem foto'}
              </Button>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            JPEG, PNG ou WebP, até 10 MB.
          </Typography>
        </Stack>
      </Stack>
      {existente.error && (
        <Alert
          severity="warning"
          action={<Button onClick={() => void existente.renovar()}>Tentar novamente</Button>}
        >
          Não foi possível carregar a foto atual.
        </Alert>
      )}
      {erro && <Alert severity="error">{erro}</Alert>}
      {camera && (
        <Box>
          <Box
            component="video"
            ref={video}
            autoPlay
            muted
            playsInline
            aria-label="Prévia da câmera"
            sx={{ width: 1, maxWidth: 480, borderRadius: 1, bgcolor: 'common.black' }}
          />
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Button variant="contained" onClick={fotografar}>
              Capturar foto
            </Button>
            <Button onClick={fecharCamera}>Fechar câmera</Button>
          </Stack>
        </Box>
      )}
      {abrindo && <Button onClick={fecharCamera}>Cancelar câmera</Button>}
    </Stack>
  );
}
