'use client';

import { useState, useEffect } from 'react';

import { Box, Alert, Button, CircularProgress } from '@mui/material';

import { buscarMidia } from 'src/lib/arquivos';

export function MidiaPrivada({
  academiaId,
  arquivoId,
  descricao,
}: {
  academiaId: number;
  arquivoId: number;
  descricao: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setUrl(null);
    setErro(false);
    buscarMidia(academiaId, arquivoId, controller.signal)
      .then((link) => {
        if (!controller.signal.aborted) setUrl(link);
      })
      .catch(() => {
        if (!controller.signal.aborted) setErro(true);
      });
    return () => controller.abort();
  }, [academiaId, arquivoId, tentativa]);
  if (erro)
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => setTentativa(tentativa + 1)}>Tentar</Button>}
      >
        Imagem indisponível.
      </Alert>
    );
  if (!url) return <CircularProgress size={24} />;
  return (
    <Box
      component="img"
      src={url}
      alt={descricao}
      onError={() => setErro(true)}
      sx={{ display: 'block', width: 1, maxHeight: 480, objectFit: 'contain', borderRadius: 1 }}
    />
  );
}
