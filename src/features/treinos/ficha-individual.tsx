'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState, useEffect, useCallback } from 'react';

import { Box, Card, Alert, Stack, Button, Typography, LinearProgress } from '@mui/material';

import { Logo } from 'src/components/logo';
import { Iconify } from 'src/components/iconify';

import { PerguntaTriagem } from './pergunta-triagem';

export function FichaIndividual() {
  const chave = useRef('');
  const emCurso = useRef(false);
  const [etapa, setEtapa] = useState<Api['EtapaTriagem']>();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const enviar = useCallback(async (dados?: Omit<Api['RespostaTriagem'], 'token'>) => {
    if (emCurso.current) return;
    const invalido = 'Link inválido, encerrado ou expirado. Peça outro à equipe.';
    if (!chave.current) {
      setErro(invalido);
      return;
    }
    emCurso.current = true;
    setOcupado(true);
    setErro('');
    try {
      const res = await fetch('/api/v1/triagem/', {
        method: 'POST',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: chave.current, ...dados }),
      });
      if (!res.ok) {
        if (res.status === 404) {
          chave.current = '';
          setEtapa(undefined);
          setErro(invalido);
          return;
        }
        setErro(
          res.status === 409
            ? 'A ficha foi atualizada em outra tela.'
            : 'Não foi possível carregar a ficha.'
        );
        return;
      }
      const proxima: Api['EtapaTriagem'] = await res.json();
      setEtapa(proxima);
      if (!proxima.pergunta) chave.current = '';
    } catch {
      setErro('Falha de conexão. Retome a ficha para continuar.');
    } finally {
      emCurso.current = false;
      setOcupado(false);
    }
  }, []);
  useEffect(() => {
    if (location.hash) {
      chave.current = location.hash.slice(1);
      window.history.replaceState(window.history.state, '', location.pathname);
    }
    void enviar();
    // Outro convite aberto na mesma aba precisa descartar o estado da ficha anterior.
    const trocar = () => {
      if (location.hash) window.location.reload();
    };
    window.addEventListener('hashchange', trocar);
    return () => window.removeEventListener('hashchange', trocar);
  }, [enviar]);

  return (
    <Stack
      component="main"
      sx={{
        minHeight: '100dvh',
        alignItems: 'center',
        bgcolor: 'background.neutral',
        px: 2,
        py: { xs: 2, sm: 5 },
        gap: { xs: 1.5, sm: 3 },
      }}
    >
      <Logo isSingle={false} disabled tabIndex={-1} />
      <Card sx={{ width: 1, maxWidth: 510 }}>
        <Box sx={{ height: 4, bgcolor: 'primary.main' }}>
          {ocupado && <LinearProgress color="info" aria-label="Carregando" />}
        </Box>
        <Stack spacing={2} sx={{ p: { xs: 2.5, sm: 4 } }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
            <Iconify
              icon="solar:document-text-bold-duotone"
              sx={{ color: 'primary.main' }}
              width={26}
            />
            <Typography component="h1" variant="subtitle1">
              Ficha de treino
            </Typography>
          </Stack>
          {erro ? (
            <Alert
              severity="warning"
              action={
                erro.startsWith('Link') ? undefined : (
                  <Button onClick={() => void enviar()}>Retomar</Button>
                )
              }
            >
              {erro}
            </Alert>
          ) : etapa?.pergunta ? (
            <PerguntaTriagem
              pergunta={etapa.pergunta}
              ocupado={ocupado}
              responder={(opcao, lado, figura) =>
                void enviar({
                  lado,
                  figura,
                  versao: etapa.versao,
                  pergunta: etapa.pergunta?.id,
                  opcao,
                })
              }
            />
          ) : (
            etapa && (
              <Stack
                role="status"
                sx={{ gap: 1, alignItems: 'center', textAlign: 'center', py: 3 }}
              >
                <Iconify
                  icon="solar:check-circle-bold-duotone"
                  width={56}
                  sx={{ color: 'success.main' }}
                />
                <Typography variant="h5">
                  {etapa.estado === 'concluida' ? 'Ficha recebida' : 'Triagem encerrada'}
                </Typography>
                <Typography color="text.secondary">
                  {etapa.estado === 'concluida'
                    ? 'Sua equipe vai revisar as respostas.'
                    : 'Nenhuma resposta de saúde foi registrada.'}
                </Typography>
              </Stack>
            )
          )}
        </Stack>
      </Card>
    </Stack>
  );
}
