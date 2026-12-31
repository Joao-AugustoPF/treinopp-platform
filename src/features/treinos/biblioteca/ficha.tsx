'use client';

import type { Api } from 'src/lib/treinopp';

import { useState, useEffect } from 'react';

import {
  Box,
  Chip,
  Stack,
  Alert,
  Button,
  Accordion,
  Typography,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import { buscarMidia } from 'src/lib/arquivos';

import { Dificuldade } from './lista';
import { IconeTreino } from '../visual/icone';
import { FotoExercicio } from '../visual/midia';
import { PainelTreino } from '../visual/painel';
import { videoPrivadoId } from './apresentacao';
import { CreditosMoveKit } from '../componentes';
import { botaoPrincipal } from '../visual/controles';
import { useDadosTreino, mensagemTreinos } from '../dados';

export function VideoExercicio({ id }: { id: number }) {
  const { academia } = useDadosTreino();
  const videoId = videoPrivadoId(academia, id);
  if (!academia || !videoId) return null;
  return <VideoDaAcademia key={`${academia}:${videoId}`} academia={academia} id={videoId} />;
}

function VideoDaAcademia({ academia, id }: { academia: number; id: number }) {
  const [url, setUrl] = useState('');
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const renovar = () => {
      buscarMidia(academia, id, controller.signal)
        .then((endereco) => {
          if (!controller.signal.aborted) {
            setUrl(endereco);
            setErro('');
          }
        })
        .catch((e: unknown) => {
          if (!controller.signal.aborted) {
            setUrl('');
            setErro(mensagemTreinos(e));
          }
        });
    };
    renovar();
    const timer = setInterval(renovar, 4 * 60 * 1000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [academia, id, tentativa]);

  function renovarLink() {
    setUrl('');
    setErro('');
    setTentativa((n) => n + 1);
  }

  if (erro)
    return (
      <Alert severity="warning" action={<Button onClick={renovarLink}>Renovar</Button>}>
        {erro}
      </Alert>
    );
  if (!url) return <Typography variant="body2">Carregando vídeo…</Typography>;
  return (
    <Stack spacing={1}>
      <Box
        component="video"
        aria-label="Vídeo do exercício da academia"
        src={url}
        controls
        playsInline
        preload="metadata"
        onError={() => {
          setUrl('');
          setErro('Não foi possível reproduzir o vídeo. Renove o link.');
        }}
        sx={{ width: 1, maxWidth: 640, aspectRatio: '16 / 9', bgcolor: '#0b1727', borderRadius: 2 }}
      />
      <Button size="small" onClick={renovarLink}>
        Renovar vídeo
      </Button>
    </Stack>
  );
}

function ControleVideo({ id }: { id: number }) {
  const [aberto, setAberto] = useState(false);
  return aberto ? (
    <>
      <VideoExercicio id={id} />
      <Button size="small" onClick={() => setAberto(false)}>
        Fechar vídeo
      </Button>
    </>
  ) : (
    <Button size="small" onClick={() => setAberto(true)}>
      Abrir vídeo da academia
    </Button>
  );
}

export function FichaExercicio({
  exercicio,
}: {
  exercicio: Pick<Api['Exercicio'], 'descricao' | 'movekit' | 'videoId'>;
}) {
  const { academia } = useDadosTreino();
  const ficha = exercicio.movekit;
  const videoId = videoPrivadoId(academia, exercicio.videoId);
  return (
    <Stack spacing={1} sx={{ py: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
      {exercicio.descricao && (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
          {exercicio.descricao}
        </Typography>
      )}
      {ficha && (
        <>
          <Typography variant="body2">Nome original · {ficha.original}</Typography>
          {!!ficha.aliases.length && (
            <Typography variant="body2">Sinônimos · {ficha.aliases.join(', ')}</Typography>
          )}
          <Typography variant="body2">
            Músculos principais · {ficha.principais.join(', ') || 'Não informado'}
          </Typography>
          {!!ficha.secundarios.length && (
            <Typography variant="body2">Secundários · {ficha.secundarios.join(', ')}</Typography>
          )}
          <Typography variant="body2">
            Equipamentos · {ficha.equipamentos.join(', ') || 'Não informado'}
          </Typography>
          <Typography variant="body2">
            Movimentos · {ficha.movimentos.join(', ') || 'Não informado'}
          </Typography>
          <Chip size="small" label={ficha.dificuldade} sx={{ alignSelf: 'flex-start' }} />
        </>
      )}
      {videoId && <ControleVideo key={videoId} id={videoId} />}
    </Stack>
  );
}

export function PainelFicha({
  exercicio,
  onFechar,
  onEditar,
  onAdicionar,
}: {
  exercicio: Api['Exercicio'];
  onFechar: () => void;
  onEditar?: () => void;
  onAdicionar?: () => void;
}) {
  const ficha = exercicio.movekit;
  return (
    <PainelTreino
      titulo="Ficha do exercício"
      onFechar={onFechar}
      acoes={
        <>
          {onEditar && (
            <Button
              fullWidth
              variant="contained"
              sx={botaoPrincipal}
              startIcon={<IconeTreino nome="editar" />}
              onClick={onEditar}
            >
              Editar exercício
            </Button>
          )}
          {onAdicionar && (
            <Button fullWidth variant="contained" sx={botaoPrincipal} onClick={onAdicionar}>
              Adicionar exercício
            </Button>
          )}
        </>
      }
    >
      {exercicio.videoId ? (
        <Stack spacing={1.5}>
          <VideoExercicio key={exercicio.videoId} id={exercicio.videoId} />
          <Dificuldade valor={ficha?.dificuldade} />
        </Stack>
      ) : (
        <Box
          sx={{
            position: 'relative',
            height: 238,
            borderRadius: 2,
            overflow: 'hidden',
            bgcolor: '#edf0f3',
          }}
        >
          <FotoExercicio exercicio={exercicio} />
          <Box sx={{ position: 'absolute', top: 12, left: 12 }}>
            <Dificuldade valor={ficha?.dificuldade} />
          </Box>
        </Box>
      )}
      <Typography
        component="h3"
        sx={{ fontSize: 23, fontWeight: 750, mt: 2.5, mb: 1, overflowWrap: 'anywhere' }}
      >
        {exercicio.nome}
      </Typography>
      {exercicio.descricao && (
        <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
          {exercicio.descricao}
        </Typography>
      )}
      {ficha && (
        <>
          <Stack spacing={1.75} sx={{ mt: 2.5, py: 2.5, borderTop: 1, borderColor: 'divider' }}>
            {[
              ['Músculos principais', ficha.principais.join(' · ')],
              ['Músculos secundários', ficha.secundarios.join(' · ')],
              ['Movimento', ficha.movimentos.join(' · ')],
              ['Equipamento', ficha.equipamentos.join(' · ')],
            ]
              .filter(([, valor]) => valor)
              .map(([nome, valor]) => (
                <Box
                  key={nome}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(110px, 36%) minmax(0, 1fr)',
                    gap: 1,
                    overflowWrap: 'anywhere',
                  }}
                >
                  <Typography color="text.secondary" variant="body2">
                    {nome}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {valor}
                  </Typography>
                </Box>
              ))}
          </Stack>
          <Accordion
            disableGutters
            elevation={0}
            sx={{ borderBlock: 1, borderColor: 'divider', '&:before': { display: 'none' } }}
          >
            <AccordionSummary expandIcon={<IconeTreino nome="abrir" />}>
              Outros nomes
            </AccordionSummary>
            <AccordionDetails>
              <Typography variant="body2">
                {[ficha.original, ...ficha.aliases].filter(Boolean).join(' · ')}
              </Typography>
            </AccordionDetails>
          </Accordion>
          <Box sx={{ mt: 2 }}>
            <CreditosMoveKit />
          </Box>
        </>
      )}
    </PainelTreino>
  );
}
